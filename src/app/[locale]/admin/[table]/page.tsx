import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Plus } from "lucide-react";
import { requireStaff } from "@/lib/admin/auth";
import { TABLES } from "@/lib/admin/specs";
import { adminText } from "@/lib/admin/labels";
import { listRowsLite, listColumns } from "@/lib/admin/data";
import { createMoney } from "@/lib/money";
import { isMohCategory } from "@/lib/moh";
import { formatNumber, formatDate, tx } from "@/lib/utils";
import { RecordList } from "@/components/admin/record-list";
import type { ListItem, ListConfig, Opt } from "@/components/admin/list/types";
import { PageHeader, PageBody } from "@/components/admin/shell/page-header";
import { navKey } from "@/components/admin/shell/nav-config";

export const dynamic = "force-dynamic";

type Row = Record<string, unknown>;
const hasText = (v: unknown) => typeof v === "string" && v.trim().length > 0;
const i18nHas = (v: unknown, l: "fa" | "en") => Boolean(v && typeof v === "object" && hasText((v as Record<string, unknown>)[l]));
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

/** Extra columns the hover card / sorting read, on top of `listColumns`. Unknown ones are dropped. */
const EXTRA_COLS = ["slug", "order", "published_at", "category_id", "student_count", "founded", "duration_years", "avg_tuition_max", "eduways_discount_pct", "is_featured", "discount_pct", "year", "avg_rent_usd",
  "description", "excerpt", "quote", "answer", "summary", "conditions", "tuition_note", "faculty"];
const DESC_KEYS = ["description", "excerpt", "quote", "summary", "answer", "conditions", "tuition_note"];

const SORTS: Record<string, string[]> = {
  universities: ["name", "tuition", "programs"],
  programs: ["name", "tuition"],
  scholarships: ["name", "discount"],
  rankings: ["year"],
  districts: ["name", "rent"],
  stories: ["name"],
  posts: ["name"],
};
const CHIPS: Record<string, string[]> = {
  universities: ["featured", "moh", "noLogo", "noEnglish"],
  programs: ["noTuition"],
};
const SEARCHABLE_SWITCH_EXCLUDE = new Set(["has_dorm"]);

export default async function AdminTablePage({ params, searchParams }: { params: Promise<{ locale: string; table: string }>; searchParams: Promise<{ flag?: string; view?: string; sort?: string; q?: string }> }) {
  const { locale, table } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  await requireStaff(locale);
  const spec = TABLES[table];
  if (!spec) notFound();
  const root = await getTranslations();
  const t = await getTranslations("admin");
  const tn = await getTranslations("admin.nav");
  const tl = await getTranslations("admin.list");
  const A = adminText(root, table);
  const money = createMoney(root, locale);

  const fieldOf = (k: string) => spec.fields.find((f) => f.key === k);
  const known = new Set(spec.fields.map((f) => f.key));
  const cols = Array.from(new Set([...listColumns(table), ...EXTRA_COLS.filter((c) => known.has(c)), ...(table === "universities" ? ["editorial_score"] : [])]));
  const hasUniRef = Boolean(fieldOf("university_id")) && table !== "universities";
  const hasDistRef = Boolean(fieldOf("district_id"));
  const isUni = table === "universities";

  const [rows, uniRows, distRows, progRows, schRows] = await Promise.all([
    listRowsLite(table, cols),
    hasUniRef ? listRowsLite("universities", ["id", "name", "slug", "moh_approved"]) : Promise.resolve([] as Row[]),
    hasDistRef ? listRowsLite("districts", ["id", "name"]) : Promise.resolve([] as Row[]),
    isUni ? listRowsLite("programs", ["id", "university_id"]) : Promise.resolve([] as Row[]),
    isUni ? listRowsLite("scholarships", ["id", "university_id"]) : Promise.resolve([] as Row[]),
  ]);
  const uniSource = isUni ? rows : uniRows;
  const uniMeta = new Map(uniSource.map((r) => [String(r.id), { name: tx(r.name as never, locale), slug: hasText(r.slug) ? String(r.slug) : String(r.id).replace(/^uni-/, ""), moh: Boolean(r.moh_approved) }]));
  const distNames = new Map(distRows.map((r) => [String(r.id), tx(r.name as never, locale)]));
  const refName = (src: string | undefined, id: unknown) => (src === "universities" ? uniMeta.get(String(id))?.name : src === "districts" ? distNames.get(String(id)) : undefined) ?? "";

  const countBy = (list: Row[]) => { const m = new Map<string, number>(); for (const r of list) { const k = String(r.university_id); m.set(k, (m.get(k) ?? 0) + 1); } return m; };
  const progCount = countBy(progRows);
  const schCount = countBy(schRows);

  const part = (key: string, r: Row): string => {
    const f = fieldOf(key);
    const v = r[key];
    if (!f || v === null || v === undefined || v === "") return "";
    if (f.type === "boolean" || key === "status" || key === spec.idField) return "";
    if (key === "avg_tuition_min") return money.range(r.avg_tuition_min as number, r.avg_tuition_max as number);
    if (key === "avg_tuition_max") return "";
    if (f.type === "ref") return refName(f.ref, v);
    if (f.type === "select") return A.option(f, String(v));
    if (f.type === "date") return formatDate(String(v), locale);
    if (f.type === "tags") return "";
    if (key === "rank_national" || key === "rank_world") return tl(key === "rank_national" ? "rankNational" : "rankWorld", { n: formatNumber(Number(v), locale, { useGrouping: false }) });
    if (f.type === "number") {
      const n = Number(v);
      if (key === "tuition_usd") return `${money.usd(n)} ${tl("perYear")}`;
      if (/tuition|rent|_usd$/.test(key)) return money.usd(n);
      if (key.endsWith("_pct")) return formatNumber(n / 100, locale, { style: "percent", maximumFractionDigits: 0 });
      return formatNumber(n, locale, { useGrouping: false });
    }
    if (typeof v === "object") return "";
    return String(v);
  };

  const statusField = fieldOf("status");
  const switchFields = spec.fields.filter((f) => f.type === "boolean" && !f.hidden && !f.readOnly && !SEARCHABLE_SWITCH_EXCLUDE.has(f.key));
  const siteBase: Record<string, string> = { universities: "/universities/", districts: "/districts/", services: "/services/", stories: "/stories/", posts: "/blog/" };

  const items: ListItem[] = rows.map((r) => {
    const id = String(r[spec.idField]);
    const tv = r[spec.titleField];
    const tf = fieldOf(spec.titleField);
    const title = table === "site_settings" ? (root.has(`admin.settingsForm.keys.${String(tv)}`) ? root(`admin.settingsForm.keys.${String(tv)}`) : String(tv))
      : tf?.type === "ref" ? refName(tf.ref, tv) : typeof tv === "object" && tv ? tx(tv as never, locale) : String(tv ?? "");

    let parts = spec.listFields.filter((k) => k !== spec.titleField && !fieldOf(k)?.iconPicker && !fieldOf(k)?.position).map((k) => part(k, r)).filter(Boolean);
    if (table === "site_settings" && parts.length === 0) { const sv = r.value; if (typeof sv === "string" || typeof sv === "number") parts.push(String(sv)); else if (sv && typeof sv === "object" && !Array.isArray(sv) && ("fa" in sv || "en" in sv)) parts.push(tx(sv as never, locale)); }
    const pc = isUni ? progCount.get(id) ?? 0 : 0;
    const sc = isUni ? schCount.get(id) ?? 0 : 0;
    if (isUni) {
      parts = [part("type", r), part("avg_tuition_min", r), refName("districts", r.district_id), pc ? tl("programsCount", { count: formatNumber(pc, locale) }) : "", sc ? tl("scholarshipsCount", { count: formatNumber(sc, locale) }) : ""].filter(Boolean);
    }

    const on: Record<string, boolean> = {};
    if (statusField) on.status = r.status !== "draft";
    for (const f of switchFields) on[f.key] = Boolean(r[f.key]);

    const flags: string[] = [];
    if (isUni) {
      if (!hasText(r.logo_url)) flags.push("noLogo");
      if (!i18nHas(r.description, "en")) flags.push("noEnglish");
    }
    if (table === "programs" && r.tuition_usd == null) flags.push("noTuition");

    const stats = spec.listFields.filter((k) => k !== spec.titleField && k !== "avg_tuition_max" && table !== "site_settings").map((k) => {
      const f = fieldOf(k);
      const value = part(k, r);
      return f && value ? { label: k === "avg_tuition_min" ? tl("statTuition") : A.field(f), value } : null;
    }).filter((s): s is { label: string; value: string } => Boolean(s));
    if (isUni) {
      stats.push({ label: tl("statPrograms"), value: formatNumber(pc, locale) }, { label: tl("statScholarships"), value: formatNumber(sc, locale) });
      const students = num(r.student_count);
      if (students != null) stats.push({ label: A.field(fieldOf("student_count")!), value: formatNumber(students, locale) });
      const disc = num(r.eduways_discount_pct);
      if (disc) stats.push({ label: A.field(fieldOf("eduways_discount_pct")!), value: formatNumber(disc / 100, locale, { style: "percent", maximumFractionDigits: 0 }) });
    }
    if (table === "programs") {
      const years = num(r.duration_years);
      if (years != null) stats.push({ label: A.field(fieldOf("duration_years")!), value: `${formatNumber(years, locale)} ${t("units.years")}` });
    }

    const descKey = DESC_KEYS.find((k) => r[k] && (typeof r[k] === "string" || typeof r[k] === "object"));
    const desc = descKey ? tx(r[descKey] as never, locale).replace(/[#*_>`]/g, "").replace(/\s+/g, " ").trim().slice(0, 200) : undefined;

    const slug = hasText(r.slug) ? String(r.slug) : "";
    let site: string | undefined;
    if (table === "universities") site = slug ? `/universities/${slug}` : undefined;
    else if (table === "programs" || table === "scholarships") { const u = uniMeta.get(String(r.university_id)); site = u ? `/universities/${u.slug}` : undefined; }
    else if (table === "faqs") site = "/faq";
    else if (table === "rankings") site = "/rankings";
    else if (siteBase[table] && slug) site = `${siteBase[table]}${slug}`;
    if (on.status === false) site = undefined;

    const image = [r.logo_url, r.cover_url, r.photo_url].find(hasText) as string | undefined;
    const tuitionKey = isUni ? num(r.avg_tuition_min) : num(r.tuition_usd);
    const sort: Record<string, number> = {};
    if (tuitionKey != null) sort.tuition = tuitionKey;
    if (isUni) sort.programs = pc;
    if (num(r.discount_pct) != null) sort.discount = num(r.discount_pct)!;
    if (num(r.year) != null) sort.year = num(r.year)!;
    if (num(r.avg_rent_usd) != null) sort.rent = num(r.avg_rent_usd)!;

    return {
      id, title: title || tl("untitled"), subtitle: parts.length ? parts.slice(0, isUni ? 5 : 3).join(" · ") : (desc ?? "").slice(0, 120), image, logo: hasText(r.logo_url), icon: spec.fields.some((f) => f.iconPicker) ? String(r[spec.fields.find((f) => f.iconPicker)!.key] ?? "") || undefined : undefined,
      university: hasUniRef ? String(r.university_id ?? "") : undefined,
      level: fieldOf("level") ? String(r.level ?? "") : undefined, flags, on, desc, stats, siteHref: site, sort,
      order: num(r.order),
      moh: table === "programs" && isMohCategory(r.category_id as string) ? (uniMeta.get(String(r.university_id))?.moh ? "yes" : "no") : undefined,
    } satisfies ListItem;
  });

  const usedUnis = new Set(items.map((i) => i.university).filter(Boolean));
  const universities: Opt[] = hasUniRef
    ? [...uniMeta].filter(([id]) => usedUnis.has(id)).map(([value, u]) => ({ value, label: u.name })).sort((a, b) => a.label.localeCompare(b.label, locale))
    : [];
  const lf = fieldOf("level");
  const levels: Opt[] = lf && table === "programs" ? (lf.options ?? []).map((v) => ({ value: v, label: A.option(lf, v) })) : [];
  const createLabel = spec.canCreate ? t("newRecord", { name: A.singular() }) : undefined;

  const config: ListConfig = {
    switches: switchFields.map((f) => ({ key: f.key, label: A.field(f) })),
    hasStatus: Boolean(statusField),
    canDuplicate: Boolean(spec.canCreate) && table !== "rankings" && table !== "site_settings",
    ordered: spec.fields.some((f) => f.key === "order" && f.position),
    sorts: SORTS[table] ?? [],
    chips: CHIPS[table] ?? [],
    initial: { view: sp.view ?? sp.flag, sort: sp.sort, q: sp.q },
  };

  return (
    <>
      <PageHeader
        title={tn(navKey(table) as never)}
        subtitle={tl.has(`about.${table}` as never) ? tl(`about.${table}` as never) : undefined}
        actions={createLabel && <Link href={`/admin/${table}/new` as never} className="adm-btn adm-btn-primary"><Plus className="size-4" />{createLabel}</Link>}
      />
      <PageBody>
        <RecordList table={table} items={items} universities={universities} levels={levels} config={config} createLabel={createLabel} />
      </PageBody>
    </>
  );
}
