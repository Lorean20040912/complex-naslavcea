import { fill, type Dict, type Locale } from "@/lib/i18n";
import { HOUSES, SERVICES } from "@/lib/content";
import { PLACES } from "@/lib/places";
import { Nav, type MenuItem } from "./Nav";

type Props = { lang: Locale; d: Dict; home?: boolean; path?: string; book?: boolean; property?: string; over?: boolean };

/** The site's top bar. Here (on the server) it gathers the submenus, so the browser gets only the names and links. */
export function Header(props: Props) {
  const { lang, d, home = true } = props;
  const at = (hash: string) => (home ? hash : `/${lang}${hash}`);
  const menu: MenuItem[] = [
    { href: at("#despre"), label: d.nav.about },
    {
      href: at("#cazare"),
      label: d.nav.houses,
      sub: [{ href: at("#cazare"), label: d.nav.allHouses }, ...HOUSES.map((h) => ({ href: `/${lang}/cazare/${h.slug}`, label: h.name }))],
    },
    {
      href: at("#servicii"),
      label: d.nav.services,
      sub: [{ href: at("#servicii"), label: d.services.all }, ...SERVICES.map((s) => ({ href: `/${lang}/servicii/${s.slug}`, label: s.title[lang] }))],
    },
    {
      href: at("#locuri"),
      label: d.nav.places,
      sub: [
        { href: at("#locuri"), label: d.places.title },
        { href: `/${lang}/locuri`, label: fill(d.places.all, { n: PLACES.length }) },
      ],
    },
    { href: at("#galerie"), label: d.nav.gallery },
    { href: at("#diverse"), label: d.nav.misc },
    { href: at("#contact"), label: d.nav.contact },
  ];
  return <Nav {...props} menu={menu} />;
}
