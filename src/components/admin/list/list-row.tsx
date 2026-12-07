"use client";

import * as React from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, Copy, ExternalLink, Trash2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Checkbox, Switch as SwitchControl, Tooltip } from "@/components/ui/primitives";
import { TABLE_ICON, TABLE_TONE } from "../shell/nav-config";
import { RowPreview } from "./row-preview";
import { RowMenu, type RowActions } from "./row-menu";
import { SERVICE_ICONS } from "../editor/controls";
import type { ListItem, Switch } from "./types";

function Thumb({ item, table }: { item: ListItem; table: string }) {
  const [broken, setBroken] = React.useState(false);
  const Icon = (item.icon && SERVICE_ICONS[item.icon]) || TABLE_ICON[table];
  if (!item.image || broken) {
    return <span className="adm-icon-chip !size-10 !rounded-[10px]" style={{ background: TABLE_TONE[table] }}>{Icon && <Icon className="!size-5" />}</span>;
  }
  return <Image src={item.image} alt="" width={40} height={40} unoptimized loading="lazy" onError={() => setBroken(true)} className={`adm-thumb ${item.logo ? "adm-thumb-logo" : ""}`} />;
}

const MISSING = ["noEnglish", "noLogo", "noTuition"] as const;

export function ListRow({ item, table, hasStatus, switches, actions, selecting, selected, onSelect, onToggle }: {
  item: ListItem; table: string; hasStatus: boolean; switches: Switch[]; actions: RowActions;
  selecting: boolean; selected: boolean; onSelect: (id: string, v: boolean) => void; onToggle: (field: string, v: boolean) => void;
}) {
  const t = useTranslations("admin.list");
  const editHref = `/admin/${table}/${encodeURIComponent(item.id)}`;
  const live = item.on.status;
  const missing = MISSING.filter((m) => item.flags.includes(m));

  return (
    <div className="adm-row adm-lrow group !min-h-[60px]" data-inset-icon data-selected={selected}>
      {selecting && (
        <span className="relative z-10 -ms-1 grid size-10 place-items-center">
          <Checkbox checked={selected} onCheckedChange={(c) => onSelect(item.id, c === true)} aria-label={item.title} className="!size-[22px]" />
        </span>
      )}
      <Thumb item={item} table={table} />
      <div className="min-w-0 flex-1">
        <RowPreview item={item} editHref={editHref}>
          <Link
            href={editHref as never}
            className="adm-lrow-link block min-w-0"
            onClick={selecting ? (e) => { e.preventDefault(); onSelect(item.id, !selected); } : undefined}
          >
            <span className="adm-headline block truncate">{item.title}</span>
            {item.subtitle && <span className="adm-footnote line-clamp-2 block sm:truncate" dir="auto">{item.subtitle}</span>}
          </Link>
        </RowPreview>

        {(item.on.is_featured || item.on.moh_approved || missing.length > 0 || item.moh || live === false || switches.length > 0) && (
          <span className="relative z-10 mt-1 flex flex-wrap items-center gap-1.5">
            {live === false && <span className="adm-badge adm-badge-amber sm:hidden">{t("badge.draft")}</span>}
            {switches.map((s) => {
              const on = Boolean(item.on[s.key]);
              return (
                <React.Fragment key={s.key}>
                  {on && <span className={`adm-badge ${s.key === "moh_approved" ? "adm-badge-green" : "adm-badge-blue"} sm:hidden`}>{t(`badge.${s.key}` as never)}</span>}
                  {!selecting && (
                    <button type="button" aria-pressed={on} onClick={() => onToggle(s.key, !on)} data-on={on} className="adm-togchip max-sm:hidden">
                      {s.label}
                    </button>
                  )}
                  {selecting && on && <span className={`adm-badge ${s.key === "moh_approved" ? "adm-badge-green" : "adm-badge-blue"} max-sm:hidden`}>{t(`badge.${s.key}` as never)}</span>}
                </React.Fragment>
              );
            })}
            {item.moh === "yes" && <span className="adm-badge adm-badge-green">{t("badge.mohYes")}</span>}
            {item.moh === "no" && <span className="adm-badge adm-badge-gray">{t("badge.mohNo")}</span>}
            {missing.map((m) => <span key={m} className="adm-badge adm-badge-amber">{t(`badge.${m}` as never)}</span>)}
          </span>
        )}
      </div>

      {!selecting && (
        <div className="adm-lrow-actions relative z-10 flex items-center gap-0.5 max-sm:hidden">
          {actions.ordered && (
            <>
              <Tooltip content={t("moveUp")}><button type="button" className="adm-icon-btn" disabled={!actions.canMoveUp} onClick={() => actions.onMove(-1)} aria-label={t("moveUp")}><ArrowUp className="size-4" /></button></Tooltip>
              <Tooltip content={t("moveDown")}><button type="button" className="adm-icon-btn" disabled={!actions.canMoveDown} onClick={() => actions.onMove(1)} aria-label={t("moveDown")}><ArrowDown className="size-4" /></button></Tooltip>
            </>
          )}
          {item.siteHref && (
            <Tooltip content={t("viewOnSite")}><Link href={item.siteHref as never} target="_blank" className="adm-icon-btn" aria-label={t("viewOnSite")}><ExternalLink className="size-4" /></Link></Tooltip>
          )}
          {actions.canDuplicate && (
            <Tooltip content={t("duplicate")}><button type="button" className="adm-icon-btn" onClick={actions.onDuplicate} aria-label={t("duplicate")}><Copy className="size-4" /></button></Tooltip>
          )}
          {actions.canDelete && <Tooltip content={t("delete")}><button type="button" className="adm-icon-btn adm-icon-btn-danger" onClick={actions.onDelete} aria-label={t("delete")}><Trash2 className="size-4" /></button></Tooltip>}
        </div>
      )}

      {!selecting && <RowMenu item={item} editHref={editHref} actions={actions} className="relative z-10 sm:hidden" />}

      {hasStatus && !selecting && (
        <span className="relative z-10 flex shrink-0 items-center gap-2">
          <span aria-hidden className={`adm-caption w-14 text-end max-sm:hidden ${live ? "!text-[var(--adm-green)]" : ""}`}>{live ? t("published") : t("draft")}</span>
          <SwitchControl checked={Boolean(live)} onCheckedChange={(v) => onToggle("status", v)} aria-label={t("showOnSite")} className="adm-switch-hit" />
        </span>
      )}
    </div>
  );
}
