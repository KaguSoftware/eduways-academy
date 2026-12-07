"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/primitives";
import type { MapPin } from "./leaflet-map";

const Leaflet = dynamic(() => import("./leaflet-map"), { ssr: false, loading: () => <Skeleton className="h-full w-full rounded-none" /> });

/**
 * Leaflet (+ its CSS and tile requests) is only fetched once the map slot is about to scroll into view,
 * so pages with a map further down (university "location" tab, districts, contact) don't pay for it up front.
 */
export function Map(props: { pins: MapPin[]; className?: string; zoom?: number; center?: [number, number] }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [near, setNear] = React.useState(false);

  React.useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    if (typeof IntersectionObserver === "undefined") return setNear(true);
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && (setNear(true), io.disconnect()), { rootMargin: "400px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);

  return (
    <div ref={ref} className={`${props.className ?? "h-[420px] w-full"} overflow-hidden rounded-3xl border border-border shadow-sm [&_.leaflet-container]:z-0`}>
      {near ? <Leaflet {...props} className="h-full w-full" /> : <Skeleton className="h-full w-full rounded-none" />}
    </div>
  );
}
export type { MapPin };
