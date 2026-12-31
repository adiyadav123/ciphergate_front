"use client";

import { useState } from "react";
import Link from "next/link";
import Keyring from "@/components/ui/keyring";

const SECTIONS = [
  {
    id: "mission",
    nav: "Mission",
    title: "Core mission",
    desc: "CipherGate is a personal security workspace. Your keys never leave your machine — everything is encrypted locally before it is stored anywhere.",
    tech: ["AES-256-GCM", "PBKDF2-SHA256", "FastAPI"],
  },
  {
    id: "encryption",
    nav: "Encryption",
    title: "Encryption",
    desc: "Every secure object — passwords, notes, bookmarks — is transformed client-side. Plaintext is never transmitted.",
    blocks: [
      ["Key derivation", "Your master password is fed into PBKDF2 with 100,000 iterations to generate a unique 256-bit symmetric key."],
      ["Payload isolation", "AES-GCM (Galois/Counter Mode) provides confidentiality and integrity for each encrypted snippet."],
    ],
  },
  {
    id: "auth",
    nav: "Multi-factor",
    title: "Multi-factor authentication",
    desc: "MFA follows RFC 6238. Time-based one-time codes regenerate every thirty seconds.",
    blocks: [
      ["Seeds", "Generated with a cryptographically secure pseudo-random number generator."],
      ["Verification", "HMAC-SHA1 signatures are calculated every 30 seconds."],
    ],
  },
  {
    id: "backend",
    nav: "Backend",
    title: "Backend",
    desc: "Python services built on FastAPI with Supabase / PostgreSQL. Passwords are hashed with bcrypt.",
    rows: [
      ["Framework", "FastAPI (asynchronous)"],
      ["Database logic", "Supabase / PostgreSQL"],
      ["Security", "Bcrypt (password hashing)"],
      ["Integrity", "k-anonymity (HIBP API)"],
    ],
  },
  {
    id: "breach",
    nav: "Breach auditing",
    title: "Breach auditing",
    desc: "We never send your password to the internet. Only the first five characters of its SHA-1 hash are checked against leak databases, using the k-anonymity model.",
  },
];

const BUILT_BY = [
  { name: "Aditya Yadav", initials: "AY", role: "Lead cryptographic architect" },
  { name: "Aditi Shukla", initials: "AS", role: "Security UX systems lead" },
];

const LABELS = ["Mission", "Encryption", "MFA", "Backend", "Breach"];
const GLASS = "border border-white/15 bg-white/[0.06] backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]";
const PILL = "inline-flex h-10 items-center rounded-full px-4 text-sm transition duration-200 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-white";

export default function Documentation() {
  const [selected, setSelected] = useState(0);
  const s = SECTIONS[selected];
  const details = [...(s.blocks || []), ...(s.rows || [])];

  return (
    <div className="flex h-svh flex-col overflow-hidden bg-[#080808] font-sans text-white">
      {/* the navbar is only as wide as its contents */}
      <header className="flex shrink-0 justify-center px-3 pt-3">
        <nav className={`flex w-fit items-center gap-1 rounded-full p-1 ${GLASS}`}>
          <Link href="/" className={`${PILL} font-bitcount !text-xl`}>CipherGate</Link>
          <Link href="/" className={`${PILL} text-white/60 hover:bg-white/10 hover:text-white`}>Home</Link>
          <Link href="/auth/login" className={`${PILL} bg-white font-medium text-neutral-900 hover:bg-white/85`}>Log in</Link>
        </nav>
      </header>

      <main className="grid min-h-0 flex-1 grid-rows-[46%_1fr] landscape:grid-cols-[1.25fr_1fr] landscape:grid-rows-1">
        <div className="min-h-0 min-w-0">
          <Keyring labels={LABELS} selected={selected} onSelect={setSelected} />
        </div>

        <article className={`m-3 flex min-h-0 flex-col overflow-hidden rounded-[28px] lg:m-6 ${GLASS}`}>
          <div className="flex shrink-0 flex-wrap gap-1 border-b border-white/10 p-2" role="group" aria-label="Topics">
            {LABELS.map((l, i) => (
              <button key={l} onClick={() => setSelected(i)} aria-pressed={i === selected} className={`${PILL} cursor-pointer !px-3 ${i === selected ? "bg-white text-neutral-900" : "text-white/60 hover:bg-white/10"}`}>
                {l}
              </button>
            ))}
          </div>

          <div key={s.id} className="min-h-0 flex-1 overflow-y-auto p-5 lg:p-10" aria-live="polite">
            <h1 className="text-3xl font-medium tracking-tight lg:text-5xl">{s.title}</h1>
            <p className="mt-4 leading-relaxed text-white/65">{s.desc}</p>
            {s.tech && <p className="mt-6 font-mono text-xs leading-6 text-white/50">{s.tech.join(", ")}</p>}
            <dl className="mt-6">
              {details.map(([term, text]) => (
                <div key={term} className="border-t border-white/10 py-4">
                  <dt className="font-medium">{term}</dt>
                  <dd className="mt-1 text-sm leading-relaxed text-white/55">{text}</dd>
                </div>
              ))}
            </dl>
          </div>

          <p className="shrink-0 border-t border-white/10 px-5 py-3 text-xs text-white/45">
            Built by Aditi Shukla, security UX systems lead, and Aditya Yadav, lead cryptographic architect.
          </p>
        </article>
      </main>
    </div>
  );
}