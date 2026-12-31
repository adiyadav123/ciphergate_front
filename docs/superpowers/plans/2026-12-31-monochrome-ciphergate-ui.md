# CipherGate Monochrome UI Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` or `superpowers:subagent-driven-development` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign CipherGate's public, account, workspace, and editorial screens as a responsive monochromatic security product while preserving existing frontend/backend behavior.

**Architecture:** Keep the existing Next.js App Router URLs and direct FastAPI request contracts. Establish shared design tokens and UI primitives, then add a dashboard layout that wraps existing routes and migrate screens incrementally; extract only shared frontend vault request helpers needed by the new Notes and Bookmarks routes. Keep interactive and browser-dependent logic in client components, and make no backend, database, authentication, encryption, or session changes.

**Tech Stack:** Next.js 16.2.0 App Router, React 19.2.4, Tailwind CSS v4, existing Radix UI primitives, Motion, `next/font/google`, Node's built-in test runner.

**Spec:** `docs/superpowers/specs/2026-12-31-monochrome-ciphergate-ui-design.md`

## Global Constraints

- Use the palette `#090909`, `#111111`, `#191919`, `#262626`, `#FAFAFA`, `#A1A1AA`, `#71717A`, and `#202020`.
- Use Geist Sans for interface text and Geist Mono for technical metadata.
- Preserve existing routes, request/response contracts, data formats, authentication flows, and feature behavior.
- Make no edits to the Python backend, database schema, backend configuration, or deployment setup.
- Do not migrate direct FastAPI requests to Next.js proxy routes in this visual redesign.
- Do not invent settings, statistics, recent activity, or security claims.
- Keep current feature access and data persistence; do not store sensitive data in a new location.
- Preserve existing uncommitted user edits; specifically, keep the login's current `VaultRings` design and do not restore the deleted tumbler.
- Respect keyboard access, visible focus, reduced-motion preferences, and mobile through desktop layouts.
- Add no dependencies or test tooling.
- Before any Next.js code edit, read the relevant installed guides in `node_modules/next/dist/docs/`, including `01-app/03-api-reference/03-file-conventions/layout.md`, `01-app/01-getting-started/05-server-and-client-components.md`, and `01-app/03-api-reference/01-directives/use-client.md`.
- Baseline: `npm run build` succeeds with an existing Bitcount fallback warning; `node --test tests/*.test.mjs` passes 3/3; `npm run lint` reports 12 existing errors and 15 warnings. Do not introduce new lint issues; resolve pre-existing errors only when directly touching the affected code.

## Review Focus

- Missing, malformed, or MFA-expired sessions visiting nested dashboard routes must retain the existing verification/redirect behavior. **Check in Task 2** by direct-loading `/dashboard/passwords` with absent and expired sessions.
- Login/MFA query routing must retain safe internal `next` destinations, reject external destinations, and keep 6-digit validation. **Check in Task 6** with valid and invalid `next` values and an invalid MFA code.
- An empty vault or failed vault fetch must show an honest empty/error state and must not imply an active or healthy vault. **Check in Task 3** with empty and failed `/vault/all` responses.
- Notes with existing headings, lists, links, and colors must remain readable and editable through save/reopen/delete. **Check in Task 5** with a formatted note round-trip.
- Chat at narrow widths must keep the existing room/access/message features usable without horizontal overflow. **Check in Task 9** at 375px with a room, message composer, and room actions.

---

## File Structure

- `app/globals.css`, `app/layout.js`: global design tokens and font loading.
- `components/ui/*`: shared controls and presentation primitives.
- `app/dashboard/layout.jsx`, `components/dashboard/*`: persistent workspace shell and shared page heading.
- Existing user worktree changes: `app/auth/login/page.jsx` uses `components/ui/vault-rings.jsx`; `components/ui/tumbler.jsx` is deleted. Preserve these changes and keep them out of unrelated commits.
- `lib/vault-client.js`: small frontend-only wrappers for existing notes/bookmarks/vault requests.
- `app/dashboard/page.jsx`, `app/dashboard/bookmarks/page.jsx`, `app/dashboard/notes/page.jsx`: overview and dedicated bookmark/note experiences.
- Existing route page files: visual migration of auth, tools, and editorial screens without changing their backend contracts.

## Tasks

### Task 1: Establish design tokens and shared UI primitives

**Files:**
- Modify: `app/globals.css`
- Modify: `app/layout.js`
- Modify: `components/ui/button.jsx`
- Modify: `components/ui/input.jsx`
- Modify: `components/ui/dropdown-menu.jsx`
- Modify: `components/ui/alert-dialog.jsx`
- Modify: `components/ui/sonner.jsx`
- Create: `components/ui/card.jsx`
- Create: `components/ui/dialog.jsx`
- Create: `components/ui/tooltip.jsx`
- Create: `components/ui/textarea.jsx`
- Create: `components/ui/empty-state.jsx`
- Create: `components/ui/loading-state.jsx`
- Create: `components/ui/status-indicator.jsx`

**Interfaces:**
- `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, and `CardFooter` accept normal element props and `className`.
- `EmptyState({ icon: Icon, title, description, action })` renders a reusable empty state.
- `LoadingState({ label })` renders a labeled loading state.
- `StatusIndicator({ label, status })` supports neutral and restrained semantic statuses without asserting backend security.
- `Dialog` and `Tooltip` wrap the installed Radix primitives; no new package is added.

- [ ] **Step 1: Update the CSS tokens and root fonts** to use the exact palette and Geist Sans/Mono while retaining Tailwind v4 and existing global print styles.
- [ ] **Step 2: Restyle existing controls and add the listed shared primitives** using the existing Radix UI and `cn` conventions; keep button variants monochromatic except restrained destructive/error states.
- [ ] **Step 3: Run `npm run build` and `node --test tests/*.test.mjs`.** Expected: build succeeds and all 3 existing tests pass.
- [ ] **Step 4: Commit the foundation as `feat: establish monochrome UI foundations`.**

### Task 2: Add the responsive dashboard shell

**Files:**
- Create: `app/dashboard/layout.jsx`
- Create: `components/dashboard/dashboard-shell.jsx`
- Create: `components/dashboard/page-header.jsx`
- Modify: existing `app/dashboard/*/page.jsx` files as each route is migrated in later tasks.

**Interfaces:**
- `DashboardShell({ children })` renders the shared desktop sidebar, mobile navigation, account controls, and main content frame.
- `PageHeader({ title, description, actions })` renders a consistent page heading.
- Navigation contains only implemented destinations; recovery-key download remains an action, and no Settings route is added.

- [ ] **Step 1: Create a server `app/dashboard/layout.jsx` that wraps children in the client `DashboardShell`**, keeping the layout boundary narrow and following the installed Next.js layout/client-component guides.
- [ ] **Step 2: Implement grouped navigation and account controls** in `components/dashboard/dashboard-shell.jsx`; use App Router links, expose the active route, and provide a keyboard-accessible mobile menu.
- [ ] **Step 3: Add `PageHeader` and verify** active navigation on nested routes, mobile menu open/close, keyboard focus, and direct nested-route loading with missing/expired session state. Existing page-level session checks remain authoritative.
- [ ] **Step 4: Run `npm run build` and commit as `feat: add responsive dashboard shell`.**

### Task 3: Refactor the overview and centralize existing vault requests

**Files:**
- Modify: `app/dashboard/page.jsx`
- Create: `lib/vault-client.js`
- Consume: shared UI primitives and `PageHeader` from Tasks 1–2.

**Interfaces:**
- `fetchVaultData(userId)` returns the existing `/vault/all` fetch `Response`.
- `createBookmark({ user_id, title, url })`, `deleteBookmark(id)`, `createNote({ user_id, content })`, `updateNote(id, { user_id, content })`, and `deleteNote(id)` return the existing endpoint `Response` without changing URLs, methods, or payload shapes.

- [ ] **Step 1: Add the frontend request wrappers** for the existing vault endpoints and keep response/error handling at the calling page.
- [ ] **Step 2: Convert the dashboard into a concise overview** with real vault item counts, links to tools, account/MFA information already available, and the existing recovery-key download action. Remove the quote rotator and embedded notes/bookmarks sections; do not add unsupported recent-activity or security claims.
- [ ] **Step 3: Add honest loading, empty, and fetch-error states** without changing session validation or the existing encryption-migration request.
- [ ] **Step 4: Verify empty and failed vault responses, real item counts, logout, recovery-key download initiation, and navigation to each existing tool.**
- [ ] **Step 5: Run `npm run build` and commit as `feat: redesign dashboard overview`.**

### Task 4: Create the dedicated Bookmarks experience

**Files:**
- Create: `app/dashboard/bookmarks/page.jsx`
- Consume: `lib/vault-client.js`, `components/ui/*`, and `components/dashboard/page-header.jsx`.

- [ ] **Step 1: Implement bookmark loading, add, delete, and open using the existing endpoints and payloads.**
- [ ] **Step 2: Add search/filter presentation only if it can operate on already-loaded bookmarks; preserve add/delete/open and do not add edit behavior without backend support.**
- [ ] **Step 3: Verify valid/invalid URL input, empty state, add/delete refresh, and external link behavior.**
- [ ] **Step 4: Run `npm run build` and commit as `feat: add bookmark workspace`.**

### Task 5: Create the dedicated Notes experience

**Files:**
- Create: `app/dashboard/notes/page.jsx`
- Create: `components/dashboard/notes-workspace.jsx`
- Consume: `lib/vault-client.js`, shared UI primitives, and `PageHeader`.

- [ ] **Step 1: Move the existing note list, rich-text add/edit toolbar, color controls, and full-content view into `NotesWorkspace` without changing stored HTML or the existing endpoints.**
- [ ] **Step 2: Add responsive list/editor layouts and shared loading, empty, saving, and error feedback.**
- [ ] **Step 3: Verify add, list, open, edit, save, delete, toolbar selection behavior, and formatted-content round-trip for headings, lists, links, and colors.**
- [ ] **Step 4: Run `npm run build` and commit as `feat: add notes workspace`.**

### Task 6: Redesign the landing and account flows

**Files:**
- Modify: `app/page.js`
- Modify: `app/auth/mfa/mfa-client.jsx`
- Modify: `app/auth/recover/page.jsx`
- Modify: `components/ui/encrypted-text.jsx`
- Modify: `components/ui/cipher-lock.jsx`
- Preserve without overwriting: user changes in `app/auth/login/page.jsx`, `components/ui/vault-rings.jsx`, and the deletion of `components/ui/tumbler.jsx`.

- [ ] **Step 1: Restyle the landing page** in the monochrome system while retaining its current content, section links, documentation link, login CTA, and reduced-motion behavior.
- [ ] **Step 2: Preserve the current login/VaultRings redesign and restyle MFA/recovery** while preserving form validation, response handling, request payloads, safe `next` handling, and verification/recovery state transitions. Do not restore or replace the deleted tumbler.
- [ ] **Step 3: Verify the preserved login modes and VaultRings rendering, password visibility, loading/error states, safe and external `next` values, valid/invalid MFA code input, and recovery form validation.**
- [ ] **Step 4: Run `npm run build` and commit as `feat: redesign public and auth screens`.**

### Task 7: Redesign Password Manager

**Files:**
- Modify: `app/dashboard/passwords/page.jsx`

- [ ] **Step 1: Restyle the credential list, existing search controls, add form, secure reveal UI, and empty/loading states** using shared primitives; preserve password strength/breach checking, copy, reveal, and delete behavior.
- [ ] **Step 2: Verify credential add, search, reveal/hide, copy, strength feedback, breach-check feedback, and delete against the existing request flow.**
- [ ] **Step 3: Run `npm run build` and commit as `feat: redesign password manager`.**

### Task 8: Redesign Password Generator and Authenticator

**Files:**
- Modify: `app/dashboard/generator/page.jsx`
- Modify: `app/dashboard/authenticator/page.jsx`

- [ ] **Step 1: Restyle the generator** while retaining length, character-class, ambiguous-character, variant, shuffle, strength, and copy controls.
- [ ] **Step 2: Restyle the authenticator** while retaining enrollment, QR scanning, TOTP refresh/countdown, copy, and delete behavior; keep camera permission and scanner states explicit.
- [ ] **Step 3: Verify every generator option and authenticator add/scan/code/copy/delete state at mobile and desktop widths.**
- [ ] **Step 4: Run `npm run build` and commit as `feat: redesign password and totp tools`.**

### Task 9: Redesign Anonymous Chat

**Files:**
- Modify: `app/dashboard/chat/page.jsx`

- [ ] **Step 1: Restyle the chat room list, room creation/access dialogs, message view, composer, and responsive navigation** without removing room policies, passcodes, approvals, typing/presence, polls, replies, reactions, GIF search, read state, export, or delete flows.
- [ ] **Step 2: Verify room create/join, passcode/approval flow, message send, poll/reaction/reply/GIF actions, and delete confirmation at desktop and 375px widths.**
- [ ] **Step 3: Run `npm run build` and commit as `feat: redesign anonymous chat`.**

### Task 10: Redesign One-Time Secrets and Security Guide

**Files:**
- Modify: `app/dashboard/secrets/page.jsx`
- Modify: `app/dashboard/security/page.jsx`

- [ ] **Step 1: Restyle secret creation, expiry selection, share-link confirmation, and reader view** while preserving the `secret` query parameter and existing burn-after-read behavior.
- [ ] **Step 2: Restyle the guide's article list/search/content hierarchy** without rewriting article content or making new security claims.
- [ ] **Step 3: Verify preset/custom expiry, created-link presentation, reader query route, expired/already-opened feedback, and guide article search/open at mobile and desktop widths.**
- [ ] **Step 4: Run `npm run build` and commit as `feat: redesign secrets and security guide`.**

### Task 11: Redesign editorial pages

**Files:**
- Modify: `app/documentation/page.jsx`
- Modify: `app/research-papers/page.jsx`
- Modify: `app/cipher-book/page.jsx`

- [ ] **Step 1: Apply the shared type scale, monochrome surfaces, readable content width, and consistent navigation** while retaining existing technical content and interactive navigation.
- [ ] **Step 2: Verify section/chapter navigation, scroll behavior, readable code/formula blocks, and mobile overflow.**
- [ ] **Step 3: Run `npm run build` and commit as `feat: redesign editorial pages`.**

### Task 12: Run final regression and responsive review

**Files:**
- Modify only files with regressions introduced by Tasks 1–11.

- [ ] **Step 1: Run `npm run build`.** Expected: exit code 0.
- [ ] **Step 2: Run `node --test tests/*.test.mjs`.** Expected: all 3 existing tests pass.
- [ ] **Step 3: Run `npm run lint` and compare with the recorded baseline.** Expected: no new errors/warnings; address errors in touched files only when directly coupled to the redesign.
- [ ] **Step 4: Review routes at 375px, 768px, 1280px, and a large desktop width; check keyboard/focus, reduced motion, contrast, account flows, tool interactions, and horizontal overflow.**
- [ ] **Step 5: Commit any focused regression fixes as `fix: address redesign regressions`.**
