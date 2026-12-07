"use server";

import { revalidatePath } from "next/cache";
import { getStaff } from "./auth";
import { TABLES, type TableSpec } from "./specs";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasSupabase } from "@/lib/supabase/env";
import { slugify } from "@/lib/utils";
import { requirements as seedRequirements } from "@/data/seed/requirements";
import type { AdmissionRequirement, ProgramLevel } from "@/lib/types";

/**
 * `error` is always a code, never prose: the action runs on the server with no reliable request
 * locale for a *returned* string, so the editor translates the code (see `admin.editor.err.*`).
 * `detail` carries the raw Postgres text for debugging. `id` is set when a record was saved.
 */
export type ActionResult = { ok: true; id?: string } | { ok: false; error: string; detail?: string };

/** Turn raw Postgres errors into a code an editor can act on. */
function describe(error: { code?: string; message: string; details?: string | null }): ActionResult {
  if (error.code === "23503") return { ok: false, error: "fk_missing", detail: error.message };
  if (error.code === "23505") return { ok: false, error: "duplicate", detail: error.message };
  // A column the code knows about but the live database does not have yet (migration not run).
  if (error.code === "42703" || error.code === "PGRST204" || /could not find the .* column/i.test(error.message)) return { ok: false, error: "needs_migration", detail: error.message };
  // Permission / expired-session problems surface as RLS (42501) or JWT errors.
  if (error.code === "42501" || error.code?.startsWith("PGRST3") || /jwt|permission denied|row-level security/i.test(error.message)) return { ok: false, error: "forbidden", detail: error.message };
  // Supabase unreachable (fetch failed / DNS / reset) or the statement timed out.
  if (error.code === "57014" || /timeout|timed out/i.test(error.message)) return { ok: false, error: "timeout", detail: error.message };
  if (/fetch failed|network|ECONN|ENOTFOUND|EAI_AGAIN/i.test(error.message)) return { ok: false, error: "network", detail: error.message };
  return { ok: false, error: "db_error", detail: error.message };
}

function revalidateAll() {
  // Content changes affect many pages; revalidate both locale roots.
  revalidatePath("/", "layout");
  revalidatePath("/sitemap.xml");
}

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;
type Dict = Record<string, unknown>;

/**
 * Rows ordered by an `order` column are positioned by an editor, so two rows can end up sharing one
 * slot. After every save the whole table is renumbered 1..n — the just-saved row wins its slot,
 * everyone else keeps their relative position — so the position chosen is the position taken.
 */
async function resequence(admin: Admin, spec: TableSpec, saved: Dict) {
  const savedId = String(saved[spec.idField]);
  // `order` is a reserved word, hence the quoting; read back as plain rows.
  const { data, error } = await admin.from(spec.table).select(`${spec.idField},"order"`);
  if (error || !data) return;
  const rows = (data as unknown as Dict[]).map((r) => ({
    id: String(r[spec.idField]),
    order: typeof r.order === "number" ? r.order : Number.MAX_SAFE_INTEGER,
  }));
  rows.sort((a, b) => a.order - b.order || (a.id === savedId ? -1 : b.id === savedId ? 1 : 0));
  const moved = rows.map((r, i) => ({ ...r, next: i + 1 })).filter((r) => r.next !== r.order);
  await Promise.all(moved.map((r) => admin.from(spec.table).update({ order: r.next }).eq(spec.idField, r.id)));
}

const token = () => Math.random().toString(36).slice(2, 8);
const en = (v: unknown): string => (v && typeof v === "object" ? String((v as Dict).en ?? "") : typeof v === "string" ? v : "");

/** Readable base for a new record's slug: the English name/title, else a short random token. */
function slugBase(table: string, r: Dict): string {
  const src = table === "stories" ? r.student_name : table === "faqs" ? r.question : (r.name ?? r.title);
  return slugify(en(src)) || token();
}

/** `base`, or `base-2`, `base-3`… — whichever is free in `column` (optionally within one university). */
async function freeValue(admin: Admin, table: string, column: string, base: string, scope?: [string, string]): Promise<string> {
  let q = admin.from(table).select(column).like(column, `${base}%`);
  if (scope) q = q.eq(scope[0], scope[1]);
  const { data } = await q.limit(500);
  const taken = new Set(((data ?? []) as unknown as Dict[]).map((r) => String(r[column])));
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
}

/** Fill in id (and slug) for a brand-new record. Editors are never asked for either. */
async function withIdentity(admin: Admin, spec: TableSpec, record: Dict): Promise<Dict> {
  const prefix = spec.idPrefix ?? "";
  const hasSlug = spec.fields.some((f) => f.key === "slug");
  const out: Dict = { ...record };
  if (spec.table === "programs") {
    const uniSlug = String(record.university_id ?? "").replace(/^uni-/, "");
    const lang = String(record.language ?? "");
    const base = `${slugBase("programs", record)}${lang ? `-${lang}` : ""}`;
    const slug = await freeValue(admin, "programs", "slug", base, ["university_id", String(record.university_id)]);
    out.slug = slug;
    out.id = await freeValue(admin, "programs", "id", `${prefix}${uniSlug}-${slug}`);
  } else if (hasSlug) {
    const slug = await freeValue(admin, spec.table, "slug", slugBase(spec.table, record));
    out.slug = slug;
    out.id = await freeValue(admin, spec.table, "id", `${prefix}${slug}`);
  } else {
    const natural = spec.table === "scholarships" || spec.table === "faqs" ? slugify(en(record.title ?? record.question)) : "";
    out.id = await freeValue(admin, spec.table, "id", `${prefix}${natural || token()}`);
  }
  return out;
}

/**
 * Save one record. `create: true` inserts a new row and derives id/slug on the server; otherwise the
 * row is updated in place and id/slug are never touched (public URLs stay stable). The editor sends
 * only the fields that changed, so a column that does not exist yet is never mentioned.
 */
export async function saveRecord(table: string, record: Record<string, unknown>, opts?: { create?: boolean }): Promise<ActionResult> {
  const staff = await getStaff();
  if (!staff) return { ok: false, error: "unauthorized" };
  if (!hasSupabase) return { ok: false, error: "no_db" };
  const spec = TABLES[table];
  if (!spec) return { ok: false, error: "unknown_table" };
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "no_service_role" };
  const allowed = new Set(spec.fields.map((f) => f.key));
  const clean: Dict = Object.fromEntries(Object.entries(record).filter(([k, v]) => allowed.has(k) && v !== undefined));

  if (opts?.create) {
    const empty = (f: { key: string; type: string }) => {
      const v = clean[f.key];
      if (v === null || v === undefined || v === "") return true;
      return f.type === "i18n" || f.type === "i18n-long" ? !(en(v) || String((v as Dict).fa ?? "")) : false;
    };
    if (spec.fields.some((f) => f.required && !f.auto && empty(f))) return { ok: false, error: "required" };
    delete clean.id;
    delete clean.slug;
    const row = await withIdentity(admin, spec, clean);
    const { error } = await admin.from(spec.table).insert(row);
    if (error) return describe(error);
    if (spec.fields.some((f) => f.key === "order")) await resequence(admin, spec, row);
    revalidateAll();
    return { ok: true, id: String(row[spec.idField]) };
  }

  const id = clean[spec.idField];
  if (id === undefined || id === null) return { ok: false, error: "db_error", detail: "missing id" };
  delete clean.slug; // public URLs must not move
  const patch = Object.fromEntries(Object.entries(clean).filter(([k]) => k !== spec.idField));
  if (Object.keys(patch).length) {
    const { error } = await admin.from(spec.table).update(patch).eq(spec.idField, String(id));
    if (error) return describe(error);
  }
  if ("order" in patch) await resequence(admin, spec, clean);
  revalidateAll();
  return { ok: true, id: String(id) };
}

export async function deleteRecord(table: string, id: string): Promise<ActionResult> {
  // Any signed-in staff member may delete; the editor asks "are you sure?" first.
  const staff = await getStaff();
  if (!staff) return { ok: false, error: "unauthorized" };
  if (!hasSupabase) return { ok: false, error: "no_db" };
  const spec = TABLES[table];
  if (!spec) return { ok: false, error: "unknown_table" };
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "no_service_role" };
  const { error } = await admin.from(spec.table).delete().eq(spec.idField, id);
  if (error) return describe(error);
  revalidateAll();
  return { ok: true };
}

/* ───────────── list-page quick actions ───────────── */

/** Fields a list row may flip or move in one tap: booleans, the published/draft switch and list positions. */
function quickField(spec: TableSpec, field: string, value: unknown): boolean {
  const f = spec.fields.find((x) => x.key === field);
  if (!f || f.readOnly) return false;
  if (f.type === "boolean") return typeof value === "boolean";
  if (f.type === "select" && f.switch) return value === "published" || value === "draft";
  if (f.type === "number" && f.position) return typeof value === "number" && Number.isFinite(value) && value >= 1;
  return false;
}

async function listGate(table: string): Promise<{ spec: TableSpec; admin: Admin } | ActionResult> {
  const staff = await getStaff();
  if (!staff) return { ok: false, error: "unauthorized" };
  if (!hasSupabase) return { ok: false, error: "no_db" };
  const spec = TABLES[table];
  if (!spec) return { ok: false, error: "unknown_table" };
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "no_service_role" };
  return { spec, admin };
}

/** Set one boolean / status / position field on one row. */
export async function setField(table: string, id: string, field: string, value: boolean | string | number): Promise<ActionResult> {
  const g = await listGate(table);
  if ("ok" in g) return g;
  if (!quickField(g.spec, field, value)) return { ok: false, error: "db_error", detail: "field not switchable" };
  const { error } = await g.admin.from(g.spec.table).update({ [field]: value }).eq(g.spec.idField, id);
  if (error) return describe(error);
  if (field === "order") await resequence(g.admin, g.spec, { [g.spec.idField]: id });
  revalidateAll();
  return { ok: true, id };
}

/** Same as `setField`, for many rows at once. */
export async function bulkSetField(table: string, ids: string[], field: string, value: boolean | string): Promise<ActionResult> {
  const g = await listGate(table);
  if ("ok" in g) return g;
  if (field === "order" || !quickField(g.spec, field, value) || ids.length === 0 || ids.length > 500) return { ok: false, error: "db_error", detail: "bad bulk request" };
  const { error } = await g.admin.from(g.spec.table).update({ [field]: value }).in(g.spec.idField, ids);
  if (error) return describe(error);
  revalidateAll();
  return { ok: true };
}

export async function bulkDelete(table: string, ids: string[]): Promise<ActionResult> {
  const g = await listGate(table);
  if ("ok" in g) return g;
  if (ids.length === 0 || ids.length > 500) return { ok: false, error: "db_error", detail: "bad bulk request" };
  const { error } = await g.admin.from(g.spec.table).delete().in(g.spec.idField, ids);
  if (error) return describe(error);
  revalidateAll();
  return { ok: true };
}

/**
 * Copy a row as a draft through the normal create path (fresh id/slug). Names get a "(copy)" suffix:
 * i18n objects per language, plain text with `copyLabel`. Not offered for rankings / site_settings.
 */
export async function duplicateRecord(table: string, id: string, copyLabel = " (copy)"): Promise<ActionResult> {
  if (table === "rankings" || table === "site_settings") return { ok: false, error: "unknown_table" };
  const g = await listGate(table);
  if ("ok" in g) return g;
  const { data, error } = await g.admin.from(g.spec.table).select("*").eq(g.spec.idField, id).maybeSingle();
  if (error) return describe(error);
  if (!data) return { ok: false, error: "db_error", detail: "row not found" };
  const src = data as Dict;
  const copy: Dict = {};
  for (const f of g.spec.fields) if (!f.auto && src[f.key] !== undefined) copy[f.key] = src[f.key];
  const tf = g.spec.fields.find((f) => f.key === g.spec.titleField);
  const tv = copy[g.spec.titleField];
  if (tf?.type === "i18n" && tv && typeof tv === "object") {
    const o = tv as Dict;
    copy[g.spec.titleField] = { ...o, ...(o.fa ? { fa: `${o.fa} (کپی)` } : {}), ...(o.en ? { en: `${o.en} (copy)` } : {}) };
  } else if (tf?.type === "text" && typeof tv === "string") copy[g.spec.titleField] = tv + copyLabel;
  if (g.spec.fields.some((f) => f.key === "status")) copy.status = "draft";
  if (g.spec.fields.some((f) => f.key === "is_featured")) copy.is_featured = false;
  if (g.spec.fields.some((f) => f.key === "order")) copy.order = 100000;
  return saveRecord(table, copy, { create: true });
}

export async function updateLeadStatus(id: string, status: "new" | "contacted" | "closed"): Promise<ActionResult> {
  const staff = await getStaff();
  if (!staff) return { ok: false, error: "unauthorized" };
  if (!hasSupabase) return { ok: false, error: "no_db" };
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "no_service_role" };
  const { error } = await admin.from("leads").update({ status }).eq("id", id);
  if (error) return describe(error);
  revalidatePath("/admin/leads");
  return { ok: true };
}

export async function signOut(): Promise<void> {
  const { createClient } = await import("@/lib/supabase/server");
  const sb = await createClient();
  try { await sb.auth.signOut(); } catch { /* cookies are cleared client-side by the redirect to login anyway */ }
}

/* ───────────── admission documents (per university + level) ───────────── */

/** Requirement rows of one university, in level order. In seed mode they come from the seed data. */
export async function getRequirements(universityId: string): Promise<AdmissionRequirement[]> {
  const staff = await getStaff();
  if (!staff) return [];
  const order: ProgramLevel[] = ["associate", "bachelor", "master", "phd"];
  let rows: AdmissionRequirement[];
  if (!hasSupabase) rows = seedRequirements.filter((r) => r.university_id === universityId);
  else {
    const admin = createAdminClient();
    if (!admin) return [];
    const { data } = await admin.from("admission_requirements").select("*").eq("university_id", universityId);
    rows = (data ?? []) as AdmissionRequirement[];
  }
  return [...rows].sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level));
}

/** Upsert one (university, level) requirement row. An existing row keeps its id. */
export async function saveRequirement(row: Omit<AdmissionRequirement, "id"> & { id?: string }): Promise<ActionResult> {
  const staff = await getStaff();
  if (!staff) return { ok: false, error: "unauthorized" };
  if (!hasSupabase) return { ok: false, error: "no_db" };
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "no_service_role" };
  const { data: existing } = await admin.from("admission_requirements").select("id").eq("university_id", row.university_id).eq("level", row.level).maybeSingle();
  const id = (existing as { id?: string } | null)?.id ?? `req-${row.university_id.replace(/^uni-/, "")}-${row.level}`;
  const { error } = await admin.from("admission_requirements").upsert(
    { id, university_id: row.university_id, level: row.level, documents: row.documents, exams: row.exams, deadlines: row.deadlines, notes: row.notes ?? null },
    { onConflict: "university_id,level" },
  );
  if (error) return describe(error);
  revalidateAll();
  return { ok: true, id };
}
