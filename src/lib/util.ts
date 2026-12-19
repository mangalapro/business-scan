import type { Hours } from "./types";

export const TZ = "America/Los_Angeles";
const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
export const DAY_LABEL: Record<string, string> = { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" };

export function slugify(t: string) {
  return t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
}

function nowParts() {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const p = Object.fromEntries(f.formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { day: (p.weekday as string).toLowerCase().slice(0, 3), mins: Number(p.hour) * 60 + Number(p.minute) };
}
const toMin = (s: string) => { const [h, m] = s.split(":").map(Number); return h * 60 + (m || 0); };
export function fmtTime(s: string) {
  const [h, m] = s.split(":").map(Number); const ap = h >= 12 ? "PM" : "AM"; const hh = h % 12 || 12;
  return m ? `${hh}:${String(m).padStart(2, "0")} ${ap}` : `${hh} ${ap}`;
}

export function openNow(hours: Hours): { open: boolean; today: string } {
  const { day, mins } = nowParts();
  const h = hours?.[day as keyof Hours];
  if (!h) return { open: false, today: "Closed today" };
  const o = toMin(h.open), c = toMin(h.close);
  const open = c > o ? mins >= o && mins < c : mins >= o || mins < c;
  return { open, today: `${fmtTime(h.open)}–${fmtTime(h.close)}` };
}

export function hoursTable(hours: Hours) {
  return (["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const).map((d) => ({
    day: DAY_LABEL[d], time: hours?.[d] ? `${fmtTime(hours[d]!.open)}–${fmtTime(hours[d]!.close)}` : "Closed",
  }));
}

export const priceSigns = (n: number | null) => (n ? "$".repeat(n) : "—");
export const stars = (n: number) => "★".repeat(Math.round(n)) + "☆".repeat(5 - Math.round(n));
export const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;
export const siteUrl = () => process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
export function daysLeft(date: string) {
  const end = new Date(date + "T23:59:59-08:00").getTime();
  return Math.max(0, Math.ceil((end - Date.now()) / 86400000));
}
export { DAYS };

export function milesBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.sqrt(h));
}

export const fmtMiles = (m: number) => (m < 0.1 ? "< 0.1 mi" : `${m < 10 ? m.toFixed(1) : Math.round(m)} mi`);
