/** City guide pages: /[category]/[state]/[city], e.g. /insurance-finance/california/long-beach. */

/** Pages with fewer listings than this are shown to visitors but kept out of Google (noindex) and the sitemap. */
export const MIN_INDEXED_LISTINGS = 3;

/** Short, familiar addresses that forward to the real category address. */
export const CATEGORY_ALIASES: Record<string, string> = {
  insurance: "insurance-finance", "auto-insurance": "insurance-finance", "tax-preparers": "insurance-finance",
  restaurants: "restaurants-food", food: "restaurants-food",
  "auto-repair": "auto", mechanics: "auto",
  doctors: "health-medical", dentists: "health-medical",
  attorneys: "legal", lawyers: "legal",
  contractors: "construction-trades", plumbers: "home-services", electricians: "home-services",
  salons: "beauty-spa", barbers: "beauty-spa", gyms: "fitness", realtors: "real-estate",
};
