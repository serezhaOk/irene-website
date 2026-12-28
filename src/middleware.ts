import { defineMiddleware } from "astro:middleware";
import { adminEmail } from "./lib/auth";

export const onRequest = defineMiddleware(async (ctx, next) => {
  const path = ctx.url.pathname;
  if (path === "/admin" || path.startsWith("/admin/") || path.startsWith("/api/admin/")) {
    const email = await adminEmail(ctx.request);
    if (!email) return new Response("Forbidden", { status: 403 });
    ctx.locals.adminEmail = email;
    const response = await next();
    response.headers.set("X-Robots-Tag", "noindex");
    response.headers.set("Cache-Control", "no-store");
    return response;
  }
  const response = await next();
  // The free *.workers.dev address is for previews: keep it out of search results.
  if (ctx.url.hostname.endsWith(".workers.dev")) response.headers.set("X-Robots-Tag", "noindex");
  return response;
});
