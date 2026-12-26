"""Builds the front page from the published apps."""

import json
from datetime import date
from html import escape
from itertools import groupby
from pathlib import Path

from mail import SITE


def published(docs: Path) -> list[dict]:
    """Metadata of every bilingual app (docs/YYYY/MM-DD), newest first."""
    apps = []
    for file in docs.glob("2[0-9][0-9][0-9]/[0-9][0-9]-[0-9][0-9]/metadata.json"):
        meta = json.loads(file.read_text(encoding="utf-8-sig"))
        meta["path"] = file.parent.relative_to(docs).as_posix()
        meta["day"] = date.fromisoformat(meta["date"])
        apps.append(meta)
    return sorted(apps, key=lambda a: a["day"], reverse=True)


def _both(ja: str, en: str) -> str:
    return f'<span lang="ja">{escape(ja)}</span><span lang="en">{escape(en)}</span>'


def _text(app: dict, field: str) -> str:
    return _both(app[f"{field}_ja"], app[f"{field}_en"])


def _today(app: dict) -> str:
    day, year = app["day"], app["event_year"]
    ago = day.year - year
    when = _both(f"{year}年のこの日" if year > 0 else f"紀元前{-year}年のこの日",
                 f"{ago} years ago today" if year > 0 else f"This day in {-year} BC")
    return f"""<a class="today" href="{app['path']}/index.html">
  <div class="leaf">
    <span class="month">{_both(f"{day.year}年{day.month}月", f"{day:%B %Y}")}</span>
    <span class="day">{day.day}</span>
    <span class="ago">{when}</span>
  </div>
  <div>
    <img src="{app['path']}/thumb.jpg" alt="">
    <div class="words">
      <h2>{_text(app, 'title')}</h2>
      <p>{_text(app, 'description')}</p>
      <p class="event">{_text(app, 'event')}</p>
      <span class="play">{_both("遊ぶ", "Play")}</span>
    </div>
  </div>
</a>"""


def _card(app: dict) -> str:
    return f"""<li><a href="{app['path']}/index.html">
  <img src="{app['path']}/thumb.jpg" alt="" loading="lazy">
  <div class="words"><b>{app['day'].day}</b><h3>{_text(app, 'title')}</h3><p>{_text(app, 'event')}</p></div>
</a></li>"""


def write_index(docs: Path, template: Path) -> None:
    apps = published(docs)
    if not apps:
        return
    months = []
    for first, group in groupby(apps[1:], key=lambda a: a["day"].replace(day=1)):
        name = _both(f"{first.year}年{first.month}月", f"{first:%B %Y}")
        cards = "\n".join(map(_card, group))
        months.append(f'<h2 class="month-name">{name}</h2>\n<ul class="days">\n{cards}\n</ul>')
    html = template.read_text(encoding="utf-8")
    html = html.replace("{{IMAGE}}", f"{SITE}/{apps[0]['path']}/thumb.jpg")
    html = html.replace("{{TODAY}}", _today(apps[0])).replace("{{MONTHS}}", "\n".join(months))
    (docs / "index.html").write_text(html, encoding="utf-8", newline="\n")
