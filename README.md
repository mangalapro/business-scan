# Business Scan

Local business network: profiles, feed, deals, side-by-side compare, location search with a map, AI search, quote requests (leads) with consent records, city guide pages for SEO, Google Maps ranking scans, reviews, recommendations, bookings, messages and paid plans.

Built with Next.js 14 (App Router), Supabase (logins, database, file storage) and Stripe (payments).

## Pages

| Page | Address | What it does |
|---|---|---|
| Explore | `/` | Best businesses by type, city or ZIP and distance (1–50 mi), "Use my location", open now, 4★ & up, nearest, interactive map |
| Ask AI | `/ask` | Describe a need in plain English; matches listings on type, place, services, rating, price and language; request quotes from up to 3 |
| City guides | `/[type]/[state]/[city]` | e.g. `/insurance-finance/california/long-beach`; facts from listings, top-rated list, reviews, quotes, nearby links. Short forms like `/insurance/california/long-beach` forward here |
| My requests | `/requests` | A customer's quote requests, their status and the consent wording they agreed to |
| Feed | `/feed` | Share box on top; Browse + Top sponsors (left), posts (middle), Recommended for you (right) |
| Deals | `/deals` | Deals, promotions and coupons; Get code; businesses post deals |
| Compare | `/compare` | Up to 3 businesses side by side, leader in each row marked |
| Ranking | `/ranking` | 49-point Google Maps scan, "how to rank higher" checklist, leaderboard |
| Pricing | `/pricing` | Free, Starter $29/mo, Pro $79/mo, Premium $199/mo |
| Business profile | `/biz/[slug]` | Photos, logo, license, hours, prices, booking, reviews, posts, SEO markup |
| Dashboard | `/dashboard` | Owner: quote requests (status + private notes), profile, hours, socials, logo, photos, license, prices, review replies, bookings, billing |
| Admin | `/admin` | Admins only: listings (edit, hide, plan, sponsor, owner, delete), license checks, reviews, posts, people, site settings, history of every change |
| Messages | `/messages` | Customer ↔ business chat |
| Sign in / up | `/login`, `/signup` | Email and password |

Rules built in:
- Sponsorship never changes ratings, reviews or the Business Scan score. Sponsored items are always labeled.
- Nothing posts to social media automatically. Share only opens each network's own share page.
- AI search and city guides rank only by listing facts and the score. Sponsorship never affects them.
- A quote request reaches only the businesses the customer picked, and the exact consent wording is saved with each request (`consent_records`). Businesses can change only the status and their private note.
- City guide pages with fewer than 3 listings are shown but kept out of Google and the sitemap, so there are no thin pages.
- Owners can't review or recommend their own business. Only the owner can reply to reviews.
- Plans change only through the Stripe webhook, or by an admin for a business with no live subscription. Sponsor labels show only for sponsorships an admin adds.
- Pause switches and hidden listings are enforced in the database, so they can't be skipped by calling the API directly.

## Set up (about 1 hour)

### 1. Supabase (database and logins)
1. In your Supabase project, open **SQL Editor** and run `supabase/migrations/0001_init.sql`, then the other files in `supabase/migrations` in number order (0002 to 0006), each once. Skip any that already ran.
2. **Authentication > URL Configuration**: set Site URL to your domain (for example `https://businessscan.com`) and add `https://YOUR-DOMAIN/auth/callback` to Redirect URLs.
3. **Project Settings > API**: copy the Project URL, the `anon` key and the `service_role` key for step 3.
4. To open the admin area for yourself: sign up on the site, then in Table Editor > `profiles`, set `is_admin` to true on your row. After that you can add other admins at `/admin/users`.

### 2. Stripe (payments)
1. **Products**: create three products, each with one **monthly recurring** price, and copy each price ID (`price_...`):
   - Starter: $29/month → `STRIPE_PRICE_STARTER_MONTHLY`
   - Pro: $79/month → `STRIPE_PRICE_PRO_MONTHLY`
   - Premium: $199/month → `STRIPE_PRICE_PREMIUM_MONTHLY`
   In the customer portal settings, add these products so businesses can switch plans themselves.
2. **Developers > Webhooks**: add endpoint `https://YOUR-DOMAIN/api/stripe/webhook` with events `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`. Copy the signing secret.
3. **Settings > Billing > Customer portal**: turn it on so businesses can change or cancel plans.
4. Test everything in Stripe **test mode** first, then switch to live keys.

### 3. Vercel (hosting)
1. Import this GitHub repository in Vercel (Framework: Next.js).
2. **Settings > Environment Variables**: add every name from `.env.example` with your real values. Don't commit real keys to GitHub.
3. **Settings > Domains**: add your domain and follow Vercel's DNS steps at your domain registrar.
4. Deploy.

### 4. AI search and location (optional, works without)
- **AI search** (`/ask`): add `OPENAI_API_KEY` (and optionally `OPENAI_MODEL`, default `gpt-4o-mini`; check it is still offered). Without a key, a simpler word-matching search runs. The AI only turns the request into filters; it never writes facts about businesses. Each different request is one small API call, cached for a day.
- **Geocoding**: add `GOOGLE_MAPS_API_KEY` (Geocoding API enabled) to find any address or city and to place businesses exactly. Without it, 5-digit ZIP codes still work (free Zippopotam.us service), cities are found from existing listings, and businesses are placed at their ZIP code centre when they save their profile.
- **Map**: uses OpenStreetMap tiles. That is fine while traffic is light; before heavy traffic set `NEXT_PUBLIC_MAP_TILE_URL` to a Mapbox (or similar) tile URL.

### 5. Ranking scans (optional, when ready)
Scans use DataForSEO's Google Maps API (`src/lib/scan.ts`). Each scan is 49 lookups per phrase, paid per lookup. Sign up at dataforseo.com, check the current price per lookup against your plan prices, and add `DATAFORSEO_LOGIN` and `DATAFORSEO_PASSWORD` in Vercel. Until then, the Ranking page shows the checklist and leaderboard, and the scan button explains that scans are not switched on.

Allowance: Free 1 scan ever; Starter 1, Pro 4, Premium 8 per 30 days.

## Before launch
- Replace `[YOUR TERMS OF SERVICE]` and `[YOUR PRIVACY POLICY]` (`src/app/terms`, `src/app/privacy`) with text from a lawyer.
- Set `SUPPORT_EMAIL` and Business Scan's own social links in `src/lib/site.ts`.
- License checks are manual: open `/admin/licenses` and verify each one after confirming it with the issuing board.
- Add your first real businesses (yours first). There is no fake sample data in the real site.
- Have a lawyer review the quote-request consent wording in `src/lib/consent.ts` (calls and texts to customers fall under the TCPA). Change `CONSENT_VERSION` whenever the wording changes.
- New quote requests show in the dashboard only; there are no email or text alerts to businesses yet.
- Plan features on the Pricing page are not locked in code yet, except ranking scan limits.

## Run on your computer
```bash
cp .env.example .env.local   # then fill in values
npm install
npm run dev                  # http://localhost:3000
```

## Code map
- `supabase/migrations/0001_init.sql`: tables, score view, security rules, storage buckets
- `src/app/actions.ts`: everything users do (post, review, deal, booking, message, scan)
- `src/app/api/stripe/*`: checkout, billing portal, webhook
- `src/lib/advice.ts`: "how to rank higher" recommendations
- `src/lib/data.ts`: queries, "Recommended for you"
- `src/lib/scan.ts`: Google Maps grid scan
- `src/lib/plans.ts`: plans and prices
- `src/lib/geo.ts`: geocoding (city, ZIP, address), states
- `src/lib/ai.ts`: AI search (understand the request, match listings)
- `src/lib/consent.ts`: quote-request consent wording
- `src/lib/seo.ts`: city guide settings and short category addresses
- `src/app/[category]/[state]/[city]`: city guide pages
