import type { APIRoute } from "astro";
import type Stripe from "stripe";
import { db, env } from "../../lib/env";
import { formatEur } from "../../lib/money";
import { orderExists } from "../../lib/orders";
import { markSold, release } from "../../lib/reservations";
import { cryptoProvider, stripe } from "../../lib/stripe";
import { sendMail } from "../../lib/email";

/** Stripe calls this after payment, expiry and asynchronous payment results. */
export const POST: APIRoute = async ({ request }) => {
  const signature = request.headers.get("stripe-signature");
  if (!signature || !env.STRIPE_WEBHOOK_SECRET) return new Response("Missing signature", { status: 400 });

  let event: Stripe.Event;
  try {
    event = await stripe().webhooks.constructEventAsync(
      await request.text(),
      signature,
      env.STRIPE_WEBHOOK_SECRET,
      undefined,
      cryptoProvider,
    );
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      if (event.data.object.payment_status === "paid") await fulfil(event.data.object);
      break;
    case "checkout.session.expired":
    case "checkout.session.async_payment_failed":
      if (event.data.object.metadata?.reservation) await release(event.data.object.metadata.reservation);
      break;
  }
  return new Response("ok");
};

async function fulfil(session: Stripe.Checkout.Session) {
  // Stripe may deliver the same event more than once.
  if (await orderExists(session.id)) return;

  const token = session.metadata?.reservation ?? "";
  const itemIds = (session.metadata?.item_ids ?? "").split(",").map(Number).filter(Boolean);
  const paymentIntent = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;

  const sold = itemIds.length > 0 && (await markSold(token, itemIds));
  if (!sold) {
    // A piece was sold elsewhere while this buyer was paying: refund in full.
    // The idempotency key makes Stripe's webhook retries safe: one refund per session.
    if (paymentIntent) {
      await stripe().refunds.create({ payment_intent: paymentIntent }, { idempotencyKey: `refund-${session.id}` });
    }
    await sendMail({
      to: env.OWNER_EMAIL,
      subject: "Оплата возвращена: вещь уже продана",
      text: `Покупатель ${session.customer_details?.email ?? ""} оплатил вещи, которые к этому моменту уже были проданы. Деньги возвращены автоматически.\nStripe: ${session.id}`,
    });
    return;
  }

  const { results: items } = await db()
    .prepare(`SELECT id, sku, title, price_cents FROM items WHERE id IN (${itemIds.map(() => "?").join(",")})`)
    .bind(...itemIds)
    .all<{ id: number; sku: string; title: string; price_cents: number }>();

  const shipping = session.collected_information?.shipping_details;
  const order = await db()
    .prepare(
      `INSERT INTO orders (stripe_session_id, stripe_payment_intent, zone, country, customer_name, customer_email,
         shipping_address, amount_total, currency, amount_eur_cents)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
    )
    .bind(
      session.id,
      paymentIntent ?? null,
      session.metadata?.zone ?? "world",
      session.metadata?.country ?? null,
      shipping?.name ?? session.customer_details?.name ?? null,
      session.customer_details?.email ?? null,
      JSON.stringify({ ...shipping?.address, phone: session.customer_details?.phone ?? null }),
      session.amount_total,
      session.currency,
      // Checkout runs in EUR; with Adaptive Pricing the buyer may have paid in another currency.
      session.currency_conversion?.amount_total ?? session.amount_total,
    )
    .first<{ id: number }>();

  await db().batch(
    items.map((i) =>
      db()
        .prepare("INSERT INTO order_items (order_id, item_id, sku, title, price_cents) VALUES (?, ?, ?, ?, ?)")
        .bind(order!.id, i.id, i.sku, i.title, i.price_cents),
    ),
  );

  await sendMail({
    to: env.OWNER_EMAIL,
    subject: `Новый заказ #${order!.id}`,
    text: [
      `Заказ #${order!.id} оплачен.`,
      ...items.map((i) => `· ${i.sku} ${i.title} — ${formatEur(i.price_cents)}`),
      `Доставка: ${session.metadata?.country} (${session.metadata?.zone})`,
      `Покупатель: ${shipping?.name ?? ""} ${session.customer_details?.email ?? ""}`,
      `Админка: ${env.SITE_URL}/admin/orders/${order!.id}`,
    ].join("\n"),
  });
}
