import { NextResponse } from "next/server";
import { getTranslations } from "next-intl/server";
import { getRepo } from "@/lib/repo";
import { tx } from "@/lib/utils";
import { createMoney } from "@/lib/money";
import type { SearchHit } from "@/components/layout/command-search";

export const revalidate = 3600;

// Reading `req.url` makes this handler dynamic (the `revalidate` export above is then inert), so cache at the CDN/browser
// instead: results only change when content changes. Short s-maxage because admin saves can't purge this path.
const CACHE = { "Cache-Control": "public, max-age=60, s-maxage=600, stale-while-revalidate=86400" };

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();
  const locale = searchParams.get("locale") === "en" ? "en" : "fa";
  if (q.length < 2) return NextResponse.json([], { headers: CACHE });

  const money = createMoney(await getTranslations({ locale }), locale);
  const repo = await getRepo();
  const [unis, programs, districts] = await Promise.all([repo.listUniversities({ q }), repo.listPrograms({ q }), repo.listDistricts()]);
  const ql = q.toLowerCase();

  const hits: SearchHit[] = [
    ...unis.slice(0, 6).map((u) => ({
      type: "university" as const,
      title: tx(u.name, locale),
      subtitle: `${u.district ? tx(u.district.name, locale) : ""} · ${money.usd(u.avg_tuition_min)}+`,
      href: `/universities/${u.slug}`,
    })),
    ...programs.slice(0, 8).map((p) => ({
      type: "program" as const,
      title: tx(p.name, locale),
      subtitle: `${tx(p.university.name, locale)} · ${money.usd(p.tuition_usd)}`,
      href: `/universities/${p.university.slug}?tab=programs`,
    })),
    ...districts
      .filter((d) => [d.name.fa, d.name.en, d.slug].some((s) => s.toLowerCase().includes(ql)))
      .slice(0, 4)
      .map((d) => ({ type: "district" as const, title: tx(d.name, locale), subtitle: undefined, href: `/districts/${d.slug}` })),
  ];
  return NextResponse.json(hits, { headers: CACHE });
}
