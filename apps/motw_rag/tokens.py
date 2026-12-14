"""The shared daily token budget. An unreachable tracker never blocks the Keeper, but is reported."""

import httpx

from config import DAILY_LIMIT, TRACKER_URL
from errors import AppError


def get_used() -> int:
    try:
        res = httpx.get(TRACKER_URL, timeout=5.0)
        res.raise_for_status()
        return int(res.json()["tokens"])
    except (httpx.HTTPError, ValueError, KeyError) as exc:
        raise AppError(f"Token tracker unreachable: {exc}", "tracker_unreachable", 502) from exc


def report(count: int) -> list[str]:
    """Add to today's total. Returns warnings, because the work it counts already succeeded."""
    try:
        httpx.post(TRACKER_URL, json={"tokens": count}, timeout=5.0).raise_for_status()
        return []
    except httpx.HTTPError as exc:
        return [f"{count:,} tokens were used but not recorded in the tracker: {exc}"]


def check_budget(override: bool) -> tuple[int | None, list[str]]:
    """Today's usage and any warnings. Raises when over the limit, unless overridden."""
    try:
        used = get_used()
    except AppError as exc:
        return None, [f"{exc.message}. Today's limit was not checked."]
    if used >= DAILY_LIMIT and not override:
        raise AppError(
            f"Daily token limit reached ({used:,} / {DAILY_LIMIT:,}).",
            "limit_exceeded", 429, used=used, limit=DAILY_LIMIT,
        )
    return used, []
