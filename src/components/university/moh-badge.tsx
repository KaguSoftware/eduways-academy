"use client";

import { useTranslations } from "next-intl";
import { ShieldCheck } from "lucide-react";
import { Tooltip } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

/** "Iran MoH approved" pill with an explanatory tooltip. Focusable so keyboard users get the tooltip too. */
export function MohBadge({ className, compact = false }: { className?: string; compact?: boolean }) {
  const t = useTranslations("moh");
  return (
    <Tooltip content={t("tooltip")}>
      <span
        tabIndex={0}
        className={cn(
          "inline-flex cursor-help items-center gap-1 rounded-full bg-success/12 font-semibold leading-none text-success focus-ring",
          compact ? "px-2 py-1 text-[11px]" : "px-2.5 py-1 text-xs",
          className,
        )}
      >
        <ShieldCheck className={compact ? "size-3" : "size-3.5"} aria-hidden />
        {t("badge")}
      </span>
    </Tooltip>
  );
}
