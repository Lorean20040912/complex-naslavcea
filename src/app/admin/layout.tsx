import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Nunito_Sans } from "next/font/google";
import "../globals.css";
import "./admin.css";

const serif = Cormorant_Garamond({ subsets: ["latin", "latin-ext"], weight: ["600", "700"], variable: "--font-serif" });
const sans = Nunito_Sans({ subsets: ["latin", "latin-ext"], weight: ["400", "800"], variable: "--font-sans" });

// The manifest and icons let the host add the panel to her phone's home screen as "Panou Naslavcea".
export const metadata: Metadata = {
  title: "Panoul gazdei · Complex Turistic Rural Naslavcea",
  robots: { index: false, follow: false },
  manifest: "/admin.webmanifest",
  icons: { icon: "/orn/admin-192.png", apple: "/orn/admin-apple.png" },
  appleWebApp: { capable: true, title: "Panou Naslavcea", statusBarStyle: "default" },
};
export const viewport: Viewport = { themeColor: "#585b4b" };

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <html lang="ro" className={`${serif.variable} ${sans.variable}`}>
      <body className="adm">{children}</body>
    </html>
  );
}
