"use client";

/**
 * Admin toasts — a tiny store + one floating stack. Branded (no browser UI), polite live region.
 *
 *   import { toast } from "@/components/admin/toast";
 *   toast.success(t("saved"));   toast.error(text);   toast.info(text)
 *
 * `<AdminToaster />` is mounted once in the admin layout.
 */
import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

type Kind = "success" | "error" | "info";
interface Item { id: number; kind: Kind; text: string }

let items: Item[] = [];
let seq = 0;
const listeners = new Set<(i: Item[]) => void>();
const emit = () => listeners.forEach((l) => l(items));

function push(kind: Kind, text: string, ms = kind === "error" ? 6000 : 2800) {
  const id = ++seq;
  items = [...items.slice(-2), { id, kind, text }];
  emit();
  window.setTimeout(() => dismiss(id), ms);
  return id;
}
function dismiss(id: number) {
  items = items.filter((i) => i.id !== id);
  emit();
}

export const toast = {
  success: (text: string) => push("success", text),
  error: (text: string) => push("error", text),
  info: (text: string) => push("info", text),
  dismiss,
};

const ICON = { success: CheckCircle2, error: AlertCircle, info: Info } as const;
const TONE = { success: "text-[var(--adm-green)]", error: "text-[var(--adm-red)]", info: "text-[var(--adm-tint)]" } as const;

export function AdminToaster({ closeLabel }: { closeLabel: string }) {
  const [list, setList] = React.useState<Item[]>(items);
  const reduce = useReducedMotion();
  React.useEffect(() => {
    listeners.add(setList);
    return () => { listeners.delete(setList); };
  }, []);

  return (
    <div aria-live="polite" className="adm-toaster pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4 lg:bottom-6">
      <AnimatePresence initial={false}>
        {list.map(({ id, kind, text }) => {
          const Icon = ICON[kind];
          return (
            <motion.div
              key={id}
              layout={!reduce}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.97 }}
              transition={{ type: "spring", bounce: 0, duration: 0.35 }}
              role={kind === "error" ? "alert" : "status"}
              className="adm-material-light pointer-events-auto flex max-w-md items-center gap-2.5 rounded-2xl py-2.5 ps-3.5 pe-2 text-sm font-medium text-[var(--adm-label)]"
            >
              <Icon className={`size-[18px] shrink-0 ${TONE[kind]}`} />
              <span className="min-w-0 flex-1">{text}</span>
              <button type="button" onClick={() => dismiss(id)} aria-label={closeLabel} className="rounded-full p-1 text-[var(--adm-label-3)] transition-colors hover:bg-black/5 hover:text-[var(--adm-label)]">
                <X className="size-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
