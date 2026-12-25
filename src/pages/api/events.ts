import type { APIRoute } from "astro";
import { db } from "../../lib/env";

const TYPES = new Set(["pageview", "item_view", "cart_add", "cart_remove", "checkout_start"]);

/**
 * Cookieless analytics. Stores only the event type, path, SKU and day:
 * no IP address, no user agent, no visitor id, so no consent banner is needed.
 */
export const POST: APIRoute = async ({ request }) => {
  const body = (await request.json().catch(() => null)) as { type?: string; path?: string; sku?: string } | null;
  if (!body?.type || !TYPES.has(body.type)) return new Response(null, { status: 204 });
  // Skip obvious bots.
  if (/bot|crawl|spider|preview/i.test(request.headers.get("user-agent") ?? "")) return new Response(null, { status: 204 });

  const path = typeof body.path === "string" ? body.path.slice(0, 200) : null;
  const sku = typeof body.sku === "string" ? body.sku.slice(0, 20).toUpperCase() : null;
  if (path?.startsWith("/admin")) return new Response(null, { status: 204 });

  await db()
    .prepare("INSERT INTO events (day, type, path, sku) VALUES (?, ?, ?, ?)")
    .bind(new Date().toISOString().slice(0, 10), body.type, path, sku)
    .run();
  return new Response(null, { status: 204 });
};
