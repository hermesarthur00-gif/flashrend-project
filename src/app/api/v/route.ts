import { after } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import { auth } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { deviceOf, isBot, parisDay, sourceOf, visitorOf } from "@/lib/server/audience";

const TRACKED = /^\/($|a-propos|contact|risques|conditions-generales|confidentialite|mentions-legales|account\/(connexion|inscription|mot-de-passe|code|confirmer-email))/;

/** Page vue envoyée par le navigateur (sendBeacon). Aucune donnée personnelle conservée. */
export async function POST(request: Request) {
  const ua = request.headers.get("user-agent") ?? "";
  if (isBot(ua) || request.headers.get("sec-purpose")?.includes("prefetch")) return new Response(null, { status: 204 });
  let body: { p?: unknown; r?: unknown };
  try {
    body = JSON.parse(await request.text());
  } catch {
    return new Response(null, { status: 204 });
  }
  const path = typeof body.p === "string" ? body.p.split("?")[0].slice(0, 120) : "";
  if (!TRACKED.test(path)) return new Response(null, { status: 204 });

  const host = request.headers.get("host") ?? "";
  const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || request.headers.get("x-real-ip") || "0";
  const country = request.headers.get("x-vercel-ip-country") || null;
  const referrer = typeof body.r === "string" ? body.r : "";
  const headers = request.headers;
  const hasSession = !!getSessionCookie(request);

  after(async () => {
    // Les admins ne comptent pas dans l'audience.
    if (hasSession) {
      const session = await auth.api.getSession({ headers }).catch(() => null);
      if (session) {
        const u = await db.user.findUnique({ where: { id: session.user.id }, select: { role: true } });
        if (u?.role === "ADMIN") return;
      }
    }
    const day = parisDay();
    await db.pageView.create({ data: { day, path, visitor: visitorOf(ip, ua, day), source: sourceOf(referrer, host), country, device: deviceOf(ua) } });
  });
  return new Response(null, { status: 204 });
}
