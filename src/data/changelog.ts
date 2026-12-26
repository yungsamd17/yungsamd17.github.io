import type { LocalizedText } from './site';

interface ChangelogEntry {
  date: string;
  title: LocalizedText;
  description: LocalizedText;
}

const DESCRIPTION_LIMIT = 150;

function truncateDescription(text: string): string {
  const characters = Array.from(text);
  if (characters.length <= DESCRIPTION_LIMIT) return text;

  const excerpt = characters.slice(0, DESCRIPTION_LIMIT - 1).join('');
  const completeWords = /\s/.test(characters[DESCRIPTION_LIMIT - 1])
    ? excerpt
    : excerpt.replace(/\s+\S+$/, '');
  return `${completeWords.trimEnd()}…`;
}

export function changelogExcerpt(description: LocalizedText): LocalizedText {
  return {
    en: truncateDescription(description.en),
    sk: truncateDescription(description.sk),
  };
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    date: '2026-12-26',
    title: { en: 'Contribution graph stays fresh', sk: 'Graf príspevkov zostáva aktuálny' },
    description: {
      en: 'Returning to a tab left open now refreshes today’s contributions instead of keeping the old zero.',
      sk: 'Návrat na kartu ponechanú otvorenú teraz obnoví dnešné príspevky namiesto starej nuly.',
    },
  },
  {
    date: '2026-12-25',
    title: { en: 'Games joined the projects page', sk: 'Hry pribudli na stránku projektov' },
    description: {
      en: 'The projects page now lists my browser games too, above UserScripts. Koda and s17 Labs icons redrawn as vectors.',
      sk: 'Stránka projektov teraz uvádza aj moje hry do prehliadača, nad UserScripts. Ikony Koda a s17 Labs prekreslené ako vektory.',
    },
  },
  {
    date: '2026-12-25',
    title: { en: 'New games page', sk: 'Nová stránka s hrami' },
    description: {
      en: 'Browser games now have their own page here, listing every game with a link to play it right away.',
      sk: 'Hry pre prehliadač majú teraz vlastnú stránku so zoznamom všetkých hier a odkazom na okamžité hranie.',
    },
  },
  {
    date: '2026-12-20',
    title: { en: 'New week shows in the graph right away', sk: 'Nový týždeň sa v grafe ukáže hneď' },
    description: {
      en: 'On Sundays the contribution graph now adds the new week column immediately, instead of waiting for the next visit.',
      sk: 'Graf príspevkov teraz v nedeľu pridá stĺpec nového týždňa hneď, bez čakania na ďalšiu návštevu.',
    },
  },
  {
    date: '2026-12-19',
    title: { en: 'Zooming no longer shifts the layout', sk: 'Priblíženie už neposúva rozloženie' },
    description: {
      en: 'Page spacing, toolbar buttons and menus now scale smoothly when zooming in or out, instead of jumping at one point.',
      sk: 'Odstupy na stránke, tlačidlá v lište a ponuky sa teraz pri približovaní a vzďaľovaní menia plynulo, bez skoku v jednom bode.',
    },
  },
  {
    date: '2026-12-16',
    title: { en: 'Small behind-the-scenes update', sk: 'Malá aktualizácia v pozadí' },
    description: {
      en: 'Minor maintenance and documentation updates. Nothing about how the site looks or works has changed.',
      sk: 'Menšia údržba a aktualizácia dokumentácie. Vzhľad ani fungovanie stránky sa nezmenili.',
    },
  },
  {
    date: '2026-12-12',
    title: { en: 'Easier to tap graph dates', sk: 'Dátumy v grafe sa ľahšie ťukajú' },
    description: {
      en: 'Dates in the contribution graph now forgive slightly-off clicks and taps, especially along the top, bottom and right edges.',
      sk: 'Dátumy v grafe príspevkov teraz odpustia mierne nepresné kliknutia a ťuknutia, najmä pri hornom, dolnom a pravom okraji.',
    },
  },
  {
    date: '2026-12-11',
    title: { en: 'Font stays Inter on slow loads', sk: 'Písmo zostane Inter aj pri pomalom načítaní' },
    description: {
      en: 'Inter now gets a short window to arrive on slow mobile loads, with a metric-matched fallback so text barely moves when it swaps in.',
      sk: 'Inter má teraz pri pomalom načítaní na mobile krátky čas na príchod a náhradné písmo je prispôsobené jeho mieram, takže sa text pri výmene takmer nepohne.',
    },
  },
  {
    date: '2026-12-11',
    title: { en: 'Today is always clickable', sk: 'Dnešok sa dá vždy kliknúť' },
    description: {
      en: 'The current day in the contribution graph now shows its tooltip even before any contributions land that day.',
      sk: 'Aktuálny deň v grafe príspevkov teraz ukáže popis aj predtým, než v ten deň pribudnú nejaké príspevky.',
    },
  },
  {
    date: '2026-12-07',
    title: { en: 'System theme first', sk: 'Systémová téma prvá' },
    description: {
      en: 'The theme menu now starts with System, followed by Light and Dark.',
      sk: 'Ponuka tém teraz začína voľbou Systém, za ňou nasledujú Svetlá a Tmavá.',
    },
  },
  {
    date: '2026-12-06',
    title: { en: 'Steady contribution graph', sk: 'Graf príspevkov bez poskokov' },
    description: {
      en: 'The graph now finishes the current week, remembers fresh numbers between visits and fades updates in, so nothing pops or shifts after the page loads.',
      sk: 'Graf dokončí aktuálny týždeň, pamätá si čerstvé čísla medzi návštevami a mení sa plynulo, takže sa po načítaní nič nezjaví ani neposunie.',
    },
  },
  {
    date: '2026-12-05',
    title: { en: 'Instant contribution graph', sk: 'Okamžitý graf príspevkov' },
    description: {
      en: 'The graph renders with the page and fresh numbers swap in silently. Empty days match the link and button cards.',
      sk: 'Graf sa zobrazí hneď so stránkou a nové čísla sa vložia potichu. Prázdne dni majú farbu kariet odkazov a tlačidiel.',
    },
  },
  {
    date: '2026-11-30',
    title: { en: 'Clearer Back and copy controls', sk: 'Presnejšie ovládanie návratu a kopírovania' },
    description: {
      en: 'The 404 Back button checks for a previous page. The username copy button includes the handle in its accessibility label.',
      sk: 'Tlačidlo Späť na stránke 404 overuje históriu. Prístupný popis tlačidla kopírovania obsahuje používateľské meno.',
    },
  },
  {
    date: '2026-11-30',
    title: { en: 'Steadier timeline previews', sk: 'Stabilnejšie náhľady časovej osi' },
    description: {
      en: 'The preview stays in place when you switch versions. Enlarged screenshots are centred, and the source link sits beside the date and commit hash.',
      sk: 'Náhľad pri prepínaní verzií nemení polohu. Zväčšené snímky sú vycentrované a odkaz na zdroj je vedľa dátumu a hashu.',
    },
  },
  {
    date: '2026-11-30',
    title: { en: 'Small browsing improvements', sk: 'Drobné vylepšenia pri prehliadaní' },
    description: {
      en: 'Tap my handle to copy it, reset preferences or pause the tagline. Tooltips show the year, and the 404 page has better navigation and touch feedback.',
      sk: 'Ťuknutím skopírujte meno, obnovte nastavenia alebo pozastavte motto. Graf zobrazuje rok a stránka 404 sa lepšie ovláda dotykom.',
    },
  },
  {
    date: '2026-11-29',
    title: { en: 'Slovak labels and project star alignment', sk: 'Slovenské popisy a zarovnanie hviezdičiek' },
    description: {
      en: 'Accessibility labels follow the selected language. Star icons align better with their counts on Projects.',
      sk: 'Popisy pre čítačky sledujú zvolený jazyk. Ikony hviezdičiek sú lepšie zarovnané s počtami pri projektoch.',
    },
  },
  {
    date: '2026-11-29',
    title: { en: 'A simpler downloader', sk: 'Jednoduchšie sťahovanie' },
    description: {
      en: 'The English-only downloader uses a fixed dark theme, handles one file at a time and lets you verify saved files or retry downloads.',
      sk: 'Anglická stránka používa tmavú tému, sťahuje po jednom súbore a umožňuje overiť uložený súbor alebo zopakovať sťahovanie.',
    },
  },
  {
    date: '2026-11-29',
    title: { en: 'Navigate from the breadcrumb', sk: 'Navigácia z hlavičky' },
    description: {
      en: 'Switch pages from the breadcrumb. Menus highlight the current page, theme and language.',
      sk: 'Medzi stránkami sa dá prepínať z hlavičky. Ponuky zvýrazňujú aktuálnu stránku, tému aj jazyk.',
    },
  },
  {
    date: '2026-11-29',
    title: { en: 'Consistent page headings', sk: 'Jednotné nadpisy stránok' },
    description: {
      en: 'Page headings match in size. The link below Projects makes my GitHub repositories easier to find.',
      sk: 'Nadpisy stránok majú jednotnú veľkosť. Odkaz pod projektmi pomáha nájsť moje repozitáre na GitHube.',
    },
  },
  {
    date: '2026-11-29',
    title: { en: 'Easier to revisit the website timeline', sk: 'Jednoduchší návrat k časovej osi stránky' },
    description: {
      en: 'Each design has its own color and link, with captions in both languages. Going back to Projects restores your scroll position.',
      sk: 'Každý dizajn má vlastnú farbu, odkaz aj preložený popis. Po návrate na Projekty sa stránka zobrazí tam, kde ste skončili.',
    },
  },
  {
    date: '2026-11-29',
    title: { en: 'A home for website updates', sk: 'Nové miesto pre zmeny na stránke' },
    description: {
      en: 'My Website collects past designs and recent changes. It has a new share preview, as do Extras and the 404 page.',
      sk: 'Moja stránka zhromažďuje staršie dizajny a posledné zmeny. Pri zdieľaní má nový náhľad, rovnako ako Extra a stránka 404.',
    },
  },
  {
    date: '2026-11-27',
    title: { en: 'Easier to use on a phone', sk: 'Pohodlnejšie používanie na mobile' },
    description: {
      en: 'Contribution dates are easier to tap. Swipe to clear the selection. The squares scale with the page when you zoom.',
      sk: 'Dátumy v grafe sa ľahšie vyberajú dotykom. Potiahnutím sa výber zruší. Štvorčeky sa približujú spolu so stránkou.',
    },
  },
  {
    date: '2026-11-27',
    title: { en: 'New site icons and link previews', sk: 'Nové ikony a náhľady odkazov' },
    description: {
      en: 'The site icon is now circular, and the homepage, Projects and Links have redesigned previews for sharing.',
      sk: 'Ikona stránky je teraz kruhová. Domovská stránka, Projekty a Odkazy dostali nové náhľady pri zdieľaní.',
    },
  },
  {
    date: '2026-11-26',
    title: { en: 'Browse past designs', sk: 'Prehliadanie starších dizajnov' },
    description: {
      en: 'Browse four archived homepages, open full-size screenshots and view the source for each version.',
      sk: 'Prezrite si štyri staršie verzie domovskej stránky, snímky v plnej veľkosti a zdrojový kód každej verzie.',
    },
  },
  {
    date: '2026-11-16',
    title: { en: 'A redesigned homepage', sk: 'Prepracovaná domovská stránka' },
    description: {
      en: 'The homepage brought back my bio and added featured project cards and a GitHub contribution graph.',
      sk: 'Na domovskú stránku sa vrátil profil a pribudli karty vybraných projektov aj graf aktivity na GitHube.',
    },
  },
];
