import Link from "next/link";
export default function NotFound() {
  return <div className="mx-auto max-w-xl px-5 py-16 text-center"><h1 className="font-display text-3xl font-bold">Page not found</h1><p className="mt-2 text-muted">That business or page doesn&apos;t exist.</p><Link href="/" className="btn-dark mt-4">Back to Explore</Link></div>;
}
