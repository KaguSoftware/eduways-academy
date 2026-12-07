import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ChevronLeft, CheckCircle2, MessageCircle, GraduationCap, BookOpen, Newspaper, ExternalLink, Inbox, AlertCircle } from "lucide-react";
import { requireStaff } from "@/lib/admin/auth";
import { getDashboardStats } from "@/lib/admin/data";
import { ADMIN_NAV } from "@/lib/admin/specs";
import { formatNumber, formatDate } from "@/lib/utils";
import { PageHeader, PageBody } from "@/components/admin/shell/page-header";
import { countNewLeads, recentNewLeads } from "@/components/admin/shell/queries";
import { TABLE_ICON, TABLE_TONE, navKey } from "@/components/admin/shell/nav-config";
import { relativeTime } from "@/components/admin/shell/relative-time";
import { waLink } from "@/components/admin/shell/lead-utils";

export const dynamic = "force-dynamic";

const Chevron = () => <ChevronLeft className="size-4 shrink-0 text-[var(--adm-label-3)] rtl:rotate-0 ltr:rotate-180" aria-hidden />;

export default async function AdminHome({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const staff = await requireStaff(locale);
  const t = await getTranslations("admin");
  const th = await getTranslations("admin.home");
  const tn = await getTranslations("admin.nav");
  const tables = ADMIN_NAV.filter((k) => k !== "leads");
  const [newLeadCount, newLeads, stats] = await Promise.all([countNewLeads(), recentNewLeads(), getDashboardStats(tables)]);
  const health = [
    { key: "noLogo", n: stats.noLogo, href: "/admin/universities?flag=noLogo", bad: true },
    { key: "noEnglish", n: stats.noEnglish, href: "/admin/universities?flag=noEnglish", bad: true },
    { key: "noTuition", n: stats.noTuition, href: "/admin/programs?flag=noTuition", bad: true },
    { key: "drafts", n: stats.drafts, href: "/admin/universities?flag=draft", bad: true },
    { key: "moh", n: stats.moh, href: "/admin/universities?flag=moh", bad: false },
  ].filter((h) => h.n > 0);
  const problems = health.filter((h) => h.bad);

  const name = (staff.email.split("@")[0] || "").split(/[._-]/)[0].replace(/\d+/g, "");
  const nameCap = name ? name.charAt(0).toUpperCase() + name.slice(1) : "";
  const title = nameCap ? th("greeting", { name: nameCap }) : th("greetingPlain");

  return (
    <>
      <PageHeader title={title} subtitle={`${formatDate(new Date(), locale)} · ${th("subtitle")}`} />
      <PageBody>
        <section className="adm-rise">
          <div className="mb-2 flex items-baseline justify-between"><h2 className="adm-section-label !mb-0">{th("needsYou")}</h2>
            <Link href="/admin/leads" className="adm-footnote px-4 !text-[var(--adm-tint)] hover:underline">{th("allLeads")}</Link></div>
          <div className="adm-group">
            {newLeadCount === 0 ? (
              <div className="adm-row"><CheckCircle2 className="size-5 text-[var(--adm-green)]" /><p className="adm-body">{th("noNewLeads")}</p></div>
            ) : (
              <>
                <Link href="/admin/leads" className="adm-row" data-inset-icon>
                  <span className="adm-icon-chip"><Inbox /></span>
                  <span className="adm-headline flex-1">{th("newLeads", { count: formatNumber(newLeadCount, locale) })}</span><Chevron />
                </Link>
                {newLeads.map((l) => (
                  <div key={l.id} className="adm-row">
                    <Link href="/admin/leads" className="min-w-0 flex-1">
                      <p className="adm-headline truncate">{l.name}</p>
                      <p className="adm-footnote truncate">{l.desired_major || th("noMajor")} · <span suppressHydrationWarning>{relativeTime(l.created_at, locale)}</span></p>
                    </Link>
                    <a href={waLink(l.phone)} target="_blank" rel="noopener" className="adm-btn adm-btn-gray" aria-label={`${th("whatsapp")} — ${l.name}`}><MessageCircle className="size-4" />{th("whatsapp")}</a>
                  </div>
                ))}
              </>
            )}
          </div>
        </section>

        <section>
          <h2 className="adm-section-label">{th("quick")}</h2>
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/universities/new" className="adm-btn adm-btn-gray"><GraduationCap className="size-4" />{th("newUniversity")}</Link>
            <Link href="/admin/programs/new" className="adm-btn adm-btn-gray"><BookOpen className="size-4" />{th("newProgram")}</Link>
            <Link href="/admin/posts/new" className="adm-btn adm-btn-gray"><Newspaper className="size-4" />{th("newPost")}</Link>
            <a href={locale === "fa" ? "/" : `/${locale}`} target="_blank" rel="noopener" className="adm-btn adm-btn-gray"><ExternalLink className="size-4" />{th("viewSite")}</a>
          </div>
        </section>

        <section>
          <h2 className="adm-section-label">{th("health")}</h2>
          <div className="adm-group">
            {problems.length === 0 && (
              <div className="adm-row"><CheckCircle2 className="size-5 text-[var(--adm-green)]" /><div><p className="adm-headline">{th("healthOk")}</p><p className="adm-footnote">{th("healthOkBody")}</p></div></div>
            )}
            {health.map((h) => (
              <Link key={h.key} href={h.href as never} className="adm-row">
                {h.bad ? <AlertCircle className="size-5 shrink-0 text-[var(--adm-amber)]" /> : <CheckCircle2 className="size-5 shrink-0 text-[var(--adm-green)]" />}
                <span className="adm-body flex-1">{(th as unknown as (k: string, v: Record<string, string>) => string)(h.key, { count: formatNumber(h.n, locale) })}</span><Chevron />
              </Link>
            ))}
          </div>
        </section>

        <section>
          <h2 className="adm-section-label">{th("glance")}</h2>
          <div className="adm-group">
            {tables.map((k) => {
              const Icon = TABLE_ICON[k];
              return (
                <Link key={k} href={`/admin/${k}` as never} className="adm-row" data-inset-icon>
                  <span className="adm-icon-chip" style={{ background: TABLE_TONE[k] }}><Icon /></span>
                  <span className="adm-body flex-1">{tn(navKey(k) as never)}</span>
                  <span className="adm-callout tabular-nums">{formatNumber(stats.counts[k] ?? 0, locale)}</span><Chevron />
                </Link>
              );
            })}
          </div>
        </section>
      </PageBody>
    </>
  );
}
