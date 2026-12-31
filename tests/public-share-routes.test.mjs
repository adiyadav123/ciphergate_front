import assert from "node:assert/strict";
import { test } from "node:test";

test("only non-empty chat and one-time-secret share links are public", async () => {
  const { isPublicShareRoute } = await import("../lib/public-share-routes.mjs");

  assert.equal(isPublicShareRoute("/dashboard/chat", "?room=room-123"), true);
  assert.equal(isPublicShareRoute("/dashboard/secrets", "?secret=token-123"), true);
  assert.equal(isPublicShareRoute("/dashboard/chat", "?room="), false);
  assert.equal(isPublicShareRoute("/dashboard/secrets", "?secret="), false);
  assert.equal(isPublicShareRoute("/dashboard/chat", ""), false);
  assert.equal(isPublicShareRoute("/dashboard/passwords", "?room=room-123"), false);
});
