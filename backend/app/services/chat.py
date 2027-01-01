"""Deterministic analytics queries. Never execute user- or model-generated code."""
import re
import numpy as np
import pandas as pd
from app.services.cleaning import load_file

def execute_chat_query(filepath: str, file_type: str, query: str, api_keys=None, history=None) -> dict:
    # The query stays local, even when provider credentials exist.
    def answer(text, result=None, success=True):
        return {"answer": text, "result": result, "type": "text", "success": success, "model": "local"}
    if not query or len(query) > 500:
        return answer("Enter a question of up to 500 characters.", success=False)
    if file_type not in {"csv", "xlsx", "json"}:
        return answer("Select a tabular dataset.", success=False)
    try:
        df = load_file(filepath, file_type)
        q = query.strip().casefold()
        if re.search(r"\b(?:row count|count rows|how many rows|how many records|dataset size)\b", q):
            return answer(f"The dataset has **{len(df):,}** rows.", len(df))
        # Match complete column names (including space/underscore aliases), never expressions.
        columns = []
        for col in df.columns:
            aliases = {str(col).casefold(), str(col).casefold().replace("_", " ")}
            if any(re.search(r"(?<!\w)" + re.escape(alias) + r"(?!\w)", q) for alias in aliases):
                columns.append(col)
        if len(columns) != 1:
            return answer("Ask for the row count, or the mean, sum, minimum, maximum, or missing count of one named column.", success=False)
        col = columns[0]
        series = df[col]
        if re.search(r"\b(?:missing|null|blank)\b", q):
            n = int(series.isna().sum())
            return answer(f"**{col}** has **{n}** missing values.", n)
        if not pd.api.types.is_numeric_dtype(series):
            return answer("Choose a numeric column for an aggregate.", success=False)
        operations = [("mean", r"\b(?:mean|average)\b"), ("sum", r"\b(?:sum|total)\b"),
                      ("min", r"\b(?:minimum|min|lowest)\b"), ("max", r"\b(?:maximum|max|highest)\b")]
        matching = [name for name, pattern in operations if re.search(pattern, q)]
        if len(matching) != 1:
            return answer("Please specify one aggregate: mean, sum, min, or max.", success=False)
        if len(series.dropna()) == 0:
            return answer("No numeric values are present.", success=False)
        op = matching[0]
        value = float({"mean":series.mean, "sum":series.sum, "min":series.min, "max":series.max}[op]())
        if not np.isfinite(value):
            return answer("The aggregate is not finite.", success=False)
        return answer(f"The **{op}** of **{col}** is **{value:,.2f}**.", value)
    except Exception:
        return answer("Unable to calculate this query.", success=False)
