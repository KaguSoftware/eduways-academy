import createMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";
import { routing } from "./i18n/routing";

const intl = createMiddleware(routing);

export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Admin guard: require Supabase session cookie (full check happens server-side in admin layout).
  // Reachable without a session: login, the password-reset request page and the email-link callback.
  const adminMatch = pathname.match(/^(?:\/(fa|en))?\/admin(?!\/(?:login|forgot|auth\/callback)\/?$)(\/.*)?$/);
  if (adminMatch) {
    const hasSession = request.cookies
      .getAll()
      .some((c) => c.name.startsWith("sb-") && c.name.includes("-auth-token"));
    if (!hasSession) {
      const url = request.nextUrl.clone();
      const base = `${adminMatch[1] ? `/${adminMatch[1]}` : ""}/admin`;
      if (/^\/reset\/?$/.test(adminMatch[2] ?? "")) {
        // A reset link that was never opened here (or has expired) → ask for a fresh one.
        url.pathname = `${base}/forgot`;
        url.search = "";
        url.searchParams.set("error", "expired");
      } else {
        url.pathname = `${base}/login`;
        url.searchParams.set("next", pathname);
      }
      return NextResponse.redirect(url);
    }
  }

  return intl(request);
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
