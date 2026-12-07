"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/primitives";

export function ConfirmDialog({ open, onOpenChange, title, body, note, confirmLabel, cancelLabel, danger, busy, error, onConfirm }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; body?: string; note?: string; confirmLabel: string; cancelLabel: string; danger?: boolean; busy?: boolean; error?: string | null; onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!busy) onOpenChange(o); }}>
      <DialogContent heading={title} description={body} className="adm-pop max-w-md">
        {note && <p className="mb-4 rounded-xl bg-[var(--adm-red-soft)] px-3.5 py-2.5 text-sm text-[var(--adm-red)]">{note}</p>}
        {error && <p role="alert" className="mb-3 text-sm font-medium text-[var(--adm-red)]">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="adm-btn adm-btn-gray" disabled={busy} onClick={() => onOpenChange(false)}>{cancelLabel}</button>
          <button type="button" className={danger ? "adm-btn adm-btn-danger" : "adm-btn adm-btn-primary"} disabled={busy} onClick={onConfirm}>
            {busy && <Loader2 className="size-4 animate-spin" />}{confirmLabel}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * While `dirty`: warn on tab close / reload (beforeunload) and intercept in-app link clicks
 * (sidebar, back link…) so a branded dialog can ask first. `allow()` lets the next navigation through.
 */
export function useLeaveGuard(dirty: boolean) {
  const router = useRouter();
  const t = useTranslations("admin.editor");
  const [pending, setPending] = React.useState<string | null>(null);
  const allowed = React.useRef(false);

  React.useEffect(() => {
    if (!dirty) return;
    const before = (e: BeforeUnloadEvent) => { if (!allowed.current) { e.preventDefault(); e.returnValue = ""; } };
    const click = (e: MouseEvent) => {
      if (allowed.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const u = new URL(a.href, window.location.href);
      if (u.origin !== window.location.origin || (u.pathname === window.location.pathname && u.search === window.location.search)) return;
      e.preventDefault();
      e.stopPropagation();
      setPending(u.pathname + u.search + u.hash);
    };
    window.addEventListener("beforeunload", before);
    document.addEventListener("click", click, true);
    return () => { window.removeEventListener("beforeunload", before); document.removeEventListener("click", click, true); };
  }, [dirty]);

  const dialog = (
    <ConfirmDialog
      open={pending !== null}
      onOpenChange={(o) => { if (!o) setPending(null); }}
      title={t("leaveTitle")}
      body={t("leaveBody")}
      confirmLabel={t("leave")}
      cancelLabel={t("stay")}
      danger
      onConfirm={() => { allowed.current = true; const to = pending; setPending(null); if (to) router.push(to); }}
    />
  );
  return { dialog, allow: () => { allowed.current = true; } };
}
