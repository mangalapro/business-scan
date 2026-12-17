import { SITE_SOCIALS } from "@/lib/site";
import Link from "next/link";

export function Footer() {
  const socials = SITE_SOCIALS.filter((s) => s.url);
  return (
    <footer className="mt-12 border-t border-line bg-white">
      <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-4 px-5 py-6 text-sm">
        <span className="text-muted">© {new Date().getFullYear()} Business Scan · Long Beach, CA</span>
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/pricing" className="font-semibold">Pricing</Link>
          <Link href="/terms" className="font-semibold">Terms</Link>
          <Link href="/privacy" className="font-semibold">Privacy</Link>
          {socials.length > 0 && <span className="font-semibold">Follow Business Scan:</span>}
          {socials.map((s) => (
            <a key={s.name} href={s.url} target="_blank" rel="noopener" className="rounded-full border border-[#D6D3C8] px-3 py-1.5 text-xs font-semibold">{s.name}</a>
          ))}
        </div>
      </div>
    </footer>
  );
}
