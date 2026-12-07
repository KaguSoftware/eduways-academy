import { getTranslations } from "next-intl/server";

/** Skeleton building blocks that mirror the real admin layout (see PageHeader / PageBody / .adm-group). */
export const Sk = ({ className = "", style }: { className?: string; style?: React.CSSProperties }) => <span aria-hidden className={`adm-sk ${className}`} style={style} />;

export async function SkeletonPage({ children, back, action }: { children: React.ReactNode; back?: boolean; action?: boolean }) {
  const t = await getTranslations("admin.system");
  const bare = !back && !action;
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">{t("loading")}</span>
      {!bare && (
        <div className="adm-toolbar adm-material adm-edge sticky z-30">
          <div className="mx-auto flex h-14 max-w-[960px] items-center gap-3 px-4 md:px-8">
            {back && <Sk className="h-5 w-24" />}
            <span className="ms-auto">{action && <Sk className="h-9 w-32 !rounded-[10px]" />}</span>
          </div>
        </div>
      )}
      <header className={`mx-auto max-w-[960px] px-4 pb-5 md:px-8 ${bare ? "pt-8" : "pt-3"}`}>
        <Sk className="h-8 w-56 max-w-full" />
        <Sk className="mt-3 h-4 w-80 max-w-full" />
      </header>
      <div className="mx-auto max-w-[960px] space-y-8 px-4 pb-24 md:px-8">{children}</div>
    </div>
  );
}

export function SkGroup({ rows, chip, thumb, label }: { rows: number; chip?: boolean; thumb?: boolean; label?: boolean }) {
  return (
    <section>
      {label && <Sk className="mx-4 mb-2 h-3.5 w-28" />}
      <div className="adm-group">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="adm-row" data-inset-icon={chip || undefined} style={thumb ? { minHeight: 80 } : undefined}>
            {chip && <Sk className="adm-sk-chip" />}
            {thumb && <Sk className="adm-sk-thumb" />}
            <span className="flex-1 space-y-1.5"><Sk className="h-4" style={{ width: `${48 + ((i * 17) % 32)}%` }} />{thumb && <Sk className="h-3 w-1/3" />}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
