import Link from "next/link";
import { redirect } from "next/navigation";
import { supabaseServer, getUser } from "@/lib/supabase/server";
import { ActionForm } from "@/components/ActionForm";
import { sendMessage } from "@/app/actions";
import { CallButton } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Messages", robots: { index: false } };

type Msg = { id: string; business_id: string; customer_id: string; from_business: boolean; body: string; created_at: string };

export default async function Messages({ searchParams }: { searchParams: { b?: string; c?: string } }) {
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/messages${searchParams.b ? `?b=${searchParams.b}` : ""}`)}`);
  const sb = supabaseServer();
  const { data: owned } = await sb.from("businesses").select("id,name").eq("owner_id", user.id);
  const ownedIds = new Set((owned || []).map((o) => o.id));
  const { data: msgs } = await sb.from("messages").select("*").order("created_at").limit(1000);
  const all = (msgs || []) as Msg[];

  // Conversations are (business, customer) pairs.
  const convKey = (m: Msg) => `${m.business_id}|${m.customer_id}`;
  const convs = new Map<string, Msg>();
  all.forEach((m) => convs.set(convKey(m), m));
  const bizIds = Array.from(new Set([...all.map((m) => m.business_id), searchParams.b].filter(Boolean) as string[]));
  const custIds = Array.from(new Set(all.map((m) => m.customer_id)));
  const [{ data: biz }, { data: people }] = await Promise.all([
    sb.from("businesses").select("id,name,slug,phone").in("id", bizIds.length ? bizIds : ["00000000-0000-0000-0000-000000000000"]),
    sb.from("profiles").select("id,display_name").in("id", custIds.length ? custIds : ["00000000-0000-0000-0000-000000000000"]),
  ]);
  const bizName = (id: string) => biz?.find((x) => x.id === id)?.name || "Business";
  const personName = (id: string) => people?.find((x) => x.id === id)?.display_name || "Customer";
  const when = (iso: string) => new Date(iso).toLocaleString("en-US", { timeZone: "America/Los_Angeles", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

  const activeB = searchParams.b;
  const asOwner = !!activeB && ownedIds.has(activeB);
  const activeC = asOwner ? searchParams.c : user.id;
  const thread = activeB && activeC ? all.filter((m) => m.business_id === activeB && m.customer_id === activeC) : [];

  return (
    <div className="mx-auto flex max-w-5xl flex-wrap gap-5 px-5 py-8">
      <aside className="card min-w-0 flex-[1_1_260px] p-4">
        <h1 className="mb-2 text-xl font-bold">Messages</h1>
        {convs.size === 0 && <p className="text-sm text-muted">No conversations yet. Open any business and tap 💬 Message to ask a question.{ownedIds.size > 0 ? " Messages from customers to your business show up here too." : ""}</p>}
        {Array.from(convs.values()).reverse().map((m) => {
          const mine = ownedIds.has(m.business_id);
          const href = mine ? `/messages?b=${m.business_id}&c=${m.customer_id}` : `/messages?b=${m.business_id}`;
          return (
            <Link key={convKey(m)} href={href} className="block border-t border-[#EFEDE6] py-2.5">
              <div className="font-semibold">{mine ? `${personName(m.customer_id)} → ${bizName(m.business_id)}` : bizName(m.business_id)}</div>
              <div className="flex justify-between gap-2 text-xs text-muted"><span className="truncate">{m.from_business === mine ? "You: " : ""}{m.body}</span><span className="shrink-0">{when(m.created_at)}</span></div>
            </Link>);
        })}
      </aside>
      <section className="card flex min-w-0 flex-[3_1_420px] flex-col p-5">
        {activeB && activeC ? (
          <>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEDE6] pb-3">
              <h2 className="text-lg font-bold">{asOwner ? `${personName(activeC)} · ${bizName(activeB)}` : <Link href={`/biz/${biz?.find((x) => x.id === activeB)?.slug || ""}`} className="hover:underline">{bizName(activeB)}</Link>}</h2>
              {!asOwner && biz?.find((x) => x.id === activeB)?.phone && <CallButton phone={biz!.find((x) => x.id === activeB)!.phone!} className="btn-light" />}
            </div>
            <div className="flex min-h-[240px] flex-1 flex-col gap-2">
              {thread.length === 0 && <p className="text-sm text-muted">{asOwner ? "No messages yet." : `Ask ${bizName(activeB)} anything: prices, hours, availability. They'll see it in their Business Scan inbox.`}</p>}
              {thread.map((m) => {
                const mineSide = asOwner ? m.from_business : !m.from_business;
                const who = mineSide ? "You" : m.from_business ? bizName(m.business_id) : personName(m.customer_id);
                return (
                  <div key={m.id} className={`flex max-w-[80%] flex-col ${mineSide ? "self-end items-end" : "self-start items-start"}`}>
                    <span className="mb-0.5 text-[11px] text-muted">{who} · {when(m.created_at)}</span>
                    <p className={`whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${mineSide ? "bg-ink text-white" : "bg-sand"}`}>{m.body}</p>
                  </div>);
              })}
            </div>
            <ActionForm action={sendMessage} submitLabel="Send" buttonClass="btn-rust" resetOnSuccess className="mt-3">
              <input type="hidden" name="business_id" value={activeB} />
              {asOwner && <><input type="hidden" name="as_business" value="1" /><input type="hidden" name="customer_id" value={activeC} /></>}
              <label htmlFor="msg" className="sr-only">Message</label>
              <input id="msg" name="body" required maxLength={2000} placeholder="Type a message…" className="input" />
            </ActionForm>
          </>
        ) : (
          <div className="m-auto max-w-sm text-center text-muted">
            <p className="text-3xl">💬</p>
            {asOwner
              ? <p>Customer messages to {bizName(activeB!)} appear on the left. Pick one to reply.</p>
              : <p>Pick a conversation on the left, or open any business and tap <strong>💬 Message</strong>.</p>}
          </div>
        )}
      </section>
    </div>
  );
}
