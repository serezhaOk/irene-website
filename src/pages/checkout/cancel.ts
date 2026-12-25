import type { APIRoute } from "astro";
import { checkoutSessionFor, release } from "../../lib/reservations";
import { stripe } from "../../lib/stripe";

/**
 * The buyer left Stripe Checkout. Expire the session so it cannot be paid
 * later, release the reservation at once and send them back to their bag.
 */
export const GET: APIRoute = async ({ url, redirect }) => {
  const token = url.searchParams.get("r") ?? "";
  if (/^[0-9a-f-]{36}$/.test(token)) {
    const sessionId = await checkoutSessionFor(token);
    if (sessionId) {
      try {
        await stripe().checkout.sessions.expire(sessionId);
        await release(token);
      } catch (err) {
        // Already paid or expired: the webhook settles it. Otherwise the reservation runs out by itself.
        console.error("[checkout] cancel failed", err);
      }
    }
  }
  return redirect("/cart", 303);
};
