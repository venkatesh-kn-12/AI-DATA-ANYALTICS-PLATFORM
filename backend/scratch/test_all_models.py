import httpx
import os
import dotenv

# Load .env file using absolute path relative to script directory
env_path = os.path.join(os.path.dirname(__file__), "..", ".env")
dotenv.load_dotenv(dotenv_path=env_path)

key = os.getenv("GEMINI_API_KEY")
print(f"Testing with GEMINI_API_KEY: {key[:10] if key else 'None'}...")

models = [
    'gemini-2.5-flash',
    'gemini-2.5-pro',
    'gemini-2.0-flash',
    'gemini-2.0-flash-lite',
    'gemini-1.5-flash',
    'gemini-1.5-pro',
    'gemini-3.5-flash',
    'gemini-3-pro-preview',
    'gemini-3-flash-preview',
    'gemini-3.1-pro-preview',
    'gemini-3.1-flash-lite-preview',
    'gemini-3.1-flash-lite',
]

payload = {
    "contents": [{"parts": [{"text": "Hello, write a single word."}]}],
    "generationConfig": {"temperature": 0.1, "maxOutputTokens": 10}
}

for m in models:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent?key={key}"
    try:
        res = httpx.post(url, json=payload, timeout=10.0)
        print(f"Model: {m:35} | Status: {res.status_code}")
        if res.status_code == 200:
            text = res.json()["candidates"][0]["content"]["parts"][0]["text"].strip()
            print(f"  --> Success! Output: {text}")
        else:
            print(f"  --> Error: {res.text[:150]}")
    except Exception as e:
        print(f"Model: {m:35} | Exception: {e}")
