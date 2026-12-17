import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { siteUrl } from "@/lib/util";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const pages = ["", "/feed", "/deals", "/compare", "/ranking", "/pricing"].map((p) => ({ url: `${base}${p}`, changeFrequency: "daily" as const }));
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return pages;
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  const [{ data: biz }, { data: cats }] = await Promise.all([
    sb.from("businesses").select("slug,updated_at").eq("published", true).limit(50000),
    sb.from("categories").select("slug"),
  ]);
  return [
    ...pages,
    ...(cats || []).map((c) => ({ url: `${base}/?cat=${c.slug}`, changeFrequency: "daily" as const })),
    ...(biz || []).map((b) => ({ url: `${base}/biz/${b.slug}`, lastModified: b.updated_at, changeFrequency: "weekly" as const })),
  ];
}
