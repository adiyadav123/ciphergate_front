/** Shared interaction timing and easing across CipherGate */
export const MOTION = {
  /** Tactile micro-interactions (hover, border shift, press, icons) */
  control:
    "transition-[background-color,border-color,color,opacity,transform,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none motion-reduce:transform-none",
  /** Sliding nav indicators, panel reveals, popovers */
  surface:
    "transition-[transform,opacity,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none motion-reduce:transform-none",
  /** Focus ring matching the monochromatic theme */
  focus:
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080808]",
};

/**
 * 4-tier monochromatic glass surface system.
 * Apply deliberately to communicate elevation and hierarchy—never stack indiscriminately.
 */
export const GLASS = {
  /** 1. Quiet translucent framing (inline strips, filter rails, icon medallions) */
  subtle:
    "bg-white/[0.025] border border-white/[0.08] backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]",
  /** 2. Noticeable frosted glass (secondary pills, featured panels, grouped controls) */
  standard:
    "bg-white/[0.05] border border-white/[0.12] backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_12px_36px_-18px_rgba(0,0,0,0.7)]",
  /** 3. Elevated dark-tinted frost (floating navigation, sticky contextual docks) */
  elevated:
    "bg-[#0d0d0d]/80 border border-white/[0.16] backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_20px_54px_-18px_rgba(0,0,0,0.85),0_0_0_0.5px_rgba(255,255,255,0.04)]",
  /** 4. Highest separation (dialogs, menus, popovers) */
  overlay:
    "bg-[#101010]/85 border border-white/[0.18] backdrop-blur-3xl shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_32px_90px_-16px_rgba(0,0,0,0.92)]",
};

/**
 * Signature pill button variants.
 * Includes aligned icon spacing, subtle lift/scale hover, border brightening, and tactile press.
 */
const PILL_BASE = `group inline-flex items-center justify-center gap-2 rounded-full whitespace-nowrap font-medium tracking-[-0.01em] select-none cursor-pointer ${MOTION.control} ${MOTION.focus} active:scale-[0.96] disabled:pointer-events-none disabled:opacity-40`;

export const PILL = {
  /** Primary: restrained solid monochrome surface */
  primary: `${PILL_BASE} bg-white text-[#0a0a0a] border border-white/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_10px_28px_-12px_rgba(255,255,255,0.3)] hover:bg-neutral-100 hover:scale-[1.015] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_14px_32px_-12px_rgba(255,255,255,0.38)]`,
  /** Secondary: frosted translucent glass */
  secondary: `${PILL_BASE} ${GLASS.standard} text-white/90 hover:bg-white/[0.1] hover:border-white/[0.28] hover:text-white hover:scale-[1.015]`,
  /** Quiet / filter / inline toolbar control */
  subtle: `${PILL_BASE} ${GLASS.subtle} text-white/60 hover:bg-white/[0.07] hover:border-white/[0.18] hover:text-white`,
  /** Active filter / selected pill inside translucent rails */
  active: `${PILL_BASE} bg-white/[0.14] border border-white/[0.26] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_14px_-6px_rgba(0,0,0,0.6)]`,
  /** Ghost control inside floating glass nav bars */
  ghost: `${PILL_BASE} border border-transparent text-white/55 hover:bg-white/[0.07] hover:border-white/[0.1] hover:text-white`,
  /** Size presets (minimum 40–44px for touch comfort) */
  sm: "h-9 px-3.5 text-[13px]",
  md: "h-10 px-4 text-[13.5px]",
  lg: "h-11 px-6 text-[15px]",
  icon: "h-10 w-10 p-0",
};