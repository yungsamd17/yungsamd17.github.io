import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { runInNewContext } from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(join(root, path), 'utf8');

test('downloader restricts both the request and the final file URL', async () => {
  const window = {};
  const file = new Blob(['example']);
  const requests = [];
  let responseUrl;
  runInNewContext(read('public/downloader/downloader.js'), {
    window,
    URL,
    fetch: async (url) => {
      requests.push(url);
      return { url: responseUrl ?? url, status: 200, blob: async () => file };
    },
  });

  const { getUrl, prepare, validate } = window.DownloadApi;
  assert.equal(validate('invalid URL'), false);
  assert.equal(validate('https://example.invalid/file'), false);
  assert.equal((await prepare('https://example.invalid/file')).state, 'error');
  assert.equal(requests.length, 0);

  for (const url of [getUrl('?plugin=Example'), getUrl('?theme=Example'), 'https://example.github.io/file']) {
    const result = await prepare(url);
    assert.equal(result.state, 'ready', url);
    assert.equal(result.file, file, url);
  }
  responseUrl = 'https://example.invalid/file';
  assert.equal((await prepare('https://example.github.io/file')).state, 'error');
});

function localeKeys(source, locale) {
  const marker = `${locale}: {`;
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, `${locale} object missing`);
  const rest = source.slice(start + marker.length);
  const end = rest.indexOf('\n  },');
  assert.notEqual(end, -1, `${locale} object not closed`);
  return new Set([...rest.slice(0, end).matchAll(/^    ([A-Za-z0-9_]+):/gm)].map((m) => m[1]));
}

test('English and Slovak UI keys stay paired', () => {
  const ui = read('src/i18n/ui.ts');
  const en = localeKeys(ui, 'en');
  const sk = localeKeys(ui, 'sk');
  assert.ok(en.size > 0);
  assert.deepEqual([...en].sort(), [...sk].sort());
});

test('layout is redesign-only with no old gating or easter-egg leftovers', () => {
  const files = [
    'src/layouts/BaseLayout.astro',
    'src/styles/global.css',
    'src/scripts/app.ts',
    'src/pages/projects.astro',
    'docs/README.md',
  ].map(read).join('\n');
  for (const leftover of ['data-redesign="on"', 'html[data-redesign]', 'html:not([data-redesign])', 'KONAMI', 'rainbow-hue', 'data-rd-only']) {
    assert.ok(!files.includes(leftover), `stale code found: ${leftover}`);
  }
});

test('no unused icons', () => {
  const icons = read('src/icons.ts');
  const defined = new Set([...icons.matchAll(/^\s*'?([\w-]+)'?:\s*'(?:M|circle)/gm)].map((m) => m[1]));
  const source = ['src/pages', 'src/components', 'src/data', 'src/scripts']
    .flatMap((dir) => {
      return readdirSync(join(root, dir)).filter((f) => /\.(astro|ts)$/.test(f)).map((f) => read(`${dir}/${f}`));
    })
    .join('\n');
  const used = new Set([
    ...[...source.matchAll(/<Icon\s+name=["']([^"']+)["']/g)].map((m) => m[1]),
    ...[...source.matchAll(/\bicon:\s*'([\w-]+)'/g)].map((m) => m[1]),
  ]);
  assert.deepEqual([...defined].filter((name) => !used.has(name)), []);
});

test('past projects are the three no-longer-maintained ones', () => {
  const projects = read('src/pages/projects.astro');
  for (const title of ['Volume Control', 'BetterDiscord Addons', 'NoPixel Vehicle Mods']) {
    assert.ok(projects.includes(`'${title}'`), `missing past project: ${title}`);
  }
  assert.ok(projects.includes('nowProjects') && projects.includes('pastProjects'));
  assert.ok(projects.includes('aria-labelledby="proj-now-heading"'));
  assert.ok(projects.includes('aria-labelledby="proj-past-heading"'));
});

test('snack bar is shown by default', () => {
  const head = read('src/components/BaseHead.astro');
  const app = read('src/scripts/app.ts');
  const docs = read('docs/README.md');

  // only an explicit opt-out sets the hiding attribute before first paint
  assert.ok(head.includes("localStorage.getItem('toast') === 'off'"));
  assert.ok(app.includes("getStorage('toast') === 'off'"));
  assert.ok(docs.includes('**off** (toasts shown'));
});

test('Inter is self-hosted and gets a fallback swap window', () => {
  const layout = read('src/layouts/BaseLayout.astro');

  // both subsets are bundled and preloaded, never loaded from a CDN
  assert.ok(layout.includes("from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url'"));
  assert.ok(layout.includes("from '@fontsource-variable/inter/files/inter-latin-ext-wght-normal.woff2?url'"));
  assert.equal(layout.match(/rel="preload" as="font"/g)?.length, 2);
  // fallback, not optional: optional abandons Inter after ~100ms, so a slow
  // mobile load rendered the whole page in the fallback font until refresh
  assert.equal(layout.match(/font-display:fallback;/g)?.length, 2);
  assert.ok(!layout.includes('font-display:optional'));
  // the fallback face is metric-matched to Inter, so the swap moves layout
  // as little as possible, and it sits second in the font stack
  assert.ok(layout.includes("font-family:'Inter Fallback'"));
  assert.ok(layout.includes('size-adjust:103%'));
  assert.ok(layout.includes('ascent-override:94.05%'));
  assert.ok(layout.includes('descent-override:23.42%'));
  const css = read('src/styles/global.css');
  assert.ok(css.includes('--font-sans: "Inter Variable", "Inter Fallback",'));
});

test('contribution graph revalidates data, dims tomorrow and hides later days', () => {
  const app = read('src/scripts/app.ts');
  const lib = read('src/lib/contributions.ts');
  const css = read('src/styles/global.css');

  // the API response must never be served from an HTTP cache
  assert.ok(lib.includes("cache: 'no-store'"));
  // no localStorage TTL may skip the refresh
  assert.ok(!app.includes('CONTRIB_CACHE_TTL'));
  assert.ok(app.includes('void refreshContributions(grid, sig);'));
  // the current week is padded to seven cells with placeholder future days
  assert.ok(lib.includes('future: true'));
  assert.ok(app.includes('if (!day || day.future)'));
  // the freshest calendar is painted from localStorage before the reveal
  assert.ok(app.includes("const CONTRIB_CACHE_KEY = 'contributions-cache';"));
  assert.ok(app.includes('paintContribCache();'));
  assert.ok(app.includes('writeContribCache(nextSig, data);'));
  // a reshaped calendar (the new week column on a Sunday) must never swap in
  // over the painted page
  assert.ok(app.includes('function contribLayoutMatches(grid: HTMLElement, data: ContributionsData): boolean'));
  assert.ok(app.includes('if (!contribLayoutMatches(grid, data)) return;'));
  assert.ok(app.includes("main.style.getPropertyValue('--weeks') !== String(data.weeks.length)"));
  // in-place cell updates let the level fade through the background transition
  assert.ok(app.includes('if (sameDates) {'));
  assert.match(css, /\.rd-contrib-cell\s*\{[^}]*transition: opacity \.15s ease, background-color \.18s ease;/);
  // today is promoted from trailing padding to a real zero day, so it stays
  // clickable with a tooltip even when the painted data ends before it
  assert.ok(app.includes("if (!cell.dataset.date && date?.getTime() === today.getTime())"));
  assert.ok(app.includes('paintContributionCell(cell, { date: iso, count: 0, level: 0 });'));
  assert.ok(app.includes("cell.toggleAttribute('data-tomorrow', date?.getTime() === tomorrow.getTime())"));
  assert.ok(app.includes("cell.toggleAttribute('data-after-tomorrow', date !== undefined && date > tomorrow)"));
  assert.match(css, /\.rd-contrib-cell\[data-tomorrow\]\s*\{\s*opacity: \.25;/);
  assert.match(css, /\.rd-contrib-cell\[data-tomorrow\]\s*\{\s*pointer-events: none;/);
  assert.match(css, /\.rd-contrib-cell\[data-after-tomorrow\]\s*\{\s*visibility: hidden;\s*pointer-events: none;/);
  assert.ok(app.includes('.rd-contrib-cell:not([data-empty], [data-tomorrow], [data-after-tomorrow])'));
  // forgiving hit areas for every pointer: dated cells fill the gaps, and
  // edge dates reach past the graph so a slightly-off click still lands
  assert.match(css, /\.rd-contrib-cell\[data-date\]:not\(\[data-tomorrow\], \[data-after-tomorrow\]\)::after\s*\{[^}]*inset: calc\(var\(--gap\) \/ -2\);/);
  assert.ok(css.includes('--edge-slop: .4375rem;'));
  assert.ok(css.includes(':nth-child(7n+1):not([data-tomorrow], [data-after-tomorrow])::after'));
  assert.ok(css.includes(':nth-child(7n):not([data-tomorrow], [data-after-tomorrow])::after'));
  assert.ok(css.includes(':nth-last-child(-n+7):not([data-tomorrow], [data-after-tomorrow])::after'));
  assert.ok(css.includes(':nth-child(7n+1):nth-last-child(-n+7)'));
  assert.ok(css.includes(':nth-child(7n):nth-last-child(-n+7)'));
  // the clip must leave room for the edge hit areas on top, right and bottom
  assert.ok(css.includes('clip-path: inset(-.5rem -.5rem -.5rem 0);'));
});

test('GoatCounter counts every page once, including view-transition swaps', () => {
  const head = read('src/components/BaseHead.astro');
  const app = read('src/scripts/app.ts');

  // snippet in the shared head, automatic counting off
  assert.ok(head.includes('data-goatcounter="https://yungsamd17.goatcounter.com/count"'));
  assert.ok(head.includes('src="https://gc.zgo.at/count.js"'));
  assert.ok(head.includes('window.goatcounter = { no_onload: true };'));
  // manual counting on astro:page-load covers the first load and every swap
  assert.ok(app.includes("document.addEventListener('astro:page-load', () => {"));
  assert.ok(app.includes('path: location.pathname + location.search'));
  assert.ok(app.includes('countedFirstPage'));
});

test('user-facing copy avoids em dashes', () => {
  for (const path of ['src/data/site.ts', 'src/data/history.ts', 'src/data/changelog.ts', 'src/i18n/ui.ts']) {
    assert.ok(!/[—–]/.test(read(path)), `dash found in ${path}`);
  }
});

test('above-the-fold icons are not lazy loaded', () => {
  for (const path of ['src/pages/index.astro', 'src/components/ProjectCard.astro', 'src/components/WebsiteHistory.astro']) {
    assert.ok(!read(path).includes('loading="lazy"'), `lazy above-the-fold image in ${path}`);
  }
});

test('history editions stay in sync with their shipped snapshots', () => {
  const data = read('src/data/history.ts');
  const component = read('src/components/WebsiteHistory.astro');
  const slugs = [...data.matchAll(/slug: '([^']+)'/g)].map((match) => match[1]);

  assert.equal(slugs.length, 4);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const slug of slugs) {
    assert.ok(existsSync(join(root, 'public/assets/history', `${slug}.webp`)), `missing snapshot: ${slug}`);
  }
  assert.ok(data.includes('alt: LocalizedText'), 'editions need localized alt text');
  assert.equal((data.match(/light: true/g) ?? []).length, 2, 'two editions need light previews');
  for (const slug of ['minimal-site', 'card-redesign']) {
    assert.ok(existsSync(join(root, 'public/assets/history', `${slug}-light.webp`)), `missing light snapshot: ${slug}`);
  }
  assert.ok(component.includes('data-theme'), 'previews must follow the active theme');
  assert.ok(component.includes('replaceState'), 'edition changes must replace history');
  assert.ok(!component.includes('pushState') && !component.includes('popstate'));
});

test('build artifacts (when dist exists)', { skip: !existsSync(join(root, 'dist/index.html')) }, () => {
  const dist = (path) => readFileSync(join(root, 'dist', path), 'utf8');
  assert.equal(dist('404.html'), dist('404/index.html'));
  for (const [page, card] of [
    ['index.html', 'index'],
    ['links/index.html', 'links'],
    ['projects/index.html', 'projects'],
    ['website/index.html', 'website'],
    ['extras/index.html', 'extras'],
    ['404.html', '404'],
  ]) {
    const png = readFileSync(join(root, 'dist', 'og', `${card}.png`));
    assert.equal(png.toString('ascii', 12, 16), 'IHDR', `invalid PNG for ${card}`);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
    assert.ok(dist(page).includes(`property="og:image" content="https://yungsamd17.github.io/og/${card}.png"`), page);
    assert.ok(dist(page).includes('name="twitter:card" content="summary_large_image"'), page);
  }

  const website = dist('website/index.html');
  for (const [file, path] of [
    ['index.html', '/'],
    ['projects/index.html', '/projects/'],
    ['links/index.html', '/links/'],
    ['website/index.html', '/website/'],
    ['extras/index.html', '/extras/'],
  ]) {
    const menu = dist(file).match(/<div id="site-page-menu"[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? '';
    const links = [...menu.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>/g)];
    for (const route of ['/', '/projects/', '/links/', '/website/', '/extras/']) {
      assert.ok(links.some((item) => item[1] === route), `missing ${route} in ${file}`);
    }
    assert.deepEqual(links.filter((item) => item[0].includes('aria-current="page"')).map((item) => item[1]), [path]);
  }
  assert.ok(website.includes('id="changelog"') && website.includes('id="early-web"'));
  const changelog = website.match(/<section class="website-changelog"[^>]*>([\s\S]*?)<\/section>/)?.[1] ?? '';
  const displayedDates = [...changelog.matchAll(/<time datetime="([^"]+)"/g)].map((match) => match[1]);
  const entryDates = [...read('src/data/changelog.ts').matchAll(/date: '(\d{4}-\d{2}-\d{2})'/g)].map((match) => match[1]);
  assert.deepEqual(entryDates, [...entryDates].sort().reverse(), 'changelog entries must be newest first');
  assert.deepEqual(displayedDates, entryDates.slice(0, 5), 'show only the five newest changelog entries');
  assert.match(changelog, /<\/ol>\s*<a[^>]+href="https:\/\/github\.com\/yungsamd17\/yungsamd17\.github\.io\/commits\/main\/"/);
  assert.ok(website.includes('data-current="early-web"'), 'the timeline should open on the first design');
  assert.ok(website.includes('class="proj-meta website-badges"'));
  assert.ok(!website.includes('class="website-jump"'));
  assert.ok(website.includes('href="https://github.com/yungsamd17/yungsamd17.github.io"'));
  assert.match(dist('projects/index.html'), /aria-labelledby="proj-other-heading">[\s\S]*?href="\/website\/"[\s\S]*?My Website/);
  assert.ok(dist('history/index.html').includes('content="0;url=/website/"'));
  for (const edition of ['early-web', 'first-portfolio', 'minimal-site', 'card-redesign']) {
    assert.ok(website.includes(`href="#${edition}" data-edition="${edition}"`));
    for (const route of ['website', 'history']) {
      assert.ok(dist(`${route}/${edition}/index.html`).includes(`content="0;url=/website/#${edition}"`));
    }
  }

  const sitemap = dist('sitemap-0.xml');
  assert.ok(!sitemap.includes('/extras/'), 'extras must stay out of the sitemap');
  assert.ok(!sitemap.includes('/history/'), 'legacy redirects must stay out of the sitemap');
  assert.ok(sitemap.includes('/website/'), 'My Website must be in the sitemap');
  assert.ok(!sitemap.includes('/website/early-web/'), 'edition redirects must stay out of the sitemap');
  assert.ok(dist('404.html').includes('name="robots" content="noindex"'), '404 must stay out of search results');
  assert.ok(!dist('index.html').includes('data-redesign'));
});

test('spacing is fluid across zoom levels, with no breakpoint steps', () => {
  const css = read('src/styles/global.css');
  // Browser zoom changes the layout viewport width; a max-width spacing
  // breakpoint made padding and toolbar controls jump mid-zoom.
  assert.ok(!css.includes('@media (max-width: 480px)'));
  assert.ok(css.includes('--pad-x: clamp(16px,'));
  assert.ok(css.includes('--toolbar-control-size: clamp(24px,'));
  assert.ok(css.includes('padding: var(--toolbar-pad-top) var(--pad-x) var(--pad-x);'));
});

test('a new week column is appended when today falls past the painted calendar', () => {
  const app = read('src/scripts/app.ts');
  // Sunday rollover: the painted calendar ends at Saturday with a complete
  // final column, so today needs a new column, not just trailing padding.
  assert.ok(app.includes('while (today > lastCellDate && appendedWeeks < 2)'));
  assert.ok(app.includes("main.style.setProperty('--weeks', String(weeks + appendedWeeks))"));
});
