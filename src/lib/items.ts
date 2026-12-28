import { db, now } from "./env";

export type ItemStatus = "available" | "reserved" | "sold";

export interface Item {
  id: number;
  sku: string;
  title: string;
  description: string;
  price_cents: number;
  category: string;
  size: string;
  measurements: string;
  composition: string;
  care: string;
  brand: string;
  colour: string;
  /** Label size, how it fits, who wears it on the photos. Free text, may have several lines. */
  fit: string;
  /** Short grade, e.g. "Very good". */
  condition: string;
  /** Signs of wear. */
  condition_notes: string;
  published: number;
  status: ItemStatus;
  reserved_until: number | null;
  reservation_token: string | null;
  checkout_session_id: string | null;
  sold_at: number | null;
  sort_order: number;
  created_at: number;
  updated_at: number;
}

export interface Photo {
  id: number;
  item_id: number;
  r2_key: string;
  width: number | null;
  height: number | null;
  position: number;
}

export interface ItemWithCover extends Item {
  cover_key: string | null;
}

export interface ItemWithPhotos extends Item {
  photos: Photo[];
}

/** A reservation whose time ran out counts as available again. */
export function effectiveStatus(item: Pick<Item, "status" | "reserved_until">, at = now()): ItemStatus {
  if (item.status === "reserved" && (item.reserved_until ?? 0) < at) return "available";
  return item.status;
}

export const MEASUREMENT_FIELDS: [key: string, label: string][] = [
  ["length", "Length"],
  ["chest", "Chest (pit to pit)"],
  ["shoulders", "Shoulders"],
  ["sleeve", "Sleeve"],
  ["waist", "Waist"],
  ["hips", "Hips"],
  ["inseam", "Inseam"],
];

export function parseMeasurements(json: string): Record<string, number> {
  try {
    const value = JSON.parse(json);
    return value && typeof value === "object" ? value : {};
  } catch {
    return {};
  }
}

const COVER = `(SELECT r2_key FROM photos p WHERE p.item_id = items.id ORDER BY position, id LIMIT 1) AS cover_key`;

/** Published items with all their photos, split by the storefront into Shop and Sold. */
export async function listPublished(): Promise<ItemWithPhotos[]> {
  const [items, photos] = await db().batch([
    db().prepare("SELECT * FROM items WHERE published = 1 ORDER BY sort_order, id DESC"),
    db().prepare(
      `SELECT photos.* FROM photos JOIN items ON items.id = photos.item_id
       WHERE items.published = 1 ORDER BY photos.position, photos.id`,
    ),
  ]);
  const byItem = Map.groupBy(photos.results as Photo[], (p) => p.item_id);
  return (items.results as Item[]).map((item) => ({ ...item, photos: byItem.get(item.id) ?? [] }));
}

export async function listAll(): Promise<ItemWithCover[]> {
  const { results } = await db()
    .prepare(`SELECT items.*, ${COVER} FROM items ORDER BY sort_order, id DESC`)
    .all<ItemWithCover>();
  return results;
}

export async function getItemBySku(sku: string) {
  return db().prepare("SELECT * FROM items WHERE sku = ?").bind(sku.toUpperCase()).first<Item>();
}

export async function getItemById(id: number) {
  return db().prepare("SELECT * FROM items WHERE id = ?").bind(id).first<Item>();
}

export async function getItemsBySkus(skus: string[]) {
  if (!skus.length) return [];
  const marks = skus.map(() => "?").join(",");
  const { results } = await db()
    .prepare(`SELECT items.*, ${COVER} FROM items WHERE sku IN (${marks})`)
    .bind(...skus.map((s) => s.toUpperCase()))
    .all<ItemWithCover>();
  return results;
}

export async function getPhotos(itemId: number) {
  const { results } = await db()
    .prepare("SELECT * FROM photos WHERE item_id = ? ORDER BY position, id")
    .bind(itemId)
    .all<Photo>();
  return results;
}

/** Creates an empty draft with the next SKU (IR-0001, IR-0002, ...). */
export async function createDraft(): Promise<Item> {
  const counter = await db()
    .prepare("UPDATE sku_counter SET next = next + 1 WHERE id = 1 RETURNING next - 1 AS n")
    .first<{ n: number }>();
  const sku = `IR-${String(counter!.n).padStart(4, "0")}`;
  const item = await db()
    .prepare("INSERT INTO items (sku) VALUES (?) RETURNING *")
    .bind(sku)
    .first<Item>();
  return item!;
}

export type ItemFields = Pick<
  Item,
  | "title" | "description" | "price_cents" | "category" | "size" | "measurements" | "composition" | "care" | "sort_order"
  | "brand" | "colour" | "fit" | "condition" | "condition_notes"
>;

export async function updateItem(id: number, f: ItemFields) {
  await db()
    .prepare(
      `UPDATE items SET title = ?, description = ?, price_cents = ?, category = ?, size = ?,
         measurements = ?, composition = ?, care = ?, sort_order = ?,
         brand = ?, colour = ?, fit = ?, condition = ?, condition_notes = ?, updated_at = unixepoch()
       WHERE id = ?`,
    )
    .bind(
      f.title, f.description, f.price_cents, f.category, f.size, f.measurements, f.composition, f.care, f.sort_order,
      f.brand, f.colour, f.fit, f.condition, f.condition_notes, id,
    )
    .run();
}

/** What is still missing before an item may be published. */
export function missingForPublish(item: Item, photoCount: number): string[] {
  const missing: string[] = [];
  if (!item.title.trim()) missing.push("название");
  if (!item.description.trim()) missing.push("описание");
  if (item.price_cents <= 0) missing.push("цена");
  if (!item.category.trim()) missing.push("категория");
  if (!item.size.trim()) missing.push("размер");
  if (Object.keys(parseMeasurements(item.measurements)).length === 0) missing.push("замеры");
  if (photoCount === 0) missing.push("фото");
  return missing;
}

export async function setPublished(id: number, published: boolean) {
  await db().prepare("UPDATE items SET published = ?, updated_at = unixepoch() WHERE id = ?").bind(published ? 1 : 0, id).run();
}

/** Manual status change from the admin: sold elsewhere, or back on sale after a return. */
export async function setStatusManually(id: number, status: "available" | "sold") {
  await db()
    .prepare(
      `UPDATE items SET status = ?, sold_at = CASE WHEN ? = 'sold' THEN unixepoch() ELSE NULL END,
         reserved_until = NULL, reservation_token = NULL, checkout_session_id = NULL, updated_at = unixepoch()
       WHERE id = ?`,
    )
    .bind(status, status, id)
    .run();
}

export async function deleteItem(id: number) {
  await db().prepare("DELETE FROM items WHERE id = ? AND status != 'sold'").bind(id).run();
}
