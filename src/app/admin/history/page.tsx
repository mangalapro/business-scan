import { requireAdmin, pageOf, rangeOf, when } from "@/lib/admin";
import { Empty, LoadError, Pager, Row } from "@/components/AdminUi";

export default async function History({ searchParams: sp }: { searchParams: { page?: string } }) {
  const { db } = await requireAdmin();
  const page = pageOf(sp.page);
  const { data, count, error } = await db.from("admin_log").select("*", { count: "exact" }).order("created_at", { ascending: false }).range(...rangeOf(page));
  return (
    <section className="card p-5">
      <LoadError message={error ? "run supabase/migrations/0006_admin.sql in Supabase first." : undefined} />
      {data?.length === 0 && <Empty>Nothing yet. Every admin change will be listed here.</Empty>}
      {data?.map((h) => <Row key={h.id}><p><strong>{h.action}</strong>{h.target ? `: ${h.target}` : ""} <span className="text-muted">· {h.admin_name} · {when(h.created_at)}</span></p>{h.details && <p className="break-words text-muted">{h.details}</p>}</Row>)}
      <Pager path="/admin/history" page={page} total={count || 0} />
    </section>
  );
}
