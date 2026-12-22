import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "./globals.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { AutoSubmit } from "@/components/AutoSubmit";
import { getSettings } from "@/lib/settings";
import { siteUrl } from "@/lib/util";


export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Business Scan – Best local businesses in Long Beach, CA", template: "%s | Business Scan" },
  description: "Find, compare and review local businesses in Long Beach. See deals, hours, prices and licenses, call or message them, and check how businesses rank.",
  openGraph: { siteName: "Business Scan", type: "website" },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSettings();
  return (
    <html lang="en">
      <body className="font-sans antialiased">
        {settings.banner_on && settings.banner_text && <p role="status" className="bg-ink px-5 py-2.5 text-center text-sm font-semibold text-white">{settings.banner_text}</p>}
        <Header />
        <main>{children}</main>
        <Footer />
        <AutoSubmit />
      </body>
    </html>
  );
}
