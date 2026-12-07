"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { WifiOff } from "lucide-react";
import { toast } from "../toast";

function subscribe(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => { window.removeEventListener("online", cb); window.removeEventListener("offline", cb); };
}

/** Small calm pill at the top while the browser is offline; a short toast when it comes back. */
export function ConnectionBanner() {
  const t = useTranslations("admin.system");
  const online = React.useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  const was = React.useRef(true);
  React.useEffect(() => {
    if (online && !was.current) toast.info(t("online"));
    was.current = online;
  }, [online, t]);
  if (online) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-16 z-[100] flex justify-center px-4 lg:top-4">
      <p role="status" className="adm-banner adm-material-light flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium text-[var(--adm-label)]"><WifiOff className="size-4 shrink-0 text-[var(--adm-amber)]" />{t("offline")}</p>
    </div>
  );
}
