import type { Dict, Locale } from "@/lib/i18n";

export function TripsFooter({ d, lang }: { d: Dict; lang?: Locale }) {
  return (
    <footer className="tfoot">
      <div className="wrap">
        <div>© {d.brand} · {d.contact.addressText.replace("\n", ", ")}</div>
        {lang && <a href={`/${lang}/confidentialitate`}>{d.nav.privacy}</a>}
        <div>{d.footer.support}</div>
      </div>
    </footer>
  );
}
