"use client";

import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/primitives";

const LocationMap = dynamic(() => import("./location-map"), { ssr: false, loading: () => <Skeleton className="h-64 w-full rounded-xl" /> });

/** Click the map or drag the pin; coordinates are shown as a muted caption, never as inputs. */
export function LocationPicker({ lat, lng, onChange, disabled }: { lat: unknown; lng: unknown; onChange: (lat: number, lng: number) => void; disabled?: boolean }) {
  const t = useTranslations("admin.editor");
  const la = typeof lat === "number" ? lat : null;
  const ln = typeof lng === "number" ? lng : null;
  return (
    <div className="space-y-1.5">
      <div className="isolate overflow-hidden rounded-xl shadow-[inset_0_0_0_0.5px_var(--adm-sep)] [&_.leaflet-container]:z-0">
        <LocationMap lat={la} lng={ln} onChange={onChange} disabled={disabled} />
      </div>
      <p className="adm-caption tabular-nums" dir={la !== null ? "ltr" : undefined}>{la !== null && ln !== null ? `${la.toFixed(5)}, ${ln.toFixed(5)}` : t("mapHint")}</p>
    </div>
  );
}
