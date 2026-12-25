import { db, now } from "./env";

/**
 * Reserves all given SKUs for one checkout, or none of them.
 *
 * A single UPDATE is atomic in D1 (SQLite), so two buyers can never both
 * reserve the same piece. If only some pieces could be taken, the ones we got
 * are released again and the caller learns which ones are gone.
 */
export async function reserve(
  skus: string[],
  token: string,
  until: number,
): Promise<{ ok: true } | { ok: false; unavailable: string[] }> {
  const marks = skus.map(() => "?").join(",");
  const t = now();
  const result = await db()
    .prepare(
      `UPDATE items SET status = 'reserved', reserved_until = ?, reservation_token = ?, checkout_session_id = NULL, updated_at = unixepoch()
       WHERE sku IN (${marks}) AND published = 1
         AND (status = 'available' OR (status = 'reserved' AND reserved_until < ?))`,
    )
    .bind(until, token, ...skus, t)
    .run();

  if (result.meta.changes === skus.length) return { ok: true };

  const { results } = await db()
    .prepare(`SELECT sku FROM items WHERE reservation_token = ?`)
    .bind(token)
    .all<{ sku: string }>();
  const got = new Set(results.map((r) => r.sku));
  await release(token);
  return { ok: false, unavailable: skus.filter((s) => !got.has(s)) };
}

/** Remembers which Stripe session holds the reservation, so it can be cancelled. */
export async function attachCheckoutSession(token: string, sessionId: string) {
  await db().prepare("UPDATE items SET checkout_session_id = ? WHERE reservation_token = ?").bind(sessionId, token).run();
}

export async function checkoutSessionFor(token: string) {
  const row = await db()
    .prepare("SELECT checkout_session_id FROM items WHERE reservation_token = ? AND status = 'reserved' LIMIT 1")
    .bind(token)
    .first<{ checkout_session_id: string | null }>();
  return row?.checkout_session_id ?? null;
}

/** Puts reserved pieces back on sale (checkout expired or was abandoned). */
export async function release(token: string) {
  await db()
    .prepare(
      `UPDATE items SET status = 'available', reserved_until = NULL, reservation_token = NULL, checkout_session_id = NULL, updated_at = unixepoch()
       WHERE reservation_token = ? AND status = 'reserved'`,
    )
    .bind(token)
    .run();
}

/**
 * Turns a paid reservation into sold pieces. Returns false if any piece was
 * lost in the meantime (sold elsewhere, or marked sold by hand); the caller
 * then refunds the payment.
 */
export async function markSold(token: string, itemIds: number[]): Promise<boolean> {
  const marks = itemIds.map(() => "?").join(",");
  // All-or-nothing in one statement: the guard counts the pieces still held by
  // this reservation, so either every piece becomes sold or none does.
  const result = await db()
    .prepare(
      `UPDATE items SET status = 'sold', sold_at = unixepoch(), reserved_until = NULL, reservation_token = NULL, checkout_session_id = NULL,
         updated_at = unixepoch()
       WHERE id IN (${marks}) AND status = 'reserved' AND reservation_token = ?
         AND (SELECT COUNT(*) FROM items WHERE id IN (${marks}) AND status = 'reserved' AND reservation_token = ?) = ?`,
    )
    .bind(...itemIds, token, ...itemIds, token, itemIds.length)
    .run();
  if (result.meta.changes === itemIds.length) return true;

  await release(token);
  return false;
}
