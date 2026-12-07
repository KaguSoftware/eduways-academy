"use client";

import * as React from "react";
import { DropdownMenu } from "radix-ui";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, Check, Copy, ExternalLink, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { ListItem, Switch } from "./types";

export interface RowActions {
  switches: Switch[];
  canDuplicate: boolean;
  canDelete: boolean;
  ordered: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onToggle: (field: string, value: boolean) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onMove: (dir: -1 | 1) => void;
}

/** Everything a row can do, in one branded menu — the touch-friendly twin of the desktop hover buttons. */
export function RowMenu({ item, editHref, actions, className }: { item: ListItem; editHref: string; actions: RowActions; className?: string }) {
  const t = useTranslations("admin.list");
  // Let the menu finish closing before a dialog opens, so focus is returned cleanly.
  const later = (fn: () => void) => () => window.setTimeout(fn, 0);
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button type="button" className={`adm-icon-btn ${className ?? ""}`} aria-label={t("moreActions")}><MoreHorizontal className="size-[18px]" /></button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={6} collisionPadding={12} className="adm-pop adm-menu">
          <DropdownMenu.Item asChild>
            <Link href={editHref as never} className="adm-menu-item"><Pencil />{t("edit")}</Link>
          </DropdownMenu.Item>
          {item.siteHref && (
            <DropdownMenu.Item asChild>
              <Link href={item.siteHref as never} target="_blank" className="adm-menu-item"><ExternalLink />{t("viewOnSite")}</Link>
            </DropdownMenu.Item>
          )}
          {actions.switches.length > 0 && <DropdownMenu.Separator className="adm-menu-sep" />}
          {actions.switches.map((s) => (
            <DropdownMenu.CheckboxItem key={s.key} checked={Boolean(item.on[s.key])} onCheckedChange={(v) => actions.onToggle(s.key, v === true)} className="adm-menu-item">
              <span className="min-w-0 flex-1 truncate">{s.label}</span>
              <DropdownMenu.ItemIndicator><Check className="size-4 !text-[var(--adm-tint)]" /></DropdownMenu.ItemIndicator>
            </DropdownMenu.CheckboxItem>
          ))}
          {(actions.ordered || actions.canDuplicate) && <DropdownMenu.Separator className="adm-menu-sep" />}
          {actions.ordered && (
            <>
              <DropdownMenu.Item className="adm-menu-item" disabled={!actions.canMoveUp} onSelect={() => actions.onMove(-1)}><ArrowUp />{t("moveUp")}</DropdownMenu.Item>
              <DropdownMenu.Item className="adm-menu-item" disabled={!actions.canMoveDown} onSelect={() => actions.onMove(1)}><ArrowDown />{t("moveDown")}</DropdownMenu.Item>
            </>
          )}
          {actions.canDuplicate && <DropdownMenu.Item className="adm-menu-item" onSelect={actions.onDuplicate}><Copy />{t("duplicate")}</DropdownMenu.Item>}
          {actions.canDelete && (
            <>
              <DropdownMenu.Separator className="adm-menu-sep" />
              <DropdownMenu.Item className="adm-menu-item adm-menu-danger" onSelect={later(actions.onDelete)}><Trash2 />{t("delete")}</DropdownMenu.Item>
            </>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
