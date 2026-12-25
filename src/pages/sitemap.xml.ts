import type { APIRoute } from "astro";
import { listPublished } from "../lib/items";

export const GET: APIRoute = async ({ url }) => {
  const items = await listPublished();
  const paths = ["/", "/sold", "/about", "/shipping", ...items.map((i) => `/item/${i.sku.toLowerCase()}`)];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((p) => `  <url><loc>${url.origin}${p}</loc></url>`).join("\n")}
</urlset>`;
  return new Response(xml, { headers: { "Content-Type": "application/xml" } });
};
