import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestRegressor, RandomForestClassifier
from sklearn.preprocessing import LabelEncoder
from app.services.cleaning import load_file

def analyze_dataset(filepath: str, file_type: str, target_column: str | None = None) -> dict:
    df = load_file(filepath, file_type)
    
    # Identify column types
    numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    categorical_cols = df.select_dtypes(exclude=[np.number, 'datetime']).columns.tolist()
    date_cols = df.select_dtypes(include=['datetime']).columns.tolist()
    
    # If no datetime detected, look for objects that look like dates
    if not date_cols:
        for col in categorical_cols:
            if "date" in col.lower() or "time" in col.lower():
                try:
                    df[col] = pd.to_datetime(df[col], errors="coerce")
                    if df[col].notnull().any():
                        date_cols.append(col)
                except Exception:
                    pass
    
    # Remove from categorical if converted to date
    categorical_cols = [c for c in categorical_cols if c not in date_cols]

    # 1. Summary Statistics
    summary_stats = {}
    
    # Numeric stats
    for col in numeric_cols:
        col_series = df[col].dropna()
        if len(col_series) > 0:
            summary_stats[col] = {
                "type": "numeric",
                "count": int(col_series.count()),
                "mean": float(col_series.mean()),
                "std": float(col_series.std()) if len(col_series) > 1 else 0.0,
                "min": float(col_series.min()),
                "p25": float(col_series.quantile(0.25)),
                "p50": float(col_series.median()),
                "p75": float(col_series.quantile(0.75)),
                "max": float(col_series.max()),
                "null_count": int(df[col].isnull().sum())
            }

    # Categorical stats
    for col in categorical_cols:
        col_series = df[col].dropna()
        if len(col_series) > 0:
            value_counts = col_series.value_counts()
            top_val = value_counts.index[0] if len(value_counts) > 0 else None
            top_freq = int(value_counts.values[0]) if len(value_counts) > 0 else 0
            
            summary_stats[col] = {
                "type": "categorical",
                "count": int(col_series.count()),
                "unique": int(col_series.nunique()),
                "top": str(top_val),
                "freq": top_freq,
                "null_count": int(df[col].isnull().sum())
            }

    # 2. Correlation Matrix
    correlation_data = None
    if len(numeric_cols) > 1:
        corr_df = df[numeric_cols].corr()
        # Replace NaN with None
        corr_df = corr_df.replace({np.nan: None})
        correlation_data = {
            "columns": numeric_cols,
            "values": corr_df.values.tolist()
        }

    # 3. Category Frequency Analysis (top 5 categories for each categorical column)
    category_analysis = {}
    for col in categorical_cols[:8]:  # Limit to top 8 columns to keep JSON size reasonable
        vc = df[col].value_counts().head(10)
        category_analysis[col] = [
            {"category": str(k), "count": int(v), "percentage": float(v / len(df) * 100)}
            for k, v in vc.items()
        ]

    # 4. Trend Analysis (if datetime columns exist)
    trend_analysis = {}
    if date_cols and len(numeric_cols) > 0:
        date_col = date_cols[0]
        # Copy df, drop na dates
        temp_df = df.dropna(subset=[date_col]).copy()
        if len(temp_df) > 0:
            # Group by year-month or date
            temp_df["period"] = temp_df[date_col].dt.to_period("M").astype(str)
            numeric_to_aggregate = numeric_cols[:3] # Limit columns for trends
            grouped = temp_df.groupby("period")[numeric_to_aggregate].mean().reset_index()
            
            # Sort by period chronologically
            grouped = grouped.sort_values("period")
            trend_analysis = {
                "date_column": date_col,
                "periods": grouped["period"].tolist(),
                "values": {col: grouped[col].tolist() for col in numeric_to_aggregate}
            }

    # 5. Feature Importance
    feature_importance = []
    if target_column and target_column in df.columns:
        importance_target = target_column
    elif numeric_cols:
        # Default target: last numeric column
        importance_target = numeric_cols[-1]
    else:
        importance_target = None

    if importance_target and len(df) > 10:
        try:
            # Prepare X and y
            y = df[importance_target].copy()
            X = df.drop(columns=[importance_target]).copy()
            
            # Drop datetimes as features
            for col in X.columns:
                if pd.api.types.is_datetime64_any_dtype(X[col]):
                    X = X.drop(columns=[col])
            
            # Encode categorical features and fill NA
            le_dict = {}
            for col in X.columns:
                if pd.api.types.is_numeric_dtype(X[col]):
                    X[col] = X[col].fillna(X[col].median() if not X[col].isnull().all() else 0)
                else:
                    # Encode categorical
                    X[col] = X[col].astype(str).fillna("Unknown")
                    le = LabelEncoder()
                    X[col] = le.fit_transform(X[col])
            
            # Train RandomForest depending on target type
            if pd.api.types.is_numeric_dtype(y) and y.nunique() > 10:
                y = y.fillna(y.median())
                rf = RandomForestRegressor(n_estimators=50, random_state=42)
                rf.fit(X, y)
                importances = rf.feature_importances_
            else:
                y = y.fillna(y.mode()[0] if not y.mode().empty else "Unknown")
                le_y = LabelEncoder()
                y_encoded = le_y.fit_transform(y.astype(str))
                rf = RandomForestClassifier(n_estimators=50, random_state=42)
                rf.fit(X, y_encoded)
                importances = rf.feature_importances_
                
            for col, imp in zip(X.columns, importances):
                feature_importance.append({"feature": col, "importance": float(imp)})
            
            # Sort importances
            feature_importance = sorted(feature_importance, key=lambda x: x["importance"], reverse=True)
        except Exception as e:
            # Fallback correlation rank
            feature_importance = []
            if pd.api.types.is_numeric_dtype(df[importance_target]):
                for col in numeric_cols:
                    if col != importance_target:
                        corr = df[col].corr(df[importance_target])
                        feature_importance.append({"feature": col, "importance": abs(float(corr)) if not pd.isna(corr) else 0.0})
                feature_importance = sorted(feature_importance, key=lambda x: x["importance"], reverse=True)

    return {
        "columns": df.columns.tolist(),
        "summary_stats": summary_stats,
        "correlation": correlation_data,
        "category_analysis": category_analysis,
        "trend_analysis": trend_analysis,
        "feature_importance": feature_importance,
        "target_column": importance_target,
        "row_count": len(df),
        "column_count": len(df.columns)
    }
