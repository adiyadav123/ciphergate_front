"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  Clock3,
  Copy,
  KeyRound,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { API_BASE_URL } from "@/lib/env";
import { verifySessionWithMfa } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GLASS, PILL } from "@/lib/glass";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function OneTimeSecretsPage() {
  const router = useRouter();
  const [session, setSession] = useState(null);
  const [readerToken, setReaderToken] = useState("");
  const [secretContent, setSecretContent] = useState("");
  const [expiryPreset, setExpiryPreset] = useState("30");
  const [customExpiryMinutes, setCustomExpiryMinutes] = useState("30");
  const [creatingSecret, setCreatingSecret] = useState(false);
  const [secretLink, setSecretLink] = useState("");
  const [secretExpiresAt, setSecretExpiresAt] = useState("");
  const [copiedSecretLink, setCopiedSecretLink] = useState(false);
  const [revealedSecret, setRevealedSecret] = useState("");
  const [revealedExpiresAt, setRevealedExpiresAt] = useState("");
  const [secretStatus, setSecretStatus] = useState("");
  const [readingSecret, setReadingSecret] = useState(false);
  const [authResolved, setAuthResolved] = useState(false);

  const consumeSecretFromToken = useCallback(async (token) => {
    if (!token) return;
    setReadingSecret(true);
    setSecretStatus("");
    setRevealedSecret("");
    setRevealedExpiresAt("");
    try {
      const res = await fetch(`${API_BASE_URL}/secrets/one-time/${token}`, {
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setRevealedSecret(String(data?.content || ""));
        setRevealedExpiresAt(String(data?.expires_at || ""));
        setSecretStatus("");
      } else {
        const detail = String(data?.detail || "").toLowerCase();
        if (detail.includes("expired")) {
          setSecretStatus("Note expired.");
        } else if (detail.includes("opened")) {
          setSecretStatus("Note already opened.");
        } else {
          setSecretStatus("Note unavailable.");
        }
      }
    } catch {
      setSecretStatus("Note unavailable.");
    } finally {
      setReadingSecret(false);
    }
  }, []);

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("secret") || "";
    if (token) {
      setReaderToken(token);
      void consumeSecretFromToken(token);
      setAuthResolved(true);
      return;
    }

    const parsed = verifySessionWithMfa();
    if (parsed?.user?.id) setSession(parsed);
    setAuthResolved(true);
  }, [consumeSecretFromToken]);

  const createOneTimeSecret = async () => {
    if (!session?.user?.id) {
      setSecretStatus("Sign in and complete MFA to create one-time notes.");
      return;
    }
    const content = (secretContent || "").trim();
    const rawMinutes = expiryPreset === "custom" ? Number(customExpiryMinutes) : Number(expiryPreset);
    const expiresInMinutes = Number.isFinite(rawMinutes) && rawMinutes > 0 ? Math.floor(rawMinutes) : 30;
    if (!content) {
      setSecretStatus("Enter a secret note first.");
      return;
    }
    setCreatingSecret(true);
    setSecretStatus("");
    try {
      const res = await fetch(`${API_BASE_URL}/secrets/one-time`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: session.user.id,
          content,
          expires_in_minutes: expiresInMinutes,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSecretStatus(data?.detail || "Could not create one-time note.");
        return;
      }
      const link = `${window.location.origin}${data?.link_path || ""}`;
      setSecretLink(link);
      setSecretExpiresAt(String(data?.expires_at || ""));
      setSecretContent("");
      setSecretStatus("One-time note created. Share the link only with the intended recipient.");
    } catch {
      setSecretStatus("Could not create one-time note.");
    } finally {
      setCreatingSecret(false);
    }
  };

  const copyOneTimeSecretLink = async () => {
    if (!secretLink) return;
    await navigator.clipboard.writeText(secretLink);
    setCopiedSecretLink(true);
    window.setTimeout(() => setCopiedSecretLink(false), 1500);
  };

  if (!authResolved) {
    return (
      <div className="mx-auto flex min-h-[50svh] w-full max-w-3xl items-center justify-center px-4">
        <div className={`flex w-full items-center gap-3 rounded-[24px] p-5 text-sm text-white/55 ${GLASS.subtle}`}>
          <Clock3 aria-hidden="true" className="size-4 shrink-0" />
          <p>Opening secure link...</p>
        </div>
      </div>
    );
  }

  if (readerToken) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col justify-center gap-6 py-8 sm:py-12">
        <header className="text-center">
          <div className={`mx-auto mb-5 flex size-14 items-center justify-center rounded-full ${GLASS.standard}`}>
            <KeyRound aria-hidden="true" className="size-5 text-white/75" />
          </div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
            Public link / single use
          </p>
          <h1 className="mt-3 font-bitcount text-2xl uppercase tracking-tight text-white sm:text-3xl">
            One-Time Secret
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-white/50">
            This note is available once and will be removed after it is opened or expires.
          </p>
        </header>

        <section className={`space-y-5 rounded-[28px] p-5 sm:p-7 ${GLASS.elevated}`}>
          {readingSecret && (
            <div role="status" className="flex items-center gap-3 text-sm text-white/55">
              <Clock3 aria-hidden="true" className="size-4" />
              Opening note...
            </div>
          )}

          {!readingSecret && revealedSecret && (
            <>
              <div className={`rounded-2xl p-4 sm:p-5 ${GLASS.subtle}`}>
                <pre className="max-h-[60svh] overflow-auto whitespace-pre-wrap break-words font-mono text-sm leading-relaxed text-white">
                  {revealedSecret}
                </pre>
              </div>
              {revealedExpiresAt && (
                <p className="flex items-center gap-2 font-mono text-[11px] text-white/45">
                  <Clock3 aria-hidden="true" className="size-3.5" />
                  Expires {new Date(revealedExpiresAt).toLocaleString()}
                </p>
              )}
            </>
          )}

          {!readingSecret && !revealedSecret && (
            <div
              role="status"
              className="flex items-start gap-3 rounded-2xl border border-red-300/15 bg-red-300/[0.04] px-4 py-3 text-sm text-red-100/80"
            >
              <ShieldAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <p>{secretStatus || "Note unavailable."}</p>
            </div>
          )}
        </section>
      </div>
    );
  }

  if (!session?.user?.id) {
    return (
      <div className="mx-auto flex min-h-[50svh] w-full max-w-3xl items-center justify-center px-4">
        <div className={`rounded-[24px] p-5 text-sm text-white/55 ${GLASS.subtle}`}>
          Returning to sign in...
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 pb-8">
      <header className="flex flex-col gap-6 border-b border-white/10 pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-white/40">
            Utilities / secure sharing
          </p>
          <h1 className="mt-4 font-bitcount text-[clamp(2.25rem,5vw,3.75rem)] uppercase leading-[0.95] tracking-tight text-white">
            One-Time Secrets
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/55">
            Create a private note link that can be opened only once. After the first read or expiry, the note is permanently destroyed.
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          className={`${PILL.ghost} h-11 shrink-0 px-4`}
          onClick={() => router.push("/dashboard")}
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Overview
        </Button>
      </header>

      <section className={`rounded-[28px] p-5 sm:p-7 ${GLASS.elevated}`}>
        <div className="mb-6">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
            Compose
          </p>
          <h2 className="mt-2 flex items-center gap-2 font-bitcount text-xl uppercase text-white sm:text-2xl">
            <Sparkles aria-hidden="true" className="size-4 text-white/60" />
            Create a secure note
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-white/50">
            The recipient can open the note once without signing in. Your account is still required to create it.
          </p>
        </div>

        <div className="space-y-2">
          <Label
            htmlFor="one-time-secret-content"
            className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/55"
          >
            Secret note
          </Label>
          <textarea
            id="one-time-secret-content"
            value={secretContent}
            onChange={(e) => setSecretContent(e.target.value)}
            className="min-h-40 w-full resize-y rounded-2xl border border-white/10 bg-black/30 px-5 py-4 text-sm leading-relaxed text-white outline-none transition-[border-color,box-shadow] placeholder:text-white/30 focus:border-white/35 focus:ring-2 focus:ring-white/15"
            placeholder="Write the note you want to share..."
          />
        </div>

        <div className={`mt-5 grid gap-4 rounded-[24px] p-4 sm:p-5 md:grid-cols-[1fr_auto] md:items-end ${GLASS.subtle}`}>
          <div className="space-y-3">
            <Label
              htmlFor="one-time-secret-expiry"
              className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/55"
            >
              Expiry
            </Label>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Select value={expiryPreset} onValueChange={setExpiryPreset}>
                <SelectTrigger
                  id="one-time-secret-expiry"
                  className="h-11 w-full rounded-full border-white/10 bg-black/30 px-4 text-sm text-white/90 hover:bg-white/[0.05] focus-visible:border-white/35 focus-visible:ring-white/20 sm:w-52"
                >
                  <SelectValue placeholder="Select expiry" />
                </SelectTrigger>
                <SelectContent className={`rounded-2xl p-1.5 text-white ${GLASS.overlay}`}>
                  <SelectGroup className="p-0.5">
                    <SelectLabel className="px-2 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-white/45">
                      Quick expiry
                    </SelectLabel>
                    <SelectItem value="5" className="rounded-xl px-2.5 py-2 text-sm text-white/90">5 min</SelectItem>
                    <SelectItem value="15" className="rounded-xl px-2.5 py-2 text-sm text-white/90">15 min</SelectItem>
                    <SelectItem value="30" className="rounded-xl px-2.5 py-2 text-sm text-white/90">30 min</SelectItem>
                    <SelectItem value="60" className="rounded-xl px-2.5 py-2 text-sm text-white/90">1 hour</SelectItem>
                    <SelectItem value="360" className="rounded-xl px-2.5 py-2 text-sm text-white/90">6 hours</SelectItem>
                    <SelectItem value="1440" className="rounded-xl px-2.5 py-2 text-sm text-white/90">24 hours</SelectItem>
                    <SelectItem value="custom" className="rounded-xl px-2.5 py-2 text-sm text-white">Custom</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>

              {expiryPreset === "custom" && (
                <div className="flex min-w-0 items-center gap-2">
                  <Input
                    id="one-time-secret-custom-expiry"
                    type="number"
                    min="1"
                    value={customExpiryMinutes}
                    onChange={(e) => setCustomExpiryMinutes(e.target.value)}
                    className="h-11 w-28 rounded-full border-white/10 bg-black/30 px-4 text-sm focus-visible:border-white/35 focus-visible:ring-white/20"
                    placeholder="Minutes"
                    aria-label="Custom expiry in minutes"
                  />
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/45">
                    minutes
                  </span>
                </div>
              )}
            </div>
          </div>

          <Button
            type="button"
            onClick={createOneTimeSecret}
            disabled={creatingSecret}
            className={`${PILL.primary} h-11 w-full px-5 md:w-auto`}
          >
            <KeyRound aria-hidden="true" className="size-4" />
            {creatingSecret ? "Creating..." : "Create secret link"}
          </Button>
        </div>

        {secretStatus && (
          <div
            role="status"
            className="mt-4 rounded-2xl border border-white/10 bg-white/[0.035] px-4 py-3 text-sm text-white/70"
          >
            {secretStatus}
          </div>
        )}

        {secretLink && (
          <div className={`mt-5 space-y-3 rounded-[24px] p-4 sm:p-5 ${GLASS.standard}`}>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/45">
                Share once
              </p>
              <h3 className="mt-1 font-bitcount text-base uppercase text-white">
                Link ready
              </h3>
            </div>
            <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
              <Input
                value={secretLink}
                readOnly
                aria-label="One-time secret link"
                className="h-11 min-w-0 rounded-full border-white/10 bg-black/30 px-4 font-mono text-xs text-white/75"
              />
              <Button
                type="button"
                variant="ghost"
                onClick={copyOneTimeSecretLink}
                className={`${PILL.subtle} h-11 shrink-0 px-4`}
                aria-label={copiedSecretLink ? "Link copied" : "Copy one-time secret link"}
              >
                {copiedSecretLink ? (
                  <Check aria-hidden="true" className="size-4" />
                ) : (
                  <Copy aria-hidden="true" className="size-4" />
                )}
                {copiedSecretLink ? "Copied" : "Copy link"}
              </Button>
            </div>
            {secretExpiresAt && (
              <p className="flex items-center gap-2 font-mono text-[11px] text-white/45">
                <Clock3 aria-hidden="true" className="size-3.5" />
                Expires {new Date(secretExpiresAt).toLocaleString()}
              </p>
            )}
          </div>
        )}

        <p className="mt-5 flex items-start gap-2 font-mono text-[10px] leading-relaxed text-white/40">
          <ShieldAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          Screenshot and key-blocking in browser is best-effort only and cannot stop OS-level capture tools.
        </p>
      </section>
    </div>
  );
}
