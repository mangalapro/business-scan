import Link from "next/link";
import { requireAdmin, pageOf, rangeOf, when } from "@/lib/admin";
import { Empty, LoadError, Pager, Row } from "@/components/AdminUi";
import { AdminAction } from "@/components/AdminAction";
import { setLicense } from "../actions";

type Biz = { id: string; name: string; owner_id: string; categories: { state_license: string | null } | null } | null;

export default async function Licenses({ searchParams: sp }: { searchParams: { status?: string; page?: string } }) {
  const { db } = await requireAdmin();
  const status = ["verified", "rejected"].includes(sp.status || "") ? sp.status! : "pending", page = pageOf(sp.page);
  const { data, count, error } = await db.from("business_licenses").select("*, businesses(id,name,owner_id,categories(state_license))", { count: "exact" })
    .eq("status", status).order("created_at", { ascending: status === "pending" }).range(...rangeOf(page));
  const rows = await Promise.all((data || []).map(async (l) => {
    const b = l.businesses as Biz;
    // Only open files from the listing owner's own upload folder; the saved path is text the owner sent.
    const safe = l.document_url && b && l.document_url.startsWith(`${b.owner_id}/`) && !l.document_url.includes("..");
    const url = safe ? (await db.storage.from("licenses").createSignedUrl(l.document_url, 600)).data?.signedUrl : null;
    return { l, b, url };
  }));
  return (
    <section className="card p-5">
      <div className="mb-3 flex flex-wrap gap-2">{["pending", "verified", "rejected"].map((s) => <Link key={s} href={`/admin/licenses?status=${s}`} className={`${s === status ? "btn-dark" : "btn-light"} capitalize`}>{s}</Link>)}</div>
      <p className="mb-2 text-sm text-muted">Check each number on the issuing board&apos;s website before you verify it. Verifying turns on the ✓ Licensed badge.</p>
      <LoadError message={error?.message} />
      {rows.length === 0 && !error && <Empty>No {status} licenses.</Empty>}
      {rows.map(({ l, b, url }) => (
        <Row key={l.id}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <Link href={`/admin/businesses/${b?.id}`} className="text-base font-semibold underline">{b?.name}</Link>
              <div><strong>{l.issuer}</strong> #{l.license_number}</div>
              <div className="text-muted">Sent {when(l.created_at)}{b?.categories?.state_license ? ` · Usual board: ${b.categories.state_license}` : ""}</div>
            </div>
            <div className="flex flex-wrap gap-2">
              {url ? <a href={url} target="_blank" rel="noopener noreferrer" className="btn-light">Open document</a> : <span className="self-center text-muted">{l.document_url ? "Document unavailable" : "No document"}</span>}
              {status !== "verified" && <AdminAction action={setLicense} values={{ id: l.id, status: "verified" }} label="Verify" className="btn-dark" />}
              {status !== "rejected" && <AdminAction action={setLicense} values={{ id: l.id, status: "rejected" }} label="Reject" confirmText="Reject this license?" />}
            </div>
          </div>
        </Row>))}
      <Pager path="/admin/licenses" page={page} total={count || 0} params={{ status }} />
    </section>
  );
}
