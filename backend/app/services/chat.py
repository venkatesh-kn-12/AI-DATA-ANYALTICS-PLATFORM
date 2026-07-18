import pandas as pd
import numpy as np
import httpx
import re
import json
from app.services.cleaning import load_file

# ──────────────────────────────────────────────────────────────────────────────
# LLM Utilities
# ──────────────────────────────────────────────────────────────────────────────

GEMINI_CHAT_MODEL = "gemini-2.0-flash"
GEMINI_BASE_URL   = "https://generativelanguage.googleapis.com/v1beta/models"


def _build_dataframe_context(df: pd.DataFrame) -> str:
    """Create a compact, structured summary of the dataframe for the LLM prompt."""
    col_lines = []
    for col in df.columns:
        dtype = str(df[col].dtype)
        nulls = int(df[col].isnull().sum())
        if pd.api.types.is_numeric_dtype(df[col]):
            try:
                stats = f"min={df[col].min():.2f}, max={df[col].max():.2f}, mean={df[col].mean():.2f}"
            except Exception:
                stats = "numeric"
            col_lines.append(f"  - '{col}' [{dtype}] nulls={nulls} | {stats}")
        else:
            top_vals = df[col].dropna().value_counts().head(3).index.tolist()
            col_lines.append(f"  - '{col}' [{dtype}] nulls={nulls} | top values: {top_vals}")

    shape_line = f"Shape: {df.shape[0]} rows × {df.shape[1]} columns"
    return shape_line + "\nColumns:\n" + "\n".join(col_lines)


def _call_gemini_conversational(
    api_key: str,
    system_instruction: str,
    history: list[dict],
    user_message: str,
) -> str:
    """
    Call Gemini with multi-turn conversation history.
    history format: [{"role": "user"|"model", "parts": [{"text": "..."}]}, ...]
    """
    url = f"{GEMINI_BASE_URL}/{GEMINI_CHAT_MODEL}:generateContent?key={api_key}"

    contents = list(history)
    contents.append({"role": "user", "parts": [{"text": user_message}]})

    payload = {
        "system_instruction": {"parts": [{"text": system_instruction}]},
        "contents": contents,
        "generationConfig": {
            "temperature": 0.4,
            "maxOutputTokens": 1024,
        }
    }

    try:
        res = httpx.post(url, json=payload, timeout=20.0)
        if res.status_code == 200:
            data = res.json()
            return data["candidates"][0]["content"]["parts"][0]["text"]
        else:
            return ""
    except Exception:
        return ""


def _call_gemini_code(api_key: str, prompt: str) -> str:
    """Ask Gemini to generate a single pandas expression."""
    url = f"{GEMINI_BASE_URL}/{GEMINI_CHAT_MODEL}:generateContent?key={api_key}"
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.1, "maxOutputTokens": 256}
    }
    try:
        res = httpx.post(url, json=payload, timeout=15.0)
        if res.status_code == 200:
            raw = res.json()["candidates"][0]["content"]["parts"][0]["text"]
            # Strip markdown code fences
            return re.sub(r"```(?:python)?\n?(.*?)\n?```", r"\1", raw, flags=re.DOTALL).strip()
    except Exception:
        pass
    return ""


def _call_openai_code(api_key: str, prompt: str, base_url: str = "https://api.openai.com/v1") -> str:
    """Ask OpenAI-compatible API to generate a single pandas expression (fallback)."""
    url = f"{base_url.rstrip('/')}/chat/completions"
    headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
    payload = {
        "model": "gpt-4o-mini",
        "messages": [
            {"role": "system", "content": "You are a Python pandas expert. Respond ONLY with a single-line pandas expression. No explanations, no markdown, no imports."},
            {"role": "user", "content": prompt}
        ],
        "temperature": 0.1
    }
    try:
        res = httpx.post(url, headers=headers, json=payload, timeout=15.0)
        if res.status_code == 200:
            raw = res.json()["choices"][0]["message"]["content"]
            return re.sub(r"```(?:python)?\n?(.*?)\n?```", r"\1", raw, flags=re.DOTALL).strip()
    except Exception:
        pass
    return ""


# ──────────────────────────────────────────────────────────────────────────────
# Main entry point
# ──────────────────────────────────────────────────────────────────────────────

def execute_chat_query(
    filepath: str,
    file_type: str,
    query: str,
    api_keys: dict = None,
    history: list[dict] = None,
) -> dict:
    """
    Two-mode Gemini chat pipeline:

    Mode A (Conversational) — Used when query is open-ended, descriptive, or
        requires explanation. Gemini answers using natural language with the
        dataframe context embedded in the system prompt.

    Mode B (Code execution) — Used when query is quantitative / aggregation.
        Gemini generates a pandas expression that is safely eval'd, and the
        result is returned alongside the AI-generated explanation.

    Fallback: Local rule-based engine when no API keys are available.
    """
    df = load_file(filepath, file_type)
    q = query.strip()
    q_lower = q.lower()

    openai_key = (api_keys or {}).get("openai_api_key")
    gemini_key = (api_keys or {}).get("gemini_api_key")
    aimlapi_key = (api_keys or {}).get("aimlapi_key")
    aimlapi_base_url = (api_keys or {}).get("aimlapi_base_url", "https://api.aimlapi.com/v1")

    # Prefer AIML API when available (OpenAI-compatible, wider model selection)
    effective_openai_key = aimlapi_key or openai_key
    effective_base_url = aimlapi_base_url if aimlapi_key else "https://api.openai.com/v1"

    df_context = _build_dataframe_context(df)

    # ── Gemini conversational path ──────────────────────────────────────────
    if gemini_key:
        system_instruction = f"""You are an expert Data Analyst AI assistant. 
The user is working with the following dataset loaded as a pandas DataFrame called 'df':

{df_context}

Your job is to answer questions about this dataset in a clear, concise, and insightful way.
- For quantitative questions (averages, counts, max, min, sums), give the exact computed value if you can derive it from the context.
- For qualitative / descriptive questions, provide a thoughtful explanation.
- Use markdown formatting sparingly — bold key numbers, use bullet lists only when listing multiple items.
- Never expose internal implementation details or file paths.
- Keep answers focused and under 200 words unless the user explicitly asks for more detail.
"""
        # Try code execution first for analytical / querying tasks to get precise results.
        # Skip only for simple greetings.
        GREETINGS = ["hello", "hi", "hey", "who are you", "what can you do", "help", "thanks", "thank you"]
        is_greeting = any(g == q_lower.strip().rstrip("?.!") for g in GREETINGS)

        if not is_greeting:
            # Try code execution first for precise data querying
            code_prompt = f"""We have a pandas DataFrame named 'df'.
{df_context}

The user asks: "{q}"

Write a SINGLE-LINE pandas expression that computes the answer. 
- Return ONLY the raw expression, e.g. df[df['GPA'] > 8.0] or df['Salary'].mean(), with no explanation, no markdown, and no imports.
- If the user is asking a general conversational question that does not require querying the dataset rows, return an empty string."""

            code_expr = _call_gemini_code(gemini_key, code_prompt)

            if code_expr:
                try:
                    UNSAFE_PATTERNS = ["import ", "os.", "sys.", "subprocess", "open(", "eval(", "exec(", "shutil", "__"]
                    if any(p in code_expr for p in UNSAFE_PATTERNS):
                        raise ValueError("Unsafe code detected")

                    allowed_names = {
                        "df": df, "pd": pd, "np": np,
                        "mean": np.mean, "sum": np.sum, "max": np.max, "min": np.min,
                        "len": len, "list": list, "dict": dict, "str": str, "int": int, "float": float,
                        "round": round, "abs": abs, "sorted": sorted, "enumerate": enumerate,
                        "zip": zip, "range": range,
                    }

                    result = eval(code_expr, {"__builtins__": None}, allowed_names)  # noqa: S307

                    # Format result
                    if isinstance(result, pd.DataFrame):
                        result_json = result.head(20).replace({np.nan: None}).to_dict(orient="records")
                        ans_type = "table"
                        result_summary = f"Result table with {len(result_json)} rows"
                    elif isinstance(result, pd.Series):
                        result_json = result.head(20).replace({np.nan: None}).to_dict()
                        ans_type = "table"
                        result_summary = str(result_json)
                    else:
                        result_json = result
                        ans_type = "text"
                        result_summary = str(result)

                    # Ask Gemini to explain the result naturally
                    explanation_prompt = f"""The user asked: "{q}"
A pandas expression computed: `{code_expr}`
The result is: {result_summary}

Write a clear, concise 1-2 sentence natural language answer explaining this result. Start directly with the answer, no preamble."""
                    natural_answer = _call_gemini_conversational(
                        gemini_key,
                        "You are a helpful data analyst. Give short, precise natural language answers.",
                        history or [],
                        explanation_prompt
                    )

                    return {
                        "answer": natural_answer or f"Computed result for: *{q}*",
                        "result": result_json,
                        "type": ans_type,
                        "success": True,
                        "code": code_expr,
                        "model": "gemini"
                    }
                except Exception:
                    pass  # fall through to conversational mode

        # Conversational mode (or quantitative code exec failed)
        conv_history = history or []
        answer = _call_gemini_conversational(gemini_key, system_instruction, conv_history, q)

        if answer:
            return {
                "answer": answer,
                "result": None,
                "type": "text",
                "success": True,
                "model": "gemini"
            }

    # ── OpenAI / AIML API fallback (code execution only) ───────────────────
    if effective_openai_key:
        columns_desc = [
            f"Column '{col}' of type '{df[col].dtype}' (sample: {df[col].dropna().head(2).tolist()})"
            for col in df.columns
        ]
        prompt = f"""We have a pandas DataFrame named 'df'.\n{chr(10).join(columns_desc)}\n\nUser question: \"{q}\"\n\nRespond with a single-line pandas expression only."""
        code_expr = _call_openai_code(effective_openai_key, prompt, base_url=effective_base_url)
        if code_expr:
            try:
                allowed_names = {"df": df, "pd": pd, "np": np, "mean": np.mean, "sum": np.sum, "max": np.max, "min": np.min}
                if any(p in code_expr for p in ["import ", "os.", "sys.", "subprocess", "open(", "eval(", "exec(", "shutil"]):
                    raise ValueError("Unsafe")
                result = eval(code_expr, {"__builtins__": None}, allowed_names)  # noqa: S307
                if isinstance(result, (pd.DataFrame, pd.Series)):
                    result_json = result.head(20).replace({np.nan: None}).to_dict(orient="records" if isinstance(result, pd.DataFrame) else "index")
                    ans_type = "table"
                else:
                    result_json = str(result)
                    ans_type = "text"
                model_label = "aimlapi" if aimlapi_key else "openai"
                return {"answer": f"Result for `{code_expr}`", "result": result_json, "type": ans_type, "success": True, "model": model_label}
            except Exception:
                pass

    # ── Local rule-based fallback ──────────────────────────────────────────
    numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    categorical_cols = df.select_dtypes(exclude=[np.number, "datetime"]).columns.tolist()

    def find_column(words, col_list):
        for w in words:
            for col in col_list:
                if w == col.lower() or w in col.lower() or col.lower() in w:
                    return col
        return None

    words = re.findall(r"\w+", q_lower)

    try:
        if any(kw in q_lower for kw in ["highest", "maximum", "most", "max", "best"]) and numeric_cols and categorical_cols:
            num_col = find_column(words, numeric_cols)
            cat_col = find_column(words, categorical_cols)
            if num_col and cat_col:
                grouped = df.groupby(cat_col)[num_col].sum().reset_index()
                best_row = grouped.loc[grouped[num_col].idxmax()]
                return {
                    "answer": f"The highest total **{num_col}** by **{cat_col}** belongs to **{best_row[cat_col]}** with a value of **{best_row[num_col]:,.2f}**.",
                    "result": [{"category": str(best_row[cat_col]), "value": float(best_row[num_col])}],
                    "type": "text", "success": True, "model": "local"
                }

        if any(kw in q_lower for kw in ["average", "mean"]) and numeric_cols:
            num_col = find_column(words, numeric_cols)
            if num_col:
                avg_val = df[num_col].mean()
                return {"answer": f"The average **{num_col}** is **{avg_val:,.2f}**.", "result": float(avg_val), "type": "text", "success": True, "model": "local"}

        if any(kw in q_lower for kw in ["total", "sum"]) and numeric_cols:
            num_col = find_column(words, numeric_cols)
            if num_col:
                sum_val = df[num_col].sum()
                return {"answer": f"The total **{num_col}** is **{sum_val:,.2f}**.", "result": float(sum_val), "type": "text", "success": True, "model": "local"}

        if any(kw in q_lower for kw in ["how many rows", "how many records", "row count", "count rows", "dataset size"]):
            cnt = len(df)
            return {"answer": f"The dataset has **{cnt:,}** rows.", "result": cnt, "type": "text", "success": True, "model": "local"}

        # Default: show preview
        sample_rows = df.head(5).replace({np.nan: None}).to_dict(orient="records")
        return {
            "answer": "I couldn't find a specific answer. Here's a preview of your dataset:",
            "result": sample_rows,
            "type": "table",
            "success": False,
            "model": "local"
        }
    except Exception as e:
        return {"answer": f"Error analysing dataset: {str(e)}", "result": None, "type": "text", "success": False, "model": "local"}
