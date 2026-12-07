"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useTranslations, useLocale } from "next-intl";
import { Eye, EyeOff, Trash2 } from "lucide-react";
import { formatNumber } from "@/lib/utils";

/** Floating translucent action bar, present only while rows are selected. */
export function BulkBar({ count, canStatus, onShow, onDraft, onDelete }: { count: number; canStatus: boolean; onShow: () => void; onDraft: () => void; onDelete: () => void }) {
  const t = useTranslations("admin.list");
  const locale = useLocale();
  const reduce = useReducedMotion();
  return (
    <div className="adm-savebar">
      <AnimatePresence>
        {count > 0 && (
          <motion.div
            role="region"
            aria-label={t("selected", { count: formatNumber(count, locale) })}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.98 }}
            transition={{ type: "spring", bounce: 0, duration: 0.35 }}
            className="adm adm-material-light adm-bulkbar flex w-full max-w-xl flex-wrap items-center gap-x-1 gap-y-0.5 rounded-2xl !bg-[rgb(255_255_255/0.82)] py-1.5 ps-4 pe-2"
          >
            <p className="min-w-0 basis-full text-sm font-semibold sm:basis-auto sm:flex-1">{t("selected", { count: formatNumber(count, locale) })}</p>
            <div className="flex min-w-0 basis-full items-center justify-end gap-0.5 sm:flex-1 sm:basis-auto sm:flex-none">
              {canStatus && (
                <>
                  <button type="button" className="adm-btn adm-btn-plain adm-bulkbtn max-sm:flex-1" onClick={onShow}><Eye className="size-4" />{t("bulkShow")}</button>
                  <button type="button" className="adm-btn adm-btn-plain adm-bulkbtn max-sm:flex-1" onClick={onDraft}><EyeOff className="size-4" />{t("bulkDraft")}</button>
                </>
              )}
              <button type="button" className="adm-btn adm-btn-danger-plain adm-bulkbtn max-sm:flex-1" onClick={onDelete}><Trash2 className="size-4" />{t("delete")}</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
