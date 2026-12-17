"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV } from "@/lib/site";

export function NavLinks() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="flex flex-wrap gap-1.5">
      {NAV.map((n) => {
        const on = n.href === "/" ? path === "/" : path.startsWith(n.href);
        return (
          <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${on ? "bg-ink text-white" : "bg-sand text-ink hover:bg-[#ebe9e1]"}`}>
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}
