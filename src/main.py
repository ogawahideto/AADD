"""Makes today's app with Claude Code, checks it, and publishes it.

    python src/main.py                      build, check and publish today's app
    python src/main.py --no-publish         stop once the app has passed its checks
    python src/main.py --date 2027-01-01 --no-publish    prepare a day in advance

Running it again continues from where the last run stopped, and does nothing once the day's
app is out. The scheduled task relies on this to retry later in the day.
"""

import argparse
import ctypes
import json
import msvcrt
import shutil
import sys
import uuid
from datetime import date, timedelta
from pathlib import Path

from dotenv import dotenv_values

import candidates
import checks
import claude_cli
import mail
import pages
import publish
from notify import notify
from utils.logger import setup_logger

ROOT = Path(__file__).resolve().parent.parent
WORK = ROOT / "work"
MODEL = "opus"  # The alias follows new releases, so a retired model cannot stop the site again.
BUILD_TOOLS = "Read,Write,Edit,Glob,Grep,Bash,WebSearch,WebFetch"
BUILD_ALLOWED = ["Bash(node ../../tools/playtest.mjs *)", "WebSearch", "WebFetch"]
REPAIRS = 2
KEEP_DAYS = 14
ES_CONTINUOUS, ES_SYSTEM_REQUIRED = 0x80000000, 0x00000001

logger = setup_logger(ROOT / "logs")


class State:
    """What has been done for one day, kept beside its work folder."""

    def __init__(self, day: date):
        self.file = WORK / f"{day}.json"
        self.data = json.loads(self.file.read_text(encoding="utf-8")) if self.file.exists() else {}

    def __getitem__(self, key):
        return self.data.get(key)

    def set(self, **values):
        self.data.update(values)
        self.file.write_text(json.dumps(self.data, ensure_ascii=False, indent=1), encoding="utf-8")


def read_token() -> str:
    token = dotenv_values(ROOT / ".env").get("CLAUDE_CODE_OAUTH_TOKEN")
    if not token:
        raise claude_cli.ClaudeError(".env に CLAUDE_CODE_OAUTH_TOKEN がありません")
    return token


def fill(name: str, day: date) -> str:
    text = (ROOT / "data" / name).read_text(encoding="utf-8")
    values = {"{date}": str(day), "{date_en}": f"{day:%B} {day.day}, {day.year}",
              "{month_day}": f"{day.month}月{day.day}日"}
    for key, value in values.items():
        text = text.replace(key, value)
    return text


def recent_apps() -> list[dict]:
    """What the next app should not repeat, including apps prepared but not yet published."""
    keep = ("date", "title_ja", "event_ja", "play_ja", "tags")
    apps = {str(a["date"]): a for a in pages.published(ROOT / "docs")}
    for file in WORK.glob("*/app/metadata.json"):
        try:
            meta = json.loads(file.read_text(encoding="utf-8-sig"))
            apps.setdefault(str(meta["date"]), meta)
        except (ValueError, KeyError, TypeError):
            continue
    newest = sorted(apps.values(), key=lambda a: str(a["date"]), reverse=True)[:30]
    return [{k: a.get(k) for k in keep} for a in newest]


def prepare(work: Path, day: date) -> None:
    for name in ("app", "test", "shots"):
        (work / name).mkdir(parents=True, exist_ok=True)
    recent = [a for a in recent_apps() if a["date"] != str(day)]
    files = {"candidates.json": candidates.fetch(day), "recent.json": recent}
    for name, content in files.items():
        (work / name).write_text(json.dumps(content, ensure_ascii=False, indent=1), encoding="utf-8")
    (work / "brief.md").write_text(fill("brief.md", day), encoding="utf-8")


def ask_author(prompt: str, work: Path, state: State, token: str) -> None:
    """Sends a message to the Claude session that is writing the day's app."""
    resume = bool(state["session"])
    if not resume:
        state.set(session=str(uuid.uuid4()))
    result = claude_cli.run(
        prompt, cwd=work, token=token, model=MODEL, tools=BUILD_TOOLS, allowed=BUILD_ALLOWED,
        budget=12, timeout_min=90, session=state["session"], resume=resume)
    logger.info("Author's report:\n%s", result.get("result"))


def inspect(work: Path, day: date, token: str) -> list[str]:
    """The review costs usage, so it only runs on an app that already works."""
    problems = checks.check_files(work, str(day))
    if (work / "app" / "index.html").is_file():
        problems += checks.check_play(work)
    return problems or checks.review(work, fill("review.md", day), token)


def build(day: date, state: State) -> None:
    """Leaves an app that has passed every check in the day's work folder."""
    token = read_token()
    work = WORK / str(day)
    if not state["session"]:
        prepare(work, day)
        ask_author("brief.md を読み、その指示どおりに今日の1本を完成させてください。", work, state, token)
        state.set(written=True)
    elif not state["written"]:
        try:
            ask_author("途中で中断されました。brief.md を読み直し、それに沿って、続きから完成させてください。",
                       work, state, token)
        except claude_cli.ClaudeError as e:
            if "No conversation found" not in str(e):
                raise
            state.set(session=None)  # It had stopped before it began.
            return build(day, state)
        state.set(written=True)

    for attempt in range(REPAIRS + 1):
        problems = inspect(work, day, token)
        if not problems:
            state.set(ready=True)
            logger.info("The app for %s passed every check", day)
            return
        logger.warning("Check %d found problems:\n- %s", attempt + 1, "\n- ".join(problems))
        if attempt < REPAIRS:
            ask_author("公開前の検査で、次の問題が見つかりました。直して、もう一度自分で遊んで確かめてください。"
                       "指摘のほうが誤りだと確認できた場合は、誤解されない書き方に変えてください。\n\n- "
                       + "\n- ".join(problems), work, state, token)
    raise RuntimeError("検査に合格しなかったため、公開しませんでした: " + problems[0])


def clean_up(today: date) -> None:
    for folder in WORK.glob("????-??-??"):
        if folder.is_dir() and date.fromisoformat(folder.name) < today - timedelta(KEEP_DAYS):
            shutil.rmtree(folder, ignore_errors=True)


def announce(day: date, state: State) -> None:
    """Emails the owner a link that opens X with today's post already written."""
    app = WORK / str(day) / "app"
    meta = json.loads((app / "metadata.json").read_text(encoding="utf-8-sig"))
    live = mail.wait_until_live(state["url"])
    state.set(mailed=mail.send(mail.published_message(meta, state["url"], app / "thumb.jpg", live)))


def run(day: date, may_publish: bool) -> None:
    state = State(day)
    if state["published"]:
        logger.info("The app for %s is already published", day)
        if not state["mailed"]:
            announce(day, state)
        return
    if not state["ready"]:
        build(day, state)
    if not may_publish:
        logger.info("Ready but not published: %s", WORK / str(day) / "app" / "index.html")
        return
    url = publish.publish(ROOT, WORK / str(day) / "app", day)
    state.set(published=True, url=url)
    announce(day, state)
    clean_up(day)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--date", type=date.fromisoformat, default=date.today())
    parser.add_argument("--no-publish", action="store_true")
    args = parser.parse_args()
    if args.date > date.today() and not args.no_publish:
        parser.error("a future date needs --no-publish")

    WORK.mkdir(exist_ok=True)
    with open(WORK / "lock", "w") as lock:
        try:
            msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
        except OSError:
            logger.info("Another run is in progress")
            return 0
        logger.info("=== %s ===", args.date)
        # Windows would otherwise put a PC it woke for this back to sleep partway through.
        ctypes.windll.kernel32.SetThreadExecutionState(ES_CONTINUOUS | ES_SYSTEM_REQUIRED)
        try:
            run(args.date, not args.no_publish)
        except Exception as e:
            logger.error("Failed: %s", e, exc_info=True)
            notify(f"AADD: {args.date} のアプリを公開できませんでした", str(e))
            mail.send(mail.failed_message(str(args.date), str(e)))
            return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
