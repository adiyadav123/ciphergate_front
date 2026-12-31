export const MAX_GIF_CLIPBOARD_BYTES = 1024 * 1024;

const getHttpUrl = (value = "") => {
  try {
    const url = new URL(String(value).trim());
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.href
      : null;
  } catch {
    return null;
  }
};

const getGifDataUrlByteLength = (value) => {
  const match = /^data:image\/gif;base64,([a-z\d+/]*={0,2})$/i.exec(value);
  if (!match || match[1].length === 0 || match[1].length % 4 !== 0) {
    return null;
  }

  const padding = match[1].endsWith("==") ? 2 : match[1].endsWith("=") ? 1 : 0;
  return (match[1].length / 4) * 3 - padding;
};

export function getGifClipboardPayload({
  htmlSource = "",
  text = "",
  file = null,
} = {}) {
  const source = String(htmlSource).trim();

  if (/^data:image\/gif;base64,/i.test(source)) {
    const byteLength = getGifDataUrlByteLength(source);
    if (byteLength === null) return null;
    if (byteLength > MAX_GIF_CLIPBOARD_BYTES) return { type: "too-large" };
    return { type: "url", url: source };
  }

  const htmlUrl = getHttpUrl(source);
  if (htmlUrl) return { type: "url", url: htmlUrl };

  const textUrl = getHttpUrl(text);
  if (textUrl) return { type: "url", url: textUrl };

  if (String(file?.type || "").toLowerCase() === "image/gif") {
    if (file.size > MAX_GIF_CLIPBOARD_BYTES) return { type: "too-large" };
    if (file.size > 0) return { type: "file", file };
  }

  return null;
}

export async function gifFileToDataUrl(file) {
  if (
    String(file?.type || "").toLowerCase() !== "image/gif" ||
    !Number.isFinite(file.size) ||
    file.size <= 0 ||
    file.size > MAX_GIF_CLIPBOARD_BYTES
  ) {
    throw new Error("Clipboard item is not a valid GIF image.");
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const header = String.fromCharCode(...bytes.subarray(0, 6));
  if (header !== "GIF87a" && header !== "GIF89a") {
    throw new Error("Clipboard item is not a valid GIF image.");
  }

  let binary = "";
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }

  return `data:image/gif;base64,${btoa(binary)}`;
}
