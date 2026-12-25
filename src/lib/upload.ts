// Browser-side photo preparation for the admin: phone and camera photos are
// often 5–20 MB, so we shrink them before upload. Each photo is stored twice:
// up to 2500 px for the item page and 800 px for grids.

const FULL = 2500;
const THUMB = 800;

async function resize(bitmap: ImageBitmap, max: number, quality: number) {
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, width, height);
  return { blob: await canvas.convertToBlob({ type: "image/jpeg", quality }), width, height };
}

export async function uploadPhotos(itemId: number, files: File[], report: (msg: string) => void) {
  let done = 0;
  for (const file of files) {
    report(`Загружаю ${done + 1} из ${files.length}…`);
    let bitmap: ImageBitmap;
    try {
      // imageOrientation keeps portrait phone shots upright.
      bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      report(`Не получилось открыть «${file.name}». Если это HEIC, откройте админку в Safari или сохраните фото как JPEG.`);
      return false;
    }
    const full = await resize(bitmap, FULL, 0.86);
    const thumb = await resize(bitmap, THUMB, 0.8);
    bitmap.close();

    const body = new FormData();
    body.set("item", String(itemId));
    body.set("full", full.blob, "full.jpg");
    body.set("thumb", thumb.blob, "thumb.jpg");
    body.set("width", String(full.width));
    body.set("height", String(full.height));
    const res = await fetch("/api/admin/photos", { method: "POST", body });
    if (!res.ok) {
      report(`Ошибка загрузки «${file.name}»: ${await res.text()}`);
      return false;
    }
    done++;
  }
  report("Готово");
  return true;
}
