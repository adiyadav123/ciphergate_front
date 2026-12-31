"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, ShieldCheck, AlertCircle, ArrowLeft } from "lucide-react";
import { API_BASE_URL } from "@/lib/env";
import { EncryptedText } from "@/components/ui/encrypted-text";
import VaultRings from "@/components/ui/vault-rings";

/* same glass and pill system as the landing, documentation and login pages */
const GLASS = "border border-white/15 bg-white/[0.06] backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]";
const ELEVATED = "border border-white/15 bg-white/[0.08] backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_20px_50px_-16px_rgba(0,0,0,0.7)]";
const PILL = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium transition duration-200 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer disabled:cursor-default disabled:opacity-60";
const FIELD = "h-14 w-full min-w-0 rounded-full border border-white/10 bg-black/30 px-6 text-base text-white placeholder:text-white/30 transition hover:border-white/25 focus:border-white/60 focus:outline-none";
const LABEL = "mb-2 block pl-6 text-sm text-white/60";

export default function RecoverPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState(null);
  const [show, setShow] = useState(false);
  const [formData, setFormData] = useState({
    email: "",
    recoveryKey: "",
    newPassword: "",
    confirmPassword: "",
  });

  const field = (id, name, format = (v) => v) => ({
    id,
    value: formData[name],
    required: true,
    onChange: (e) => {
      setFormData({ ...formData, [name]: format(e.target.value) });
      setStatus(null);
    },
  });

  const handleRecover = async (e) => {
    e.preventDefault();
    setStatus(null);

    if (formData.newPassword !== formData.confirmPassword) {
      setStatus({ type: "error", msg: "Passwords don’t match." });
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/auth/recovery/reset`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: formData.email,
          recovery_key: formData.recoveryKey,
          new_password: formData.newPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(typeof data.detail === "string" ? data.detail : "Recovery failed.");
      }

      setStatus({ type: "success", msg: "Password reset. Taking you to login…" });
      setTimeout(() => router.push("/auth/login"), 3000);
    } catch (err) {
      setStatus({ type: "error", msg: err.message || "Recovery failed." });
    } finally {
      setIsLoading(false);
    }
  };

  const done = status?.type === "success";
  const word = done ? "Open" : "Recover";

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
        <div className="relative flex min-w-0 flex-col items-center px-4 pt-6">
          <div aria-hidden="true" className="pointer-events-none absolute -left-40 top-1/3 hidden h-80 w-80 rounded-full border-[44px] border-white/[0.05] lg:block" />

          <h1 aria-label="Recover your account" className="font-bitcount text-[clamp(3.5rem,10vw,9rem)] leading-none">
            <EncryptedText key={word} text={word} revealDelayMs={90} encryptedClassName="text-white/20" revealedClassName="text-white" />
          </h1>
          <p className="mt-2 text-lg text-white/60 md:text-2xl">your account</p>

          <div className="relative min-h-[12rem] w-full max-w-3xl flex-1">
            <div aria-hidden="true" className="absolute bottom-4 left-1/2 h-6 w-1/2 -translate-x-1/2 rounded-[50%] bg-white/15 blur-2xl" />
            <VaultRings length={formData.recoveryKey.length + formData.newPassword.length} result={status?.type || "idle"} />
          </div>
        </div>

        <div className="flex min-w-0 items-center justify-center p-3 lg:p-10">
          <section className={`w-full max-w-md rounded-[36px] p-4 sm:p-6 ${ELEVATED}`}>
            <p className="px-2 text-sm leading-relaxed text-white/60">
              Enter your account email, your recovery key and a new password.
            </p>

            <form onSubmit={handleRecover} className="mt-5 flex flex-col gap-4">
              <div>
                <label htmlFor="email" className={LABEL}>Email</label>
                <input {...field("email", "email")} type="email" autoComplete="email" placeholder="you@example.com" className={FIELD} />
              </div>

              <div>
                <label htmlFor="recovery-key" className={LABEL}>Recovery key</label>
                <input {...field("recovery-key", "recoveryKey", (v) => v.toUpperCase())} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="ABCD-EFGH-IJKL-MNOP-QRST-UVWX" className={`${FIELD} font-mono !text-sm`} />
              </div>

              <div>
                <label htmlFor="new-password" className={LABEL}>New password</label>
                <div className="relative">
                  <input {...field("new-password", "newPassword")} type={show ? "text" : "password"} autoComplete="new-password" className={`${FIELD} pr-14`} />
                  <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-1.5 top-1.5 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-white/50 hover:bg-white/10 hover:text-white">
                    {show ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="confirm-password" className={LABEL}>Repeat new password</label>
                <input {...field("confirm-password", "confirmPassword")} type={show ? "text" : "password"} autoComplete="new-password" className={FIELD} />
              </div>

              <button type="submit" disabled={isLoading || done} className={`${PILL} mt-2 h-14 bg-white !text-base text-neutral-900 hover:bg-white/85`}>
                {isLoading ? "Resetting…" : "Reset password"}
              </button>
            </form>

            <p role="status" className="mt-3 flex min-h-6 items-center justify-center gap-2 text-center text-sm text-white/75">
              {status && (done ? <ShieldCheck size={16} className="shrink-0" /> : <AlertCircle size={16} className="shrink-0" />)}
              {status?.msg}
            </p>

            <Link href="/auth/login" className="mx-auto flex w-fit items-center gap-2 py-2 text-sm text-white/50 hover:text-white">
              <ArrowLeft size={14} /> Back to login
            </Link>
          </section>
        </div>
      </main>
    </div>
  );
}