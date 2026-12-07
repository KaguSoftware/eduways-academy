import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getStaff } from "@/lib/admin/auth";
import { hasSupabase } from "@/lib/supabase/env";
import { AuthShell } from "@/components/admin/auth-shell";
import { ForgotForm } from "@/components/admin/forgot-form";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "admin.auth" });
  return { title: t("forgot.heading"), robots: { index: false } };
}

export default async function AdminForgotPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ error?: string }> }) {
  const { locale } = await params;
  const { error } = await searchParams;
  setRequestLocale(locale);
  // Already signed in → the change-password page does the same job.
  if (hasSupabase && (await getStaff())) redirect(`${locale === "fa" ? "" : `/${locale}`}/admin/reset`);
  return <AuthShell><ForgotForm expired={error === "expired"} /></AuthShell>;
}
