import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasSupabase } from "@/lib/supabase/env";
import { TABLES, type RefOption, type RefSource, type TableSpec } from "./specs";
import { tx } from "@/lib/utils";
import { categories } from "@/data/seed/categories";
import { districts } from "@/data/seed/districts";
import { universities } from "@/data/seed/universities";
import { programs } from "@/data/seed/programs";
import { scholarships, rankings } from "@/data/seed/scholarships";
import { services, stories, posts, faqs, siteSettings } from "@/data/seed/content";

type Row = Record<string, unknown>;

const SEED: Record<string, Row[]> = {
  categories: categories as unknown as Row[],
  districts: districts as unknown as Row[],
  universities: universities as unknown as Row[],
  programs: programs as unknown as Row[],
  scholarships: scholarships as unknown as Row[],
  rankings: rankings as unknown as Row[],
  services: services as unknown as Row[],
  stories: stories as unknown as Row[],
  posts: posts as unknown as Row[],
  faqs: faqs as unknown as Row[],
  site_settings: Object.entries(siteSettings).map(([key, value]) => ({ key, value })),
};

/** A database call failed (not "no rows"): the route's error boundary shows a calm retry screen instead of an empty list. */
export class AdminDataError extends Error {
  constructor(message: string, readonly code?: string) { super(message); this.name = "AdminDataError"; }
}

export async function listRows(table: string): Promise<Row[]> {
  const spec = TABLES[table];
  if (!spec) return [];
  if (!hasSupabase) return SEED[table] ?? [];
  const admin = createAdminClient();
  if (!admin) return [];
  let q = admin.from(spec.table).select("*");
  if (spec.orderBy) q = q.order(spec.orderBy, { ascending: Boolean(spec.orderAsc) });
  const { data, error } = await q.limit(2000);
  if (error) throw new AdminDataError(error.message, error.code);
  return (data ?? []) as Row[];
}

/**
 * Columns a list view actually reads: id, title, list subtitle parts, status, image + filter fields.
 * Skips the heavy ones (post bodies, program content, i18n-md…) that `select("*")` would ship.
 */
export function listColumns(table: string): string[] {
  const spec = TABLES[table];
  if (!spec) return [];
  const known = new Set(spec.fields.map((f) => f.key));
  const want = [spec.idField, spec.titleField, ...spec.listFields, "status", "university_id", "level", "logo_url", "cover_url", "photo_url", "district_id", "moh_approved", "tuition_usd", "value", spec.orderBy ?? ""];
  if (table === "universities") want.push("description"); // only to flag a missing English text
  return Array.from(new Set(want.filter((k) => k && (k === spec.idField || known.has(k)))));
}

/** Like `listRows`, but only `cols` (default: `listColumns`). Falls back to `*` if a column is not in the live DB yet. */
export async function listRowsLite(table: string, cols?: string[]): Promise<Row[]> {
  const spec = TABLES[table];
  if (!spec) return [];
  if (!hasSupabase) return SEED[table] ?? [];
  const admin = createAdminClient();
  if (!admin) return [];
  const select = (cols ?? listColumns(table)).map((c) => (c === "order" ? '"order"' : c)).join(",");
  const run = (sel: string) => {
    let q = admin.from(spec.table).select(sel);
    if (spec.orderBy) q = q.order(spec.orderBy, { ascending: Boolean(spec.orderAsc) });
    return q.limit(2000);
  };
  let { data, error } = await run(select);
  if (error && (error.code === "42703" || error.code === "PGRST204" || /column/i.test(error.message))) ({ data, error } = await run("*"));
  if (error) throw new AdminDataError(error.message, error.code);
  return (data ?? []) as unknown as Row[];
}

/** Head-only row count (no payload). */
export async function countRows(table: string, filter?: (q: any) => any): Promise<number> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const spec = TABLES[table];
  if (!spec) return 0;
  if (!hasSupabase) return (SEED[table] ?? []).length;
  const admin = createAdminClient();
  if (!admin) return 0;
  let q = admin.from(spec.table).select(spec.idField, { count: "exact", head: true });
  if (filter) q = filter(q);
  const { count, error } = await q;
  if (error) throw new AdminDataError(error.message, error.code);
  return count ?? 0;
}

const hasText = (v: unknown) => typeof v === "string" && v.trim().length > 0;
const i18nHas = (v: unknown, l: "fa" | "en") => Boolean(v && typeof v === "object" && hasText((v as Row)[l]));

export interface DashboardStats {
  counts: Record<string, number>;
  noLogo: number; noEnglish: number; noTuition: number; drafts: number; moh: number;
}

/** Everything the dashboard shows, from head counts plus one small universities read (no full-table downloads). */
export async function getDashboardStats(tables: string[]): Promise<DashboardStats> {
  const draftTables = ["universities", "posts", "stories"];
  const [counts, unis, noTuition, draftCounts] = await Promise.all([
    Promise.all(tables.map((k) => countRows(k))),
    listRowsLite("universities", ["id", "logo_url", "description", "moh_approved", "status"]),
    hasSupabase ? countRows("programs", (q) => q.is("tuition_usd", null)) : Promise.resolve((SEED.programs ?? []).filter((p) => p.tuition_usd == null).length),
    Promise.all(draftTables.map((k) => (hasSupabase ? countRows(k, (q) => q.eq("status", "draft")) : Promise.resolve((SEED[k] ?? []).filter((r) => r.status === "draft").length)))),
  ]);
  return {
    counts: Object.fromEntries(tables.map((k, i) => [k, counts[i]])),
    noLogo: unis.filter((u) => !hasText(u.logo_url)).length,
    noEnglish: unis.filter((u) => !i18nHas(u.description, "en")).length,
    noTuition,
    drafts: draftCounts.reduce((a, b) => a + b, 0),
    moh: unis.filter((u) => Boolean(u.moh_approved)).length,
  };
}

export async function getRow(table: string, id: string): Promise<Row | null> {
  const spec = TABLES[table];
  if (!spec) return null;
  if (!hasSupabase) return (SEED[table] ?? []).find((r) => String(r[spec.idField]) === id) ?? null;
  const admin = createAdminClient();
  if (!admin) return null;
  const { data, error } = await admin.from(spec.table).select("*").eq(spec.idField, id).maybeSingle();
  if (error) throw new AdminDataError(error.message, error.code);
  return (data as Row) ?? null;
}

/* ───────────── reference pickers ───────────── */

const REF_SOURCES: Record<RefSource, { table: string; idField: string; titleField: string }> = {
  districts: { table: "districts", idField: "id", titleField: "name" },
  universities: { table: "universities", idField: "id", titleField: "name" },
  categories: { table: "categories", idField: "id", titleField: "name" },
};

/**
 * Options for every `ref` field of a spec, keyed by field key — so the form offers
 * existing rows instead of a free-text id that can break a foreign key.
 */
export async function listRefOptions(spec: TableSpec, locale: string): Promise<Record<string, RefOption[]>> {
  const sources = Array.from(new Set(spec.fields.filter((f) => f.type === "ref" && f.ref).map((f) => f.ref as RefSource)));
  const bySource: Partial<Record<RefSource, RefOption[]>> = {};
  await Promise.all(sources.map(async (src) => {
    const cfg = REF_SOURCES[src];
    let rows: Row[];
    if (!hasSupabase) rows = SEED[cfg.table] ?? [];
    else {
      const admin = createAdminClient();
      const { data, error } = admin ? await admin.from(cfg.table).select(`${cfg.idField},${cfg.titleField}`).limit(2000) : { data: null, error: null };
      if (error) throw new AdminDataError(error.message, error.code);
      rows = (data ?? []) as unknown as Row[];
    }
    bySource[src] = rows
      .map((r) => ({ value: String(r[cfg.idField]), label: tx(r[cfg.titleField] as never, locale) || String(r[cfg.idField]) }))
      .sort((a, b) => a.label.localeCompare(b.label, locale));
  }));
  return Object.fromEntries(spec.fields.filter((f) => f.type === "ref" && f.ref).map((f) => [f.key, bySource[f.ref as RefSource] ?? []]));
}
