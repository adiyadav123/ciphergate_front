"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, RotateCw, KeyRound, Flame, Menu, X } from "lucide-react";
import { EncryptedText } from "@/components/ui/encrypted-text";
import CipherLock from "@/components/ui/cipher-lock";
import LiquidPill from "@/components/ui/liquid-pill";

/* glass surface system */
const GLASS = {
  subtle: "border border-white/10 bg-white/[0.03] backdrop-blur-sm",
  standard: "border border-white/15 bg-white/[0.06] backdrop-blur-lg shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]",
  elevated: "border border-white/15 bg-white/[0.08] backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_20px_50px_-16px_rgba(0,0,0,0.7)]",
};
const PILL =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full text-sm font-medium transition duration-200 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer";
const PRIMARY = `${PILL} bg-white text-neutral-900 hover:bg-white/85`;
const SECONDARY = `${PILL} ${GLASS.standard} text-white hover:border-white/35 hover:bg-white/10`;

const SECTIONS = [
  { id: "top", label: "Home" },
  { id: "inside", label: "Features" },
  { id: "clock", label: "Codes" },
  { id: "team", label: "Team" },
];

const INSIDE = [
  ["Password manager", "Store site credentials. Strength is checked locally before anything is saved."],
  ["Authenticator", "Six-digit TOTP codes with a live thirty-second countdown."],
  ["One-time secrets", "Burn-after-read notes with an expiry you choose."],
  ["Anonymous chat", "Ephemeral rooms. Join by link or approval, with an optional passcode."],
  ["Password generator", "Variable length, with exclusions for ambiguous characters."],
  ["Recovery key", "Reset your account if you lose your device."],
];

const BUILT_BY = [
  { name: "Aditya Yadav", initials: "AY", role: "Lead cryptographic architect" },
  { name: "Aditi Shukla", initials: "AS", role: "Security UX systems lead" },
];

function DemoCode() {
  const [state, setState] = useState({ code: "······", left: 30 });
  useEffect(() => {
    const tick = () => {
      const now = Date.now();
      const digits = ((Math.floor(now / 30000) * 9973 + 143) % 1000000)
        .toString()
        .padStart(6, "0");
      setState({
        code: `${digits.slice(0, 3)} ${digits.slice(3)}`,
        left: 30 - Math.floor((now % 30000) / 1000),
      });
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className={`mt-8 rounded-[28px] p-8 ${GLASS.elevated}`}>
      <span className="font-mono text-4xl tracking-[0.14em]">{state.code}</span>
      <div className="mt-5 h-px bg-white/10">
        <div className="h-px bg-white/70" style={{ width: `${(state.left / 30) * 100}%` }} />
      </div>
      <p className="mt-3 text-xs text-white/50">Demo code. Refreshes in {state.left}s</p>
    </div>
  );
}

export default function Home() {
  const router = useRouter();
  const [active, setActive] = useState(0);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    if (localStorage.getItem("cipher_session")) router.push("/auth/mfa");
  }, [router]);

  const current = useRef(0);
  const show = (i) => {
    if (i < 0 || i >= SECTIONS.length || i === current.current) return false;
    const panel = document.getElementById(SECTIONS[i].id);
    panel.scrollTop = i > current.current ? 0 : panel.scrollHeight;
    current.current = i;
    setActive(i);
    setMenu(false);
    window.dispatchEvent(new CustomEvent("cipherlock:page", { detail: i }));
    return true;
  };
  const go = (id) => show(SECTIONS.findIndex((s) => s.id === id));

  // one gesture moves one screen; tall screens scroll inside first
  useEffect(() => {
    const root = document.documentElement;
    const before = [root.style.overflow, root.style.overscrollBehavior];
    root.style.overflow = "hidden";
    root.style.overscrollBehavior = "none";

    let lastWheel = 0, lastSize = 0, lockedUntil = 0, start = null;
    const canScroll = (dir) => {
      const el = document.getElementById(SECTIONS[current.current].id);
      return dir > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 2 : el.scrollTop > 2;
    };
    const step = (dir) => {
      if (Date.now() < lockedUntil) return;
      if (show(current.current + dir)) lockedUntil = Date.now() + 1100;
    };
    const wheel = (e) => {
      if (e.ctrlKey) return;
      const delta = e.deltaY * (e.deltaMode === 1 ? 32 : 1);
      const size = Math.abs(delta);
      if (size < 4) return;
      e.preventDefault();
      const now = Date.now();
      const fresh = now - lastWheel > 200;
      // trackpad momentum fades out; a mouse wheel or a new push does not
      const pushing = size >= 50 && size >= lastSize;
      lastWheel = now;
      lastSize = size;
      if (now < lockedUntil) return;
      const dir = Math.sign(delta);
      if (canScroll(dir)) {
        // scroll the screen ourselves, so it works with the pointer anywhere
        document.getElementById(SECTIONS[current.current].id).scrollTop += delta;
      } else if (fresh || pushing) {
        step(dir);
      }
    };
    const touchStart = (e) => {
      start = null;
      if (e.touches.length > 1 || e.target.closest("[data-magnetic]")) return;
      const t = e.touches[0];
      start = { x: t.clientX, y: t.clientY, down: canScroll(1), up: canScroll(-1) };
    };
    const touchEnd = (e) => {
      if (!start) return;
      const dx = start.x - e.changedTouches[0].clientX;
      const dy = start.y - e.changedTouches[0].clientY;
      if (Math.abs(dy) < 50 || Math.abs(dy) < Math.abs(dx)) return;
      if (!(dy > 0 ? start.down : start.up)) step(Math.sign(dy));
    };
    const key = (e) => {
      if (e.key === " " && e.target.closest("a,button")) return;
      const dir = { ArrowDown: 1, PageDown: 1, " ": 1, ArrowUp: -1, PageUp: -1 }[e.key];
      if (dir && !canScroll(dir)) {
        e.preventDefault();
        step(dir);
      }
    };

    window.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("touchstart", touchStart, { passive: true });
    window.addEventListener("touchend", touchEnd);
    window.addEventListener("keydown", key);
    return () => {
      [root.style.overflow, root.style.overscrollBehavior] = before;
      window.removeEventListener("wheel", wheel);
      window.removeEventListener("touchstart", touchStart);
      window.removeEventListener("touchend", touchEnd);
      window.removeEventListener("keydown", key);
    };
  }, []);

  const last = active === SECTIONS.length - 1;
  const next = SECTIONS[last ? 0 : active + 1];
  const panel = (i) =>
    `absolute inset-0 overflow-x-hidden overflow-y-auto overscroll-contain transition-all ease-out motion-reduce:transition-none ${
      active === i
        ? "visible translate-y-0 opacity-100 duration-300"
        : `invisible opacity-0 duration-300 ${i < active ? "-translate-y-6" : "translate-y-6"}`
    }`;
  const section = "relative flex min-h-full items-center justify-center px-5 py-24 sm:px-10 lg:px-16";

  return (
    <div className="relative z-0 h-svh overflow-hidden bg-[#080808] font-sans text-white">
      <div className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_60%_65%_at_50%_45%,rgba(255,255,255,0.09),transparent_70%)]" />
      <CipherLock />

      <header className="fixed inset-x-0 top-0 z-40 px-4 py-4 md:px-10">
        <nav className={`mx-auto hidden w-fit grid-cols-[auto_auto_auto] items-center gap-3 rounded-full px-3 py-1.5 lg:grid ${GLASS.elevated}`}>
          <div className="hidden gap-1 lg:flex">
            {SECTIONS.slice(1).map((s, i) => (
              <button
                key={s.id}
                onClick={() => go(s.id)}
                aria-current={active === i + 1 ? "true" : undefined}
                className={`${PILL} px-4 ${active === i + 1 ? "bg-white/10 text-white" : "text-white/55 hover:text-white"}`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <button onClick={() => go("top")} className={`${PILL} justify-self-start px-2 font-bitcount !text-xl sm:!text-2xl lg:justify-self-center`}>
            CipherGate
          </button>
          <div className="flex justify-end gap-1 sm:gap-2">
            <Link href="/documentation" className={`${PILL} px-3 text-white/55 hover:text-white`}>
              <span className="sm:hidden">Docs</span>
              <span className="hidden sm:inline">Documentation</span>
            </Link>
            <Link href="/auth/login" className={`${PRIMARY} hidden px-5 sm:inline-flex`}>
              Log in
            </Link>
          </div>
        </nav>
        <div className="flex items-start justify-between lg:hidden">
          <LiquidPill className="rounded-full">
            <button onClick={() => go("top")} className={`${PILL} h-12 px-5 font-bitcount !text-xl`}>
              CipherGate
            </button>
          </LiquidPill>
          <LiquidPill className="rounded-full">
            <button
              onClick={() => setMenu(!menu)}
              aria-expanded={menu}
              aria-label={menu ? "Close menu" : "Open menu"}
              className={`${PILL} h-12 w-12`}
            >
              {menu ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </LiquidPill>
        </div>
        <div
          className={`absolute right-4 top-20 w-60 origin-top-right transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none lg:hidden ${
            menu ? "visible scale-100 opacity-100" : "invisible scale-50 opacity-0"
          }`}
        >
          <LiquidPill pull={0.1} className="rounded-[28px] !bg-neutral-900/80">
            <div className="flex flex-col gap-1 p-2">
              {SECTIONS.map((s, i) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setMenu(false);
                    go(s.id);
                  }}
                  className={`${PILL} hover:bg-white/10 ${active === i ? "bg-white/10" : ""}`}
                >
                  {s.label}
                </button>
              ))}
              <Link href="/documentation" className={`${PILL} hover:bg-white/10`}>
                Documentation
              </Link>
              <Link href="/auth/login" className={PRIMARY}>
                Log in
              </Link>
            </div>
          </LiquidPill>
        </div>
      </header>

      <main className="fixed inset-0">
        <section id="top" className={panel(0)}>
        <div className="relative h-full min-h-[22rem] touch-pan-y">
          {/* large rings cropped by the edges, echoing the shackle */}
          <div aria-hidden="true" className="pointer-events-none absolute -left-40 top-1/3 hidden h-80 w-80 rounded-full border-[44px] border-white/[0.05] lg:landscape:block" />
          <div aria-hidden="true" className="pointer-events-none absolute -right-36 top-24 hidden h-72 w-72 rounded-full border-[40px] border-white/[0.05] lg:landscape:block" />

          <p className="absolute right-6 top-24 max-w-[14rem] text-right text-lg leading-snug text-white/70 [@media(max-height:640px)]:hidden md:right-16 md:top-32 md:max-w-xs md:text-3xl">
            Your personal security workspace
          </p>

          

          <div aria-hidden="true" className="absolute left-1/2 top-[calc(50%+24vmin)] h-6 w-[34vmin] -translate-x-1/2 rounded-[50%] bg-white/15 blur-2xl" />

          <h1
            aria-label="Cipher Gate"
            className="absolute inset-0 grid grid-rows-[1fr_52vmin_1fr] justify-items-center font-bitcount text-[22vmin] leading-none landscape:grid-cols-[1fr_44vmin_1fr] landscape:grid-rows-1 landscape:items-center landscape:text-[min(10vw,22vmin)]"
          >
            <span className="self-end landscape:self-center landscape:justify-self-end">
              <EncryptedText text="Cipher" revealDelayMs={90} encryptedClassName="text-white/20" revealedClassName="text-white" />
            </span>
            <span />
            <span className="self-start landscape:self-center landscape:justify-self-start">
              <EncryptedText text="Gate" revealDelayMs={90} encryptedClassName="text-white/20" revealedClassName="text-white" />
            </span>
          </h1>

          <div className="absolute inset-x-0 bottom-24 flex flex-col items-center gap-3 md:bottom-8 [@media(max-height:500px)]:bottom-4">
            <p className="text-sm text-white/55 [@media(max-height:500px)]:hidden">Encryption stays local.</p>
            <Link href="/auth/login" className={`${PRIMARY} h-14 px-10 text-base`}>
              Log in to your vault
            </Link>
          </div>
        </div>
        </section>

        <section id="inside" className={panel(1)}>
        <div className={`${section} lg:landscape:justify-start`}>
          <div className="w-full max-w-xl lg:landscape:w-[46%]">
            <h2 className="text-4xl font-medium tracking-tight md:text-6xl">What’s inside</h2>
            <ul className="mt-8 grid gap-x-6 sm:grid-cols-2">
              {INSIDE.map(([label, desc]) => (
                <li key={label} className="border-t border-white/10 py-3">
                  <h3 className="text-lg">{label}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-white/55">{desc}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
        </section>

        <section id="clock" className={panel(2)}>
        <div className={`${section} lg:landscape:justify-end`}>
          <div className="w-full max-w-xl lg:landscape:w-[42%]">
            <h2 className="text-4xl font-medium tracking-tight md:text-6xl">The thirty-second clock</h2>
            <p className="mt-4 text-white/55">
              Codes regenerate every thirty seconds, the same rhythm your authenticator runs on.
            </p>
            <DemoCode />
          </div>
        </div>
        </section>

        <section id="team" className={panel(3)}>
        <div className={`${section} lg:landscape:justify-start`}>
          <div className="w-full max-w-xl lg:landscape:w-[46%]">
            <h2 className="text-4xl font-medium tracking-tight md:text-6xl">Built by</h2>
            <ul className="mt-8 space-y-3">
              {BUILT_BY.map((p) => (
                <li key={p.initials} className={`flex items-center gap-4 rounded-full p-3 pr-6 ${GLASS.standard}`}>
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/10 text-sm">{p.initials}</span>
                  <span>
                    <span className="block">{p.name}</span>
                    <span className="block text-xs text-white/50">{p.role}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        </section>
      </main>

      <button onClick={() => go(next.id)} aria-label={`Go to ${next.label}`} className={`group fixed bottom-6 left-4 z-30 flex cursor-pointer items-center gap-3 md:left-10 ${active ? "max-lg:hidden" : ""}`}>
        <span className={`${PILL} h-14 w-14 ${GLASS.elevated} group-hover:border-white/40`}>
          <ArrowDown className={`h-5 w-5 transition-transform duration-200 ${last ? "rotate-180" : ""}`} />
        </span>
        <span className="hidden text-sm lg:landscape:block">{next.label}</span>
      </button>
      <button
        onClick={() => window.dispatchEvent(new Event("cipherlock:turn"))}
        aria-label="Turn the lock"
        className={`${SECONDARY} group fixed bottom-6 right-4 z-30 h-14 min-w-14 px-4 md:right-10 ${active ? "max-lg:!hidden" : ""}`}
      >
        <RotateCw className="h-5 w-5 transition-transform duration-500 group-hover:rotate-180" />
        <span className="hidden md:inline">Turn it yourself</span>
      </button>
    </div>
  );
}