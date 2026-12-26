"""Runs Claude Code non-interactively on the user's own subscription."""

import json
import logging
import os
import shutil
import subprocess
from pathlib import Path

logger = logging.getLogger("AADD")

NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)
# These would take priority over the subscription token and could bill an API account.
OTHER_CREDENTIALS = (
    "ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_BASE_URL",
    "CLAUDE_CODE_USE_BEDROCK", "CLAUDE_CODE_USE_VERTEX", "CLAUDE_CODE_USE_FOUNDRY",
)


class ClaudeError(RuntimeError):
    pass


def _executable() -> str:
    # The npm launcher is a .cmd file, which mangles quoted arguments; use the program behind it.
    found = shutil.which("claude")
    if not found:
        raise ClaudeError("claude コマンドが見つかりません")
    exe = Path(found).parent / "node_modules/@anthropic-ai/claude-code/bin/claude.exe"
    return str(exe) if exe.exists() else found


def run(prompt: str, *, cwd: Path, token: str, model: str, tools: str, allowed: list[str],
        budget: float, timeout_min: int, session: str = "", resume: bool = False,
        schema: dict | None = None) -> dict:
    """Runs one prompt and returns Claude Code's result object. Raises ClaudeError on failure."""
    cmd = [
        _executable(), "-p", "--model", model, "--output-format", "json",
        "--safe-mode", "--restricted", "--strict-mcp-config",
        "--tools", tools, "--allowedTools", *allowed,
        "--permission-mode", "acceptEdits", "--permission-prompts", "none",
        "--max-budget-usd", str(budget),
    ]
    if session:
        cmd += ["--resume" if resume else "--session-id", session]
    if schema:
        cmd += ["--json-schema", json.dumps(schema)]
    env = {k: v for k, v in os.environ.items() if k not in OTHER_CREDENTIALS}
    env["CLAUDE_CODE_OAUTH_TOKEN"] = token

    proc = subprocess.Popen(cmd, cwd=cwd, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                            stderr=subprocess.PIPE, encoding="utf-8", errors="replace",
                            creationflags=NO_WINDOW)
    try:
        out, err = proc.communicate(prompt, timeout=timeout_min * 60)
    except subprocess.TimeoutExpired:
        # Also ends the browser and node processes it started.
        subprocess.run(["taskkill", "/T", "/F", "/PID", str(proc.pid)], capture_output=True,
                       creationflags=NO_WINDOW)
        proc.communicate()
        raise ClaudeError(f"{timeout_min}分以内に終わりませんでした")
    try:
        result = json.loads(out)
    except ValueError:
        raise ClaudeError((err or out).strip()[-500:] or f"終了コード {proc.returncode}")
    logger.info("Claude finished: %.0f min, %s turns, $%.2f API-equivalent",
                result.get("duration_ms", 0) / 60000, result.get("num_turns"),
                result.get("total_cost_usd", 0))
    if result.get("is_error"):
        raise ClaudeError(str(result.get("result") or result.get("subtype"))[:500])
    return result
