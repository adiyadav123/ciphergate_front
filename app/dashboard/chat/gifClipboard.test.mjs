import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getGifClipboardPayload,
  gifFileToDataUrl,
} from "./gifClipboard.mjs";

test("reads a GIF URL from pasted HTML before plain text", () => {
  assert.deepEqual(
    getGifClipboardPayload({
      htmlSource: "https://media.example/funny.gif",
      text: "https://example.com",
    }),
    { type: "url", url: "https://media.example/funny.gif" }
  );
});

test("reads a direct HTTP URL from plain text", () => {
  assert.deepEqual(
    getGifClipboardPayload({ text: "https://media.example/funny.gif" }),
    { type: "url", url: "https://media.example/funny.gif" }
  );
});

test("does not treat unsafe pasted URLs as GIFs", () => {
  assert.equal(
    getGifClipboardPayload({ text: "javascript:alert(1)" }),
    null
  );
});

test("rejects GIF clipboard files larger than 1 MiB", () => {
  assert.deepEqual(
    getGifClipboardPayload({
      file: { type: "image/gif", size: 1024 * 1024 + 1 },
    }),
    { type: "too-large" }
  );
});

test("rejects oversized GIF data URLs from clipboard HTML", () => {
  const oversizedDataUrl = `data:image/gif;base64,${"A".repeat(1_398_104)}`;

  assert.deepEqual(
    getGifClipboardPayload({ htmlSource: oversizedDataUrl }),
    { type: "too-large" }
  );
});

test("encodes real GIF bytes as a data URL", async () => {
  const file = new Blob(
    [Uint8Array.from([71, 73, 70, 56, 57, 97, 1])],
    { type: "image/gif" }
  );

  assert.equal(
    await gifFileToDataUrl(file),
    "data:image/gif;base64,R0lGODlhAQ=="
  );
});

test("rejects clipboard files that are not GIF data", async () => {
  const file = new Blob([Uint8Array.from([1, 2, 3])], {
    type: "image/gif",
  });

  await assert.rejects(gifFileToDataUrl(file), /valid GIF image/);
});
