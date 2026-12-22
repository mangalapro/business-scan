import { requireAdmin, clean, pageOf, PER_PAGE, when } from "@/lib/admin";
import { Empty, LoadError, Pager, Row, SearchBox } from "@/components/AdminUi";
import { AdminAction } from "@/components/AdminAction";
import { setAdmin, setSuspended } from "../actions";

export default async function People({ searchParams: sp }: { searchParams: { q?: string; page?: string } }) {
  const { admin, db } = await requireAdmin();
  const page = pageOf(sp.page), q = clean(sp.q).toLowerCase();
  // Without a search, load just this page. Searching looks through the first 1,000 accounts.
  const { data, error } = await db.auth.admin.listUsers(q ? { page: 1, perPage: 1000 } : { page, perPage: PER_PAGE });
  const all = data?.users || [];
  const hits = q ? all.filter((u) => u.email?.toLowerCase().includes(q) || String(u.user_metadata?.display_name || "").toLowerCase().includes(q)) : all;
  const users = q ? hits.slice((page - 1) * PER_PAGE, page * PER_PAGE) : hits;
  const total = q ? hits.length : ("total" in (data || {}) ? (data as { total: number }).total : all.length);
  const ids = users.map((u) => u.id);
  const [{ data: profiles }, { data: owned }] = await Promise.all([
    db.from("profiles").select("id,display_name,is_admin").in("id", ids), db.from("businesses").select("owner_id").in("owner_id", ids),
  ]);
  const prof = new Map((profiles || []).map((p) => [p.id, p]));
  return (
    <section className="card p-5">
      <SearchBox q={sp.q} placeholder="Search name or email" />
      <p className="mb-2 text-sm text-muted">Suspending stops someone signing in (up to an hour if they&apos;re already signed in). Their listings stay public until you hide them.</p>
      {q && all.length === 1000 && <p className="mb-2 text-sm font-semibold">Searching the first 1,000 accounts only.</p>}
      <LoadError message={error?.message} />
      {users.length === 0 && !error && <Empty>No people found.</Empty>}
      {users.map((u) => {
        const p = prof.get(u.id), name = p?.display_name || u.email || "this person", n = (owned || []).filter((o) => o.owner_id === u.id).length;
        const until = (u as { banned_until?: string }).banned_until, off = !!until && new Date(until) > new Date();
        return (
          <Row key={u.id}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <strong className="text-base">{name}</strong> {p?.is_admin && <span className="pill bg-ink text-white">Admin</span>} {off && <span className="pill bg-[#FBE3DE] text-[#A3311E]">Suspended</span>}
                <div className="text-muted">{u.email} · {n} {n === 1 ? "listing" : "listings"} · joined {when(u.created_at)}{u.email_confirmed_at ? "" : " · email not confirmed"}</div>
              </div>
              {u.id === admin.id ? <span className="text-muted">You</span> : (
                <div className="flex flex-wrap gap-2">
                  <AdminAction action={setSuspended} values={{ id: u.id, suspend: off ? "0" : "1" }} label={off ? "Restore" : "Suspend"} confirmText={off ? undefined : `Suspend ${name}?`} />
                  <AdminAction action={setAdmin} values={{ id: u.id, make: p?.is_admin ? "0" : "1" }} label={p?.is_admin ? "Remove admin" : "Make admin"} confirmText={p?.is_admin ? `Remove admin access from ${name}?` : `Give ${name} full control of the site?`} />
                </div>)}
            </div>
          </Row>);
      })}
      <Pager path="/admin/users" page={page} total={total} params={{ q: sp.q }} />
    </section>
  );
}
