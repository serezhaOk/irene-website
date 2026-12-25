import type { D1Database, R2Bucket } from "@cloudflare/workers-types";
import { env as cfEnv } from "cloudflare:workers";

/** Bindings declared in cloudflare.config.ts. */
export interface ShopEnv {
  DB: D1Database;
  PHOTOS: R2Bucket;
  SITE_URL: string;
  HOME_COUNTRY: string;
  OWNER_EMAIL: string;
  MAIL_FROM: string;
  ACCESS_TEAM_DOMAIN: string;
  ACCESS_AUD: string;
  ADMIN_DEV_BYPASS: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  RESEND_API_KEY?: string;
}

export const env = cfEnv as unknown as ShopEnv;
export const db = () => env.DB;
export const now = () => Math.floor(Date.now() / 1000);
