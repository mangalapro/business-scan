export type Hours = Partial<Record<"mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun", { open: string; close: string } | null>>;

export type Business = {
  id: string; owner_id: string; slug: string; name: string; category_slug: string; description: string;
  phone: string | null; website: string | null; email: string | null; street: string | null; city: string; state: string;
  zip: string | null; neighborhood: string | null; lat: number | null; lng: number | null; price_level: number | null;
  languages: string[]; services: string[]; socials: Record<string, string>; hours: Hours; logo_url: string | null;
  photo_urls: string[]; google_place_id: string | null; plan: "free" | "starter" | "pro" | "premium"; published: boolean;
};

export type Stats = {
  business_id: string; review_count: number; avg_stars: number; rec_count: number; like_count: number;
  score: number; sponsor_tier: "boost" | "featured" | "top" | null; verified: boolean;
  /** Paid plan, or the $1/mo add-on: may this business show its logo / its license? */
  logo_ok?: boolean; license_ok?: boolean;
};

export type BizWithStats = Business & { stats: Stats; categoryName: string; miles?: number };
