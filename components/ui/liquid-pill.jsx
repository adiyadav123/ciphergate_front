"use client";

import { useEffect, useRef } from "react";

/* A glass surface that is pulled toward the cursor or finger, stretches like liquid and springs back. */
export default function LiquidPill({ children, className = "", wrapperClassName = "", pull = 0.3 }) {
  const anchor = useRef(null);
  const body = useRef(null);

  useEffect(() => {
    const el = body.current;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, x = 0, y = 0, vx = 0, vy = 0, tx = 0, ty = 0;

    const tick = () => {
      vx = (vx + (tx - x) * 0.14) * 0.78;
      vy = (vy + (ty - y) * 0.14) * 0.78;
      x += vx;
      y += vy;
      const angle = Math.atan2(y, x);
      const k = Math.min(0.12, Math.hypot(x, y) / 160 + Math.hypot(vx, vy) / 60);
      el.style.transform = `translate(${x}px,${y}px) rotate(${angle}rad) scale(${1 + k},${1 - k * 0.6}) rotate(${-angle}rad)`;
      const moving = Math.abs(tx - x) + Math.abs(ty - y) + Math.abs(vx) + Math.abs(vy) > 0.1;
      raf = moving ? requestAnimationFrame(tick) : 0;
    };
    const kick = () => {
      if (!raf && !calm) raf = requestAnimationFrame(tick);
    };
    const follow = (e) => {
      const r = anchor.current.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      const near = Math.abs(dx) < r.width / 2 + 60 && Math.abs(dy) < r.height / 2 + 60;
      const limit = (v) => Math.max(-14, Math.min(14, v * pull));
      tx = near ? limit(dx) : 0;
      ty = near ? limit(dy) : 0;
      el.style.setProperty("--x", `${e.clientX - r.left}px`);
      el.style.setProperty("--y", `${e.clientY - r.top}px`);
      el.style.setProperty("--glow", near ? "1" : "0");
      kick();
    };
    const release = (e) => {
      if (e.pointerType === "mouse" && e.type === "pointerup") return;
      tx = ty = 0;
      el.style.setProperty("--glow", "0");
      kick();
    };

    const events = [["pointermove", follow], ["pointerdown", follow], ["pointerup", release], ["pointercancel", release]];
    events.forEach(([n, f]) => window.addEventListener(n, f));
    return () => {
      cancelAnimationFrame(raf);
      events.forEach(([n, f]) => window.removeEventListener(n, f));
    };
  }, [pull]);

  return (
    <div ref={anchor} data-magnetic className={`touch-none ${wrapperClassName}`}>
      <div
        ref={body}
        className={`relative overflow-hidden border border-white/20 bg-white/[0.08] backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.3),inset_0_-10px_20px_-12px_rgba(255,255,255,0.2),0_20px_40px_-16px_rgba(0,0,0,0.8)] ${className}`}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: "var(--glow, 0)",
            background: "radial-gradient(90px circle at var(--x) var(--y), rgba(255,255,255,0.22), transparent 70%)",
          }}
        />
        <div className="relative">{children}</div>
      </div>
    </div>
  );
}