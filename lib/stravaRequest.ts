import { STRAVA_COOKIE, STRAVA_SECONDS } from "./strava";

/** the cookie that ties a browser to its Strava connection, for an hour */
export function stravaToken(req: Request): string | null {
  return (req.headers.get("cookie") ?? "").match(new RegExp(`(?:^|;\\s*)${STRAVA_COOKIE}=([\\w-]{20,100})(?:;|$)`))?.[1] ?? null;
}
export function stravaCookie(token: string | null): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${STRAVA_COOKIE}=${token ?? ""}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${token ? STRAVA_SECONDS : 0}${secure}`;
}
/** Strava only sends people back to our own domain, so a preview address cannot be used */
export function stravaOrigin(req: Request): string {
  return process.env.NODE_ENV === "production" ? "https://www.pacecasso.com" : new URL(req.url).origin;
}
export const goTo = (url: string, cookie?: string) =>
  new Response(null, { status: 302, headers: { Location: url, "Cache-Control": "no-store", ...(cookie === undefined ? {} : { "Set-Cookie": cookie }) } });
