"""Emails the owner: a ready-to-send X post when an app is out, or what went wrong."""

import logging
import smtplib
import ssl
import time
import unicodedata
from email.message import EmailMessage
from email.utils import make_msgid
from html import escape
from pathlib import Path
from urllib.parse import urlencode

import requests
from dotenv import dotenv_values

logger = logging.getLogger("AADD")

SITE = "https://ogawahideto.github.io/AADD"
ENV = Path(__file__).resolve().parent.parent / ".env"
# Ends every post, so readers know what they are looking at whatever the day's text says.
ABOUT = "\n\n🤖 その日の記念日をもとに、AIのClaudeが毎日自動で作っているアプリです"
POST_LIMIT = 280 - 24  # X counts every link as 23, plus the space before it.


def _weight(text: str) -> int:
    """X counts Japanese characters and emoji as two."""
    return sum(1 if ord(c) < 0x1100 else 2 for c in unicodedata.normalize("NFC", text))


def post_fits(text: str) -> bool:
    """Whether the day's text leaves room for ABOUT and the link."""
    return _weight(text + ABOUT) <= POST_LIMIT


def post_text(meta: dict) -> str:
    title = f"「{meta['title_ja']}」"
    for text in (meta.get("post_ja"), f"今日は何の日？\n\n{meta['event_ja']}\n\n{title}", title):
        if text and post_fits(text):
            return text + ABOUT
    return "今日の1本" + ABOUT


def post_link(meta: dict, url: str) -> str:
    return "https://x.com/intent/post?" + urlencode({"text": post_text(meta), "url": url})


def wait_until_live(url: str, minutes: int = 10) -> bool:
    """GitHub Pages takes a few minutes; a link that is not up yet would post without its card."""
    for _ in range(minutes * 3):
        try:
            if requests.get(url, timeout=15).status_code == 200:
                return True
        except requests.RequestException:
            pass
        time.sleep(20)
    return False


def published_message(meta: dict, url: str, thumb: Path, live: bool) -> EmailMessage:
    link = post_link(meta, url)
    note = "" if live else "サイトへの反映に時間がかかっています。アプリが開けることを確かめてから投稿してください。"
    msg = EmailMessage()
    msg["Subject"] = f"今日の1本：{' '.join(meta['title_ja'].split())}"
    msg.set_content(f"{meta['title_ja']}\n{meta['description_ja']}\n\n"
                    f"Xに投稿する:\n{link}\n\n先に遊んでみる:\n{url}\n\n{note}")
    cid = make_msgid()
    button = "display:inline-block;padding:14px 26px;border-radius:4px;font-weight:bold;text-decoration:none;"
    msg.add_alternative(f"""<div style="max-width:520px;font-family:sans-serif;line-height:1.7;color:#1d2321">
<img src="cid:{cid[1:-1]}" alt="" style="width:100%;border-top:8px solid #c8321f">
<h1 style="font-size:22px;margin:16px 0 4px">{escape(meta['title_ja'])}</h1>
<p style="margin:0 0 18px">{escape(meta['description_ja'])}</p>
<p><a href="{escape(link)}" style="{button}background:#1d2321;color:#fff">Xに投稿する</a></p>
<p><a href="{escape(url)}" style="{button}border:1px solid #1d2321;color:#1d2321">先に遊んでみる</a></p>
<p style="color:#c8321f">{note}</p>
<p style="color:#5c6763;font-size:13px;white-space:pre-line">投稿される文章:
{escape(post_text(meta))}</p></div>""", subtype="html")
    msg.get_payload()[1].add_related(thumb.read_bytes(), "image", "jpeg", cid=cid)
    return msg


def failed_message(day: str, reason: str) -> EmailMessage:
    msg = EmailMessage()
    msg["Subject"] = f"AADD: {day} のアプリを公開できませんでした"
    msg.set_content(f"{reason}\n\n5時と11時に失敗した場合は、次の回で自動的に続きから再挑戦します。"
                    "\n詳しい記録: logs/aadd.log")
    return msg


def send(msg: EmailMessage) -> bool:
    """Sends to the owner's own Gmail address. Never raises: mail must not undo a publish."""
    env = dotenv_values(ENV)
    address = (env.get("GMAIL_ADDRESS") or "").strip()
    password = "".join((env.get("GMAIL_APP_PASSWORD") or "").split())
    if not address or not password:
        logger.warning("Mail is not set up in .env; nothing was sent")
        return False
    msg["From"] = msg["To"] = address
    try:
        with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=30,
                              context=ssl.create_default_context()) as smtp:
            smtp.login(address, password)
            smtp.send_message(msg)
    except (OSError, smtplib.SMTPException) as e:
        logger.error("Could not send mail: %s", e)
        return False
    logger.info("Mail sent: %s", msg["Subject"])
    return True
