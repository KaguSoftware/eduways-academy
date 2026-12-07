"use client";

import * as React from "react";
import Image from "next/image";
import { HoverCard } from "radix-ui";
import { useTranslations } from "next-intl";
import { ExternalLink, Pencil } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { ListItem } from "./types";

/**
 * Desktop-only peek at a row. Radix ignores touch pointers, so phones never see it — they get the
 * same facts inline on the row's second line instead.
 */
export function RowPreview({ item, editHref, children }: { item: ListItem; editHref: string; children: React.ReactNode }) {
  const t = useTranslations("admin.list");
  const [broken, setBroken] = React.useState(false);
  const showImg = item.image && !broken;
  const hasBody = Boolean(item.desc) || item.stats.length > 0 || showImg;
  if (!hasBody) return <>{children}</>;
  return (
    <HoverCard.Root openDelay={500} closeDelay={80}>
      <HoverCard.Trigger asChild>{children}</HoverCard.Trigger>
      <HoverCard.Portal>
        <HoverCard.Content side="bottom" align="start" sideOffset={4} collisionPadding={16} className="adm-pop adm-hover">
          {showImg && !item.logo && (
            <Image src={item.image!} alt="" width={320} height={120} unoptimized onError={() => setBroken(true)} className="h-[110px] w-full object-cover" />
          )}
          <div className="space-y-3 p-4">
            <div className="flex items-start gap-3">
              {showImg && item.logo && (
                <Image src={item.image!} alt="" width={44} height={44} unoptimized onError={() => setBroken(true)} className="adm-thumb adm-thumb-logo !size-11" />
              )}
              <div className="min-w-0 flex-1">
                <p className="adm-headline">{item.title}</p>
                {item.desc && <p className="adm-footnote mt-0.5 line-clamp-4" dir="auto">{item.desc}</p>}
              </div>
            </div>
            {item.stats.length > 0 && (
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
                {item.stats.map((s) => (
                  <div key={s.label} className="min-w-0">
                    <dt className="adm-caption truncate">{s.label}</dt>
                    <dd className="truncate text-[0.8125rem] font-semibold">{s.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            <div className="flex items-center gap-2 border-t border-[var(--adm-sep)] pt-3">
              <Link href={editHref as never} className="adm-btn adm-btn-gray !min-h-8 flex-1"><Pencil className="size-3.5" />{t("edit")}</Link>
              {item.siteHref && (
                <Link href={item.siteHref as never} target="_blank" className="adm-btn adm-btn-plain !min-h-8 flex-1"><ExternalLink className="size-3.5" />{t("viewOnSite")}</Link>
              )}
            </div>
          </div>
        </HoverCard.Content>
      </HoverCard.Portal>
    </HoverCard.Root>
  );
}
