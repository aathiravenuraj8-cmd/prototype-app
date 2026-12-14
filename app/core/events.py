"""In-process pub/sub that feeds the analyst SSE stream with live decisions.

Endpoints run in FastAPI's thread pool, so publishing hands each event to the
subscriber's event loop with call_soon_threadsafe.
"""

from __future__ import annotations

import asyncio
from typing import Any

Event = dict[str, Any]
_subscribers: dict[asyncio.Queue[Event], asyncio.AbstractEventLoop] = {}


def subscribe() -> asyncio.Queue[Event]:
    q: asyncio.Queue[Event] = asyncio.Queue(maxsize=100)
    _subscribers[q] = asyncio.get_running_loop()
    return q


def unsubscribe(q: asyncio.Queue[Event]) -> None:
    _subscribers.pop(q, None)


def _put(q: asyncio.Queue[Event], event: Event) -> None:
    try:
        q.put_nowait(event)
    except asyncio.QueueFull:
        pass


def publish(event: Event) -> None:
    for q, loop in list(_subscribers.items()):
        if loop.is_closed():
            unsubscribe(q)
            continue
        loop.call_soon_threadsafe(_put, q, event)
