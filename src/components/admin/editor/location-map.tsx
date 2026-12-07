"use client";

import * as React from "react";
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const ISTANBUL: [number, number] = [41.0082, 28.9784];

const pin = L.divIcon({
  className: "",
  html: `<div style="width:34px;height:34px;transform:translate(-50%,-100%)"><svg viewBox="0 0 24 24" width="34" height="34" style="filter:drop-shadow(0 4px 6px rgb(14 42 92 / .35))"><path d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7z" fill="#1c5fd6"/><circle cx="12" cy="9" r="2.6" fill="white"/></svg></div>`,
  iconSize: [34, 34],
  iconAnchor: [0, 0],
});

function Clicks({ onPick, disabled }: { onPick: (lat: number, lng: number) => void; disabled?: boolean }) {
  useMapEvents({ click: (e) => { if (!disabled) onPick(e.latlng.lat, e.latlng.lng); } });
  return null;
}
function Recenter({ at }: { at: [number, number] | null }) {
  const map = useMap();
  const first = React.useRef(true);
  React.useEffect(() => { if (at && first.current) { map.setView(at, 14); } first.current = false; }, [at, map]);
  return null;
}

export default function LocationMap({ lat, lng, onChange, disabled }: { lat: number | null; lng: number | null; onChange: (lat: number, lng: number) => void; disabled?: boolean }) {
  const at: [number, number] | null = lat !== null && lng !== null ? [lat, lng] : null;
  const round = (n: number) => Math.round(n * 1e6) / 1e6;
  return (
    <MapContainer center={at ?? ISTANBUL} zoom={at ? 14 : 10} scrollWheelZoom={false} className="h-64 w-full">
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19} />
      <Clicks disabled={disabled} onPick={(a, b) => onChange(round(a), round(b))} />
      <Recenter at={at} />
      {at && (
        <Marker
          position={at}
          icon={pin}
          draggable={!disabled}
          eventHandlers={{ dragend: (e) => { const p = (e.target as L.Marker).getLatLng(); onChange(round(p.lat), round(p.lng)); } }}
        />
      )}
    </MapContainer>
  );
}
