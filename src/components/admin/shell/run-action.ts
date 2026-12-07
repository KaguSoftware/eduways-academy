"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { toast } from "../toast";

type Result = { ok: true; id?: string } | { ok: false; error: string; detail?: string };

/**
 * Run a server action safely: a thrown error or an offline browser becomes `{ ok:false, error:"network" }`,
 * an `unauthorized` result shows a toast and sends the user to login (coming back to this page afterwards).
 * Failures toast a friendly message unless `silent`. Returns the result so callers can roll back.
 *
 *   const run = useRunAction();
 *   const res = await run(updateLeadStatus(id, status));
 */
export function useRunAction() {
  const t = useTranslations("admin.system");
  const router = useRouter();
  return React.useCallback(async <T extends Result>(action: Promise<T>, opts?: { silent?: boolean }): Promise<T | Extract<Result, { ok: false }>> => {
    let res: T | Extract<Result, { ok: false }>;
    if (typeof navigator !== "undefined" && !navigator.onLine) { void action.catch(() => {}); res = { ok: false, error: "network" }; }
    else {
      try { res = await action; } catch { res = { ok: false, error: "network" }; }
    }
    if (!res.ok) {
      const key = `err.${res.error}`;
      if (res.error === "unauthorized") {
        toast.error(t("sessionExpired"));
        const here = window.location.pathname + window.location.search;
        const bare = here.replace(/^\/en(?=\/|$)/, "");
        router.push(`/admin/login?next=${encodeURIComponent(bare)}&reason=expired`);
      } else if (!opts?.silent) toast.error(t.has(key as never) ? t(key as never) : t("err.db_error"));
    }
    return res;
  }, [t, router]);
}
