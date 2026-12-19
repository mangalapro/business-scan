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
