import os
import json
import pandas as pd
import numpy as np

def load_file(filepath: str, file_type: str) -> pd.DataFrame:
    if file_type == "csv":
        return pd.read_csv(filepath)
    elif file_type == "xlsx":
        return pd.read_excel(filepath)
    elif file_type == "json":
        return pd.read_json(filepath)
    else:
        raise ValueError(f"Unsupported file type: {file_type}")

def save_file(df: pd.DataFrame, filepath: str, file_type: str):
    if file_type == "csv":
        df.to_csv(filepath, index=False)
    elif file_type == "xlsx":
        df.to_excel(filepath, index=False)
    elif file_type == "json":
        df.to_json(filepath, orient="records")
    else:
        df.to_csv(filepath, index=False)

def clean_dataset(
    filepath: str, 
    file_type: str, 
    impute_method: str = "mean",
    remove_duplicates: bool = True,
    remove_outliers: bool = False,
    outlier_method: str = "iqr",
    detect_types: bool = True
) -> dict:
    df = load_file(filepath, file_type)
    
    # Track stats
    stats_before = {
        "rows": len(df),
        "cols": len(df.columns),
        "missing_cells": int(df.isnull().sum().sum()),
        "duplicate_rows": int(df.duplicated().sum()),
        "dtypes": {col: str(df[col].dtype) for col in df.columns}
    }
    
    cleaning_logs = []
    
    # 1. Duplicates
    if remove_duplicates and stats_before["duplicate_rows"] > 0:
        dup_count = stats_before["duplicate_rows"]
        df = df.drop_duplicates().reset_index(drop=True)
        cleaning_logs.append(f"Removed {dup_count} duplicate rows.")
    
    # 2. Datatype detection & parsing
    if detect_types:
        for col in df.columns:
            # Check if it should be datetime
            if "date" in col.lower() or "time" in col.lower():
                try:
                    df[col] = pd.to_datetime(df[col], errors="coerce")
                    cleaning_logs.append(f"Converted '{col}' to datetime.")
                except Exception:
                    pass
            # Try to convert string numbers to actual numeric
            elif df[col].dtype == "object":
                try:
                    # Clean currency/commas
                    cleaned_col = df[col].astype(str).str.replace("$", "").str.replace(",", "").str.strip()
                    numeric_col = pd.to_numeric(cleaned_col, errors="raise")
                    df[col] = numeric_col
                    cleaning_logs.append(f"Converted string column '{col}' to numeric.")
                except (ValueError, TypeError):
                    pass
    
    # 3. Missing values imputation
    null_counts = df.isnull().sum()
    for col in df.columns:
        null_count = int(null_counts[col])
        if null_count > 0:
            if impute_method == "drop":
                df = df.dropna(subset=[col]).reset_index(drop=True)
                cleaning_logs.append(f"Dropped {null_count} rows with missing values in '{col}'.")
            else:
                if pd.api.types.is_numeric_dtype(df[col]):
                    if impute_method == "mean":
                        val = df[col].mean()
                    elif impute_method == "median":
                        val = df[col].median()
                    else:  # mode
                        val = df[col].mode()[0] if not df[col].mode().empty else 0
                    
                    df[col] = df[col].fillna(val)
                    cleaning_logs.append(f"Imputed {null_count} missing values in numeric column '{col}' with {impute_method} ({val:.2f}).")
                else:
                    # Categorical imputation with mode or "Unknown"
                    val = df[col].mode()[0] if not df[col].mode().empty else "Unknown"
                    df[col] = df[col].fillna(val)
                    cleaning_logs.append(f"Imputed {null_count} missing values in categorical column '{col}' with mode ('{val}').")

    # 4. Outliers detection & handling
    outlier_stats = {}
    if remove_outliers:
        for col in df.select_dtypes(include=[np.number]).columns:
            q1 = df[col].quantile(0.25)
            q3 = df[col].quantile(0.75)
            iqr = q3 - q1
            lower_bound = q1 - 1.5 * iqr
            upper_bound = q3 + 1.5 * iqr
            
            outliers_mask = (df[col] < lower_bound) | (df[col] > upper_bound)
            outliers_count = int(outliers_mask.sum())
            
            if outliers_count > 0:
                outlier_stats[col] = outliers_count
                # Cap outliers rather than deleting to preserve dataset size
                df[col] = np.clip(df[col], lower_bound, upper_bound)
                cleaning_logs.append(f"Capped {outliers_count} outliers in column '{col}' using IQR boundaries.")

    # Track stats after
    stats_after = {
        "rows": len(df),
        "cols": len(df.columns),
        "missing_cells": int(df.isnull().sum().sum()),
        "duplicate_rows": int(df.duplicated().sum()),
        "dtypes": {col: str(df[col].dtype) for col in df.columns}
    }
    
    if len(cleaning_logs) == 0:
        cleaning_logs.append("Dataset was already clean. No changes made.")

    # Save cleaned file path
    base, ext = os.path.splitext(filepath)
    clean_filepath = f"{base}_cleaned{ext}"
    save_file(df, clean_filepath, file_type)
    
    return {
        "stats_before": stats_before,
        "stats_after": stats_after,
        "cleaning_logs": cleaning_logs,
        "clean_filepath": clean_filepath,
        "outlier_stats": outlier_stats
    }
