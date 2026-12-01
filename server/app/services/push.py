from __future__ import annotations

import base64
import json
from dataclasses import dataclass
from typing import Any

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec
from pywebpush import WebPushException, webpush

GONE_STATUSES = {404, 410}


class PushGone(Exception):
    pass


@dataclass(frozen=True)
class VapidKeys:
    public_key: str
    private_key: str
    subject: str


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def generate_vapid_keys() -> tuple[str, str]:
    private = ec.generate_private_key(ec.SECP256R1())
    raw_private = private.private_numbers().private_value.to_bytes(32, "big")
    raw_public = private.public_key().public_bytes(
        serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint
    )
    return _b64url(raw_public), _b64url(raw_private)


class PushSender:
    def __init__(self, keys: VapidKeys, ttl_seconds: int = 3600, timeout: float = 10.0):
        self.keys = keys
        self.ttl_seconds = ttl_seconds
        self.timeout = timeout

    def send(self, subscription: dict[str, Any], payload: dict[str, Any]) -> bool:
        try:
            webpush(
                subscription_info={
                    "endpoint": subscription["endpoint"],
                    "keys": {"p256dh": subscription["p256dh"], "auth": subscription["auth"]},
                },
                data=json.dumps(payload, ensure_ascii=False),
                vapid_private_key=self.keys.private_key,
                vapid_claims={"sub": self.keys.subject},
                ttl=self.ttl_seconds,
                timeout=self.timeout,
            )
        except WebPushException as exc:
            status = exc.response.status_code if exc.response is not None else None
            if status in GONE_STATUSES:
                raise PushGone(subscription["endpoint"]) from exc
            return False
        return True
