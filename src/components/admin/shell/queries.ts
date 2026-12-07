import "server-only";
import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasSupabase } from "@/lib/supabase/env";

/** Cheap head-only count of leads still marked "new" (0 without a database). */
export const countNewLeads = cache(async (): Promise<number> => {
  if (!hasSupabase) return 0;
  const admin = createAdminClient();
  if (!admin) return 0;
  const { count } = await admin.from("leads").select("id", { count: "exact", head: true }).eq("status", "new");
  return count ?? 0;
});

export interface LeadPreview { id: string; name: string; phone: string; desired_major: string | null; created_at: string }

/** Dashboard "needs you" strip: the 5 newest un-handled leads (small column set) — not the whole leads table. */
export async function recentNewLeads(): Promise<LeadPreview[]> {
  if (!hasSupabase) return [];
  const admin = createAdminClient();
  if (!admin) return [];
  const { data } = await admin.from("leads").select("id,name,phone,desired_major,created_at").eq("status", "new").order("created_at", { ascending: false }).limit(5);
  return (data ?? []) as LeadPreview[];
}
