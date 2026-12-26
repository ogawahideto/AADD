"""Commits a finished app and pushes it to GitHub Pages."""

import json
import logging
import shutil
import subprocess
from datetime import date
from html import escape
from pathlib import Path

import checks
import pages
from claude_cli import NO_WINDOW
from mail import SITE

logger = logging.getLogger("AADD")
BRANCH = "main"


class PublishError(RuntimeError):
    pass


def _git(root: Path, *args: str) -> str:
    r = subprocess.run(["git", *args], cwd=root, capture_output=True, encoding="utf-8",
                       errors="replace", timeout=180, creationflags=NO_WINDOW)
    if r.returncode:
        raise PublishError(f"git {args[0]}: {(r.stderr or r.stdout).strip()[-400:]}")
    return r.stdout.strip()


def _add_card(page: Path, meta: dict, url: str) -> None:
    """Gives links to the app a picture and title on X and elsewhere."""
    tags = {"og:type": "website", "og:url": f"{url}/", "og:title": meta["title_ja"],
            "og:description": meta["description_ja"], "og:image": f"{url}/thumb.jpg"}
    html = page.read_text(encoding="utf-8")
    lines = [f'<meta property="{k}" content="{escape(v)}">' for k, v in tags.items()]
    lines.append('<meta name="twitter:card" content="summary_large_image">\n')
    page.write_text(html.replace("<title", "\n".join(lines) + "<title", 1), encoding="utf-8", newline="\n")


def publish(root: Path, app: Path, day: date) -> str:
    """Safe to call again after a failure: it picks up wherever the last attempt stopped.

    Returns the app's public address.
    """
    meta = json.loads((app / "metadata.json").read_text(encoding="utf-8-sig"))
    if _git(root, "branch", "--show-current") != BRANCH:
        raise PublishError(f"{BRANCH} ブランチではないため、公開しませんでした")
    _git(root, "fetch", "origin", BRANCH)
    _git(root, "merge", "--ff-only", f"origin/{BRANCH}")

    docs = root / "docs"
    target = docs / f"{day:%Y}" / f"{day:%m-%d}"
    target.mkdir(parents=True, exist_ok=True)
    for name in checks.FILES:
        shutil.copyfile(app / name, target / name)
    url = f"{SITE}/{day:%Y}/{day:%m-%d}"
    _add_card(target / "index.html", meta, url)
    pages.write_index(docs, root / "data" / "templates" / "index_template.html")

    # Only these paths: other work in this folder must never be swept into a publish.
    paths = [target.relative_to(root).as_posix(), "docs/index.html"]
    _git(root, "add", "--", *paths)
    if _git(root, "status", "--porcelain", "--", *paths):
        _git(root, "commit", "-m", f"Add web app for {day}: {meta['title_en']}", "--", *paths)
    _git(root, "push", "origin", BRANCH)
    logger.info("Published %s", url)
    return f"{url}/"
