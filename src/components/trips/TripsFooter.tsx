import type { Dict, Locale } from "@/lib/i18n";

export function TripsFooter({ d, lang }: { d: Dict; lang?: Locale }) {
  return (
    <footer className="band" style={{ paddingBlock: 28 }}>
      <div className="wrap" style={{ display: "flex", flexWrap: "wrap", gap: "6px 24px", justifyContent: "space-between", fontSize: 14 }}>
        <div>© {d.brand} · {d.contact.addressText.replace("\n", ", ")}</div>
        {lang && <a href={`/${lang}/confidentialitate`}>{d.nav.privacy}</a>}
        <div>{d.footer.support}</div>
      </div>
    </footer>
  );
}
