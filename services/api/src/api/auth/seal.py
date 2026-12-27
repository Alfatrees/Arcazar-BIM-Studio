"""Seals what must never stand in the clear in the database: a person's key, and later the sign-in
of a tool server (B0.29 R4). AES-256 in GCM; what is sealed is bound to where it belongs, so that a
stored value copied to another account does not open. The sealing key stands outside the database."""

import base64
import binascii
import json
import os

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

FORM = b"\x01"  # the way it is sealed, so that another way can follow
NONCE = 12


class Unreadable(Exception):
    """It does not open: another sealing key, another place, or a damaged value."""


def key_of(text: str) -> bytes:
    """The sealing key: 32 bytes in base 64."""
    try:
        found = base64.b64decode(text, validate=True)
    except binascii.Error, ValueError:
        found = b""
    if len(found) != 32:
        raise ValueError("a sealing key is 32 bytes in base 64")
    return found


def _place(parts: tuple[str, ...]) -> bytes:
    return FORM + json.dumps(parts).encode()


def sealed(key: str, secret: str, *place: str) -> bytes:
    nonce = os.urandom(NONCE)
    return FORM + nonce + AESGCM(key_of(key)).encrypt(nonce, secret.encode(), _place(place))


def opened(key: str, box: bytes, *place: str) -> str:
    if box[:1] != FORM or len(box) < 1 + NONCE + 16:
        raise Unreadable
    try:
        found = AESGCM(key_of(key)).decrypt(box[1 : 1 + NONCE], box[1 + NONCE :], _place(place))
    except InvalidTag:
        raise Unreadable from None
    return found.decode()
