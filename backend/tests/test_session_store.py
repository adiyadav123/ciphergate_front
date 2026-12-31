import os
import re
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4

from backend.session_store import AuthSessionStore, get_auth_session_store


class FakeResponse:
    def __init__(self, data):
        self.data = data


class FakeQuery:
    def __init__(self, rows):
        self.rows = rows
        self.operation = None
        self.payload = None
        self.filters = {}

    def insert(self, payload):
        self.operation = "insert"
        self.payload = payload
        return self

    def update(self, payload):
        self.operation = "update"
        self.payload = payload
        return self

    def select(self, _columns):
        self.operation = "select"
        return self

    def eq(self, column, value):
        self.filters[column] = value
        return self

    def execute(self):
        if self.operation == "insert":
            row = {
                **self.payload,
                "id": str(uuid4()),
                "created_at": datetime.now(timezone.utc).isoformat(),
                "revoked_at": None,
            }
            self.rows.append(row)
            return FakeResponse([row])

        matches = [
            row
            for row in self.rows
            if all(row.get(key) == value for key, value in self.filters.items())
        ]
        if self.operation == "update":
            for row in matches:
                row.update(self.payload)
        return FakeResponse(matches)


class FakeSupabaseClient:
    def __init__(self):
        self.rows = []

    def table(self, _table_name):
        return FakeQuery(self.rows)


class AuthSessionStoreTests(unittest.TestCase):
    def setUp(self):
        self.client = FakeSupabaseClient()
        self.store = AuthSessionStore(self.client)
        self.expiry = datetime.now(timezone.utc) + timedelta(days=7)

    def activate_session(self, user_id="user-123"):
        session_id = self.store.create_pending(user_id, self.expiry)
        self.store.activate(session_id, user_id, self.expiry)
        return session_id

    def test_create_pending_returns_session_id(self):
        session_id = self.store.create_pending("user-123", self.expiry)

        self.assertIsInstance(session_id, str)
        self.assertTrue(session_id)
        self.assertEqual(self.client.rows[0]["id"], session_id)
        self.assertEqual(self.client.rows[0]["user_id"], "user-123")
        self.assertEqual(self.client.rows[0]["state"], "pending_mfa")
        self.assertEqual(self.client.rows[0]["expires_at"], self.expiry.isoformat())

    def test_activate_transitions_pending_to_active(self):
        session_id = self.store.create_pending("user-123", self.expiry)

        self.store.activate(session_id, "user-123", self.expiry)

        self.assertEqual(self.client.rows[0]["state"], "active")
        self.assertTrue(
            self.store.is_active(session_id, "user-123", state="active")
        )

    def test_expired_or_revoked_session_is_inactive(self):
        expired_id = self.store.create_pending(
            "user-123", datetime.now(timezone.utc) - timedelta(seconds=1)
        )
        revoked_id = self.activate_session()
        self.store.revoke(revoked_id)

        self.assertFalse(
            self.store.is_active(expired_id, "user-123", state="pending_mfa")
        )
        self.assertFalse(
            self.store.is_active(revoked_id, "user-123", state="active")
        )

    def test_revoke_only_invalidates_selected_session(self):
        selected_id = self.activate_session()
        other_id = self.activate_session()

        self.store.revoke(selected_id)

        self.assertEqual(
            [row["state"] for row in self.client.rows], ["revoked", "active"]
        )
        self.assertFalse(
            self.store.is_active(selected_id, "user-123", state="active")
        )
        self.assertTrue(self.store.is_active(other_id, "user-123", state="active"))

    def test_extend_updates_expiry(self):
        session_id = self.activate_session()
        extended_expiry = self.expiry + timedelta(days=7)

        self.store.extend(session_id, extended_expiry)

        self.assertEqual(
            self.client.rows[0]["expires_at"], extended_expiry.isoformat()
        )

    def test_revoke_all_invalidates_pending_and_active_sessions(self):
        pending_id = self.store.create_pending("user-123", self.expiry)
        active_id = self.activate_session()
        other_user_id = self.store.create_pending("user-456", self.expiry)

        self.store.revoke_all("user-123")

        self.assertEqual(
            [row["state"] for row in self.client.rows],
            ["revoked", "revoked", "pending_mfa"],
        )
        self.assertFalse(
            self.store.is_active(pending_id, "user-123", state="pending_mfa")
        )
        self.assertFalse(
            self.store.is_active(active_id, "user-123", state="active")
        )
        self.assertTrue(
            self.store.is_active(other_user_id, "user-456", state="pending_mfa")
        )

    def test_get_auth_session_store_uses_service_role_client(self):
        with patch.dict(
            os.environ,
            {
                "SUPABASE_URL": "https://example.supabase.co",
                "SUPABASE_SERVICE_ROLE_KEY": "service-role-test-key",
                "SUPABASE_ANON_KEY": "anon-test-key",
            },
        ), patch("backend.session_store.create_client") as create_client:
            store = get_auth_session_store()

        create_client.assert_called_once_with(
            "https://example.supabase.co", "service-role-test-key"
        )
        self.assertIs(store._client, create_client.return_value)

    def test_auth_sessions_migration_is_idempotent_and_has_no_browser_policies(self):
        migration_path = Path(__file__).resolve().parents[1] / "add_auth_sessions.sql"

        self.assertTrue(migration_path.is_file(), "auth session migration is missing")
        migration = migration_path.read_text(encoding="utf-8").lower()
        normalized = re.sub(r"\s+", " ", migration)

        self.assertIn("create table if not exists", normalized)
        self.assertIn("references public.users(id)", normalized)
        self.assertIn("'pending_mfa'", normalized)
        self.assertIn("'active'", normalized)
        self.assertIn("'revoked'", normalized)
        self.assertIn("created_at timestamptz", normalized)
        self.assertIn("expires_at timestamptz not null", normalized)
        self.assertIn("revoked_at timestamptz", normalized)
        self.assertIn("idx_auth_sessions_user_id", normalized)
        self.assertIn("id uuid primary key", normalized)
        self.assertIn("alter table public.auth_sessions enable row level security", normalized)
        self.assertNotRegex(normalized, r"\bcreate policy\b")


if __name__ == "__main__":
    unittest.main()
