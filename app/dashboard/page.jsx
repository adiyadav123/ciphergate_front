"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Download,
  FileText,
  KeyRound,
  LockKeyhole,
  MessagesSquare,
  Shield,
  ShieldCheck,
  Shuffle,
  Smartphone,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingState } from "@/components/ui/loading-state";
import { StatusIndicator } from "@/components/ui/status-indicator";
import { API_BASE_URL } from "@/lib/env";
import { GLASS, MOTION, PILL } from "@/lib/glass";
import { fetchVaultData } from "@/lib/vault-client";
import { getMfaMsRemaining, verifySessionWithMfa } from "@/lib/utils";

const collectionNames = ["bookmarks", "notes", "passwords", "auths"];

const quickLinks = [
  {
    href: "/dashboard/passwords",
    label: "Password Manager",
    description: "Manage saved credentials.",
    icon: KeyRound,
  },
  {
    href: "/dashboard/authenticator",
    label: "Authenticator",
    description: "Manage authenticator entries.",
    icon: Smartphone,
  },
  {
    href: "/dashboard/generator",
    label: "Password Generator",
    description: "Generate a password.",
    icon: Shuffle,
  },
  {
    href: "/dashboard/chat",
    label: "Anonymous Chat",
    description: "Open an anonymous room.",
    icon: MessagesSquare,
  },
  {
    href: "/dashboard/secrets",
    label: "One-Time Secrets",
    description: "Create or open a one-time secret.",
    icon: LockKeyhole,
  },
  {
    href: "/dashboard/security",
    label: "Security Guide",
    description: "Browse account security guidance.",
    icon: ShieldCheck,
  },
  {
    href: "/research-papers",
    label: "Research Papers",
    description: "Read the CipherGate research.",
    icon: FileText,
  },
  {
    href: "/documentation",
    label: "Documentation",
    description: "Read product documentation.",
    icon: BookOpen,
  },
];

function normalizeVaultData(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("The vault response was not an object.");
  }

  for (const name of collectionNames) {
    if (!Array.isArray(data[name])) {
      throw new Error(`The vault response is missing the ${name} collection.`);
    }
  }

  return {
    bookmarks: data.bookmarks,
    notes: data.notes,
    passwords: data.passwords,
    auths: data.auths,
  };
}

function formatRemainingTime(milliseconds) {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function OverviewStat({ icon: Icon, label, value }) {
  return (
    <Card
      className={`group overflow-hidden rounded-[24px] ${GLASS.standard} ${MOTION.control} hover:-translate-y-0.5 hover:border-white/25`}
    >
      <CardContent className="flex min-h-36 flex-col justify-between gap-8 p-5">
        <div className="flex items-start justify-between gap-3">
          <p className="pt-1 font-mono text-[10px] uppercase leading-relaxed tracking-[0.14em] text-white/55 sm:text-[11px]">
            {label}
          </p>
          <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${GLASS.subtle} text-white/65`}>
            <Icon aria-hidden="true" className="size-4" />
          </span>
        </div>
        <p className="font-bitcount text-4xl leading-none tracking-tight text-white sm:text-5xl">
          {value}
        </p>
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const [session, setSession] = useState(null);
  const [vaultData, setVaultData] = useState(null);
  const [vaultStatus, setVaultStatus] = useState("loading");
  const [mfaRemainingMs, setMfaRemainingMs] = useState(0);
  const [isDownloading, setIsDownloading] = useState(false);
  const [recoveryMessage, setRecoveryMessage] = useState("");

  const fetchDashboardData = useCallback(async (userId) => {
    setVaultStatus("loading");
    try {
      const response = await fetchVaultData(userId);
      if (!response.ok) {
        throw new Error(`Vault request failed with status ${response.status}.`);
      }

      const data = normalizeVaultData(await response.json());
      setVaultData(data);
      setVaultStatus("ready");
    } catch (error) {
      console.error("Failed to fetch dashboard data:", error);
      setVaultStatus("error");
    }
  }, []);

  const initializeDashboard = useCallback(async (userId) => {
    try {
      await fetch(`${API_BASE_URL}/vault/migrate-encryption`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: userId }),
      });
    } catch (error) {
      console.error("Failed to trigger encryption migration:", error);
    }

    await fetchDashboardData(userId);
  }, [fetchDashboardData]);

  useEffect(() => {
    const parsed = verifySessionWithMfa();
    if (!parsed) return;

    setSession(parsed);
    setMfaRemainingMs(getMfaMsRemaining(parsed));
    void initializeDashboard(parsed.user.id);
  }, [initializeDashboard]);

  useEffect(() => {
    if (!session?.user?.id) return undefined;

    const timer = window.setInterval(() => {
      const raw = localStorage.getItem("cipher_session");
      if (!raw) {
        setMfaRemainingMs(0);
        return;
      }

      try {
        setMfaRemainingMs(getMfaMsRemaining(JSON.parse(raw)));
      } catch {
        setMfaRemainingMs(0);
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [session?.user?.id]);

  const handleDownloadRecoveryKey = async () => {
    if (!session?.user?.id) return;

    setIsDownloading(true);
    setRecoveryMessage("");
    try {
      const response = await fetch(
        `${API_BASE_URL}/auth/recovery-key?user_id=${session.user.id}`,
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || "Unable to fetch recovery key.");
      }

      const content = [
        "CipherGate Recovery Kit",
        `Email: ${data.email}`,
        `Recovery Key: ${data.recovery_key}`,
        "",
        "Keep this key offline and private.",
        "Anyone with this key can recover your account.",
      ].join("\n");

      const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "ciphergate-recovery-key.txt";
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      setRecoveryMessage("Recovery kit downloaded. Store it offline and keep it private.");
    } catch (error) {
      console.error("Failed to download recovery key:", error);
      setRecoveryMessage("Unable to download the recovery kit. Please try again.");
    } finally {
      setIsDownloading(false);
    }
  };

  const totalItems = vaultData
    ? collectionNames.reduce((total, name) => total + vaultData[name].length, 0)
    : 0;

  return (
    <div className="space-y-10 pb-8">
      <header className="flex flex-col gap-6 border-b border-white/10 pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-3xl min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-white/45">
            CipherGate 
          </p>
          <h1 className="mt-4 font-bitcount text-[clamp(2.75rem,6vw,4.5rem)] uppercase leading-[0.92] tracking-tight text-white">
            Overview
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/60 sm:text-base">
            A clear view of the items in your vault and quick access to your tools.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          className={`${PILL.primary} h-12 w-full px-5 text-sm sm:w-auto`}
          onClick={handleDownloadRecoveryKey}
          disabled={isDownloading || !session?.user?.id}
        >
          <Download aria-hidden="true" className="size-4" />
          {isDownloading ? "Preparing recovery kit..." : "Download recovery key"}
        </Button>
      </header>

      <section
        aria-label="Account and session"
        className={`relative overflow-hidden rounded-[28px] p-5 sm:p-6 ${GLASS.standard}`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-28 size-64 rounded-full border border-white/[0.06]"
        />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/45">
              Account / session
            </p>
            <p className="mt-3 text-xs text-white/50">Signed in as</p>
            <p className="mt-1 truncate text-sm font-medium text-white sm:text-base">
              {session?.user?.email || "Account email unavailable"}
            </p>
          </div>
          <div className={`flex flex-wrap items-center gap-3 self-start rounded-full px-3 py-2 sm:self-auto ${GLASS.subtle}`}>
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/45">
              MFA
            </span>
            <StatusIndicator
              label={
                mfaRemainingMs > 0
                  ? `Re-auth in ${formatRemainingTime(mfaRemainingMs)}`
                  : "Re-auth required"
              }
              status={mfaRemainingMs > 0 ? "neutral" : "warning"}
              className="px-3 py-1.5 font-mono text-[10px] tracking-wide"
            />
          </div>
        </div>
      </section>

      {recoveryMessage && (
        <div
          role="status"
          className={`rounded-2xl px-4 py-3 text-sm text-white/75 ${GLASS.subtle}`}
        >
          <p>{recoveryMessage}</p>
        </div>
      )}

      <section aria-labelledby="vault-summary-heading" className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
              01 / vault
            </p>
            <h2 id="vault-summary-heading" className="mt-2 font-bitcount text-xl uppercase tracking-wide sm:text-2xl">
              Vault contents
            </h2>
            <p className="mt-2 text-sm text-white/50">
              Counts reflect the data returned by your vault.
            </p>
          </div>
          {vaultStatus === "ready" && (
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/40">
              {totalItems} {totalItems === 1 ? "item" : "items"}
            </p>
          )}
        </div>

        {vaultStatus === "loading" && (
          <LoadingState
            label="Loading your vault..."
            className={`rounded-[24px] ${GLASS.subtle}`}
          />
        )}

        {vaultStatus === "error" && (
          <EmptyState
            icon={AlertCircle}
            title="Vault data unavailable"
            description="Your saved items could not be loaded. Try again to request your vault data."
            className={`rounded-[28px] border-white/[0.12] ${GLASS.subtle}`}
            action={
              <Button
                type="button"
                variant="outline"
                className={`${PILL.secondary} h-10 px-5`}
                onClick={() => session?.user?.id && fetchDashboardData(session.user.id)}
              >
                Try again
              </Button>
            }
          />
        )}

        {vaultStatus === "ready" && vaultData && (
          <>
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <OverviewStat icon={KeyRound} label="Passwords" value={vaultData.passwords.length} />
              <OverviewStat icon={Smartphone} label="Authenticator entries" value={vaultData.auths.length} />
              <OverviewStat icon={Bookmark} label="Bookmarks" value={vaultData.bookmarks.length} />
              <OverviewStat icon={FileText} label="Notes" value={vaultData.notes.length} />
            </div>

            {totalItems === 0 && (
              <EmptyState
                icon={Shield}
                title="Your vault is empty"
                description="No saved items were returned for this account. Start by adding a credential or another vault item."
                className={`rounded-[28px] border-white/[0.12] ${GLASS.subtle}`}
                action={
                  <Button asChild variant="outline" className={`${PILL.secondary} h-10 px-5`}>
                    <Link href="/dashboard/passwords">Open Password Manager</Link>
                  </Button>
                }
              />
            )}
          </>
        )}
      </section>

      <section aria-labelledby="quick-access-heading" className="space-y-5">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
            02 / tools
          </p>
          <h2 id="quick-access-heading" className="mt-2 font-bitcount text-xl uppercase tracking-wide sm:text-2xl">
            Quick access
          </h2>
          <p className="mt-2 text-sm text-white/50">
            Open an existing tool or reference.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {quickLinks.map(({ href, label, description, icon: Icon }) => (
            <Link key={href} href={href} className={`group rounded-[24px] ${MOTION.focus}`}>
              <Card
                className={`h-full rounded-[24px] ${GLASS.subtle} ${MOTION.control} group-hover:-translate-y-0.5 group-hover:border-white/20 group-hover:bg-white/[0.05]`}
              >
                <CardContent className="flex min-h-[132px] items-start justify-between gap-3 p-5">
                  <span className="flex min-w-0 items-start gap-3">
                    <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${GLASS.standard} text-white/70`}>
                      <Icon aria-hidden="true" className="size-4" />
                    </span>
                    <span className="min-w-0 pt-1">
                      <span className="block text-sm font-medium text-white">{label}</span>
                      <span className="mt-1.5 block text-xs leading-relaxed text-white/50">
                        {description}
                      </span>
                    </span>
                  </span>
                  <ArrowUpRight
                    aria-hidden="true"
                    className="mt-1 size-4 shrink-0 text-white/30 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  />
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
