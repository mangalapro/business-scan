export const PLANS = {
  free: { name: "Free", monthly: 0, yearly: 0 },
  growth: { name: "Growth", monthly: 12, yearly: 120 },
  pro: { name: "Pro", monthly: 50, yearly: 500 },
} as const;

export const ADDONS = {
  boost: { name: "Boost a post", price: 80, per: "week", days: 7, desc: "One post shown higher in the feed and its category for 7 days." },
  featured: { name: "Featured", price: 120, per: "month", days: 30, desc: "Sponsored badge and a place in Top sponsors." },
  top: { name: "Top sponsor", price: 300, per: "month", days: 30, desc: "First in Top sponsors and the top of your category. One per category." },
  scan: { name: "Extra ranking scan", price: 500, per: "scan", days: 0, desc: "Run a full 49-point map scan any time, for any search phrase." },
} as const;

export type CheckoutItem =
  | "growth_monthly" | "growth_yearly" | "pro_monthly" | "pro_yearly"
  | "boost" | "featured" | "top" | "scan";

export const PRICE_ENV: Record<CheckoutItem, string> = {
  growth_monthly: "STRIPE_PRICE_GROWTH_MONTHLY",
  growth_yearly: "STRIPE_PRICE_GROWTH_YEARLY",
  pro_monthly: "STRIPE_PRICE_PRO_MONTHLY",
  pro_yearly: "STRIPE_PRICE_PRO_YEARLY",
  boost: "STRIPE_PRICE_BOOST_WEEK",
  featured: "STRIPE_PRICE_FEATURED_MONTH",
  top: "STRIPE_PRICE_TOP_SPONSOR_MONTH",
  scan: "STRIPE_PRICE_EXTRA_SCAN",
};

/** Scans included each billing month. */
export const SCAN_ALLOWANCE = { free: { scans: 1, phrases: 1, lifetime: true }, growth: { scans: 1, phrases: 3 }, pro: { scans: 4, phrases: 10 } };
