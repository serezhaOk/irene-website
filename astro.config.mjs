import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";

export default defineConfig({
  output: "server",
  adapter: cloudflare({ imageService: "passthrough" }),
  // Admin forms post from the same origin; keep Astro's CSRF check on.
  security: { checkOrigin: true },
});
