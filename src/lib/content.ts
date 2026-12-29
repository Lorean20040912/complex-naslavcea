/**
 * Texts of the complex that the host does not edit from the panel: the four guesthouses, the services,
 * places to visit, recommendations and partners. Taken from the client's concept, the article
 * "Naslavcea – departe de birou, mai aproape de echipă" and the text of the Facebook page.
 * Rooms, prices and room photos live in the database (admin panel).
 */
import type { Locale } from "./i18n";

export type T = Record<Locale, string>;
export type TList = Record<Locale, string[]>;
export type Pic = { src: string; alt: T };

const t = (ro: string, ru: string, en: string): T => ({ ro, ru, en });
const pic = (src: string, ro: string, ru: string, en: string): Pic => ({ src: `/img/${src}.webp`, alt: t(ro, ru, en) });

export type House = {
  slug: string;
  n: number;
  name: string;
  motto: T;
  intro: T;
  more?: T;
  cover: Pic;
  facilities: TList;
  photos: Pic[];
};

export const HOUSES: House[] = [
  {
    slug: "beciul-din-stanca",
    n: 1,
    name: "La Beciul din Stâncă",
    motto: t("ospitalitate și tradiții", "гостеприимство и традиции", "hospitality and tradition"),
    intro: t(
      "O gospodărie cu un beci săpat în stâncă, un cuptor tradițional cu lejancă, terasă și saună. Un loc potrivit pentru seri petrecute împreună, conversații fără grabă și reconectare cu atmosfera satului de odinioară.",
      "Усадьба с погребом, выдолбленным в скале, традиционной печью-лежанкой, террасой и сауной. Место для вечеров вместе, неспешных разговоров и возвращения к атмосфере старого села.",
      "A homestead with a cellar dug into the rock, a traditional stove-bed, a terrace and a sauna. A place for evenings together, unhurried conversations and the feel of the village of old.",
    ),
    more: t(
      "Diminețile încep cu ciripitul păsărilor, aerul curat îți limpezește gândurile, iar priveliștile te invită să redescoperi frumusețea lucrurilor simple.",
      "Утро начинается с птичьего пения, чистый воздух проясняет мысли, а виды зовут заново открыть красоту простых вещей.",
      "Mornings begin with birdsong, the clean air clears your mind, and the views invite you to rediscover the beauty of simple things.",
    ),
    cover: pic("p1-casa", "Casa pensiunii La Beciul din Stâncă, cu liliac înflorit în față", "Дом пансиона La Beciul din Stâncă с цветущей сиренью", "The La Beciul din Stâncă house, with lilac in bloom in front"),
    facilities: {
      ro: ["Terasă pentru ospăț", "Bucătărie comună interioară", "Baie în curte: duș, boiler, WC, mașină de spălat", "Saună", "Beciul din stâncă", "Zonă de gătit în aer liber", "Grătar în aer liber", "Zonă de camping pentru 10 corturi", "Ogradă amenajată cu mobilier"],
      ru: ["Терраса для застолий", "Общая кухня в доме", "Санузел во дворе: душ, бойлер, WC, стиральная машина", "Сауна", "Погреб в скале", "Зона для готовки под открытым небом", "Мангал под открытым небом", "Кемпинг на 10 палаток", "Обустроенный двор с мебелью"],
      en: ["Terrace for feasts", "Shared indoor kitchen", "Bathroom in the yard: shower, boiler, WC, washing machine", "Sauna", "The cellar in the rock", "Outdoor cooking area", "Outdoor barbecue", "Camping area for 10 tents", "Furnished yard"],
    },
    photos: [
      pic("p1-pridvor", "Pridvorul cu ferestre cu dantelă și gard de lemn", "Крыльцо с кружевными занавесками и деревянным забором", "The porch, with lace curtains and a wooden fence"),
      pic("p1-terasa", "Terasa acoperită, cu masa lungă pentru ospăț", "Крытая терраса с длинным столом для застолий", "The covered terrace, with the long feast table"),
      pic("p1-ograda", "Masă cu față de masă albă și flori în ogradă", "Стол с белой скатертью и цветами во дворе", "A table with a white cloth and flowers in the yard"),
      pic("p1-casa-mare", "„Casa mare”: odaia de oaspeți cu scoarțe și masă cu dantelă", "«Каса маре» — гостевая комната с коврами и кружевной скатертью", "The „casa mare”, the best room, with rugs and a lace-covered table"),
      pic("p1-casa-mare-2", "Masa cu ulcele de lut sub scoarța cu trandafiri", "Стол с глиняными кружками под ковром с розами", "A table with clay mugs under the rose-patterned rug"),
      pic("p1-odaie", "Scoarță cu păsări și trandafiri deasupra laviței", "Ковёр с птицами и розами над лавкой", "A rug with birds and roses above the bench"),
      pic("p1-odaie-2", "Odaie cu laviță, dulap de lemn și ștergare", "Комната с лавкой, деревянным шкафом и рушниками", "A room with a bench, a wooden cupboard and embroidered towels"),
      pic("p1-bucatarie", "Bucătăria comună, cu blide de lut pe poliță", "Общая кухня с глиняной посудой на полке", "The shared kitchen, with clay dishes on the shelf"),
      pic("p1-sauna", "Sauna din lemn", "Деревянная сауна", "The wooden sauna"),
      pic("p1-gatit", "Vatra de foc și șopronul cu grătar din ogradă", "Костровище и навес с мангалом во дворе", "The fire pit and the barbecue shelter in the yard"),
      pic("p1-beci-1", "Beciul săpat în stâncă, cu butoi și laviță", "Погреб в скале с бочкой и лавкой", "The cellar dug into the rock, with a barrel and a bench"),
      pic("p1-beci-2", "Culoarul de piatră care duce în beci", "Каменный коридор, ведущий в погреб", "The stone passage leading into the cellar"),
      pic("p1-beci-3", "Ușa de lemn a beciului din stâncă", "Деревянная дверь погреба в скале", "The wooden door of the rock cellar"),
      pic("p1-beci-4", "Rafturi cu oale de lut în beci", "Полки с глиняными горшками в погребе", "Shelves with clay pots in the cellar"),
      pic("p1-beci-decor", "Păpuși în costume populare, într-o firidă de piatră", "Куклы в народных костюмах в каменной нише", "Dolls in folk costume in a stone niche"),
    ],
  },
  {
    slug: "casa-cu-paine-si-sare",
    n: 2,
    name: "Casa cu Pâine și Sare",
    motto: t("gustul ospitalității", "вкус гостеприимства", "the taste of hospitality"),
    intro: t(
      "Aici gastronomia tradițională se îmbină cu relaxarea. Beciul amenajat pentru degustări, terasa cu vedere spre Nistru, spațiile pentru întâlniri și evenimente și camera salină cu sare de Himalaya completează experiența.",
      "Здесь традиционная кухня сочетается с отдыхом. Погреб для дегустаций, терраса с видом на Днестр, залы для встреч и мероприятий и соляная комната с гималайской солью дополняют впечатления.",
      "Here traditional food meets rest. The cellar set up for tastings, the terrace overlooking the Dniester, the rooms for meetings and events and the Himalayan salt room complete the stay.",
    ),
    cover: pic("s-degust-1", "Beciul de la Nord, cu rafturi pline de borcane de casă", "Северный погреб с полками, полными домашних банок", "The North Cellar, with shelves full of home-made jars"),
    facilities: {
      ro: ["Sala de banchet „Casa Mare”, 40 de locuri", "Sala de banchet „Casa Mică”, 20 de locuri", "Sala de conferințe", "Beciul de la Nord", "Salină", "Terasă", "Ogradă amenajată cu mobilier de grădină"],
      ru: ["Банкетный зал «Каса Маре», 40 мест", "Банкетный зал «Каса Микэ», 20 мест", "Конференц-зал", "Северный погреб", "Соляная комната", "Терраса", "Двор с садовой мебелью"],
      en: ["„Casa Mare” banquet hall, 40 seats", "„Casa Mică” banquet hall, 20 seats", "Conference room", "The North Cellar", "Salt room", "Terrace", "Yard with garden furniture"],
    },
    photos: [
      pic("s-degust-3", "Beciul de la Nord: masa de degustare și scara cu covor", "Северный погреб: дегустационный стол и лестница с ковром", "The North Cellar: the tasting table and the carpeted stairs"),
      pic("s-mica-1", "Sala „Casa Mică”, cu acoperiș de stuf și masă cu pâine și flori", "Зал «Каса Микэ» с камышовой крышей и столом с хлебом и цветами", "The „Casa Mică” hall, with a reed roof and a table with bread and flowers"),
      pic("s-salina-2", "Camera salină, cu șezlonguri de lemn și perete de sare", "Соляная комната с деревянными шезлонгами и стеной из соли", "The salt room, with wooden loungers and a salt wall"),
      pic("s-mare-1", "Sala „Casa Mare”, cu ștergare și bănci de lemn", "Зал «Каса Маре» с рушниками и деревянными скамьями", "The „Casa Mare” hall, with embroidered towels and wooden benches"),
      pic("s-mica-3", "Cuptorul de lut din sala „Casa Mică”", "Глиняная печь в зале «Каса Микэ»", "The clay oven in the „Casa Mică” hall"),
      pic("s-conf", "Sala de conferințe, cu scaune roșii", "Конференц-зал с красными стульями", "The conference room, with red chairs"),
      pic("p2-lavita", "Perne brodate pe o laviță vopsită", "Вышитые подушки на крашеной лавке", "Embroidered pillows on a painted bench"),
    ],
  },
  {
    slug: "intre-ape-si-cer",
    n: 3,
    name: "Între Ape și Cer",
    motto: t("privilegiul panoramei", "привилегия панорамы", "the privilege of the view"),
    intro: t(
      "Un foișor cu vedere spre Nistru, o gospodărie tradițională și o mansardă amenajată pentru cazare vă dau prilejul să trăiți altfel diminețile și serile la Naslavcea. Un loc în care vă schimbați ritmul, vă bucurați de natură și redescoperiți plăcerea timpului petrecut împreună.",
      "Беседка с видом на Днестр, традиционная усадьба и мансарда для ночлега позволяют иначе прожить утро и вечер в Наславче. Место, где меняется ритм, радует природа и снова ценишь время, проведённое вместе.",
      "A gazebo overlooking the Dniester, a traditional homestead and an attic set up for guests let you live mornings and evenings in Naslavcea differently. A place to change pace, enjoy nature and rediscover time spent together.",
    ),
    cover: pic("p3-casa", "Casa albastră a pensiunii Între Ape și Cer, cu prispă și scoarțe", "Голубой дом пансиона Între Ape și Cer с завалинкой и коврами", "The blue house of Între Ape și Cer, with its porch and rugs"),
    facilities: {
      ro: ["Bucătărie comună interioară", "Ospătărie comună interioară", "Zonă de gătit în aer liber", "Grătar în aer liber", "Foișor panoramic cu 40 de locuri, cu vedere spre Nistru", "Mese în aer liber", "Zone de relaxare", "Teren de joacă pentru copii", "Ogradă-parc"],
      ru: ["Общая кухня в доме", "Общая столовая в доме", "Зона для готовки под открытым небом", "Мангал под открытым небом", "Панорамная беседка на 40 мест с видом на Днестр", "Столы под открытым небом", "Зоны отдыха", "Детская площадка", "Двор-парк"],
      en: ["Shared indoor kitchen", "Shared indoor dining room", "Outdoor cooking area", "Outdoor barbecue", "Panoramic gazebo for 40, overlooking the Dniester", "Outdoor tables", "Places to relax", "Children's playground", "Park-like yard"],
    },
    photos: [
      pic("s-foisor-1", "Nistrul văzut din foișor, printre perdele albe", "Днестр из беседки, между белыми занавесками", "The Dniester seen from the gazebo, between white curtains"),
      pic("p3-pridvor", "Prispa cu fotolii îmbrăcate în scoarțe", "Завалинка с креслами, покрытыми коврами", "The porch with armchairs draped in rugs"),
      pic("p3-casa-2", "Casa albastră cu prispă și gard alb", "Голубой дом с крыльцом и белым забором", "The blue house with its porch and white fence"),
      pic("p3-alee-seara", "Aleea luminată seara, pe panta dealului", "Освещённая вечером дорожка на склоне", "The path lit up in the evening, on the hillside"),
      pic("p3-casuta-seara", "Căsuța de piatră și ghirlanda de lumini, la apus", "Каменный домик и гирлянда огней на закате", "The stone cottage and string lights at sunset"),
      pic("p3-leagan", "Leagănul cu două scaune-cuib, sub ghirlande", "Качели с двумя креслами-гнёздами под гирляндами", "The swing with two nest chairs under string lights"),
      pic("p3-hamac", "Hamac lângă peretele albastru al casei", "Гамак у голубой стены дома", "A hammock by the blue wall of the house"),
      pic("p3-mese", "Mese de lemn în livadă", "Деревянные столы в саду", "Wooden tables in the orchard"),
      pic("p3-mese-deal", "Mese în aer liber pe marginea dealului", "Столы под открытым небом на краю холма", "Outdoor tables on the edge of the hill"),
      pic("p3-alee", "Aleea pavată spre căsuța de piatră", "Мощёная дорожка к каменному домику", "The paved path to the stone cottage"),
      pic("p3-casa-piatra", "Căsuța de piatră cu bucătăria și ospătăria", "Каменный домик с кухней и столовой", "The stone cottage with the kitchen and dining room"),
      pic("p3-ospatarie", "Ospătăria, cu masa lungă și vase de lut", "Столовая с длинным столом и глиняной посудой", "The dining room, with the long table and clay dishes"),
      pic("p3-ospatarie-2", "Ospătăria luminoasă, cu ștergare pe pereți", "Светлая столовая с рушниками на стенах", "The bright dining room, with towels on the walls"),
      pic("p3-bucatarie", "Bucătăria comună, cu perete de piatră", "Общая кухня с каменной стеной", "The shared kitchen, with a stone wall"),
      pic("p3-gatit", "Zona de gătit în aer liber, cu cuptor de piatră", "Зона для готовки с каменной печью", "The outdoor cooking area, with a stone oven"),
    ],
  },
  {
    slug: "bobul-de-aur",
    n: 4,
    name: "Bobul de Aur",
    motto: t("experiențe care ne aduc împreună", "впечатления, которые объединяют", "experiences that bring us together"),
    intro: t(
      "Cuptorul țărănesc, atelierul gastronomic „Soarele pe masă” și atelierele de creație fac din Bobul de Aur locul potrivit pentru team building: colaborarea vine firesc, prin lucruri făcute cu mâinile și voie bună.",
      "Крестьянская печь, гастрономическая мастерская «Солнце на столе» и творческие мастерские делают Bobul de Aur местом для тимбилдинга: совместная работа рождается сама, через дело руками и хорошее настроение.",
      "The peasant oven, the „Sun on the Table” cooking workshop and the craft workshops make Bobul de Aur the place for team building: working together comes naturally, through hands-on activities and good spirits.",
    ),
    more: t(
      "Ce-ar fi să schimbați pentru câteva ore rolurile din echipă? Directorul pregătește aluatul, contabilul modelează lutul, iar colegii organizează o competiție gastronomică.",
      "А что если на пару часов поменяться ролями? Директор месит тесто, бухгалтер лепит из глины, а коллеги устраивают кулинарное соревнование.",
      "Why not swap roles for a few hours? The director kneads the dough, the accountant shapes the clay, and the team holds a cooking contest.",
    ),
    cover: pic("p4-casa", "Intrarea casei Bobul de Aur, cu treptele și prispa verde", "Вход в дом Bobul de Aur со ступенями и зелёным крыльцом", "The entrance of Bobul de Aur, with the steps and the green porch"),
    facilities: {
      ro: ["Verandă-ospătărie", "Cuptor țărănesc", "Atelierul gastronomic „Soarele pe masă”", "Ateliere de creație"],
      ru: ["Веранда-столовая", "Крестьянская печь", "Гастрономическая мастерская «Солнце на столе»", "Творческие мастерские"],
      en: ["Veranda dining room", "Peasant oven", "„Sun on the Table” cooking workshop", "Craft workshops"],
    },
    photos: [
      pic("p4-camera-1", "Camera nr. 1, cu paturi de o persoană", "Комната № 1 с односпальными кроватями", "Room 1, with single beds"),
      pic("p4-camera-2", "Camera nr. 2, lângă hornul din cărămidă", "Комната № 2 у кирпичного дымохода", "Room 2, by the brick chimney"),
    ],
  },
];

export type Service = {
  slug: string;
  title: T;
  short: T;
  text: T[];
  facts?: TList;
  cover: Pic;
  photos: Pic[];
  /** Where it is: the guesthouse slug. */
  at?: string;
  /** Booked online like a room (camping); the others are asked for by phone or email. */
  unit?: string;
};

export const SERVICES: Service[] = [
  {
    slug: "sali-de-banchet",
    title: t("Săli de banchet", "Банкетные залы", "Banquet halls"),
    short: t("Sala „Casa Mare” pentru 40 de oaspeți și sala „Casa Mică” pentru 20", "Зал «Каса Маре» на 40 гостей и зал «Каса Микэ» на 20", "„Casa Mare” for 40 guests and „Casa Mică” for 20"),
    at: "casa-cu-paine-si-sare",
    text: [
      t(
        "Două săli în stil tradițional, pentru aniversări, reuniuni de familie și sărbători de companie. Gazdele pregătesc meniuri de banchet: plăcinte, turte cu mac, baba albă și baba neagră, platouri rustice și ceaiuri din plante.",
        "Два зала в традиционном стиле для юбилеев, семейных встреч и корпоративных праздников. Хозяева готовят банкетные меню: плацинды, лепёшки с маком, белую и чёрную бабу, деревенские закуски и травяные чаи.",
        "Two halls in traditional style, for anniversaries, family reunions and company celebrations. The hosts prepare banquet menus: plăcinte pies, poppy-seed flatbreads, „baba albă” and „baba neagră”, rustic platters and herbal teas.",
      ),
      t(
        "La cerere se pot organiza seri culturale cu tarafuri, ansambluri vocale și instrumentale, dansuri populare sau spectacole de teatru.",
        "По запросу можно устроить вечер с народными музыкантами, вокальными и инструментальными ансамблями, народными танцами или спектаклем.",
        "On request, cultural evenings can be arranged with folk bands, vocal and instrumental ensembles, folk dances or theatre.",
      ),
    ],
    facts: {
      ro: ["Sala „Casa Mare”: 40 de locuri", "Sala „Casa Mică”: 20 de locuri", "Meniu de banchet pregătit de gazde"],
      ru: ["Зал «Каса Маре»: 40 мест", "Зал «Каса Микэ»: 20 мест", "Банкетное меню от хозяев"],
      en: ["„Casa Mare” hall: 40 seats", "„Casa Mică” hall: 20 seats", "Banquet menu by the hosts"],
    },
    cover: pic("s-mica-1", "Sala „Casa Mică”, cu acoperiș de stuf și masă cu pâine", "Зал «Каса Микэ» с камышовой крышей и столом с хлебом", "The „Casa Mică” hall, with a reed roof and a table with bread"),
    photos: [
      pic("s-mare-1", "Sala „Casa Mare”, cu ștergare și bănci de lemn", "Зал «Каса Маре» с рушниками и деревянными скамьями", "The „Casa Mare” hall, with embroidered towels and wooden benches"),
      pic("s-mare-2", "Sala „Casa Mare”, cu covor țesut pe mijloc", "Зал «Каса Маре» с тканой дорожкой посередине", "The „Casa Mare” hall, with a woven runner down the middle"),
      pic("s-mare-3", "Colț cu dulap vechi și blide pictate în sala „Casa Mare”", "Уголок со старым шкафом и расписной посудой в зале «Каса Маре»", "A corner with an old cupboard and painted plates in „Casa Mare”"),
      pic("s-mica-2", "Mesele din sala „Casa Mică”, sub acoperișul de stuf", "Столы в зале «Каса Микэ» под камышовой крышей", "The tables of „Casa Mică”, under the reed roof"),
      pic("s-mica-3", "Cuptorul de lut și oalele din sala „Casa Mică”", "Глиняная печь и горшки в зале «Каса Микэ»", "The clay oven and pots in „Casa Mică”"),
      pic("s-mica-4", "Cuptor tradițional alb, cu bucate pe masă", "Белая традиционная печь и угощения на столе", "A white traditional oven, with food on the table"),
      pic("s-meniu-1", "Bucate în oale de lut pictate", "Угощения в расписных глиняных горшках", "Food in painted clay pots"),
      pic("s-meniu-2", "Platou bogat cu legume, carne și plăcinte", "Богатое блюдо с овощами, мясом и плацындами", "A rich platter with vegetables, meat and pies"),
      pic("s-meniu-3", "Plăcinte și brânză pe frunze de vie", "Плацынды и брынза на виноградных листьях", "Pies and cheese on vine leaves"),
      pic("s-meniu-4", "Dejun cu omletă, roșii și castraveți", "Завтрак: омлет, помидоры и огурцы", "Breakfast with scrambled eggs, tomatoes and cucumbers"),
      pic("s-meniu-5", "Căni de lut pregătite pentru oaspeți", "Глиняные кружки для гостей", "Clay mugs set out for guests"),
      pic("s-meniu-6", "Platou cu slănină, ceapă și pâine de casă", "Блюдо с салом, луком и домашним хлебом", "A platter of bacon, onion and home-made bread"),
    ],
  },
  {
    slug: "sala-de-conferinte",
    title: t("Sală de conferințe", "Конференц-зал", "Conference room"),
    short: t("Pentru întâlniri, seminare și planificare, departe de agitația orașului", "Для встреч, семинаров и планирования вдали от городской суеты", "For meetings, seminars and planning, away from the city"),
    at: "casa-cu-paine-si-sare",
    text: [
      t(
        "Schimbați sala de ședințe din oraș cu atmosfera unei gospodării rurale. Rezervați câteva ore pentru planificare, reflecție și idei noi, iar restul timpului îl dedicați naturii și relaxării.",
        "Смените городскую переговорную на атмосферу сельской усадьбы. Несколько часов на планирование, размышления и новые идеи, а остальное время — природе и отдыху.",
        "Swap the city meeting room for the feel of a rural homestead. Set aside a few hours for planning, reflection and new ideas, and give the rest of the time to nature and rest.",
      ),
      t(
        "Sala se poate combina cu cazarea, masa și activitățile complexului, într-un program pe una sau mai multe zile.",
        "Зал можно совместить с проживанием, питанием и активностями комплекса в программе на один или несколько дней.",
        "The room can be combined with lodging, meals and activities of the complex, in a programme of one or more days.",
      ),
    ],
    cover: pic("s-conf", "Sala de conferințe, cu rânduri de scaune roșii", "Конференц-зал с рядами красных стульев", "The conference room, with rows of red chairs"),
    photos: [],
  },
  {
    slug: "corporative",
    title: t("Corporative și team building", "Корпоративы и тимбилдинг", "Corporate stays and team building"),
    short: t("Sejururi de 2–3 zile pentru echipe, cu activități, bucate și folclor", "Поездки на 2–3 дня для команд: активности, угощения и фольклор", "2–3 day stays for teams, with activities, food and folk music"),
    text: [
      t(
        "Complexul poate găzdui sejururi corporative de două sau trei zile. Departe de formalitatea biroului, oamenii comunică mai firesc, se cunosc din alte perspective și construiesc relații mai apropiate.",
        "Комплекс принимает корпоративные поездки на два-три дня. Вдали от офиса люди общаются свободнее, узнают друг друга с новой стороны и становятся ближе.",
        "The complex can host corporate stays of two or three days. Away from the office, people talk more naturally, see each other differently and grow closer.",
      ),
      t(
        "Avantajul celor patru gospodării este diversitatea: dimineața într-o pensiune, un atelier gastronomic în alta, apusul deasupra Nistrului și seara cântece în jurul focului de tabără.",
        "Преимущество четырёх усадеб — разнообразие: утро в одном пансионе, кулинарная мастерская в другом, закат над Днестром, а вечером песни у костра.",
        "The four homesteads bring variety: the morning in one guesthouse, a cooking workshop in another, sunset over the Dniester and songs around the campfire at night.",
      ),
    ],
    facts: {
      ro: [
        "„Reset de echipă”: două zile de deconectare, drumeții, relaxare și conversații informale",
        "„Împreună la Naslavcea”: trei zile de aventură, ateliere, competiții culinare și plimbare cu căruța",
        "„Strategie cu vedere la Nistru”: câteva ore de planificare, restul timpului în natură",
      ],
      ru: [
        "«Перезагрузка команды»: два дня отдыха, прогулок и неформального общения",
        "«Вместе в Наславче»: три дня приключений, мастерских, кулинарных состязаний и катания на телеге",
        "«Стратегия с видом на Днестр»: несколько часов планирования, остальное время — на природе",
      ],
      en: [
        "„Team Reset”: two days to unplug, hike, relax and talk",
        "„Together in Naslavcea”: three days of adventure, workshops, cooking contests and a cart ride",
        "„Strategy with a View of the Dniester”: a few hours of planning, the rest in nature",
      ],
    },
    cover: pic("s-corp-1", "Grup în costume populare pe pajiștea complexului", "Группа в народных костюмах на лужайке комплекса", "A group in folk costume on the lawn of the complex"),
    photos: [
      pic("s-corp-2", "Oaspeți întâmpinați cu pâine și ștergar", "Гостей встречают хлебом и рушником", "Guests welcomed with bread and an embroidered towel"),
      pic("s-corp-3", "Masă lungă cu bucate și ansamblu în costume populare", "Длинный стол с угощениями и ансамбль в народных костюмах", "A long table of food and an ensemble in folk costume"),
      pic("s-corp-4", "Seară cu oaspeți în ograda luminată", "Вечер с гостями в освещённом дворе", "An evening with guests in the lit-up yard"),
      pic("s-corp-5", "Ansamblu folcloric în fața casei", "Фольклорный ансамбль перед домом", "A folk ensemble in front of the house"),
      pic("s-corp-6", "Dans popular pe iarbă", "Народный танец на траве", "Folk dancing on the grass"),
      pic("s-corp-7", "Muzicanți cu viori pe treptele casei", "Музыканты со скрипками на ступенях дома", "Musicians with violins on the steps of the house"),
      pic("s-corp-8", "Tobă, acordeon și vioară pregătite pentru seară", "Барабан, аккордеон и скрипка, готовые к вечеру", "A drum, an accordion and a violin ready for the evening"),
    ],
  },
  {
    slug: "degustare",
    title: t("Degustare în Beciul de la Nord", "Дегустация в Северном погребе", "Tasting in the North Cellar"),
    short: t("Bucate și băuturi de casă, printre rafturi cu sute de borcane", "Домашние угощения и напитки среди полок с сотнями банок", "Home-made food and drinks among shelves of hundreds of jars"),
    at: "casa-cu-paine-si-sare",
    text: [
      t(
        "Beciul de la Nord este amenajat pentru degustări: o masă lungă, scara cu covor țesut și rafturi pline cu murături, zacuscă și dulcețuri făcute în gospodărie.",
        "Северный погреб обустроен для дегустаций: длинный стол, лестница с тканым ковром и полки с соленьями, закуской и вареньем, приготовленными в хозяйстве.",
        "The North Cellar is set up for tastings: a long table, stairs with a woven runner and shelves full of pickles, zacuscă and jams made on the farm.",
      ),
      t(
        "Degustarea se poate adăuga la rezervarea cazării sau se poate cere pentru un grup.",
        "Дегустацию можно добавить к бронированию проживания или заказать для группы.",
        "The tasting can be added to a room booking or requested for a group.",
      ),
    ],
    cover: pic("s-degust-3", "Masa de degustare și scara cu covor din Beciul de la Nord", "Дегустационный стол и лестница с ковром в Северном погребе", "The tasting table and carpeted stairs of the North Cellar"),
    photos: [
      pic("s-degust-1", "Rafturi cu borcane de casă, sub bolți albastre", "Полки с домашними банками под голубыми сводами", "Shelves of home-made jars under blue arches"),
      pic("s-degust-2", "Masa cu ulcioare și rafturile cu borcane", "Стол с кувшинами и полки с банками", "The table with jugs and the shelves of jars"),
      pic("s-degust-4", "Sită veche cu măceșe, pe peretele alb", "Старое сито с шиповником на белой стене", "An old sieve with rose hips on the white wall"),
    ],
  },
  {
    slug: "salina",
    title: t("Salină", "Соляная комната", "Salt room"),
    short: t("Cameră cu sare de Himalaya, pentru odihnă și respirație ușoară", "Комната с гималайской солью для отдыха", "A Himalayan salt room, for rest"),
    at: "casa-cu-paine-si-sare",
    text: [
      t(
        "Camera salină cu sare de Himalaya, cu șezlonguri de lemn, este un loc liniștit de odihnă după o zi de drumeții.",
        "Соляная комната с гималайской солью и деревянными шезлонгами — тихое место отдыха после дня прогулок.",
        "The Himalayan salt room, with wooden loungers, is a quiet place to rest after a day of walking.",
      ),
    ],
    cover: pic("s-salina-1", "Camera salină, cu șezlonguri de lemn sub bolta de sare", "Соляная комната с деревянными шезлонгами под соляным сводом", "The salt room, with wooden loungers under the salt arch"),
    photos: [
      pic("s-salina-2", "Șezlonguri lângă peretele de sare luminat", "Шезлонги у подсвеченной соляной стены", "Loungers by the lit salt wall"),
      pic("s-salina-3", "Peretele din cărămizi de sare", "Стена из соляных кирпичей", "The wall of salt bricks"),
    ],
  },
  {
    slug: "foisor",
    title: t("Foișor panoramic", "Панорамная беседка", "Panoramic gazebo"),
    short: t("40 de locuri, cu vedere spre Nistru", "40 мест с видом на Днестр", "40 seats, overlooking the Dniester"),
    at: "intre-ape-si-cer",
    text: [
      t(
        "Foișorul de la pensiunea Între Ape și Cer are 40 de locuri și privește spre Nistru. E locul pentru mese în aer liber, dimineți cu cafea și apusuri de neuitat.",
        "Беседка пансиона Între Ape și Cer на 40 мест смотрит на Днестр. Здесь хорошо обедать на воздухе, пить утренний кофе и встречать закаты.",
        "The gazebo at Între Ape și Cer seats 40 and looks out over the Dniester. It is the place for outdoor meals, morning coffee and unforgettable sunsets.",
      ),
    ],
    facts: { ro: ["40 de locuri", "Vedere spre Nistru"], ru: ["40 мест", "Вид на Днестр"], en: ["40 seats", "View of the Dniester"] },
    cover: pic("s-foisor-1", "Nistrul văzut din foișor, printre perdele albe", "Днестр из беседки, между белыми занавесками", "The Dniester seen from the gazebo, between white curtains"),
    photos: [
      pic("s-foisor-2", "Foișorul cu mese lungi și perdele albe", "Беседка с длинными столами и белыми занавесками", "The gazebo with long tables and white curtains"),
      pic("s-foisor-4", "Masă cu bucate în oale de lut, în foișor", "Стол с угощениями в глиняных горшках в беседке", "A table of food in clay pots in the gazebo"),
      pic("s-foisor-3", "Terasa foișorului, cu flori și leagăn", "Терраса беседки с цветами и качелями", "The gazebo terrace, with flowers and a swing"),
      pic("s-foisor-5", "Treptele spre foișor", "Ступени к беседке", "The steps up to the gazebo"),
      pic("s-foisor-6", "Terasa cu balustradă de lemn deasupra văii", "Терраса с деревянными перилами над долиной", "The terrace with a wooden railing above the valley"),
      pic("s-foisor-7", "Interiorul foișorului, cu mese de lemn", "Беседка изнутри, деревянные столы", "Inside the gazebo, with wooden tables"),
    ],
  },
  {
    slug: "camping",
    title: t("Camping", "Кемпинг", "Camping"),
    short: t("10 locuri de cort în ograda pensiunii La Beciul din Stâncă", "10 мест для палаток во дворе пансиона La Beciul din Stâncă", "10 tent pitches in the yard of La Beciul din Stâncă"),
    at: "beciul-din-stanca",
    unit: "camping",
    text: [
      t(
        "Veniți cu cortul și dormiți sub cerul înstelat. Aveți la îndemână baia din curte, bucătăria comună, zona de gătit și grătarul în aer liber.",
        "Приезжайте с палаткой и ночуйте под звёздами. К вашим услугам санузел во дворе, общая кухня, зона для готовки и мангал.",
        "Bring your tent and sleep under the stars. You can use the bathroom in the yard, the shared kitchen, the outdoor cooking area and the barbecue.",
      ),
    ],
    facts: { ro: ["10 locuri de cort", "Rezervare online"], ru: ["10 мест для палаток", "Онлайн-бронирование"], en: ["10 tent pitches", "Book online"] },
    cover: pic("p1-gatit", "Vatra de foc și șopronul cu grătar din ogradă", "Костровище и навес с мангалом во дворе", "The fire pit and the barbecue shelter in the yard"),
    photos: [pic("p1-ograda", "Masă cu flori în ograda pensiunii", "Стол с цветами во дворе пансиона", "A table with flowers in the guesthouse yard")],
  },
];

export type Place = { title: T; text: T; img?: Pic };

/** Ruta turistică „Din Inima Nordului”, as listed in the article. */
export const PLACES: Place[] = [
  {
    title: t("Panorama „Inima Nistrului”", "Панорама «Сердце Днестра»", "The „Heart of the Dniester” viewpoint"),
    text: t("Insula în formă de inimă din meandrul Nistrului, văzută de pe deal.", "Остров в форме сердца в излучине Днестра, вид с холма.", "The heart-shaped island in the bend of the Dniester, seen from the hill."),
    img: pic("inima", "Meandrul Nistrului și insula în formă de inimă", "Излучина Днестра и остров в форме сердца", "The bend of the Dniester and the heart-shaped island"),
  },
  {
    title: t("Canionul Naslavcei", "Каньон Наславчи", "The Naslavcea Canyon"),
    text: t("Pereți de stâncă și poteci pe malul Nistrului, chiar lângă sat.", "Скалы и тропы на берегу Днестра, совсем рядом с селом.", "Rock walls and trails on the Dniester bank, right by the village."),
    img: pic("prez-nistru-2", "Nistrul între dealuri împădurite", "Днестр между лесистыми холмами", "The Dniester between wooded hills"),
  },
  {
    title: t("Rezervația „La 33 de Vaduri”", "Заповедник «У 33 бродов»", "„La 33 de Vaduri” nature reserve"),
    text: t("Arie naturală protejată pe malul Nistrului.", "Охраняемая природная территория на берегу Днестра.", "A protected natural area on the Dniester."),
    img: pic("prez-nistru", "Nistrul văzut de sus, printre păduri", "Днестр сверху, среди лесов", "The Dniester from above, among forests"),
  },
  {
    title: t("Mereșeuca și Lipnic", "Мерешеука и Липник", "Mereșeuca and Lipnic"),
    text: t("Vestigii istorice din satele vecine.", "Исторические памятники соседних сёл.", "Historic sites in the neighbouring villages."),
  },
  {
    title: t("Otaci", "Атаки", "Otaci"),
    text: t("Patrimoniul multicultural al orașului și Panorama din Otaci.", "Многокультурное наследие города и панорама Атак.", "The town's multicultural heritage and the Otaci viewpoint."),
  },
  {
    title: t("Casa-Muzeu „Constantin Stamati”", "Дом-музей «Константин Стамати»", "„Constantin Stamati” House Museum"),
    text: t("Casa-muzeu a scriitorului Constantin Stamati.", "Дом-музей писателя Константина Стамати.", "The house museum of the writer Constantin Stamati."),
  },
  {
    title: t("Mănăstirea Călărășeuca", "Монастырь Кэлэрэшеука", "Călărășeuca Monastery"),
    text: t("Mănăstire pe valea Nistrului.", "Монастырь в долине Днестра.", "A monastery in the Dniester valley."),
  },
];

export type Review = { who: string; role?: T; text: T };

/** Recommendations, as the client gave them in the concept. Translations are marked as such on the page. */
export const REVIEWS: Review[] = [
  {
    who: "Elena Beschier",
    text: t(
      "Am fost de curând la pensiunea „La Beciul din Stâncă”. Am trăit niște emoții nemaipomenite! Locuri frumoase, oameni simpli, sinceri, cu inimă mare. Ne-am simțit ca în musafirie la bunei. Gospodărie de moldoveni cu tot corespunzător și condiții create pentru confortul vizitatorilor. Ce natură, ce priveliști, pâraie cu apă rece cristalină... Dragă gazdă, vă dorim musafiri recunoscători și succes în ceea ce faceți!",
      "Недавно были в пансионе «La Beciul din Stâncă». Незабываемые впечатления! Красивые места, простые, искренние люди с большим сердцем. Чувствовали себя как в гостях у бабушки с дедушкой. Молдавская усадьба, где всё как надо и всё для удобства гостей. Какая природа, какие виды, ручьи с холодной кристальной водой... Дорогая хозяйка, желаем вам благодарных гостей и успехов!",
      "We recently stayed at „La Beciul din Stâncă”. What wonderful emotions! Beautiful places, simple, sincere people with big hearts. We felt like guests at our grandparents'. A Moldovan homestead with everything as it should be, made for the comfort of visitors. Such nature, such views, streams of cold crystal-clear water... Dear host, we wish you grateful guests and success in what you do!",
    ),
  },
  {
    who: "Ira Adam",
    text: t(
      "Îmi aduc aminte de copilărie, de bunicii care ne așteptau mereu cu ceva dulce… amintiri frumoase… și un dor nebun...",
      "Вспоминаю детство, бабушку и дедушку, которые всегда ждали нас с чем-нибудь сладким… прекрасные воспоминания… и безумная тоска...",
      "It reminds me of childhood, of grandparents who always waited for us with something sweet… beautiful memories… and a wild longing...",
    ),
  },
  {
    who: "Olesea Dînga",
    text: t(
      "Pensiunea „La Beciul din Stâncă”, din pitoreasca localitate Naslavcea, este unul dintre acele refugii rare în care timpul încetinește, iar sufletul își amintește ce înseamnă liniștea. Aici natura nu este doar un decor, ci o prezență vie. Dacă simți că ai nevoie de un loc în care sufletul să respire și inima să bată în ritmul naturii, Naslavcea te așteaptă.",
      "Пансион «La Beciul din Stâncă» в живописной Наславче — одно из тех редких убежищ, где время замедляется, а душа вспоминает, что такое тишина. Природа здесь не декорация, а живое присутствие. Если вам нужно место, где душа дышит, а сердце бьётся в ритме природы, — Наславча ждёт вас.",
      "„La Beciul din Stâncă”, in picturesque Naslavcea, is one of those rare refuges where time slows down and the soul remembers what quiet means. Here nature is not a backdrop but a living presence. If you need a place where the soul can breathe and the heart beats in rhythm with nature, Naslavcea is waiting.",
    ),
  },
  {
    who: "Camera de Comerț și Industrie, filiala Edineț",
    text: t(
      "În satul pitoresc Naslavcea am avut ocazia să descoperim farmecul autentic al micilor pensiuni tradiționale. La pensiunea „Beciul din Stâncă” vă așteaptă liniștea naturii, căsuțe tradiționale, bucate pregătite cu drag, spații pentru team building-uri, salină, piscină artizanală, loc de joacă pentru cei mici și o priveliște extraordinară spre celebra insulă de pe Nistru „Inima Moldovei”. Dna Culicova este un exemplu de perseverență, curaj și inspirație.",
      "В живописном селе Наславча мы открыли подлинное очарование небольших традиционных пансионов. В пансионе «Beciul din Stâncă» вас ждут тишина природы, традиционные домики, угощения, приготовленные с любовью, место для тимбилдинга, соляная комната, рукотворный бассейн, детская площадка и потрясающий вид на знаменитый остров на Днестре «Сердце Молдовы». Г-жа Куликова — пример упорства, смелости и вдохновения.",
      "In the picturesque village of Naslavcea we discovered the authentic charm of small traditional guesthouses. At „Beciul din Stâncă” you will find the quiet of nature, traditional cottages, food made with love, space for team building, a salt room, a hand-built pool, a playground for children and an extraordinary view of the famous Dniester island „Heart of Moldova”. Mrs Culicova is an example of perseverance, courage and inspiration.",
    ),
  },
  {
    who: "Centrul de Competențe și Servicii pentru Turism Durabil, Regiunea Nord",
    text: t(
      "Recomandăm cu drag Complexul Turistic Rural „Naslavcea” și apreciem oamenii care, asemenea Victoriei Culicova, dau viață satelor noastre, păstrează tradițiile, pun în valoare frumusețea locurilor și creează noi oportunități pentru comunitate.",
      "С удовольствием рекомендуем Сельский туристический комплекс «Наславча» и ценим людей, которые, как Виктория Куликова, вдыхают жизнь в наши сёла, хранят традиции, раскрывают красоту мест и создают новые возможности для общины.",
      "We warmly recommend the „Naslavcea” Rural Tourist Complex and value people who, like Victoria Culicova, bring our villages to life, keep traditions, show the beauty of these places and create new opportunities for the community.",
    ),
  },
];

/** Partners, as listed in the concept (no links were given). */
/** Partners from the concept. Logos and links only where an official source was found online. */
export type Partner = { name: string; logo?: string; url?: string; /** letters shown while there is no logo */ mono?: string };
export const PARTNERS: Partner[] = [
  { name: "GAL „33 de Vaduri”", mono: "33" },
  { name: "Secția Cultură și Turism, Consiliul Raional Ocnița", logo: "/img/parteneri/ocnita.webp", url: "https://ocnita.md/" },
  { name: "AO Inima Nordului", mono: "IN" },
  { name: "AO InnoVillage", logo: "/img/parteneri/innovillage.webp", url: "https://villagetravel.md/" },
  { name: "Centrul de Cultură și Artă „Viața Ta”", mono: "VT" },
  { name: "ANTRIM", logo: "/img/parteneri/antrim.webp", url: "https://antrim.md/" },
  { name: "Oficiul Național al Turismului (ONT)", logo: "/img/parteneri/ont.webp", url: "https://turism.gov.md/" },
  { name: "AO a Femeilor „Iunona”", mono: "Iu" },
  { name: "Centrul de Competențe și Servicii pentru Turism Durabil, Regiunea Nord", mono: "CCS" },
  { name: "Camera de Comerț și Industrie, filiala Edineț", logo: "/img/parteneri/cci.webp", url: "https://chamber.md/" },
];

export const CONTACT = {
  host: "Victoria Culicova",
  phone: "+37369262423",
  phoneText: "+373 69 26 24 23",
  emails: ["cazare.naslavcea@gmail.com", "visit.naslavcea@gmail.com", "victoriaculicova@mail.ru"],
  instagram: "https://www.instagram.com/naslavcea.cazare.md",
  facebook: "https://www.facebook.com/LaBeciulDinStanca/",
  facebookVideo: "https://www.facebook.com/share/p/1FkCte3wje/",
  /** The guesthouse on the national tourism portal. */
  moldovaTravel: "https://moldova.travel/en/experiences/257-pension-la-beciul-din-stanca",
  /** The destination office of the „Din Inima Nordului” route (from the article). */
  route: { name: "Angela Drotieva", phone: "+37360524445", phoneText: "+373 60 524 445" },
};

export const houseBySlug = (slug: string) => HOUSES.find((h) => h.slug === slug);
export const serviceBySlug = (slug: string) => SERVICES.find((s) => s.slug === slug);
