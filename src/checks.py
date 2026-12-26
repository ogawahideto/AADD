"""Decides whether a generated app may be published, without relying on its author's word."""

import json
import logging
import re
import shutil
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import claude_cli
import mail

logger = logging.getLogger("AADD")

PLAYTEST = Path(__file__).resolve().parent.parent / "tools" / "playtest.mjs"
FILES = ("index.html", "style.css", "app.js", "metadata.json", "facts.json", "thumb.jpg")
TEXT_FIELDS = ("title_ja", "title_en", "description_ja", "description_en",
               "event_ja", "event_en", "play_ja", "post_ja")
NETWORK_CALL = re.compile(
    r"\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts|\bimport\s*\(")
REAL_INPUT = {"click", "drag", "key", "wait", "until", "shot", "ms"}
LONGEST_WAIT = 20_000
# Lets a playthrough watch the game, as a player would, but never change it.
_LOOK = r"window\.__game\.\w+\s*(?:===|!==|<=|>=|<|>)\s*(?:-?[\d.]+|'[\w-]*'|true|false)"
WATCH = re.compile(rf"{_LOOK}(?:\s*(?:&&|\|\|)\s*{_LOOK})*")


def _load(path: Path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def check_files(work: Path, day: str) -> list[str]:
    app = work / "app"
    missing = [f for f in FILES if not (app / f).is_file()]
    if missing:
        return [f"app/ に {', '.join(missing)} がありません"]
    problems = []
    extra = sorted(str(p.relative_to(app)) for p in app.rglob("*")
                   if p.is_file() and str(p.relative_to(app)) not in FILES)
    if extra:
        problems.append(f"app/ に余分なファイルがあります: {', '.join(extra)}")
    size = sum((app / f).stat().st_size for f in FILES)
    if size > 2_000_000:
        problems.append(f"app/ が合計 {size // 1000}KB あります。2000KB以下にしてください")

    try:
        meta = _load(app / "metadata.json")
        if meta.get("date") != day:
            problems.append(f"metadata.json の date は {day} にしてください")
        if type(meta.get("event_year")) is not int or meta["event_year"] == 0:
            problems.append("metadata.json の event_year に出来事の年を整数で入れてください")
        problems += [f"metadata.json の {k} が空です" for k in TEXT_FIELDS
                     if not isinstance(meta.get(k), str) or not meta[k].strip()]
        if not mail.post_fits(str(meta.get("post_ja"))):
            problems.append("metadata.json の post_ja が長すぎます。90字以内にしてください")
    except (ValueError, AttributeError) as e:
        problems.append(f"metadata.json を読めません: {e}")
    try:
        facts = _load(app / "facts.json")
        if len(facts) < 3 or not all(f["claim_ja"].strip() and f["source"].startswith("https://")
                                     for f in facts):
            problems.append("facts.json には、https の出典が付いた事実が3つ以上必要です")
    except (ValueError, KeyError, TypeError, AttributeError) as e:
        problems.append(f"facts.json の形式が違います: {e!r}")

    html = (app / "index.html").read_text(encoding="utf-8")
    js = (app / "app.js").read_text(encoding="utf-8")
    if "../../index.html" not in html:
        problems.append("index.html に一覧へ戻るリンク ../../index.html がありません")
    if "<title" not in html:
        problems.append("index.html に title 要素がありません")
    if "Claude" not in html + js:
        problems.append("AI（Claude）が作ったことの表示がありません")
    if m := NETWORK_CALL.search(html + js):
        problems.append(f"外部と通信できる呼び出しは使えません: {m[0]}")
    return problems


def _play(work: Path, name: str, plan: dict) -> list[str]:
    steps = work / "test" / f"_{name}.json"
    steps.write_text(json.dumps(plan, ensure_ascii=False), encoding="utf-8")
    try:
        r = subprocess.run([shutil.which("node") or "node", str(PLAYTEST), "app/index.html", str(steps)],
                           cwd=work, capture_output=True, encoding="utf-8", errors="replace",
                           timeout=400, creationflags=claude_cli.NO_WINDOW)
    except subprocess.TimeoutExpired:
        return [f"{name}: 時間内に終わりませんでした"]
    if r.returncode == 0:
        return []
    fails = [line for line in r.stdout.splitlines() if line.startswith("FAIL")]
    return [f"{name}: {f}" for f in fails or [(r.stderr or r.stdout).strip()[-300:]]]


def _final_plan(work: Path, name: str) -> tuple[dict | None, str]:
    """Loads the author's playthrough and makes sure it can only win by playing."""
    file = f"test/final-{name}.json"
    try:
        plan = _load(work / file)
        width = plan["viewport"][0]
        steps = plan["steps"]
        used = {k for s in steps for k in s}
    except (OSError, ValueError, KeyError, TypeError, IndexError) as e:
        return None, f"{file} を読めません: {e!r}"
    if used - REAL_INPUT:
        return None, f"{file} で使えない手順があります: {', '.join(sorted(used - REAL_INPUT))}"
    if bad := [s["until"] for s in steps if "until" in s and not WATCH.fullmatch(str(s["until"]))]:
        return None, (f"{file} の until には、window.__game の値と定数の比較だけを書けます: {bad[0]}")
    if any(s.get("wait", 0) > LONGEST_WAIT for s in steps):
        return None, (f"{file} に20秒を超える wait があります。時間切れを待つ手順は、遊べることの確認になりません。"
                      "上手に遊んで、良い結果で終わる手順にしてください。間合いが要る場面は "
                      "{\"until\":\"window.__game.angle > 0.5\"} のように状態を見て待てます")
    if name == "phone" and not (plan.get("touch") and width <= 400):
        return None, f"{file} は touch:true、幅400以下にしてください"
    if name == "pc" and (plan.get("touch") or width < 1200):
        return None, f"{file} は touch なし、幅1200以上にしてください"
    lang = "ja" if name == "phone" else "en"
    done = "!!window.__game && window.__game.done === "
    return {
        "viewport": plan["viewport"], "touch": name == "phone", "lang": lang,
        "steps": [{"expect": done + "false"}, *[s for s in steps if "shot" not in s],
                  {"wait": 500}, {"expect": done + "true"}, {"expect": "window.__game.won === true"},
                  {"shot": f"shots/end-{name}-{lang}.png"}],
    }, ""


def check_play(work: Path) -> list[str]:
    """Replays the full game and opens it at each size and language."""
    problems, plans = [], {}
    for name in ("phone", "pc"):
        plan, problem = _final_plan(work, name)
        if plan:
            plans[f"final-{name}"] = plan
        else:
            problems.append(problem)
    for lang in ("ja", "en"):
        for name, viewport in (("phone", [360, 640]), ("pc", [1280, 800])):
            plans[f"open-{name}-{lang}"] = {
                "viewport": viewport, "touch": name == "phone", "lang": lang,
                "steps": [{"wait": 1500}, {"expect": f"document.documentElement.lang === '{lang}'"},
                          {"shot": f"shots/check-{name}-{lang}.png"}],
            }
    with ThreadPoolExecutor(2) as pool:
        for found in pool.map(lambda kv: _play(work, *kv), plans.items()):
            problems += found
    return problems


REVIEW_SCHEMA = {
    "type": "object", "additionalProperties": False, "required": ["problems"],
    "properties": {"problems": {"type": "array", "items": {
        "type": "object", "additionalProperties": False, "required": ["quote", "problem", "evidence"],
        "properties": {"quote": {"type": "string"}, "problem": {"type": "string"},
                       "evidence": {"type": "string"}}}}},
}


def review(work: Path, brief: str, token: str) -> list[str]:
    """A second Claude, which did not write the app, checks its facts and its screens."""
    result = claude_cli.run(
        brief, cwd=work, token=token, model="sonnet", tools="Read,Glob,Grep,WebSearch,WebFetch",
        allowed=["WebSearch", "WebFetch"], budget=3, timeout_min=30, schema=REVIEW_SCHEMA)
    answer = result.get("structured_output")
    if not isinstance(answer, dict) or not isinstance(answer.get("problems"), list):
        raise claude_cli.ClaudeError("公開前の確認の結果を読み取れませんでした")
    return [f"「{p['quote']}」— {p['problem']}（根拠: {p['evidence']}）" for p in answer["problems"]]
