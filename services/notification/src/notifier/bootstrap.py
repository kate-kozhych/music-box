from __future__ import annotations

import asyncio
import contextlib
import logging
from collections.abc import Awaitable, Callable
from typing import Literal

log = logging.getLogger(__name__)

BootstrapState = Literal["pending", "ready", "stopped"]


class StoreBootstrap:
    def __init__(
        self,
        initialise: Callable[[], Awaitable[None]],
        *,
        initial_backoff: float = 1.0,
        max_backoff: float = 30.0,
    ) -> None:
        self._initialise = initialise
        self._initial_backoff = initial_backoff
        self._max_backoff = max_backoff
        self._stopping = asyncio.Event()
        self._state: BootstrapState = "pending"

    @property
    def state(self) -> BootstrapState:
        return self._state

    @property
    def ready(self) -> bool:
        return self._state == "ready"

    def stop(self) -> None:
        self._stopping.set()
        if not self.ready:
            self._state = "stopped"

    async def attempt(self) -> bool:
        if self.ready:
            return True
        try:
            await self._initialise()
        except Exception:
            log.warning(
                "Mongo initialisation failed; consumers stay stopped and readiness is false",
                exc_info=True,
            )
            return False
        if not self._stopping.is_set():
            self._state = "ready"
        return self.ready

    async def wait_until_ready(self) -> bool:
        backoff = self._initial_backoff
        while not self._stopping.is_set():
            if await self.attempt():
                return True
            with contextlib.suppress(TimeoutError):
                await asyncio.wait_for(self._stopping.wait(), timeout=backoff)
            backoff = min(backoff * 2, self._max_backoff)
        return False
