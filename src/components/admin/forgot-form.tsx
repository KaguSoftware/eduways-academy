"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { requestPasswordReset } from "@/lib/admin/auth-actions";

export function ForgotForm({ expired }: { expired: boolean }) {
  const t = useTranslations("admin.auth");
  const locale = useLocale();
  const [email, setEmail] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [sent, setSent] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const Back = locale === "fa" ? ArrowRight : ArrowLeft;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await requestPasswordReset(email, locale);
      if (res.ok) setSent(true);
      else setError(t(`forgot.err.${res.error}` as never));
    } catch {
      setError(t("forgot.err.network"));
    }
    setLoading(false);
  };

  return (
    <form onSubmit={submit} className="space-y-6">
      <div>
        <h1 className="adm-large-title">{t("forgot.heading")}</h1>
        <p className="adm-callout mt-1.5">{t("forgot.sub")}</p>
      </div>
      {expired && !sent && <p role="status" className="adm-footnote rounded-xl bg-[var(--adm-amber-soft)] px-4 py-3 !text-[var(--adm-amber)]">{t("forgot.expired")}</p>}
      {sent ? (
        <p role="status" className="adm-group flex items-start gap-3 px-4 py-4 text-[15px] leading-7">
          <CheckCircle2 className="mt-1 size-[18px] shrink-0 text-[var(--adm-green)]" aria-hidden />{t("forgot.sent")}
        </p>
      ) : (
        <>
          <div className="adm-group">
            <label className="adm-row transition-colors focus-within:bg-[var(--adm-group-hover)]">
              <span className="adm-headline w-20 shrink-0">{t("email")}</span>
              <input type="email" value={email} onChange={(e) => { setEmail(e.target.value); setError(null); }} dir="ltr" autoComplete="email" autoCapitalize="none" spellCheck={false} required autoFocus aria-invalid={error ? true : undefined} className="font-en min-w-0 flex-1 bg-transparent py-1 text-start outline-none placeholder:text-[var(--adm-label-3)]" />
            </label>
          </div>
          {error && <p role="alert" className="adm-footnote -mt-3 px-1 !text-[var(--adm-red)]">{error}</p>}
          <button type="submit" disabled={loading || !email.trim()} className="adm-btn adm-btn-primary w-full !min-h-11 text-[15px]">
            {loading && <Loader2 className="size-4 animate-spin" />}{loading ? t("forgot.submitting") : t("forgot.submit")}
          </button>
        </>
      )}
      <Link href="/admin/login" className="adm-callout inline-flex items-center gap-1.5 text-[var(--adm-tint)] hover:underline"><Back className="size-4" aria-hidden />{t("backToLogin")}</Link>
    </form>
  );
}
