# Server-Verified Authentication and API BFF Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace client-supplied user IDs with backend-verified identity across user-scoped APIs while preserving public share links and keeping credentials out of browser JavaScript.

**Architecture:** The backend issues purpose-limited signed credentials after password login and MFA, backed by revocable per-device records in Supabase. Same-origin Next.js Route Handlers store credentials in HttpOnly cookies, proxy every frontend backend request, and prevent client-supplied IDs from deciding ownership.

**Tech Stack:** FastAPI, PyJWT, Supabase/Postgres, Next.js 16.2 App Router Route Handlers, Node built-in test runner, Python `unittest`.

**Spec:** `docs/superpowers/specs/2026-12-31-server-auth-bff-design.md`

## Global Constraints

- Access credentials expire after **1 hour**; re-authentication sessions expire after **7 days of inactivity** and extend after successful MFA.
- Session cookies are **HttpOnly**, **Secure in production**, **SameSite=Lax**, and scoped to **Path=/**.
- All browser-to-backend calls go through Route Handlers under the existing `app/api` tree.
- User identity and ownership come only from verified backend credentials, never request-supplied `user_id`.
- `SESSION_SIGNING_SECRET` and `SUPABASE_SERVICE_ROLE_KEY` are backend-only; `BASE_API_URL` is server-only.
- Public chat links and one-time-secret consumption remain unauthenticated where existing room/secret policy allows.
- Do not alter the user's local `.env` files or print/copy credential values; replace any real values in tracked environment examples with placeholders.

## Review Focus

- **Forged user IDs:** another account's vault rows or chat controls must remain inaccessible; covered by Task 3.
- **MFA setup by guessed ID:** a caller without password-bound pre-auth must never receive a TOTP setup secret; covered by Task 2.
- **Expired/invalid credentials on public links:** must never grant authenticated privileges, while guest-allowed links and secret consumption remain public; covered by Tasks 3–5.
- **Session revocation:** logout revokes only that device and password reset revokes all devices; covered by Tasks 1–2.
- **BFF request smuggling/token leakage:** unknown paths/methods, cross-origin mutations, cached private data, and browser-visible tokens are rejected; covered by Task 4.

---

### Task 1: Add signed credentials and revocable session storage

**Files:**
- Create: `backend/session_tokens.py`
- Create: `backend/session_store.py`
- Create: `backend/add_auth_sessions.sql`
- Create: `backend/tests/test_session_tokens.py`
- Create: `backend/tests/test_session_store.py`
- Modify: `backend/requirements.txt`
- Modify: `backend/all_sql_cmds.sql`
- Modify: `backend/.env.example`

**Interfaces:**
- `issue_credential(subject: str, purpose: str, signing_secret: str, *, session_id: str, mfa_verified_at: int | None = None, now: int | None = None) -> str`
- `verify_credential(token: str, expected_purpose: str, signing_secret: str, *, now: int | None = None) -> dict`
- `AuthSessionStore.create_pending(user_id: str, expires_at: datetime) -> str`
- `AuthSessionStore.activate(session_id: str, user_id: str, expires_at: datetime) -> None`
- `AuthSessionStore.is_active(session_id: str, user_id: str, *, state: str) -> bool`
- `AuthSessionStore.extend(session_id: str, expires_at: datetime) -> None`
- `AuthSessionStore.revoke(session_id: str) -> None`
- `AuthSessionStore.revoke_all(user_id: str) -> None`
- `AuthSessionStore(client: Client)` receives a service-role Supabase client; `create_pending` stores state `pending_mfa`, `activate` transitions it to `active`, and `revoke_all` covers both; do not use the anon client for session rows.
- `get_auth_session_store() -> AuthSessionStore` constructs a separate backend Supabase client from `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`; never use that client for regular user data access.

- [ ] **Step 1: Write failing token tests** named `test_accepts_expected_purpose`, `test_rejects_wrong_purpose`, `test_rejects_wrong_signature`, `test_rejects_expired_credential`, and `test_uses_configured_purpose_lifetimes`; assert only the intended purpose verifies and the expiry is 600 seconds for pre-auth, 3600 seconds for access, and 604800 seconds for re-auth; assert all credentials include the pending/active session ID as `sid`.
- [ ] **Step 2: Run `python -m unittest backend.tests.test_session_tokens -v`** and verify the expected failures are token helpers missing or rejecting the unimplemented contract.
- [ ] **Step 3: Implement token issue/verify helpers** using pinned `PyJWT==2.15.1`, fixed `HS256`, explicit issuer/audience, and required `sub`, `purpose`, `iat`, and `exp` claims.
- [ ] **Step 4: Write failing session-store tests** named `test_create_pending_returns_session_id`, `test_activate_transitions_pending_to_active`, `test_expired_or_revoked_session_is_inactive`, `test_revoke_only_invalidates_selected_session`, `test_extend_updates_expiry`, and `test_revoke_all_invalidates_pending_and_active_sessions`; use a fake Supabase client and assert each operation's stored row state.
- [ ] **Step 5: Run `python -m unittest backend.tests.test_session_store -v`** and verify failures exercise missing store behavior.
- [ ] **Step 6: Add the idempotent `auth_sessions` SQL migration** with a user foreign key, `pending_mfa`/`active`/`revoked` state, creation/expiry/revocation timestamps, user/session indexes, RLS enabled, and no browser-accessible policies; add the same schema to `all_sql_cmds.sql`.
- [ ] **Step 7: Implement `AuthSessionStore`** against the service-role client and replace credential-like values in `backend/.env.example` with placeholders, adding `SESSION_SIGNING_SECRET` and `SUPABASE_SERVICE_ROLE_KEY`; do not modify `.env`.
- [ ] **Step 8: Run `python -m unittest backend.tests.test_session_tokens backend.tests.test_session_store -v`**; all token and session-store tests must pass.

### Task 2: Bind login, MFA, logout, and password recovery to sessions

**Files:**
- Modify: `backend/main.py`
- Modify: `backend/session_tokens.py`
- Modify: `backend/session_store.py`
- Create: `backend/tests/test_auth_session_flow.py`

**Consumes:** Task 1 token and `AuthSessionStore` interfaces.

**Produces:**
- Password login creates a pending-MFA session record and returns `{"user_id": ..., "mfa_enabled": ..., "preauth_token": ...}` only after password verification; the credential expires after 600 seconds and contains the pending session ID.
- MFA challenge and verification receive identity only through `Authorization: Bearer`; request bodies contain no authoritative `user_id`. Credential purpose, not a body flag, distinguishes initial pre-auth from re-auth.
- Successful initial MFA verification activates the pending record and returns `{"status": "verified", "user_id": ..., "access_token": ..., "reauth_token": ...}` with one-hour access and seven-day-idle re-auth lifetimes.
- Re-authentication accepts only an active `reauth` credential, requires TOTP, rotates both credentials, and extends that session.
- Logout revokes the current session; password reset revokes all sessions for the user.

- [ ] **Step 1: Write failing endpoint tests**: `test_mfa_challenge_rejects_user_id_without_preauth` asserts 401; `test_mfa_setup_secret_requires_preauth` asserts no TOTP seed is returned without valid pre-auth; `test_successful_mfa_issues_access_and_reauth_credentials` asserts both named token fields are issued only after a valid code and the pending record is activated; `test_reauth_requires_totp_and_extends_session` asserts a wrong code changes neither tokens nor expiry; `test_logout_revokes_current_session_only` asserts other session IDs remain active; and `test_password_reset_revokes_all_sessions` asserts pending and active sessions become inactive.
- [ ] **Step 2: Run `python -m unittest backend.tests.test_auth_session_flow -v`** and confirm failures demonstrate the existing ID-only MFA flow.
- [ ] **Step 3: Update login and MFA endpoints** to create a pending session after password verification, bind MFA setup/verification to its pre-auth credential, activate the same session after valid TOTP, return the exact token fields in the Produces contract, and keep access/reauth credentials out of any setup/challenge response.
- [ ] **Step 4: Add logout handling** that revokes the session identified by a valid access/reauth credential, and update recovery reset to revoke every pending and active session for the account.
- [ ] **Step 5: Secure the legacy `/auth/2fa-verify` endpoint** with the same pre-auth proof, bind its email to the verified subject, and preserve its existing response shape.
- [ ] **Step 6: Run `python -m unittest backend.tests.test_auth_session_flow -v`** and confirm all lifecycle tests pass, including rejection of a forged body `user_id`.

### Task 3: Enforce identity on user-scoped backend endpoints

**Files:**
- Modify: `backend/main.py`
- Modify: `backend/tests/test_chat_guest_requests.py`
- Create: `backend/tests/test_backend_authorization.py`

**Consumes:** Task 1 credentials/session store and Task 2 authentication flow.

**Produces:**
- `require_fresh_user` returns a verified `AuthIdentity(user_id, session_id, mfa_verified_at)` or a 401/403 response.
- `optional_user` returns a verified identity when available; absent or invalid identity is guest-only on explicitly public guest operations and never grants authenticated privileges.
- User-owned resource lookups and mutations are scoped to the verified subject.

- [ ] **Step 1: Write failing authorization tests**: `test_vault_query_user_id_cannot_read_other_account` and `test_vault_crud_is_scoped_to_verified_subject` assert another user's password, bookmark, note, and authenticator rows cannot be read, updated, or deleted; `test_user_id_cannot_read_another_users_recovery_or_audit_data` asserts recovery/history/audit queries cannot be scoped to another supplied ID; `test_reauth_credential_cannot_access_user_data` asserts re-auth credentials cannot authorize data endpoints; `test_chat_forged_creator_id_cannot_bypass_passcode` sends no valid passcode to a passcode-required room and asserts 403 despite a forged creator ID; `test_chat_forged_approved_id_cannot_bypass_approval` asserts 403 for an approval-only room without a valid credential; `test_owner_action_requires_verified_creator_identity` asserts a forged body ID cannot update settings or delete a room; `test_invalid_access_credential_cannot_access_vault` asserts 401; `test_invalid_chat_credential_is_guest_only` asserts a forged/expired identity gets only link-policy guest access and is denied by approval-only policy; `test_secret_creation_requires_fresh_mfa` asserts 401/403; `test_guest_can_join_link_policy_room` asserts success; `test_guest_cannot_join_approval_room` asserts 403; and `test_secret_consume_remains_public_and_one_time` asserts first read succeeds and second read fails with no credential or an invalid credential.
- [ ] **Step 2: Run `python -m unittest backend.tests.test_backend_authorization -v`** and confirm current handlers accept user IDs without verified credentials.
- [ ] **Step 3: Add bearer-token dependencies** that validate token purpose, active session record, and one-hour MFA freshness; invalid credentials must not be treated as authenticated.
- [ ] **Step 4: Protect all user-scoped routes**: vault/password/bookmark/note read-write-delete and migration, authenticator/recovery data, user audit/history, chat creation and owner-only deletion/settings/approval/moderation, and one-time-secret creation. Derive IDs from `AuthIdentity`; filter resource IDs by owner. Leave recovery-key proof-based password reset and public secret consumption public as specified.
- [ ] **Step 5: Preserve public routes**: registration, recovery-key proof-based reset, non-user-specific utilities, guest chat operations after admission, and one-time-secret consumption.
- [ ] **Step 6: For chat, derive creator/approved identity only from a verified credential.** Treat unauthenticated share-link callers as guests; enforce passcode/approval policy; keep admitted guest messages/typing/state/leave usable by participant session ID.
- [ ] **Step 7: Run `python -m unittest backend.tests.test_backend_authorization backend.tests.test_chat_guest_requests -v`** and confirm spoofed IDs fail while permitted guest links still work.

### Task 4: Build the same-origin BFF and session-cookie handlers

**Files:**
- Create: `app/api/auth/login/route.js`
- Create: `app/api/auth/mfa/challenge/route.js`
- Create: `app/api/auth/mfa/verify/route.js`
- Create: `app/api/auth/logout/route.js`
- Create: `app/api/backend/[...path]/route.js`
- Create: `lib/server-backend-proxy.js`
- Create: `tests/backend-bff.test.mjs`
- Modify: `.env.example`

**Consumes:** Task 2 backend credential contract and Task 3 route authorization.

**Produces:**
- A fixed-origin, explicit path/method allowlist proxy using server-only `BASE_API_URL`.
- HttpOnly `cg_pre_auth`, `cg_access`, and `cg_reauth` cookies with the approved flags and lifetimes.
- Same-origin checks on mutations; backend responses preserve status and safe error bodies without exposing tokens.

- [ ] **Step 1: Write failing Node tests** named `test_proxy_rejects_unknown_path_or_method`, `test_proxy_rejects_encoded_path_traversal`, `test_mutation_requires_same_origin`, `test_proxy_preserves_backend_status_without_caching`, `test_proxy_does_not_follow_backend_redirects_with_credentials`, `test_auth_cookies_are_http_only_secure_and_same_site_lax`, `test_tokens_are_removed_from_browser_json`, and `test_logout_keeps_cookie_when_server_revocation_fails`; assert expected response status/header/cookie behavior, including denial when a mutation has a missing or mismatched `Origin`.
- [ ] **Step 2: Run `node --test tests/backend-bff.test.mjs`** and confirm the failures are missing proxy/session behavior.
- [ ] **Step 3: Implement `lib/server-backend-proxy.js`** with a fixed `BASE_API_URL`, explicit endpoint/method allowlist, query/body forwarding, request-header filtering, token injection from cookies, no caching, and manual redirect handling so backend redirects cannot forward credentials elsewhere.
- [ ] **Step 4: Implement the four auth Route Handlers**: login reads `preauth_token` and sets only the pre-auth cookie; MFA challenge forwards a permitted credential; MFA verify reads `access_token`/`reauth_token`, replaces pre-auth with session cookies, and strips all token fields from JSON; logout revokes server state before clearing cookies. Keep registration and recovery-key reset on the constrained proxy allowlist.
- [ ] **Step 5: Implement `app/api/backend/[...path]/route.js`** for allowed GET/POST/PUT/PATCH/DELETE routes. Validate async route params per Next.js 16.2, same-origin on mutations, and never proxy arbitrary hosts or paths.
- [ ] **Step 6: Add `BASE_API_URL=http://localhost:8000` as a server-only value in the root `.env.example`, remove the obsolete `NEXT_PUBLIC_API_BASE_URL`, and replace credential-like values in that tracked template with placeholders;** never read or overwrite the developer's local `.env`.
- [ ] **Step 7: Run `node --test tests/backend-bff.test.mjs`** and verify no backend token appears in browser-visible response JSON.

### Task 5: Migrate frontend requests and session UX to the BFF

**Files:**
- Create: `lib/api-client.js`
- Modify: `lib/vault-client.js`
- Delete: `lib/env.js` after all browser imports of the public backend URL are removed.
- Modify: `app/auth/login/page.jsx`
- Modify: `app/auth/mfa/mfa-client.jsx`
- Modify: `app/auth/recover/page.jsx`
- Modify: `app/dashboard/authenticator/page.jsx`
- Modify: `app/dashboard/chat/page.jsx`
- Modify: `app/dashboard/page.jsx`
- Modify: `app/dashboard/secrets/page.jsx`
- Modify: `app/dashboard/generator/page.jsx`
- Modify: `app/dashboard/passwords/page.jsx`
- Modify: `components/dashboard/dashboard-shell.jsx`
- Modify: `components/mfa-reauth-watcher.jsx`
- Modify: `lib/utils.js`
- Modify: `app/page.js`

**Consumes:** Task 4 same-origin route contract.

**Produces:**
- `apiFetch(path: string, init?: RequestInit): Promise<Response>` calls only same-origin `/api/backend/*`.
- Login/MFA/logout use `/api/auth/*`; registration and recovery-key reset use the allowlisted `/api/backend/auth/*` proxy. Browser code never reads or stores a backend token.
- Old local `masterPass` values are stripped from `cipher_session`; new login records no password.
- Logout revokes the server session before reporting success.

- [ ] **Step 1: Write failing Node tests** named `test_api_fetch_uses_same_origin_backend_path`, `test_session_migration_removes_master_password_only`, and `test_legacy_session_without_server_cookie_returns_to_login`; assert requests target `/api/backend/*` with `credentials: "same-origin"`, session metadata remains while `masterPass` is removed, and a legacy local session without a valid pre-auth/reauth cookie cannot proceed into MFA and is cleared before redirecting to login.
- [ ] **Step 2: Run `node --test tests/api-client.test.mjs`** and confirm failures expose direct backend URL use or retained password fields.
- [ ] **Step 3: Implement `lib/api-client.js`** and route vault helper calls through it; preserve response/error semantics and `cache: "no-store"` where currently used.
- [ ] **Step 4: Migrate every `API_BASE_URL` request** in the listed pages and `lib/vault-client.js` to `/api/backend/*`; migrate login/MFA/logout to `/api/auth/*`; ensure registration and proof-based recovery reset use the constrained proxy and public share links still work without a cookie.
- [ ] **Step 5: Remove `masterPass` when writing new sessions and sanitize existing stored sessions** through a shared parser used by the landing page, MFA page, dashboard, and re-auth watcher; if a legacy MFA challenge gets 401 because it has no server cookie, clear stale local session metadata and redirect to login.
- [ ] **Step 6: Update dashboard logout** so it clears local session metadata only after successful BFF revocation; on failure, preserve local session state and display an explicit error for retry.
- [ ] **Step 7: Run `node --test tests/api-client.test.mjs tests/public-share-routes.test.mjs`** and verify `rg "API_BASE_URL|NEXT_PUBLIC_API_BASE_URL" app components lib` finds no browser-side backend URL usage.

### Task 6: Document rollout and run full verification

**Files:**
- Create: `backend/AUTH_SETUP.md`

- [ ] **Step 1: Document required Render-only `SESSION_SIGNING_SECRET` and `SUPABASE_SERVICE_ROLE_KEY`, Vercel-only `BASE_API_URL`, how to apply the idempotent `auth_sessions` migration, and the coordinated deployment order; state that existing users must sign in and complete MFA once. Do not include secret values.**
- [ ] **Step 2: Run `python -B -m unittest discover -s backend\\tests -v`**; expected: all backend unit tests pass without creating bytecode files.
- [ ] **Step 3: Run `node --test`**; expected: all Node tests pass.
- [ ] **Step 4: Run targeted `npx eslint`** on changed frontend/Route Handler/test files; expected: zero errors.
- [ ] **Step 5: Run `npm run build`**; expected: Next.js production build completes.
- [ ] **Step 6: Run `git diff --check`** for changed source/docs and review the final status without printing environment-file diffs or secret values.

