"use server";

import { hasSupabase } from "@/lib/supabase/env";
import { requestOrigin } from "./origin";

/** Codes, never prose: the form translates them (see `admin.auth.*`). */
export type AuthResult = { ok: true } | { ok: false; error: "invalid" | "rate_limit" | "network" | "weak" | "same" | "session" | "short" | "unavailable" };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MIN_PASSWORD = 8;

type AuthErr = { code?: string; name?: string; status?: number; message?: string };
const isNetwork = (e: AuthErr) => /fetch failed|network|ECONN|ENOTFOUND|EAI_AGAIN|timeout/i.test(e.message ?? "") || e.status === 0 || (e.status ?? 0) >= 500;

/**
 * Send the reset email. The caller always shows the same "if that email exists…" message on `ok`,
 * so an unknown address is indistinguishable from a known one (no account enumeration).
 */
export async function requestPasswordReset(email: string, locale: string): Promise<AuthResult> {
  const clean = email.trim();
  if (!EMAIL.test(clean) || clean.length > 254) return { ok: false, error: "invalid" };
  if (!hasSupabase) return { ok: false, error: "unavailable" };
  try {
    const { createClient } = await import("@/lib/supabase/server");
    const sb = await createClient();
    const origin = await requestOrigin();
    const prefix = locale === "en" ? "/en" : "";
    const redirectTo = `${origin}${prefix}/admin/auth/callback?next=${encodeURIComponent("/admin/reset")}`;
    const { error } = await sb.auth.resetPasswordForEmail(clean, { redirectTo });
    if (error) {
      if (error.status === 429 || error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit" || /rate limit|too many|security purposes/i.test(error.message)) return { ok: false, error: "rate_limit" };
      if (isNetwork(error)) return { ok: false, error: "network" };
      // Anything else (unknown user, disabled signup…) is deliberately reported as success.
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "network" };
  }
}

/** Set a new password for the current session (recovery link or signed-in staff). */
export async function updatePassword(password: string): Promise<AuthResult> {
  if (password.length < MIN_PASSWORD) return { ok: false, error: "short" };
  if (!hasSupabase) return { ok: false, error: "unavailable" };
  try {
    const { createClient } = await import("@/lib/supabase/server");
    const sb = await createClient();
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return { ok: false, error: "session" };
    const { error } = await sb.auth.updateUser({ password });
    if (error) {
      if (error.code === "weak_password") return { ok: false, error: "weak" };
      if (error.code === "same_password") return { ok: false, error: "same" };
      if (error.code === "session_not_found" || error.code === "not_authenticated" || error.name === "AuthSessionMissingError" || error.status === 401 || /session/i.test(error.message)) return { ok: false, error: "session" };
      if (error.status === 429) return { ok: false, error: "rate_limit" };
      if (isNetwork(error)) return { ok: false, error: "network" };
      return { ok: false, error: "weak" };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "network" };
  }
}
