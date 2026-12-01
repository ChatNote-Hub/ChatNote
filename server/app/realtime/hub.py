from __future__ import annotations

import asyncio
import threading
from collections import defaultdict
from collections.abc import Iterable
from typing import Any

Event = dict[str, Any]
QUEUE_SIZE = 256


class Subscription:
    def __init__(self, user_id: str, loop: asyncio.AbstractEventLoop):
        self.user_id = user_id
        self.loop = loop
        self.queue: asyncio.Queue[Event] = asyncio.Queue(maxsize=QUEUE_SIZE)

    def push(self, event: Event) -> None:
        if self.queue.full():
            return
        self.queue.put_nowait(event)


class EventHub:
    def __init__(self) -> None:
        self._subscriptions: dict[str, set[Subscription]] = defaultdict(set)
        self._lock = threading.Lock()

    def subscribe(self, user_id: str) -> Subscription:
        subscription = Subscription(user_id, asyncio.get_running_loop())
        with self._lock:
            self._subscriptions[user_id].add(subscription)
        return subscription

    def unsubscribe(self, subscription: Subscription) -> None:
        with self._lock:
            subscriptions = self._subscriptions.get(subscription.user_id)
            if subscriptions is not None:
                subscriptions.discard(subscription)
                if not subscriptions:
                    del self._subscriptions[subscription.user_id]

    def is_online(self, user_id: str) -> bool:
        with self._lock:
            return bool(self._subscriptions.get(user_id))

    def online(self, user_ids: Iterable[str]) -> set[str]:
        with self._lock:
            return {user_id for user_id in user_ids if self._subscriptions.get(user_id)}

    def publish(self, user_ids: Iterable[str], event: Event) -> None:
        with self._lock:
            targets = [sub for user_id in set(user_ids) for sub in self._subscriptions.get(user_id, ())]
        for subscription in targets:
            subscription.loop.call_soon_threadsafe(subscription.push, event)
