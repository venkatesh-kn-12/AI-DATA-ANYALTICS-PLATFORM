import os
import re
import httpx
import pandas as pd
import numpy as np
from dotenv import load_dotenv

# Load .env file
env_path = os.path.join(os.path.dirname(__file__), "..", ".env")
load_dotenv(dotenv_path=env_path)

api_key = os.getenv("GEMINI_API_KEY")
print(f"Loaded GEMINI_API_KEY: {api_key[:10] if api_key else 'None'}...")

# Mock DataFrame
df = pd.DataFrame({
    "Name": ["Alice", "Bob", "Charlie", "David", "Eve"],
    "GPA": [3.8, 3.2, 3.9, 2.8, 3.5],
    "Age": [22, 23, 21, 24, 22]
})

col_lines = []
for col in df.columns:
    dtype = str(df[col].dtype)
    col_lines.append(f"  - '{col}' [{dtype}]")
df_context = "Columns:\n" + "\n".join(col_lines)

# Test query
query = "Show me students with GPA > 3.5"

# Request code generation
url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={api_key}"
code_prompt = f"""We have a pandas DataFrame named 'df'.
{df_context}

The user asks: "{query}"

Write a SINGLE-LINE pandas expression that computes the answer. Return ONLY the raw expression, no explanation, no markdown, no imports. If the user is asking a conversational question that doesn't require querying the dataset rows, return an empty string."""

payload = {
    "contents": [{"parts": [{"text": code_prompt}]}],
    "generationConfig": {"temperature": 0.1, "maxOutputTokens": 256}
}

try:
    print(f"\nQuerying code generation for: '{query}'")
    res = httpx.post(url, json=payload, timeout=15.0)
    print(f"Status: {res.status_code}")
    if res.status_code == 200:
        raw = res.json()["candidates"][0]["content"]["parts"][0]["text"]
        code_expr = re.sub(r"```(?:python)?\n?(.*?)\n?```", r"\1", raw, flags=re.DOTALL).strip()
        print(f"Generated expression: {code_expr}")
        
        # Test evaluation
        allowed_names = {
            "df": df, "pd": pd, "np": np,
            "mean": np.mean, "sum": np.sum, "max": np.max, "min": np.min,
            "len": len, "list": list, "dict": dict, "str": str, "int": int, "float": float,
            "round": round, "abs": abs, "sorted": sorted, "enumerate": enumerate,
            "zip": zip, "range": range,
        }
        
        result = eval(code_expr, {"__builtins__": None}, allowed_names)
        print(f"\nEvaluation successful! Result:\n{result}")
    else:
        print(f"Error: {res.text}")
except Exception as e:
    print(f"Error occurred: {e}")
