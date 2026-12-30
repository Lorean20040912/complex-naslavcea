import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Cormorant_Garamond, Nunito_Sans } from "next/font/google";
import { getDict, hasLocale, locales } from "@/lib/i18n";
import "../globals.css";

// A classic serif like the one in the logo; it has Cyrillic, so the Russian headings keep the same look.
const serif = Cormorant_Garamond({ subsets: ["latin", "latin-ext", "cyrillic"], weight: ["400", "500", "600", "700"], variable: "--font-serif" });
const sans = Nunito_Sans({ subsets: ["latin", "latin-ext", "cyrillic"], weight: ["300", "400", "600", "800"], variable: "--font-sans" });

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const d = getDict(lang);
  return {
    icons: { icon: "/logo-mark.png" },
    metadataBase: new URL(process.env.SITE_URL ?? "https://visit-naslavcea.md"),
    title: d.meta.title,
    description: d.meta.description,
    alternates: { languages: Object.fromEntries(locales.map((l) => [l, `/${l}`])) },
    openGraph: { title: d.meta.title, description: d.meta.description, images: ["/img/prez-nistru.webp"], type: "website" },
  };
}

export default async function LangLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return (
    <html lang={lang} data-scroll-behavior="smooth" className={`${serif.variable} ${sans.variable}`}>
      <body>{children}</body>
    </html>
  );
}
