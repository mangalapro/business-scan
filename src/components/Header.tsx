import Link from "next/link";
import { Logo } from "./Logo";
import { NavLinks } from "./NavLinks";
import { getUser } from "@/lib/supabase/server";
import { getAdmin } from "@/lib/admin";
import { signOut } from "@/app/actions";

export async function Header() {
  const user = process.env.NEXT_PUBLIC_SUPABASE_URL ? await getUser() : null;
  const admin = user ? await getAdmin() : null;
  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-3 px-5 py-4">
        <Link href="/" className="flex items-center gap-2">
          <Logo />
          <span className="font-display text-2xl font-extrabold tracking-tight">Business Scan</span>
        </Link>
        <NavLinks />
        <form action="/" className="min-w-[200px] flex-1">
          <label htmlFor="q" className="sr-only">Search</label>
          <input id="q" name="q" placeholder="Search businesses, deals, events" className="input rounded-full bg-sand" />
        </form>
        <Link href="/dashboard" className="btn-light">Add My Business</Link>
        <Link href="/pricing" className="btn-rust">Promote</Link>
        {user ? (
          <div className="flex items-center gap-2">
            {admin && <Link href="/admin" className="btn-dark">Admin</Link>}
            <Link href="/requests" className="btn-light">My requests</Link>
            <Link href="/messages" className="btn-light">Messages</Link>
            <form action={signOut}><button className="text-sm font-semibold text-muted underline">Sign out</button></form>
          </div>
        ) : (
          <Link href="/login" className="text-sm font-semibold underline">Sign in</Link>
        )}
      </div>
    </header>
  );
}
