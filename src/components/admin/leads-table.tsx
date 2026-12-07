"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { MessageCircle, Phone, Download, Search, ChevronLeft, X } from "lucide-react";
import type { Lead } from "@/lib/types";
import { formatDate, formatNumber } from "@/lib/utils";
import { useMoney } from "@/lib/money";
import { Segmented, Dialog, DialogContent } from "@/components/ui/primitives";
import { updateLeadStatus } from "@/lib/admin/actions";
import { toast } from "./toast";
import { useRunAction } from "./shell/run-action";
import { relativeTime } from "./shell/relative-time";
import { waLink, telLink } from "./shell/lead-utils";

const STATUSES = ["new", "contacted", "closed"] as const;
type Status = (typeof STATUSES)[number];
const statusOf = (l: Lead): Status => l.status ?? "new";
const norm = (s: string) => s.toLowerCase().replace(/ي/g, "ی").replace(/ك/g, "ک");

export function LeadsTable({ leads: initial }: { leads: Lead[] }) {
  const t = useTranslations("admin.leadsPage");
  const root = useTranslations();
  const locale = useLocale();
  const money = useMoney();
  const run = useRunAction();
  const [leads, setLeads] = React.useState(initial);
  const [filter, setFilter] = React.useState<"all" | Status>("new");
  const [q, setQ] = React.useState("");
  const [openId, setOpenId] = React.useState<string | null>(null);

  const count = (s: Status) => leads.filter((l) => statusOf(l) === s).length;
  const nq = norm(q.trim());
  const list = leads.filter((l) => (filter === "all" || statusOf(l) === filter) && (!nq || norm([l.name, l.phone, l.desired_major ?? "", l.email ?? ""].join(" ")).includes(nq)));
  const open = leads.find((l) => l.id === openId) ?? null;

  const setStatus = async (id: string, status: Status) => {
    const prev = leads.find((l) => l.id === id)?.status;
    setLeads((ls) => ls.map((l) => (l.id === id ? { ...l, status } : l)));
    const res = await run(updateLeadStatus(id, status));
    if (res.ok) toast.success(t("saved"));
    else setLeads((ls) => ls.map((l) => (l.id === id ? { ...l, status: prev } : l))); // rolled back; run() already toasted why
  };

  const exportCsv = () => {
    const cols = ["created_at", "name", "phone", "email", "country", "interest_level", "desired_major", "budget_usd", "message", "source_page", "locale", "status"] as const;
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = "﻿" + [cols.join(","), ...list.map((l) => cols.map((c) => esc(l[c])).join(","))].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `eduways-leads-${new Date().toISOString().slice(0, 10)}.csv` });
    a.click();
    URL.revokeObjectURL(url);
  };

  const detail = (label: string, value?: React.ReactNode, ltr?: boolean) => value ? (
    <div className="adm-row !items-start"><span className="adm-footnote w-24 shrink-0 pt-0.5">{label}</span><span className={`adm-body min-w-0 flex-1 break-words ${ltr ? "font-en" : ""}`} dir={ltr ? "ltr" : undefined}>{value}</span></div>
  ) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="max-sm:w-full"><Segmented<"all" | Status> size="sm" value={filter} onChange={setFilter} animated ariaLabel={t("title")}
          options={[...STATUSES.map((s) => {
            // Zero is left out: Persian "۰" renders as a dot at this size and reads as a stray bullet.
            const n = count(s);
            return { value: s, label: <>{t(s)}{n > 0 && <span className="ms-1.5 tabular-nums opacity-60">{formatNumber(n, locale)}</span>}</> };
          }), { value: "all", label: t("all") }]} /></div>
        <div className="relative min-w-0 flex-1 sm:min-w-56">
          <Search className="pointer-events-none absolute inset-y-0 my-auto size-4 text-[var(--adm-label-3)] start-3" aria-hidden />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")} aria-label={t("search")} className="adm-input adm-search ps-9 pe-9" />
          {q && <button type="button" onClick={() => setQ("")} aria-label={t("clearSearch")} className="absolute inset-y-0 my-auto grid size-6 place-items-center rounded-full text-[var(--adm-label-3)] end-2 hover:text-[var(--adm-label-2)]"><X className="size-3.5" /></button>}
        </div>
        <button type="button" onClick={exportCsv} disabled={!list.length} className="adm-btn adm-btn-gray"><Download className="size-4" />{root("admin.csv")}</button>
      </div>

      {list.length === 0 ? (
        <div className="adm-group px-6 py-14 text-center">
          <p className="adm-title">{nq || filter !== "new" ? t("noResults") : t("emptyTitle")}</p>
          {!nq && filter === "new" && <p className="adm-callout mt-1">{t("emptyBody")}</p>}
        </div>
      ) : (
        <div className="adm-group">
          {list.map((l) => (
            <button key={l.id} type="button" onClick={() => setOpenId(l.id ?? null)} className="adm-row !min-h-[64px]">
              <span className="min-w-0 flex-1">
                <span className="adm-headline block truncate">{l.name}</span>
                <span className="adm-footnote block truncate"><span className="font-en" dir="ltr">{l.phone}</span>{l.desired_major ? ` · ${l.desired_major}` : ""}</span>
              </span>
              <span className="adm-caption shrink-0 max-sm:hidden" suppressHydrationWarning>{relativeTime(l.created_at, locale)}</span>
              <span className={`adm-pill max-sm:hidden ${{ new: "adm-pill-blue", contacted: "adm-pill-green", closed: "adm-pill-gray" }[statusOf(l)]}`}>{t(statusOf(l))}</span>
              <ChevronLeft className="size-4 shrink-0 text-[var(--adm-label-3)] ltr:rotate-180" aria-hidden />
            </button>
          ))}
        </div>
      )}

      <Dialog open={Boolean(open)} onOpenChange={(o) => !o && setOpenId(null)}>
        {open && (
          <DialogContent side="end" heading={open.name} description={relativeTime(open.created_at, locale)}>
            <div className="adm mt-2 space-y-5 rounded-2xl p-3">
              <div className="grid grid-cols-2 gap-2">
                <a href={waLink(open.phone, t("waText", { name: open.name }))} target="_blank" rel="noopener" className="adm-btn adm-btn-primary !min-h-11"><MessageCircle className="size-[18px]" />{t("whatsapp")}</a>
                <a href={telLink(open.phone)} className="adm-btn adm-btn-gray !min-h-11"><Phone className="size-[18px]" />{t("call")}</a>
              </div>
              <div>
                <p className="adm-section-label">{t("statusTitle")}</p>
                <Segmented<Status> size="sm" className="w-full [&>button]:flex-1" value={statusOf(open)} onChange={(s) => open.id && setStatus(open.id, s)} options={STATUSES.map((s) => ({ value: s, label: t(s) }))} />
              </div>
              <div className="adm-sheet-group">
                {detail(t("phone"), open.phone, true)}
                {detail(t("email"), open.email, true)}
                {detail(t("country"), open.country ? root(`consultation.countries.${open.country}` as never) : null)}
                {detail(t("level"), open.interest_level ? root(`common.${open.interest_level}` as never) : null)}
                {detail(t("major"), open.desired_major)}
                {detail(t("budget"), open.budget_usd ? money.usd(open.budget_usd) : null)}
                {detail(t("source"), open.source_page, true)}
                {detail(t("time"), open.created_at ? formatDate(open.created_at, locale) : null)}
              </div>
              <div>
                <p className="adm-section-label">{t("message")}</p>
                <div className="adm-sheet-group px-4 py-3"><p className="adm-body whitespace-pre-wrap break-words">{open.message || <span className="text-[var(--adm-label-3)]">{t("noMessage")}</span>}</p></div>
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
