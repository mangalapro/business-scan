import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { signIn } from "@/app/actions";

export const metadata = { title: "Sign in" };

export default function Login({ searchParams }: { searchParams: { next?: string } }) {
  return (
    <div className="mx-auto max-w-md px-5 py-12">
      <section className="card p-6">
        <h1 className="mb-4 font-display text-2xl font-bold">Sign in to Business Scan</h1>
        <ActionForm action={signIn} submitLabel="Sign in" buttonClass="btn-dark w-full">
          <input type="hidden" name="next" value={searchParams.next || "/"} />
          <label htmlFor="email" className="label">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required className="input mb-3" />
          <label htmlFor="password" className="label">Password</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required className="input" />
        </ActionForm>
        <p className="mt-4 text-sm">New here? <Link href="/signup" className="font-semibold text-rust underline">Create an account</Link></p>
      </section>
    </div>
  );
}
