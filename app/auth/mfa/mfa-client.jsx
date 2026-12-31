"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ShieldCheck, AlertCircle, Copy, Check } from "lucide-react";
import { API_BASE_URL } from "@/lib/env";

const PILL = "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-sm font-medium transition active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-default disabled:opacity-50";

export default function MfaClient() {
	const [loading, setLoading] = useState(true);
	const [verifying, setVerifying] = useState(false);
	const [code, setCode] = useState("");
	const [session, setSession] = useState(null);
	const [challenge, setChallenge] = useState(null);
	const [status, setStatus] = useState(null);
	const [left, setLeft] = useState(30);
	const [copied, setCopied] = useState(false);
	const slots = useRef(null);
	const searchParams = useSearchParams();
	const isReauth = searchParams.get("reauth") === "1";
	const nextPathRaw = searchParams.get("next") || "/dashboard";
	const nextPath = /^\/(?![\/\\])/.test(nextPathRaw) ? nextPathRaw : "/dashboard";
	const loginUrl = `/auth/login?next=${encodeURIComponent(nextPath)}`;

	useEffect(() => {
		let parsed = null;
		try {
			parsed = JSON.parse(localStorage.getItem("cipher_session"));
		} catch {}

		if (!parsed?.user?.id) {
			localStorage.removeItem("cipher_session");
			window.location.href = loginUrl;
			return;
		}

		setSession(parsed);
		fetchChallenge(parsed.user.id);
	}, [nextPath]);

	// authenticator codes roll over on every 30 second boundary
	useEffect(() => {
		const tick = () => setLeft(30 - (Math.floor(Date.now() / 1000) % 30));
		tick();
		const id = setInterval(tick, 250);
		return () => clearInterval(id);
	}, []);

	const fetchChallenge = async (userId) => {
		setLoading(true);
		setStatus(null);
		try {
			const res = await fetch(`${API_BASE_URL}/auth/mfa/challenge`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ user_id: userId }),
			});
			const data = await res.json();
			if (!res.ok) throw new Error(data.detail || "Unable to initialize MFA challenge");
			setChallenge(data);
		} catch (err) {
			setStatus({ type: "error", msg: err.message || "MFA challenge failed." });
		} finally {
			setLoading(false);
		}
	};

	const verify = async (value) => {
		if (verifying || status?.type === "success") return;
		if (!/^\d{6}$/.test(value)) {
			setStatus({ type: "error", msg: "Enter all 6 digits." });
			return;
		}

		setStatus(null);
		setVerifying(true);
		try {
			const res = await fetch(`${API_BASE_URL}/auth/mfa/verify`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ user_id: session.user.id, code: value, is_reauth: isReauth }),
			});
			const data = await res.json();
			if (!res.ok) throw new Error(data.detail || "Invalid MFA code");

			localStorage.setItem("cipher_session", JSON.stringify({ ...session, mfaVerified: true, mfaVerifiedAt: Date.now() }));
			setStatus({ type: "success", msg: "Verified. Opening your vault…" });
			setTimeout(() => {
				window.location.href = nextPath;
			}, 1000);
		} catch (err) {
			setStatus({ type: "error", msg: err.message || "MFA verification failed." });
			setCode("");
			if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
				slots.current?.animate({ transform: ["translateX(0)", "translateX(-10px)", "translateX(8px)", "translateX(-4px)", "translateX(0)"] }, 350);
			}
		} finally {
			setVerifying(false);
		}
	};

	const onType = (e) => {
		const value = e.target.value.replace(/\D/g, "").slice(0, 6);
		setCode(value);
		setStatus(null);
		if (value.length === 6) verify(value);
	};

	const startOver = () => {
		localStorage.removeItem("cipher_session");
		window.location.href = loginUrl;
	};

	const done = status?.type === "success";
	const setup = challenge?.needs_setup;

	return (
		<div className="flex min-h-svh flex-col items-center bg-[#080808] px-4 py-6 font-sans text-white">
			<p className="font-bitcount text-2xl">CipherGate</p>

			<main className={`flex w-full flex-1 flex-col items-center justify-center gap-10 py-8 ${setup ? "lg:flex-row lg:gap-24" : ""}`}>
				{setup && (
					<section className="flex w-full max-w-xs flex-col items-center text-center">
						<h2 className="text-xl font-medium">First, add CipherGate to your app</h2>
						<p className="mt-2 text-sm text-white/55">Scan this with Google Authenticator or any TOTP app.</p>
						{challenge.qr_code_url && <img src={challenge.qr_code_url} alt="MFA QR code" className="mt-5 h-52 w-52 rounded-3xl bg-white p-3" />}
						<p className="mt-4 break-all font-mono text-sm text-white/70">{challenge.secret_key}</p>
						<button
							type="button"
							onClick={() => navigator.clipboard?.writeText(challenge.secret_key).then(() => setCopied(true)).catch(() => {})}
							className={`${PILL} mt-2 text-white/60 hover:bg-white/10 hover:text-white`}
						>
							{copied ? <Check size={16} /> : <Copy size={16} />}
							{copied ? "Copied" : "Copy setup key"}
						</button>
					</section>
				)}

				<section className="flex w-full max-w-md flex-col items-center text-center">
					<h1 className="text-3xl font-medium tracking-tight md:text-4xl">{setup ? "Then enter the code" : "Enter your code"}</h1>
					<p className="mt-2 text-sm text-white/55">
						{isReauth ? "Your session timed out. Enter a new code to continue." : "Six digits from your authenticator app."}
					</p>

					<form
						onSubmit={(e) => {
							e.preventDefault();
							verify(code);
						}}
						className="mt-6 flex w-full flex-col items-center"
					>
						<div className="relative flex aspect-square w-full max-w-[22rem] items-center justify-center">
							<svg viewBox="0 0 200 200" aria-hidden="true" className="absolute inset-0 h-full w-full">
								{Array.from({ length: 30 }, (_, i) => (
									<line key={i} x1="100" y1="4" x2="100" y2="14" strokeWidth="2.5" strokeLinecap="round" stroke="white" opacity={done || i >= 30 - left ? 0.85 : 0.12} transform={`rotate(${i * 12} 100 100)`} />
								))}
							</svg>

							<div ref={slots} className="relative flex gap-1.5">
								{Array.from({ length: 6 }, (_, i) => (
									<span key={i} className={`flex h-14 w-9 items-center justify-center rounded-full border font-mono text-2xl transition ${i === 3 ? "ml-2" : ""} ${done ? "border-white bg-white text-neutral-900" : i === code.length ? "border-white/70 bg-white/10" : "border-white/15 bg-white/[0.04]"}`}>
										{code[i]}
									</span>
								))}
								<input
									id="mfa-code"
									aria-label="Authenticator code"
									autoFocus
									inputMode="numeric"
									autoComplete="one-time-code"
									value={code}
									onChange={onType}
									disabled={loading || verifying || done || !challenge}
									className="absolute inset-0 h-full w-full cursor-text text-base opacity-0"
								/>
							</div>

							<p className="absolute bottom-[20%] text-xs text-white/45">
								{loading ? "Preparing…" : done ? "Verified" : `New code in ${left}s`}
							</p>
						</div>

						<p role="status" className="mt-4 flex min-h-6 items-center gap-2 text-sm text-white/75">
							{status && (done ? <ShieldCheck size={16} /> : <AlertCircle size={16} />)}
							{status?.msg}
						</p>

						{!loading && !challenge ? (
							<button type="button" onClick={() => fetchChallenge(session.user.id)} className={`${PILL} mt-3 bg-white text-neutral-900`}>
								Try again
							</button>
						) : (
							<button type="submit" disabled={loading || verifying || done || code.length < 6} className={`${PILL} mt-3 h-12 bg-white px-10 text-neutral-900 hover:bg-white/85`}>
								{verifying ? "Verifying…" : "Verify"}
							</button>
						)}
					</form>

					<button type="button" onClick={startOver} className={`${PILL} mt-3 text-white/50 hover:text-white`}>
						Use a different account
					</button>
				</section>
			</main>
		</div>
	);
}