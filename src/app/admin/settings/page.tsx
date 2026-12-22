import { requireAdmin } from "@/lib/admin";
import { ActionForm } from "@/components/ActionForm";
import type { SiteSettings } from "@/lib/settings";
import { saveSettings } from "../actions";

const SWITCHES = [["allow_listings", "New listings"], ["allow_reviews", "New reviews"], ["allow_posts", "New posts and deals"], ["allow_quotes", "New quote requests"]] as const;

export default async function Settings() {
  const { db } = await requireAdmin();
  const { data, error } = await db.from("site_settings").select("*").maybeSingle();
  if (error || !data) return <section className="card p-6"><h2 className="mb-1 text-xl font-bold">One setup step left</h2><p>Run <code>supabase/migrations/0006_admin.sql</code> in Supabase &gt; SQL Editor, then reload this page.</p></section>;
  const s = data as SiteSettings;
  return (
    <section className="card p-6">
      <ActionForm action={saveSettings} submitLabel="Save settings" buttonClass="btn-rust">
        <h2 className="mb-2 text-xl font-bold">Announcement banner</h2>
        <label className="mb-2 flex items-center gap-2 text-sm font-semibold"><input type="checkbox" name="banner_on" defaultChecked={s.banner_on} /> Show at the top of every page</label>
        <label htmlFor="banner" className="sr-only">Banner message</label>
        <input id="banner" name="banner_text" maxLength={300} defaultValue={s.banner_text} placeholder="Banner message" className="input" />
        <h2 className="mb-1 mt-6 text-xl font-bold">What people can add</h2>
        <p className="mb-2 text-sm text-muted">Untick to pause. Everything already on the site stays.</p>
        <div className="grid gap-2 sm:grid-cols-2">{SWITCHES.map(([k, label]) => <label key={k} className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" name={k} defaultChecked={s[k]} /> {label}</label>)}</div>
        <h2 className="mb-1 mt-6 text-xl font-bold">Support email</h2>
        <label htmlFor="support" className="mb-2 block text-sm text-muted">Where &ldquo;Report a problem&rdquo; links on listings go</label>
        <input id="support" name="support_email" type="email" maxLength={120} defaultValue={s.support_email} placeholder="you@example.com" className="input" />
      </ActionForm>
    </section>
  );
}
