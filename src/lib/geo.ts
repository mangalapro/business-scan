import { supabaseServer } from "./supabase/server";

export const STATES: Record<string, string> = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware",
  DC: "District of Columbia", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa",
  KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota",
  MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey",
  NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon",
  PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah",
  VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
};

export const stateSlug = (code: string) => (STATES[code] || code).toLowerCase().replace(/[^a-z0-9]+/g, "-");
export const stateFromSlug = (slug: string) => Object.keys(STATES).find((k) => stateSlug(k) === slug) || null;
export const citySlug = (city: string) => city.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export type Place = { lat: number; lng: number; label: string };
export const RADII = [1, 5, 10, 25, 50] as const;

const DAY = { next: { revalidate: 86400 } } as const;

async function googleGeocode(address: string): Promise<Place | null> {
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key) return null;
  try {
    const r = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&components=country:US&key=${key}`, DAY);
    const j = await r.json();
    const g = j?.results?.[0];
    if (!g) return null;
    return { lat: g.geometry.location.lat, lng: g.geometry.location.lng, label: g.formatted_address.replace(/, USA$/, "") };
  } catch { return null; }
}

/** ZIP code centre from the free Zippopotam.us service (no key needed). */
async function zipGeocode(zip: string): Promise<Place | null> {
  try {
    const r = await fetch(`https://api.zippopotam.us/us/${zip}`, DAY);
    if (!r.ok) return null;
    const j = await r.json();
    const p = j?.places?.[0];
    if (!p) return null;
    return { lat: Number(p.latitude), lng: Number(p.longitude), label: `${p["place name"]}, ${p["state abbreviation"]} ${zip}` };
  } catch { return null; }
}

/** Without a Google key, a city is placed at the middle of the businesses listed in it. */
async function cityFromListings(text: string): Promise<Place | null> {
  const m = text.trim().match(/^(.+?)(?:,\s*([A-Za-z]{2}))?$/);
  if (!m) return null;
  let q = supabaseServer().from("businesses").select("lat,lng,city,state").ilike("city", m[1].trim().replace(/[%_\\]/g, "")).not("lat", "is", null).limit(200);
  if (m[2]) q = q.eq("state", m[2].toUpperCase());
  const { data } = await q;
  if (!data?.length) return null;
  const lat = data.reduce((a, b) => a + (b.lat as number), 0) / data.length;
  const lng = data.reduce((a, b) => a + (b.lng as number), 0) / data.length;
  return { lat, lng, label: `${data[0].city}, ${data[0].state}` };
}

/** Turns "90813", "Long Beach", "Long Beach, CA" or a street address into a point. */
export async function geocode(text: string): Promise<Place | null> {
  const t = text.trim().slice(0, 120);
  if (!t) return null;
  const zip = t.match(/^\d{5}$/);
  if (zip) return (await googleGeocode(t)) || zipGeocode(t);
  return (await googleGeocode(t)) || cityFromListings(t);
}

/** Map point for a business address. Uses Google if a key is set, otherwise the ZIP code centre. */
export async function geocodeAddress(a: { street?: string | null; city: string; state: string; zip?: string | null }): Promise<Place | null> {
  const full = [a.street, a.city, `${a.state} ${a.zip || ""}`.trim()].filter(Boolean).join(", ");
  return (await googleGeocode(full)) || (a.zip && /^\d{5}$/.test(a.zip) ? zipGeocode(a.zip) : null);
}

