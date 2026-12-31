import assert from "node:assert/strict";
import test from "node:test";

const vaultClient = await import("../lib/vault-client.js").catch(() => ({}));

test("vault client wrappers preserve existing endpoint contracts", async (t) => {
  const calls = [];
  const response = { ok: true };

  t.mock.method(globalThis, "fetch", async (url, options = {}) => {
    calls.push({
      url: String(url),
      method: options.method || "GET",
      body: options.body ? JSON.parse(options.body) : undefined,
    });
    return response;
  });

  for (const name of [
    "fetchVaultData",
    "createBookmark",
    "deleteBookmark",
    "createNote",
    "updateNote",
    "deleteNote",
  ]) {
    assert.equal(typeof vaultClient[name], "function", `${name} is exported`);
  }

  const results = [
    await vaultClient.fetchVaultData("user-1"),
    await vaultClient.createBookmark({ user_id: "user-1", title: "Docs", url: "https://example.com" }),
    await vaultClient.deleteBookmark("bookmark-1"),
    await vaultClient.createNote({ user_id: "user-1", content: "<p>Note</p>" }),
    await vaultClient.updateNote("note-1", { user_id: "user-1", content: "<h2>Updated</h2>" }),
    await vaultClient.deleteNote("note-1"),
  ];

  assert.ok(results.every((result) => result === response));
  const apiBaseUrl = new URL(calls[0].url).origin;
  assert.ok(calls.every((call) => new URL(call.url).origin === apiBaseUrl));
  assert.deepEqual(calls, [
    { url: `${apiBaseUrl}/vault/all?user_id=user-1`, method: "GET", body: undefined },
    {
      url: `${apiBaseUrl}/vault/bookmarks`,
      method: "POST",
      body: { user_id: "user-1", title: "Docs", url: "https://example.com" },
    },
    { url: `${apiBaseUrl}/vault/bookmarks/bookmark-1`, method: "DELETE", body: undefined },
    {
      url: `${apiBaseUrl}/vault/notes`,
      method: "POST",
      body: { user_id: "user-1", content: "<p>Note</p>" },
    },
    {
      url: `${apiBaseUrl}/vault/notes/note-1`,
      method: "PUT",
      body: { user_id: "user-1", content: "<h2>Updated</h2>" },
    },
    { url: `${apiBaseUrl}/vault/notes/note-1`, method: "DELETE", body: undefined },
  ]);
});
