"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Link } from "@/i18n/navigation";

export function LoginForm() {
  const t = useTranslations("admin.login");
  const ts = useTranslations("admin.system");
  const ta = useTranslations("admin.auth");
  const locale = useLocale();
  const sp = useSearchParams();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [show, setShow] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const sb = createClient();
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) { setError(t("error")); setLoading(false); return; }
    } catch {
      setError(t("network"));
      setLoading(false);
      return;
    }
    const next = sp.get("next");
    const target = next && next.startsWith("/") && !next.includes("/admin/login") ? next : `${locale === "fa" ? "" : `/${locale}`}/admin`;
    // Full navigation so the server sees the fresh auth cookies immediately.
    window.location.assign(target);
  };

  return (
    <form onSubmit={submit} className="space-y-6">
      <div>
        <h1 className="adm-large-title">{t("heading")}</h1>
        <p className="adm-callout mt-1.5">{t("sub")}</p>
      </div>
      <div className="adm-group">
        <label className="adm-row transition-colors focus-within:bg-[var(--adm-group-hover)]">
          <span className="adm-headline w-20 shrink-0 rtl:w-auto">{t("email")}</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" autoComplete="email" autoCapitalize="none" spellCheck={false} required autoFocus className="font-en min-w-0 flex-1 bg-transparent py-1 text-start outline-none placeholder:text-[var(--adm-label-3)]" />
        </label>
        <label className="adm-row transition-colors focus-within:bg-[var(--adm-group-hover)]">
          <span className="adm-headline w-20 shrink-0 rtl:w-auto">{t("password")}</span>
          <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? t("hide") : t("show")} aria-pressed={show} className="-my-2 -ms-1 shrink-0 rounded-full p-2.5 ltr:order-last ltr:-me-2 ltr:ms-1 text-[var(--adm-label-3)] transition-colors hover:bg-black/5 hover:text-[var(--adm-label)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--adm-tint)]">
            {show ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
          </button>
          <input type={show ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} dir="ltr" autoComplete="current-password" required aria-invalid={error ? true : undefined} className="font-en min-w-0 flex-1 bg-transparent py-1 text-start outline-none" />
        </label>
      </div>
      <Link href="/admin/forgot" className="adm-footnote -mt-3 block px-1 !text-[var(--adm-tint)] hover:underline">{ta("forgotLink")}</Link>
      {!error && sp.get("reason") === "expired" && <p role="status" className="adm-footnote -mt-3 px-1">{ts("expiredLogin")}</p>}
      {error && <p role="alert" className="adm-footnote -mt-3 px-1 !text-[var(--adm-red)]">{error}</p>}
      <button type="submit" disabled={loading} className="adm-btn adm-btn-primary w-full !min-h-11 text-[15px]">
        {loading && <Loader2 className="size-4 animate-spin" />}{loading ? t("submitting") : t("submit")}
      </button>
    </form>
  );
}
