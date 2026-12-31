"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  Bookmark,
  FileText,
  KeyRound,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Menu,
  MessagesSquare,
  Shield,
  ShieldCheck,
  Shuffle,
  Smartphone,
  UserRound,
  X,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { cn, safeParseSession } from "@/lib/utils";

const navigationGroups = [
  {
    label: "Workspace",
    links: [
      { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
      { href: "/dashboard/passwords", label: "Password Manager", icon: KeyRound },
      { href: "/dashboard/authenticator", label: "Authenticator", icon: Smartphone },
      { href: "/dashboard/bookmarks", label: "Bookmarks", icon: Bookmark },
    ],
  },
  {
    label: "Utilities",
    links: [
      { href: "/dashboard/generator", label: "Password Generator", icon: Shuffle },
      { href: "/dashboard/chat", label: "Anonymous Chat", icon: MessagesSquare },
      { href: "/dashboard/secrets", label: "One-Time Secrets", icon: LockKeyhole },
    ],
  },
  {
    label: "Information",
    links: [
      { href: "/dashboard/security", label: "Security Guide", icon: ShieldCheck },
      { href: "/research-papers", label: "Research Papers", icon: FileText },
      { href: "/documentation", label: "Documentation", icon: BookOpen },
      { href: "/cipher-book", label: "Cipher Book", icon: BookOpen },
    ],
  },
];

function subscribeToSession(onStoreChange) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener("cipher-session-change", onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener("cipher-session-change", onStoreChange);
  };
}

function getSessionEmail() {
  return safeParseSession()?.user?.email || null;
}

function getServerSessionEmail() {
  return null;
}

function WorkspaceNavigation({ pathname, onNavigate }) {
  return (
    <nav aria-label="Workspace navigation" className="space-y-6">
      {navigationGroups.map((group) => (
        <section key={group.label} aria-label={group.label}>
          <h2 className="mb-2 px-3 text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
            {group.label}
          </h2>
          <ul className="space-y-1">
            {group.links.map(({ href, label, icon: Icon }) => {
              const isActive =
                href === "/dashboard"
                  ? pathname === href
                  : pathname === href || pathname.startsWith(`${href}/`);

              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={isActive ? "page" : undefined}
                    onClick={onNavigate}
                    className={cn(
                      "flex min-h-10 items-center gap-3 rounded-md px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                      isActive
                        ? "bg-surface-elevated text-foreground"
                        : "text-muted-foreground hover:bg-surface-hover hover:text-foreground",
                    )}
                  >
                    <Icon aria-hidden="true" className="size-4 shrink-0" />
                    <span>{label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </nav>
  );
}

function AccountControl({ email, onLogout, className }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          className={cn("w-full justify-start gap-3 px-3 text-left", className)}
          aria-label="Account menu"
        >
          <UserRound aria-hidden="true" className="size-4 shrink-0" />
          <span className="min-w-0 flex-1 truncate">{email || "Account"}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" className="w-60">
        {email ? (
          <>
            <div className="px-2 py-1.5">
              <p className="text-xs text-muted-foreground">Signed in as</p>
              <p className="mt-1 truncate text-sm" title={email}>{email}</p>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={onLogout}>
              <LogOut aria-hidden="true" />
              Log out
            </DropdownMenuItem>
          </>
        ) : (
          <DropdownMenuItem asChild>
            <Link href="/auth/login">Sign in</Link>
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default function DashboardShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const menuButtonRef = useRef(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const email = useSyncExternalStore(
    subscribeToSession,
    getSessionEmail,
    getServerSessionEmail,
  );

  useEffect(() => {
    if (!mobileOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key !== "Escape") return;
      setMobileOpen(false);
      menuButtonRef.current?.focus();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen]);

  const handleLogout = () => {
    localStorage.removeItem("cipher_session");
    window.dispatchEvent(new Event("cipher-session-change"));
    setMobileOpen(false);
    router.push("/auth/login");
  };

  return (
    <div className="min-h-svh bg-background text-foreground md:grid md:grid-cols-[16rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-svh flex-col border-r border-border bg-surface px-4 py-5 md:flex">
        <Link
          href="/dashboard"
          className="mb-8 flex items-center gap-3 rounded-md px-3 py-2 text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <span className="flex size-8 items-center justify-center rounded-md border border-border bg-surface-elevated">
            <Shield aria-hidden="true" className="size-4" />
          </span>
          <span className="font-medium tracking-tight">CipherGate</span>
        </Link>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <WorkspaceNavigation pathname={pathname} />
        </div>

        <div className="mt-4 border-t border-border pt-4">
          <AccountControl email={email} onLogout={handleLogout} />
        </div>
      </aside>

      <div className="flex min-h-svh min-w-0 flex-col">
        <header className="sticky top-0 z-40 border-b border-border bg-background md:hidden">
          <div className="flex min-h-14 items-center justify-between px-4">
            <Link
              href="/dashboard"
              className="flex items-center gap-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <Shield aria-hidden="true" className="size-4" />
              CipherGate
            </Link>
            <Button
              ref={menuButtonRef}
              type="button"
              variant="outline"
              size="icon"
              aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileOpen}
              aria-controls="mobile-workspace-navigation"
              onClick={() => setMobileOpen((open) => !open)}
            >
              {mobileOpen ? (
                <X aria-hidden="true" className="size-4" />
              ) : (
                <Menu aria-hidden="true" className="size-4" />
              )}
            </Button>
          </div>
          {mobileOpen && (
            <div
              id="mobile-workspace-navigation"
              className="max-h-[calc(100svh-3.5rem)] overflow-y-auto border-t border-border bg-surface px-4 py-5"
            >
              <WorkspaceNavigation
                pathname={pathname}
                onNavigate={() => setMobileOpen(false)}
              />
              <div className="mt-6 border-t border-border pt-4">
                <AccountControl email={email} onLogout={handleLogout} />
              </div>
            </div>
          )}
        </header>

        <main className="mx-auto w-full max-w-screen-2xl min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
