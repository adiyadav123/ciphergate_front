"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Bookmark, ExternalLink, Search, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { LoadingState } from "@/components/ui/loading-state";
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
    <div className="space-y-8">
      <PageHeader
        title="Bookmarks"
        description="Keep frequently used links close at hand."
      />

      <Card>
        <CardHeader>
          <CardTitle>Add a bookmark</CardTitle>
          <CardDescription>
            Save a title and an HTTP or HTTPS link in your vault.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAddBookmark} className="grid gap-3 sm:grid-cols-[1fr_1.5fr_auto]">
            <div className="min-w-0">
              <label htmlFor="bookmark-title" className="mb-2 block text-sm text-muted-foreground">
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
                required
              />
            </div>
            <div className="min-w-0">
              <label htmlFor="bookmark-url" className="mb-2 block text-sm text-muted-foreground">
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
                required
              />
            </div>
            <div className="flex items-end">
              <Button type="submit" className="w-full sm:w-auto" disabled={saving}>
                {saving ? "Saving..." : "Save bookmark"}
              </Button>
            </div>
          </form>
          {actionError && (
            <p id="bookmark-action-error" role="alert" className="mt-3 text-sm text-red-300">
              {actionError}
            </p>
          )}
        </CardContent>
      </Card>

      <section aria-labelledby="saved-bookmarks-heading" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 id="saved-bookmarks-heading" className="text-lg font-medium tracking-tight">
              Saved bookmarks
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {bookmarks.length} {bookmarks.length === 1 ? "bookmark" : "bookmarks"}
            </p>
          </div>
          <div className="relative w-full sm:max-w-xs">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <label htmlFor="bookmark-search" className="sr-only">Search bookmarks</label>
            <Input
              id="bookmark-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search bookmarks"
              className="pl-9"
            />
          </div>
        </div>

        {loading && <LoadingState label="Loading bookmarks..." />}

        {!loading && loadError && (
          <EmptyState
            icon={Bookmark}
            title="Bookmarks unavailable"
            description={loadError}
            action={
              <Button
                type="button"
                variant="outline"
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
          />
        )}

        {!loading && !loadError && bookmarks.length > 0 && filteredBookmarks.length === 0 && (
          <EmptyState
            icon={Search}
            title="No bookmarks match"
            description="Try a different title or URL."
          />
        )}

        {!loading && !loadError && filteredBookmarks.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filteredBookmarks.map((bookmark) => {
              const safeUrl = isSafeExternalUrl(bookmark.url) ? bookmark.url : null;

              return (
                <Card key={bookmark.id} className="flex min-w-0 flex-col">
                  <CardHeader className="min-w-0">
                    <CardTitle className="truncate" title={bookmark.title}>
                      {bookmark.title}
                    </CardTitle>
                    <CardDescription className="break-all">
                      {bookmark.url}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="mt-auto flex items-center justify-between gap-3">
                    {safeUrl ? (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-9 min-w-0 items-center gap-2 rounded-md px-2 text-sm text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        <ExternalLink aria-hidden="true" className="size-4 shrink-0" />
                        <span className="truncate">Open link</span>
                      </a>
                    ) : (
                      <span className="text-xs text-muted-foreground">Stored URL is not a web link.</span>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remove ${bookmark.title}`}
                      onClick={() => handleDeleteBookmark(bookmark.id)}
                      disabled={deletingId === bookmark.id}
                      className="shrink-0 text-muted-foreground hover:text-red-300"
                    >
                      <Trash2 aria-hidden="true" className="size-4" />
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
