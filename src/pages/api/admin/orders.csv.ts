import type { APIRoute } from "astro";
import { db } from "../../../lib/env";

const cell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

/** All orders with their pieces, for the accountant. */
export const GET: APIRoute = async () => {
  const { results } = await db()
    .prepare(
      `SELECT o.id, datetime(o.created_at, 'unixepoch') AS date, o.status, o.country, o.customer_name, o.customer_email,
         o.amount_eur_cents, o.amount_total, o.currency, o.stripe_payment_intent,
         GROUP_CONCAT(oi.sku || ' ' || oi.title, '; ') AS items
       FROM orders o LEFT JOIN order_items oi ON oi.order_id = o.id
       GROUP BY o.id ORDER BY o.id`,
    )
    .all<Record<string, unknown>>();
  const header = ["order", "date_utc", "status", "country", "name", "email", "total_eur", "paid_amount", "paid_currency", "stripe_payment", "items"];
  const rows = results.map((r) =>
    [
      r.id, r.date, r.status, r.country, r.customer_name, r.customer_email,
      r.amount_eur_cents != null ? (Number(r.amount_eur_cents) / 100).toFixed(2) : "",
      r.amount_total != null ? (Number(r.amount_total) / 100).toFixed(2) : "",
      String(r.currency ?? "").toUpperCase(), r.stripe_payment_intent, r.items,
    ].map(cell).join(","),
  );
  return new Response([header.join(","), ...rows].join("\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="orders.csv"' },
  });
};
