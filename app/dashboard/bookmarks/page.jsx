"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Bookmark, ExternalLink, Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { LoadingState } from "@/components/ui/loading-state";
import { GLASS, PILL } from "@/lib/glass";
import { fetchVaultData, createBookmark, deleteBookmark } from "@/lib/vault-client";
import { verifySessionWithMfa } from "@/lib/utils";

function isSafeExternalUrl(value) {
  try {
    const { protocol } = new URL(value);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

export default function BookmarksPage() {
  const router = useRouter();
  const [session, setSession] = useState(null);
  const [bookmarks, setBookmarks] = useState([]);
  const [query, setQuery] = useState("");
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");

  const loadBookmarks = useCallback(async (userId) => {
    setLoading(true);
    setLoadError("");
    try {
      const response = await fetchVaultData(userId);
      if (!response.ok) {
        throw new Error(`Vault request failed with status ${response.status}.`);
      }

      const data = await response.json();
      if (!Array.isArray(data?.bookmarks)) {
        throw new Error("The vault response is missing the bookmarks collection.");
      }
      setBookmarks(data.bookmarks);
    } catch (error) {
      console.error("Failed to fetch bookmarks:", error);
      setLoadError("Bookmarks could not be loaded. Try again to request them.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const parsed = verifySessionWithMfa();
    if (!parsed) return;

    setSession(parsed);
    void loadBookmarks(parsed.user.id);
  }, [loadBookmarks]);

  const filteredBookmarks = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return bookmarks;

    return bookmarks.filter((bookmark) =>
      `${bookmark.title || ""} ${bookmark.url || ""}`
        .toLowerCase()
        .includes(normalizedQuery),
    );
  }, [bookmarks, query]);

  const handleAddBookmark = async (event) => {
    event.preventDefault();
    setActionError("");

    if (!title.trim()) {
      setActionError("Enter a title for this bookmark.");
      return;
    }
    if (!isSafeExternalUrl(url.trim())) {
      setActionError("Enter a valid HTTP or HTTPS URL.");
      return;
    }
    if (!session?.user?.id) return;

    setSaving(true);
    try {
      const response = await createBookmark({
        user_id: session.user.id,
        title: title.trim(),
        url: url.trim(),
      });
      if (!response.ok) {
        throw new Error(`Bookmark request failed with status ${response.status}.`);
      }

      setTitle("");
      setUrl("");
      await loadBookmarks(session.user.id);
    } catch (error) {
      console.error("Failed to save bookmark:", error);
      setActionError("Bookmark could not be saved. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBookmark = async (id) => {
    if (!session?.user?.id) return;

    setActionError("");
    setDeletingId(id);
    try {
      const response = await deleteBookmark(id);
      if (!response.ok) {
        throw new Error(`Bookmark deletion failed with status ${response.status}.`);
      }
      await loadBookmarks(session.user.id);
    } catch (error) {
      console.error("Failed to delete bookmark:", error);
      setActionError("Bookmark could not be removed. Please try again.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 pb-8">
      <header className="flex flex-col gap-6 border-b border-white/10 pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-white/40">
            Workspace / saved links
          </p>
          <h1 className="mt-4 font-bitcount text-[clamp(2.25rem,5vw,3.75rem)] uppercase leading-[0.95] tracking-tight text-white">
            Bookmarks
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/55">
            Keep frequently used links close at hand.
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

      <section
        aria-labelledby="add-bookmark-heading"
        className={`rounded-[28px] p-5 sm:p-7 ${GLASS.elevated}`}
      >
        <div className="mb-6">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
            New link
          </p>
          <h2
            id="add-bookmark-heading"
            className="mt-2 font-bitcount text-xl uppercase text-white sm:text-2xl"
          >
            Add a bookmark
          </h2>
          <p className="mt-2 text-sm text-white/50">
            Save a title and an HTTP or HTTPS link in your vault.
          </p>
        </div>

        <form
          onSubmit={handleAddBookmark}
          className="grid gap-4 sm:grid-cols-[1fr_1.5fr_auto] sm:items-end"
        >
          <div className="min-w-0 space-y-2">
            <label
              htmlFor="bookmark-title"
              className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/55"
            >
              Title
            </label>
            <Input
              id="bookmark-title"
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                setActionError("");
              }}
              placeholder="Example: Documentation"
              className="h-12 rounded-full border-white/10 bg-black/30 px-5 text-sm placeholder:text-white/30 focus-visible:border-white/35 focus-visible:ring-white/20"
              required
            />
          </div>
          <div className="min-w-0 space-y-2">
            <label
              htmlFor="bookmark-url"
              className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/55"
            >
              Website URL
            </label>
            <Input
              id="bookmark-url"
              type="url"
              inputMode="url"
              value={url}
              onChange={(event) => {
                setUrl(event.target.value);
                setActionError("");
              }}
              placeholder="https://example.com"
              className="h-12 rounded-full border-white/10 bg-black/30 px-5 font-mono text-sm placeholder:text-white/30 focus-visible:border-white/35 focus-visible:ring-white/20"
              required
            />
          </div>
          <Button
            type="submit"
            className={`${PILL.primary} h-11 w-full px-5 sm:w-auto`}
            disabled={saving}
          >
            <Plus aria-hidden="true" className="size-4" />
            {saving ? "Saving..." : "Save bookmark"}
          </Button>
        </form>
        {actionError && (
          <p
            id="bookmark-action-error"
            role="alert"
            className="mt-4 rounded-2xl border border-red-300/20 bg-red-300/[0.05] px-4 py-3 text-sm text-red-100"
          >
            {actionError}
          </p>
        )}
      </section>

      <section aria-labelledby="saved-bookmarks-heading" className="space-y-5">
        <div className="flex flex-col gap-4 border-b border-white/10 pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
              Your collection
            </p>
            <h2
              id="saved-bookmarks-heading"
              className="mt-2 font-bitcount text-xl uppercase text-white sm:text-2xl"
            >
              Saved bookmarks
            </h2>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <span className="font-mono text-xs text-white/45">
              {String(bookmarks.length).padStart(2, "0")}{" "}
              {bookmarks.length === 1 ? "bookmark" : "bookmarks"}
            </span>
            <div className="relative w-full sm:w-64">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-white/35"
              />
              <label htmlFor="bookmark-search" className="sr-only">
                Search bookmarks
              </label>
              <Input
                id="bookmark-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search bookmarks"
                className="h-11 rounded-full border-white/10 bg-white/[0.03] pl-11 pr-5 text-sm placeholder:text-white/30 focus-visible:border-white/35 focus-visible:ring-white/20"
              />
            </div>
          </div>
        </div>

        {loading && (
          <LoadingState
            label="Loading bookmarks..."
            className={`min-h-56 rounded-[28px] text-white/50 ${GLASS.subtle}`}
          />
        )}

        {!loading && loadError && (
          <EmptyState
            icon={Bookmark}
            title="Bookmarks unavailable"
            description={loadError}
            className="min-h-56 rounded-[28px] border-white/10 bg-white/[0.025] text-white [&_h2]:font-bitcount [&_h2]:text-base [&_h2]:uppercase [&_p]:text-white/45"
            action={
              <Button
                type="button"
                variant="outline"
                className={`${PILL.secondary} h-10 px-4`}
                onClick={() => session?.user?.id && loadBookmarks(session.user.id)}
              >
                Try again
              </Button>
            }
          />
        )}

        {!loading && !loadError && bookmarks.length === 0 && (
          <EmptyState
            icon={Bookmark}
            title="No bookmarks yet"
            description="Add a link above to keep it available in your workspace."
            className="min-h-56 rounded-[28px] border-white/10 bg-white/[0.025] text-white [&_h2]:font-bitcount [&_h2]:text-base [&_h2]:uppercase [&_p]:text-white/45"
          />
        )}

        {!loading && !loadError && bookmarks.length > 0 && filteredBookmarks.length === 0 && (
          <EmptyState
            icon={Search}
            title="No bookmarks match"
            description="Try a different title or URL."
            className="min-h-56 rounded-[28px] border-white/10 bg-white/[0.025] text-white [&_h2]:font-bitcount [&_h2]:text-base [&_h2]:uppercase [&_p]:text-white/45"
          />
        )}

        {!loading && !loadError && filteredBookmarks.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filteredBookmarks.map((bookmark) => {
              const safeUrl = isSafeExternalUrl(bookmark.url) ? bookmark.url : null;

              return (
                <article
                  key={bookmark.id}
                  className={`flex min-w-0 flex-col rounded-[24px] p-5 ${GLASS.standard}`}
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white/70">
                      <Bookmark aria-hidden="true" className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1 pt-1">
                      <h3
                        className="truncate text-sm font-medium text-white"
                        title={bookmark.title}
                      >
                        {bookmark.title}
                      </h3>
                      <p className="mt-2 break-all font-mono text-[11px] leading-relaxed text-white/40">
                        {bookmark.url}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
                    {safeUrl ? (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`${PILL.subtle} h-9 min-w-0 px-3 text-xs`}
                      >
                        <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
                        <span className="truncate">Open link</span>
                      </a>
                    ) : (
                      <span className="min-w-0 text-xs leading-relaxed text-white/40">
                        Stored URL is not a web link.
                      </span>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      aria-label={`Remove ${bookmark.title}`}
                      onClick={() => handleDeleteBookmark(bookmark.id)}
                      disabled={deletingId === bookmark.id}
                      className={`${PILL.subtle} ${PILL.icon} shrink-0 text-white/50 hover:border-red-300/25 hover:bg-red-300/[0.06] hover:text-red-100`}
                    >
                      <Trash2 aria-hidden="true" className="size-4" />
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
