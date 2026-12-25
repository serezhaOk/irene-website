/// <reference types="astro/client" />
/// <reference types="@astrojs/cloudflare/types.d.ts" />

declare namespace App {
  interface Locals {
    adminEmail?: string;
  }
}

// Server code reads bindings through src/lib/env.ts. The full Workers runtime
// types are not loaded globally because they clash with the browser DOM types
// used by client scripts; env.ts imports the few types it needs.
declare module "cloudflare:workers" {
  export const env: unknown;
}
