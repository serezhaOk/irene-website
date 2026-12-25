import { db } from "./env";

export type OrderStatus = "paid" | "shipped" | "delivered" | "returned" | "refunded";

export interface Order {
  id: number;
  stripe_session_id: string;
  stripe_payment_intent: string | null;
  status: OrderStatus;
  zone: string;
  country: string | null;
  customer_name: string | null;
  customer_email: string | null;
  shipping_address: string | null;
  amount_total: number | null;
  currency: string | null;
  amount_eur_cents: number | null;
  tracking_number: string | null;
  note: string | null;
  created_at: number;
  updated_at: number;
}

export interface OrderItem {
  order_id: number;
  item_id: number;
  sku: string;
  title: string;
  price_cents: number;
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  paid: "Оплачен",
  shipped: "Отправлен",
  delivered: "Доставлен",
  returned: "Возврат",
  refunded: "Деньги возвращены",
};

export async function listOrders() {
  const { results } = await db().prepare("SELECT * FROM orders ORDER BY id DESC").all<Order>();
  return results;
}

export async function getOrder(id: number) {
  const order = await db().prepare("SELECT * FROM orders WHERE id = ?").bind(id).first<Order>();
  if (!order) return null;
  const { results: items } = await db()
    .prepare("SELECT * FROM order_items WHERE order_id = ?")
    .bind(id)
    .all<OrderItem>();
  return { order, items };
}

export async function orderExists(sessionId: string) {
  return !!(await db().prepare("SELECT 1 FROM orders WHERE stripe_session_id = ?").bind(sessionId).first());
}

export async function updateOrder(id: number, patch: { status: OrderStatus; tracking_number: string; note: string }) {
  await db()
    .prepare("UPDATE orders SET status = ?, tracking_number = ?, note = ?, updated_at = unixepoch() WHERE id = ?")
    .bind(patch.status, patch.tracking_number || null, patch.note || null, id)
    .run();
}
