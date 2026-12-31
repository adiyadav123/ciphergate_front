"use client";

import { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Eye,
  EyeOff,
  Copy,
  Trash2,
  Plus,
  AlertTriangle,
  ArrowLeft,
  Check,
  Shield,
  MoreVertical,
  Loader2,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { EmptyState } from "@/components/ui/empty-state";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import zxcvbn from "zxcvbn";
import { API_BASE_URL } from "@/lib/env";
import { GLASS, MOTION, PILL } from "@/lib/glass";
import { verifySessionWithMfa } from "@/lib/utils";
import { useRouter } from "next/navigation";

const formatCrackTime = (seconds) => {
  if (seconds < 1) return "Instant";
  if (seconds < 60) return `${Math.round(seconds)} sec`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} min`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)} hr`;
  if (seconds < 31536000) return `${Math.round(seconds / 86400)} days`;
  const years = Math.round(seconds / 31536000);
  return years > 1000 ? "1000+ yrs" : `${years} yrs`;
};

const estimatePasswordStrength = (password = "") => {
  const value = String(password);

  if (!value) {
    return {
      score: 0,
      label: "Enter a password",
      color: "bg-white/10",
      guesses: "0",
      guessesLog10: 0,
      theoreticalEntropy: 0,
      crackTimes: {
        online: "N/A",
        offline: "N/A",
        gpu: "N/A",
      },
      feedback: [],
      warning: "",
    };
  }

  const analysis = zxcvbn(value);
  const scoreMap = [
    { label: "Very weak", color: "bg-white/25" },
    { label: "Weak", color: "bg-white/35" },
    { label: "Fair", color: "bg-white/50" },
    { label: "Good", color: "bg-white/70" },
    { label: "Strong", color: "bg-white" },
  ];
  const current = scoreMap[analysis.score] || scoreMap[0];

  const R = 94;
  const L = value.length;
  const entropyBits = (L * Math.log2(R)).toFixed(1);
  const smartCombinations = analysis.guesses;

  const crackTimes = {
    online: formatCrackTime(smartCombinations / 100), 
    offline: formatCrackTime(smartCombinations / 100000000), 
    gpu: formatCrackTime(smartCombinations / 100000000000), 
  };

  const guessesLog10 = Number((analysis.guesses_log10 || 0).toFixed(2));
  const guessesDisplay =
    guessesLog10 >= 9
      ? `~1e${guessesLog10}`
      : analysis.guesses?.toLocaleString?.() || String(analysis.guesses || 0);

  return {
    score: Math.round(((analysis.score || 0) / 4) * 100),
    label: current.label,
    color: current.color,
    guesses: guessesDisplay,
    guessesLog10,
    theoreticalEntropy: entropyBits,
    crackTimes,
    feedback: [
      ...(analysis.feedback?.warning ? [analysis.feedback.warning] : []),
      ...(analysis.feedback?.suggestions || []),
    ],
    warning: analysis.warning || "",
    rawGuesses: analysis.guesses // Exported for the API payload
  };
};

export default function PasswordManagerPage() {
  const router = useRouter();
  const [session, setSession] = useState(null);
  const [passwords, setPasswords] = useState([]);
  const [breachedIds, setBreachedIds] = useState(new Set());
  const [showAdd, setShowAdd] = useState(false);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [visibleIds, setVisibleIds] = useState(new Set());
  const [selectedPassword, setSelectedPassword] = useState(null);

  // New state for AI corrections
  const [aiAnalysis, setAiAnalysis] = useState({
    isLoading: false,
    data: null, // Will hold { online: "", offline: "", gpu: "", aiNote: "" }
  });

  const [formData, setFormData] = useState({
    site_name: "",
    username_or_email: "",
    password: "",
  });

  const entropy = estimatePasswordStrength(formData.password);

  // --- Debounced AI Fetch Effect ---
  useEffect(() => {
    // Reset if password is empty
    if (!formData.password) {
      setAiAnalysis({ isLoading: false, data: null });
      return;
    }

    // Set loading state as soon as user types
    setAiAnalysis((prev) => ({ ...prev, isLoading: true }));

    // Wait 1 second after the user stops typing before calling the API
    const debounceTimer = setTimeout(async () => {
      try {
        
        const res = await fetch(`${API_BASE_URL}/tools/ai-crack-estimate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            entropyBits: entropy.theoreticalEntropy,
            expectedGuesses: entropy.rawGuesses,
          }),
        });

        if (res.ok) {
          const aiData = await res.json();
          // Expected response from your backend: 
          // { online: "2 days", offline: "Instant", gpu: "Instant", aiNote: "Common dictionary pattern." }
          setAiAnalysis({ isLoading: false, data: aiData });
        } else {
          setAiAnalysis({ isLoading: false, data: null });
        }
      } catch (err) {
        console.error("Failed to fetch AI estimates:", err);
        setAiAnalysis({ isLoading: false, data: null });
      }
    }, 1000);

    // Cleanup timer if user types again before 1 second is up
    return () => clearTimeout(debounceTimer);
  }, [formData.password, entropy.theoreticalEntropy, entropy.rawGuesses]);


  useEffect(() => {
    const parsed = verifySessionWithMfa();
    if (!parsed) return;

    setSession(parsed);
    fetchPasswords(parsed.user.id);
  }, []);

  const fetchPasswords = async (userId) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/vault/all?user_id=${userId}`);
      if (res.ok) {
        const data = await res.json();
        setPasswords(data.passwords || []);
      }
    } catch (err) {
      console.error("Failed to fetch passwords:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddPassword = async (e) => {
    e.preventDefault();
    if (!session?.user?.id || !formData.site_name.trim() || !formData.password.trim()) return;

    try {
      const res = await fetch(`${API_BASE_URL}/vault/passwords`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: session?.user?.id,
          site_name: formData.site_name,
          username_or_email: formData.username_or_email,
          password: formData.password,
        }),
      });

      if (res.ok) {
        setFormData({
          site_name: "",
          username_or_email: "",
          password: "",
        });
        setAiAnalysis({ isLoading: false, data: null });
        setShowAdd(false);
        if (session?.user?.id) fetchPasswords(session.user.id);
      }
    } catch (err) {
      console.error("Failed to add password:", err);
    }
  };

  const handleDeletePassword = async (id) => {
    if (!session?.user?.id) return;
    try {
      const res = await fetch(`${API_BASE_URL}/vault/passwords/${id}`, {
        method: "DELETE",
      });

      if (res.ok) {
        fetchPasswords(session?.user?.id);
      }
    } catch (err) {
      console.error("Failed to delete password:", err);
    }
  };

  const checkBreachedPasswords = async () => {
    setChecking(true);
    try {
      const res = await fetch(`${API_BASE_URL}/tools/audit?user_id=${session?.user?.id}`);
      if (res.ok) {
        const data = await res.json();
        setBreachedIds(new Set(data.breached_ids || []));
      }
    } catch (err) {
      console.error("Failed to check breached passwords:", err);
    } finally {
      setChecking(false);
    }
  };

  const togglePasswordVisibility = (id) => {
    setVisibleIds(
      visibleIds.has(id)
        ? new Set([...visibleIds].filter((v) => v !== id))
        : new Set([...visibleIds, id])
    );
  };

  const copyPassword = (pwd) => {
    navigator.clipboard.writeText(pwd);
    setCopiedId(pwd);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const closePasswordDialog = () => setSelectedPassword(null);

  if (loading) {
    return (
      <div
        role="status"
        className={`flex min-h-72 items-center justify-center gap-3 rounded-[28px] text-white/55 ${GLASS.subtle}`}
      >
        <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
        <p className="font-mono text-[10px] uppercase tracking-[0.2em]">
          Loading passwords...
        </p>
      </div>
    );
  }

  const displayCrackTimes = aiAnalysis.data || entropy.crackTimes;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 pb-8">
      <header className="flex flex-col gap-6 border-b border-white/10 pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-white/40">
            Workspace / credentials
          </p>
          <h1 className="mt-4 font-bitcount text-[clamp(2.25rem,5vw,3.75rem)] uppercase leading-[0.95] tracking-tight text-white">
            Password Manager
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/55">
            Keep your saved credentials organized and inspect their security at a glance.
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

      <section aria-label="Credential actions" className="flex flex-col gap-3 sm:flex-row">
        <Button
          onClick={() => setShowAdd(!showAdd)}
          className={`${PILL.primary} h-11 px-5`}
        >
          <Plus aria-hidden="true" className="size-4" />
          Add password
        </Button>

        <Button
          onClick={checkBreachedPasswords}
          disabled={checking}
          variant="outline"
          className={`${PILL.secondary} h-11 px-5`}
        >
          <Shield aria-hidden="true" className="size-4" />
          {checking ? "Checking..." : "Check for breaches"}
        </Button>
      </section>

        <AnimatePresence>
          {showAdd && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className={`rounded-[28px] p-5 sm:p-7 ${GLASS.elevated}`}
            >
              <div className="mb-6">
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
                  New credential
                </p>
                <h2 className="mt-2 font-bitcount text-xl uppercase text-white sm:text-2xl">
                  Add a password
                </h2>
              </div>
              <form onSubmit={handleAddPassword} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/55">
                      Site name
                    </Label>
                    <Input
                      placeholder="e.g., Gmail"
                      value={formData.site_name}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          site_name: e.target.value,
                        })
                      }
                      className="h-12 rounded-full border-white/10 bg-black/30 px-5 text-sm placeholder:text-white/30 focus-visible:border-white/35 focus-visible:ring-white/20"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/55">
                      Email/Username
                    </Label>
                    <Input
                      placeholder="user@example.com"
                      value={formData.username_or_email}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          username_or_email: e.target.value,
                        })
                      }
                      className="h-12 rounded-full border-white/10 bg-black/30 px-5 text-sm placeholder:text-white/30 focus-visible:border-white/35 focus-visible:ring-white/20"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/55">
                    Password
                  </Label>
                  <Input
                    placeholder="••••••••"
                    type="password"
                    value={formData.password}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        password: e.target.value,
                      })
                    }
                    className="h-12 rounded-full border-white/10 bg-black/30 px-5 text-sm placeholder:text-white/30 focus-visible:border-white/35 focus-visible:ring-white/20"
                    required
                  />
                </div>

                <div className={`relative overflow-hidden rounded-[24px] p-4 sm:p-5 ${GLASS.subtle}`}>
                  {aiAnalysis.isLoading && formData.password && (
                    <div className="absolute inset-0 z-10 flex items-center justify-center rounded-[24px] bg-black/50 backdrop-blur-[2px]">
                      <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-white/80">
                        <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
                        Auditing...
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
                        Heuristic Estimate
                      </p>
                      <p className="mt-1 font-bitcount text-lg uppercase text-white">
                        {entropy.label}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
                        Expected Guesses
                      </p>
                      <p className="mt-1 font-bitcount text-2xl text-white">
                        {entropy.guesses}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full ${entropy.color} transition-all duration-300`}
                      style={{ width: `${entropy.score}%` }}
                    />
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <div className={`rounded-2xl px-3 py-3 ${GLASS.subtle}`}>
                      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/40">Entropy</p>
                      <p className="mt-1 font-mono text-xs font-medium text-white/85">
                        {entropy.theoreticalEntropy} bits
                      </p>
                    </div>
                    <div className={`rounded-2xl px-3 py-3 transition-colors ${aiAnalysis.data ? "border border-white/20 bg-white/[0.07]" : GLASS.subtle}`}>
                      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/40">Online</p>
                      <p className="mt-1 font-mono text-xs font-medium text-white/85">
                        {displayCrackTimes.online}
                      </p>
                    </div>
                    <div className={`rounded-2xl px-3 py-3 transition-colors ${aiAnalysis.data ? "border border-white/20 bg-white/[0.07]" : GLASS.subtle}`}>
                      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/40">Offline PC</p>
                      <p className="mt-1 font-mono text-xs font-medium text-white/85">
                        {displayCrackTimes.offline}
                      </p>
                    </div>
                    <div className={`rounded-2xl px-3 py-3 transition-colors ${aiAnalysis.data ? "border border-white/20 bg-white/[0.07]" : GLASS.subtle}`}>
                      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/40">GPU Array</p>
                      <p className="mt-1 font-mono text-xs font-medium text-white/85">
                        {displayCrackTimes.gpu}
                      </p>
                    </div>
                  </div>

                  <div className={`mt-4 rounded-2xl px-3 py-3 ${GLASS.subtle}`}>
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/40">
                      {aiAnalysis.data ? "Analysis" : "Pattern Feedback"}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-white/75">
                      {aiAnalysis.data?.aiNote || entropy.warning || entropy.feedback[0] || "No common patterns detected. Waiting for audit..."}
                    </p>
                  </div>

                  {!aiAnalysis.data && entropy.feedback.length > 1 && (
                    <ul className="mt-3 space-y-1 text-xs leading-relaxed text-white/45">
                      {entropy.feedback.slice(1).map((suggestion) => (
                        <li key={suggestion}>• {suggestion}</li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <Button
                    type="submit"
                    className={`${PILL.primary} h-11 w-full px-5 sm:flex-1`}
                  >
                    Save password
                  </Button>
                  <Button
                    type="button"
                    onClick={() => {
                      setShowAdd(false);
                      setAiAnalysis({ isLoading: false, data: null });
                    }}
                    variant="outline"
                    className={`${PILL.secondary} h-11 w-full px-5 sm:w-auto`}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.div layout className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
                01 / collection
              </p>
              <h2 className="mt-2 font-bitcount text-xl uppercase tracking-wide text-white sm:text-2xl">
                Saved passwords
              </h2>
              <p className="mt-2 text-sm text-white/50">
                Review, copy, and audit credentials stored in your vault.
              </p>
            </div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/40">
              {passwords.length} {passwords.length === 1 ? "item" : "items"}
            </p>
          </div>

          {passwords.length === 0 ? (
            <EmptyState
              icon={Shield}
              title="No saved credentials"
              description="Your password vault is empty. Add a credential to keep it available here."
              className={`rounded-[28px] border-white/10 bg-white/[0.025] backdrop-blur-md`}
              action={
                <Button
                  type="button"
                  variant="outline"
                  className={`${PILL.secondary} h-10 px-5`}
                  onClick={() => setShowAdd(true)}
                >
                  <Plus aria-hidden="true" className="size-4" />
                  Add a password
                </Button>
              }
            />
          ) : (
            <div className="space-y-3">
              <AnimatePresence>
                {passwords.map((pwd) => {
                  const isBreach = breachedIds.has(pwd.id);
                  return (
                    <div key={pwd.id}>
                      <ContextMenu>
                        <ContextMenuTrigger asChild>
                          <motion.div
                            layout
                            onClick={() => setSelectedPassword(pwd)}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className={`cursor-pointer rounded-[24px] border p-5 sm:p-6 ${MOTION.control} hover:-translate-y-0.5 ${
                              isBreach
                                ? "border-red-400/25 bg-red-400/[0.035] hover:border-red-300/40"
                                : `${GLASS.standard} hover:border-white/25`
                            }`}
                          >
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                              <div className="min-w-0 flex-1">
                                <div className="mb-1 flex flex-wrap items-center gap-2">
                                  <h3 className="text-sm font-medium text-white">
                                    {pwd.site_name}
                                  </h3>
                                  {isBreach && (
                                    <div className="flex items-center gap-1 rounded-full border border-red-300/20 bg-red-400/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wide text-red-200">
                                      <AlertTriangle aria-hidden="true" className="size-3" />
                                      Breached
                                    </div>
                                  )}
                                </div>
                                <p className="truncate text-xs text-white/50">
                                  {pwd.username_or_email || "No email"}
                                </p>
                                <p className={`mt-2 break-all font-mono text-xs tracking-wide ${visibleIds.has(pwd.id) ? "text-white/75" : "text-white/35"}`}>
                                  {visibleIds.has(pwd.id)
                                    ? pwd.encrypted_password
                                    : "••••••••"}
                                </p>
                              </div>

                              <div className="hidden shrink-0 items-center gap-2 sm:flex">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    togglePasswordVisibility(pwd.id);
                                  }}
                                  aria-label={visibleIds.has(pwd.id) ? `Hide password for ${pwd.site_name}` : `Show password for ${pwd.site_name}`}
                                  className={`flex size-10 items-center justify-center rounded-full ${GLASS.subtle} ${MOTION.control} hover:border-white/20 hover:text-white`}
                                  title={visibleIds.has(pwd.id) ? "Hide password" : "Show password"}
                                >
                                  {visibleIds.has(pwd.id) ? (
                                    <EyeOff aria-hidden="true" className="size-4" />
                                  ) : (
                                    <Eye aria-hidden="true" className="size-4" />
                                  )}
                                </button>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    copyPassword(pwd.encrypted_password);
                                  }}
                                  aria-label={`Copy password for ${pwd.site_name}`}
                                  className={`flex size-10 items-center justify-center rounded-full ${GLASS.subtle} ${MOTION.control} hover:border-white/20 hover:text-white`}
                                  title="Copy password"
                                >
                                  {copiedId === pwd.encrypted_password ? (
                                    <Check aria-hidden="true" className="size-4 text-white" />
                                  ) : (
                                    <Copy aria-hidden="true" className="size-4" />
                                  )}
                                </button>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeletePassword(pwd.id);
                                  }}
                                  aria-label={`Delete ${pwd.site_name}`}
                                  className={`flex size-10 items-center justify-center rounded-full border border-white/10 text-white/55 ${MOTION.control} hover:border-red-300/25 hover:bg-red-400/10 hover:text-red-200`}
                                  title="Delete password"
                                >
                                  <Trash2 aria-hidden="true" className="size-4" />
                                </button>
                              </div>

                              <div className="sm:hidden">
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <button
                                      onClick={(e) => e.stopPropagation()}
                                      aria-label={`More actions for ${pwd.site_name}`}
                                      className={`${PILL.ghost} h-10 w-10 border-white/10 p-0`}
                                      title="More actions"
                                    >
                                      <MoreVertical aria-hidden="true" className="size-4" />
                                    </button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent
                                    align="end"
                                    className={`w-56 rounded-[20px] p-2 text-xs ${GLASS.overlay}`}
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <DropdownMenuItem
                                      onSelect={(e) => {
                                        e.preventDefault();
                                        togglePasswordVisibility(pwd.id);
                                      }}
                                    >
                                      {visibleIds.has(pwd.id) ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                                      {visibleIds.has(pwd.id) ? "Hide password" : "View password"}
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      onSelect={(e) => {
                                        e.preventDefault();
                                        copyPassword(pwd.encrypted_password);
                                      }}
                                    >
                                      {copiedId === pwd.encrypted_password ? <Check className="size-4" /> : <Copy className="size-4" />}
                                      {copiedId === pwd.encrypted_password ? "Copied" : "Copy password"}
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      className="text-red-300 focus:bg-red-400/10 focus:text-red-200"
                                      onSelect={(e) => {
                                        e.preventDefault();
                                        handleDeletePassword(pwd.id);
                                      }}
                                    >
                                      <Trash2 className="size-4" />
                                      Delete password
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>
                            </div>
                          </motion.div>
                        </ContextMenuTrigger>
                        <ContextMenuContent className={`w-52 rounded-[20px] p-2 text-xs ${GLASS.overlay}`}>
                          <ContextMenuItem
                            onClick={() => setSelectedPassword(pwd)}
                            className="cursor-pointer rounded-lg text-white/70 focus:bg-white/10 focus:text-white"
                          >
                            <Eye aria-hidden="true" className="mr-2 size-4" />
                            View details
                          </ContextMenuItem>
                          <ContextMenuSeparator className="bg-white/10" />
                          <ContextMenuItem
                            onClick={() => copyPassword(pwd.encrypted_password)}
                            className="cursor-pointer rounded-lg text-white/70 focus:bg-white/10 focus:text-white"
                          >
                            <Copy aria-hidden="true" className="mr-2 size-4" />
                            Copy password
                          </ContextMenuItem>
                          <ContextMenuSeparator className="bg-white/10" />
                          <ContextMenuItem
                            onClick={() => handleDeletePassword(pwd.id)}
                            className="cursor-pointer rounded-lg text-red-300 focus:bg-red-400/10 focus:text-red-200"
                          >
                            <Trash2 aria-hidden="true" className="mr-2 size-4" />
                            Delete
                          </ContextMenuItem>
                        </ContextMenuContent>
                      </ContextMenu>
                    </div>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </motion.div>

      <AnimatePresence>
        {selectedPassword && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50"
            onClick={closePasswordDialog}
          >
            <div
              className="absolute inset-0 bg-black/70 backdrop-blur-md"
            />

            <div className="absolute inset-0 flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0, y: 20, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 20, scale: 0.98 }}
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="credential-details-title"
                className={`w-full max-w-lg rounded-[28px] p-5 sm:p-7 ${GLASS.elevated}`}
              >
                <div className="mb-6 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
                      Saved entry
                    </p>
                    <h3 id="credential-details-title" className="mt-2 font-bitcount text-lg uppercase text-white">
                      Credential details
                    </h3>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={closePasswordDialog}
                    className={`${PILL.ghost} h-10 px-4`}
                  >
                    Close
                  </Button>
                </div>

                <div className="space-y-4">
                  <div>
                    <p className="mb-1 font-mono text-[10px] uppercase tracking-[0.16em] text-white/40">
                      Site name
                    </p>
                    <p className="break-words text-sm text-white">
                      {selectedPassword.site_name || "Not available"}
                    </p>
                  </div>

                  <div>
                    <p className="mb-1 font-mono text-[10px] uppercase tracking-[0.16em] text-white/40">
                      Email / username
                    </p>
                    <p className="break-all text-sm text-white">
                      {selectedPassword.username_or_email || "Not available"}
                    </p>
                  </div>

                  <div>
                    <p className="mb-1 font-mono text-[10px] uppercase tracking-[0.16em] text-white/40">
                      Password
                    </p>
                    <p className="break-all font-mono text-sm text-white/80">
                      {selectedPassword.encrypted_password || "Not available"}
                    </p>
                  </div>
                </div>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}