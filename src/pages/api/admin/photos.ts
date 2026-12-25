import type { APIRoute } from "astro";
import { db, env } from "../../../lib/env";
import { getItemById } from "../../../lib/items";

const MAX_BYTES = 8 * 1024 * 1024;

/** Receives one photo, already resized in the browser, and stores both sizes in R2. */
export const POST: APIRoute = async ({ request }) => {
  const form = await request.formData();
  const item = await getItemById(Number(form.get("item")));
  const full = form.get("full");
  const thumb = form.get("thumb");
  if (!item) return new Response("Вещь не найдена", { status: 404 });
  if (!(full instanceof File) || !(thumb instanceof File)) return new Response("Нет файла", { status: 400 });
  if (full.type !== "image/jpeg" || thumb.type !== "image/jpeg") return new Response("Нужен JPEG", { status: 400 });
  if (full.size > MAX_BYTES) return new Response("Файл слишком большой", { status: 413 });

  const key = `items/${item.sku.toLowerCase()}/${crypto.randomUUID()}.jpg`;
  const meta = { httpMetadata: { contentType: "image/jpeg" } };
  await env.PHOTOS.put(key, await full.arrayBuffer(), meta);
  await env.PHOTOS.put(key.replace(/\.jpg$/, "-800.jpg"), await thumb.arrayBuffer(), meta);

  await db()
    .prepare(
      `INSERT INTO photos (item_id, r2_key, width, height, position)
       VALUES (?, ?, ?, ?, (SELECT COALESCE(MAX(position) + 1, 0) FROM photos WHERE item_id = ?))`,
    )
    .bind(item.id, key, Number(form.get("width")) || null, Number(form.get("height")) || null, item.id)
    .run();
  return new Response("ok");
};
