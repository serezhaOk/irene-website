import Stripe from "stripe";
import { env } from "./env";

let client: Stripe | undefined;

export function stripe(): Stripe {
  if (!env.STRIPE_SECRET_KEY) throw new Error("STRIPE_SECRET_KEY is not set (see .dev.vars.example)");
  client ??= new Stripe(env.STRIPE_SECRET_KEY, { httpClient: Stripe.createFetchHttpClient() });
  return client;
}

export const cryptoProvider = Stripe.createSubtleCryptoProvider();

/** Stripe keeps a Checkout session open for at least 30 minutes. */
export const CHECKOUT_MINUTES = 30;
/** The reservation outlives the session a little, so a session never outlives its reservation. */
export const RESERVATION_GRACE_SECONDS = 120;
