/**
 * Sends a plain transactional email through Resend (https://resend.com).
 * Needs RESEND_API_KEY and EMAIL_FROM (for example "Business Scan <billing@yourdomain.com>").
 * Without them it logs and skips, so billing still works.
 */
export async function sendEmail(to: string, subject: string, html: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY, from = process.env.EMAIL_FROM;
  if (!key || !from || !to) { console.warn("Email skipped: RESEND_API_KEY / EMAIL_FROM not set or no recipient", { to, subject }); return false; }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to, subject, html }),
  });
  if (!res.ok) console.error("Email failed", res.status, await res.text());
  return res.ok;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

export function cancellationEmail(opts: { businessName: string; item: string; endedAt: Date; siteUrl: string; accessUntil?: Date }) {
  const fmt = (d: Date) => d.toLocaleDateString("en-US", { timeZone: "America/Los_Angeles", month: "long", day: "numeric", year: "numeric" });
  const date = fmt(opts.endedAt);
  return {
    subject: `You're unsubscribed: ${opts.item} for ${opts.businessName}`,
    html: `<div style="font-family:Arial,sans-serif;font-size:15px;color:#17202A;line-height:1.5">
<p>Hi,</p>
<p>Your <strong>${esc(opts.item)}</strong> subscription for <strong>${esc(opts.businessName)}</strong> was canceled on ${date}.</p>
<p><strong>You will not be charged again</strong> for it.${opts.accessUntil ? ` It stays on until ${fmt(opts.accessUntil)}, then turns off.` : ""} Your business stays listed on Business Scan for free.</p>
<p>Changed your mind? You can turn it back on any time from your <a href="${opts.siteUrl}/dashboard">dashboard</a>.</p>
<p>Thank you,<br>Business Scan</p></div>`,
  };
}
