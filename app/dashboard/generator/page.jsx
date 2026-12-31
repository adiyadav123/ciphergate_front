"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Copy,
  RotateCw,
  ArrowLeft,
  Check,
  Sparkles,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { GLASS, PILL } from "@/lib/glass";
import { API_BASE_URL } from "@/lib/env";
import { verifySessionWithMfa } from "@/lib/utils";
import { useRouter } from "next/navigation";

export default function PasswordGeneratorPage() {
  const router = useRouter();
  useEffect(() => {
    verifySessionWithMfa();
  }, []);

  const [baseString, setBaseString] = useState("");
  const [variants, setVariants] = useState([]);
  const [showVariants, setShowVariants] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [shufflingId, setShufflingId] = useState(null);
  const [status, setStatus] = useState(null);

  const [params, setParams] = useState({
    length: 16,
    includeUppercase: true,
    includeNumbers: true,
    includeSpecial: true,
    excludeAmbiguous: true,
  });

  const buildPayload = (count = 5) => ({
    base_string: baseString,
    length: params.length,
    include_uppercase: params.includeUppercase,
    include_numbers: params.includeNumbers,
    include_special: params.includeSpecial,
    exclude_ambiguous: params.excludeAmbiguous,
    count,
  });

  const generateVariants = async () => {
    if (!baseString.trim()) return;
    setIsGenerating(true);
    setStatus(null);
    try {
      const res = await fetch(`${API_BASE_URL}/tools/password/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildPayload(5)),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || "Unable to generate passwords");
      }

      const normalized = (data.variants || []).map((v, idx) => ({
        id: idx,
        password: v.password,
        strength: v.strength,
      }));
      setVariants(normalized);
      setShowVariants(normalized.length > 0);
      setStatus({ type: "success", msg: "Secure variants generated." });
    } catch (err) {
      setStatus({ type: "error", msg: err.message || "Generator service failed." });
    } finally {
      setIsGenerating(false);
    }
  };

  const shuffleVariant = async (id) => {
    if (!baseString.trim()) return;
    setShufflingId(id);
    try {
      const res = await fetch(`${API_BASE_URL}/tools/password/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildPayload(1)),
      });
      const data = await res.json();
      if (!res.ok || !data?.variants?.length) {
        throw new Error(data.detail || "Unable to shuffle password");
      }
      const replacement = data.variants[0];
      setVariants((prev) =>
        prev.map((v) => (v.id === id ? { ...v, password: replacement.password, strength: replacement.strength } : v))
      );
    } catch (err) {
      setStatus({ type: "error", msg: err.message || "Shuffle failed." });
    } finally {
      setShufflingId(null);
    }
  };

  const copyPassword = (pwd) => {
    navigator.clipboard.writeText(pwd);
    setCopiedId(pwd);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 pb-8">
      <header className="flex flex-col gap-6 border-b border-white/10 pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-white/40">
            Utilities / password tools
          </p>
          <h1 className="mt-4 font-bitcount text-[clamp(2.25rem,5vw,3.75rem)] uppercase leading-[0.95] tracking-tight text-white">
            Password Generator
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/55">
            Shape a phrase into secure password variations with controls you choose.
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

      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className={`rounded-[28px] p-5 sm:p-7 ${GLASS.elevated}`}
      >
        <div className="mb-6">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
            Configure
          </p>
          <h2 className="mt-2 flex items-center gap-2 font-bitcount text-xl uppercase text-white sm:text-2xl">
            <Sparkles aria-hidden="true" className="size-4 text-white/60" />
            Build a password
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-white/50">
            Choose a base phrase, length, and character rules before generating.
          </p>
        </div>

        <div className="space-y-2">
          <Label
            htmlFor="password-base-string"
            className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/55"
          >
            Base phrase
          </Label>
          <Input
            id="password-base-string"
            placeholder="e.g., mysecureword"
            value={baseString}
            onChange={(e) => setBaseString(e.target.value)}
            className="h-12 rounded-full border-white/10 bg-black/30 px-5 text-sm placeholder:text-white/30 focus-visible:border-white/35 focus-visible:ring-white/20"
          />
        </div>

        <div className={`mt-5 grid gap-5 rounded-[24px] p-4 sm:p-5 md:grid-cols-[0.8fr_1.2fr] ${GLASS.subtle}`}>
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <Label
                htmlFor="password-length"
                className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/55"
              >
                Password length
              </Label>
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 font-mono text-xs text-white/75">
                {params.length}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono text-[10px] text-white/35">08</span>
              <input
                id="password-length"
                type="range"
                min="8"
                max="32"
                value={params.length}
                onChange={(e) =>
                  setParams({ ...params, length: parseInt(e.target.value) })
                }
                aria-label="Password length"
                className="w-full accent-white"
              />
              <span className="font-mono text-[10px] text-white/35">32</span>
            </div>
            <p className="text-xs leading-relaxed text-white/40">
              Select a length from 8 to 32 characters.
            </p>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.025] px-3 py-2.5 text-xs text-white/70 transition-colors hover:border-white/[0.18] hover:bg-white/[0.05]">
                <input
                  type="checkbox"
                  checked={params.includeUppercase}
                  onChange={(e) =>
                    setParams({
                      ...params,
                      includeUppercase: e.target.checked,
                    })
                  }
                  className="size-4 shrink-0 accent-white"
                />
                <span>Include uppercase</span>
            </label>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.025] px-3 py-2.5 text-xs text-white/70 transition-colors hover:border-white/[0.18] hover:bg-white/[0.05]">
                <input
                  type="checkbox"
                  checked={params.includeNumbers}
                  onChange={(e) =>
                    setParams({
                      ...params,
                      includeNumbers: e.target.checked,
                    })
                  }
                  className="size-4 shrink-0 accent-white"
                />
                <span>Include numbers</span>
            </label>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.025] px-3 py-2.5 text-xs text-white/70 transition-colors hover:border-white/[0.18] hover:bg-white/[0.05]">
                <input
                  type="checkbox"
                  checked={params.includeSpecial}
                  onChange={(e) =>
                    setParams({
                      ...params,
                      includeSpecial: e.target.checked,
                    })
                  }
                  className="size-4 shrink-0 accent-white"
                />
                <span>Include special characters</span>
            </label>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.025] px-3 py-2.5 text-xs text-white/70 transition-colors hover:border-white/[0.18] hover:bg-white/[0.05]">
                <input
                  type="checkbox"
                  checked={params.excludeAmbiguous}
                  onChange={(e) =>
                    setParams({
                      ...params,
                      excludeAmbiguous: e.target.checked,
                    })
                  }
                  className="size-4 shrink-0 accent-white"
                />
                <span>Exclude ambiguous characters (i, l, O, 0)</span>
            </label>
          </div>
        </div>

        <Button
          type="button"
          onClick={generateVariants}
          disabled={!baseString.trim() || isGenerating}
          className={`${PILL.primary} mt-5 h-11 w-full px-5`}
        >
          <Sparkles aria-hidden="true" className="size-4" />
          {isGenerating ? "Generating..." : "Generate variants"}
        </Button>

        {status && (
          <div
            role="status"
            className={`mt-4 flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm ${
              status.type === "success"
                ? "border-emerald-300/20 bg-emerald-300/[0.05] text-emerald-100"
                : "border-red-300/20 bg-red-300/[0.05] text-red-100"
            }`}
          >
            {status.type === "error" && (
              <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
            )}
            <span>{status.msg}</span>
          </div>
        )}
      </motion.section>

      {showVariants && variants.length > 0 && (
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4"
          aria-labelledby="password-variants-heading"
        >
          <div className="border-b border-white/10 pb-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
              Generated output
            </p>
            <h2
              id="password-variants-heading"
              className="mt-2 font-bitcount text-xl uppercase text-white sm:text-2xl"
            >
              Password Variants
            </h2>
          </div>

          <div className="space-y-3">
            {variants.map((variant) => (
              <motion.article
                key={variant.id}
                layout
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: variant.id * 0.1 }}
                className={`rounded-[24px] p-5 sm:p-6 ${GLASS.standard}`}
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <p className="break-all font-mono text-sm leading-relaxed text-white/85">
                      {variant.password}
                    </p>
                    <p className="mt-2 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-white/40">
                      Strength
                      <span
                        className={
                          variant.strength === "Strong"
                            ? "text-white/85"
                            : variant.strength === "Good"
                              ? "text-white/65"
                              : "text-white/45"
                        }
                      >
                        {variant.strength}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => shuffleVariant(variant.id)}
                      disabled={shufflingId === variant.id}
                      className={`${PILL.subtle} ${PILL.icon}`}
                      title="Shuffle this password"
                      aria-label={`Shuffle password variant ${variant.id + 1}`}
                    >
                      <RotateCw
                        aria-hidden="true"
                        className={`size-4 ${shufflingId === variant.id ? "animate-spin motion-reduce:animate-none" : ""}`}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => copyPassword(variant.password)}
                      className={`${PILL.subtle} ${PILL.icon}`}
                      title="Copy password"
                      aria-label={`Copy password variant ${variant.id + 1}`}
                    >
                      {copiedId === variant.password ? (
                        <Check aria-hidden="true" className="size-4" />
                      ) : (
                        <Copy aria-hidden="true" className="size-4" />
                      )}
                    </button>
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        </motion.section>
      )}
    </div>
  );
}
