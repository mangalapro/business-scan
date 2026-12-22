import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAdmin, liveSubscriptions, when } from "@/lib/admin";
import { getCategories } from "@/lib/data";
import { STATES } from "@/lib/geo";
import { PLANS } from "@/lib/plans";
import { ActionForm } from "@/components/ActionForm";
import { AdminAction } from "@/components/AdminAction";
import { LoadError, Row } from "@/components/AdminUi";
import { addSponsorship, deleteListing, editListing, endSponsorship, setPlan, setPublished, transferListing } from "../../actions";

const TIER: Record<string, string> = { top: "Top sponsor", featured: "Featured", boost: "Boosted" };

export default async function Manage({ params }: { params: { id: string } }) {
  const { db } = await requireAdmin();
  if (!z.string().uuid().safeParse(params.id).success) notFound();
  const { data: b, error } = await db.from("businesses").select("*, profiles!businesses_owner_id_fkey(display_name)").eq("id", params.id).maybeSingle();
  if (error) return <LoadError message={error.message} />;
  if (!b) return <section className="card p-6"><p className="mb-3 font-semibold">This listing no longer exists.</p><Link href="/admin/businesses" className="btn-dark">Back to listings</Link></section>;
  const [cats, { data: sponsors }, { data: account }, live] = await Promise.all([
    getCategories(), db.from("sponsorships").select("id,tier,ends_at").eq("business_id", b.id).gt("ends_at", new Date().toISOString()),
    db.auth.admin.getUserById(b.owner_id), liveSubscriptions(db, b.id).catch(() => null),
  ]);
  const field = (name: string, label: string, type = "text") => (
    <div><label className="label" htmlFor={`e-${name}`}>{label}</label><input id={`e-${name}`} name={name} type={type} defaultValue={b[name] || ""} required={name === "name" || name === "city"} className="input" /></div>);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="font-display text-2xl font-bold">{b.name}</h2><p className="text-sm text-muted">Added {when(b.created_at)} · {b.published ? "Public" : "Hidden"}</p></div>
        <div className="flex flex-wrap gap-2">
          {b.published && <Link href={`/biz/${b.slug}`} className="btn-light">View public page</Link>}
          <AdminAction action={setPublished} values={{ id: b.id, published: b.published ? "0" : "1" }} label={b.published ? "Hide listing" : "Show listing"} className={b.published ? "btn-light" : "btn-rust"} />
        </div>
      </div>

      <section className="card p-5">
        <h3 className="mb-3 text-lg font-bold">Details</h3>
        <ActionForm action={editListing} submitLabel="Save details" buttonClass="btn-rust">
          <input type="hidden" name="id" value={b.id} />
          <div className="grid gap-3 sm:grid-cols-2">
            {field("name", "Business name")}
            <div><label className="label" htmlFor="e-cat">Business type</label><select id="e-cat" name="category_slug" defaultValue={b.category_slug} className="input">{cats.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select></div>
            <div className="sm:col-span-2"><label className="label" htmlFor="e-desc">Description</label><textarea id="e-desc" name="description" rows={4} maxLength={1200} defaultValue={b.description} className="input" /></div>
            {field("phone", "Phone", "tel")}{field("website", "Website", "url")}{field("email", "Business email", "email")}{field("street", "Street address")}{field("city", "City")}
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label" htmlFor="e-state">State</label><select id="e-state" name="state" defaultValue={b.state} className="input">{Object.keys(STATES).map((s) => <option key={s}>{s}</option>)}</select></div>
              {field("zip", "ZIP")}
            </div>
          </div>
        </ActionForm>
      </section>

      <div className="grid items-start gap-5 md:grid-cols-2">
        <section className="card space-y-3 p-5">
          <h3 className="text-lg font-bold">Plan</h3>
          {live?.plan ? <p className="text-sm">On <strong className="capitalize">{b.plan}</strong>, paid through Stripe. Change or cancel it in Stripe so billing matches.</p> : <>
            <p className="text-sm text-muted">Gives this business a plan at no charge until you change it.</p>
            <AdminAction action={setPlan} values={{ id: b.id }} label="Set plan" className="btn-dark">
              <label htmlFor="plan" className="sr-only">Plan</label>
              <select key={b.plan} id="plan" name="plan" defaultValue={b.plan} className="input w-auto py-2">{Object.entries(PLANS).map(([k, p]) => <option key={k} value={k}>{p.name}</option>)}</select>
            </AdminAction></>}
        </section>

        <section className="card space-y-3 p-5">
          <h3 className="text-lg font-bold">Sponsorship</h3>
          <p className="text-sm text-muted">Sponsored listings rank first and always carry a Sponsored label.</p>
          {sponsors?.map((s) => <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 text-sm"><span><strong>{TIER[s.tier]}</strong> until {when(s.ends_at)}</span><AdminAction action={endSponsorship} values={{ id: s.id }} label="End now" confirmText="End this sponsorship now?" /></div>)}
          <AdminAction action={addSponsorship} values={{ id: b.id }} label="Add" className="btn-dark">
            <label htmlFor="tier" className="sr-only">Level</label>
            <select id="tier" name="tier" className="input w-auto py-2">{Object.entries(TIER).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <label className="flex items-center gap-2 text-sm">for <input name="days" type="number" min={1} max={365} defaultValue={30} required className="input w-20 py-2" /> days</label>
          </AdminAction>
        </section>

        <section className="card space-y-3 p-5">
          <h3 className="text-lg font-bold">Owner</h3>
          <Row>{(b.profiles as { display_name: string } | null)?.display_name} · {account?.user?.email || "no email"}</Row>
          <AdminAction action={transferListing} values={{ id: b.id }} label="Change owner" className="btn-dark" confirmText="Give this listing, its messages and its quote requests to that account?">
            <label htmlFor="t-email" className="sr-only">New owner&apos;s email</label>
            <input id="t-email" name="email" type="email" required placeholder="New owner's account email" className="input min-w-[200px] flex-1 py-2" />
          </AdminAction>
        </section>

        <section className="card space-y-3 border-[#E5B5AA] p-5">
          <h3 className="text-lg font-bold text-[#A3311E]">Delete listing</h3>
          <p className="text-sm text-muted">Permanently deletes the listing with its reviews, posts, messages and quote requests. To take it off the site but keep everything, hide it instead.</p>
          <AdminAction action={deleteListing} values={{ id: b.id }} label="Delete forever" className="btn bg-[#A3311E] text-white" confirmText={`Delete ${b.name} forever? This can't be undone.`}>
            <label htmlFor="d-name" className="sr-only">Type the business name</label>
            <input id="d-name" name="confirm_name" required autoComplete="off" placeholder={`Type "${b.name}"`} className="input min-w-[200px] flex-1 py-2" />
          </AdminAction>
        </section>
      </div>
    </>
  );
}
