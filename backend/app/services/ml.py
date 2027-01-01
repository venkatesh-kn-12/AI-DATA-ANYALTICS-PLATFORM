from pathlib import Path
from uuid import uuid4
import re
import os
import joblib
import numpy as np
import pandas as pd
from sklearn.base import clone
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.model_selection import train_test_split, cross_validate, KFold, StratifiedKFold
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import LabelEncoder, StandardScaler, OneHotEncoder
from sklearn.linear_model import LinearRegression, LogisticRegression
from sklearn.ensemble import RandomForestRegressor, RandomForestClassifier, GradientBoostingRegressor, GradientBoostingClassifier
from sklearn.cluster import KMeans
from sklearn.metrics import (mean_squared_error, r2_score, mean_absolute_error, accuracy_score,
                             precision_score, recall_score, f1_score, silhouette_score, make_scorer)
from app.services.cleaning import load_file

try:
    import xgboost as xgb
    XGB_AVAILABLE = True
except ImportError:
    XGB_AVAILABLE = False

MODEL_DIR = "models"

def model_path(model_id: str, owner_id: int | None = None) -> Path:
    if not re.fullmatch(r"[0-9a-f]{32}", model_id):
        raise ValueError("Invalid model ID")
    root = Path(MODEL_DIR).resolve() / (str(owner_id) if owner_id is not None else "local")
    path = root / (model_id + ".joblib")
    if path.is_symlink() or not path.is_file():
        raise FileNotFoundError("Model not found")
    return path

def _save(pack, owner_id):
    model_id = uuid4().hex
    root = Path(MODEL_DIR).resolve() / (str(owner_id) if owner_id is not None else "local")
    root.mkdir(parents=True, exist_ok=True)
    with (root / (model_id + ".joblib")).open("xb") as handle:
        joblib.dump(pack, handle)
    return model_id

def _normalize(X, numerical, categorical):
    X = X.copy()
    for c in numerical:
        X[c] = pd.to_numeric(X[c], errors="coerce").replace([np.inf, -np.inf], np.nan)
    for c in categorical:
        X[c] = X[c].map(lambda v: str(v) if pd.notna(v) else np.nan)
    return X

def _preprocessor(numerical, categorical):
    steps = []
    if numerical:
        steps.append(("num", Pipeline([("impute", SimpleImputer(strategy="median", keep_empty_features=True)),
                                       ("scale", StandardScaler())]), numerical))
    if categorical:
        steps.append(("cat", Pipeline([("impute", SimpleImputer(strategy="constant", fill_value="__missing__", keep_empty_features=True)),
                                       ("onehot", OneHotEncoder(handle_unknown="ignore", max_categories=32, sparse_output=False))]), categorical))
    return ColumnTransformer(steps, remainder="drop")

def _metrics(y, pred, classification):
    if classification:
        return {"accuracy": float(accuracy_score(y, pred)), "f1_score": float(f1_score(y, pred, average="weighted", zero_division=0)),
                "precision": float(precision_score(y, pred, average="weighted", zero_division=0)),
                "recall": float(recall_score(y, pred, average="weighted", zero_division=0))}
    return {"mse": float(mean_squared_error(y, pred)), "r2_score": float(r2_score(y, pred)), "mae": float(mean_absolute_error(y, pred))}

def train_automl(filepath: str, file_type: str, target_column: str, task_type: str,
                 features: list[str], split_ratio: float = 0.2, selected_model: str = "auto",
                 owner_id: int | None = None, file_id: int | None = None) -> dict:
    def fail(message):
        return {"success": False, "error": message}
    if task_type not in {"classification", "regression", "clustering"}:
        return fail("Unsupported model task")
    if not features or len(features) > 50 or len(set(features)) != len(features):
        return fail("Select 1–50 distinct features")
    if task_type != "clustering" and target_column in features:
        return fail("The target cannot also be a feature")
    try:
        df = load_file(filepath, file_type)
    except Exception:
        return fail("Unable to read training data")
    columns = features + ([target_column] if task_type != "clustering" else [])
    if any(c not in df.columns for c in columns):
        return fail("Unknown feature or target column")
    if len(df) > 50000:
        return fail("Local training supports up to 50,000 rows")

    # Deduplicate before splitting so exact repeated observations cannot cross the holdout.
    data = df[columns].drop_duplicates().reset_index(drop=True)
    if task_type != "clustering":
        data = data.dropna(subset=[target_column])
        if task_type == "regression":
            data[target_column] = pd.to_numeric(data[target_column], errors="coerce").replace([np.inf, -np.inf], np.nan)
            data = data.dropna(subset=[target_column])
    if len(data) < 10:
        return fail("At least 10 usable distinct rows are required")

    numerical = [c for c in features if pd.api.types.is_numeric_dtype(data[c])]
    categorical = [c for c in features if c not in numerical]
    X = _normalize(data[features], numerical, categorical)
    preprocess = _preprocessor(numerical, categorical)
    info = {"features": features, "numerical": numerical, "categorical": categorical,
            "task_type": task_type, "file_id": file_id}

    if task_type == "clustering":
        transformed = preprocess.fit_transform(X)
        metrics, best, best_score, best_model = [], None, -np.inf, None
        for k in range(2, min(5, len(data)-1) + 1):
            candidate = KMeans(n_clusters=k, random_state=42, n_init=10)
            labels = candidate.fit_predict(transformed)
            if not 2 <= len(set(labels)) < len(labels):
                continue
            score = float(silhouette_score(transformed, labels, sample_size=min(2000,len(labels)), random_state=42))
            name = f"K-Means (k={k})"
            metrics.append({"model_name": name, "silhouette": score, "inertia": float(candidate.inertia_),
                            "score_label": "Silhouette", "score_value": score})
            if score > best_score:
                best, best_score, best_model = name, score, candidate
        if best_model is None:
            return fail("Clustering requires distinct observations")
        model = Pipeline([("preprocess", preprocess), ("estimator", best_model)])
        mid = _save({**info, "model": model}, owner_id)
        return {"success": True, "task_type": task_type, "best_model": best, "model_id": mid,
                "metrics": metrics, "cluster_labels": best_model.predict(transformed).tolist(),
                "row_count": len(data), "evaluation": {"method": "silhouette on fitted sample (exploratory)"}}

    if not 0.1 <= split_ratio <= 0.4:
        return fail("Holdout ratio must be between 0.1 and 0.4")
    classification = task_type == "classification"
    y = data[target_column].astype(str) if classification else data[target_column]
    if classification and (y.nunique() < 2 or y.value_counts().min() < 3):
        return fail("Each class needs at least three distinct labeled rows")
    try:
        X_train, X_test, y_train_raw, y_test_raw = train_test_split(
            X, y, test_size=split_ratio, random_state=42, stratify=y if classification else None)
    except ValueError:
        return fail("The data is too small for this holdout ratio and class distribution")
    if len(X_test) < 2 or len(X_train) < 6:
        return fail("Not enough rows for model selection and held-out evaluation")
    encoder = None
    if classification:
        encoder = LabelEncoder().fit(y_train_raw)
        if set(y_test_raw) - set(encoder.classes_) or set(y) - set(y_test_raw):
            return fail("Choose a larger holdout so every class is represented")
        y_train, y_test = encoder.transform(y_train_raw), encoder.transform(y_test_raw)
        folds = min(3, int(pd.Series(y_train).value_counts().min()))
        if folds < 2:
            return fail("Not enough training examples per class for validation")
        cv = StratifiedKFold(n_splits=folds, shuffle=True, random_state=42)
        candidates = {"logistic_regression": LogisticRegression(random_state=42, max_iter=1000),
                      "random_forest": RandomForestClassifier(n_estimators=100, random_state=42,n_jobs=1),
                      "gradient_boosting": GradientBoostingClassifier(random_state=42)}
        if XGB_AVAILABLE:
            candidates["xgboost"] = xgb.XGBClassifier(random_state=42, eval_metric="logloss", n_jobs=1)
        scoring = {"accuracy": "accuracy", "f1_score": make_scorer(f1_score,average="weighted",zero_division=0),
                   "precision": make_scorer(precision_score,average="weighted",zero_division=0),
                   "recall": make_scorer(recall_score,average="weighted",zero_division=0)}
        rank_key = "f1_score"
    else:
        y_train, y_test = y_train_raw.to_numpy(), y_test_raw.to_numpy()
        folds = min(3, len(X_train)//2)
        cv = KFold(n_splits=folds, shuffle=True, random_state=42)
        candidates = {"linear_regression": LinearRegression(), "random_forest": RandomForestRegressor(n_estimators=100,random_state=42,n_jobs=1),
                      "gradient_boosting": GradientBoostingRegressor(random_state=42)}
        if XGB_AVAILABLE:
            candidates["xgboost"] = xgb.XGBRegressor(random_state=42,n_jobs=1)
        scoring = {"r2_score": "r2", "mse": "neg_mean_squared_error", "mae": "neg_mean_absolute_error"}
        rank_key = "mae"
    if selected_model != "auto":
        if selected_model not in candidates:
            return fail("Unknown model selection")
        candidates = {selected_model: candidates[selected_model]}

    # Every fold independently fits the imputer/encoder/scaler; holdout is never scored for candidates.
    comparison, failed, best_name, best_score, best_pipeline = [], [], None, -np.inf, None
    for name, estimator in candidates.items():
        pipeline = Pipeline([("preprocess", clone(preprocess)), ("estimator", estimator)])
        try:
            scores = cross_validate(pipeline, X_train, y_train, cv=cv, scoring=scoring, error_score="raise", n_jobs=1)
            values = {key: float(np.mean(scores["test_"+key])) for key in scoring}
            if not all(np.isfinite(v) for v in values.values()):
                raise ValueError("Nonfinite score")
            if not classification:
                values["mse"], values["mae"] = -values["mse"], -values["mae"]
            rank = values[rank_key] if classification else -values[rank_key]
            comparison.append({"model_name": name, **values, "score_label": "CV weighted F1" if classification else "CV MAE",
                               "score_value": values[rank_key]})
            if rank > best_score:
                best_name, best_score, best_pipeline = name, rank, pipeline
        except Exception:
            failed.append(name)
    if best_pipeline is None:
        return fail("No candidate could be validated with this dataset")
    best_pipeline.fit(X_train, y_train)
    preds = best_pipeline.predict(X_test)
    holdout = _metrics(y_test, preds, classification)
    if not all(np.isfinite(v) for v in holdout.values()):
        return fail("Holdout metrics are undefined for the supplied data")
    model_id = _save({**info, "model": best_pipeline, "target_encoder": encoder}, owner_id)

    sample_inputs = []
    actual, predicted = (encoder.inverse_transform(y_test), encoder.inverse_transform(preds.astype(int))) if classification else (y_test, preds)
    for idx, (_, row) in enumerate(X_test.head(10).iterrows()):
        item = {k: None if pd.isna(v) else v.item() if hasattr(v,"item") else v for k,v in row.items()}
        item["Actual"] = actual[idx].item() if hasattr(actual[idx],"item") else actual[idx]
        item["Predicted"] = predicted[idx].item() if hasattr(predicted[idx],"item") else predicted[idx]
        sample_inputs.append(item)
    return {"success": True, "task_type": task_type, "best_model": best_name, "model_id": model_id,
            "metrics": comparison, "holdout_metrics": holdout, "sample_predictions": sample_inputs, "row_count":len(data),
            "evaluation": {"method":"training-only cross-validation and untouched holdout", "folds":folds,
                           "training_rows":len(X_train), "holdout_rows":len(X_test),
                           "selection_metric":"weighted F1 (higher)" if classification else "MAE (lower)",
                           "seed":42, "failed_candidates":failed}}

def run_predictions(model_id: str, input_data: dict, owner_id: int | None = None, file_id: int | None = None) -> dict:
    try:
        pack = joblib.load(model_path(model_id, owner_id))
        if file_id is not None and pack.get("file_id") != file_id:
            return {"success":False,"error":"Model not found for this dataset"}
        features = pack["features"]
        if set(input_data) != set(features):
            return {"success": False, "error": "Provide exactly the trained features"}
        for c in pack["numerical"]:
            if not np.isfinite(float(input_data[c])):
                raise ValueError("Invalid number")
        X = _normalize(pd.DataFrame([input_data],columns=features), pack["numerical"],pack["categorical"])
        pred = pack["model"].predict(X)[0]
        if pack.get("target_encoder") is not None:
            result = str(pack["target_encoder"].inverse_transform([int(pred)])[0])
        else:
            result = float(pred)
        return {"success":True, "prediction":result,"model_id":model_id}
    except (FileNotFoundError, ValueError, TypeError, KeyError):
        return {"success":False,"error":"Model not found or invalid prediction inputs"}
    except Exception:
        return {"success":False,"error":"Prediction failed"}

def run_forecasting(filepath: str, file_type: str, date_column: str, value_column: str, periods: int = 12) -> dict:
    df = load_file(filepath, file_type)
    
    if date_column not in df or value_column not in df or date_column == value_column or not 1 <= periods <= 36:
        return {"success": False, "error": "Invalid forecast settings."}
    df[value_column] = pd.to_numeric(df[value_column], errors="coerce")
    # Prepare forecasting columns
    df[date_column] = pd.to_datetime(df[date_column], errors="coerce")
    df = df.dropna(subset=[date_column, value_column]).sort_values(date_column)
    
    if len(df) < 5:
        return {"success": False, "error": f"Too few rows for forecasting ({len(df)}). Minimum 5 valid records required."}
        
    # Group by date frequency automatically (e.g. Month or Day)
    df["date_period"] = df[date_column].dt.to_period("M").dt.to_timestamp()
    monthly = df.groupby("date_period")[value_column].mean().reset_index()
    
    dates = monthly["date_period"].tolist()
    values = monthly[value_column].tolist()
    
    # Implement a lightweight Triple Exponential Smoothing (Holt-Winters) or Linear Regression forecast
    # Let's use simple rolling trend projection (linear fit of last N months) which is very clean and runs on any python install
    n_points = len(values)
    if n_points < 3:
        return {"success": False, "error": "At least three distinct months are required."}
    first = dates[0]
    x = np.array([(d.year - first.year) * 12 + d.month - first.month for d in dates])
    slope, intercept = np.polyfit(x, values, 1)
    
    # Forecast future values
    future_dates = []
    future_values = []
    last_date = dates[-1]
    
    for i in range(1, periods + 1):
        # Add months
        next_date = last_date + pd.DateOffset(months=i)
        future_dates.append(next_date)
        # Linear projection
        proj_val = intercept + slope * (x[-1] + i)
        future_values.append(float(proj_val))
        
    # Format response for Recharts
    historical_chart = [{"date": d.strftime("%Y-%m"), "value": float(v), "type": "Historical"} for d, v in zip(dates, values)]
    forecast_chart = [{"date": d.strftime("%Y-%m"), "value": float(v), "type": "Forecast"} for d, v in zip(future_dates, future_values)]
    
    # Concat them
    all_data = historical_chart + forecast_chart
    
    return {
        "success": True,
        "data": all_data,
        "historical_count": len(historical_chart),
        "forecast_count": len(forecast_chart),
        "method": "monthly linear trend; exploratory, not validated"
    }

def get_model_insights(model_id: str, owner_id: int | None = None) -> dict:
    try:
        pack = joblib.load(model_path(model_id, owner_id))
        estimator = pack["model"]
        if isinstance(estimator, Pipeline):
            names = estimator.named_steps["preprocess"].get_feature_names_out()
            fitted = estimator.named_steps["estimator"]
        else:
            names, fitted = pack["features"], estimator
        importance = {}
        if hasattr(fitted, "feature_importances_"):
            importance = dict(zip(names, fitted.feature_importances_.tolist()))
        elif hasattr(fitted, "coef_"):
            values = np.asarray(fitted.coef_)
            if values.ndim > 1:
                values = np.mean(np.abs(values), axis=0)
            importance = dict(zip(names, values.tolist()))
        return {"algorithm": type(fitted).__name__, "features": pack["features"],
                "task_type": pack["task_type"], "feature_importance": sorted(
                    importance.items(), key=lambda pair: abs(pair[1]), reverse=True)[:10]}
    except (FileNotFoundError, ValueError):
        return {"error": "Model not found"}
    except Exception:
        return {"error": "Unable to inspect model"}

def explain_trained_model(insights: dict, api_keys: dict) -> str:
    gemini_key = api_keys.get("gemini_api_key")
    openai_key = api_keys.get("openai_api_key")
    aimlapi_key = api_keys.get("aimlapi_key")
    aimlapi_base_url = api_keys.get("aimlapi_base_url", "https://api.aimlapi.com/v1")

    # Prefer AIML API over raw OpenAI
    effective_openai_key = aimlapi_key or openai_key
    effective_base_url = aimlapi_base_url if aimlapi_key else "https://api.openai.com/v1"
    
    prompt = f"""You are an expert Data Scientist. Explain this trained Machine Learning model in a professional, clear, and business-focused way.
    
Model Details:
- Algorithm used: {insights['algorithm']}
- ML Task type: {insights['task_type']}
- Input Features: {', '.join(insights['features'])}
- Feature Importances or Coefficients:
{chr(10).join([f"  * {feat}: {val:.4f}" for feat, val in insights['feature_importance']])}

Please explain:
1. What the algorithm '{insights['algorithm']}' does in simple terms.
2. The significance of the top features based on their importances/coefficients.
3. 2-3 practical, actionable business recommendations or decisions that can be made using this model.
4. Keep the explanation professional and formatted in clean markdown bullet points (do not include markdown code formatting backticks in the root response).
"""
    try:
        import httpx
        if gemini_key:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent"
            payload = {
                "contents": [{
                    "parts": [{"text": prompt}]
                }]
            }
            res = httpx.post(url, headers={"x-goog-api-key": gemini_key}, json=payload, timeout=25.0)
            if res.status_code == 200:
                return res.json()["candidates"][0]["content"]["parts"][0]["text"]
        if effective_openai_key:
            url = f"{effective_base_url.rstrip('/')}/chat/completions"
            headers = {
                "Authorization": f"Bearer {effective_openai_key}",
                "Content-Type": "application/json"
            }
            payload = {
                "model": "gpt-4o-mini",
                "messages": [{"role": "user", "content": prompt}],
                "temperature": 0.3
            }
            res = httpx.post(url, headers=headers, json=payload, timeout=25.0)
            if res.status_code == 200:
                return res.json()["choices"][0]["message"]["content"]
    except Exception as e:
        return "AI explanation connection error."
        
    return "AI explanation requires a Gemini or OpenAI/AIML API Key."
