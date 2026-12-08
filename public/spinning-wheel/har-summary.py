# Summarise a browser HAR of one Tobler screen: wall time per source, and each model call's
# settings and token use. Keeps timings and counts only: no prompts, replies, headers or cookies.
# Usage: python3 -I har-summary.py run.har > whitelee-run-summary.json
import json, sys
from datetime import datetime
from urllib.parse import urlparse
from collections import defaultdict
E = json.load(open(sys.argv[1]))["log"]["entries"]
ts = lambda e: datetime.fromisoformat(e["startedDateTime"].replace("Z", "+00:00")).timestamp()
t0 = min(ts(e) for e in E)
def cat(u):
    if "/hosted/osm/" in u.path: return "osm copy (Tobler's copy of OpenStreetMap)"
    if u.path.endswith("/v1/messages"): return "model (Claude API through Tobler's Worker)"
    if "tobler-api" in u.netloc: return "tobler-api " + "/".join(u.path.split("/")[:2])
    return u.netloc
groups = defaultdict(list)
for e in E:
    s = ts(e) - t0
    groups[cat(urlparse(e["request"]["url"]))].append((s, s + (e["time"] or 0) / 1000, max(e["response"].get("_transferSize") or 0, 0)))
def wall(iv):
    busy, end = 0, -1
    for a, b, _ in sorted(iv):
        if b > end: busy += b - max(a, end); end = b
    return busy
sources = {k: {"requests": len(v), "first_s": round(min(x[0] for x in v), 1), "last_end_s": round(max(x[1] for x in v), 1),
               "wall_s": round(wall(v), 1), "transferred_mb": round(sum(x[2] for x in v) / 1e6, 2)} for k, v in groups.items()}
calls = []
for e in sorted(E, key=ts):
    if not (e["request"]["url"].endswith("/v1/messages") and e["request"]["method"] == "POST"): continue
    req = json.loads(e["request"]["postData"]["text"]); resp = json.loads(e["response"]["content"]["text"])
    text = "".join(c.get("text", "") for c in resp["content"] if c["type"] == "text")
    j = text.find("```json")
    u = resp["usage"]
    calls.append({"start_s": round(ts(e) - t0, 1), "took_s": round(e["time"] / 1000, 1), "model": req.get("model"),
                  "max_tokens": req.get("max_tokens"), "stream": bool(req.get("stream")), "tools_offered": len(req.get("tools", [])),
                  "input_tokens": u["input_tokens"], "cache_write_tokens": u.get("cache_creation_input_tokens", 0),
                  "cache_read_tokens": u.get("cache_read_input_tokens", 0), "output_tokens": u["output_tokens"],
                  "thinking_tokens": u.get("output_tokens_details", {}).get("thinking_tokens"), "stop_reason": resp.get("stop_reason"),
                  "returned": [c["type"] + (":" + c["name"] if c["type"] == "tool_use" else "") for c in resp["content"]],
                  **({"text_chars": len(text), "json_chars": len(text) - j, "prose_chars": j} if j >= 0 else {})})
print(json.dumps({"entries": len(E), "span_s": round(max(x[1] for v in groups.values() for x in v), 1),
                  "sources": dict(sorted(sources.items(), key=lambda kv: -kv[1]["wall_s"])), "model_calls": calls}, indent=1))
