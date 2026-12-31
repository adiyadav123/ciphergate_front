import os
from datetime import datetime, timezone

from supabase import Client, create_client


_TABLE_NAME = "auth_sessions"
_VALID_STATES = {"pending_mfa", "active"}


def _as_utc_datetime(value: datetime | str) -> datetime:
    if isinstance(value, str):
        value = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def _as_isoformat(value: datetime) -> str:
    return _as_utc_datetime(value).isoformat()


class AuthSessionStore:
    def __init__(self, client: Client):
        self._client = client

    def create_pending(self, user_id: str, expires_at: datetime) -> str:
        response = (
            self._client.table(_TABLE_NAME)
            .insert(
                {
                    "user_id": user_id,
                    "state": "pending_mfa",
                    "expires_at": _as_isoformat(expires_at),
                }
            )
            .execute()
        )
        rows = response.data
        if isinstance(rows, dict):
            row = rows
        elif rows:
            row = rows[0]
        else:
            raise RuntimeError("Supabase did not return the created auth session")
        return str(row["id"])

    def activate(
        self, session_id: str, user_id: str, expires_at: datetime
    ) -> None:
        (
            self._client.table(_TABLE_NAME)
            .update(
                {
                    "state": "active",
                    "expires_at": _as_isoformat(expires_at),
                }
            )
            .eq("id", session_id)
            .eq("user_id", user_id)
            .eq("state", "pending_mfa")
            .execute()
        )

    def is_active(self, session_id: str, user_id: str, *, state: str) -> bool:
        if state not in _VALID_STATES:
            return False
        response = (
            self._client.table(_TABLE_NAME)
            .select("id, expires_at")
            .eq("id", session_id)
            .eq("user_id", user_id)
            .eq("state", state)
            .execute()
        )
        if not response.data:
            return False
        expires_at = _as_utc_datetime(response.data[0]["expires_at"])
        return expires_at > datetime.now(timezone.utc)

    def extend(self, session_id: str, expires_at: datetime) -> None:
        (
            self._client.table(_TABLE_NAME)
            .update({"expires_at": _as_isoformat(expires_at)})
            .eq("id", session_id)
            .eq("state", "active")
            .execute()
        )

    def revoke(self, session_id: str) -> None:
        (
            self._client.table(_TABLE_NAME)
            .update(
                {
                    "state": "revoked",
                    "revoked_at": datetime.now(timezone.utc).isoformat(),
                }
            )
            .eq("id", session_id)
            .execute()
        )

    def revoke_all(self, user_id: str) -> None:
        revoked_at = datetime.now(timezone.utc).isoformat()
        for state in ("pending_mfa", "active"):
            (
                self._client.table(_TABLE_NAME)
                .update({"state": "revoked", "revoked_at": revoked_at})
                .eq("user_id", user_id)
                .eq("state", state)
                .execute()
            )


def get_auth_session_store() -> AuthSessionStore:
    supabase_url = os.getenv("SUPABASE_URL")
    service_role_key = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
    if not supabase_url or not service_role_key:
        raise RuntimeError(
            "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured"
        )
    service_role_client = create_client(supabase_url, service_role_key)
    return AuthSessionStore(service_role_client)
