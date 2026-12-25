import { createRemoteJWKSet, jwtVerify } from "jose";
import { env } from "./env";

let jwks: ReturnType<typeof createRemoteJWKSet> | undefined;

/**
 * The admin sits behind Cloudflare Access: Access asks the owner for a
 * one-time code by email and forwards a signed JWT. We verify that JWT here as
 * well, so the admin stays closed even if the Access rule is misconfigured.
 *
 * Locally (ADMIN_DEV_BYPASS=1 on localhost) the check is skipped.
 */
export async function adminEmail(request: Request): Promise<string | null> {
  const host = new URL(request.url).hostname;
  if (env.ADMIN_DEV_BYPASS === "1" && (host === "localhost" || host === "127.0.0.1")) return "dev@localhost";

  const token = request.headers.get("cf-access-jwt-assertion");
  if (!token || !env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) return null;

  jwks ??= createRemoteJWKSet(new URL(`https://${env.ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs`));
  try {
    const { payload } = await jwtVerify(token, jwks, {
      issuer: `https://${env.ACCESS_TEAM_DOMAIN}`,
      audience: env.ACCESS_AUD,
    });
    const email = typeof payload.email === "string" ? payload.email.toLowerCase() : null;
    return email && email === env.OWNER_EMAIL.toLowerCase() ? email : null;
  } catch {
    return null;
  }
}
