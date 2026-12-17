import type { BizWithStats } from "./types";

export type Advice = { key: string; title: string; why: string; impact: "High" | "Medium" | "Low"; pts: number; href?: string; action?: string };

/** Recommendations to rank higher, built from the business's own data. Points are estimates of the score formula. */
export function rankingAdvice(b: BizWithStats, extra: { hasDeal: boolean; postsLast14: number; unansweredReviews: number; callForPrice: boolean; stateLicense: string | null }): Advice[] {
  const s = b.stats;
  const out: Advice[] = [];
  if (!s.verified) out.push({ key: "lic", impact: "High", pts: 8, title: "Verify your business license", why: `Unverified listings show "Not yet verified" and lose trust. Upload your city business license${extra.stateLicense ? ` and your ${extra.stateLicense} license` : ""}.`, href: "/dashboard#license", action: "Upload license" });
  if (s.review_count < 10) out.push({ key: "rev", impact: "High", pts: Math.min(36, (10 - s.review_count) * 4), title: `Get ${10 - s.review_count} more reviews (aim for 10+)`, why: `You have ${s.review_count} review${s.review_count === 1 ? "" : "s"}. Reviews are the biggest part of your score. Ask every happy customer the same day.`, href: `/biz/${b.slug}#reviews`, action: "Get review link" });
  if (extra.unansweredReviews > 0) out.push({ key: "reply", impact: "High", pts: 3, title: `Reply to ${extra.unansweredReviews} review${extra.unansweredReviews === 1 ? "" : "s"}`, why: "Thank good reviews and answer bad ones calmly with a fix. Customers read replies before they call.", href: "/dashboard#reviews", action: "Reply" });
  if (extra.postsLast14 < 4) out.push({ key: "post", impact: "High", pts: 4, title: "Post an update twice a week", why: `You posted ${extra.postsLast14} time${extra.postsLast14 === 1 ? "" : "s"} in the last 2 weeks. Active profiles get more likes and recommendations.`, href: "/feed#share", action: "Post now" });
  out.push({ key: "nap", impact: "High", pts: 3, title: "Match your name, address and phone everywhere", why: "Use the exact same details on Business Scan, Google, Yelp, Facebook and your website. Mismatches confuse search engines." });
  if (s.rec_count < 30) out.push({ key: "recs", impact: "Medium", pts: Math.round((30 - s.rec_count) * 0.6), title: "Ask regulars to tap Recommend", why: `You have ${s.rec_count} neighbor recommendations. Reaching 30 adds about ${Math.round((30 - s.rec_count) * 0.6)} points.`, href: `/biz/${b.slug}`, action: "Open profile" });
  if (b.photo_urls.length < 10) out.push({ key: "photos", impact: "Medium", pts: 3, title: `Add ${10 - b.photo_urls.length} more real photos`, why: "Show your storefront, team, work and products. Real photos get more calls.", href: "/dashboard#photos", action: "Add photos" });
  if (!extra.hasDeal) out.push({ key: "deal", impact: "Medium", pts: 2, title: "Keep one deal running", why: "Deals bring new customers to your profile and show up on the Deals page.", href: "/deals#post", action: "Post a deal" });
  if (b.description.length < 150) out.push({ key: "kw", impact: "Medium", pts: 2, title: "Write a fuller description with the words customers search", why: `Mention what you do, "${b.categoryName.toLowerCase()}" and "${b.city}" in 2 to 3 sentences.`, href: "/dashboard#profile", action: "Edit" });
  if (extra.callForPrice) out.push({ key: "prices", impact: "Medium", pts: 2, title: 'Show real prices instead of "Call for price"', why: "Listings with prices get more clicks and fewer price-shopping calls.", href: "/dashboard#menu", action: "Edit prices" });
  if (Object.keys(b.socials || {}).length < 3) out.push({ key: "social", impact: "Low", pts: 1, title: "Link your social accounts", why: "Add Facebook, Instagram, TikTok or Google Business so customers can follow you.", href: "/dashboard#profile", action: "Add links" });
  out.push({ key: "hours", impact: "Low", pts: 1, title: "Keep holiday hours up to date", why: "Wrong hours lead to bad reviews. Update them before every holiday.", href: "/dashboard#profile", action: "Edit hours" });
  const order = { High: 0, Medium: 1, Low: 2 };
  return out.sort((a, b) => order[a.impact] - order[b.impact] || b.pts - a.pts);
}
