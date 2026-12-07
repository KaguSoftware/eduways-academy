import { getTranslations, setRequestLocale } from "next-intl/server";
import { Info } from "lucide-react";
import { getStaff } from "@/lib/admin/auth";
import { hasSupabase } from "@/lib/supabase/env";
import { AdminSidebar } from "@/components/admin/sidebar";
import { AdminToaster } from "@/components/admin/toast";
import { ConnectionBanner } from "@/components/admin/shell/connection-banner";
import { countNewLeads } from "@/components/admin/shell/queries";
import "./admin.css";

export const metadata = { robots: { index: false, follow: false } };

export default async function AdminLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("admin.shell");
  const staff = await getStaff();

  // Unauthenticated → only the login page is reachable (proxy + requireStaff enforce this); render without chrome.
  if (!staff) return <div className="adm min-h-dvh"><AdminToaster closeLabel={t("closeToast")} /><ConnectionBanner />{children}</div>;

  const newLeads = await countNewLeads();
  return (
    <div className="adm flex min-h-dvh flex-col lg:flex-row">
      <AdminSidebar email={staff.email} role={staff.role} newLeads={newLeads} />
      <div className="min-w-0 flex-1">
        {!hasSupabase && (
          <div className="mx-auto max-w-[960px] px-4 pt-4 md:px-8">
            <p className="adm-footnote flex items-start gap-2 rounded-xl bg-[var(--adm-amber-soft)] px-4 py-3 !text-[var(--adm-amber)]"><Info className="mt-0.5 size-4 shrink-0" />{t("demo")}</p>
          </div>
        )}
        <main>{children}</main>
      </div>
      <AdminToaster closeLabel={t("closeToast")} />
      <ConnectionBanner />
    </div>
  );
}
