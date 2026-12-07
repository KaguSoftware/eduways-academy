import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getRepo } from "@/lib/repo";
import { PageHeader, CtaBanner } from "@/components/layout/page";
import { ProgramExplorer } from "@/components/programs/program-explorer";
import { Skeleton } from "@/components/ui/primitives";

export const revalidate = 3600;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "programs" });
  return { title: t("title"), description: t("subtitle") };
}

export default async function ProgramsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("programs");
  const repo = await getRepo();
  const [programs, categories, universities] = await Promise.all([repo.listPrograms(), repo.listCategories(), repo.listUniversities()]);
  // Ship each university once (not repeated on 680 rows); the explorer re-attaches it by `university_id`.
  const rows = programs.map((p) => ({ id: p.id, university_id: p.university_id, slug: p.slug, name: p.name, level: p.level, faculty: { fa: "", en: "" }, language: p.language, duration_years: p.duration_years, tuition_usd: p.tuition_usd, tuition_note: null, category_id: p.category_id }));
  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <Suspense fallback={<div className="container-x py-10"><Skeleton className="h-96" /></div>}>
        <ProgramExplorer programs={rows} categories={categories} universities={universities.map((u) => ({ id: u.id, slug: u.slug, name: u.name, short_name: u.short_name, type: u.type, logo_url: u.logo_url, moh_approved: u.moh_approved }))} />
      </Suspense>
      <CtaBanner compact />
    </>
  );
}
