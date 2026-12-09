"""
llm.py — optional LLM 'salahkaar'. Na ho to system bina iske poora chalta hai.

Kaise chalu karein (koi bhi ek):
  A) GitHub Actions par chhota local LLM (CPU, free, private):
       pip install llama-cpp-python[server]
       python -m llama_cpp.server --model <qwen2.5-1.5b-instruct-q4.gguf> --port 8090 &
       export ASTRA_LLM_URL=http://127.0.0.1:8090/v1/chat/completions
  B) Koi bhi OpenAI-jaisa endpoint: ASTRA_LLM_URL + (zaroorat ho to) ASTRA_LLM_KEY

Suraksha: 4 sec timeout, galat JSON = ignore, 3 baar fail = is run mein band (circuit breaker).
LLM sirf ek 'vote' deta hai; likha tag aur baaki sources uske upar/saath rehte hain.
"""
import json
import os
import urllib.request

EMOTIONS = ["normal", "scared", "angry", "sad", "happy", "mysterious", "weak", "shout", "evil_laugh"]
_state = {"fails": 0, "cache": {}}


def enabled():
    return bool(os.environ.get("ASTRA_LLM_URL")) and _state["fails"] < 3


def classify(text, speaker=""):
    if not enabled():
        return None
    if text in _state["cache"]:
        return _state["cache"][text]
    prompt = (f"Hindi audio drama line. Speaker: {speaker}. Line: \"{text}\"\n"
              f"Reply ONLY JSON: {{\"emotion\": one of {EMOTIONS}, \"confidence\": 0..1}}")
    body = json.dumps({"model": os.environ.get("ASTRA_LLM_MODEL", "local"),
                       "messages": [{"role": "user", "content": prompt}],
                       "temperature": 0, "max_tokens": 40}).encode()
    req = urllib.request.Request(os.environ["ASTRA_LLM_URL"], data=body,
                                 headers={"Content-Type": "application/json",
                                          "Authorization": f"Bearer {os.environ.get('ASTRA_LLM_KEY', 'x')}"})
    try:
        with urllib.request.urlopen(req, timeout=4) as r:
            content = json.loads(r.read())["choices"][0]["message"]["content"]
        start, end = content.find("{"), content.rfind("}")
        d = json.loads(content[start:end + 1])
        if d.get("emotion") not in EMOTIONS:
            raise ValueError("anjaan emotion")
        d["confidence"] = float(min(1, max(0, d.get("confidence", 0.6))))
        _state["cache"][text] = d
        return d
    except Exception:
        _state["fails"] += 1
        return None
