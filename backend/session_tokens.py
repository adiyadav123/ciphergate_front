import time
from typing import Any

import jwt


_ALGORITHM = "HS256"
_ISSUER = "ciphergate"
_AUDIENCE = "ciphergate-api"
_PURPOSE_LIFETIMES_SECONDS = {
    "pre_auth": 600,
    "access": 3_600,
    "reauth": 604_800,
}


def issue_credential(
    subject: str,
    purpose: str,
    signing_secret: str,
    *,
    session_id: str,
    mfa_verified_at: int | None = None,
    now: int | None = None,
) -> str:
    if purpose not in _PURPOSE_LIFETIMES_SECONDS:
        raise ValueError(f"Unsupported credential purpose: {purpose}")
    if not session_id:
        raise ValueError("session_id is required")

    issued_at = int(time.time()) if now is None else now
    claims: dict[str, Any] = {
        "sub": subject,
        "purpose": purpose,
        "sid": session_id,
        "iat": issued_at,
        "exp": issued_at + _PURPOSE_LIFETIMES_SECONDS[purpose],
        "iss": _ISSUER,
        "aud": _AUDIENCE,
    }
    if mfa_verified_at is not None:
        claims["mfa_verified_at"] = mfa_verified_at

    return jwt.encode(claims, signing_secret, algorithm=_ALGORITHM)


def verify_credential(
    token: str,
    expected_purpose: str,
    signing_secret: str,
    *,
    now: int | None = None,
) -> dict:
    if expected_purpose not in _PURPOSE_LIFETIMES_SECONDS:
        raise jwt.InvalidTokenError("Unsupported credential purpose")

    claims = jwt.decode(
        token,
        signing_secret,
        algorithms=[_ALGORITHM],
        audience=_AUDIENCE,
        issuer=_ISSUER,
        options={
            "require": ["sub", "purpose", "sid", "iat", "exp"],
            "verify_exp": False,
            "verify_iat": False,
        },
    )
    if claims["purpose"] != expected_purpose:
        raise jwt.InvalidTokenError("Credential purpose does not match")

    current_time = int(time.time()) if now is None else now
    issued_at = claims["iat"]
    expires_at = claims["exp"]
    if not isinstance(issued_at, int) or isinstance(issued_at, bool):
        raise jwt.InvalidTokenError("Credential iat must be an integer")
    if not isinstance(expires_at, int) or isinstance(expires_at, bool):
        raise jwt.InvalidTokenError("Credential exp must be an integer")
    if issued_at > current_time:
        raise jwt.InvalidTokenError("Credential was issued in the future")
    if expires_at <= current_time:
        raise jwt.ExpiredSignatureError("Credential has expired")
    if expires_at - issued_at > _PURPOSE_LIFETIMES_SECONDS[expected_purpose]:
        raise jwt.InvalidTokenError("Credential exceeds the purpose lifetime")

    return claims
