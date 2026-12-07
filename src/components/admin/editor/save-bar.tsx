"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";

/** Floating translucent bar: only present while there are unsaved changes. */
export function SaveBar({ visible, saving, onSave, onReset, disabled }: { visible: boolean; saving: boolean; onSave: () => void; onReset: () => void; disabled?: boolean }) {
  const t = useTranslations("admin.editor");
  const reduce = useReducedMotion();
  return (
    <div className="adm-savebar">
      <AnimatePresence>
        {visible && (
          <motion.div
            role="region"
            aria-label={t("unsaved")}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.98 }}
            transition={{ type: "spring", bounce: 0, duration: 0.35 }}
            className="adm adm-material-light flex w-full max-w-xl items-center gap-2 rounded-2xl !bg-[rgb(255_255_255/0.82)] py-2 ps-4 pe-2"
          >
            <p className="min-w-0 flex-1 truncate text-sm font-medium">{t("unsaved")}</p>
            <button type="button" className="adm-btn adm-btn-plain" onClick={onReset} disabled={saving}>{t("discard")}</button>
            <button type="button" className="adm-btn adm-btn-primary min-w-20" onClick={onSave} disabled={saving || disabled}>
              {saving ? <Loader2 className="size-4 animate-spin" /> : null}{saving ? t("saving") : t("save")}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
