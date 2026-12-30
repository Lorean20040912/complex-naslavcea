import type { Locale } from "@/lib/i18n";

type T = Record<Locale, string>;
const t = (ro: string, ru: string, en: string): T => ({ ro, ru, en });

/** A free photo from Wikimedia Commons: the licence asks us to name the author and the licence. */
export type Credit = { by: string; lic: string; url: string };
export type Place = {
  slug: string;
  area: string;
  title: T;
  text: T;
  img?: { src: string; alt: T; credit?: Credit };
};

/** Areas, in the order a guest from Naslavcea would meet them. */
export const AREAS: { slug: string; name: T }[] = [
  { slug: "naslavcea", name: t("Naslavcea și împrejurimi", "Наславча и окрестности", "Naslavcea and around") },
  { slug: "meresevca", name: t("Mereșeuca", "Мерешеука", "Mereșeuca") },
  { slug: "lipnic", name: t("Lipnic", "Липник", "Lipnic") },
  { slug: "ocnita", name: t("Ocnița, Sauca și Berezovca", "Окница, Саука и Березовка", "Ocnița, Sauca and Berezovca") },
  { slug: "otaci", name: t("Otaci", "Отачь", "Otaci") },
  { slug: "barnova", name: t("Bîrnova", "Бырнова", "Bîrnova") },
  { slug: "calarasauca", name: t("Călărășeuca", "Кэлэрэшеука", "Călărășeuca") },
];

const C = (by: string, lic: string, file: string): Credit => ({ by, lic, url: `https://commons.wikimedia.org/wiki/File:${file}` });
const P = (name: string) => `/img/locuri/${name}.webp`;

/** The tourist sights of Ocnița district, as the client listed them. Texts written for the site from public sources. */
export const PLACES: Place[] = [
  {
    slug: "inima-nistrului",
    area: "naslavcea",
    title: t("Panorama „Inima Nistrului”", "Панорама «Сердце Днестра»", "The „Heart of the Dniester” viewpoint"),
    text: t(
      "De pe deal se vede insula în formă de inimă din meandrul Nistrului, simbolul satului Naslavcea.",
      "С холма видно остров в форме сердца в излучине Днестра — символ села Наславча.",
      "From the hill you see the heart-shaped island in the bend of the Dniester, the symbol of Naslavcea.",
    ),
    img: { src: "/img/prez-nistru.webp", alt: t("Meandrul Nistrului cu insula în formă de inimă", "Излучина Днестра с островом в форме сердца", "The bend of the Dniester with the heart-shaped island") },
  },
  {
    slug: "33-de-vaduri",
    area: "naslavcea",
    title: t("Rezervația peisagistică „La 33 de vaduri”", "Ландшафтный заповедник «У 33 бродов»", "„La 33 de vaduri” landscape reserve"),
    text: t(
      "Arie protejată din 1998: o vale lungă și verde, prin care pârâul trece de zeci de ori, de unde îi vine și numele.",
      "Охраняемая территория с 1998 года: длинная зелёная долина, которую ручей пересекает десятки раз — отсюда и название.",
      "Protected since 1998: a long green valley crossed by its stream dozens of times, which gave it its name.",
    ),
    img: {
      src: P("33-de-vaduri"),
      alt: t("Dealuri împădurite în valea „La 33 de vaduri”", "Лесистые холмы в долине «У 33 бродов»", "Wooded hills in the „La 33 de vaduri” valley"),
      credit: C("Gikü", "CC BY-SA 4.0", "MD.OC.Naslavcea_-_La_33_de_Vaduri_-_jun_2018_-_01.jpg"),
    },
  },
  {
    slug: "canionul-naslavcei",
    area: "naslavcea",
    title: t("Canionul Naslavcei", "Каньон Наславчи", "The Naslavcea Canyon"),
    text: t(
      "Pereți albi de piatră și nisip, sculptați de ape de-a lungul vremii, chiar lângă sat.",
      "Белые стены из камня и песка, веками вырезанные водой, совсем рядом с селом.",
      "White walls of stone and sand, carved by water over the ages, right next to the village.",
    ),
    img: {
      src: P("canionul-naslavcei"),
      alt: t("Pante albe de piatră și iarbă verde lângă Naslavcea", "Белые каменные склоны и зелёная трава у Наславчи", "White stone slopes and green grass near Naslavcea"),
      credit: C("Alex Prodan md", "CC BY-SA 4.0", "Formatiuni_geologice_langa_Naslavcea_Ocnita_(08).jpg"),
    },
  },
  {
    slug: "rapa-lui-carp",
    area: "naslavcea",
    title: t("Râpa lui Carp (Carpov Iar)", "Овраг Карпа (Карпов Яр)", "Carp's Ravine (Carpov Iar)"),
    text: t(
      "O râpă adâncă și sălbatică, cu stânci acoperite de mușchi și o potecă prin pădure.",
      "Глубокий дикий овраг со скалами, покрытыми мхом, и тропой через лес.",
      "A deep, wild ravine with moss-covered rocks and a path through the woods.",
    ),
    img: {
      src: P("rapa-lui-carp"),
      alt: t("Stânci cu mușchi și potecă în Râpa lui Carp", "Скалы со мхом и тропа в овраге Карпа", "Mossy rocks and a path in Carp's Ravine"),
      credit: C("Alex Prodan", "CC BY-SA 4.0", "Carpov_Iar_Naslavcea_Ocnita_(1).jpg"),
    },
  },
  {
    slug: "rapa-rudi",
    area: "naslavcea",
    title: t("Râpa Rudi (Rudîi Iar)", "Овраг Руди (Рудый Яр)", "Rudi Ravine (Rudîi Iar)"),
    text: t(
      "Încă o râpă pitorească din preajma Naslavcei, pentru o plimbare în liniște, departe de drumuri.",
      "Ещё один живописный овраг в окрестностях Наславчи — для тихой прогулки вдали от дорог.",
      "Another picturesque ravine near Naslavcea, for a quiet walk away from the roads.",
    ),
  },
  {
    slug: "malurile-nistrului",
    area: "naslavcea",
    title: t("Malurile abrupte ale Nistrului din Lencăuți și Verejeni", "Крутые берега Днестра у Ленкэуць и Вережень", "The steep Dniester banks at Lencăuți and Verejeni"),
    text: t(
      "Maluri înalte de stâncă deasupra Nistrului, de unde se deschide o priveliște largă asupra râului.",
      "Высокие скалистые берега над Днестром с широким видом на реку.",
      "High rocky banks above the Dniester, with a wide view over the river.",
    ),
    img: {
      src: P("malurile-nistrului"),
      alt: t("Mal de stâncă toamna, deasupra Nistrului", "Скалистый берег осенью над Днестром", "A rocky bank in autumn above the Dniester"),
      credit: C("Alex Prodan", "CC BY-SA 4.0", "Malul_abrupt_al_Nistrului_Naslavcea-Verejeni_Ocnita_(5).jpg"),
    },
  },
  {
    slug: "cetatuia-meresevca",
    area: "meresevca",
    title: t("Cetățuia de la Mereșeuca", "Городище у Мерешеуки", "The old fort at Mereșeuca"),
    text: t(
      "Loc istoric pe un deal de lângă sat, unde se mai văd urmele unei vechi fortificații.",
      "Историческое место на холме у села, где ещё видны следы древнего укрепления.",
      "A historic spot on a hill by the village, where traces of an old fortification can still be seen.",
    ),
  },
  {
    slug: "partea-cneazului",
    area: "meresevca",
    title: t("Vâlceaua „Partea Cneazului”", "Долина «Партя Князулуй»", "The „Partea Cneazului” valley"),
    text: t(
      "O vâlcea cu pante abrupte și stânci albe de calcar, de o frumusețe sălbatică.",
      "Долина с крутыми склонами и белыми известняковыми скалами, дикая и красивая.",
      "A valley of steep slopes and white limestone rocks, wild and beautiful.",
    ),
    img: {
      src: P("partea-cneazului"),
      alt: t("Stânci albe de calcar în vâlceaua „Partea Cneazului”", "Белые известняковые скалы в долине «Партя Князулуй»", "White limestone rocks in the „Partea Cneazului” valley"),
      credit: C("Eco FM Moldova", "CC BY-SA 4.0", "MD.OC.Mere%C8%99euca_-_%22Partea_Cneazului%22_valley_-_apr_2018_-_05.jpg"),
    },
  },
  {
    slug: "cascada-meresevca",
    area: "meresevca",
    title: t("Cascada din Mereșeuca", "Водопад в Мерешеуке", "The Mereșeuca waterfall"),
    text: t(
      "O cădere de apă ascunsă între dealurile satului, cea mai frumoasă primăvara, când apele sunt mari.",
      "Водопад, спрятанный среди холмов села; красивее всего весной, в половодье.",
      "A waterfall hidden among the village hills, at its best in spring when the water is high.",
    ),
  },
  {
    slug: "fantana-cadanei",
    area: "lipnic",
    title: t("Complexul memorial „Fântâna Cadânei”, Lipnic", "Мемориал «Колодец Кадыны», Липник", "The „Fântâna Cadânei” memorial, Lipnic"),
    text: t(
      "Locul unde, după tradiție, oastea lui Ștefan cel Mare și-a potolit setea după bătălia de la Lipnic din 1470.",
      "По преданию, здесь войско Штефана чел Маре утоляло жажду после битвы при Липнике в 1470 году.",
      "By tradition, where Stephen the Great's army quenched its thirst after the Battle of Lipnic in 1470.",
    ),
    img: {
      src: P("fantana-cadanei"),
      alt: t("Fântâna cu cumpănă și troița de la „Fântâna Cadânei”", "Колодец с журавлём и крест у «Колодца Кадыны»", "The sweep well and wayside cross at „Fântâna Cadânei”"),
      credit: C("Kogayonon", "CC BY-SA 4.0", "Fantana_azi.jpg"),
    },
  },
  {
    slug: "clopotul-memoriei",
    area: "lipnic",
    title: t("Monumentul „Clopotul Memoriei”, Lipnic", "Памятник «Колокол памяти», Липник", "The „Bell of Memory” monument, Lipnic"),
    text: t(
      "Ridicat în 2004, la 500 de ani de la moartea lui Ștefan cel Mare, în amintirea victoriei sale asupra tătarilor de la Lipnic.",
      "Установлен в 2004 году, к 500-летию со дня смерти Штефана чел Маре, в память о его победе над татарами при Липнике.",
      "Raised in 2004, 500 years after Stephen the Great's death, to remember his victory over the Tatars at Lipnic.",
    ),
  },
  {
    slug: "padurea-domneasca",
    area: "lipnic",
    title: t("Pădurea Domnească de la Lipnic", "Господарский лес у Липника", "The Princely Forest of Lipnic"),
    text: t(
      "Pădurea unde, în 1470, Ștefan cel Mare a zdrobit oastea tătară; aici au loc serbări în amintirea domnitorului.",
      "Лес, где в 1470 году Штефан чел Маре разбил татарское войско; здесь проходят праздники в его память.",
      "The forest where Stephen the Great crushed the Tatar army in 1470; festivities in his memory are held here.",
    ),
  },
  {
    slug: "biserica-lipnic",
    area: "lipnic",
    title: t("Biserica din piatră de la Lipnic", "Каменная церковь в Липнике", "The stone church of Lipnic"),
    text: t(
      "Biserica veche din piatră a satului, monument de arhitectură.",
      "Старинная каменная церковь села — памятник архитектуры.",
      "The village's old stone church, a listed architectural monument.",
    ),
    img: {
      src: P("biserica-lipnic"),
      alt: t("Biserica de piatră „Sf. Arhanghel Mihail” din Lipnic", "Каменная церковь Св. Архангела Михаила в Липнике", "The stone church of St Michael in Lipnic"),
      credit: C("Agenția de Inspectare și Restaurare a Monumentelor", "CC BY-SA 4.0", "AIRM_-_Lipnic,_Ocnița_-_aprilie_2011_-_416110755080350.jpg"),
    },
  },
  {
    slug: "casa-muzeu-stamati",
    area: "ocnita",
    title: t("Casa-muzeu „Constantin Stamati”, Ocnița", "Дом-музей Константина Стамати, Окница", "The Constantin Stamati House Museum, Ocnița"),
    text: t(
      "Conacul poetului Constantin Stamati, muzeu din 1986; în mai aici are loc festivalul „Stamatiana”. Deschis marți–sâmbătă, 10–18.",
      "Усадьба поэта Константина Стамати, музей с 1986 года; в мае здесь проходит фестиваль «Стаматиана». Открыт со вторника по субботу, 10–18.",
      "The manor of poet Constantin Stamati, a museum since 1986, home of the „Stamatiana” festival in May. Open Tuesday–Saturday, 10–18.",
    ),
    img: {
      src: P("casa-muzeu-stamati"),
      alt: t("Poarta de lemn sculptat și tăblița Casei-muzeu „Constantin Stamati”", "Резные деревянные ворота и табличка дома-музея Стамати", "The carved wooden gate and sign of the Stamati House Museum"),
      credit: C("Gikü", "CC0", "MD.OC.Ocni%C8%9Ba_-_conacul_scriitorului_C._Stamati_-_apr_2024_-_05.jpg"),
    },
  },
  {
    slug: "gara-ocnita",
    area: "ocnita",
    title: t("Gara feroviară istorică din Ocnița", "Исторический вокзал Окницы", "The historic railway station of Ocnița"),
    text: t(
      "Clădirea veche din cărămidă roșie a nodului de cale ferată, alături de o locomotivă-monument.",
      "Старое здание из красного кирпича железнодорожного узла и паровоз-памятник рядом.",
      "The old red-brick building of the railway junction, with a monument locomotive nearby.",
    ),
    img: {
      src: P("gara-ocnita"),
      alt: t("Clădirea din cărămidă roșie a gării Ocnița, iarna", "Здание вокзала Окницы из красного кирпича зимой", "The red-brick Ocnița station building in winter"),
      credit: C("Gikü", "CC0", "MD.OC.OC_-_Complexul_de_cl%C4%83diri_ale_nodului_de_cale_ferat%C4%83_cu_or%C4%83%C8%99elul_feroviarilor_-_jan_2017_-_01.jpg"),
    },
  },
  {
    slug: "biserica-sauca",
    area: "ocnita",
    title: t("Biserica de lemn din Sauca", "Деревянная церковь в Сауке", "The wooden church of Sauca"),
    text: t(
      "Biserica veche de lemn „Sf. Nicolae”, una dintre puținele de acest fel păstrate în nordul Moldovei.",
      "Старинная деревянная церковь Святого Николая, одна из немногих сохранившихся на севере Молдовы.",
      "The old wooden church of St Nicholas, one of the few of its kind left in northern Moldova.",
    ),
    img: {
      src: P("biserica-sauca"),
      alt: t("Biserica de lemn „Sf. Nicolae” din Sauca, vopsită în albastru", "Деревянная церковь Св. Николая в Сауке, окрашенная в синий", "The blue wooden church of St Nicholas in Sauca"),
      credit: C("Agenția de Inspectare și Restaurare a Monumentelor", "CC BY-SA 4.0", "AIRM_-_Biserica_de_lemn_Sfântul_Nicolae_din_Sauca,_Ocnița_-_2010_-_382404721784287.jpg"),
    },
  },
  {
    slug: "stalpul-leahului",
    area: "ocnita",
    title: t("Monumentul „Stâlpul Leahului”, Berezovca", "Памятник «Столб ляха», Березовка", "The „Pole's Pillar” monument, Berezovca"),
    text: t(
      "Obelisc de piatră de 7 m, cu cruce de fier, pe locul unde a căzut hatmanul polonez Stanisław Żółkiewski în 1620.",
      "Каменный обелиск высотой 7 м с железным крестом на месте гибели польского гетмана Станислава Жолкевского в 1620 году.",
      "A 7 m stone obelisk with an iron cross where Polish hetman Stanisław Żółkiewski fell in 1620.",
    ),
  },
  {
    slug: "cimitirul-evreiesc",
    area: "otaci",
    title: t("Cimitirul evreiesc istoric Otaci–Vălcineț", "Историческое еврейское кладбище Отачь–Вэлчинец", "The historic Jewish cemetery of Otaci–Vălcineț"),
    text: t(
      "Cimitirul vechii comunități evreiești din Otaci, cu pietre funerare vechi și un memorial al celor dispăruți.",
      "Кладбище старой еврейской общины Отачь со старинными надгробиями и мемориалом погибшим.",
      "The cemetery of Otaci's old Jewish community, with old gravestones and a memorial to those lost.",
    ),
    img: {
      src: P("cimitirul-evreiesc"),
      alt: t("Placa memorială a comunității evreiești din Otaci", "Мемориальная доска еврейской общины Отачь", "The memorial plaque of the Jewish community of Otaci"),
      credit: C("David Shay (דוד שי)", "CC BY-SA 4.0", "Ataki_holocaust_memorial.jpg"),
    },
  },
  {
    slug: "monument-gorceacov",
    area: "otaci",
    title: t("Monumentul funerar al prințesei Elena Gorceacov-Cantacuzino", "Надгробие княгини Елены Горчаковой-Кантакузино", "The tomb of Princess Elena Gorceacov-Cantacuzino"),
    text: t(
      "Monument din 1854, în curtea bisericii „Sf. Nicolae” din Otaci; prințesa a fost o cunoștință a lui A. S. Pușkin.",
      "Памятник 1854 года во дворе церкви Святого Николая в Отачь; княгиня была знакома с А. С. Пушкиным.",
      "An 1854 monument in the yard of St Nicholas church in Otaci; the princess was an acquaintance of Pushkin.",
    ),
    img: {
      src: P("monument-gorceacov"),
      alt: t("Monumentul funerar din curtea bisericii „Sf. Nicolae” din Otaci", "Надгробие во дворе церкви Святого Николая в Отачь", "The tomb in the yard of St Nicholas church, Otaci"),
      credit: C("Gikü", "CC0", "MD.OC.Otaci_-_Monument_funerar_lui_E._M._Gorceacov_(Cantacuzino)_-_sep_2022_-_03.jpg"),
    },
  },
  {
    slug: "patrimoniul-rom",
    area: "otaci",
    title: t("Patrimoniul cultural și arhitectural rom din Otaci", "Культурное и архитектурное наследие ромов в Отачь", "The Roma cultural and architectural heritage of Otaci"),
    text: t(
      "Cartierele „Deal”, „Satul regesc”, „Centru” și „după Pod”, cu case mari și bogat ornamentate, unice în Moldova.",
      "Кварталы «Дял», «Сатул реджеск», «Центр» и «за мостом» с большими богато украшенными домами, уникальными для Молдовы.",
      "The „Deal”, „Satul regesc”, „Centru” and „după Pod” quarters, with large, richly decorated houses unique in Moldova.",
    ),
    img: {
      src: P("patrimoniul-rom"),
      alt: t("Case mari cu acoperișuri ornamentate în Otaci", "Большие дома с украшенными крышами в Отачь", "Large houses with decorated roofs in Otaci"),
      credit: C("Bertramz", "CC BY-SA 3.0", "Otaci,center1.jpg"),
    },
  },
  {
    slug: "mesterii-fierari",
    area: "otaci",
    title: t("Meșterii fierari din Otaci", "Мастера-кузнецы Отачь", "The blacksmiths of Otaci"),
    text: t(
      "Meșteri care păstrează fierăria tradițională: porți, garduri și ornamente lucrate de mână.",
      "Мастера, хранящие традиционное кузнечное ремесло: ворота, ограды и украшения ручной работы.",
      "Craftsmen who keep traditional ironwork alive: hand-made gates, fences and ornaments.",
    ),
  },
  {
    slug: "panorama-otaci",
    area: "otaci",
    title: t("Panorama din Otaci", "Панорама Отачь", "The Otaci viewpoint"),
    text: t(
      "De pe dealurile orașului se văd Nistrul și, vizavi, orașul ucrainean Moghilău.",
      "С холмов города видны Днестр и напротив — украинский Могилёв-Подольский.",
      "From the town's hills you see the Dniester and, across it, the Ukrainian town of Mohyliv-Podilskyi.",
    ),
    img: {
      src: P("panorama-otaci"),
      alt: t("Valea Nistrului văzută de pe dealul de lângă Otaci", "Долина Днестра с холма у Отачь", "The Dniester valley seen from a hill by Otaci"),
      credit: C("Zserghei", "domeniu public", "Dnestr_near_Otaci_and_Calaraseuca.jpg"),
    },
  },
  {
    slug: "pastravaria-barnova",
    area: "barnova",
    title: t("Păstrăvăria din Bîrnova", "Форелевое хозяйство в Бырнове", "The Bîrnova trout farm"),
    text: t(
      "Bazine cu păstrăvi alimentate de izvoare reci, unde puteți vedea cum crește peștele.",
      "Пруды с форелью, питаемые холодными родниками, где можно увидеть, как растёт рыба.",
      "Trout pools fed by cold springs, where you can see how the fish are raised.",
    ),
  },
  {
    slug: "cariera-barnova",
    area: "barnova",
    title: t("Cariera de nisip cuarțos din Bîrnova", "Карьер кварцевого песка в Бырнове", "The Bîrnova quartz sand quarry"),
    text: t(
      "Pante de nisip alb de cuarț, un peisaj neobișnuit, aproape ca un mic deșert.",
      "Склоны белого кварцевого песка — необычный пейзаж, почти как маленькая пустыня.",
      "Slopes of white quartz sand: an unusual landscape, almost a small desert.",
    ),
  },
  {
    slug: "conacul-apicol",
    area: "barnova",
    title: t("Conacul Apicol Bîrnova", "Пасечная усадьба в Бырнове", "The Bîrnova beekeeping manor"),
    text: t(
      "Un loc dedicat albinăritului, unde aflați despre viața albinelor și gustați mierea locală.",
      "Место, посвящённое пчеловодству: о жизни пчёл и дегустация местного мёда.",
      "A place devoted to beekeeping, where you learn about bees and taste local honey.",
    ),
  },
  {
    slug: "manastirea-calarasauca",
    area: "calarasauca",
    title: t("Mănăstirea Călărășeuca", "Монастырь Кэлэрэшеука", "Călărășeuca Monastery"),
    text: t(
      "Mănăstire de maici „Adormirea Maicii Domnului”, monument din secolul al XVII-lea, între stâncile de pe malul Nistrului.",
      "Женский монастырь Успения Богородицы, памятник XVII века среди скал на берегу Днестра.",
      "The Dormition convent, a 17th-century monument among the rocks on the Dniester bank.",
    ),
    img: {
      src: P("manastirea-calarasauca"),
      alt: t("Turlele albastre ale mănăstirii între dealurile împădurite", "Синие купола монастыря среди лесистых холмов", "The blue domes of the monastery among wooded hills"),
      credit: C("Alex Prodan md", "CC BY-SA 4.0", "Manastirea_Calarasauca_Ocnita.jpg"),
    },
  },
  {
    slug: "rezervatia-calarasauca",
    area: "calarasauca",
    title: t("Rezervația peisagistică Călărășeuca", "Ландшафтный заповедник Кэлэрэшеука", "Călărășeuca landscape reserve"),
    text: t(
      "Un defileu cu stânci, păduri și izvoare de-a lungul Nistrului, arie naturală protejată.",
      "Ущелье со скалами, лесами и родниками вдоль Днестра, охраняемая природная территория.",
      "A gorge of rocks, woods and springs along the Dniester, a protected natural area.",
    ),
    img: {
      src: P("rezervatia-calarasauca"),
      alt: t("Scară albă de piatră prin pădurea din defileu", "Белая каменная лестница в лесу ущелья", "A white stone stairway through the woods of the gorge"),
      credit: C("Alex Prodan md", "CC BY-SA 4.0", "Defileul_Calarasauca_Ocnita_(1).jpg"),
    },
  },
];

/** The few shown on the home page; all of them are on /locuri. */
export const FEATURED = ["inima-nistrului", "33-de-vaduri", "canionul-naslavcei", "malurile-nistrului", "fantana-cadanei", "casa-muzeu-stamati"];
