"use client";
import { useState } from "react";

/** Fills the hidden lat/lng fields of its form with the browser's location and submits it. */
export function LocateMe() {
  const [msg, setMsg] = useState("");
  return (
    <>
      <button type="button" className="rounded-full border border-[#D6D3C8] bg-white px-4 py-2 text-sm font-semibold" onClick={(e) => {
        const form = (e.currentTarget as HTMLButtonElement).form;
        if (!form || !navigator.geolocation) return setMsg("Location isn't available in this browser.");
        setMsg("Finding you…");
        navigator.geolocation.getCurrentPosition((pos) => {
          (form.elements.namedItem("lat") as HTMLInputElement).value = pos.coords.latitude.toFixed(5);
          (form.elements.namedItem("lng") as HTMLInputElement).value = pos.coords.longitude.toFixed(5);
          (form.elements.namedItem("near") as HTMLInputElement).value = "";
          form.requestSubmit();
        }, () => setMsg("Location was blocked. Type a city or ZIP instead."), { timeout: 10000 });
      }}>Use my location</button>
      {msg && <span role="status" className="text-sm text-muted">{msg}</span>}
    </>
  );
}
