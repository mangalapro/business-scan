"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [["/admin", "Overview"], ["/admin/businesses", "Listings"], ["/admin/licenses", "Licenses"], ["/admin/reviews", "Reviews"], ["/admin/posts", "Posts & deals"],
  ["/admin/users", "People"], ["/admin/quotes", "Quote requests"], ["/admin/settings", "Settings"], ["/admin/history", "History"]];

export function AdminNav() {
  const path = usePathname();
  return (
    <nav aria-label="Admin" className="flex gap-1.5 overflow-x-auto pb-1">
      {TABS.map(([href, label]) => {
        const on = href === "/admin" ? path === href : path.startsWith(href);
        return <Link key={href} href={href} aria-current={on ? "page" : undefined} className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold ${on ? "bg-ink text-white" : "border border-line bg-white hover:bg-sand"}`}>{label}</Link>;
      })}
    </nav>
  );
}
