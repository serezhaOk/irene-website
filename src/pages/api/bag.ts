import type { APIRoute } from "astro";
import { env } from "../../lib/env";
import { effectiveStatus, getItemsBySkus } from "../../lib/items";
import { getSettings } from "../../lib/settings";

/** What the bag page needs: current state of the pieces plus shipping prices. */
export const GET: APIRoute = async ({ url }) => {
  const skus = (url.searchParams.get("skus") ?? "").split(",").filter(Boolean).slice(0, 20);
  const [items, settings] = await Promise.all([getItemsBySkus(skus), getSettings()]);
  return Response.json(
    {
      items: items.map((i) => ({
        sku: i.sku,
        title: i.title,
        price_cents: i.price_cents,
        thumb: i.cover_key ? `/photos/${i.cover_key.replace(/\.jpg$/, "-800.jpg")}` : null,
        available: !!i.published && effectiveStatus(i) === "available",
      })),
      shipping: {
        home: settings.shipping_home_cents,
        us: settings.shipping_us_cents,
        world: settings.shipping_world_cents,
      },
      usDutyPercent: settings.us_duty_percent,
      homeCountry: env.HOME_COUNTRY,
      paused: settings.shop_paused,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
};
