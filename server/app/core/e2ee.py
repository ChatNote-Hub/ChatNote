from __future__ import annotations

import base64
import binascii

from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.serialization import load_der_public_key

ENCRYPTED = "chiffre"


class InvalidPublicKey(ValueError):
    pass


def check_public_key(encoded: str) -> str:
    try:
        key = load_der_public_key(base64.b64decode(encoded, validate=True))
    except (binascii.Error, ValueError) as exc:
        raise InvalidPublicKey("Clé publique illisible.") from exc
    if not isinstance(key, ec.EllipticCurvePublicKey) or not isinstance(key.curve, ec.SECP256R1):
        raise InvalidPublicKey("La clé publique doit être une clé ECDH P-256.")
    return encoded
