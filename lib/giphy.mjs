const GIF_PAGE_SIZE = 18;
const MAX_GIF_OFFSET = 4999;
const MAX_SEARCH_LENGTH = 100;

export async function searchGifs(request, { apiKey = process.env.GIPHY_API_KEY } = {}) {
  const params = new URL(request.url).searchParams;
  const term = (params.get("q") || "cat").trim() || "cat";
  const rawOffset = params.get("offset") || "0";
  const offset = Number(rawOffset);

  if (term.length > MAX_SEARCH_LENGTH || !/^\d+$/.test(rawOffset) || offset > MAX_GIF_OFFSET) {
    return Response.json({ error: "Invalid GIF search parameters." }, { status: 400 });
  }

  if (!apiKey) {
    return Response.json({ error: "GIF search is not configured." }, { status: 503 });
  }

  const upstreamUrl = new URL("https://api.giphy.com/v1/gifs/search");
  upstreamUrl.searchParams.set("api_key", apiKey);
  upstreamUrl.searchParams.set("q", term);
  upstreamUrl.searchParams.set("limit", String(GIF_PAGE_SIZE));
  upstreamUrl.searchParams.set("offset", String(offset));
  upstreamUrl.searchParams.set("rating", "pg-13");
  upstreamUrl.searchParams.set("lang", "en");

  try {
    const upstreamResponse = await fetch(upstreamUrl, {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!upstreamResponse.ok) {
      return Response.json({ error: "GIF search is unavailable." }, { status: 502 });
    }

    const payload = await upstreamResponse.json();
    const data = (Array.isArray(payload.data) ? payload.data : [])
      .map((item) => {
        const images = item?.images || {};
        const url = images.original?.url || images.downsized?.url || images.fixed_height?.url || "";
        const previewUrl = images.fixed_height_small?.url || images.preview_gif?.url || url;
        return {
          id: item?.id || url || images.fixed_height_small?.url || "",
          title: item?.title || term,
          images: {
            original: { url },
            fixed_height_small: { url: previewUrl },
          },
        };
      })
      .filter((item) => item.images.original.url);

    return Response.json({ data }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "GIF search is unavailable." }, { status: 502 });
  }
}
