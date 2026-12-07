import Image from "next/image";
import { getTranslations } from "next-intl/server";

/** Split navy-brand layout shared by login / forgot / reset (the signed-out admin pages). */
export async function AuthShell({ children }: { children: React.ReactNode }) {
  const t = await getTranslations("admin.login");
  return (
    <div className="grid min-h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[auto_1fr] lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:grid-rows-1">
      <aside className="adm-side flex justify-between max-lg:items-center max-lg:justify-start max-lg:gap-3 max-lg:px-5 max-lg:py-4 lg:flex-col lg:p-14">
        <Image src="/brand/logo.jpg" alt="" width={48} height={48} className="size-10 rounded-xl lg:size-12" priority />
        <div className="max-lg:hidden">
          <p className="font-en text-3xl font-bold text-white">{t("brand")}</p>
          <p className="mt-3 max-w-xs text-[15px] leading-7 text-[var(--adm-side-label)]">{t("line")}</p>
        </div>
        <p className="font-en text-lg font-bold text-white lg:hidden">{t("brand")}</p>
        <span className="hidden h-[3px] w-10 rounded bg-[var(--adm-cyan)] lg:block" aria-hidden />
      </aside>
      <main className="flex items-center justify-center p-5 py-10">
        <div className="adm-rise w-full max-w-sm">{children}</div>
      </main>
    </div>
  );
}
