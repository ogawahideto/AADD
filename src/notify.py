"""Shows a Windows notification."""

import logging
import os
import subprocess

from claude_cli import NO_WINDOW

logger = logging.getLogger("AADD")

SCRIPT = r"""
$ErrorActionPreference = 'Stop'
[void][Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]
$xml = [Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent('ToastText02')
$text = $xml.GetElementsByTagName('text')
[void]$text.Item(0).AppendChild($xml.CreateTextNode($env:AADD_TITLE))
[void]$text.Item(1).AppendChild($xml.CreateTextNode($env:AADD_BODY))
$app = '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\WindowsPowerShell\v1.0\powershell.exe'
[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($app).Show([Windows.UI.Notifications.ToastNotification]::new($xml))
"""


def notify(title: str, body: str) -> None:
    # Text travels in environment variables so that it is never read as code.
    env = {**os.environ, "AADD_TITLE": title, "AADD_BODY": body[:200]}
    try:
        r = subprocess.run(["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", SCRIPT],
                           env=env, capture_output=True, timeout=30, creationflags=NO_WINDOW)
        if r.returncode:
            logger.warning("Notification failed: %s", r.stderr[-300:])
    except (OSError, subprocess.TimeoutExpired) as e:
        logger.warning("Notification failed: %s", e)
