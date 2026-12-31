"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, ShieldCheck, AlertCircle } from "lucide-react";
import { API_BASE_PATH } from "@/lib/api-client";
import Tumbler from "@/components/ui/tumbler";

const FIELD = "h-12 w-full min-w-0 rounded-full border border-white/10 bg-white/[0.04] px-5 text-base text-white placeholder:text-white/35 focus:border-white/50 focus:outline-none";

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

  const handleAuth = async (e) => {
    e.preventDefault();
    setStatus(null);
    if (!isLogin && form.password !== form.confirmPassword) {
      setStatus({ type: "error", msg: "Passwords don’t match." });
      return;
    }
    setIsLoading(true);
    try {
      const response = await fetch(`${API_BASE_PATH}${isLogin ? "/auth/login" : "/auth/register"}`, {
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

  return (
    <div className="flex min-h-svh flex-col bg-[#080808] font-sans text-white">
      <header className="flex justify-center px-3 pt-3">
        <nav className="flex w-fit items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] backdrop-blur-xl">
          <Link href="/" className="rounded-full px-4 py-2 font-bitcount text-xl">CipherGate</Link>
          <Link href="/" className="rounded-full px-4 py-2 text-sm text-white/60 hover:bg-white/10 hover:text-white">Back home</Link>
        </nav>
      </header>

      <main className="flex flex-1 flex-col items-center px-4 pb-8">
        <div className="relative min-h-[13rem] w-full max-w-5xl flex-1">
          <Tumbler length={form.password.length} result={status?.type === "info" ? "idle" : status?.type || "idle"} />
        </div>

        <h1 className="mb-5 text-center text-2xl font-medium tracking-tight md:text-3xl">
          {isLogin ? "Unlock your vault" : "Create your account"}
        </h1>

        <form onSubmit={handleAuth} className="flex w-full max-w-sm flex-col gap-3 lg:max-w-4xl lg:flex-row">
          <label htmlFor="email" className="sr-only">Email</label>
          <input {...field("email")} type="email" autoComplete="email" placeholder="Email" className={FIELD} />

          <div className="relative w-full min-w-0">
            <label htmlFor="password" className="sr-only">Password</label>
            <input {...field("password")} type={show ? "text" : "password"} autoComplete={isLogin ? "current-password" : "new-password"} placeholder="Password" className={`${FIELD} pr-12`} />
            <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-1 top-1 flex h-10 w-10 items-center justify-center rounded-full text-white/50 hover:text-white">
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          {!isLogin && (
            <>
              <label htmlFor="confirmPassword" className="sr-only">Repeat password</label>
              <input {...field("confirmPassword")} type={show ? "text" : "password"} autoComplete="new-password" placeholder="Repeat password" className={FIELD} />
            </>
          )}

          <button type="submit" disabled={isLoading || status?.type === "success"} className="h-12 shrink-0 cursor-pointer rounded-full bg-white px-8 text-sm font-medium text-neutral-900 transition hover:bg-white/85 active:scale-[0.97] disabled:opacity-60">
            {isLoading ? "Checking…" : isLogin ? "Unlock" : "Create account"}
          </button>
        </form>

        <p role="status" className="mt-4 flex min-h-6 items-center gap-2 text-sm text-white/75">
          {status && (status.type === "error" ? <AlertCircle size={16} /> : <ShieldCheck size={16} />)}
          {status?.msg}
        </p>

        <div className="mt-2 flex flex-wrap justify-center gap-x-6 text-sm text-white/50">
          {isLogin && (
            <Link href="/auth/recover" className="py-2 hover:text-white">Forgot password?</Link>
          )}
          <button
            type="button"
            onClick={() => {
              setIsLogin(!isLogin);
              setStatus(null);
            }}
            className="cursor-pointer py-2 underline underline-offset-4 hover:text-white"
          >
            {isLogin ? "Create an account" : "I already have an account"}
          </button>
        </div>
      </main>
    </div>
  );
}