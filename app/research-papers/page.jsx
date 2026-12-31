"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  BrainCircuit,
  Calculator,
  CheckCircle2,
  ChevronRight,
  Code2,
  FileText,
  FolderGit2,
  KeyRound,
  Lock,
  Menu,
  MessageSquareText,
  Shield,
  Sparkles,
  Table2,
  Terminal,
  TimerReset,
  Wrench,
  X,
} from "lucide-react";
import { PILL } from "@/lib/glass";
import LiquidPill from "@/components/ui/liquid-pill";

const DRAWER_MOTION =
  "origin-top-right transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none";

const keyStats = [
  { label: "Frontend", value: "Next.js App Router" },
  { label: "Backend", value: "FastAPI + Supabase" },
  { label: "Crypto", value: "Fernet, bcrypt, pyotp" },
  { label: "Core Modes", value: "Vault, chat, secrets, docs" },
];

const researchSections = [
  {
    id: "abstract",
    eyebrow: "Abstract",
    title: "CipherGate as a security-first personal control surface",
    icon: BookOpen,
    paragraphs: [
      "CipherGate is a security-oriented web application that combines a vault, an MFA-protected account shell, ephemeral collaboration tools, and a growing body of product documentation into a single workspace. The application is intentionally opinionated: it favors authenticated workflows, burn-after-read data flows, and encrypted persistence over convenience-first shortcuts.",
      "The project is implemented as a Next.js frontend paired with a FastAPI backend backed by Supabase/PostgreSQL. The codebase uses client-side session checks, MFA re-authentication windows, encrypted payload storage, and a lightweight security hardening guard to reduce casual misuse. The result is not merely a chat app with extras; it is a compact secure operating environment for personal credentials, notes, temporary data exchange, and instructional material.",
      "This paper documents the implemented system as it exists in the repository. It covers architecture, feature inventory, algorithms, mathematical models, threat assumptions, file-level responsibilities, and the design methods used to assemble the system. Where relevant, the discussion maps directly to concrete files and endpoints so the paper can function as a technical record rather than a product summary.",
    ],
    callout:
      "The application is intentionally split between persistent, encrypted user data and transient, session-bound state.",
    highlights: [
      "Encrypted persistence is reserved for long-lived user data.",
      "Transient state is used where content should disappear by design.",
    ],
  },
  {
    id: "overview",
    eyebrow: "System Overview",
    title: "Product structure and user-facing modules",
    icon: FolderGit2,
    paragraphs: [
      "The frontend uses the Next.js App Router under `frontend/app`, with separate routes for the landing page, authentication flows, dashboard home, passwords, authenticators, generator, security guide, documentation, secrets, and chat. This route design mirrors the product's internal separation: each capability is a focused tool rather than a generic all-in-one shell.",
      "The dashboard acts as the operational hub. It summarizes stored bookmarks, notes, passwords, and authenticator seeds, then exposes navigation cards to the generator, password manager, authenticator vault, chat system, research papers, security guide, and one-time secret notes. The page also exposes account controls such as recovery key download and logout. In practice, the dashboard is the product's command center.",
      "The backend exposes a collection of REST endpoints in `main.py` and coordinates with helper modules such as `auth_logic.py` and `dashboard_manager.py`. Data is persisted through Supabase when it is meant to survive session boundaries, while certain features such as ephemeral one-time secrets and chat-room presence rely on transient in-memory state because their lifecycle is intentionally short.",
    ],
  },
  {
    id: "methodology",
    eyebrow: "Methodology",
    title: "How the report was assembled",
    icon: FileText,
    paragraphs: [
      "This report was produced through direct repository inspection rather than reconstruction from memory. Primary evidence came from the backend entry point in `main.py`, the shared auth helpers in `auth_logic.py`, the password-generation logic in `dashboard_manager.py`, and the Next.js route files that implement the dashboard and public-facing pages.",
      "The analysis combined static reading with route-level validation. That means the report cross-checked code paths, screen flows, endpoint names, and state transitions against the actual source tree instead of describing the system abstractly. Where the report mentions a feature, it is intended to correspond to a concrete implementation path in the repository.",
      "This approach favors traceability over abstraction. It makes the report useful as an implementation record because each claim can be tied back to a file, route, or endpoint family in the codebase.",
    ],
    bullets: [
      "Static source review across backend, frontend, and shared utility files.",
      "Route mapping to verify that UI claims match the actual app structure.",
      "Endpoint inventorying for auth, vault, chat, secrets, and tooling APIs.",
      "Cross-checking of visible UI states against their persistence and session rules.",
    ],
    highlights: [
      "The report is evidence-driven, not speculative.",
      "Every major claim is anchored to source files or endpoints.",
    ],
  },
  {
    id: "threat-model",
    eyebrow: "Threat Model",
    title: "Security assumptions and adversary boundaries",
    icon: Shield,
    paragraphs: [
      "CipherGate is built under a pragmatic threat model. The application assumes that the browser can be inspected, that user sessions can be interrupted, and that users will occasionally try to access a protected tool after MFA has expired. The frontend therefore checks sessions aggressively and re-routes the user to login or MFA flows whenever the time window elapses.",
      "The system also assumes that user-generated content may be hostile. Bookmarks, notes, chat content, and secret notes are all treated as untrusted input. The frontend sanitizes HTML before rendering rich text; the backend encrypts or validates where appropriate; and the dashboard includes a client-side hardening layer that blocks context menus and common devtools shortcuts on dashboard routes.",
      "The strongest boundary in the codebase is not perfect secrecy at the browser level. It is the combination of encrypted storage, short-lived session authorization, ephemeral room state, one-time note destruction, and deliberate friction for sensitive actions. That is a realistic security posture for a browser-delivered personal productivity tool.",
    ],
    bullets: [
      "Assumes the browser is observable, but still raises the cost of casual inspection.",
      "Treats rich user input as unsafe until sanitized or structured.",
      "Uses MFA expiration to reduce the lifetime of a compromised session.",
      "Prefers explicit user re-authentication for high-impact actions.",
    ],
    highlights: [
      "Security is layered instead of pretending the browser is a trusted vault.",
      "MFA expiration is part of the threat model, not an afterthought.",
    ],
  },
  {
    id: "frontend",
    eyebrow: "Frontend Architecture",
    title: "React, Next.js, and motion-driven interface composition",
    icon: Code2,
    paragraphs: [
      "The frontend is built with React client components inside Next.js. Pages such as the dashboard and chat room are client components because they depend on local session state, browser storage, animation hooks, clipboard access, and live interaction. The project uses Framer Motion for staged entrance transitions, list animations, and subtle motion cues that give the interface a deliberate, instrument-panel feel.",
      "A small set of shared UI primitives in `frontend/components/ui` provides consistency across the application. These include a button system, input system, select component, dropdown and context menus, an alert dialog, and a toaster wrapper. The style is cohesive: dark surfaces, high-contrast primary accents, sharp typography, and rounded controls that feel deliberate rather than generic.",
      "The landing page, dashboard, and specialized tools all use the same visual language. The design favors focus and legibility over ornamental clutter. That matters in a security product because the interface must communicate state clearly: whether MFA is active, whether a room is connected, whether a note is expired, and whether a record is safe to edit or delete.",
    ],
    bullets: [
      "Next.js App Router for route-separated product surfaces.",
      "Framer Motion for soft entry, hover, and reveal animation.",
      "Shared design tokens through Tailwind and shadcn-style primitives.",
      "Browser-only state for clipboard, local storage, and history behavior.",
    ],
    highlights: [
      "Motion is used to guide attention, not to decorate empty space.",
      "Shared UI primitives keep the dashboard and tools visually aligned.",
    ],
  },
  {
    id: "auth",
    eyebrow: "Authentication and Recovery",
    title: "Password verification, TOTP MFA, and account recovery",
    icon: KeyRound,
    paragraphs: [
      "The authentication flow is centered on password-based sign-in followed by TOTP verification. The helper module `auth_logic.py` hashes passwords with bcrypt, generates TOTP secrets with pyotp, and verifies 6-digit codes with a valid time window. The MFA flow is not decorative; the dashboard, vault, chat, and other protected pages all check session validity and re-route if MFA is missing or expired.",
      "The MFA re-auth window is enforced through session metadata and a countdown displayed on the dashboard. Once the session ages past the configured re-auth threshold, the application prompts the user to return to MFA before sensitive operations continue. This is used consistently across the secure pages, so the user experience matches the security policy instead of hiding it.",
      "Account recovery is handled through a derived recovery key. The backend can derive a user-specific recovery token from user identity and a server-side secret, allowing the user to download an offline recovery kit. The dashboard offers the download action directly, emphasizing that recovery belongs outside the browser and should be stored offline.",
    ],
    formula: "TOTP(t) = Truncate(HMAC-SHA1(secret, floor(t / 30))) mod 10^6",
    highlights: [
      "The MFA window is enforced across protected pages, not just sign-in.",
      "Recovery lives outside the browser so it can be stored offline.",
    ],
  },
  {
    id: "vault",
    eyebrow: "Vault Subsystem",
    title: "Passwords, bookmarks, notes, and authenticator seeds",
    icon: Lock,
    paragraphs: [
      "The vault subsystem is the persistent storage core of CipherGate. It stores passwords, bookmarks, rich notes, and authenticator seeds. Passwords are encrypted on the backend; notes are stored with HTML sanitization at the interface layer; bookmarks are treated as a lightweight reference store; and authenticator seeds are kept as protected credentials for external services.",
      "The dashboard presents these items as separate concerns rather than collapsing them into one generic data table. That separation mirrors the user's mental model. Passwords are a secret material class; notes are editable knowledge; bookmarks are simple links; and authenticator seeds are security-critical tokens that should be handled differently from ordinary content.",
      "The bookmark section now includes a refined add form and card grid. Notes support rich text editing with inline formatting controls. The passwords page provides searchable encrypted credentials. The authenticator page stores and manages TOTP seeds. The product therefore behaves like a small security workspace rather than a single-purpose app.",
    ],
    bullets: [
      "Passwords: encrypted credential CRUD.",
      "Bookmarks: saved links with quick deletion.",
      "Notes: rich text, color emphasis, and full-content editing.",
      "Authenticators: stored TOTP secrets and QR decoding support.",
    ],
    highlights: [
      "Passwords, notes, bookmarks, and seeds are separated on purpose.",
      "The dashboard mirrors the user's mental model of each data class.",
    ],
  },
  {
    id: "generator",
    eyebrow: "Password Generation",
    title: "Entropy-aware password synthesis and variant generation",
    icon: Calculator,
    paragraphs: [
      "Password generation is handled by `dashboard_manager.py`, which mutates a base string, optionally applies leetspeak substitutions, mixes uppercase and digits, fills the remainder with characters from a configurable pool, and shuffles the result. The generator is intentionally deterministic in structure but stochastic in output, which is appropriate for unique password variants.",
      "The generator page exposes controls for length, uppercase inclusion, numeric inclusion, special characters, ambiguous character exclusion, and count. This makes the tool useful for real-world password policy adaptation instead of forcing a single rigid format. The frontend also includes strength estimation logic and crack-time feedback so the user can see how a choice changes the effective search space.",
      "The mathematical basis is straightforward: a password with alphabet size $|\\Sigma|$ and length $L$ has an idealized entropy of $H = L \\log_2 |\\Sigma|$ bits. In practice, the generator increases robustness by mixing symbol classes, avoiding ambiguous glyphs, and preventing trivial base-string reuse. The goal is not to claim perfect unpredictability, but to improve resistance against both human guessing and automated brute force.",
    ],
    formula: "H = L × log2(|Σ|)",
    highlights: [
      "The generator is policy-aware instead of locked to one format.",
      "Ambiguous glyph exclusion is a usability feature, not just cosmetic cleanup.",
    ],
  },
  {
    id: "chat",
    eyebrow: "Ephemeral Chat",
    title: "Room lifecycle, passcodes, approvals, polls, GIFs, and replies",
    icon: MessageSquareText,
    paragraphs: [
      "The chat subsystem is far more than a simple message feed. It supports room creation, invite policies, passcode-protected rooms, approval-only access, participant presence, typing indicators, read receipts, message export, room deletion with reason capture, reply previews, polls, GIFs, and reaction chips. The current implementation in `frontend/app/dashboard/chat/page.jsx` reflects a product that has evolved into a full ephemeral collaboration space.",
      "The room lifecycle is explicit. A creator can choose link-based access or approval-based access. A passcode can be layered on top. If a user is blocked by policy, the interface opens a dialog to collect the required secret or routes the request through approval flow. This is a better security posture than a hidden failure because the user sees why access is denied and what the room expects.",
      "Message handling is optimized for perceived immediacy. The client renders optimistic messages, then reconciles them with the server state so the conversation does not jump around after send. That pattern matters in live chat because the absence of motion is itself a trust signal: the interface should feel stable while still acknowledging the network is asynchronous.",
    ],
    bullets: [
      "Typing state and participant snapshots provide real-time presence.",
      "Polls support single-choice and multiple-choice voting.",
      "Replies carry lightweight previews instead of bloating message payloads.",
      "GIF picker can search remotely and fall back to safe local results.",
      "Room deletion supports tombstone reasons and history cleanup.",
    ],
    highlights: [
      "Access control is explicit: link, passcode, or approval flow.",
      "Optimistic sends keep the room feeling live without lying about the network.",
    ],
  },
  {
    id: "secrets",
    eyebrow: "One-Time Secret Notes",
    title: "Burn-after-read content with explicit expiry and reader mode",
    icon: TimerReset,
    paragraphs: [
      "The one-time secret note feature is a purpose-built burn-after-read system. Users create a note, choose an expiry duration, and receive a link that opens only once. The reader mode is intentionally sparse: it shows the secret content and the expiry time, and after the note is consumed or expired, the page reports that the note is unavailable. This prevents a secret note from being treated like another ordinary stored memo.",
      "The feature is implemented through a dedicated route and backend endpoints that store transient note state with expiration and consumed status. The frontend also supports custom expiry minutes, which means the note lifetime is not restricted to a narrow preset set. That choice aligns with observed user behavior: some secrets are immediate, some are short-lived, and some require a longer time window.",
      "The design principle is narrow visibility. The feature does not attempt to make secrets permanent or broadly shareable. It is an ephemeral handoff mechanism, which is why it belongs alongside the other security-oriented tools.",
    ],
    highlights: [
      "A note is only useful if it can disappear on purpose.",
      "The reader view intentionally removes every extra affordance.",
    ],
  },
  {
    id: "security",
    eyebrow: "Security Guide and Hardening",
    title: "Documentation, best practices, and browser friction",
    icon: Wrench,
    paragraphs: [
      "The security guide is not a data store; it is an article-based educational surface. It contains security advice about offline recovery keys, unique passwords, MFA, breach response, phishing detection, browser hardening, and related practices. The article set is statically authored to avoid hydration mismatch and to keep the UX deterministic.",
      "On top of the guide, the project adds a security hardening guard that prevents context-menu access and blocks common devtools shortcuts on dashboard routes. This is not a substitute for real platform security, but it increases friction for casual observation. Combined with the MFA window and hidden-state decisions, it creates a layered defense of inconvenience.",
      "The codebase repeatedly chooses best-effort browser guardrails rather than pretending the browser can be fully locked down. That is a strong engineering decision because it avoids overclaiming. The application does not claim to defeat a determined operator on the local machine; it claims to make unsafe access less convenient and less accidental.",
    ],
    bullets: [
      "Context menu suppression on dashboard routes.",
      "F12 and devtools shortcut interception.",
      "Deterministic article authorship to avoid hydration issues.",
      "Security advice separated from one-time secret content.",
    ],
    highlights: [
      "The guide teaches security; it does not store secrets.",
      "Browser hardening is best-effort friction, not a false promise.",
    ],
  },
  {
    id: "math",
    eyebrow: "Mathematical Foundations",
    title: "Entropy, brute-force space, TOTP, and privacy-preserving verification",
    icon: BrainCircuit,
    paragraphs: [
      "CipherGate uses a few simple but important mathematical models. Password entropy is approximated from the size of the allowed character set and the output length. TOTP uses a time counter and HMAC-based truncation to map a shared secret and time window into a 6-digit code. Breach checking uses the k-anonymity property so the system can query a prefix without sending the full hash.",
      "The password generator can be understood as a composition of constrained random processes. Let $\\Sigma$ be the allowed alphabet after exclusions, let $L$ be the desired length, and let $S$ be the mutated seed. The output string is assembled by mutating $S$, filling the remaining slots uniformly from $\\Sigma$, and then applying a Fisher-Yates shuffle. The result is not a cryptographic proof of unpredictability, but it is a meaningful improvement over a naive base-string transform.",
      "Recovery keys are derived from a structured hash pipeline. The backend combines a user identifier, email, and server-side secret material, hashes the seed with SHA-256, base32-encodes the digest, removes padding, and chunks the output into readable blocks. That produces a reproducible offline recovery artifact without exposing the raw derivation inputs to the client.",
    ],
    formulas: [
      "Entropy: H = L × log2(|Σ|)",
      "TOTP counter: C = floor(t / 30)",
      "Breach lookup: send only the SHA-1 prefix, not the full password hash",
      "Recovery derivation: key = Base32(SHA-256(user_id : email : secret))",
    ],
    highlights: [
      "The math is practical: enough to explain, not enough to overclaim.",
      "Prefix-based breach checks avoid exposing the full password hash.",
    ],
  },
  {
    id: "backend",
    eyebrow: "Backend and Persistence",
    title: "FastAPI endpoints, Supabase persistence, and encrypted fields",
    icon: Terminal,
    paragraphs: [
      "The backend in `main.py` is a FastAPI application that defines request models for auth, recovery, notes, bookmarks, passwords, authenticator seeds, one-time secrets, chat creation and updates, typing state, and password generation. The backend loads environment variables, configures Supabase, establishes CORS, and initializes encryption helpers before exposing endpoints.",
      "Sensitive payloads use Fernet-based encryption behind helper functions that add a prefix marker so encrypted values can be detected and avoided during double encryption. This is a practical pattern for mixed data stores where some fields may already be encrypted and others are plaintext during migrations.",
      "The persistence model is split. Persistent user records go to Supabase. Short-lived session-driven signals such as chat typing or one-time secret consumption live in memory or in transient tables where appropriate. That split keeps the code honest about what must survive and what must vanish.",
    ],
    bullets: [
      "Pydantic request models define the API contract.",
      "Supabase acts as the data persistence layer.",
      "Fernet protects fields that need confidentiality at rest.",
      "CORS is explicitly configured from environment variables.",
    ],
    highlights: [
      "Encrypted fields can coexist with legacy plaintext during migration.",
      "Short-lived state stays short-lived instead of being forced into persistence.",
    ],
  },
  {
    id: "ux",
    eyebrow: "Design Methods",
    title: "Interface choices, motion language, and usability methods",
    icon: Sparkles,
    paragraphs: [
      "The interface uses a high-contrast dark aesthetic, sharp typography, and measured motion. The visual language is intentionally cybernetic without becoming chaotic. Cards, stats, and headers use consistent framing, and the motion system brings in sections with staggered timing so the dashboard feels responsive without becoming noisy.",
      "The app uses targeted UI affordances to explain state. The MFA countdown is visible on the dashboard. The chat room shows connection state and typing indicators. The secret note page reveals whether a note is currently opening, expired, or consumed. These are not just decorative labels; they are part of the product's trust model.",
      "The project also demonstrates a design discipline around hidden complexity. When a user creates a secret note or joins a protected room, the interface does not force them to understand the entire backend. It offers a compact action, a clear result, and a visible failure state when policy blocks access.",
    ],
    highlights: [
      "The interface is meant to explain state, not just look polished.",
      "Each sensitive action shows its consequence before the user commits.",
    ],
  },
  {
    id: "references",
    eyebrow: "References",
    title: "Primary source material used in the analysis",
    icon: BookOpen,
    paragraphs: [
      "The report intentionally relies on primary code artifacts rather than external literature. The most important references are the backend application in `main.py`, the auth helpers in `auth_logic.py`, the password-generation logic in `dashboard_manager.py`, and the dashboard and public route files under `frontend/app`.",
      "The concrete UI evidence comes from `frontend/app/dashboard/page.jsx`, `frontend/app/auth/login/page.jsx`, `frontend/app/auth/mfa/page.jsx`, `frontend/app/auth/recover/page.jsx`, `frontend/app/dashboard/chat/page.jsx`, and the public research paper page itself in `frontend/app/research-papers/page.jsx`.",
      "The operational tables are defined by `setup_chat_tables.sql`, while shared visual and runtime behavior comes from `frontend/components/ui/*`, `frontend/components/security-hardening-guard.jsx`, `frontend/components/mfa-reauth-watcher.jsx`, and `frontend/lib/utils.js`.",
    ],
    bullets: [
      "Backend: `main.py`, `auth_logic.py`, `dashboard_manager.py`.",
      "Frontend routes: `frontend/app/*`.",
      "Shared components and runtime guards: `frontend/components/*`.",
      "Persistence schema: `setup_chat_tables.sql`.",
    ],
  },
  {
    id: "evaluation",
    eyebrow: "Evaluation and Limitations",
    title: "What the system does well and where it remains bounded",
    icon: CheckCircle2,
    paragraphs: [
      "CipherGate is effective at reducing accidental exposure and keeping the secure workflows visible. It does not claim to be an enterprise zero-trust platform. Instead, it enforces enough friction to protect ordinary users from common mistakes, such as reusing passwords, leaving recovery keys in unsafe places, or sharing a secret as if it were a permanent note.",
      "The browser hardening guard is best effort only. Any local machine can still take screenshots or inspect the page if the operator is determined. That limitation is acknowledged directly in the UI. Similarly, client-side persistence still depends on the browser environment, so the application is careful to pair protection with user education instead of overselling guarantees.",
      "The strongest value of the project is coherence. Every subsystem reinforces the others: MFA protects the dashboard, the dashboard fronts the tools, the tools guide the user toward secure practices, and the shared design system keeps the experience legible. That consistency is what turns a set of features into a product.",
    ],
    highlights: [
      "The app is opinionated about safety, but it stays honest about limits.",
      "Coherence is the product advantage: each subsystem reinforces the others.",
    ],
  },
  {
    id: "appendix",
    eyebrow: "Appendix",
    title: "File-level implementation map",
    icon: Table2,
    paragraphs: [
      "The table below maps the main files in the repository to the responsibilities they implement. It is not exhaustive of every imported helper or generated chunk, but it covers the user-authored files that define the product's behavior and presentation.",
    ],
  },
];

const fileInventory = [
  ["main.py", "FastAPI backend with auth, MFA, recovery, vault, chat, one-time secrets, and generation endpoints.", 1786],
  ["auth_logic.py", "bcrypt password hashing and TOTP secret / code helpers.", 35],
  ["dashboard_manager.py", "Password variant generation and strength-oriented transformation logic.", 148],
  ["setup_chat_tables.sql", "Chat room, participant, message, and audit table schema.", 52],
  ["frontend/app/page.js", "Landing page that routes logged-in users into MFA and guests into documentation.", 183],
  ["frontend/app/layout.js", "Root layout that mounts MFA watchers, hardening guard, and toast support.", 42],
  ["frontend/app/dashboard/page.jsx", "Dashboard home, stats, navigation cards, bookmarks, notes, recovery download, and session controls.", 991],
  ["frontend/app/dashboard/chat/page.jsx", "Ephemeral chat rooms with replies, polls, GIFs, reactions, passcodes, approvals, and optimistic messaging.", 2499],
  ["frontend/app/dashboard/passwords/page.jsx", "Encrypted password vault interface and credential management.", 743],
  ["frontend/app/dashboard/authenticator/page.jsx", "Authenticator seed vault and QR/TOTP tooling.", 649],
  ["frontend/app/dashboard/generator/page.jsx", "Password generator with entropy-oriented options and MFA gating.", 332],
  ["frontend/app/dashboard/security/page.jsx", "Article-based security guide and safety guidance.", 300],
  ["frontend/app/dashboard/secrets/page.jsx", "One-time secret notes with burn-after-read behavior and custom expiry.", 283],
  ["frontend/app/research-papers/page.jsx", "This paper: a long-form product and implementation report.", 741],
  ["frontend/app/documentation/page.jsx", "Legacy technical documentation page and product introduction.", 234],
  ["frontend/app/auth/login/page.jsx", "Login flow, next-path handling, and MFA handoff.", 261],
  ["frontend/app/auth/mfa/page.jsx", "TOTP challenge, setup QR display, reauth handling, and redirect continuation.", 192],
  ["frontend/app/auth/recover/page.jsx", "Recovery-key verification and password reset.", 159],
  ["frontend/components/security-hardening-guard.jsx", "Client-side dashboard hardening for context menu and devtools shortcuts.", 52],
  ["frontend/components/mfa-reauth-watcher.jsx", "Session-expiry watcher that re-routes users to MFA when needed.", 56],
  ["frontend/components/ui/select.jsx", "Styled Radix select used for secret expiry and other dropdowns.", 184],
  ["frontend/components/ui/button.jsx", "Shared button primitive with project-specific variants and sizes.", 56],
  ["frontend/components/ui/alert-dialog.jsx", "Alert dialog primitive used for destructive and sensitive chat actions.", 176],
  ["frontend/components/ui/sonner.jsx", "Toast integration for status and error feedback.", 50],
  ["frontend/components/ui/encrypted-text.jsx", "Animated text reveal component used on the landing and documentation pages.", 138],
  ["frontend/lib/utils.js", "Session validation, MFA timing, pending-action storage, and utility helpers.", 106],
  ["frontend/lib/env.js", "Base API URL and Giphy key configuration.", 6],
  ["frontend/app/globals.css", "Global theme tokens, typography mapping, and base Tailwind styles.", 145],
];

const endpointGroups = [
  {
    title: "Authentication and recovery",
    items: [
      "POST /auth/mfa/challenge",
      "POST /auth/mfa/verify",
      "POST /auth/recovery-verify",
      "POST /auth/recovery-reset",
      "GET /auth/recovery-key",
      "QR decode and TOTP-related helper routes",
    ],
  },
  {
    title: "Vault operations",
    items: [
      "GET/POST/PUT/DELETE for passwords",
      "GET/POST/PUT/DELETE for notes",
      "GET/POST/DELETE for bookmarks",
      "Authenticator seed CRUD and QR decode helpers",
      "Encryption migration endpoints",
    ],
  },
  {
    title: "Chat system",
    items: [
      "POST /chat/rooms",
      "POST /chat/rooms/:id/join",
      "GET /chat/rooms/:id/state",
      "GET /chat/rooms/:id/messages",
      "POST /chat/rooms/:id/messages",
      "PATCH /chat/rooms/:id/settings",
      "POST /chat/rooms/:id/typing",
      "POST /chat/rooms/:id/approvals",
    ],
  },
  {
    title: "Secrets and generator",
    items: [
      "POST /secrets/one-time",
      "GET /secrets/one-time/:token",
      "POST /generator/passwords",
      "Password strength and entropy estimation helpers",
    ],
  },
];

const EMPHASIS_TERMS = [
  "MFA",
  "encrypted",
  "encryption",
  "one-time",
  "burn-after-read",
  "TOTP",
  "entropy",
  "Fernet",
  "Supabase",
  "FastAPI",
  "Next.js",
  "security",
  "recovery key",
  "k-anonymity",
  "HMAC",
  "SHA-256",
  "SHA-1",
  "passcode",
  "approval",
  "ephemeral",
];

const EMPHASIS_PATTERN = new RegExp(
  `(${EMPHASIS_TERMS.slice()
    .sort((a, b) => b.length - a.length)
    .map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|")})`,
  "gi"
);

const INLINE_TOKEN_PATTERN = /(`[^`]+`|\$[^$]+\$)/g;

/**
 * Formats inline backtick references as Geist Mono code chips while leaving
 * `$...$` LaTeX untouched for MathJax, and applies restrained contrast emphasis.
 */
function renderFormattedText(text) {
  if (!text) return text;

  return text.split(INLINE_TOKEN_PATTERN).map((chunk, chunkIdx) => {
    if (chunk.startsWith("`") && chunk.endsWith("`") && chunk.length > 2) {
      return (
        <code
          key={`code-${chunkIdx}`}
          className="rounded-md border border-[#262626] bg-[#191919] px-1.5 py-0.5 font-mono text-[0.84em] text-[#FAFAFA] print:border-neutral-300 print:bg-neutral-100 print:text-neutral-900"
        >
          {chunk.slice(1, -1)}
        </code>
      );
    }

    if (chunk.startsWith("$") && chunk.endsWith("$") && chunk.length > 2) {
      return <span key={`math-${chunkIdx}`}>{chunk}</span>;
    }

    return chunk.split(EMPHASIS_PATTERN).map((part, partIdx) => {
      const isEmphasis = EMPHASIS_TERMS.some(
        (term) => term.toLowerCase() === part.toLowerCase()
      );
      if (!isEmphasis) return <span key={`txt-${chunkIdx}-${partIdx}`}>{part}</span>;
      return (
        <span
          key={`em-${chunkIdx}-${partIdx}`}
          className="font-medium text-[#FAFAFA] print:text-neutral-950"
        >
          {part}
        </span>
      );
    });
  });
}

function SectionBlock({ section, index }) {
  const Icon = section.icon;
  const num = String(index + 1).padStart(2, "0");

  return (
    <section
      id={section.id}
      className="scroll-mt-24 border-t border-[#262626] pt-10 first:border-t-0 first:pt-0 print:break-inside-avoid-page print:border-neutral-200"
    >
      <div className="mb-6 flex items-start gap-4">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#262626] bg-[#111111] text-[#A1A1AA] print:border-neutral-300 print:bg-neutral-100 print:text-neutral-700">
          <Icon size={16} aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#71717A] print:text-neutral-500">
            <span>{num}</span>
            <span aria-hidden="true">/</span>
            <span>{section.eyebrow}</span>
          </div>
          <h2 className="mt-1.5 text-2xl font-medium tracking-tight text-[#FAFAFA] sm:text-[1.75rem] sm:leading-tight print:text-neutral-950">
            {section.title}
          </h2>
        </div>
      </div>

      <div className="max-w-[70ch] space-y-4 text-[0.95rem] leading-[1.78] text-[#A1A1AA] print:max-w-none print:text-neutral-700">
        {section.paragraphs.map((paragraph, pIdx) => (
          <p key={`${section.id}-p-${pIdx}`}>{renderFormattedText(paragraph)}</p>
        ))}
      </div>

      {section.bullets?.length ? (
        <ul className="mt-6 grid max-w-[74ch] gap-2.5 sm:grid-cols-2 print:max-w-none">
          {section.bullets.map((bullet, bIdx) => (
            <li
              key={`${section.id}-b-${bIdx}`}
              className="flex items-start gap-2.5 rounded-xl border border-[#262626] bg-[#111111] px-4 py-3 text-sm leading-relaxed text-[#A1A1AA] print:border-neutral-200 print:bg-neutral-50 print:text-neutral-700"
            >
              <CheckCircle2
                size={14}
                aria-hidden="true"
                className="mt-1 shrink-0 text-[#71717A]"
              />
              <span>{renderFormattedText(bullet)}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {section.formula ? (
        <div className="mt-6 max-w-[70ch] overflow-x-auto rounded-xl border border-[#262626] bg-[#111111] px-4 py-3.5 print:max-w-none print:border-neutral-200 print:bg-neutral-50">
          <p className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#71717A]">
            Core formula
          </p>
          <code className="block font-mono text-sm text-[#FAFAFA] print:text-neutral-900">
            {section.formula}
          </code>
        </div>
      ) : null}

      {section.formulas?.length ? (
        <div className="mt-6 grid max-w-[74ch] gap-2.5 md:grid-cols-2 print:max-w-none">
          {section.formulas.map((formula) => (
            <div
              key={formula}
              className="overflow-x-auto rounded-xl border border-[#262626] bg-[#111111] px-4 py-3 font-mono text-[0.82rem] leading-relaxed text-[#FAFAFA] print:border-neutral-200 print:bg-neutral-50 print:text-neutral-900"
            >
              {formula}
            </div>
          ))}
        </div>
      ) : null}

      {section.callout ? (
        <blockquote className="mt-6 max-w-[70ch] border-l-2 border-[#FAFAFA]/40 bg-[#111111]/60 px-4 py-3 text-sm leading-relaxed text-[#FAFAFA]/90 print:max-w-none print:border-neutral-400 print:bg-neutral-50 print:text-neutral-800">
          <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#71717A]">
            Key observation:{" "}
          </span>
          {section.callout}
        </blockquote>
      ) : null}

      {section.highlights?.length ? (
        <div className="mt-6 flex max-w-[70ch] flex-col gap-1.5 border-l border-[#262626] pl-4 text-xs leading-relaxed text-[#71717A] print:max-w-none print:border-neutral-300 print:text-neutral-600">
          {section.highlights.map((item) => (
            <p key={item}>{item}</p>
          ))}
        </div>
      ) : null}
    </section>
  );
}

export default function ResearchPapersPage() {
  const router = useRouter();
  const paperRef = useRef(null);
  const [menu, setMenu] = useState(false);
  const [activeId, setActiveId] = useState(researchSections[0].id);

  const toc = useMemo(
    () =>
      researchSections.map((section, idx) => ({
        id: section.id,
        title: section.eyebrow,
        num: String(idx + 1).padStart(2, "0"),
      })),
    []
  );

  useEffect(() => {
    if (!menu) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setMenu(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menu]);

  useEffect(() => {
    if (typeof window === "undefined" || !("IntersectionObserver" in window)) {
      return;
    }

    const targets = researchSections
      .map((s) => document.getElementById(s.id))
      .filter(Boolean);

    if (!targets.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target?.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: "-15% 0px -70% 0px", threshold: 0 }
    );

    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;

    const runTypeset = async () => {
      if (cancelled || !paperRef.current || !window.MathJax?.typesetPromise) return;
      try {
        await window.MathJax.typesetPromise([paperRef.current]);
      } catch {
        // Ignore transient MathJax cancellation during rapid unmount
      }
    };

    const loadMathJax = () => {
      if (typeof window === "undefined") return;

      if (!window.MathJax?.typesetPromise) {
        window.MathJax = {
          ...(window.MathJax || {}),
          tex: {
            inlineMath: [
              ["$", "$"],
              ["\\(", "\\)"],
            ],
            displayMath: [
              ["$$", "$$"],
              ["\\[", "\\]"],
            ],
            processEscapes: true,
          },
          options: {
            skipHtmlTags: ["script", "noscript", "style", "textarea", "pre", "code"],
          },
          chtml: {
            scale: 0.97,
          },
        };
      }

      const existingScript = document.getElementById("mathjax-script");
      if (existingScript) {
        if (window.MathJax?.typesetPromise) {
          runTypeset();
        } else {
          existingScript.addEventListener("load", runTypeset, { once: true });
        }
        return;
      }

      const script = document.createElement("script");
      script.id = "mathjax-script";
      script.src = "https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-mml-chtml.js";
      script.async = true;
      script.addEventListener("load", runTypeset, { once: true });
      document.head.appendChild(script);
    };

    loadMathJax();

    return () => {
      cancelled = true;
      const existingScript = document.getElementById("mathjax-script");
      if (existingScript) {
        existingScript.removeEventListener("load", runTypeset);
      }
    };
  }, []);

  return (
    <div
      ref={paperRef}
      className="min-h-svh overflow-x-clip bg-[#090909] font-sans text-[#FAFAFA] selection:bg-white/20 selection:text-[#FAFAFA] scroll-smooth print:bg-white print:text-neutral-900 [&_.mjx-container]:max-w-full [&_.mjx-container]:overflow-x-auto"
    >
      {menu && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMenu(false)}
          className="fixed inset-0 z-30 cursor-default bg-black/50 backdrop-blur-[2px] lg:hidden print:hidden"
        />
      )}

      {/* Desktop sticky top bar */}
      <header className="no-print sticky top-0 z-40 hidden border-b border-[#262626] bg-[#090909]/85 backdrop-blur-xl lg:block print:hidden">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-6 xl:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/dashboard"
              className="font-bitcount text-xl leading-none text-[#FAFAFA] transition hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FAFAFA]"
            >
              CipherGate
            </Link>
            <span aria-hidden="true" className="text-[#262626]">
              /
            </span>
            <div className="flex items-center gap-2 text-xs font-medium text-[#A1A1AA]">
              <FileText size={14} aria-hidden="true" className="text-[#71717A]" />
              <span className="truncate">Research Papers</span>
            </div>
          </div>

          <nav aria-label="Document actions" className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => router.push("/dashboard/secrets")}
              className={`${PILL.ghost} ${PILL.sm}`}
            >
              <KeyRound size={14} aria-hidden="true" />
              Secrets
            </button>
            <button
              type="button"
              onClick={() => router.push("/dashboard")}
              className={`${PILL.secondary} ${PILL.sm}`}
            >
              <ArrowLeft size={14} aria-hidden="true" />
              Dashboard
            </button>
          </nav>
        </div>
      </header>

      {/* Small-screen magnetic liquid-glass header */}
      <header className="no-print fixed inset-x-0 top-0 z-40 px-4 py-4 lg:hidden print:hidden">
        <div className="flex items-start justify-between">
          <LiquidPill className="rounded-full">
            <Link
              href="/dashboard"
              className={`${PILL.ghost} h-12 px-5 font-bitcount !text-xl text-[#FAFAFA]`}
            >
              CipherGate
            </Link>
          </LiquidPill>
          <LiquidPill className="rounded-full">
            <button
              type="button"
              onClick={() => setMenu((prev) => !prev)}
              aria-expanded={menu}
              aria-controls="research-mobile-menu"
              aria-label={menu ? "Close menu" : "Open menu"}
              className={`${PILL.ghost} h-12 w-12 p-0 text-[#FAFAFA]`}
            >
              {menu ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </LiquidPill>
        </div>

        <div
          id="research-mobile-menu"
          className={`absolute right-4 top-20 w-72 lg:hidden ${DRAWER_MOTION} ${
            menu
              ? "visible scale-100 opacity-100"
              : "pointer-events-none invisible scale-50 opacity-0"
          }`}
        >
          <LiquidPill pull={0.08} className="rounded-[28px] !bg-[#101010]/85">
            <div className="flex max-h-[75svh] flex-col p-2">
              <div className="flex flex-col gap-1 pb-2">
                <button
                  type="button"
                  onClick={() => {
                    setMenu(false);
                    router.push("/dashboard");
                  }}
                  className={`${PILL.ghost} h-11 justify-start px-4 text-sm`}
                >
                  <ArrowLeft size={15} aria-hidden="true" />
                  Dashboard
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenu(false);
                    router.push("/dashboard/secrets");
                  }}
                  className={`${PILL.ghost} h-11 justify-start px-4 text-sm`}
                >
                  <KeyRound size={15} aria-hidden="true" />
                  One-Time Secrets
                </button>
              </div>

              <div className="border-t border-[#262626] px-2 pt-2">
                <p className="px-2 pb-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#71717A]">
                  Jump to section
                </p>
                <nav
                  aria-label="Mobile table of contents"
                  className="flex max-h-[42svh] flex-col gap-0.5 overflow-y-auto pr-1"
                >
                  {toc.map((entry) => (
                    <a
                      key={entry.id}
                      href={`#${entry.id}`}
                      onClick={() => setMenu(false)}
                      className={`flex items-center gap-2.5 rounded-full px-3 py-2 text-xs transition ${
                        activeId === entry.id
                          ? "bg-[#202020] font-medium text-[#FAFAFA]"
                          : "text-[#A1A1AA] hover:bg-[#191919] hover:text-[#FAFAFA]"
                      }`}
                    >
                      <span className="font-mono text-[10px] text-[#71717A]">
                        {entry.num}
                      </span>
                      <span className="truncate">{entry.title}</span>
                    </a>
                  ))}
                </nav>
              </div>
            </div>
          </LiquidPill>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pt-24 pb-16 sm:px-6 lg:pt-12 xl:px-8 print:px-0 print:py-0">
        {/* Editorial title sheet */}
        <section className="rounded-2xl border border-[#262626] bg-[#111111] p-6 sm:p-10 print:rounded-none print:border-0 print:border-b print:border-neutral-300 print:bg-white print:p-0 print:pb-6">
          <div className="grid gap-8 lg:grid-cols-[1.45fr_0.95fr] lg:items-end">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#71717A] print:text-neutral-500">
                CipherGate Technical Report
              </p>
              <h1 className="mt-3 max-w-3xl text-3xl font-semibold leading-[1.12] tracking-tight text-[#FAFAFA] sm:text-5xl print:text-neutral-950">
                A long-form technical paper on the product, methods, math, and implementation
              </h1>
              <p className="mt-4 font-mono text-xs text-[#71717A] print:text-neutral-600">
                Built on collaborative implementation work by Aditi Shukla and Aditya.
              </p>
              <p className="mt-5 max-w-[68ch] text-sm leading-7 text-[#A1A1AA] sm:text-[0.95rem] print:text-neutral-700">
                This page is written as a formal research-style report. It explains the live CipherGate codebase in detail, from the landing page and dashboard through the vault, MFA, recovery, chat, one-time secrets, security guide, and backend API design.
              </p>
            </div>

            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-[#262626] bg-[#262626] print:border-neutral-300 print:bg-neutral-300">
              {keyStats.map((stat) => (
                <div
                  key={stat.label}
                  className="bg-[#090909] p-4 print:bg-neutral-50"
                >
                  <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#71717A]">
                    {stat.label}
                  </dt>
                  <dd className="mt-1.5 text-sm font-medium text-[#FAFAFA] print:text-neutral-900">
                    {stat.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* Compact TOC strip on tablet/mobile (below xl) */}
        <nav
          aria-label="Table of contents"
          className="no-print mt-6 rounded-2xl border border-[#262626] bg-[#111111] p-4 xl:hidden print:hidden"
        >
          <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.14em] text-[#71717A]">
            Contents
          </p>
          <div className="grid gap-1.5 sm:grid-cols-2 md:grid-cols-3">
            {toc.map((entry) => (
              <a
                key={entry.id}
                href={`#${entry.id}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-transparent bg-[#090909] px-3 py-2 text-xs text-[#A1A1AA] transition hover:border-[#262626] hover:bg-[#202020] hover:text-[#FAFAFA]"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="font-mono text-[10px] text-[#71717A]">
                    {entry.num}
                  </span>
                  <span className="truncate">{entry.title}</span>
                </span>
                <ChevronRight
                  size={13}
                  aria-hidden="true"
                  className="shrink-0 text-[#71717A]"
                />
              </a>
            ))}
          </div>
        </nav>

        {/* Endpoint family overview */}
        <section
          aria-label="Endpoint families"
          className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4 print:grid-cols-2"
        >
          {endpointGroups.map((group) => (
            <div
              key={group.title}
              className="rounded-2xl border border-[#262626] bg-[#111111] p-5 print:break-inside-avoid print:border-neutral-300 print:bg-white"
            >
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#71717A]">
                Endpoint family
              </p>
              <h2 className="mt-1.5 text-base font-medium tracking-tight text-[#FAFAFA] print:text-neutral-950">
                {group.title}
              </h2>
              <ul className="mt-4 space-y-2 border-t border-[#262626] pt-4 text-xs leading-relaxed text-[#A1A1AA] print:border-neutral-200 print:text-neutral-700">
                {group.items.map((item) => (
                  <li
                    key={item}
                    className="rounded-lg bg-[#090909] px-3 py-2 font-mono text-[11px] text-[#A1A1AA] print:bg-neutral-50 print:text-neutral-800"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>

        {/* Main reading layout with sticky desktop sidebar TOC */}
        <div className="mt-12 grid gap-12 xl:grid-cols-[220px_minmax(0,1fr)] print:block">
          <aside className="no-print hidden xl:block print:hidden">
            <nav
              aria-label="Table of contents"
              className="sticky top-24 max-h-[calc(100svh-8rem)] overflow-y-auto pr-2"
            >
              <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.16em] text-[#71717A]">
                Contents
              </p>
              <ul className="border-l border-[#262626]">
                {toc.map((entry) => {
                  const isActive = activeId === entry.id;
                  return (
                    <li key={entry.id}>
                      <a
                        href={`#${entry.id}`}
                        aria-current={isActive ? "true" : undefined}
                        className={`-ml-px flex items-center gap-2.5 border-l py-1.5 pl-3.5 text-xs transition ${
                          isActive
                            ? "border-[#FAFAFA] font-medium text-[#FAFAFA]"
                            : "border-transparent text-[#71717A] hover:border-[#71717A] hover:text-[#A1A1AA]"
                        }`}
                      >
                        <span className="font-mono text-[10px] tabular-nums opacity-70">
                          {entry.num}
                        </span>
                        <span className="truncate">{entry.title}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </aside>

          <div className="min-w-0 space-y-12">
            {researchSections.map((section, index) => (
              <SectionBlock
                key={section.id}
                section={section}
                index={index}
              />
            ))}

            {/* Appendix A: responsive semantic table */}
            <section className="scroll-mt-24 border-t border-[#262626] pt-10 print:border-neutral-200">
              <div className="mb-6 flex items-start gap-4">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#262626] bg-[#111111] text-[#A1A1AA] print:border-neutral-300 print:bg-neutral-100">
                  <Table2 size={16} aria-hidden="true" />
                </div>
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#71717A]">
                    Appendix A
                  </p>
                  <h2 className="mt-1.5 text-2xl font-medium tracking-tight text-[#FAFAFA] sm:text-[1.75rem] print:text-neutral-950">
                    File inventory and role summary
                  </h2>
                </div>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-[#262626] bg-[#111111] print:border-neutral-300 print:bg-white">
                <table className="w-full min-w-[640px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#262626] bg-[#191919]/70 font-mono text-[10px] uppercase tracking-[0.14em] text-[#71717A] print:border-neutral-300 print:bg-neutral-100 print:text-neutral-600">
                      <th scope="col" className="px-4 py-3 font-medium">
                        File
                      </th>
                      <th scope="col" className="px-4 py-3 font-medium">
                        Role
                      </th>
                      <th scope="col" className="px-4 py-3 text-right font-medium">
                        Lines
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#262626] text-sm print:divide-neutral-200">
                    {fileInventory.map(([file, role, lines]) => (
                      <tr
                        key={file}
                        className="transition-colors hover:bg-[#202020]/50 print:hover:bg-transparent"
                      >
                        <td className="whitespace-nowrap px-4 py-3 align-top font-mono text-xs text-[#FAFAFA] print:text-neutral-900">
                          {file}
                        </td>
                        <td className="px-4 py-3 align-top text-xs leading-relaxed text-[#A1A1AA] sm:text-sm print:text-neutral-700">
                          {role}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right align-top font-mono text-xs tabular-nums text-[#71717A] print:text-neutral-700">
                          {lines}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Summary matrices: methods & mathematics */}
            <section className="grid gap-6 border-t border-[#262626] pt-10 lg:grid-cols-2 print:border-neutral-200">
              <div className="rounded-2xl border border-[#262626] bg-[#111111] p-6 print:border-neutral-300 print:bg-white">
                <div className="mb-5 flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#262626] bg-[#191919] text-[#A1A1AA]">
                    <Terminal size={16} aria-hidden="true" />
                  </div>
                  <h2 className="text-lg font-medium tracking-tight text-[#FAFAFA] print:text-neutral-950">
                    Methods used in the project
                  </h2>
                </div>
                <ul className="space-y-2.5 text-sm leading-relaxed text-[#A1A1AA] print:text-neutral-700">
                  <li className="rounded-xl border border-[#262626] bg-[#090909] px-4 py-3 print:border-neutral-200 print:bg-neutral-50">
                    Layered authentication with password verification, TOTP MFA, and time-bound reauth prompts.
                  </li>
                  <li className="rounded-xl border border-[#262626] bg-[#090909] px-4 py-3 print:border-neutral-200 print:bg-neutral-50">
                    Client-server separation with Next.js pages acting as UX shells over a FastAPI API.
                  </li>
                  <li className="rounded-xl border border-[#262626] bg-[#090909] px-4 py-3 print:border-neutral-200 print:bg-neutral-50">
                    Event-driven UI updates in chat through optimistic sends, presence polling, and typing indicators.
                  </li>
                  <li className="rounded-xl border border-[#262626] bg-[#090909] px-4 py-3 print:border-neutral-200 print:bg-neutral-50">
                    HTML sanitization before rendering rich note and message content.
                  </li>
                  <li className="rounded-xl border border-[#262626] bg-[#090909] px-4 py-3 print:border-neutral-200 print:bg-neutral-50">
                    Best-effort browser hardening to reduce casual inspection of sensitive dashboard routes.
                  </li>
                  <li className="rounded-xl border border-[#262626] bg-[#090909] px-4 py-3 print:border-neutral-200 print:bg-neutral-50">
                    Ephemeral storage patterns for one-time notes and room state that should not survive indefinitely.
                  </li>
                </ul>
              </div>

              <div className="rounded-2xl border border-[#262626] bg-[#111111] p-6 print:border-neutral-300 print:bg-white">
                <div className="mb-5 flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#262626] bg-[#191919] text-[#A1A1AA]">
                    <Calculator size={16} aria-hidden="true" />
                  </div>
                  <h2 className="text-lg font-medium tracking-tight text-[#FAFAFA] print:text-neutral-950">
                    Mathematics used in the project
                  </h2>
                </div>
                <div className="space-y-2.5 text-sm leading-7 text-[#A1A1AA] print:text-neutral-700">
                  <p className="overflow-x-auto rounded-xl border border-[#262626] bg-[#090909] px-4 py-3 print:border-neutral-200 print:bg-neutral-50">
                    <span className="font-medium text-[#FAFAFA] print:text-neutral-950">Entropy:</span> password strength is approximated as $H = L \log_2 |\Sigma|$, where $L$ is length and $|\Sigma|$ is the allowed alphabet.
                  </p>
                  <p className="overflow-x-auto rounded-xl border border-[#262626] bg-[#090909] px-4 py-3 print:border-neutral-200 print:bg-neutral-50">
                    <span className="font-medium text-[#FAFAFA] print:text-neutral-950">Expected guesses:</span> a naive brute-force search has expected work near $|\Sigma|^L / 2$ when the target is uniformly distributed.
                  </p>
                  <p className="overflow-x-auto rounded-xl border border-[#262626] bg-[#090909] px-4 py-3 print:border-neutral-200 print:bg-neutral-50">
                    <span className="font-medium text-[#FAFAFA] print:text-neutral-950">TOTP:</span> codes derive from a time counter $C = \lfloor t / 30 \rfloor$ and an HMAC-based truncation step that yields a 6-digit token.
                  </p>
                  <p className="rounded-xl border border-[#262626] bg-[#090909] px-4 py-3 print:border-neutral-200 print:bg-neutral-50">
                    <span className="font-medium text-[#FAFAFA] print:text-neutral-950">Privacy-preserving breach checks:</span> only a prefix of the SHA-1 digest is used for lookup, which follows the k-anonymity style used by prefix-based password breach services.
                  </p>
                  <p className="rounded-xl border border-[#262626] bg-[#090909] px-4 py-3 print:border-neutral-200 print:bg-neutral-50">
                    <span className="font-medium text-[#FAFAFA] print:text-neutral-950">Recovery key derivation:</span> a SHA-256 digest of user and secret material is Base32-encoded and chunked into a readable offline artifact.
                  </p>
                </div>
              </div>
            </section>

            {/* Conclusion */}
            <section className="border-t border-[#262626] pt-10 print:border-neutral-200">
              <div className="mb-5 flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#262626] bg-[#111111] text-[#A1A1AA]">
                  <Wrench size={16} aria-hidden="true" />
                </div>
                <h2 className="text-2xl font-medium tracking-tight text-[#FAFAFA] print:text-neutral-950">
                  Conclusion
                </h2>
              </div>
              <div className="max-w-[70ch] space-y-4 text-[0.95rem] leading-[1.78] text-[#A1A1AA] print:max-w-none print:text-neutral-700">
                <p>
                  CipherGate is a coherent security workspace with a strong center of gravity around MFA, encrypted storage, and ephemeral sharing. Its value is not in any single feature; it is in the way those features reinforce one another. Passwords live in a vault, notes are editable yet sanitized, secrets can expire after one read, chat can be controlled and audited, and the dashboard keeps the whole system visible.
                </p>
                <p>
                  The codebase is also intentionally educational. The documentation and research-paper surfaces explain not just what the system does, but why each choice exists. That includes cryptographic tradeoffs, state management, frontend composition, and the practical limitations of browser-based security. The result is a product that doubles as its own technical narrative.
                </p>
                <p>
                  As implemented, CipherGate is a realistic, maintainable security tool with a clear roadmap for future expansion. The repository already contains enough structure to support further hardening, better audit trails, richer device management, and stronger reporting without needing to re-architect the whole product.
                </p>
              </div>
            </section>

            {/* Footer */}
            <footer className="no-print flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#262626] bg-[#111111] p-6 print:hidden">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#71717A]">
                  End of Paper
                </p>
                <p className="mt-1.5 text-sm text-[#A1A1AA]">
                  This page is deliberately long-form so it can serve as an internal technical report for the codebase.
                </p>
              </div>
              <button
                type="button"
                onClick={() => router.push("/dashboard")}
                className={`${PILL.primary} ${PILL.md}`}
              >
                <Shield size={14} aria-hidden="true" />
                Back to Dashboard
              </button>
            </footer>
          </div>
        </div>
      </main>
    </div>
  );
}