import { searchGifs } from "@/lib/giphy.mjs";

export function GET(request) {
  return searchGifs(request);
}
