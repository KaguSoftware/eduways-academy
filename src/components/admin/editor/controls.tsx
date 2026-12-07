"use client";

/**
 * Editor controls — each one is a branded, accessible input that fits an `.adm-field` row.
 * No native selects/dates/numbers/files: Radix primitives or hand-built.
 */
import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowDown, ArrowUp, Bold, Heading2, List, Check, ChevronsUpDown, Plus, X,
  GraduationCap, BadgePercent, StampIcon, Plane, Home, IdCard, MapPinned, Languages, BookOpen, Briefcase, Building2, FileText, Globe,
  HeartHandshake, Wallet, Users, MessageCircle, Phone, ShieldCheck, Landmark, Bus, Compass, Calendar, ClipboardCheck, Award, Sparkles, Headset, Handshake,
} from "lucide-react";
import { Command } from "cmdk";
import type { LucideIcon } from "lucide-react";
import type { RefOption, Unit } from "@/lib/admin/specs";
import { cn, formatNumber, toEnglishDigits } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger, Segmented, Select, Switch } from "@/components/ui/primitives";
import dynamic from "next/dynamic";
import { MissingHint, asBi, langAttrs, langFont, useContentLang, type Bi, type Lang } from "./content-lang";

// Heavy, rarely-shown widgets load on demand so every record page stays light.
const DatePicker = dynamic(() => import("@/components/ui/date-picker").then((m) => m.DatePicker), {
  ssr: false,
  loading: () => <div className="h-10 rounded-[10px] bg-[#f4f6fa]" />,
});
const Markdown = dynamic(() => import("@/components/blog/markdown").then((m) => m.Markdown), { ssr: false });

export type Row = Record<string, unknown>;
export { asBi };
export type { Lang, Bi };

/** Select trigger restyled to match `.adm-input`. */
export const selectCls = "h-10 w-full rounded-[10px] border-transparent bg-[#f4f6fa] px-3 hover:bg-[#eef1f6] aria-[invalid=true]:border-[var(--adm-red)]";

/* ───────────── row shell ───────────── */

export function FieldRow({ id, label, help, error, inline = true, center, row, required, hideLabel, children }: {
  id: string; label: React.ReactNode; hideLabel?: boolean; help?: string; error?: string | null; inline?: boolean; center?: boolean; row?: boolean; required?: boolean; children: React.ReactNode;
}) {
  return (
    <div className="adm-field" data-field={id} data-inline={inline} data-center={center} data-row={row} data-invalid={Boolean(error)}>
      <div className="min-w-0">
        <label id={`${id}-l`} htmlFor={id} className={cn("adm-field-label", hideLabel && "sr-only")}>{label}{required && <span aria-hidden className="ms-1 text-[var(--adm-red)]">*</span>}</label>
        {help && <p className="adm-field-help">{help}</p>}
      </div>
      <div className="min-w-0">
        {children}
        {error && <p role="alert" className="adm-field-error mt-1.5">{error}</p>}
      </div>
    </div>
  );
}

/* ───────────── simple inputs ───────────── */

export function TextControl({ id, value, onChange, disabled, ltr = true, placeholder, invalid }: { id: string; value: unknown; onChange: (v: string | null) => void; disabled?: boolean; ltr?: boolean; placeholder?: string; invalid?: boolean }) {
  return (
    <input id={id} className={cn("adm-input", ltr && "font-en")} dir={ltr ? "ltr" : undefined} value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value || null)} disabled={disabled} placeholder={placeholder} aria-invalid={invalid || undefined} autoComplete="off" />
  );
}

export function NumberControl({ id, value, onChange, disabled, unit, invalid }: { id: string; value: unknown; onChange: (v: number | null) => void; disabled?: boolean; unit?: Unit; invalid?: boolean }) {
  const t = useTranslations("admin.units");
  const [text, setText] = React.useState(value === null || value === undefined ? "" : String(value));
  const emitted = React.useRef<number | null>(typeof value === "number" ? value : null);
  React.useEffect(() => {
    const cur = typeof value === "number" ? value : null;
    if (cur !== emitted.current) { emitted.current = cur; setText(cur === null ? "" : String(cur)); }
  }, [value]);
  return (
    <div dir="ltr" className="relative">
      <input
        id={id}
        inputMode="decimal"
        dir="ltr"
        className={cn("adm-input font-en tabular-nums text-start", unit && "pe-16")}
        value={text}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        autoComplete="off"
        onChange={(e) => {
          let raw = toEnglishDigits(e.target.value).replace(/[^\d.]/g, "");
          if (unit === "pct" && Number(raw) > 100) raw = "100";
          setText(raw);
          const n = raw === "" || raw === "." ? null : Number(raw);
          emitted.current = n !== null && Number.isNaN(n) ? null : n;
          onChange(emitted.current);
        }}
      />
      {unit && <span className="adm-lang absolute inset-y-0 end-3 flex items-center !text-[0.8125rem] !font-medium">{t(unit)}</span>}
    </div>
  );
}

/** Position in a list (1 = first) as a stepper instead of a typed number. */
export function PositionControl({ id, value, onChange, disabled }: { id: string; value: unknown; onChange: (v: number) => void; disabled?: boolean }) {
  const t = useTranslations("common");
  const n = typeof value === "number" && value > 0 ? value : 1;
  return (
    <div data-end="true" className="inline-flex items-center rounded-[10px] bg-[#f4f6fa]">
      <button type="button" className="adm-icon-btn m-1" disabled={disabled || n <= 1} aria-label={t("decrease")} onClick={() => onChange(n - 1)}><ChevronDownIcon /></button>
      <input id={id} inputMode="numeric" dir="ltr" disabled={disabled} className="w-12 bg-transparent text-center text-sm font-semibold tabular-nums outline-none" value={n} onChange={(e) => { const v = Number(toEnglishDigits(e.target.value).replace(/\D/g, "")); if (v > 0) onChange(v); }} />
      <button type="button" className="adm-icon-btn m-1" disabled={disabled} aria-label={t("increase")} onClick={() => onChange(n + 1)}><ChevronUpIcon /></button>
    </div>
  );
}
const ChevronDownIcon = () => <ArrowUp className="size-4" />; // lower number = earlier in the list
const ChevronUpIcon = () => <ArrowDown className="size-4" />;

export function SwitchControl({ id, checked, onChange, disabled, labelledBy }: { id: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; labelledBy?: string }) {
  return <div data-end="true" className="flex justify-end"><Switch id={id} checked={checked} onCheckedChange={onChange} disabled={disabled} aria-labelledby={labelledBy} /></div>;
}

export function SelectControl({ id, value, onChange, options, disabled, invalid, placeholder, ariaLabelledBy }: { id: string; value: unknown; onChange: (v: string) => void; options: { value: string; label: string }[]; disabled?: boolean; invalid?: boolean; placeholder?: string; ariaLabelledBy?: string }) {
  const current = typeof value === "string" && value ? value : undefined;
  const all = current && !options.some((o) => o.value === current) ? [...options, { value: current, label: current }] : options;
  if (all.length <= 3 && !disabled) {
    return (
      <div data-end="true" role="group" aria-labelledby={ariaLabelledBy} className="flex justify-end">
        <Segmented size="sm" value={current ?? ""} onChange={onChange} options={all} />
      </div>
    );
  }
  return (
    <div id={id} aria-invalid={invalid || undefined}>
      <Select value={current} onValueChange={onChange} options={all} disabled={disabled} placeholder={placeholder ?? "—"} className={selectCls} />
    </div>
  );
}

export function DateControl({ value, onChange }: { value: unknown; onChange: (v: string | null) => void }) {
  return <DatePicker value={(value as string) ?? null} onChange={onChange} className="h-10 rounded-[10px] border-transparent bg-[#f4f6fa]" />;
}

/* ───────────── reference combobox ───────────── */

export function RefCombobox({ id, value, onChange, options, required, disabled, invalid }: { id: string; value: unknown; onChange: (v: string | null) => void; options: RefOption[]; required?: boolean; disabled?: boolean; invalid?: boolean }) {
  const t = useTranslations("admin.editor");
  const [open, setOpen] = React.useState(false);
  const current = typeof value === "string" && value ? value : null;
  const label = current ? options.find((o) => o.value === current)?.label ?? t("unknownRef") : null;
  const item = "flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm data-[selected=true]:bg-[var(--adm-tint-soft)]";
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button id={id} type="button" disabled={disabled} aria-invalid={invalid || undefined} aria-haspopup="listbox" aria-expanded={open}
          className={cn("adm-input flex items-center justify-between gap-2 text-start", !label && "text-[var(--adm-label-3)]")}>
          <span className="truncate">{label ?? t("pick")}</span>
          <ChevronsUpDown className="size-4 shrink-0 text-[var(--adm-label-3)]" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="adm-pop w-[var(--radix-popover-trigger-width)] min-w-64 rounded-2xl p-0">
        <Command>
          <div className="border-b border-[var(--adm-sep)] p-2">
            <Command.Input placeholder={t("search")} className="adm-input !min-h-9" />
          </div>
          <Command.List className="max-h-64 overflow-y-auto overscroll-contain p-1.5">
            <Command.Empty className="px-3 py-6 text-center text-sm text-[var(--adm-label-2)]">{t("nothingFound")}</Command.Empty>
            {!required && (
              <Command.Item value="__none__" keywords={[t("none")]} onSelect={() => { onChange(null); setOpen(false); }} className={item}>
                <span className="flex-1 text-[var(--adm-label-2)]">{t("none")}</span>{!current && <Check className="size-4 text-[var(--adm-tint)]" />}
              </Command.Item>
            )}
            {options.map((o) => (
              <Command.Item key={o.value} value={o.value} keywords={[o.label]} onSelect={() => { onChange(o.value); setOpen(false); }} className={item}>
                <span className="flex-1">{o.label}</span>{current === o.value && <Check className="size-4 text-[var(--adm-tint)]" />}
              </Command.Item>
            ))}
          </Command.List>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/* ───────────── chips ───────────── */

/** Free-form tags: type, press Enter or comma. */
export function TagsControl({ id, value, onChange, disabled, wordsOnly }: { id: string; value: unknown; onChange: (v: string[] | null) => void; disabled?: boolean; wordsOnly?: boolean }) {
  const t = useTranslations("admin.editor");
  const tags = Array.isArray(value) ? (value as string[]) : [];
  const [draft, setDraft] = React.useState("");
  const commit = (raw: string) => {
    const add = raw.split(/[,،]/).map((s) => (wordsOnly ? s.replace(/[^\p{L}\p{N}\s]/gu, "") : s).trim()).filter(Boolean);
    if (!add.length) return;
    onChange(Array.from(new Set([...tags, ...add])));
    setDraft("");
  };
  return (
    <div className="adm-input flex flex-wrap items-center gap-1.5 !py-1.5">
      {tags.map((tag) => (
        <span key={tag} className="adm-chip font-en" dir="ltr">
          {tag}
          <button type="button" disabled={disabled} aria-label={t("removeTag", { tag })} onClick={() => onChange(tags.filter((x) => x !== tag).length ? tags.filter((x) => x !== tag) : null)} className="-me-1.5 rounded-full p-1.5 hover:bg-black/10"><X className="size-3" /></button>
        </span>
      ))}
      <input
        id={id}
        value={draft}
        disabled={disabled}
        placeholder={tags.length ? undefined : t("tagsPlaceholder")}
        className="min-w-24 flex-1 bg-transparent py-1 font-en text-sm outline-none"
        onChange={(e) => (/[,،]$/.test(e.target.value) ? commit(e.target.value) : setDraft(e.target.value))}
        onKeyDown={(e) => {
          if (e.key === "Enter") { e.preventDefault(); commit(draft); }
          else if (e.key === "Backspace" && !draft && tags.length) onChange(tags.slice(0, -1).length ? tags.slice(0, -1) : null);
        }}
        onBlur={() => commit(draft)}
      />
    </div>
  );
}

/** A fixed set of options, any number selectable (e.g. teaching languages). */
export function MultiControl({ value, onChange, options, disabled, ariaLabelledBy }: { value: unknown; onChange: (v: string[]) => void; options: { value: string; label: string }[]; disabled?: boolean; ariaLabelledBy?: string }) {
  const sel = Array.isArray(value) ? (value as string[]) : [];
  return (
    <div data-end="true" role="group" aria-labelledby={ariaLabelledBy} className="flex flex-wrap justify-end gap-2">
      {options.map((o) => {
        const on = sel.includes(o.value);
        return (
          <button key={o.value} type="button" disabled={disabled} aria-pressed={on} className="adm-chip" onClick={() => onChange(on ? sel.filter((x) => x !== o.value) : [...sel, o.value])}>
            {on && <Check className="size-3.5" />}{o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ───────────── bilingual text (one language at a time, chosen by the content-language switch) ───────────── */

export function BiInput({ id, value, onChange, disabled, invalid, placeholder }: { id?: string; value: unknown; onChange: (v: Bi) => void; disabled?: boolean; invalid?: boolean; placeholder?: string }) {
  const v = asBi(value);
  const { lang } = useContentLang();
  const tc = useTranslations("common");
  return (
    <div>
      <input
        id={id}
        {...langAttrs(lang)}
        className={cn("adm-input", langFont(lang))}
        value={v[lang]}
        disabled={disabled}
        placeholder={placeholder}
        aria-label={tc(`lang.${lang}`)}
        aria-invalid={invalid || undefined}
        onChange={(e) => onChange({ ...v, [lang]: e.target.value })}
      />
      {!disabled && <MissingHint bi={v} onFill={(text) => onChange({ ...v, [lang]: text })} />}
    </div>
  );
}

export function BiText({ id, value, onChange, disabled, invalid, markdown }: { id?: string; value: unknown; onChange: (v: Bi) => void; disabled?: boolean; invalid?: boolean; markdown?: boolean }) {
  const t = useTranslations("admin.editor");
  const tc = useTranslations("common");
  const v = asBi(value);
  const { lang } = useContentLang();
  const [preview, setPreview] = React.useState(false);
  const ref = React.useRef<HTMLTextAreaElement | null>(null);
  /** Wrap the selection (or insert at the caret) with markdown marks. */
  const format = (kind: "bold" | "heading" | "list") => {
    const el = ref.current;
    const text = v[lang];
    const a = el?.selectionStart ?? text.length;
    const b = el?.selectionEnd ?? text.length;
    const sel = text.slice(a, b);
    let next: string; let caret: number;
    if (kind === "bold") { next = text.slice(0, a) + "**" + sel + "**" + text.slice(b); caret = sel ? b + 4 : a + 2; }
    else {
      const start = text.lastIndexOf("\n", a - 1) + 1;
      const mark = kind === "heading" ? "## " : "- ";
      next = text.slice(0, start) + mark + text.slice(start); caret = b + mark.length;
    }
    onChange({ ...v, [lang]: next });
    window.requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(caret, caret); });
  };
  return (
    <div className="space-y-3">
      {markdown && (
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-0.5" role="toolbar" aria-label={t("formatting")}>
            <button type="button" className="adm-icon-btn" disabled={disabled || preview} onClick={() => format("bold")} aria-label={t("fmtBold")}><Bold className="size-4" /></button>
            <button type="button" className="adm-icon-btn" disabled={disabled || preview} onClick={() => format("heading")} aria-label={t("fmtHeading")}><Heading2 className="size-4" /></button>
            <button type="button" className="adm-icon-btn" disabled={disabled || preview} onClick={() => format("list")} aria-label={t("fmtList")}><List className="size-4" /></button>
          </div>
          <Segmented size="sm" ariaLabel={t("preview")} value={preview ? "preview" : "write"} onChange={(x) => setPreview(x === "preview")} options={[{ value: "write", label: t("write") }, { value: "preview", label: t("preview") }]} />
        </div>
      )}
      {preview ? (
        <div {...langAttrs(lang)} className="rounded-[10px] bg-[#f7f9fc] p-4">
          {v[lang].trim() ? <Markdown>{v[lang]}</Markdown> : <p className="adm-footnote">{t("nothingToPreview")}</p>}
        </div>
      ) : (
        <textarea
          id={id}
          ref={ref}
          {...langAttrs(lang)}
          className={cn("adm-input adm-textarea", langFont(lang), markdown && "min-h-48 text-[13.5px]")}
          value={v[lang]}
          disabled={disabled}
          aria-label={tc(`lang.${lang}`)}
          aria-invalid={invalid || undefined}
          onChange={(e) => onChange({ ...v, [lang]: e.target.value })}
        />
      )}
      {!disabled && <MissingHint bi={v} kind={markdown ? "markdown" : "text"} onFill={(text) => onChange({ ...v, [lang]: text })} />}
    </div>
  );
}

/* ───────────── list editor (add / remove / move) ───────────── */

export function ListEditor<T>({ items, onChange, renderItem, newItem, addLabel, disabled, emptyText }: {
  items: T[]; onChange: (next: T[]) => void; renderItem: (item: T, set: (next: T) => void, index: number) => React.ReactNode; newItem: () => T; addLabel: string; disabled?: boolean; emptyText?: string;
}) {
  const t = useTranslations("admin.editor");
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <div className="space-y-2">
      {items.length === 0 && emptyText && <p className="adm-footnote">{emptyText}</p>}
      {items.map((item, i) => (
        <div key={i} className="adm-item">
          <div className="min-w-0 flex-1">{renderItem(item, (next) => onChange(items.map((x, k) => (k === i ? next : x))), i)}</div>
          <div className="adm-item-actions">
            <button type="button" className="adm-icon-btn" disabled={disabled || i === 0} onClick={() => move(i, -1)} aria-label={t("moveUp")}><ArrowUp className="size-4" /></button>
            <button type="button" className="adm-icon-btn" disabled={disabled || i === items.length - 1} onClick={() => move(i, 1)} aria-label={t("moveDown")}><ArrowDown className="size-4" /></button>
            <button type="button" className="adm-icon-btn hover:!text-[var(--adm-red)]" disabled={disabled} onClick={() => onChange(items.filter((_, k) => k !== i))} aria-label={t("remove")}><X className="size-4" /></button>
          </div>
        </div>
      ))}
      <button type="button" className="adm-btn adm-btn-gray" disabled={disabled} onClick={() => onChange([...items, newItem()])}><Plus className="size-4" />{addLabel}</button>
    </div>
  );
}

export function HighlightsControl({ value, onChange, disabled }: { value: unknown; onChange: (v: Bi[]) => void; disabled?: boolean }) {
  const t = useTranslations("admin.editor");
  const items = (Array.isArray(value) ? value : []).map(asBi);
  return <ListEditor items={items} onChange={onChange} disabled={disabled} newItem={() => ({ fa: "", en: "" })} addLabel={t("addPoint")} renderItem={(it, set) => <BiInput value={it} onChange={set} disabled={disabled} />} />;
}

type Step = { title: Bi; body: Bi };
export function StepsControl({ value, onChange, disabled }: { value: unknown; onChange: (v: Step[]) => void; disabled?: boolean }) {
  const locale = useLocale();
  const t = useTranslations("admin.editor");
  const items: Step[] = (Array.isArray(value) ? value : []).map((it) => {
    const o = (it && typeof it === "object" ? it : {}) as Record<string, unknown>;
    return { title: asBi(o.title), body: asBi(o.body) };
  });
  return (
    <ListEditor
      items={items}
      onChange={onChange}
      disabled={disabled}
      emptyText={t("noSteps")}
      addLabel={t("addStep")}
      newItem={() => ({ title: { fa: "", en: "" }, body: { fa: "", en: "" } })}
      renderItem={(s, set, i) => (
        <div className="space-y-2">
          <p className="adm-footnote ps-1 font-semibold">{t("stepN", { n: formatNumber(i + 1, locale) })}</p>
          <BiInput value={s.title} onChange={(title) => set({ ...s, title })} disabled={disabled} placeholder={t("stepTitle")} />
          <BiText value={s.body} onChange={(body) => set({ ...s, body })} disabled={disabled} />
        </div>
      )}
    />
  );
}

/* ───────────── icon picker ───────────── */

/** Icons the public services pages can show (they resolve any lucide name; these are the sensible ones). */
export const SERVICE_ICONS: Record<string, LucideIcon> = {
  GraduationCap, BadgePercent, StampIcon, Plane, Home, IdCard, MapPinned, Languages, BookOpen, Briefcase, Building2, FileText, Globe,
  HeartHandshake, Wallet, Users, MessageCircle, Phone, ShieldCheck, Landmark, Bus, Compass, Calendar, ClipboardCheck, Award, Sparkles, Headset, Handshake,
};

export function IconPicker({ value, onChange, disabled, ariaLabelledBy }: { value: unknown; onChange: (v: string) => void; disabled?: boolean; ariaLabelledBy?: string }) {
  const cur = typeof value === "string" ? value : "";
  return (
    <div role="radiogroup" aria-labelledby={ariaLabelledBy} className="grid grid-cols-7 gap-1.5 sm:grid-cols-14">
      {Object.entries(SERVICE_ICONS).map(([name, Icon]) => (
        <button
          key={name}
          type="button"
          role="radio"
          aria-checked={cur === name}
          aria-label={name}
          disabled={disabled}
          onClick={() => onChange(name)}
          className={cn("flex aspect-square items-center justify-center rounded-[10px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--adm-tint)]",
            cur === name ? "bg-[var(--adm-tint)] text-white" : "bg-[#f4f6fa] text-[var(--adm-label-2)] hover:bg-[#eaeef5]")}
        >
          <Icon className="size-5" />
        </button>
      ))}
    </div>
  );
}
