import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireStaff } from "@/lib/admin/auth";
import { getRepo } from "@/lib/repo";
import { LeadsTable } from "@/components/admin/leads-table";
import { PageHeader, PageBody } from "@/components/admin/shell/page-header";

export const metadata = { robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminLeads({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireStaff(locale);
  const t = await getTranslations("admin.leadsPage");
  const leads = await (await getRepo()).listLeads();
  return (
    <>
      <PageHeader title={t("title")} subtitle={t("about")} />
      <PageBody><LeadsTable leads={leads} /></PageBody>
    </>
  );
}
