import { requireAdmin } from "@/lib/admin";
import { AdminNav } from "@/components/AdminNav";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin", robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="mx-auto max-w-6xl space-y-5 px-5 py-8">
      <h1 className="font-display text-3xl font-bold">Admin</h1>
      <AdminNav />
      {children}
    </div>
  );
}
