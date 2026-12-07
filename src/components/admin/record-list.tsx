"use client";

import * as React from "react";
import { useTranslations, useLocale } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { CheckCircle2, ListChecks, Plus, Search, X } from "lucide-react";
import { Checkbox, Select } from "@/components/ui/primitives";
import { TABLE_ICON, TABLE_TONE } from "./shell/nav-config";
import { useRunAction } from "./shell/run-action";
import { toast } from "./toast";
import { ConfirmDialog } from "./editor/confirm-dialog";
import { ListRow } from "./list/list-row";
import { BulkBar } from "./list/bulk-bar";
import type { ListItem, ListConfig, Opt } from "./list/types";
import type { RowActions } from "./list/row-menu";
import { setField, bulkSetField, bulkDelete, deleteRecord, duplicateRecord } from "@/lib/admin/actions";
import { formatNumber } from "@/lib/utils";

export type { ListItem, Opt } from "./list/types";

const PAGE = 30;
const norm = (s: string) => s.toLowerCase().replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/‌/g, " ");
const DESC_SORTS = new Set(["programs", "discount", "year"]);
/** What "default" means per table — the order the server already sends rows in. */
const DEFAULT_SORT_LABEL: Record<string, string> = { universities: "score", programs: "university", stories: "newest", posts: "newest", services: "order", faqs: "order" };
const BASE_VIEWS = new Set(["all", "published", "draft"]);

function matchesView(i: ListItem, view: string): boolean {
  switch (view) {
    case "all": return true;
    case "published": return i.on.status === true;
    case "draft": return i.on.status === false;
    case "featured": return Boolean(i.on.is_featured);
    case "moh": return Boolean(i.on.moh_approved);
    default: return i.flags.includes(view);
  }
}

export function RecordList({ table, items, universities, levels, config, createLabel }: {
  table: string; items: ListItem[]; universities: Opt[]; levels: Opt[]; config: ListConfig; createLabel?: string;
}) {
  const t = useTranslations("admin.list");
  const te = useTranslations("admin.editor");
  const tTables = useTranslations("admin.tables");
  const locale = useLocale();
  const router = useRouter();
  const run = useRunAction();
  const Icon = TABLE_ICON[table];
  const manage = table !== "site_settings";

  const [rows, setRows] = React.useState(items);
  React.useEffect(() => setRows(items), [items]);
  const [q, setQ] = React.useState(config.initial.q ?? "");
  const [uni, setUni] = React.useState("all");
  const [level, setLevel] = React.useState("all");
  const [view, setView] = React.useState(config.initial.view ?? "all");
  const [sort, setSort] = React.useState(config.sorts.includes(config.initial.sort ?? "") ? config.initial.sort! : "default");
  const [page, setPage] = React.useState(1);
  const [selecting, setSelecting] = React.useState(false);
  const [sel, setSel] = React.useState<Set<string>>(new Set());
  const [del, setDel] = React.useState<string[] | null>(null);
  const pending = React.useRef(new Set<string>());
  const name = tTables(`${table}.singular` as never);

  /* ---- URL sync (no navigation, just the address bar) ---- */
  React.useEffect(() => {
    const id = window.setTimeout(() => {
      const p = new URLSearchParams();
      if (q.trim()) p.set("q", q.trim());
      if (view !== "all") p.set("view", view);
      if (sort !== "default") p.set("sort", sort);
      const qs = p.toString();
      window.history.replaceState(window.history.state, "", window.location.pathname + (qs ? `?${qs}` : ""));
    }, 300);
    return () => window.clearTimeout(id);
  }, [q, view, sort]);

  /* ---- Escape leaves selection mode ---- */
  const exitSelect = React.useCallback(() => { setSelecting(false); setSel(new Set()); }, []);
  React.useEffect(() => {
    if (!selecting) return;
    const on = (e: KeyboardEvent) => { if (e.key === "Escape" && del === null) exitSelect(); };
    document.addEventListener("keydown", on);
    return () => document.removeEventListener("keydown", on);
  }, [selecting, del, exitSelect]);

  /* ---- derived list ---- */
  const nq = norm(q.trim());
  const filtered = React.useMemo(() => rows.filter((i) =>
    (!nq || norm(i.title + " " + i.subtitle).includes(nq)) &&
    (uni === "all" || i.university === uni) && (level === "all" || i.level === level) && matchesView(i, view)), [rows, nq, uni, level, view]);
  const list = React.useMemo(() => {
    if (sort === "default") return filtered;
    const arr = [...filtered];
    if (sort === "name") return arr.sort((a, b) => a.title.localeCompare(b.title, locale));
    const dir = DESC_SORTS.has(sort) ? -1 : 1;
    return arr.sort((a, b) => {
      const x = a.sort[sort], y = b.sort[sort];
      if (x == null || y == null) return x == null && y == null ? 0 : x == null ? 1 : -1; // rows without a value sink
      return (x - y) * dir;
    });
  }, [filtered, sort, locale]);
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const cur = Math.min(page, pages);
  const shown = list.slice((cur - 1) * PAGE, cur * PAGE);
  const isFiltered = Boolean(nq) || uni !== "all" || level !== "all" || view !== "all";
  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };
  const reorderable = config.ordered && sort === "default" && !isFiltered;

  const chips = React.useMemo(() => {
    const count = (v: string) => rows.filter((i) => matchesView(i, v)).length;
    const keys = ["all", ...(config.hasStatus ? ["published", "draft"] : []), ...config.chips];
    return keys.map((k) => ({ key: k, n: count(k) })).filter((c) => c.key === "all" || BASE_VIEWS.has(c.key) || c.n > 0 || c.key === view);
  }, [rows, config.hasStatus, config.chips, view]);
  const chipLabel = (k: string) => (k === "all" ? t("all") : k === "published" ? t("published") : k === "draft" ? t("draft") : t(`flag${k.charAt(0).toUpperCase()}${k.slice(1)}` as never));

  const sortOptions = config.sorts.length === 0 ? [] : [
    { value: "default", label: t(`sort.${DEFAULT_SORT_LABEL[table] ?? "default"}` as never) },
    ...config.sorts.map((s) => ({ value: s, label: t(`sort.${s}` as never) })),
  ];

  /* ---- actions (optimistic; `run` toasts failures and we roll back) ---- */
  const toggle = async (ids: string[], field: string, value: boolean) => {
    const keys = ids.map((id) => `${id}:${field}`);
    if (ids.length === 1 && pending.current.has(keys[0])) return false;
    keys.forEach((k) => pending.current.add(k));
    const before = new Map(rows.filter((r) => ids.includes(r.id)).map((r) => [r.id, Boolean(r.on[field])]));
    setRows((rs) => rs.map((r) => (before.has(r.id) ? { ...r, on: { ...r.on, [field]: value } } : r)));
    const payload = field === "status" ? (value ? "published" : "draft") : value;
    const res = ids.length === 1 ? await run(setField(table, ids[0], field, payload)) : await run(bulkSetField(table, ids, field, payload));
    keys.forEach((k) => pending.current.delete(k));
    if (!res.ok) setRows((rs) => rs.map((r) => (before.has(r.id) ? { ...r, on: { ...r.on, [field]: before.get(r.id)! } } : r)));
    return res.ok;
  };

  const bulkStatus = async (value: boolean) => {
    const ids = list.filter((i) => sel.has(i.id)).map((i) => i.id);
    if (!ids.length) return;
    if (await toggle(ids, "status", value)) {
      toast.success(t(value ? "bulkShown" : "bulkHidden", { count: formatNumber(ids.length, locale), name }));
      setSel(new Set());
    }
  };

  const confirmDelete = async () => {
    const ids = del;
    setDel(null);
    if (!ids?.length) return;
    const prev = rows;
    setRows((rs) => rs.filter((r) => !ids.includes(r.id)));
    setSel((s) => new Set([...s].filter((id) => !ids.includes(id))));
    const res = ids.length === 1 ? await run(deleteRecord(table, ids[0])) : await run(bulkDelete(table, ids));
    if (res.ok) toast.success(t("bulkDeleted", { count: formatNumber(ids.length, locale), name }));
    else setRows(prev);
  };

  const duplicate = async (id: string) => {
    const res = await run(duplicateRecord(table, id, t("copySuffix")));
    if (res.ok && res.id) {
      toast.success(t("copied"));
      router.push(`/admin/${table}/${encodeURIComponent(res.id)}` as never);
    }
  };

  const move = async (id: string, dir: -1 | 1) => {
    const i = rows.findIndex((r) => r.id === id);
    const j = i + dir;
    const a = rows[i], b = rows[j];
    if (!a || !b || a.order == null || b.order == null) return;
    const prev = rows;
    const next = [...rows];
    next[i] = { ...b, order: a.order };
    next[j] = { ...a, order: b.order };
    setRows(next);
    const res = await run(setField(table, id, "order", dir < 0 ? b.order : b.order + 1));
    if (!res.ok) setRows(prev);
  };

  const actionsFor = (item: ListItem): RowActions => {
    const idx = rows.findIndex((r) => r.id === item.id);
    return {
      switches: config.switches,
      canDuplicate: config.canDuplicate,
      canDelete: manage,
      ordered: reorderable,
      canMoveUp: idx > 0,
      canMoveDown: idx >= 0 && idx < rows.length - 1,
      onToggle: (f, v) => void toggle([item.id], f, v),
      onDuplicate: () => void duplicate(item.id),
      onDelete: () => setDel([item.id]),
      onMove: (d) => void move(item.id, d),
    };
  };

  const allShownSelected = shown.length > 0 && shown.every((i) => sel.has(i.id));
  const selectedCount = list.filter((i) => sel.has(i.id)).length;
  const flagView = !BASE_VIEWS.has(view);

  return (
    <div className="space-y-4">
      {chips.length > 1 && (
        <div className="adm-scroll -mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 md:-mx-8 md:px-8" role="group" aria-label={t("summary")}>
          {chips.map((c) => (
            <button key={c.key} type="button" aria-pressed={view === c.key} onClick={() => { setView(c.key); setPage(1); }} className="adm-sumchip">
              <span className="font-bold">{formatNumber(c.n, locale)}</span>
              <span>{chipLabel(c.key)}</span>
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {(rows.length > 8 || q) && (
          <div className="relative min-w-0 basis-full flex-1 sm:min-w-48 sm:basis-auto">
            <Search className="pointer-events-none absolute inset-y-0 my-auto size-4 text-[var(--adm-label-3)] start-3" aria-hidden />
            <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder={t("search")} aria-label={t("search")} className="adm-input adm-search ps-9 pe-9" />
            {q && <button type="button" onClick={() => { setQ(""); setPage(1); }} aria-label={t("clearSearch")} className="absolute inset-y-0 my-auto grid size-6 place-items-center rounded-full text-[var(--adm-label-3)] end-2 hover:text-[var(--adm-label-2)]"><X className="size-3.5" /></button>}
          </div>
        )}
        {universities.length > 0 && (
          <Select size="sm" className="max-sm:!h-10 min-w-0 w-[calc(50%_-_0.25rem)] sm:w-48 sm:flex-none" ariaLabel={t("university")} value={uni} onValueChange={reset(setUni)} options={[{ value: "all", label: t("allUniversities") }, ...universities]} />
        )}
        {levels.length > 0 && (
          <Select size="sm" className="max-sm:!h-10 min-w-0 w-[calc(50%_-_0.25rem)] sm:w-36 sm:flex-none" ariaLabel={t("level")} value={level} onValueChange={reset(setLevel)} options={[{ value: "all", label: t("allLevels") }, ...levels]} />
        )}
        {sortOptions.length > 0 && (
          <Select size="sm" className="max-sm:!h-10 min-w-0 w-[calc(50%_-_0.25rem)] sm:w-40 sm:flex-none" ariaLabel={t("sortBy")} value={sort} onValueChange={reset(setSort)} options={sortOptions} />
        )}
        {manage && rows.length > 0 && (
          <button type="button" onClick={() => (selecting ? exitSelect() : setSelecting(true))} aria-pressed={selecting} className={`adm-btn ${selecting ? "adm-btn-primary" : "adm-btn-gray"} !min-h-9 max-sm:!min-h-10 ms-auto`}>
            <ListChecks className="size-4" />{selecting ? t("selectDone") : t("select")}
          </button>
        )}
      </div>

      {list.length === 0 ? (
        <div className="adm-group flex flex-col items-center gap-3 px-6 py-14 text-center">
          <span className="adm-icon-chip !size-11 !rounded-xl" style={{ background: flagView && !nq ? "var(--adm-green)" : isFiltered ? "var(--adm-label-3)" : TABLE_TONE[table] }}>{flagView && !nq ? <CheckCircle2 /> : isFiltered ? <Search /> : Icon && <Icon />}</span>
          <p className="adm-title">{flagView && !nq ? t("flagClean") : isFiltered ? t("noResults") : t("emptyTitle")}</p>
          <p className="adm-callout">{flagView && !nq ? t("flagCleanBody") : isFiltered ? t("noResultsBody") : t("emptyBody")}</p>
          {isFiltered && <button type="button" className="adm-btn adm-btn-gray" onClick={() => { setQ(""); setUni("all"); setLevel("all"); setView("all"); setPage(1); }}>{t("clearAll")}</button>}
          {!isFiltered && createLabel && <Link href={`/admin/${table}/new` as never} className="adm-btn adm-btn-primary mt-1"><Plus className="size-4" />{createLabel}</Link>}
        </div>
      ) : (
        <>
          {selecting && (
            <div className="px-4 font-medium">
              <Checkbox
                checked={allShownSelected}
                onCheckedChange={(c) => setSel((s) => { const n = new Set(s); shown.forEach((i) => (c === true ? n.add(i.id) : n.delete(i.id))); return n; })}
                label={t("selectPage")}
                className="!size-[22px]"
              />
            </div>
          )}
          <div className="adm-group">
            {shown.map((i) => (
              <ListRow
                key={i.id}
                item={i}
                table={table}
                hasStatus={config.hasStatus}
                switches={config.switches}
                actions={actionsFor(i)}
                selecting={selecting}
                selected={sel.has(i.id)}
                onSelect={(id, v) => setSel((s) => { const n = new Set(s); if (v) n.add(id); else n.delete(id); return n; })}
                onToggle={(f, v) => void toggle([i.id], f, v)}
              />
            ))}
          </div>
        </>
      )}

      {list.length > 0 && (
        <div className="flex items-center justify-between gap-3 px-1">
          <p className="adm-footnote tabular-nums">{pages > 1
            ? t("range", { from: formatNumber((cur - 1) * PAGE + 1, locale), to: formatNumber(Math.min(cur * PAGE, list.length), locale), total: formatNumber(list.length, locale) })
            : t("count", { count: formatNumber(list.length, locale) })}</p>
          {pages > 1 && (
            <div className="flex gap-2">
              <button type="button" className="adm-btn adm-btn-gray" disabled={cur === 1} onClick={() => { setPage(cur - 1); window.scrollTo({ top: 0 }); }}>{t("prev")}</button>
              <button type="button" className="adm-btn adm-btn-gray" disabled={cur === pages} onClick={() => { setPage(cur + 1); window.scrollTo({ top: 0 }); }}>{t("next")}</button>
            </div>
          )}
        </div>
      )}

      <BulkBar
        count={selecting ? selectedCount : 0}
        canStatus={config.hasStatus}
        onShow={() => void bulkStatus(true)}
        onDraft={() => void bulkStatus(false)}
        onDelete={() => setDel(list.filter((i) => sel.has(i.id)).map((i) => i.id))}
      />

      <ConfirmDialog
        open={del !== null}
        onOpenChange={(o) => { if (!o) setDel(null); }}
        title={del && del.length > 1 ? t("deleteManyTitle", { count: formatNumber(del.length, locale) }) : t("deleteTitle")}
        body={t("deleteBody")}
        note={table === "universities" ? te("deleteCascade") : undefined}
        confirmLabel={t("deleteConfirm")}
        cancelLabel={te("cancel")}
        danger
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
