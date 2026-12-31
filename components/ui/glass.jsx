// components/ui/glass.js: shared surfaces, pills and motion for CipherGate

export const motion =
  "transition duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none";

export const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

// solid fallback for people who turn transparency down
const solid =
  "[@media(prefers-reduced-transparency:reduce)]:bg-[#161616] [@media(prefers-reduced-transparency:reduce)]:backdrop-blur-none";

export const glass = {
  subtle: `border border-white/[0.08] bg-white/[0.025] backdrop-blur-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] ${solid}`,
  standard: `border border-white/[0.12] bg-white/[0.05] backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_24px_60px_-28px_rgba(0,0,0,0.8)] ${solid}`,
  elevated: `border border-white/[0.16] bg-[#141414]/60 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_16px_40px_-12px_rgba(0,0,0,0.75)] ${solid}`,
  overlay: `border border-white/[0.18] bg-[#121212]/85 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_40px_90px_-24px_rgba(0,0,0,0.9)] ${solid}`,
};

const base = `group inline-flex h-11 cursor-pointer select-none items-center justify-center gap-2 rounded-full border px-5 text-[15px] font-medium active:scale-[0.97] ${motion} ${focusRing}`;

export const pill = {
  primary: `${base} border-transparent bg-white text-neutral-950 shadow-[inset_0_-2px_0_rgba(0,0,0,0.12),0_10px_30px_-10px_rgba(255,255,255,0.35)] hover:bg-neutral-200 active:bg-neutral-300`,
  secondary: `${base} ${glass.standard} text-white hover:border-white/30 hover:bg-white/10 active:bg-white/[0.14]`,
  ghost: `${base} border-transparent text-white/65 hover:border-white/10 hover:bg-white/[0.07] hover:text-white active:bg-white/10`,
};