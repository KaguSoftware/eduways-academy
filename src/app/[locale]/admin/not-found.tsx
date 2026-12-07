import { getTranslations } from "next-intl/server";
import { SearchX, Home } from "lucide-react";
import { Link } from "@/i18n/navigation";

export default async function AdminNotFound() {
  const t = await getTranslations("admin.system");
  return (
    <div className="adm-fade mx-auto max-w-[960px] px-4 py-16 md:px-8">
      <div className="adm-group mx-auto flex max-w-md flex-col items-center gap-3 px-6 py-10 text-center">
        <span className="adm-icon-chip !size-11 !rounded-xl" style={{ background: "var(--adm-label-3)" }}><SearchX /></span>
        <h1 className="adm-title">{t("notFoundTitle")}</h1>
        <p className="adm-callout">{t("notFoundBody")}</p>
        <Link href="/admin" className="adm-btn adm-btn-gray mt-2"><Home className="size-4" />{t("backHome")}</Link>
      </div>
    </div>
  );
}
