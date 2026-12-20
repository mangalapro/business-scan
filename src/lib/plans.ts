export type PlanKey = "free" | "starter" | "pro" | "premium";
export type PaidPlan = Exclude<PlanKey, "free">;

export const PLANS: Record<PlanKey, { name: string; monthly: number }> = {
  free: { name: "Free", monthly: 0 },
  starter: { name: "Starter", monthly: 29 },
  pro: { name: "Pro", monthly: 79 },
  premium: { name: "Premium", monthly: 199 },
};

export const PAID_PLANS: PaidPlan[] = ["starter", "pro", "premium"];

/** Stripe price IDs (monthly, recurring) come from these environment variables. */
export const PRICE_ENV: Record<PaidPlan, string> = {
  starter: "STRIPE_PRICE_STARTER_MONTHLY",
  pro: "STRIPE_PRICE_PRO_MONTHLY",
  premium: "STRIPE_PRICE_PREMIUM_MONTHLY",
};

export const isPaidPlan = (v: unknown): v is PaidPlan => typeof v === "string" && (PAID_PLANS as string[]).includes(v);

/** Ranking scans included. Free: 1 ever. Paid plans: per 30 days. */
export const SCAN_ALLOWANCE: Record<PlanKey, { scans: number; phrases: number; lifetime?: boolean }> = {
  free: { scans: 1, phrases: 1, lifetime: true },
  starter: { scans: 1, phrases: 3 },
  pro: { scans: 4, phrases: 10 },
  premium: { scans: 8, phrases: 25 },
};

/** $1/month add-ons for Free accounts. Paid plans include both. Each starts with a free trial. */
export type AddonKey = "logo" | "license";
export const ADDONS: Record<AddonKey, { name: string; monthly: number; env: string; blurb: string }> = {
  logo: { name: "Logo display", monthly: 1, env: "STRIPE_PRICE_LOGO_MONTHLY", blurb: "Show your official logo on your profile, in search and on the map." },
  license: { name: "License display", monthly: 1, env: "STRIPE_PRICE_LICENSE_MONTHLY", blurb: "Show your business license and earn the ✓ Licensed badge once it's verified." },
};
export const ADDON_TRIAL_DAYS = 30;
export const isAddon = (v: unknown): v is AddonKey => v === "logo" || v === "license";
