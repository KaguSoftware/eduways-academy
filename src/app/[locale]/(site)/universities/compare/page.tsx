import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getRepo } from "@/lib/repo";
import { PageHeader, CtaBanner } from "@/components/layout/page";
import { CompareView } from "@/components/university/compare-view";
import { slimUniversity } from "@/lib/dto";
import type { Program, UniversityWithRelations } from "@/lib/types";

// Static + ISR: the selection (`?u=`) is read on the client, so this page never opts into dynamic rendering.
export const revalidate = 3600;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "universities" });
  return { title: t("compareTitle"), description: t("compareSubtitle") };
}

export default async function ComparePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("universities");
  const repo = await getRepo();
  const all = await repo.listUniversities();
  // The compare table only reads counts/flags, so ship the programs as `{language}` stubs and drop the long text.
  const lite: UniversityWithRelations[] = all.map((x) => ({
    ...slimUniversity(x),
    description: { fa: "", en: "" },
    programs: x.programs.map((p) => ({ language: p.language }) as Program),
  }));

  return (
    <>
      <PageHeader title={t("compareTitle")} subtitle={t("compareSubtitle")} />
      <Suspense fallback={null}>
        <CompareView all={lite} />
      </Suspense>
      <CtaBanner compact />
    </>
  );
}
