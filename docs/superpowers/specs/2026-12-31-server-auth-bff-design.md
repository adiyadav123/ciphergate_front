# CipherGate Server-Verified Identity and API BFF

## Intent

Replace client-supplied `user_id` as proof of identity with backend-verifiable
authentication across user-scoped APIs. Keep public share links usable without
an account when the room or secret policy permits it, while ensuring identity
and MFA checks are enforced by the backend rather than browser state.

## Findings

- The custom login endpoint verifies a password but returns only a user ID.
- MFA challenge and verification currently accept a user ID without proof that
  the caller completed password login.
- Chat room policy, vault ownership, recovery data, and audit endpoints often
  trust IDs supplied in request bodies or query strings.
- Frontend requests call the Render backend directly using a public
  `NEXT_PUBLIC_API_BASE_URL`; only GIF search currently uses an `app/api`
  Route Handler.
- Vercel and Render are separate origins. A browser-visible bearer token would
  be readable by JavaScript; a same-origin BFF can hold it in an HttpOnly
  cookie and forward it server-to-server.
- The login UI stores `masterPass` in `cipher_session`; no other source file
  uses it.

## Goals

- Bind MFA setup and verification to a successful password login.
- Issue backend-signed, purpose-limited credentials; validate them on every
  user-scoped operation.
- Derive the current user identity from verified claims, never from a supplied
  `user_id`.
- Route all browser-to-backend requests through Route Handlers under the
  existing `app/api` tree, using a server-only `BASE_API_URL`.
- Keep public chat share links, guest messages after room admission, and
  one-time secret consumption available without login.
- Preserve current one-hour MFA re-authentication behavior and existing share
  URL formats.
- Remove the unused plaintext `masterPass` from browser storage.

## Non-goals

- Migrate the existing user database or passwords to Supabase Auth.
- Change encryption formats, secret expiry/consume behavior, or public link
  paths.
- Require login for public utilities or for guest chat rooms whose policy
  allows link access.
- Redesign unrelated UI pages.
- Claim that CORS or a hidden backend URL is an authentication mechanism.

## Approaches

1. **Browser-held bearer tokens:** least wiring, but tokens are exposed to
   JavaScript and do not meet the selected security goal.
2. **Same-origin BFF with HttpOnly cookies:** selected by the user. The
   backend signs tokens; Next.js Route Handlers store them in HttpOnly cookies
   and forward them to the backend. This also centralizes browser API calls.
3. **Migrate to Supabase Auth:** potentially broader platform support, but
   requires account/MFA migration and is unnecessarily disruptive for this
   task.

## Approved design

### Authentication and session credentials

- Add a fixed-algorithm JWT implementation on the Python backend and a
  backend-only `SESSION_SIGNING_SECRET` configured in the Render environment.
- Password login creates a pending-MFA session record and returns a
  short-lived (10-minute), MFA-only pre-auth credential containing that
  record's ID, not a full session. The BFF stores it in an HttpOnly cookie.
- Initial MFA setup and verification require that pre-auth credential,
  binding setup (including disclosure of a new TOTP seed) to password login.
- Re-authentication challenge and verification accept only a valid re-auth
  credential; it cannot authorize MFA setup or data access.
- Successful MFA verification issues:
  - a short-lived access credential (1 hour), requiring fresh MFA for
    protected operations;
  - a restricted re-auth credential (7 days of inactivity), usable only for
    MFA challenge/verification, not data access.
- Create a Supabase `auth_sessions` table for pending-MFA and active
  per-device session records. Credentials include a session ID and are valid
  only while the corresponding record has the expected state and is unexpired.
  Successful MFA activates the pending record. Enable RLS without
  browser-accessible policies. Use a separate backend Supabase client
  initialized with `SUPABASE_SERVICE_ROLE_KEY` for session records only.
- Re-authentication rotates credentials and extends the session by seven days
  after a valid TOTP code. Logout revokes the current session record. Password
  reset revokes all pending-MFA and active session records for that user
  immediately.
- Keep client-side session metadata only for presentation/navigation. The
  backend does not trust localStorage or request-body user IDs.

### Next.js BFF

- Add focused Route Handlers under `app/api` for login/MFA/logout and a
  constrained backend proxy for other backend endpoints. Do not create a
  separate root-level API project or an unrestricted open proxy.
- The proxy uses server-only `BASE_API_URL`, enforces an explicit path/method
  allowlist, forwards verified credentials when present, preserves backend
  status/error responses, and disables caching for backend data.
- Validate same-origin requests for mutations. Set cookies as HttpOnly,
  Secure in production, SameSite=Lax, and Path=/.
- Migrate frontend backend calls to a same-origin API helper. No client
  bundle should need `NEXT_PUBLIC_API_BASE_URL`.

### Backend authorization

- Require a fresh-MFA access credential for vault reads/writes, room creation
  and owner actions, user-specific history/audit/recovery endpoints, and
  one-time-secret creation.
- Resolve ownership from the verified token subject. For resource IDs, query
  and mutate only rows owned by that subject.
- For chat joins, use a verified subject when a valid credential is present;
  otherwise treat the caller as a guest. Never use a body `user_id` to bypass
  passcode or approval checks. Approval-only rooms remain restricted to
  verified approved accounts; link-policy rooms remain joinable as guests.
- Keep participant-session-based chat state/messages/typing/leave available
  to admitted guests. Creator-only moderation always requires verified
  identity.
- Keep registration and recovery-key-based password reset public with their
  existing proof requirements. Keep one-time secret consumption public.
- Keep non-user-specific utilities public; calls still pass through the BFF.

### Compatibility and rollout

- Existing room and secret URLs remain unchanged.
- Existing browser sessions have no backend credential and must sign in and
  complete MFA once after rollout.
- Deploy frontend and Render backend changes together. Configure server-only
  `BASE_API_URL` on Vercel and `SESSION_SIGNING_SECRET` plus
  `SUPABASE_SERVICE_ROLE_KEY` on Render/local backend. Apply the idempotent
  `auth_sessions` SQL migration; do not commit secret values.
- Replace `masterPass` storage and treat any real credentials found in an
  environment example as exposed; rotate them before production.

## Validation

- Unit-test token purpose, expiry, MFA freshness, malformed/invalid tokens,
  and session revocation.
- Test that forged `user_id` values cannot access another user's vault,
  bypass room approval/passcodes, or perform creator actions.
- Test that logout revokes only the current session and password reset
  revokes every session for the account.
- Test that guest share-link operations remain possible where policy allows
  and that public secret consumption remains one-time and unauthenticated.
- Test BFF allowlisting, same-origin mutation checks, HttpOnly/Secure/SameSite
  cookies, no token leakage in response bodies, and no caching of private data.
- Run focused Python/Node tests, targeted ESLint, and the production build.

## Approved calls

- Use the existing `app/api` tree as a same-origin BFF with HttpOnly cookies.
- Cover all user-scoped backend APIs and route all frontend backend requests
  through the BFF.
- Keep guest share-link behavior subject to room policy and preserve public
  one-time-secret consumption.
- Use 1-hour access credentials and a 7-day inactivity window for re-auth
  credentials; successful MFA extends the session.
- Revoke the current device on logout and all devices after password reset.
- Configure a backend-only Supabase service-role key so session records remain
  inaccessible to browser clients.
