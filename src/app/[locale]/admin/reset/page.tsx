import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getStaff } from "@/lib/admin/auth";
import { hasSupabase } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { AuthShell } from "@/components/admin/auth-shell";
import { ResetForm } from "@/components/admin/reset-form";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "admin.auth" });
  return { title: t("reset.heading"), robots: { index: false } };
}

export default async function AdminResetPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const prefix = locale === "fa" ? "" : `/${locale}`;
  // Needs a real session: the recovery link's, or a signed-in staff member's.
  let hasSession = !hasSupabase; // seed mode: no auth backend, just show the page
  if (hasSupabase) {
    const { data: { user } } = await (await createClient()).auth.getUser();
    hasSession = !!user;
  }
  if (!hasSession) redirect(`${prefix}/admin/forgot?error=expired`);

  // Staff keep the panel chrome (the layout renders it); everyone else gets the signed-out split layout.
  if (await getStaff()) {
    return <div className="mx-auto flex min-h-[80dvh] max-w-sm items-center px-5 py-10"><div className="adm-rise w-full"><ResetForm /></div></div>;
  }
  return <AuthShell><ResetForm /></AuthShell>;
}
