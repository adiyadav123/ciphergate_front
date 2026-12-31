const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];
const FORWARDED_REQUEST_HEADERS = ["accept", "content-type"];
const FORWARDED_RESPONSE_HEADERS = ["content-type", "retry-after", "www-authenticate"];

export function resolveBackendRoute(feature, segments, method, routes) {
  const candidates = [];

  for (const route of routes) {
    if (route.path.length !== segments.length) continue;

    const specificity = [];
    let matches = true;

    for (let index = 0; index < route.path.length; index += 1) {
      const patternSegment = route.path[index];
      const segment = segments[index];
      const isParameter = patternSegment.startsWith(":");

      if (
        typeof segment !== "string" ||
        !segment ||
        segment === "." ||
        segment === ".." ||
        segment.includes("/") ||
        segment.includes("\\")
      ) {
        matches = false;
        break;
      }

      if (isParameter) {
        specificity.push("0");
      } else if (patternSegment === segment) {
        specificity.push("1");
      } else {
        matches = false;
        break;
      }
    }

    if (matches) candidates.push({ route, specificity: specificity.join("") });
  }

  if (candidates.length === 0) return { status: 404 };

  candidates.sort((left, right) => right.specificity.localeCompare(left.specificity));
  const bestSpecificity = candidates[0].specificity;
  const bestMatches = candidates.filter((candidate) => candidate.specificity === bestSpecificity);
  const allowedMethods = [...new Set(bestMatches.flatMap(({ route }) => route.methods))].sort();

  if (!allowedMethods.includes(method)) {
    return { status: 405, allow: allowedMethods };
  }

  return {
    status: 200,
    path: `/${feature}/${segments.map(encodeURIComponent).join("/")}`,
  };
}

export function createFeatureHandlers(feature, routes) {
  const handle = async (request, context) => {
    const { segments = [] } = await context.params;
    const resolution = resolveBackendRoute(feature, segments, request.method, routes);

    if (resolution.status === 404) {
      return Response.json({ detail: "Not found" }, { status: 404 });
    }

    if (resolution.status === 405) {
      return Response.json(
        { detail: "Method not allowed" },
        { status: 405, headers: { allow: resolution.allow.join(", ") } }
      );
    }

    return proxyBackendRequest(request, resolution.path);
  };

  return Object.fromEntries(HTTP_METHODS.map((method) => [method, handle]));
}

export async function proxyBackendRequest(request, backendPath) {
  const configuredBaseUrl = process.env.BASE_API_URL?.trim();
  if (!configuredBaseUrl) {
    throw new Error("BASE_API_URL environment variable is required.");
  }
  if (!backendPath.startsWith("/") || backendPath.startsWith("//")) {
    throw new TypeError("Backend route must be an absolute path on the configured API host.");
  }

  const baseUrl = new URL(configuredBaseUrl);
  if (!["http:", "https:"].includes(baseUrl.protocol) || baseUrl.username || baseUrl.password) {
    throw new TypeError("BASE_API_URL must be an HTTP(S) URL without credentials.");
  }

  const requestUrl = new URL(request.url);
  const upstreamUrl = new URL(`${backendPath}${requestUrl.search}`, `${baseUrl.origin}/`);
  const headers = new Headers();
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  const options = {
    method: request.method,
    headers,
    cache: "no-store",
    redirect: "manual",
  };
  if (request.method !== "GET" && request.method !== "HEAD") {
    options.body = await request.arrayBuffer();
  }

  const upstreamResponse = await fetch(upstreamUrl, options);
  const responseHeaders = new Headers({ "cache-control": "no-store" });
  for (const name of FORWARDED_RESPONSE_HEADERS) {
    const value = upstreamResponse.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }

  const body = [204, 304].includes(upstreamResponse.status) ? null : upstreamResponse.body;
  return new Response(body, {
    status: upstreamResponse.status,
    headers: responseHeaders,
  });
}
