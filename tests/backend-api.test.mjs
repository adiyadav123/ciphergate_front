import assert from "node:assert/strict";
import { test } from "node:test";
import {
  proxyBackendRequest,
  resolveBackendRoute,
} from "../lib/backend-api.mjs";
import { BACKEND_API_ROUTES } from "../lib/backend-route-map.mjs";

test("feature routes only resolve allowlisted backend endpoints", () => {
  assert.deepEqual(
    resolveBackendRoute("chat", ["rooms", "room 1", "messages"], "POST", BACKEND_API_ROUTES.chat),
    { status: 200, path: "/chat/rooms/room%201/messages" }
  );
  assert.deepEqual(
    resolveBackendRoute("chat", ["rooms", "room-1", "unknown"], "GET", BACKEND_API_ROUTES.chat),
    { status: 404 }
  );
  assert.deepEqual(
    resolveBackendRoute("auth", ["login"], "GET", BACKEND_API_ROUTES.auth),
    { status: 405, allow: ["POST"] }
  );
});

test("backend proxy forwards query and request data without caching", async (t) => {
  const previousBaseUrl = process.env.BASE_API_URL;
  const previousFetch = globalThis.fetch;
  let receivedUrl;
  let receivedOptions;

  t.after(() => {
    if (previousBaseUrl === undefined) delete process.env.BASE_API_URL;
    else process.env.BASE_API_URL = previousBaseUrl;
    globalThis.fetch = previousFetch;
  });

  process.env.BASE_API_URL = "https://render.example/";
  globalThis.fetch = async (url, options) => {
    receivedUrl = String(url);
    receivedOptions = options;
    return new Response(JSON.stringify({ status: "ok" }), {
      status: 201,
      headers: { "content-type": "application/json" },
    });
  };

  const response = await proxyBackendRequest(
    new Request("https://frontend.example/api/auth/login?source=login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "user@example.com", password: "pass" }),
    }),
    "/auth/login"
  );

  assert.equal(receivedUrl, "https://render.example/auth/login?source=login");
  assert.equal(receivedOptions.method, "POST");
  assert.equal(receivedOptions.cache, "no-store");
  assert.equal(receivedOptions.headers.get("content-type"), "application/json");
  assert.equal(
    new TextDecoder().decode(receivedOptions.body),
    JSON.stringify({ email: "user@example.com", password: "pass" })
  );
  assert.equal(response.status, 201);
  assert.equal(response.headers.get("content-type"), "application/json");
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { status: "ok" });
});

test("backend proxy fails explicitly when BASE_API_URL is missing", async (t) => {
  const previousBaseUrl = process.env.BASE_API_URL;
  t.after(() => {
    if (previousBaseUrl === undefined) delete process.env.BASE_API_URL;
    else process.env.BASE_API_URL = previousBaseUrl;
  });
  delete process.env.BASE_API_URL;

  await assert.rejects(
    proxyBackendRequest(new Request("https://frontend.example/api/auth/login"), "/auth/login"),
    /BASE_API_URL/
  );
});
