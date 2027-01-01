import os
import httpx
import pandas as pd
import numpy as np
from app.services.cleaning import load_file
from app.services.analysis import analyze_dataset

def call_openai_llm(api_key: str, prompt: str, base_url: str = "https://api.openai.com/v1") -> str:
    url = f"{base_url.rstrip('/')}/chat/completions"
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json"
    }
    payload = {
        "model": "gpt-4o-mini",
        "messages": [
            {"role": "system", "content": "You are a professional financial and data analyst. Generate high-quality, actionable, executive-level insights based on the provided dataset summary. Provide specific bullet points."},
            {"role": "user", "content": prompt}
        ],
        "temperature": 0.5
    }
    try:
        response = httpx.post(url, headers=headers, json=payload, timeout=20.0)
        if response.status_code == 200:
            return response.json()["choices"][0]["message"]["content"]
    except Exception:
        pass
    return ""

def call_gemini_llm(api_key: str, prompt: str) -> str:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent"
    headers = {
        "x-goog-api-key": api_key,
        "Content-Type": "application/json"
    }
    payload = {
        "contents": [{
            "parts": [{"text": f"You are a professional financial and data analyst. Generate high-quality, actionable, executive-level insights based on the provided dataset summary. Provide specific bullet points.\n\nSummary:\n{prompt}"}]
        }]
    }
    try:
        response = httpx.post(url, headers=headers, json=payload, timeout=20.0)
        if response.status_code == 200:
            return response.json()["candidates"][0]["content"]["parts"][0]["text"]
    except Exception:
        pass
    return ""

def generate_insights(filepath: str, file_type: str, api_keys: dict = None) -> list[str]:
    # 1. Run local statistical analysis
    analysis = analyze_dataset(filepath, file_type)
    
    local_insights = []
    
    # Growth patterns / trend check
    trends = analysis.get("trend_analysis")
    if trends and "periods" in trends and len(trends["periods"]) > 1:
        periods = trends["periods"]
        values = trends["values"]
        for col, val_list in values.items():
            if len(val_list) >= 2:
                first_val = val_list[0]
                last_val = val_list[-1]
                if first_val > 0:
                    pct_change = ((last_val - first_val) / first_val) * 100
                    trend_dir = "increased" if pct_change > 0 else "decreased"
                    local_insights.append(f"Trend Analysis: Average '{col}' {trend_dir} by {abs(pct_change):.1f}% from {periods[0]} to {periods[-1]}.")
    
    # Correlation insights
    corr = analysis.get("correlation")
    if corr and "columns" in corr:
        cols = corr["columns"]
        vals = corr["values"]
        strong_corrs = []
        for i in range(len(cols)):
            for j in range(i+1, len(cols)):
                val = vals[i][j]
                if val is not None and abs(val) >= 0.6:
                    strong_corrs.append((cols[i], cols[j], val))
                    
        for col1, col2, val in sorted(strong_corrs, key=lambda x: abs(x[2]), reverse=True)[:3]:
            direction = "positive" if val > 0 else "negative"
            strength = "strong" if abs(val) > 0.8 else "moderate"
            local_insights.append(f"Correlation: Detected a {strength} {direction} relationship ({val:.2f}) between '{col1}' and '{col2}'. Changes in one strongly impact the other.")

    # Category insights
    cats = analysis.get("category_analysis")
    if cats:
        for col, val_list in list(cats.items())[:2]:
            if val_list:
                top = val_list[0]
                local_insights.append(f"Category Analysis: '{top['category']}' is the dominant category in '{col}', accounting for {top['percentage']:.1f}% ({top['count']} records) of the dataset.")

    # Anomaly / Outliers
    summary_stats = analysis.get("summary_stats")
    if summary_stats:
        df = load_file(filepath, file_type)
        anomalies_logged = 0
        for col, stats in list(summary_stats.items())[:3]:
            if stats["type"] == "numeric" and stats["count"] > 5:
                mean = stats["mean"]
                std = stats["std"]
                if std > 0:
                    anomalies = df[(df[col] > mean + 3 * std) | (df[col] < mean - 3 * std)][col].tolist()
                    if anomalies:
                        anomalies_logged += 1
                        local_insights.append(f"Anomaly Detection: Found {len(anomalies)} extreme outlier(s) in column '{col}' exceeding 3 standard deviations from the mean (Mean: {mean:.2f}, Std: {std:.2f}).")
                        if anomalies_logged >= 2:
                            break

    # Add general statistics
    local_insights.append(f"General: The dataset contains {analysis['row_count']} rows across {analysis['column_count']} columns, with the target column automatically identified as '{analysis['target_column']}'.")

    # If API keys are provided and configured, call LLM for premium insights
    openai_key = api_keys.get("openai_api_key") if api_keys else None
    gemini_key = api_keys.get("gemini_api_key") if api_keys else None
    aimlapi_key = api_keys.get("aimlapi_key") if api_keys else None
    aimlapi_base_url = (api_keys or {}).get("aimlapi_base_url", "https://api.aimlapi.com/v1")
    
    if aimlapi_key or openai_key or gemini_key:
        # Construct summary prompt
        prompt = f"Dataset Summary:\n"
        prompt += f"- Total Rows: {analysis['row_count']}\n"
        prompt += f"- Total Columns: {analysis['column_count']}\n"
        prompt += f"- Target Column: {analysis['target_column']}\n"
        
        # Add basic columns summary
        prompt += "\nColumns and Basic Statistics:\n"
        for col, stat in list(summary_stats.items())[:10]:
            if stat["type"] == "numeric":
                prompt += f"  * {col} (numeric): Mean={stat['mean']:.2f}, Min={stat['min']:.2f}, Max={stat['max']:.2f}\n"
            else:
                prompt += f"  * {col} (categorical): Unique={stat['unique']}, Top='{stat['top']}' (freq={stat['freq']})\n"
                
        if local_insights:
            prompt += "\nInitial Statistical Insights:\n"
            for li in local_insights:
                prompt += f"- {li}\n"
                
        prompt += "\nTask: Based on these stats, generate 5 highly valuable, business-oriented analytical insights or recommendations. Highlight patterns, anomalies, and what a researcher or business should do next. Format your response as clean markdown bullet points. Do not include markdown code formatting backticks in the root response."
        
        llm_insights = None
        if aimlapi_key:
            llm_insights = call_openai_llm(aimlapi_key, prompt, base_url=aimlapi_base_url)
        elif gemini_key:
            llm_insights = call_gemini_llm(gemini_key, prompt)
        elif openai_key:
            llm_insights = call_openai_llm(openai_key, prompt)
            
        if llm_insights and not llm_insights.startswith("Error") and not llm_insights.startswith("Connection Error"):
            # Return LLM insights (parsed as list)
            bullets = [line.strip().lstrip("-* ").strip() for line in llm_insights.split("\n") if line.strip().startswith(("-", "*", "1.", "2.", "3.", "4.", "5."))]
            if bullets:
                return bullets
                
    return local_insights
