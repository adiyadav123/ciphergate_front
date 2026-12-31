# CipherGate Monochrome UI Redesign

**Status:** Draft for user approval  
**Scope:** Frontend visual redesign only

## Intent

Redesign the existing CipherGate frontend as a restrained, monochromatic security workspace. Improve consistency, clarity, and responsive navigation without replacing the application, changing backend behavior, or disrupting existing user data and workflows.

## Goals

- Apply the requested monochromatic palette: `#090909`, `#111111`, `#191919`, `#262626`, `#FAFAFA`, `#A1A1AA`, `#71717A`, and `#202020`.
- Use Geist Sans for interface text and Geist Mono for technical metadata.
- Establish reusable, consistent controls and a responsive application shell with persistent desktop navigation and mobile navigation.
- Redesign the public landing and authentication pages, dashboard, existing tools, and editorial pages.
- Preserve existing routes, request/response contracts, data formats, authentication flows, and feature behavior.
- Keep all existing functionality discoverable; do not invent settings, statistics, or security claims.

## Non-goals

- No edits to the Python backend, database schema, backend configuration, or deployment setup.
- No changes to authentication, authorization, encryption, key management, session storage, MFA enforcement, or API contracts.
- No migration of direct FastAPI requests to Next.js proxy routes in this visual redesign.
- No new product capabilities that lack existing backend support. In particular, bookmarks keep their existing add, delete, and open behavior; no edit action is promised.
- No rewriting technical or security documentation unless needed to correct a directly introduced UI inconsistency.

## Constraints and existing behavior

- Keep the current Next.js App Router URLs and existing direct frontend-to-FastAPI integrations.
- Reuse current client-side state and request flows while extracting UI into maintainable components. Avoid moving sensitive state or changing its persistence.
- Preserve authentication entry points and behavior for login, MFA, and recovery.
- Preserve password CRUD/reveal/copy, password generation, TOTP enrollment/countdown, chat room and messaging flows, one-time-secret expiration/burn behavior, recovery-key download, rich-text note editing, and bookmark interactions.
- Keep current documentation and research content intact and readable.
- Do not show recent activity or security status claims unless supported by existing data and behavior.
- Preserve the user's current uncommitted login redesign: `app/auth/login/page.jsx` uses `components/ui/vault-rings.jsx`, and `components/ui/tumbler.jsx` is deleted. Do not restore or overwrite that work.
- Respect keyboard access, visible focus, reduced-motion preferences, and layouts from mobile through large desktop.
- Existing baseline: `npm run build` succeeds; the three current Node tests pass; `npm run lint` reports pre-existing errors and warnings that must be recorded separately from redesign regressions.

## Approaches considered

1. **Incremental redesign in the existing App Router (recommended).** Establish tokens and shared UI, add a dashboard shell while retaining current route URLs, then migrate screens in small groups. This preserves the current integrations and makes regressions easier to isolate.
2. **Restyle each page independently.** This creates less structural churn, but leaves navigation, spacing, and interaction patterns inconsistent and does not satisfy the requested persistent shell.
3. **Rebuild the route hierarchy and data architecture.** This offers a clean slate, but increases migration risk and could affect existing sessions, API contracts, and data behavior without helping the requested visual outcome.

The incremental approach is selected because the user requested a complete visual redesign of the existing functional project, not a replacement application or backend migration.

## Design and implementation outline

### 1. Design foundation

- Replace the current yellow and mixed typography tokens with the specified monochrome palette and Geist font families.
- Consolidate shared button, input, textarea, card, dialog, dropdown, tooltip, navigation, status, loading, empty-state, and toast styling using existing project primitives where practical.
- Use consistent sizing, spacing, borders, focus indicators, and restrained transitions.

### 2. Public and account experiences

- Redesign the landing page while retaining its existing content, section navigation, and login/documentation entry points.
- Redesign login, MFA, and recovery screens without changing authentication requests, session data, or verification behavior.

### 3. Workspace shell and dashboard

- Add a shared dashboard layout with a desktop sidebar, responsive mobile navigation, account controls, and consistent page headers.
- Keep existing dashboard routes and feature access.
- Make the dashboard an overview of existing data only; do not fabricate recent activity or security metrics.
- Move the current notes and bookmarks experiences into dedicated workspace routes while preserving their existing API calls, data formats, editor behavior, and supported actions.

### 4. Existing tools and editorial pages

- Restyle Password Manager, Password Generator, Authenticator, Anonymous Chat, One-Time Secrets, Recovery Key access, and Security Guide.
- Restyle Documentation, Research Papers, and Cipher Book for readability and consistent navigation.
- Preserve each page's existing interactions and backend integration; do not remove features to simplify the interface.

### 5. Verification and polish

- Run the production build and existing tests; compare lint output against the recorded baseline.
- Exercise login/MFA/recovery and the existing tool flows affected by each page migration.
- Review keyboard/focus behavior, reduced motion, responsive navigation, overflow, contrast, and layout at mobile, tablet, laptop, and desktop widths.

## Security note

The audit found pre-existing backend and client-session risks, including client-stored session material, backend routes that accept caller-supplied user identifiers, disabled RLS in the inspected chat schema, key fallbacks, third-party QR generation, and some in-memory state. These are outside this UI-only scope and will not be changed or represented as fixed by the redesign. The tracked backend environment example also appears to contain non-placeholder sensitive-looking values; handle any rotation separately and coordinate it with existing encrypted data.

## Open implementation calls

- Keep current request architecture unchanged for this pass; a Next.js proxy plus authenticated server-side identity requires a separately approved security design.
- Do not add a Settings page unless a real existing settings capability is identified during implementation.
- Split and extract existing client code only as required to support the shell and dedicated notes/bookmarks routes; keep the refactor incremental and behavior-preserving.
