import { telHref } from "@/components/ui";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser, supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "My quote requests", robots: { index: false } };

const STATUS: Record<string, string> = { new: "Sent", contacted: "Business contacted you", quoted: "Quote given", won: "Hired", lost: "Closed" };

export default async function Requests() {
  const user = await getUser();
  if (!user) redirect("/login?next=/requests");
  const { data } = await supabaseServer().from("leads")
    .select("id,service,details,status,created_at,contact_pref, businesses(name,slug,phone), consent_records(consent_text,granted_at)")
    .eq("customer_id", user.id).order("created_at", { ascending: false }).limit(100);
  const rows = (data || []) as unknown as {
    id: string; service: string; details: string; status: string; created_at: string; contact_pref: string;
    businesses: { name: string; slug: string; phone: string | null } | null; consent_records: { consent_text: string; granted_at: string }[];
  }[];

  return (
    <div className="mx-auto max-w-3xl px-5 py-8">
      <h1 className="font-display text-3xl font-bold">My quote requests</h1>
      <p className="mb-5 text-muted">Each business sees only the request you sent to it. To stop a business contacting you, tell them directly or reply STOP to their texts.</p>
      {rows.length === 0 && <div className="card border-dashed p-8 text-center text-muted">No requests yet. <Link href="/ask" className="font-semibold text-rust underline">Describe what you need</Link> and we&apos;ll find businesses that fit.</div>}
      <div className="space-y-3">{rows.map((r) => (
        <article key={r.id} className="card p-5 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-bold">{r.businesses ? <Link href={`/biz/${r.businesses.slug}`} className="hover:underline">{r.businesses.name}</Link> : "Business removed"}</h2>
            <span className="pill bg-sand">{STATUS[r.status] || r.status}</span>
          </div>
          <p className="text-muted">{new Date(r.created_at).toLocaleString("en-US", { timeZone: "America/Los_Angeles", dateStyle: "medium", timeStyle: "short" })}{r.service ? ` · ${r.service}` : ""}</p>
          <p className="my-1 whitespace-pre-line">{r.details}</p>
          {r.businesses?.phone && <a href={telHref(r.businesses.phone)} className="font-semibold underline">Call {r.businesses.phone}</a>}
          {r.consent_records?.[0] && <details className="mt-2 text-xs text-muted"><summary className="cursor-pointer">What you agreed to</summary><p className="mt-1">{r.consent_records[0].consent_text}</p></details>}
        </article>))}
      </div>
    </div>
  );
}
