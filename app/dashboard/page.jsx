"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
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
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingState } from "@/components/ui/loading-state";
import { StatusIndicator } from "@/components/ui/status-indicator";
import { PageHeader } from "@/components/dashboard/page-header";
import { API_BASE_URL } from "@/lib/env";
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

function OverviewStat({ label, value }) {
  return (
    <Card>
      <CardContent className="pt-5">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="mt-3 font-mono text-3xl font-medium tracking-tight text-foreground">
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
    <div className="space-y-8">
      <PageHeader
        title="Overview"
        description="A clear view of the items in your vault and quick access to your tools."
        actions={
          <Button
            type="button"
            variant="outline"
            onClick={handleDownloadRecoveryKey}
            disabled={isDownloading || !session?.user?.id}
          >
            <Download aria-hidden="true" className="size-4" />
            {isDownloading ? "Preparing recovery kit..." : "Download recovery key"}
          </Button>
        }
      />

      <Card>
        <CardContent className="flex flex-col gap-4 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">Signed in as</p>
            <p className="mt-1 truncate text-sm font-medium text-foreground">
              {session?.user?.email || "Account email unavailable"}
            </p>
          </div>
          <StatusIndicator
            label={
              mfaRemainingMs > 0
                ? `MFA re-auth in ${formatRemainingTime(mfaRemainingMs)}`
                : "MFA re-auth required"
            }
            status={mfaRemainingMs > 0 ? "neutral" : "warning"}
          />
        </CardContent>
      </Card>

      {recoveryMessage && (
        <p role="status" className="text-sm text-muted-foreground">
          {recoveryMessage}
        </p>
      )}

      <section aria-labelledby="vault-summary-heading" className="space-y-4">
        <div>
          <h2 id="vault-summary-heading" className="text-lg font-medium tracking-tight">
            Vault contents
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Counts reflect the data returned by your vault.
          </p>
        </div>

        {vaultStatus === "loading" && <LoadingState label="Loading your vault..." />}

        {vaultStatus === "error" && (
          <EmptyState
            icon={AlertCircle}
            title="Vault data unavailable"
            description="Your saved items could not be loaded. Try again to request your vault data."
            action={
              <Button
                type="button"
                variant="outline"
                onClick={() => session?.user?.id && fetchDashboardData(session.user.id)}
              >
                Try again
              </Button>
            }
          />
        )}

        {vaultStatus === "ready" && vaultData && (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <OverviewStat label="Passwords" value={vaultData.passwords.length} />
              <OverviewStat label="Authenticator entries" value={vaultData.auths.length} />
              <OverviewStat label="Bookmarks" value={vaultData.bookmarks.length} />
              <OverviewStat label="Notes" value={vaultData.notes.length} />
            </div>

            {totalItems === 0 && (
              <EmptyState
                icon={Shield}
                title="Your vault is empty"
                description="No saved items were returned for this account. Start by adding a credential or another vault item."
                action={
                  <Button asChild variant="outline">
                    <Link href="/dashboard/passwords">Open Password Manager</Link>
                  </Button>
                }
              />
            )}
          </>
        )}
      </section>

      <section aria-labelledby="quick-access-heading" className="space-y-4">
        <div>
          <h2 id="quick-access-heading" className="text-lg font-medium tracking-tight">
            Quick access
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Open an existing tool or reference.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {quickLinks.map(({ href, label, description, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="group rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <Card className="h-full transition-colors group-hover:border-muted-foreground/50 group-hover:bg-surface-hover">
                <CardContent className="flex h-full items-start gap-3 pt-5">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-elevated text-muted-foreground">
                    <Icon aria-hidden="true" className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-foreground">{label}</span>
                    <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                      {description}
                    </span>
                  </span>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
