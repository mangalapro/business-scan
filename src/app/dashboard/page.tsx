import { StarIcons, telHref } from "@/components/ui";
import Link from "next/link";
import { redirect } from "next/navigation";
import { supabaseServer, getUser } from "@/lib/supabase/server";
import { getCategories, getMyBusinesses } from "@/lib/data";
import { ActionForm } from "@/components/ActionForm";
import { PhotoUploader, LicenseFile } from "@/components/Uploader";
import { ConfirmButton } from "@/components/ConfirmButton";
import { ADDONS, ADDON_TRIAL_DAYS, type AddonKey } from "@/lib/plans";
import { saveBusiness, addMenuItem, deleteMenuItem, submitLicense, replyReviewForm, setBookingStatus, updateLeadForm } from "@/app/actions";
import type { BizWithStats } from "@/lib/types";
import { STATES } from "@/lib/geo";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your business dashboard", robots: { index: false } };

const DAYS = [["mon", "Monday"], ["tue", "Tuesday"], ["wed", "Wednesday"], ["thu", "Thursday"], ["fri", "Friday"], ["sat", "Saturday"], ["sun", "Sunday"]] as const;
const SOCIAL = ["facebook", "instagram", "tiktok", "youtube", "x", "linkedin", "google", "yelp", "nextdoor"];

function ProfileForm({ b, cats }: { b: BizWithStats | null; cats: { slug: string; name: string }[] }) {
  return (
    <ActionForm action={saveBusiness} submitLabel={b ? "Save changes" : "Create my free listing"} buttonClass="btn-rust">
      {b && <input type="hidden" name="id" value={b.id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="label" htmlFor="f-name">Business name</label><input id="f-name" name="name" required defaultValue={b?.name} className="input" /></div>
        <div><label className="label" htmlFor="f-cat">Business type</label>
          <select id="f-cat" name="category_slug" defaultValue={b?.category_slug || "professional-services"} className="input">{cats.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select></div>
        <div className="sm:col-span-2"><label className="label" htmlFor="f-desc">Description (what you do, who you serve, your area)</label><textarea id="f-desc" name="description" rows={4} maxLength={1200} defaultValue={b?.description} className="input" /></div>
        <div><label className="label" htmlFor="f-phone">Phone</label><input id="f-phone" name="phone" type="tel" defaultValue={b?.phone || ""} className="input" /></div>
        <div><label className="label" htmlFor="f-web">Website</label><input id="f-web" name="website" type="url" placeholder="https://" defaultValue={b?.website || ""} className="input" /></div>
        <div><label className="label" htmlFor="f-email">Business email</label><input id="f-email" name="email" type="email" defaultValue={b?.email || ""} className="input" /></div>
        <div><label className="label" htmlFor="f-price">Price level</label>
          <select id="f-price" name="price_level" defaultValue={b?.price_level || 2} className="input"><option value="1">$ (budget)</option><option value="2">$$ (moderate)</option><option value="3">$$$ (premium)</option></select></div>
        <div><label className="label" htmlFor="f-street">Street address</label><input id="f-street" name="street" defaultValue={b?.street || ""} className="input" /></div>
        <div className="grid grid-cols-[1fr_90px] gap-3">
          <div><label className="label" htmlFor="f-city">City</label><input id="f-city" name="city" required defaultValue={b?.city || "Long Beach"} className="input" /></div>
          <div><label className="label" htmlFor="f-state">State</label>
            <select id="f-state" name="state" defaultValue={b?.state || "CA"} className="input">{Object.keys(STATES).map((k) => <option key={k}>{k}</option>)}</select></div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label" htmlFor="f-zip">ZIP</label><input id="f-zip" name="zip" defaultValue={b?.zip || ""} className="input" /></div>
          <div><label className="label" htmlFor="f-hood">Neighborhood</label><input id="f-hood" name="neighborhood" placeholder="Downtown" defaultValue={b?.neighborhood || ""} className="input" /></div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:col-span-2">
          <div><label className="label" htmlFor="f-lat">Map latitude (leave empty to place it from your address)</label><input id="f-lat" name="lat" inputMode="decimal" placeholder="33.7701" defaultValue={b?.lat ?? ""} className="input" /></div>
          <div><label className="label" htmlFor="f-lng">Map longitude</label><input id="f-lng" name="lng" inputMode="decimal" placeholder="-118.1937" defaultValue={b?.lng ?? ""} className="input" /></div>
        </div>
        <div className="sm:col-span-2"><label className="label" htmlFor="f-place">Google Place ID (found automatically from your name and address when you save)</label><input id="f-place" name="google_place_id" defaultValue={b?.google_place_id || ""} className="input" /></div>
        <div><label className="label" htmlFor="f-svc">Services (comma separated)</label><input id="f-svc" name="services" defaultValue={b?.services.join(", ")} className="input" /></div>
        <div><label className="label" htmlFor="f-lang">Languages (comma separated)</label><input id="f-lang" name="languages" defaultValue={b?.languages.join(", ") || "English"} className="input" /></div>
      </div>
      <fieldset className="mt-4"><legend className="label">Hours</legend>
        <div className="grid gap-2">{DAYS.map(([k, label]) => {
          const h = b?.hours?.[k];
          return (
            <div key={k} className="flex flex-wrap items-center gap-2 text-sm">
              <span className="w-24 font-semibold">{label}</span>
              <label className="sr-only" htmlFor={`${k}-o`}>{label} opens</label><input id={`${k}-o`} type="time" name={`${k}_open`} defaultValue={h?.open || "09:00"} className="input w-auto py-1.5" />
              <span>to</span>
              <label className="sr-only" htmlFor={`${k}-c`}>{label} closes</label><input id={`${k}-c`} type="time" name={`${k}_close`} defaultValue={h?.close || "18:00"} className="input w-auto py-1.5" />
              <label className="flex items-center gap-1"><input type="checkbox" name={`${k}_closed`} defaultChecked={b ? !h : k === "sun"} /> Closed</label>
            </div>);
        })}</div>
      </fieldset>
      <fieldset className="mt-4"><legend className="label">Social pages (full links starting with https://)</legend>
        <div className="grid gap-2 sm:grid-cols-3">{SOCIAL.map((s) => (
          <div key={s}><label className="sr-only" htmlFor={`s-${s}`}>{s}</label><input id={`s-${s}`} name={`social_${s}`} placeholder={s} defaultValue={b?.socials?.[s] || ""} className="input py-2 text-sm" /></div>))}</div>
      </fieldset>
    </ActionForm>
  );
}

type AddonRow = { addon: AddonKey; status: string; current_period_end: string | null; trial_used: boolean };
const LIVE = ["active", "trialing"];

function AddonLock({ businessId, addon, row }: { businessId: string; addon: AddonKey; row?: AddonRow }) {
  const a = ADDONS[addon];
  const trial = !row?.trial_used;
  return (
    <div className="rounded-xl border border-dashed border-gold bg-[#FFFCF2] p-4">
      <p className="font-semibold">🔒 {a.name} is a paid add-on</p>
      <p className="mb-3 text-sm text-muted">{a.blurb} Free accounts can add it for ${a.monthly}/month{trial ? `, with the first ${ADDON_TRIAL_DAYS} days free` : ""}. Starter, Pro and Premium plans include it. Cancel any time.</p>
      <form action="/api/stripe/checkout" method="post" className="flex flex-wrap gap-2">
        <input type="hidden" name="business_id" value={businessId} /><input type="hidden" name="addon" value={addon} />
        <button className="btn-rust">{trial ? `Start ${ADDON_TRIAL_DAYS}-day free trial` : `Turn on for $${a.monthly}/mo`}</button>
        <Link href="/pricing" className="btn-light">See plans</Link>
      </form>
    </div>
  );
}

export default async function Dashboard({ searchParams }: { searchParams: { b?: string; paid?: string; new?: string; addon?: string; canceled?: string } }) {
  const user = await getUser();
  if (!user) redirect("/login?next=/dashboard");
  const [cats, mine] = await Promise.all([getCategories(), getMyBusinesses(user.id)]);
  const b = searchParams.new ? null : mine.find((x) => x.id === searchParams.b) || mine[0] || null;
  const sb = supabaseServer();

  if (!b) {
    return (
      <div key="new" className="mx-auto max-w-4xl px-5 py-8">
        <h1 className="font-display text-3xl font-bold">Add My Business – it&apos;s free</h1>
        <p className="mb-5 text-muted">Takes about 3 minutes. You can add photos, prices and your license right after.</p>
        <section className="card p-6"><ProfileForm b={null} cats={cats} /></section>
      </div>
    );
  }

  const [{ data: menu }, { data: reviews }, { data: bookings }, { data: lic }, { data: sub }, { data: leads }] = await Promise.all([
    sb.from("menu_items").select("*").eq("business_id", b.id).order("sort"),
    sb.from("reviews").select("*, profiles(display_name)").eq("business_id", b.id).order("created_at", { ascending: false }).limit(30),
    sb.from("bookings").select("*, profiles(display_name)").eq("business_id", b.id).order("created_at", { ascending: false }).limit(30),
    sb.from("business_licenses").select("*").eq("business_id", b.id),
    sb.from("subscriptions").select("*").eq("business_id", b.id).maybeSingle(),
    sb.from("leads").select("*, consent_records(granted_at, consent_version)").eq("business_id", b.id).order("created_at", { ascending: false }).limit(100),
  ]);
  const { data: addonRows } = await sb.from("business_addons").select("addon,status,current_period_end,trial_used").eq("business_id", b.id);
  const addons = new Map(((addonRows || []) as AddonRow[]).map((r) => [r.addon, r]));
  const newLeads = (leads || []).filter((l) => l.status === "new").length;
  const cat = cats.find((c) => c.slug === b.category_slug);

  return (
    // Keyed by business so switching never leaves the last business's text in the forms.
    <div key={b.id} className="mx-auto max-w-5xl space-y-6 px-5 py-8">
      {searchParams.addon && <p role="status" className="rounded-xl bg-[#DDEFD9] p-3 font-semibold text-[#1F4A17]">Your {ADDONS[searchParams.addon as AddonKey]?.name || "add-on"} is on. It can take a minute to show up.</p>}
      {searchParams.canceled && <p role="status" className={`rounded-xl p-3 font-semibold ${searchParams.canceled === "error" ? "bg-[#FBE3DE] text-[#A3311E]" : "bg-[#DDEFD9] text-[#1F4A17]"}`}>{searchParams.canceled === "error" ? "We couldn't cancel that. Please try again or contact us." : "Canceled. You won't be charged again, and we've emailed you a confirmation."}</p>}
      {searchParams.paid && <p role="status" className="rounded-xl bg-[#DDEFD9] p-3 font-semibold text-[#1F4A17]">Payment received. Your new plan is active within a minute.</p>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">{b.name}</h1>
          <p className="text-sm text-muted">Plan: <strong className="capitalize text-ink">{b.plan}</strong> · Score {b.stats.score} · {b.stats.verified ? "✓ Verified" : "License not verified"}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {mine.length > 1 && mine.map((x) => <Link key={x.id} href={`/dashboard?b=${x.id}`} className={x.id === b.id ? "btn-dark" : "btn-light"}>{x.name}</Link>)}
          <Link href="/dashboard?new=1" className="btn-light">+ Add another location</Link>
          <Link href={`/biz/${b.slug}`} className="btn-light">View public page</Link>
          <a href="#leads" className="btn-light">Quote requests{newLeads ? ` (${newLeads})` : ""}</a>
          <Link href={`/ranking?biz=${b.id}`} className="btn-dark">Ranking</Link>
        </div>
      </div>

      <section id="leads" className="card p-6">
        <div className="mb-1 flex flex-wrap items-center gap-2"><h2 className="text-xl font-bold">Quote requests</h2>{newLeads > 0 && <span className="pill bg-rust text-white">{newLeads} new</span>}</div>
        <p className="mb-3 text-sm text-muted">Customers who asked you for a quote and agreed to be contacted. Reply quickly: the first business to call usually wins the job.</p>
        {(leads || []).length === 0 && <p className="text-muted">No quote requests yet. They come from your profile, AI search and city guide pages.</p>}
        {(leads || []).map((l) => {
          const c = l.consent_records?.[0];
          return (
            <div key={l.id} className="border-t border-[#EFEDE6] py-3 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p><strong>{l.name}</strong>{l.service ? ` · ${l.service}` : ""}{l.zip ? ` · ZIP ${l.zip}` : ""} · <span className="text-muted">{new Date(l.created_at).toLocaleString("en-US", { timeZone: "America/Los_Angeles", dateStyle: "medium", timeStyle: "short" })}</span></p>
                <span className="pill bg-sand capitalize">{l.status}</span>
              </div>
              <p className="my-1 whitespace-pre-line text-[#33404C]">{l.details}</p>
              <p>
                Prefers <strong>{l.contact_pref === "phone" ? "a call" : l.contact_pref}</strong>
                {l.phone && <> · <a href={telHref(l.phone)} className="font-semibold underline">{l.phone}</a></>}
                {l.phone && l.contact_pref === "text" && <> · <a href={`sms:${l.phone}`} className="font-semibold underline">Text</a></>}
                {l.email && <> · <a href={`mailto:${l.email}`} className="font-semibold underline">{l.email}</a></>}
              </p>
              <p className="text-xs text-muted">{c ? `Consent to contact recorded ${new Date(c.granted_at).toLocaleDateString("en-US")} (wording ${c.consent_version}).` : "No consent record: don't contact."} From {l.source === "ai_search" ? "AI search" : l.source === "landing" ? "a city guide page" : "your profile"}.</p>
              <form action={updateLeadForm} className="mt-2 flex flex-wrap gap-2">
                <input type="hidden" name="lead_id" value={l.id} />
                <label className="sr-only" htmlFor={`ls-${l.id}`}>Status</label>
                <select id={`ls-${l.id}`} name="status" defaultValue={l.status} className="input w-auto py-1.5">{["new", "contacted", "quoted", "won", "lost"].map((s) => <option key={s} value={s} className="capitalize">{s}</option>)}</select>
                <label className="sr-only" htmlFor={`ln-${l.id}`}>Private note</label>
                <input id={`ln-${l.id}`} name="note" defaultValue={l.owner_note} maxLength={1000} placeholder="Private note (only you see this)" className="input min-w-[200px] flex-1 py-1.5" />
                <button className="btn-dark">Save</button>
              </form>
            </div>);
        })}
      </section>

      <section id="profile" className="card p-6"><h2 className="mb-3 text-xl font-bold">Profile</h2><ProfileForm b={b} cats={cats} /></section>

      <section id="photos" className="card space-y-4 p-6">
        <h2 className="text-xl font-bold">Logo &amp; photos</h2>
        {b.stats.logo_ok ? <PhotoUploader businessId={b.id} userId={user.id} kind="logo" /> : <AddonLock businessId={b.id} addon="logo" row={addons.get("logo")} />}
        <PhotoUploader businessId={b.id} userId={user.id} kind="photos" />
        <p className="text-sm text-muted">{b.photo_urls.length} photos. Real photos of your place, team and work get more calls.</p>
      </section>

      <section id="license" className="card p-6">
        <h2 className="mb-1 text-xl font-bold">Business license</h2>
        <p className="mb-3 text-sm text-muted">Verified businesses get the ✓ Licensed badge. Add your city business license{cat?.state_license ? ` and your ${cat.state_license} license` : ""}.</p>
        {!b.stats.license_ok ? <AddonLock businessId={b.id} addon="license" row={addons.get("license")} /> : <>
        {(lic || []).map((l) => <p key={l.id} className="border-t border-[#EFEDE6] py-2 text-sm"><strong>{l.issuer}</strong> #{l.license_number} · <span className="capitalize">{l.status}</span></p>)}
        <ActionForm action={submitLicense} submitLabel="Send for verification" resetOnSuccess>
          <input type="hidden" name="business_id" value={b.id} />
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label" htmlFor="l-iss">Issued by</label><input id="l-iss" name="issuer" required placeholder="City of Long Beach" className="input" /></div>
            <div><label className="label" htmlFor="l-num">License number</label><input id="l-num" name="license_number" required className="input" /></div>
          </div>
          <div className="mt-3"><LicenseFile userId={user.id} /></div>
        </ActionForm></>}
      </section>

      <section id="menu" className="card p-6">
        <h2 className="mb-3 text-xl font-bold">Services &amp; prices</h2>
        {(menu || []).map((m) => (
          <div key={m.id} className="flex items-center justify-between gap-3 border-t border-[#EFEDE6] py-2">
            <div><strong>{m.name}</strong> {m.note && <span className="text-sm text-muted">· {m.note}</span>}</div>
            <div className="flex items-center gap-3"><strong>{m.price}</strong><form action={deleteMenuItem.bind(null, m.id)}><button className="text-sm text-[#A3311E] underline">Remove</button></form></div>
          </div>))}
        <ActionForm action={addMenuItem} submitLabel="Add" resetOnSuccess className="mt-3">
          <input type="hidden" name="business_id" value={b.id} />
          <div className="grid gap-2 sm:grid-cols-3">
            <div><label className="sr-only" htmlFor="m-n">Service</label><input id="m-n" name="name" required placeholder="Service" className="input" /></div>
            <div><label className="sr-only" htmlFor="m-note">Note</label><input id="m-note" name="note" placeholder="Short note" className="input" /></div>
            <div><label className="sr-only" htmlFor="m-p">Price</label><input id="m-p" name="price" required placeholder="$30 or From $49" className="input" /></div>
          </div>
        </ActionForm>
      </section>

      <section id="reviews" className="card p-6">
        <h2 className="mb-3 text-xl font-bold">Reviews</h2>
        {(reviews || []).length === 0 && <p className="text-muted">No reviews yet. Share your review link from your public page.</p>}
        {(reviews || []).map((r) => (
          <div key={r.id} className="border-t border-[#EFEDE6] py-3">
            <p className="text-sm"><strong>{r.profiles?.display_name || "Neighbor"}</strong> <StarIcons value={r.stars} /></p>
            <p className="text-[#33404C]">{r.body}</p>
            {r.owner_reply ? <p className="mt-1 rounded-lg bg-sand p-2 text-sm"><strong>Your reply:</strong> {r.owner_reply}</p> : (
              <form action={replyReviewForm} className="mt-2 flex gap-2">
                <input type="hidden" name="review_id" value={r.id} />
                <label htmlFor={`rp-${r.id}`} className="sr-only">Reply</label>
                <input id={`rp-${r.id}`} name="reply" required placeholder="Write a reply" className="input py-2" />
                <button className="btn-dark">Reply</button>
              </form>)}
          </div>))}
      </section>

      <section className="card p-6">
        <h2 className="mb-3 text-xl font-bold">Booking requests</h2>
        {(bookings || []).length === 0 && <p className="text-muted">None yet.</p>}
        {(bookings || []).map((k) => (
          <div key={k.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFEDE6] py-2 text-sm">
            <span><strong>{k.profiles?.display_name}</strong> · {k.service} · {k.note} · <span className="capitalize">{k.status}</span></span>
            {k.status === "requested" && <div className="flex gap-2">
              <form action={setBookingStatus.bind(null, k.id, "confirmed")}><button className="btn-dark">Confirm</button></form>
              <form action={setBookingStatus.bind(null, k.id, "declined")}><button className="btn-light">Decline</button></form>
              <Link href={`/messages?b=${b.id}&c=${k.user_id}`} className="btn-light">Message</Link>
            </div>}
          </div>))}
      </section>

      <section className="card p-6">
        <h2 className="mb-2 text-xl font-bold">Plan &amp; billing</h2>
        <p className="text-sm">Current plan: <strong className="capitalize">{b.plan}</strong>{sub?.current_period_end ? ` · renews ${new Date(sub.current_period_end).toLocaleDateString("en-US")}` : ""}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href="/pricing" className="btn-rust">{b.plan === "free" ? "Upgrade" : "See plans"}</Link>
          {sub && <form action="/api/stripe/portal" method="post"><input type="hidden" name="business_id" value={b.id} /><button className="btn-light">Billing history &amp; card</button></form>}
          {sub && LIVE.includes(sub.status) && <form action="/api/stripe/cancel" method="post"><input type="hidden" name="business_id" value={b.id} />
            <ConfirmButton label="Cancel plan" confirmText={`Cancel your ${b.plan} plan now? You won't be charged again, and your listing stays up for free.`} /></form>}
        </div>
        <h3 className="mt-5 font-bold">Add-ons</h3>
        <ul className="mt-1 divide-y divide-[#EFEDE6] text-sm">{(Object.keys(ADDONS) as AddonKey[]).map((k) => {
          const r = addons.get(k); const live = r && LIVE.includes(r.status);
          return (
            <li key={k} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span><strong>{ADDONS[k].name}</strong> · ${ADDONS[k].monthly}/mo · {b.plan !== "free" ? "Included in your plan" : live ? (r!.status === "trialing" ? `Free trial until ${r!.current_period_end ? new Date(r!.current_period_end).toLocaleDateString("en-US") : "—"}` : `On · renews ${r!.current_period_end ? new Date(r!.current_period_end).toLocaleDateString("en-US") : ""}`) : "Off"}</span>
              {b.plan === "free" && (live
                ? <form action="/api/stripe/cancel" method="post"><input type="hidden" name="business_id" value={b.id} /><input type="hidden" name="addon" value={k} />
                    <ConfirmButton label="Unsubscribe" confirmText={`Unsubscribe from ${ADDONS[k].name}? It turns off now and you won't be charged again.`} /></form>
                : <form action="/api/stripe/checkout" method="post"><input type="hidden" name="business_id" value={b.id} /><input type="hidden" name="addon" value={k} />
                    <button className="btn-light">{r?.trial_used ? `Turn on – $${ADDONS[k].monthly}/mo` : `Try free for ${ADDON_TRIAL_DAYS} days`}</button></form>)}
            </li>);
        })}</ul>
        <p className="mt-2 text-xs text-muted">Canceling stops billing right away and emails you a confirmation.</p>
      </section>
    </div>
  );
}
