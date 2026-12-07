"use client";

/**
 * The record editor: an Apple-style inset grouped form built from a table spec.
 * Editors never see ids/slugs (hidden + derived by the server), bilingual fields show fa + en side
 * by side, and saving is offered by a floating bar that only exists while something has changed.
 */
import * as React from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { ChevronDown, Trash2 } from "lucide-react";
import { Collapsible } from "radix-ui";
import { cn } from "@/lib/utils";
import type { FieldSpec, RefOption, TableSpec } from "@/lib/admin/specs";
import { SECTIONS, type SectionKey } from "@/lib/admin/specs";
import { adminText } from "@/lib/admin/labels";
import { saveRecord, deleteRecord } from "@/lib/admin/actions";
import { useRunAction } from "./shell/run-action";
import { toast } from "@/components/admin/toast";
import {
  BiInput, BiText, DateControl, FieldRow, HighlightsControl, IconPicker, MultiControl, NumberControl, PositionControl, RefCombobox,
  SelectControl, StepsControl, SwitchControl, TagsControl, TextControl, asBi, type Row,
} from "./editor/controls";
import { countNeeds, pendingFor, useContentSource, type Leaf, type Lang } from "./editor/content-lang";
import { ImageField } from "./editor/image-field";
import { LocationPicker } from "./editor/location-picker";
import { SettingControl, isInlineSetting } from "./editor/settings-control";
import { SaveBar } from "./editor/save-bar";
import { ConfirmDialog, useLeaveGuard } from "./editor/confirm-dialog";

const ERROR_CODES = ["unauthorized", "no_db", "unknown_table", "no_service_role", "fk_missing", "duplicate", "db_error", "needs_migration", "required"] as const;

const hasText = (b: { fa: string; en: string }) => Boolean(b.fa.trim() || b.en.trim());

/** Canonical form of a field value: what is compared for "changed?" and what is sent to the server. */
function normalize(f: FieldSpec, v: unknown): unknown {
  if (f.switch) return v === "draft" ? "draft" : "published"; // a missing status means live (the column default)
  switch (f.type) {
    case "text": return typeof v === "string" && v.trim() === "" ? null : v ?? null;
    case "i18n": case "i18n-long": case "i18n-md": return asBi(v);
    case "i18n-list": return (Array.isArray(v) ? v : []).map(asBi).filter(hasText);
    case "steps":
      return (Array.isArray(v) ? v : []).map((it) => ({ title: asBi((it as Row)?.title), body: asBi((it as Row)?.body) })).filter((s) => hasText(s.title) || hasText(s.body));
    case "tags": case "multi": return Array.isArray(v) ? v : [];
    case "boolean": return Boolean(v);
    case "number": return typeof v === "number" ? v : null;
    default: return v === undefined ? null : v;
  }
}
/** The translatable text slots of a field (one per bilingual value; list items and step parts get their own). */
const biType = (f: FieldSpec, row: Row) => (f.type === "setting" ? (row.key === "address" ? "i18n" : null) : f.type);
function leavesOf(type: string | null, v: unknown): { sub: string; bi: { fa: string; en: string }; kind: "text" | "markdown" }[] {
  switch (type) {
    case "i18n": case "i18n-long": return [{ sub: "", bi: asBi(v), kind: "text" }];
    case "i18n-md": return [{ sub: "", bi: asBi(v), kind: "markdown" }];
    case "i18n-list": return (Array.isArray(v) ? v : []).map((x, i) => ({ sub: String(i), bi: asBi(x), kind: "text" as const }));
    case "steps": return (Array.isArray(v) ? v : []).flatMap((x, i) => (["title", "body"] as const).map((part) => ({ sub: `${i}.${part}`, bi: asBi((x as Row | null)?.[part]), kind: "text" as const })));
    default: return [];
  }
}
/** Write a translation into one slot, but only if the slot is still empty (the editor may have typed meanwhile). */
function patchLeaf(type: string | null, v: unknown, sub: string, lang: Lang, text: string): unknown {
  const fill = (b: unknown) => { const x = asBi(b); return x[lang].trim() ? x : { ...x, [lang]: text }; };
  if (type === "i18n-list") { const arr = [...(Array.isArray(v) ? v : [])]; arr[Number(sub)] = fill(arr[Number(sub)]); return arr; }
  if (type === "steps") {
    const [i, part] = sub.split("."); const arr = [...(Array.isArray(v) ? v : [])]; const o = (arr[Number(i)] ?? {}) as Row;
    arr[Number(i)] = { ...o, [part]: fill(o[part]) }; return arr;
  }
  return fill(v);
}
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function isMissing(f: FieldSpec, v: unknown): boolean {
  if (!f.required || f.auto) return false;
  if (f.type === "i18n" || f.type === "i18n-long") return !hasText(asBi(v));
  return v === null || v === undefined || v === "";
}

export function RecordForm({ table, spec, initial, refOptions, isNew, readOnly, slots }: {
  table: string; spec: TableSpec; initial: Row; refOptions?: Record<string, RefOption[]>; isNew: boolean; readOnly: boolean; slots?: { docs?: React.ReactNode };
}) {
  const t = useTranslations("admin.editor");
  const te = useTranslations("admin.editor.err");
  const tRoot = useTranslations();
  const A = adminText(tRoot, table);
  const router = useRouter();
  const run = useRunAction();
  const [row, setRow] = React.useState<Row>(initial);
  const [base, setBase] = React.useState<Row>(initial);
  const [saving, setSaving] = React.useState(false);
  const [attempted, setAttempted] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);

  const fields = spec.fields;
  const dirty = fields.some((f) => !same(normalize(f, row[f.key]), normalize(f, base[f.key])));
  const missing = new Set(fields.filter((f) => isMissing(f, row[f.key])).map((f) => f.key));
  const { dialog, allow } = useLeaveGuard(dirty);

  // Content-language bookkeeping: which bilingual slots miss a language, and how to auto-fill them.
  const leaves = React.useMemo(() => fields.filter((f) => !f.hidden).flatMap((f) => {
    const type = biType(f, row);
    return leavesOf(type, row[f.key]).map((l): Leaf & { f: FieldSpec; type: string | null; sub: string } => ({ ...l, key: `${f.key}#${l.sub}`, f, type }));
  }), [fields, row]);
  const needs = React.useMemo(() => countNeeds(leaves), [leaves]);
  useContentSource("form", needs, (to) => pendingFor(leaves, to, (done, mine) => {
    if (readOnly) return;
    setRow((r) => {
      let next = r;
      for (const l of mine as typeof leaves) { const tx = done.get(l.key); if (tx) next = { ...next, [l.f.key]: patchLeaf(l.type, next[l.f.key], l.sub, to, tx) }; }
      return next;
    });
  }));

  const set = (k: string, v: unknown) => setRow((r) => ({ ...r, [k]: v }));
  const failure = (code: string) => ((ERROR_CODES as readonly string[]).includes(code) ? te(code as (typeof ERROR_CODES)[number]) : te("db_error"));

  const save = async () => {
    if (readOnly || saving || !dirty) return;
    setAttempted(true);
    if (missing.size) {
      toast.error(t("fixRequired"));
      window.setTimeout(() => {
        const el = document.querySelector<HTMLElement>('[data-invalid="true"]');
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
        el?.querySelector<HTMLElement>("input, textarea, button")?.focus({ preventScroll: true });
      }, 30);
      return;
    }
    setSaving(true);
    const payload: Row = {};
    for (const f of fields) {
      if (f.auto) continue;
      const v = normalize(f, row[f.key]);
      if (isNew) { if (v !== null && !(f.type === "boolean" && row[f.key] === undefined)) payload[f.key] = v; }
      else if (!same(v, normalize(f, base[f.key]))) payload[f.key] = v;
    }
    if (!isNew) payload[spec.idField] = row[spec.idField];
    const res = await run(saveRecord(table, payload, { create: isNew }), { silent: true });
    setSaving(false);
    if (!res.ok) { if (res.error !== "unauthorized") toast.error(failure(res.error)); return; }
    toast.success(t("saved"));
    setBase(row);
    if (isNew && res.id) { allow(); router.replace(`/admin/${table}/${encodeURIComponent(res.id)}`); }
    else router.refresh();
  };

  const saveRef = React.useRef(save);
  React.useEffect(() => { saveRef.current = save; });
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") { e.preventDefault(); void saveRef.current(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const remove = async () => {
    setDeleting(true);
    setDeleteError(null);
    const res = await run(deleteRecord(table, String(row[spec.idField])), { silent: true });
    if (res.ok) {
      allow();
      // Full navigation: a client push would re-render the prefetched list that still holds this row.
      window.location.assign(window.location.pathname.replace(/\/[^/]+$/, ""));
      return;
    }
    setDeleting(false);
    setDeleteError(failure(res.error));
  };

  const folder = `${table}/${String(row.slug ?? row.id ?? "new")}`;

  const renderField = (f: FieldSpec): React.ReactNode => {
    const id = `f-${f.key}`;
    const disabled = readOnly || (f.readOnly && !isNew);
    const invalid = attempted && missing.has(f.key);
    const v = row[f.key];
    let label: React.ReactNode = A.field(f);
    let help = A.help(f);
    if (f.type === "setting") {
      const k = String(row.key);
      label = tRoot.has(`admin.settingsForm.keys.${k}`) ? tRoot(`admin.settingsForm.keys.${k}`) : k;
      help = tRoot.has(`admin.settingsForm.help.${k}`) ? tRoot(`admin.settingsForm.help.${k}`) : undefined;
    }
    const wrap = (control: React.ReactNode, opts: { inline?: boolean; center?: boolean; row?: boolean } = {}) => (
      <FieldRow key={f.key} id={id} label={label} help={help} required={f.required} hideLabel={f.type === "setting"} inline={opts.inline ?? true} center={opts.center} row={opts.row} error={invalid ? t("requiredField") : null}>{control}</FieldRow>
    );

    if (f.switch) {
      return wrap(<SwitchControl id={id} labelledBy={`${id}-l`} checked={v !== "draft"} disabled={disabled} onChange={(on) => set(f.key, on ? "published" : "draft")} />, { inline: false, row: true });
    }
    if (f.iconPicker) return wrap(<IconPicker ariaLabelledBy={`${id}-l`} value={v} onChange={(x) => set(f.key, x)} disabled={disabled} />, { inline: false });
    switch (f.type) {
      case "text": return wrap(<TextControl id={id} value={v} onChange={(x) => set(f.key, x)} disabled={disabled} invalid={invalid} ltr={f.key !== "student_name" && f.key !== "author"} />);
      case "number":
        if (f.position) return wrap(<PositionControl id={id} value={v} onChange={(x) => set(f.key, x)} disabled={disabled} />, { center: true });
        return wrap(<NumberControl id={id} value={v} onChange={(x) => set(f.key, x)} disabled={disabled} unit={f.unit} invalid={invalid} />);
      case "boolean": return wrap(<SwitchControl id={id} labelledBy={`${id}-l`} checked={Boolean(v)} disabled={disabled} onChange={(x) => set(f.key, x)} />, { inline: false, row: true });
      case "select":
        return wrap(<SelectControl id={id} ariaLabelledBy={`${id}-l`} value={v} onChange={(x) => set(f.key, x)} disabled={disabled} invalid={invalid} options={(f.options ?? []).map((o) => ({ value: o, label: A.option(f, o) }))} />, { center: true });
      case "multi":
        return wrap(<MultiControl ariaLabelledBy={`${id}-l`} value={v} onChange={(x) => set(f.key, x)} disabled={disabled} options={(f.options ?? []).map((o) => ({ value: o, label: A.option(f, o) }))} />, { center: true });
      case "ref": return wrap(<RefCombobox id={id} value={v} onChange={(x) => set(f.key, x)} options={refOptions?.[f.key] ?? []} required={f.required} disabled={disabled} invalid={invalid} />);
      case "date": return wrap(<DateControl value={v} onChange={(x) => set(f.key, x)} />);
      case "tags": return wrap(<TagsControl id={id} value={v} onChange={(x) => set(f.key, x)} disabled={disabled} wordsOnly={f.wordsOnly} />);
      case "i18n": return wrap(<BiInput id={id} value={v} onChange={(x) => set(f.key, x)} disabled={disabled} invalid={invalid} />);
      case "i18n-long": return wrap(<BiText id={id} value={v} onChange={(x) => set(f.key, x)} disabled={disabled} invalid={invalid} />, { inline: false });
      case "i18n-md": return wrap(<BiText id={id} value={v} onChange={(x) => set(f.key, x)} disabled={disabled} markdown />, { inline: false });
      case "i18n-list": return wrap(<HighlightsControl value={v} onChange={(x) => set(f.key, x)} disabled={disabled} />, { inline: false });
      case "steps": return wrap(<StepsControl value={v} onChange={(x) => set(f.key, x)} disabled={disabled} />, { inline: false });
      case "image": return wrap(<ImageField id={id} value={v} onChange={(x) => set(f.key, x)} folder={folder} disabled={disabled} invalid={invalid} wide={f.key !== "logo_url"} />, { inline: false });
      case "location":
        return wrap(<LocationPicker lat={row.lat} lng={row.lng} disabled={disabled} onChange={(la, ln) => setRow((r) => ({ ...r, lat: la, lng: ln }))} />, { inline: false });
      case "setting": return wrap(<SettingControl id={id} settingKey={String(row.key)} value={v} onChange={(x) => set(f.key, x)} disabled={disabled} />, { inline: isInlineSetting(String(row.key)) });
      case "json": return null;
    }
  };

  const visible = (s: SectionKey) => fields.filter((f) => (f.section ?? "basic") === s && !f.hidden);

  return (
    <div className="space-y-8">
      {SECTIONS.map((s) => {
        if (s === "docs") {
          if (!slots?.docs) return null;
          return (
            <section key={s} aria-label={A.section(s)}>
              <h2 className="adm-section-label">{A.section(s)}</h2>
              {isNew ? <p className="adm-group adm-callout px-4 py-4">{t("docsAfterSave")}</p> : slots.docs}
            </section>
          );
        }
        const list = visible(s);
        if (!list.length) return null;
        if (s === "more") {
          return (
            <Collapsible.Root key={s} className="group/more">
              <Collapsible.Trigger className="adm-section-label flex w-full items-center gap-1.5 rounded-lg py-1 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--adm-tint)]">
                <ChevronDown className="size-4 transition-transform duration-200 group-data-[state=closed]/more:-rotate-90 group-data-[state=closed]/more:rtl:rotate-90" />
                {A.section(s)}
              </Collapsible.Trigger>
              <Collapsible.Content className="overflow-hidden data-[state=closed]:animate-[collapsible-up_0.22s_ease-out] data-[state=open]:animate-[collapsible-down_0.22s_ease-out] motion-reduce:animate-none">
                <div className="adm-group">{list.map(renderField)}</div>
              </Collapsible.Content>
            </Collapsible.Root>
          );
        }
        return (
          <section key={s} aria-label={A.section(s)}>
            <h2 className={cn("adm-section-label", table === "site_settings" && "sr-only")}>{A.section(s)}</h2>
            <div className="adm-group">{list.map(renderField)}</div>
          </section>
        );
      })}

      {!isNew && !readOnly && table !== "site_settings" && (
        <section>
          <div className="adm-group">
            <button type="button" className="adm-row text-[var(--adm-red)]" onClick={() => { setDeleteError(null); setConfirmDelete(true); }}>
              <Trash2 className="size-4" />{t("deleteRow", { name: A.singular() })}
            </button>
          </div>
        </section>
      )}

      <SaveBar visible={dirty && !readOnly} saving={saving} onSave={save} onReset={() => { setRow(base); setAttempted(false); }} />
      {dialog}
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={t("deleteTitle")}
        body={t("deleteBody")}
        note={table === "universities" ? t("deleteCascade") : undefined}
        confirmLabel={deleting ? t("deleting") : t("deleteConfirm")}
        cancelLabel={t("cancel")}
        danger
        busy={deleting}
        error={deleteError}
        onConfirm={remove}
      />
    </div>
  );
}
