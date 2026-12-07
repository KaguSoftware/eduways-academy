"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { updatePassword } from "@/lib/admin/auth-actions";
import { formatNumber } from "@/lib/utils";
import { toast } from "./toast";

const MIN = 8;

export function ResetForm() {
  const t = useTranslations("admin.auth");
  const locale = useLocale();
  const router = useRouter();
  const [pw, setPw] = React.useState("");
  const [again, setAgain] = React.useState("");
  const [show, setShow] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  const short = pw.length > 0 && pw.length < MIN;
  const mismatch = again.length > 0 && again !== pw;
  const valid = pw.length >= MIN && again === pw;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await updatePassword(pw);
      if (res.ok) {
        toast.success(t("reset.done"));
        router.push("/admin");
        router.refresh();
        return;
      }
      if (res.error === "session") { window.location.assign(`${locale === "fa" ? "" : `/${locale}`}/admin/forgot?error=expired`); return; }
      setError(t(`reset.err.${res.error}` as never));
    } catch {
      setError(t("reset.err.network"));
    }
    setLoading(false);
  };

  const field = "font-en min-w-0 flex-1 bg-transparent py-1 text-start outline-none";
  return (
    <form onSubmit={submit} className="space-y-6">
      <div>
        <h1 className="adm-large-title">{t("reset.heading")}</h1>
        <p className="adm-callout mt-1.5">{t("reset.sub", { count: formatNumber(MIN, locale) })}</p>
      </div>
      <div className="adm-group">
        <label className="adm-row transition-colors focus-within:bg-[var(--adm-group-hover)]">
          <span className="adm-headline w-24 shrink-0 rtl:w-auto">{t("reset.password")}</span>
          <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? t("reset.hide") : t("reset.show")} aria-pressed={show} className="-my-2 -ms-1 shrink-0 rounded-full p-2.5 ltr:order-last ltr:-me-2 ltr:ms-1 text-[var(--adm-label-3)] transition-colors hover:bg-black/5 hover:text-[var(--adm-label)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--adm-tint)]">
            {show ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
          </button>
          <input type={show ? "text" : "password"} value={pw} onChange={(e) => { setPw(e.target.value); setError(null); }} dir="ltr" autoComplete="new-password" required autoFocus aria-invalid={short ? true : undefined} className={field} />
        </label>
        <label className="adm-row transition-colors focus-within:bg-[var(--adm-group-hover)]">
          <span className="adm-headline w-24 shrink-0 rtl:w-auto">{t("reset.repeat")}</span>
          <input type={show ? "text" : "password"} value={again} onChange={(e) => { setAgain(e.target.value); setError(null); }} dir="ltr" autoComplete="new-password" required aria-invalid={mismatch ? true : undefined} className={field} />
        </label>
      </div>
      {short && <p role="status" className="adm-footnote -mt-3 px-1 !text-[var(--adm-red)]">{t("reset.short", { count: formatNumber(MIN, locale) })}</p>}
      {!short && mismatch && <p role="status" className="adm-footnote -mt-3 px-1 !text-[var(--adm-red)]">{t("reset.mismatch")}</p>}
      {error && <p role="alert" className="adm-footnote -mt-3 px-1 !text-[var(--adm-red)]">{error}</p>}
      <button type="submit" disabled={!valid || loading} className="adm-btn adm-btn-primary w-full !min-h-11 text-[15px]">
        {loading && <Loader2 className="size-4 animate-spin" />}{loading ? t("reset.submitting") : t("reset.submit")}
      </button>
    </form>
  );
}
