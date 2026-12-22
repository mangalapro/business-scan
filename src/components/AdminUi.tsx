import Link from "next/link";
import { PER_PAGE } from "@/lib/admin";

export function Pager({ path, page, total, params = {} }: { path: string; page: number; total: number; params?: Record<string, string | undefined> }) {
  const last = Math.max(1, Math.ceil(total / PER_PAGE));
  if (last === 1) return null;
  const href = (n: number) => `${path}?${new URLSearchParams([...Object.entries(params).filter(([, v]) => v) as [string, string][], ["page", String(n)]])}`;
  return (
    <div className="mt-4 flex items-center gap-3 text-sm">
      {page > 1 && <Link className="btn-light" href={href(page - 1)}>Previous</Link>}
      <span className="text-muted">Page {page} of {last}</span>
      {page < last && <Link className="btn-light" href={href(page + 1)}>Next</Link>}
    </div>
  );
}

export function SearchBox({ q, placeholder, children }: { q?: string; placeholder: string; children?: React.ReactNode }) {
  return (
    <form className="mb-4 flex flex-wrap gap-2">
      <label htmlFor="aq" className="sr-only">{placeholder}</label>
      <input id="aq" name="q" defaultValue={q} placeholder={placeholder} className="input min-w-[200px] flex-1 py-2" />
      {children}
      <button className="btn-dark">Search</button>
    </form>
  );
}

export const Row = ({ children }: { children: React.ReactNode }) => <div className="space-y-2 border-t border-[#EFEDE6] py-3 text-sm first:border-t-0">{children}</div>;
export const Empty = ({ children }: { children: React.ReactNode }) => <p className="py-6 text-center text-muted">{children}</p>;
export const LoadError = ({ message }: { message?: string }) => message ? <p role="alert" className="mb-3 rounded-xl bg-[#FBE3DE] p-3 text-sm font-semibold text-[#A3311E]">Couldn&apos;t load this: {message}</p> : null;
