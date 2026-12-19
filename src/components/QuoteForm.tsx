"use client";
import { useState } from "react";
import { ActionForm } from "./ActionForm";
import { requestQuotes } from "@/app/actions";
import { consentText } from "@/lib/consent";

type Biz = { id: string; name: string };

/** Quote request form. With several businesses, the customer ticks up to 3; the consent wording names exactly those. */
export function QuoteForm({ businesses, source, defaultDetails = "", defaultName = "", defaultEmail = "", services = [] }:
  { businesses: Biz[]; source: "profile" | "ai_search" | "landing"; defaultDetails?: string; defaultName?: string; defaultEmail?: string; services?: string[] }) {
  const multi = businesses.length > 1;
  const [picked, setPicked] = useState<string[]>(multi ? businesses.slice(0, Math.min(3, businesses.length)).map((b) => b.id) : businesses.map((b) => b.id));
  const names = businesses.filter((b) => picked.includes(b.id)).map((b) => b.name);
  const id = (k: string) => `q-${source}-${k}`;
  return (
    <ActionForm action={requestQuotes} submitLabel={multi ? `Request ${picked.length} quote${picked.length === 1 ? "" : "s"}` : "Request a quote"} buttonClass="btn-rust">
      <input type="hidden" name="source" value={source} />
      {multi ? (
        <fieldset className="mb-3"><legend className="label">Send to (up to 3)</legend>
          <div className="flex flex-wrap gap-2">{businesses.map((b) => {
            const on = picked.includes(b.id);
            return (
              <label key={b.id} className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm ${on ? "border-ink bg-sand" : "border-[#D6D3C8]"}`}>
                <input type="checkbox" name="business_id" value={b.id} checked={on} disabled={!on && picked.length >= 3}
                  onChange={() => setPicked(on ? picked.filter((x) => x !== b.id) : [...picked, b.id])} /> {b.name}
              </label>);
          })}</div>
        </fieldset>
      ) : <input type="hidden" name="business_id" value={businesses[0].id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="label" htmlFor={id("name")}>Your name</label><input id={id("name")} name="name" required maxLength={80} defaultValue={defaultName} autoComplete="name" className="input" /></div>
        <div><label className="label" htmlFor={id("zip")}>ZIP code</label><input id={id("zip")} name="zip" inputMode="numeric" maxLength={10} autoComplete="postal-code" className="input" /></div>
        <div><label className="label" htmlFor={id("phone")}>Phone</label><input id={id("phone")} name="phone" type="tel" maxLength={30} autoComplete="tel" className="input" /></div>
        <div><label className="label" htmlFor={id("email")}>Email</label><input id={id("email")} name="email" type="email" maxLength={120} defaultValue={defaultEmail} autoComplete="email" className="input" /></div>
        {services.length > 0 && (
          <div className="sm:col-span-2"><label className="label" htmlFor={id("svc")}>Service</label>
            <select id={id("svc")} name="service" className="input"><option value="">Not sure yet</option>{services.map((s) => <option key={s}>{s}</option>)}</select></div>
        )}
        <div className="sm:col-span-2"><label className="label" htmlFor={id("details")}>What do you need?</label>
          <textarea id={id("details")} name="details" required minLength={5} maxLength={2000} rows={3} defaultValue={defaultDetails} className="input" /></div>
        <fieldset className="sm:col-span-2"><legend className="label">Best way to reach you</legend>
          <div className="flex gap-4 text-sm">{(["phone", "text", "email"] as const).map((c) => <label key={c} className="capitalize"><input type="radio" name="contact_pref" value={c} defaultChecked={c === "phone"} /> {c === "phone" ? "Call" : c}</label>)}</div>
        </fieldset>
      </div>
      <label className="mt-3 flex items-start gap-2 rounded-xl bg-sand p-3 text-xs text-[#33404C]">
        <input type="checkbox" name="consent" required className="mt-0.5" />
        <span>{names.length ? consentText(names) : "Pick at least one business above."}</span>
      </label>
    </ActionForm>
  );
}
