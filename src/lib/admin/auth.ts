import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { hasSupabase } from "@/lib/supabase/env";

export interface StaffSession {
  userId: string;
  email: string;
  role: "admin" | "editor";
}

/** Resolve the signed-in staff member or null (memoised per request: layout + page + actions share one lookup). In no-DB mode returns a demo read-only session. */
export const getStaff = cache(async (): Promise<StaffSession | null> => {
  if (!hasSupabase) return { userId: "demo", email: "demo@eduways.local", role: "editor" };
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;
  const { data: profile } = await sb.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (!profile) return null;
  return { userId: user.id, email: user.email ?? "", role: profile.role };
});

export async function requireStaff(locale: string): Promise<StaffSession> {
  const s = await getStaff();
  if (!s) redirect(`${locale === "fa" ? "" : `/${locale}`}/admin/login`);
  return s;
}
