// Browser-only helpers: the bag lives in localStorage, analytics go out as beacons.

const KEY = "bag";

export function getBag(): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(value) ? value.filter((s) => typeof s === "string") : [];
  } catch {
    return [];
  }
}

export function setBag(skus: string[]) {
  localStorage.setItem(KEY, JSON.stringify([...new Set(skus)]));
  for (const el of document.querySelectorAll("[data-bag-count]")) el.textContent = String(skus.length);
}

export const bagCount = () => getBag().length;

export function addToBag(sku: string) {
  setBag([...getBag(), sku]);
  track({ type: "cart_add", sku });
}

export function removeFromBag(sku: string) {
  setBag(getBag().filter((s) => s !== sku));
  track({ type: "cart_remove", sku });
}

export function track(event: { type: string; sku?: string }) {
  const body = JSON.stringify({ ...event, path: location.pathname });
  navigator.sendBeacon?.("/api/events", new Blob([body], { type: "application/json" }));
}
