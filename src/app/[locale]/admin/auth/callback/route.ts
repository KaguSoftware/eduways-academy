import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { hasSupabase } from "@/lib/supabase/env";
import { requestOrigin } from "@/lib/admin/origin";

/** Only same-site `/admin…` paths are allowed as a post-login target (no open redirect). */
function safeNext(next: string | null): string {
  if (next && /^\/admin(\/[A-Za-z0-9\-_./]*)?$/.test(next) && !next.includes("//") && !next.includes("..")) return next;
  return "/admin/reset";
}

/** Email-link landing: swap the PKCE `code` for a session cookie, then continue to `next`. */
export async function GET(request: NextRequest, ctx: { params: Promise<{ locale: string }> }) {
  const { locale } = await ctx.params;
  const prefix = locale === "en" ? "/en" : "";
  const origin = await requestOrigin();
  const go = (path: string) => NextResponse.redirect(new URL(`${prefix}${path}`, origin));
  const sp = request.nextUrl.searchParams;
  const code = sp.get("code");
  if (!hasSupabase || !code || sp.get("error")) return go("/admin/forgot?error=expired");
  try {
    const sb = await createClient();
    const { error } = await sb.auth.exchangeCodeForSession(code);
    if (error) return go("/admin/forgot?error=expired");
  } catch {
    return go("/admin/forgot?error=expired");
  }
  return go(safeNext(sp.get("next")));
}
