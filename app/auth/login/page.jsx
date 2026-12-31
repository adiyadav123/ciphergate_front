"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, ShieldCheck, AlertCircle } from "lucide-react";
import { API_BASE_URL } from "@/lib/env";
import { EncryptedText } from "@/components/ui/encrypted-text";
import VaultRings from "@/components/ui/vault-rings";

/* same glass and pill system as the landing and documentation pages */
const GLASS = "border border-white/15 bg-white/[0.06] backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]";
const ELEVATED = "border border-white/15 bg-white/[0.08] backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_20px_50px_-16px_rgba(0,0,0,0.7)]";
const PILL = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium transition duration-200 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer disabled:cursor-default disabled:opacity-60";
const FIELD = "h-14 w-full min-w-0 rounded-full border border-white/10 bg-black/30 px-6 text-base text-white placeholder:text-white/30 transition hover:border-white/25 focus:border-white/60 focus:outline-none";
const LABEL = "mb-2 block pl-6 text-sm text-white/60";

export default function LoginPage() {
  const router = useRouter();
  const [isLogin, setIsLogin] = useState(true);
  const [show, setShow] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState(null);
  const [form, setForm] = useState({ email: "", password: "", confirmPassword: "" });
  const [nextPath, setNextPath] = useState("/dashboard");

  useEffect(() => {
    const next = new URLSearchParams(window.location.search).get("next");
    // same-site paths only: "//other.site" also starts with a slash
    if (next && /^\/(?![\/\\])/.test(next)) setNextPath(next);
  }, []);

  const field = (name) => ({
    id: name,
    value: form[name],
    required: true,
    onChange: (e) => {
      setForm({ ...form, [name]: e.target.value });
      setStatus(null);
    },
  });

  const switchMode = (login) => {
    setIsLogin(login);
    setStatus(null);
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    setStatus(null);
    if (!isLogin && form.password !== form.confirmPassword) {
      setStatus({ type: "error", msg: "Passwords don’t match." });
      return;
    }
    setIsLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}${isLogin ? "/auth/login" : "/auth/register"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.email, password: form.password }),
      });
      const data = await response.json();
      if (!response.ok) {
        setStatus({ type: "error", msg: typeof data.detail === "string" ? data.detail : "Access denied." });
      } else if (isLogin) {
        localStorage.setItem(
          "cipher_session",
          JSON.stringify({
            user: { id: data.user_id, email: form.email, masterPass: form.password },
            time: Date.now(),
            mfaVerified: false,
          })
        );
        setStatus({ type: "success", msg: "Unlocked. Redirecting…" });
        setTimeout(() => router.push(`/auth/mfa?next=${encodeURIComponent(nextPath)}`), 1500);
      } else {
        setStatus({ type: "info", msg: "Account created. You can log in now." });
        setIsLogin(true);
      }
    } catch {
      setStatus({ type: "error", msg: "Connection failed. Check your network and try again." });
    } finally {
      setIsLoading(false);
    }
  };

  const unlocked = status?.type === "success";
  const busy = isLoading || unlocked;
  const word = unlocked ? "Open" : isLogin ? "Unlock" : "Join";

  return (
    <div className="relative z-0 flex min-h-svh flex-col overflow-x-hidden bg-[#080808] font-sans text-white">
      <div className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_60%_65%_at_35%_45%,rgba(255,255,255,0.09),transparent_70%)]" />

      <header className="flex shrink-0 justify-center px-3 pt-3">
        <nav className={`flex w-fit items-center gap-1 rounded-full p-1 ${GLASS}`}>
          <Link href="/" className={`${PILL} font-bitcount !text-xl`}>CipherGate</Link>
          <Link href="/" className={`${PILL} text-white/60 hover:bg-white/10 hover:text-white`}>Home</Link>
          <Link href="/documentation" className={`${PILL} text-white/60 hover:bg-white/10 hover:text-white`}>Docs</Link>
        </nav>
      </header>

      <main className="grid flex-1 grid-rows-[minmax(18rem,1fr)_auto] landscape:grid-cols-[1.25fr_1fr] landscape:grid-rows-1">
        {/* stage: the landing page's oversized type and cropped rings, around the vault rings */}
        <div className="relative flex min-w-0 flex-col items-center px-4 pt-6">
          <div aria-hidden="true" className="pointer-events-none absolute -left-40 top-1/3 hidden h-80 w-80 rounded-full border-[44px] border-white/[0.05] lg:block" />

          <h1 aria-label={isLogin ? "Unlock your vault" : "Create your account"} className="font-bitcount text-[clamp(4rem,11vw,10rem)] leading-none">
            <EncryptedText key={word} text={word} revealDelayMs={90} encryptedClassName="text-white/20" revealedClassName="text-white" />
          </h1>
          <p className="mt-2 text-lg text-white/60 md:text-2xl">
            {unlocked ? "Taking you to verification" : isLogin ? "your vault" : "and start your vault"}
          </p>

          <div className="relative min-h-[12rem] w-full max-w-3xl flex-1">
            <div aria-hidden="true" className="absolute bottom-4 left-1/2 h-6 w-1/2 -translate-x-1/2 rounded-[50%] bg-white/15 blur-2xl" />
            <VaultRings length={form.password.length} result={status?.type === "info" ? "idle" : status?.type || "idle"} />
          </div>
        </div>

        <div className="flex min-w-0 items-center justify-center p-3 lg:p-10">
          <section className={`w-full max-w-md rounded-[36px] p-4 sm:p-6 ${ELEVATED}`}>
            <div role="group" aria-label="Log in or create an account" className="grid grid-cols-2 gap-1 rounded-full bg-black/30 p-1">
              {[[true, "Log in"], [false, "Create account"]].map(([login, label]) => (
                <button key={label} type="button" disabled={busy} aria-pressed={isLogin === login} onClick={() => switchMode(login)} className={`${PILL} ${isLogin === login ? "bg-white text-neutral-900" : "text-white/60 hover:bg-white/10"}`}>
                  {label}
                </button>
              ))}
            </div>

            <form onSubmit={handleAuth} className="mt-6 flex flex-col gap-4">
              <div>
                <label htmlFor="email" className={LABEL}>Email</label>
                <input {...field("email")} type="email" autoComplete="email" placeholder="you@example.com" className={FIELD} />
              </div>

              <div>
                <label htmlFor="password" className={LABEL}>Password</label>
                <div className="relative">
                  <input {...field("password")} type={show ? "text" : "password"} autoComplete={isLogin ? "current-password" : "new-password"} className={`${FIELD} pr-14`} />
                  <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-1.5 top-1.5 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-white/50 hover:bg-white/10 hover:text-white">
                    {show ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {!isLogin && (
                <div>
                  <label htmlFor="confirmPassword" className={LABEL}>Repeat password</label>
                  <input {...field("confirmPassword")} type={show ? "text" : "password"} autoComplete="new-password" className={FIELD} />
                </div>
              )}

              <button type="submit" disabled={busy} className={`${PILL} mt-2 h-14 bg-white !text-base text-neutral-900 hover:bg-white/85`}>
                {isLoading ? "Checking…" : isLogin ? "Unlock vault" : "Create account"}
              </button>
            </form>

            <p role="status" className="mt-3 flex min-h-6 items-center justify-center gap-2 text-center text-sm text-white/75">
              {status && (status.type === "error" ? <AlertCircle size={16} className="shrink-0" /> : <ShieldCheck size={16} className="shrink-0" />)}
              {status?.msg}
            </p>

            {isLogin && (
              <Link href="/auth/recover" className="mx-auto block w-fit py-2 text-sm text-white/50 hover:text-white">
                Forgot password?
              </Link>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}