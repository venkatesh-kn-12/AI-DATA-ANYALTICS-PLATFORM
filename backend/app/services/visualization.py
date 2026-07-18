import pandas as pd
import numpy as np
from app.services.cleaning import load_file

def recommend_charts(filepath: str, file_type: str) -> list[dict]:
    df = load_file(filepath, file_type)
    
    recommendations = []
    
    numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    categorical_cols = df.select_dtypes(exclude=[np.number, 'datetime']).columns.tolist()
    
    # Try to convert columns with 'date' in their name
    date_cols = []
    for col in df.columns:
        if "date" in col.lower() or "time" in col.lower():
            try:
                temp_date = pd.to_datetime(df[col], errors="coerce")
                if temp_date.notnull().any():
                    date_cols.append(col)
            except Exception:
                pass
                
    categorical_cols = [c for c in categorical_cols if c not in date_cols]
    
    # Fill numerical missing values for charting
    df_clean = df.copy()
    for col in numeric_cols:
        df_clean[col] = df_clean[col].fillna(df_clean[col].median() if not df_clean[col].isnull().all() else 0)

    # 1. Heatmap for Correlation (if > 1 numeric columns)
    if len(numeric_cols) > 1:
        corr = df_clean[numeric_cols].corr().fillna(0)
        heatmap_data = []
        for i, col_y in enumerate(numeric_cols):
            for j, col_x in enumerate(numeric_cols):
                heatmap_data.append({
                    "x": col_x,
                    "y": col_y,
                    "value": round(float(corr.iloc[i, j]), 2)
                })
        recommendations.append({
            "id": "correlation_heatmap",
            "type": "heatmap",
            "title": "Correlation Matrix Heatmap",
            "data": heatmap_data,
            "xAxisLabel": "Features",
            "yAxisLabel": "Features"
        })

    # 2. Line Chart (if date column exists and we have numeric columns)
    if date_cols and numeric_cols:
        date_col = date_cols[0]
        # Sort by date
        df_clean[date_col] = pd.to_datetime(df_clean[date_col], errors="coerce")
        df_date = df_clean.dropna(subset=[date_col]).sort_values(date_col)
        
        if len(df_date) > 0:
            # Aggregate to max 50 points to prevent frontend lag
            df_date["period"] = df_date[date_col].dt.to_period("M").astype(str)
            target_num = numeric_cols[0]
            grouped = df_date.groupby("period")[target_num].mean().reset_index()
            
            line_data = [{"x": row["period"], "y": round(float(row[target_num]), 2)} for _, row in grouped.iterrows()]
            recommendations.append({
                "id": f"line_{target_num}_over_time",
                "type": "line",
                "title": f"Average {target_num} Over Time",
                "xAxisLabel": "Date/Time",
                "yAxisLabel": target_num,
                "data": line_data
            })

    # 3. Bar Chart (Categorical vs Numeric)
    if categorical_cols and numeric_cols:
        cat_col = categorical_cols[0]
        num_col = numeric_cols[0]
        
        # Group by and aggregate
        grouped = df_clean.groupby(cat_col)[num_col].mean().reset_index()
        # Sort and take top 10
        grouped = grouped.sort_values(by=num_col, ascending=False).head(10)
        
        bar_data = [{"x": str(row[cat_col]), "y": round(float(row[num_col]), 2)} for _, row in grouped.iterrows()]
        recommendations.append({
            "id": f"bar_{cat_col}_{num_col}",
            "type": "bar",
            "title": f"Average {num_col} by {cat_col} (Top 10)",
            "xAxisLabel": cat_col,
            "yAxisLabel": num_col,
            "data": bar_data
        })

    # 4. Pie Chart (Categorical Proportions)
    if categorical_cols:
        cat_col = categorical_cols[0]
        vc = df_clean[cat_col].value_counts().head(6)
        
        pie_data = [{"name": str(k), "value": int(v)} for k, v in vc.items()]
        
        # Add 'Other' category if total categories > 6
        total_unique = df_clean[cat_col].nunique()
        if total_unique > 6:
            other_sum = int(df_clean[cat_col].value_counts().iloc[6:].sum())
            pie_data.append({"name": "Other", "value": other_sum})
            
        recommendations.append({
            "id": f"pie_{cat_col}_distribution",
            "type": "pie",
            "title": f"Distribution of {cat_col}",
            "data": pie_data
        })

    # 5. Scatter Plot (Two Numeric Columns)
    if len(numeric_cols) >= 2:
        x_col = numeric_cols[0]
        y_col = numeric_cols[1]
        
        # Take a sample of 150 points for neat scatter visuals
        df_sample = df_clean[[x_col, y_col]].dropna().sample(min(150, len(df_clean)), random_state=42)
        scatter_data = [{"x": round(float(row[x_col]), 2), "y": round(float(row[y_col]), 2)} for _, row in df_sample.iterrows()]
        
        recommendations.append({
            "id": f"scatter_{x_col}_{y_col}",
            "type": "scatter",
            "title": f"{y_col} vs {x_col}",
            "xAxisLabel": x_col,
            "yAxisLabel": y_col,
            "data": scatter_data
        })

    return recommendations
