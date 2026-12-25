import type { APIRoute } from "astro";
import type Stripe from "stripe";
import { env, now } from "../../lib/env";
import { effectiveStatus, getItemsBySkus } from "../../lib/items";
import { attachCheckoutSession, release, reserve } from "../../lib/reservations";
import { getSettings } from "../../lib/settings";
import { COUNTRIES, mayOweDuties, shippingCents, usDutyCents, zoneFor } from "../../lib/shipping";
import { CHECKOUT_MINUTES, RESERVATION_GRACE_SECONDS, stripe } from "../../lib/stripe";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/**
 * Starts a checkout for the cart: reserves every piece, then opens a Stripe
 * Checkout session for one destination country.
 */
export const POST: APIRoute = async ({ request, url }) => {
  const body = (await request.json().catch(() => null)) as { skus?: unknown; country?: unknown } | null;
  const skus = Array.isArray(body?.skus)
    ? [...new Set(body.skus.filter((s): s is string => typeof s === "string").map((s) => s.toUpperCase()))]
    : [];
  const country = typeof body?.country === "string" ? body.country.toUpperCase() : "";

  if (skus.length === 0 || skus.length > 20) return json({ error: "Your bag is empty." }, 400);
  if (!COUNTRIES.some(([code]) => code === country)) return json({ error: "Please choose a destination country." }, 400);

  const settings = await getSettings();
  if (settings.shop_paused) return json({ error: "The shop is taking a short break. Please try again later." }, 503);

  const items = await getItemsBySkus(skus);
  const gone = skus.filter((s) => {
    const item = items.find((i) => i.sku === s);
    return !item || !item.published || effectiveStatus(item) !== "available";
  });
  if (gone.length) return json({ error: "Some pieces are no longer available.", unavailable: gone }, 409);

  const token = crypto.randomUUID();
  const expiresAt = now() + CHECKOUT_MINUTES * 60 + 60;
  const reserved = await reserve(skus, token, expiresAt + RESERVATION_GRACE_SECONDS);
  if (!reserved.ok) return json({ error: "Some pieces are no longer available.", unavailable: reserved.unavailable }, 409);

  const zone = zoneFor(country, env.HOME_COUNTRY);
  const dutyIncluded = zone === "us";
  const shipping = shippingCents(zone, settings);

  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = items.map((item) => ({
    quantity: 1,
    price_data: {
      currency: "eur",
      // For the US, import duties are prepaid by the shop and included in the price.
      unit_amount: dutyIncluded ? item.price_cents + usDutyCents(item.price_cents, settings) : item.price_cents,
      product_data: {
        name: item.title,
        description: dutyIncluded ? `${item.sku} · US import duties included` : item.sku,
        metadata: { sku: item.sku },
      },
    },
  }));

  try {
    const session = await stripe().checkout.sessions.create({
      mode: "payment",
      line_items: lineItems,
      client_reference_id: token,
      expires_at: expiresAt,
      adaptive_pricing: { enabled: true },
      shipping_address_collection: {
        allowed_countries: [country as Stripe.Checkout.SessionCreateParams.ShippingAddressCollection.AllowedCountry],
      },
      phone_number_collection: { enabled: true },
      shipping_options: [
        {
          shipping_rate_data: {
            type: "fixed_amount",
            display_name: zone === "home" ? "CTT · domestic" : "CTT · international, tracked",
            fixed_amount: { amount: shipping, currency: "eur" },
          },
        },
      ],
      custom_text: mayOweDuties(country)
        ? {
            shipping_address: {
              message:
                "Orders shipped outside the EU may be subject to import duties and taxes, which are payable by the recipient on delivery.",
            },
          }
        : undefined,
      metadata: {
        reservation: token,
        item_ids: items.map((i) => i.id).join(","),
        zone,
        country,
      },
      success_url: `${url.origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${url.origin}/checkout/cancel?r=${token}`,
    });
    await attachCheckoutSession(token, session.id);
    return json({ url: session.url });
  } catch (err) {
    console.error("[checkout] Stripe session failed", err);
    await release(token);
    return json({ error: "Payment is temporarily unavailable. Please try again." }, 502);
  }
};
