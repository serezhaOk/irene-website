import type { Settings } from "./settings";

export type Zone = "home" | "us" | "world";

// EU member states (ISO 3166-1 alpha-2). Used for the customs notice:
// parcels inside the EU pay no duties.
export const EU = new Set([
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE",
  "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE",
]);

export function zoneFor(country: string, homeCountry: string): Zone {
  if (country === homeCountry) return "home";
  if (country === "US") return "us";
  return "world";
}

export function shippingCents(zone: Zone, s: Settings): number {
  if (zone === "home") return s.shipping_home_cents;
  if (zone === "us") return s.shipping_us_cents;
  return s.shipping_world_cents;
}

/** Import duties the shop prepays for US parcels, as a share of the goods value. */
export function usDutyCents(itemsCents: number, s: Settings): number {
  return Math.round((itemsCents * s.us_duty_percent) / 100);
}

/** Buyers outside the EU (except the US, where duties are prepaid) may owe duties on delivery. */
export function mayOweDuties(country: string): boolean {
  return country !== "US" && !EU.has(country);
}

/** Countries offered at checkout. Stripe accepts at most these codes for shipping. */
export const COUNTRIES: [code: string, name: string][] = [
  ["PT", "Portugal"], ["ES", "Spain"], ["FR", "France"], ["DE", "Germany"], ["IT", "Italy"],
  ["NL", "Netherlands"], ["BE", "Belgium"], ["AT", "Austria"], ["IE", "Ireland"], ["LU", "Luxembourg"],
  ["DK", "Denmark"], ["SE", "Sweden"], ["FI", "Finland"], ["PL", "Poland"], ["CZ", "Czechia"],
  ["GR", "Greece"], ["HU", "Hungary"], ["RO", "Romania"], ["BG", "Bulgaria"], ["HR", "Croatia"],
  ["SI", "Slovenia"], ["SK", "Slovakia"], ["EE", "Estonia"], ["LV", "Latvia"], ["LT", "Lithuania"],
  ["CY", "Cyprus"], ["MT", "Malta"],
  ["GB", "United Kingdom"], ["CH", "Switzerland"], ["NO", "Norway"], ["IS", "Iceland"],
  ["US", "United States"], ["CA", "Canada"], ["AU", "Australia"], ["NZ", "New Zealand"],
  ["JP", "Japan"], ["KR", "South Korea"], ["SG", "Singapore"], ["HK", "Hong Kong"],
  ["IL", "Israel"], ["AE", "United Arab Emirates"],
];

export interface ShippingRegion {
  name: string;
  cents: number;
  /** Estimated delivery time in working days. */
  days: string;
  note?: string;
}

/**
 * Zones as shown to buyers, with the same prices as in the bag. The EU is
 * listed separately from the rest of the world because no duties apply there.
 * TODO: the delivery times are estimates, to be confirmed by the owner.
 */
export function shippingRegions(s: Settings, home: string): ShippingRegion[] {
  return [
    { name: COUNTRIES.find(([code]) => code === home)?.[1] ?? home, cents: shippingCents("home", s), days: "1–3" },
    { name: EU.has(home) ? "Other EU countries" : "European Union", cents: shippingCents("world", s), days: "4–8" },
    {
      name: "United States",
      cents: shippingCents("us", s),
      days: "7–15",
      note:
        s.us_duty_percent > 0
          ? `Import duties (${s.us_duty_percent}%) are added to the item price in your bag. Nothing more to pay on delivery.`
          : "Nothing more to pay on delivery.",
    },
    {
      name: "Rest of the world",
      cents: shippingCents("world", s),
      days: "7–20",
      note: "Import duties and taxes may be payable by you on delivery.",
    },
  ];
}
