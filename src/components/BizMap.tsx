"use client";
import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";

export type Pin = { name: string; slug: string; lat: number; lng: number; note?: string };

/**
 * Interactive map with a pin for each business. Uses OpenStreetMap tiles by default (free, light use only).
 * For heavy traffic, set NEXT_PUBLIC_MAP_TILE_URL to a Mapbox or other paid tile URL.
 */
export function BizMap({ pins, center, label }: { pins: Pin[]; center?: { lat: number; lng: number } | null; label: string }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let map: import("leaflet").Map | undefined;
    let cancelled = false;
    import("leaflet").then((L) => {
      if (cancelled || !el.current) return;
      map = L.map(el.current, { scrollWheelZoom: false });
      L.tileLayer(process.env.NEXT_PUBLIC_MAP_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19, attribution: process.env.NEXT_PUBLIC_MAP_ATTRIBUTION || "&copy; OpenStreetMap contributors",
      }).addTo(map);
      const pts: [number, number][] = [];
      if (center) {
        L.circleMarker([center.lat, center.lng], { radius: 7, color: "#1d4ed8", fillColor: "#3b82f6", fillOpacity: 0.9 }).addTo(map).bindTooltip("Search point");
        pts.push([center.lat, center.lng]);
      }
      for (const p of pins) {
        const m = L.circleMarker([p.lat, p.lng], { radius: 9, color: "#7a2e12", weight: 2, fillColor: "#D2542A", fillOpacity: 0.9 }).addTo(map);
        const box = document.createElement("div");
        const a = document.createElement("a");
        a.href = `/biz/${p.slug}`; a.textContent = p.name; a.style.fontWeight = "700";
        box.appendChild(a);
        if (p.note) { const s = document.createElement("div"); s.textContent = p.note; box.appendChild(s); }
        m.bindPopup(box);
        pts.push([p.lat, p.lng]);
      }
      if (pts.length > 1) map.fitBounds(L.latLngBounds(pts), { padding: [30, 30], maxZoom: 14 });
      else map.setView(pts[0] || [33.7701, -118.1937], 12);
    });
    return () => { cancelled = true; map?.remove(); };
  }, [pins, center]);
  return <div ref={el} role="region" aria-label={label} className="h-[520px] w-full overflow-hidden rounded-2xl border border-line" />;
}
