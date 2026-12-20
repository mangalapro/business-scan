/**
 * Ranking scan: checks where a business shows in Google Maps results for a phrase
 * from a 7 x 7 grid of points around it (49 lookups per phrase).
 *
 * Provider: DataForSEO Google Maps "live advanced" endpoint. You pay DataForSEO per lookup,
 * so check their current price and that it fits your plan prices before launch.
 * Docs: https://docs.dataforseo.com/v3/serp/google/maps/live/advanced/
 */
export type GridCell = { row: number; col: number; lat: number; lng: number; rank: number | null };
export type ScanResult = { grid: GridCell[]; top3Pct: number; avgRank: number; rivals: { name: string; times: number }[] };

const GRID = 7;
const STEP_MILES = 0.5; // distance between points

export function gridPoints(lat: number, lng: number) {
  const dLat = STEP_MILES / 69;
  const dLng = STEP_MILES / (69 * Math.cos((lat * Math.PI) / 180));
  const pts: { row: number; col: number; lat: number; lng: number }[] = [];
  for (let r = 0; r < GRID; r++) for (let c = 0; c < GRID; c++)
    pts.push({ row: r, col: c, lat: lat + (3 - r) * dLat, lng: lng + (c - 3) * dLng });
  return pts;
}

export function scanConfigured() {
  return !!(process.env.DATAFORSEO_LOGIN && process.env.DATAFORSEO_PASSWORD);
}

type Item = { title?: string; place_id?: string; cid?: string; rank_group?: number };

async function lookup(keyword: string, lat: number, lng: number): Promise<Item[]> {
  const auth = Buffer.from(`${process.env.DATAFORSEO_LOGIN}:${process.env.DATAFORSEO_PASSWORD}`).toString("base64");
  const res = await fetch("https://api.dataforseo.com/v3/serp/google/maps/live/advanced", {
    method: "POST",
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
    body: JSON.stringify([{ keyword, location_coordinate: `${lat.toFixed(6)},${lng.toFixed(6)},15z`, language_code: "en", depth: 20 }]),
    cache: "no-store",
  });
  if (res.status === 401) throw new Error("Ranking scans can't log in to DataForSEO. Check DATAFORSEO_LOGIN (your DataForSEO email) and DATAFORSEO_PASSWORD (the API password from DataForSEO > API Access, not your account password).");
  if (res.status === 402) throw new Error("The DataForSEO account is out of credit. Add funds in DataForSEO, then scan again.");
  if (!res.ok) throw new Error(`Scan provider error ${res.status}`);
  const json = await res.json();
  return json?.tasks?.[0]?.result?.[0]?.items || [];
}

export async function runScan(opts: { keyword: string; lat: number; lng: number; name: string; placeId?: string | null }): Promise<ScanResult> {
  if (!scanConfigured()) throw new Error("Ranking scans are not set up yet. Add DATAFORSEO_LOGIN and DATAFORSEO_PASSWORD.");
  const pts = gridPoints(opts.lat, opts.lng);
  const nameKey = opts.name.toLowerCase().replace(/[^a-z0-9]/g, "");
  const rivals = new Map<string, number>();
  const grid: GridCell[] = [];
  // 7 at a time to stay polite to the provider.
  for (let i = 0; i < pts.length; i += 7) {
    const batch = await Promise.all(pts.slice(i, i + 7).map(async (p) => {
      const items = await lookup(opts.keyword, p.lat, p.lng);
      const idx = items.findIndex((it) => (opts.placeId && it.place_id === opts.placeId) || (it.title || "").toLowerCase().replace(/[^a-z0-9]/g, "") === nameKey);
      const rank = idx >= 0 ? (items[idx].rank_group ?? idx + 1) : null;
      items.slice(0, 3).forEach((it) => { if (it.title && (idx < 0 || (rank && (it.rank_group ?? 0) < rank))) rivals.set(it.title, (rivals.get(it.title) || 0) + 1); });
      return { ...p, rank };
    }));
    grid.push(...batch);
  }
  const ranks = grid.map((g) => g.rank ?? 21);
  const top3 = grid.filter((g) => g.rank !== null && g.rank <= 3).length;
  rivals.delete(opts.name);
  return {
    grid,
    top3Pct: Math.round((top3 / grid.length) * 100),
    avgRank: Math.round((ranks.reduce((a, b) => a + b, 0) / ranks.length) * 10) / 10,
    rivals: Array.from(rivals.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, times]) => ({ name, times })),
  };
}
