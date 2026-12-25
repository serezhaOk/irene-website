import type { APIRoute } from "astro";
import { env } from "../../lib/env";

/** Serves item photos from R2. Keys are immutable, so browsers may cache them for a year. */
export const GET: APIRoute = async ({ params }) => {
  const key = params.key;
  if (!key) return new Response("Not found", { status: 404 });
  const object = await env.PHOTOS.get(key);
  if (!object) return new Response("Not found", { status: 404 });

  const headers = new Headers();
  headers.set("Content-Type", object.httpMetadata?.contentType ?? "image/jpeg");
  headers.set("etag", object.httpEtag);
  headers.set("Cache-Control", "public, max-age=31536000, immutable");
  // R2 and DOM stream types differ only in typings; at runtime this is the same stream.
  return new Response(object.body as unknown as ReadableStream, { headers });
};
