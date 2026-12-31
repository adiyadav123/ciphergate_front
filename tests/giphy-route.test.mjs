import assert from "node:assert/strict";
import test from "node:test";
import { searchGifs } from "../lib/giphy.mjs";

test("GIF search keeps the provider key server-side and returns only display data", async (t) => {
  const previousKey = process.env.GIPHY_API_KEY;
  process.env.GIPHY_API_KEY = "server-only-test-key";
  t.after(() => {
    if (previousKey === undefined) {
      delete process.env.GIPHY_API_KEY;
    } else {
      process.env.GIPHY_API_KEY = previousKey;
    }
  });

  let upstreamUrl;
  t.mock.method(globalThis, "fetch", async (url) => {
    upstreamUrl = new URL(url);
    return Response.json({
      data: [{
        id: "gif-1",
        title: "Cat GIF",
        images: {
          original: { url: "https://media.giphy.com/media/cat/giphy.gif" },
          fixed_height_small: { url: "https://media.giphy.com/media/cat/200w_d.gif" },
        },
      }],
    });
  });

  const response = await searchGifs(new Request("http://localhost/api/gifs?q=cat&offset=18"));
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(upstreamUrl.searchParams.get("api_key"), "server-only-test-key");
  assert.equal(upstreamUrl.searchParams.get("q"), "cat");
  assert.equal(upstreamUrl.searchParams.get("offset"), "18");
  assert.deepEqual(body.data, [{
    id: "gif-1",
    title: "Cat GIF",
    images: {
      original: { url: "https://media.giphy.com/media/cat/giphy.gif" },
      fixed_height_small: { url: "https://media.giphy.com/media/cat/200w_d.gif" },
    },
  }]);
  assert.equal(JSON.stringify(body).includes("server-only-test-key"), false);
});

test("GIF search rejects invalid offsets without contacting the provider", async (t) => {
  t.mock.method(globalThis, "fetch", () => {
    throw new Error("Upstream should not be requested");
  });

  const response = await searchGifs(new Request("http://localhost/api/gifs?q=cat&offset=-1"));

  assert.equal(response.status, 400);
});

test("GIF search reports missing server configuration without exposing details", async (t) => {
  const previousKey = process.env.GIPHY_API_KEY;
  delete process.env.GIPHY_API_KEY;
  t.after(() => {
    if (previousKey !== undefined) process.env.GIPHY_API_KEY = previousKey;
  });

  const response = await searchGifs(new Request("http://localhost/api/gifs?q=cat"));

  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: "GIF search is not configured." });
});
