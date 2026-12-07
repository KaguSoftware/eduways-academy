"use client";

/**
 * Content language for the record editor: one switch (فارسی | English) decides which language every
 * bilingual control shows. Also owns the "missing translation" bookkeeping and the AI translate calls.
 *  - `ContentLangProvider` wraps the page (header + form).
 *  - Sources (the record form, the requirements editor) report how many fields still miss a language
 *    and how to collect / fill them, via `useContentSource`.
 *  - `ContentLangBar` is the toolbar row; `MissingHint` is the per-field "not translated yet" row.
 */
import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { Languages, Loader2 } from "lucide-react";
import { cn, formatNumber } from "@/lib/utils";
import { Segmented, Tooltip } from "@/components/ui/primitives";
import { toast } from "@/components/admin/toast";
import { translateFields, type TranslateItem } from "@/lib/admin/translate";

export type Lang = "fa" | "en";
export type Bi = { fa: string; en: string };
export type Counts = { fa: number; en: number };
export type Leaf = { key: string; bi: Bi; kind: "text" | "markdown" };
type Pending = { items: TranslateItem[]; apply: (done: Map<string, string>) => void };
type Collector = (to: Lang) => Pending;

export const asBi = (v: unknown): Bi => {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return { fa: typeof o.fa === "string" ? o.fa : "", en: typeof o.en === "string" ? o.en : "" };
};
export const otherLang = (l: Lang): Lang => (l === "fa" ? "en" : "fa");
/** Empty in `to`, but the other language has text: i.e. something an editor can translate. */
export const needsFill = (b: Bi, to: Lang) => !b[to].trim() && Boolean(b[otherLang(to)].trim());
export const countNeeds = (leaves: { bi: Bi }[]): Counts => ({
  fa: leaves.filter((l) => needsFill(l.bi, "fa")).length,
  en: leaves.filter((l) => needsFill(l.bi, "en")).length,
});
export const langAttrs = (l: Lang) => ({ lang: l, dir: l === "fa" ? ("rtl" as const) : ("ltr" as const) });
export const langFont = (l: Lang) => (l === "fa" ? "font-fa" : "font-en");

/** Cookie (not localStorage) so the server renders the remembered language: no fa -> en flash on reload. */
import { LANG_COOKIE } from "@/lib/admin/lang-cookie";

interface Ctx {
  lang: Lang;
  setLang: (l: Lang) => void;
  enabled: boolean;
  busy: boolean;
  counts: Counts;
  report: (id: string, c: Counts | null) => void;
  collectors: React.RefObject<Record<string, Collector>>;
  translateAll: () => Promise<void>;
  translateOne: (text: string, kind: "text" | "markdown") => Promise<string | null>;
}
const noopAsync = async () => {};
const Ctx = React.createContext<Ctx>({
  lang: "fa", setLang: () => {}, enabled: false, busy: false, counts: { fa: 0, en: 0 }, report: () => {},
  collectors: { current: {} }, translateAll: noopAsync, translateOne: async () => null,
});
export const useContentLang = () => React.useContext(Ctx);

export function ContentLangProvider({ translateEnabled, initialLang = "fa", children }: { translateEnabled: boolean; initialLang?: Lang; children: React.ReactNode }) {
  const t = useTranslations("admin.translate");
  const te = useTranslations("admin.translate.err");
  const locale = useLocale();
  const [lang, setLangState] = React.useState<Lang>(initialLang);
  const [busy, setBusy] = React.useState(false);
  const [byId, setById] = React.useState<Record<string, Counts>>({});
  const collectors = React.useRef<Record<string, Collector>>({});

  const setLang = React.useCallback((l: Lang) => {
    setLangState(l);
    document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
  }, []);

  const report = React.useCallback((id: string, c: Counts | null) => {
    setById((m) => {
      if (!c) { if (!(id in m)) return m; const { [id]: _drop, ...rest } = m; void _drop; return rest; }
      const cur = m[id];
      return cur && cur.fa === c.fa && cur.en === c.en ? m : { ...m, [id]: c };
    });
  }, []);

  const counts = React.useMemo<Counts>(() => Object.values(byId).reduce((a, c) => ({ fa: a.fa + c.fa, en: a.en + c.en }), { fa: 0, en: 0 }), [byId]);

  const errText = React.useCallback((code: string) => (te.has(code as never) ? te(code as never) : te("api_error")), [te]);

  const translateOne = React.useCallback(async (text: string, kind: "text" | "markdown") => {
    try {
      const res = await translateFields({ from: otherLang(lang), to: lang, items: [{ key: "x", text, kind }] });
      if (!res.ok) { toast.error(errText(res.error)); return null; }
      const out = res.items.find((i) => i.key === "x")?.text.trim();
      if (!out) { toast.error(errText("bad_response")); return null; }
      return out;
    } catch { toast.error(errText("api_error")); return null; }
  }, [lang, errText]);

  const translateAll = React.useCallback(async () => {
    const to = lang;
    const pend: [string, Pending][] = [];
    const all: TranslateItem[] = [];
    for (const [id, collect] of Object.entries(collectors.current)) {
      const p = collect(to);
      if (!p.items.length) continue;
      pend.push([id, p]);
      all.push(...p.items.map((i) => ({ ...i, key: `${id}|${i.key}` })));
    }
    if (!all.length) { toast.info(t("nothing")); return; }
    setBusy(true);
    try {
      const res = await translateFields({ from: otherLang(to), to, items: all });
      if (!res.ok) { toast.error(errText(res.error)); return; }
      const byKey = new Map(res.items.map((i) => [i.key, i.text]));
      let n = 0;
      for (const [id, p] of pend) {
        const mine = new Map<string, string>();
        for (const it of p.items) {
          const out = byKey.get(`${id}|${it.key}`)?.trim();
          if (out) { mine.set(it.key, out); n++; }
        }
        p.apply(mine);
      }
      toast.success(t("done", { n: formatNumber(n, locale) }));
    } catch { toast.error(errText("api_error")); }
    finally { setBusy(false); }
  }, [lang, t, errText, locale]);

  const value = React.useMemo<Ctx>(() => ({ lang, setLang, enabled: translateEnabled, busy, counts, report, collectors, translateAll, translateOne }),
    [lang, setLang, translateEnabled, busy, counts, report, translateAll, translateOne]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** A form (or sub-editor) tells the provider how many of its fields miss a language and how to fill them. */
export function useContentSource(id: string, counts: Counts, collect: Collector) {
  const { report, collectors } = useContentLang();
  React.useEffect(() => { collectors.current[id] = collect; });
  React.useEffect(() => () => { delete collectors.current[id]; }, [id, collectors]);
  React.useEffect(() => { report(id, { fa: counts.fa, en: counts.en }); }, [id, counts.fa, counts.en, report]);
  React.useEffect(() => () => report(id, null), [id, report]);
}

/** Build a `Pending` from leaves: only the ones empty in `to` are sent; `fill` writes results back. */
export function pendingFor(leaves: Leaf[], to: Lang, fill: (done: Map<string, string>, mine: Leaf[]) => void): Pending {
  const from = otherLang(to);
  const mine = leaves.filter((l) => needsFill(l.bi, to));
  return { items: mine.map((l) => ({ key: l.key, text: l.bi[from], kind: l.kind })), apply: (done) => fill(done, mine) };
}

/* ───────────── UI ───────────── */

function TranslateButton({ onClick, busy, idle, className, children }: { onClick: () => void; busy: boolean; idle?: boolean; className?: string; children: React.ReactNode }) {
  const { enabled } = useContentLang();
  const t = useTranslations("admin.translate");
  const off = !enabled;
  const btn = (
    <button type="button" aria-disabled={off || busy || idle || undefined} className={cn("adm-btn", className)} onClick={() => { if (!off && !busy && !idle) onClick(); }}>
      {busy ? <Loader2 className="size-4 animate-spin" /> : <Languages className="size-4" />}{children}
    </button>
  );
  return off ? <Tooltip content={t("noKey")}>{btn}</Tooltip> : btn;
}

/** Toolbar row: the language switch + "translate all empty". Sits in the sticky page header. */
export function ContentLangBar() {
  const t = useTranslations("admin.translate");
  const tc = useTranslations("common");
  const locale = useLocale();
  const { lang, setLang, counts, busy, translateAll } = useContentLang();
  const label = (l: Lang) => (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      {tc(`lang.${l}`)}
      {counts[l] > 0 && <span className="adm-count" aria-label={t("missingN", { n: formatNumber(counts[l], locale) })}>{formatNumber(counts[l], locale)}</span>}
    </span>
  );
  const n = counts[lang];
  return (
    <div className="adm-langbar flex items-center justify-between gap-2 pb-2">
      <Segmented ariaLabel={t("switchLabel")} value={lang} onChange={setLang} options={[{ value: "fa", label: label("fa") }, { value: "en", label: label("en") }]} />
      <TranslateButton busy={busy} idle={n === 0} className="adm-btn-gray" onClick={() => void translateAll()}>
        <span className="hidden sm:inline">{t("all")}</span><span className="sm:hidden">{t("allShort")}</span>
      </TranslateButton>
    </div>
  );
}

/** "Not translated yet" + the original text + a translate button, under a field that is empty in the active language. */
export function MissingHint({ bi, kind = "text", onFill }: { bi: Bi; kind?: "text" | "markdown"; onFill: (text: string) => void }) {
  const t = useTranslations("admin.translate");
  const { lang, translateOne } = useContentLang();
  const [busy, setBusy] = React.useState(false);
  if (!needsFill(bi, lang)) return null;
  const from = otherLang(lang);
  return (
    <div className="adm-hint">
      <div className="min-w-0 flex-1">
        <p className="adm-hint-title">{t("notYet")}</p>
        <p {...langAttrs(from)} className={cn("adm-hint-src", langFont(from))}>{bi[from]}</p>
      </div>
      <TranslateButton busy={busy} className="adm-btn-plain adm-btn-sm" onClick={async () => {
        setBusy(true);
        const out = await translateOne(bi[from], kind);
        setBusy(false);
        if (out) onFill(out);
      }}>{t("button")}</TranslateButton>
    </div>
  );
}
