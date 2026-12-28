import { bindings, defineConfig } from "cf/config";

const LOCAL_DB_ID = "00000000-0000-4000-8000-00000000d1db";

// Bindings used by the shop. Resources are provisioned automatically on the
// first `cf deploy`; locally they are simulated by Miniflare.
export default defineConfig((ctx) => ({
  worker: {
    name: "irene-shop",
    compatibilityDate: "2026-12-01",
    compatibilityFlags: ["nodejs_compat"],
    env: {
      // Locally the database is addressed by this fixed id (see the db:* scripts);
      // in production Cloudflare provisions it by name on the first deploy.
      DB: bindings.d1({ name: "irene-shop", ...(ctx.mode === "production" ? {} : { id: LOCAL_DB_ID }) }),
      PHOTOS: bindings.r2({ name: "irene-shop-photos" }),

      // Public settings
      SITE_URL: bindings.text(
        ctx.mode === "production" ? "https://irene-shop.serezhaok.workers.dev" : "http://localhost:4321",
      ),
      HOME_COUNTRY: bindings.text("PT"),
      OWNER_EMAIL: bindings.text("owner@example.com"),
      MAIL_FROM: bindings.text("Shop <orders@example.com>"),
      // Cloudflare Access team domain, e.g. "myteam.cloudflareaccess.com".
      ACCESS_TEAM_DOMAIN: bindings.text(""),
      ACCESS_AUD: bindings.text(""),
      // Set to "1" only in local development to open /admin without Access.
      ADMIN_DEV_BYPASS: bindings.text(ctx.mode === "production" ? "0" : "1"),

      // Secrets: put local values in .dev.vars, production values via `cf`.
      STRIPE_SECRET_KEY: bindings.secret(),
      STRIPE_WEBHOOK_SECRET: bindings.secret(),
      RESEND_API_KEY: bindings.secret(),
    },
  },
}));
