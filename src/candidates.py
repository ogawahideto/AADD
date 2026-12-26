"""Collects what happened on a given day from Wikipedia's Japanese and English day pages."""

import logging
import re
from datetime import date

import requests
from bs4 import BeautifulSoup

logger = logging.getLogger("AADD")

HEADERS = {"User-Agent": "AADD/2.0 (daily anniversary app generator)"}
ENTRY = {
    "ja": re.compile(r"^(?:紀元)?(前)?(\d+)年.*?\s*[-–—]\s*(.+)", re.S),
    "en": re.compile(r"^(?:AD\s*)?(\d+)\s*(BCE?)?.*?\s*[-–—]\s*(.+)", re.S),
}


def _events(html: bytes, lang: str) -> list[dict]:
    soup = BeautifulSoup(html, "lxml")
    heading = soup.find(id="できごと" if lang == "ja" else "Events")
    if heading is None:
        return []
    if heading.name != "h2":
        heading = heading.find_parent("h2") or heading
    found = []
    # The section is split by era, so read every list up to the next h2.
    for node in heading.find_all_next(["h2", "li"]):
        if node.name == "h2":
            break
        if node.find_parent("li"):
            continue
        for ref in node.find_all("sup"):
            ref.decompose()
        m = ENTRY[lang].match(node.get_text().strip())
        if not m:
            continue
        bc, year = (m[1], m[2]) if lang == "ja" else (m[2], m[1])
        text = re.sub(r"\s+", " ", m[3]).strip()
        found.append({"year": -int(year) if bc else int(year), "lang": lang, "text": text})
    return found


def fetch(day: date) -> list[dict]:
    """Returns every event found. An empty list is fine: the brief allows searching the web."""
    pages = {
        "ja": f"https://ja.wikipedia.org/wiki/{day.month}月{day.day}日",
        "en": f"https://en.wikipedia.org/wiki/{day:%B}_{day.day}",
    }
    events = []
    for lang, url in pages.items():
        try:
            r = requests.get(url, headers=HEADERS, timeout=20)
            r.raise_for_status()
            found = _events(r.content, lang)
        except requests.RequestException as e:
            logger.warning("Could not read the %s Wikipedia page: %s", lang, e)
            continue
        logger.info("%d events from the %s Wikipedia page", len(found), lang)
        events += found
    return events
