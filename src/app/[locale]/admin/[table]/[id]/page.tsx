import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ExternalLink } from "lucide-react";
import { requireStaff } from "@/lib/admin/auth";
import { TABLES } from "@/lib/admin/specs";
import { adminText } from "@/lib/admin/labels";
import { countRows, getRow, listRefOptions } from "@/lib/admin/data";
import { getRequirements } from "@/lib/admin/actions";
import { hasSupabase } from "@/lib/supabase/env";
import { tx } from "@/lib/utils";
import { RecordForm } from "@/components/admin/record-form";
import { ContentLangBar, ContentLangProvider } from "@/components/admin/editor/content-lang";
import { LANG_COOKIE } from "@/lib/admin/lang-cookie";

import { isTranslateEnabled } from "@/lib/admin/translate";
import { RequirementsEditor } from "@/components/admin/editor/requirements-editor";
import { PageBody, PageHeader } from "@/components/admin/shell/page-header";
import { navKey } from "@/components/admin/shell/nav-config";

export const dynamic = "force-dynamic";

const PUBLIC_PATH: Record<string, (row: Record<string, unknown>) => string | null> = {
  universities: (r) => `/universities/${r.slug}`,
  districts: (r) => `/districts/${r.slug}`,
  services: (r) => `/services/${r.slug}`,
  stories: (r) => `/stories/${r.slug}`,
  posts: (r) => `/blog/${r.slug}`,
  faqs: () => "/faq",
};

export default async function AdminRecordPage({ params }: { params: Promise<{ locale: string; table: string; id: string }> }) {
  const { locale, table, id: rawId } = await params;
  setRequestLocale(locale);
  await requireStaff(locale);
  const t = await getTranslations("admin");
  const te = await getTranslations("admin.editor");
  const root = await getTranslations();
  const A = adminText(root, table);
  const spec = TABLES[table];
  if (!spec) notFound();
  const id = decodeURIComponent(rawId);
  const isNew = id === "new";
  if (isNew && !spec.canCreate) notFound();

  // A new record starts with only the fields that have a real starting value; untouched fields are
  // left out of the insert so column defaults apply. New list positions go to the end.
  let row: Record<string, unknown> | null;
  if (isNew) {
    row = Object.fromEntries(spec.fields.filter((f) => (f.type === "boolean" && f.key !== "moh_approved") || f.key === "status").map((f) => [f.key, f.type === "boolean" ? false : "published"]));
    if (spec.fields.some((f) => f.position)) row.order = (await countRows(table)) + 1;
  } else row = await getRow(table, id);
  if (!row) notFound();

  const refOptions = await listRefOptions(spec, locale);
  const titleValue = row[spec.titleField];
  let title: string;
  if (isNew) title = t("newRecord", { name: A.singular() });
  else if (table === "site_settings") title = root.has(`admin.settingsForm.keys.${id}`) ? root(`admin.settingsForm.keys.${id}`) : id;
  else if (table === "rankings") {
    const uni = refOptions.university_id?.find((o) => o.value === row.university_id)?.label ?? "";
    title = [uni, A.option(spec.fields.find((f) => f.key === "source")!, String(row.source ?? "")), row.year ? String(row.year) : ""].filter(Boolean).join(" · ");
  } else if (titleValue && typeof titleValue === "object") title = tx(titleValue as never, locale);
  else title = refOptions[spec.titleField]?.find((o) => o.value === titleValue)?.label ?? String(titleValue ?? "");

  const publicHref = !isNew && PUBLIC_PATH[table] ? PUBLIC_PATH[table](row) : null;
  const status = !isNew && typeof row.status === "string" ? row.status : null;
  const requirements = table === "universities" && !isNew ? await getRequirements(id) : [];

  const hasBilingual = spec.fields.some((f) => ["i18n", "i18n-long", "i18n-md", "i18n-list", "steps"].includes(f.type)) || id === "address" || table === "universities";
  const translateEnabled = await isTranslateEnabled();
  const savedLang = (await cookies()).get(LANG_COOKIE)?.value === "en" ? "en" : "fa";

  return (
    <ContentLangProvider translateEnabled={translateEnabled} initialLang={savedLang}>
      <PageHeader
        sub={hasBilingual ? <ContentLangBar /> : undefined}
        title={title}
        back={{ href: `/admin/${table}`, label: root(`admin.nav.${navKey(table)}` as never) }}
        actions={publicHref ? (
          <Link href={publicHref as never} target="_blank" className="adm-btn adm-btn-plain"><ExternalLink className="size-4" />{te("viewOnSite")}</Link>
        ) : undefined}
      />
      <PageBody>
        {status && (
          <div className="-mt-3"><span className={`adm-pill ${status === "published" ? "adm-pill-green" : "adm-pill-amber"}`}>{status === "published" ? te("live") : te("draft")}</span></div>
        )}
        <RecordForm
          table={table}
          spec={spec}
          initial={row}
          refOptions={refOptions}
          isNew={isNew}
          readOnly={!hasSupabase}
          slots={table === "universities" ? { docs: <RequirementsEditor universityId={id} initial={requirements} readOnly={!hasSupabase} /> } : undefined}
        />
      </PageBody>
    </ContentLangProvider>
  );
}
