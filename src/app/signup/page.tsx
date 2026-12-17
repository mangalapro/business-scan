import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { signUp } from "@/app/actions";

export const metadata = { title: "Create an account" };

export default function Signup() {
  return (
    <div className="mx-auto max-w-md px-5 py-12">
      <section className="card p-6">
        <h1 className="mb-1 font-display text-2xl font-bold">Create your account</h1>
        <p className="mb-4 text-sm text-muted">Free for customers and businesses. Review, recommend, save deals, or list your business.</p>
        <ActionForm action={signUp} submitLabel="Create account" buttonClass="btn-rust w-full">
          <label htmlFor="name" className="label">Your name</label>
          <input id="name" name="name" autoComplete="name" required className="input mb-3" />
          <label htmlFor="email" className="label">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required className="input mb-3" />
          <label htmlFor="password" className="label">Password (8 or more characters)</label>
          <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required className="input" />
          <p className="mt-2 text-xs text-muted">By creating an account you agree to the <Link href="/terms" className="underline">Terms</Link> and <Link href="/privacy" className="underline">Privacy Policy</Link>.</p>
        </ActionForm>
        <p className="mt-4 text-sm">Already have an account? <Link href="/login" className="font-semibold text-rust underline">Sign in</Link></p>
      </section>
    </div>
  );
}
