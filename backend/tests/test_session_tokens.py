import unittest
import time

import jwt

from backend.session_tokens import issue_credential, verify_credential


SIGNING_SECRET = "test-signing-secret-with-at-least-thirty-two-bytes"


class SessionTokenTests(unittest.TestCase):
    def test_accepts_expected_purpose(self):
        now = int(time.time())
        secret = SIGNING_SECRET

        for purpose in ("pre_auth", "access", "reauth"):
            with self.subTest(purpose=purpose):
                token = issue_credential(
                    "user-123",
                    purpose,
                    secret,
                    session_id="session-456",
                    now=now,
                )

                claims = verify_credential(token, purpose, secret, now=now)

                self.assertEqual(claims["sub"], "user-123")
                self.assertEqual(claims["purpose"], purpose)
                self.assertEqual(claims["sid"], "session-456")

    def test_rejects_wrong_purpose(self):
        token = issue_credential(
            "user-123",
            "pre_auth",
            SIGNING_SECRET,
            session_id="session-456",
        )

        with self.assertRaises(jwt.InvalidTokenError):
            verify_credential(token, "access", SIGNING_SECRET)

    def test_rejects_wrong_signature(self):
        token = issue_credential(
            "user-123",
            "access",
            "original-signing-secret-with-at-least-thirty-two-bytes",
            session_id="session-456",
        )

        with self.assertRaises(jwt.InvalidTokenError):
            verify_credential(
                token, "access", "different-signing-secret-with-at-least-thirty-two"
            )

    def test_rejects_expired_credential(self):
        token = issue_credential(
            "user-123",
            "pre_auth",
            SIGNING_SECRET,
            session_id="session-456",
            now=1_000,
        )

        with self.assertRaises(jwt.ExpiredSignatureError):
            verify_credential(token, "pre_auth", SIGNING_SECRET, now=1_600)

    def test_rejects_credential_exceeding_purpose_lifetime(self):
        now = int(time.time())
        token = jwt.encode(
            {
                "sub": "user-123",
                "purpose": "access",
                "sid": "session-456",
                "iat": now,
                "exp": now + 604_800,
                "iss": "ciphergate",
                "aud": "ciphergate-api",
            },
            SIGNING_SECRET,
            algorithm="HS256",
        )

        with self.assertRaises(jwt.InvalidTokenError):
            verify_credential(token, "access", SIGNING_SECRET, now=now)

    def test_uses_configured_purpose_lifetimes(self):
        now = int(time.time())
        expected_lifetimes = {
            "pre_auth": 600,
            "access": 3_600,
            "reauth": 604_800,
        }

        for purpose, lifetime in expected_lifetimes.items():
            with self.subTest(purpose=purpose):
                token = issue_credential(
                    "user-123",
                    purpose,
                    SIGNING_SECRET,
                    session_id="session-456",
                    mfa_verified_at=now,
                    now=now,
                )
                claims = verify_credential(
                    token, purpose, SIGNING_SECRET, now=now
                )

                self.assertEqual(claims["exp"] - claims["iat"], lifetime)
                self.assertEqual(claims["sid"], "session-456")
                self.assertEqual(claims["mfa_verified_at"], now)


if __name__ == "__main__":
    unittest.main()
