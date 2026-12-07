"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { RotateCw, Home } from "lucide-react";
import { Link } from "@/i18n/navigation";

/** Calm full-width error panel for route error boundaries. Retry re-fetches the route; the digest is for support. */
export function ErrorView({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const t = useTranslations("admin.system");
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="adm-fade mx-auto max-w-[960px] px-4 py-16 md:px-8" role="alert">
      <div className="adm-group mx-auto max-w-md px-6 py-10 text-center">
        <h1 className="adm-title">{t("errorTitle")}</h1>
        <p className="adm-callout mt-2">{t("errorBody")}</p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          <button type="button" disabled={busy} onClick={() => { setBusy(true); retry(); window.setTimeout(() => setBusy(false), 1200); }} className="adm-btn adm-btn-primary"><RotateCw className="size-4" />{t("retry")}</button>
          <Link href="/admin" className="adm-btn adm-btn-gray"><Home className="size-4" />{t("backHome")}</Link>
        </div>
        {error.digest && <p className="adm-caption font-en mt-6" dir="ltr">{t("code")}: {error.digest}</p>}
      </div>
    </div>
  );
}
