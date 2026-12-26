# Website Documentation

Documentation for [yungsamd17.github.io](https://yungsamd17.github.io) - Sam's personal website.

## Table of Contents
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Content Editing](#content-editing)
- [Design System](#design-system)
- [Experimental Options](#experimental-options)
- [Toolbar](#toolbar)
- [Theme System](#theme-system)
- [Translation System](#translation-system)
- [Toasts](#toasts)
- [Links Page: Copy Username or Email](#links-page-copy-username-or-email)
- [Scroll Behavior](#scroll-behavior)
- [Contribution Graph](#contribution-graph)
- [GitHub Stars on /projects](#github-stars-on-projects)
- [Games Page](#games-page)
- [My Website and Changelog](#my-website-and-changelog)
- [Adding a New Language](#adding-a-new-language)
- [404 Page](#404-page)
- [Dynamic OG Images](#dynamic-og-images)
- [Icons & Manifest](#icons--manifest)
- [Downloader](#downloader)
- [Analytics](#analytics)
- [Deployment](#deployment)
- [Commit Message Types](#commit-message-types)

---

## Tech Stack

| Tool | What it does |
|------|--------------|
| [Astro 7](https://astro.build) | Static site framework — zero JS by default |
| [Tailwind CSS 4](https://tailwindcss.com) | Utility-first styling with `@theme` tokens |
| [TypeScript](https://www.typescriptlang.org) | Strict typing across data, i18n and scripts |
| [@fontsource-variable/inter](https://fontsource.org/fonts/inter) | Self-hosted Inter, no font CDN. Both subsets are preloaded with `font-display: fallback`, so Inter gets a short window to swap in on slow mobile loads; `optional` abandoned it after ~100ms and left the whole page in the fallback font until a refresh. The `Inter Fallback` face metric-matches Roboto/Arial to Inter (`size-adjust` and vertical overrides) so the swap barely moves layout |
| [GitHub Actions](https://github.com/features/actions) | Build, test, and deploy on pushes to `main` |

---

## Project Structure

```
yungsamd17.github.io/
├── astro.config.mjs         # Astro config (site URL, sitemap filter, Tailwind)
├── package.json
├── tsconfig.json
├── scripts/
│   ├── generate-icons.mjs   # sharp: renders PNG icons from public/assets/logo.jpg (prebuild)
│   └── publish-404.mjs      # copies dist/404.html to dist/404/index.html (postbuild)
├── public/                  # Static files served as-is
│   ├── assets/
│   │   ├── logo.jpg            # source for the generated site icons
│   │   ├── favicon.ico         # transparent circular favicon (16, 32 and 48px)
│   │   ├── apple-touch-icon.png / icon-192.png / icon-512.png
│   │   ├── website-avatar.png  # square avatar for the My Website project card
│   │   └── history/            # archived homepage screenshots
│   ├── site.webmanifest
│   ├── robots.txt
│   ├── projects/            # SVG project icons
│   └── downloader/          # BetterDiscord downloader tool (vanilla JS)
├── src/
│   ├── components/
│   │   ├── BaseHead.astro      # SEO meta, per-route OG images, no-FOUC theme/lang script
│   │   ├── Contributions.astro # GitHub contribution calendar (home page)
│   │   ├── Footer.astro
│   │   ├── Icon.astro          # Inline SVG renderer (paths live in src/icons.ts)
│   │   ├── LangToggle.astro    # Language toggle button
│   │   ├── Localized.astro     # Renders English and Slovak text
│   │   ├── ProjectCard.astro   # Shared card for the Projects page
│   │   ├── SiteToolbar.astro   # Breadcrumb page picker, theme and language
│   │   ├── ThemeToggle.astro
│   │   └── WebsiteHistory.astro # My Website, changelog and edition viewer
│   ├── data/
│   │   ├── changelog.ts        # Dated site changes in English and Slovak
│   │   ├── history.ts          # Website editions and My Website project card
│   │   └── site.ts             # Site identity, main routes, projects and links
│   ├── i18n/
│   │   └── ui.ts               # UI strings (en / sk)
│   ├── icons.ts                # SVG path data + IconName union type
│   ├── layouts/
│   │   └── BaseLayout.astro
│   ├── lib/
│   │   └── contributions.ts    # Contribution fetch + fingerprint helpers
│   ├── pages/
│   │   ├── index.astro         # Home
│   │   ├── projects.astro      # Build-time GitHub stars via API
│   │   ├── games.astro         # Runtime games.json manifest from the play repo
│   │   ├── links.astro         # Link-in-bio page (+ copy-email button)
│   │   ├── extras.astro        # Experimental options (excluded from sitemap)
│   │   ├── 404.astro
│   │   ├── website/            # My Website and redirects for old edition paths
│   │   ├── history/            # Redirects for the former timeline URLs
│   │   └── og/[slug].png.ts    # Dynamic 1200×630 OG share cards (sharp)
│   ├── scripts/
│   │   └── app.ts              # Client JS: navigation, settings, and live GitHub data
│   └── styles/
│       └── global.css          # Design tokens, layout, components and motion
├── docs/                    # This documentation
├── tests/site.test.mjs      # Source and build regression checks
└── .github/
    └── workflows/deploy.yml # Build, test, and deploy to GitHub Pages
```

---

## Getting Started

### Prerequisites

- **Node.js** 22+ (Astro 7 requirement — LTS recommended)
- **npm** (comes with Node)

### Clone & run locally

```bash
git clone https://github.com/yungsamd17/yungsamd17.github.io.git
cd yungsamd17.github.io
npm install     # install dependencies
npm run dev     # dev server at localhost:4321 with hot reload
```

### Production build

```bash
npm run build      # production build → dist/
npm test           # checks source and generated pages
npm run preview    # serve dist/ locally to verify the build
```

---

## Content Editing

Shared site content lives in **`src/data/site.ts`**:

- `SITE` — name, handle, email, birth date
- `SITE_PAGES` — main page routes and their label keys in `src/i18n/ui.ts`
- `SOCIALS` — home page social links
- `FEATURED` — featured project cards on home, each with a `projectIcon` path
- `PROJECTS` — cards on `/projects`
- `LINKS` — rows on `/links`

A project entry accepts a few optional extras:

| Field | Purpose |
|-------|---------|
| `projectIcon` | SVG or raster icon shown on the project card (path under `public/`) |
| `icon` | Icon path (starting with `/`) used when there is no `projectIcon` |
| `mono` | Monogram text for icon-less cards (defaults to the first letter) |
| `iconBg` | Overrides the icon tile background |
| `accent` | Card glow colour (`--accent`) |
| `repo` | `owner/name` — enables the GitHub star counter |
| `site` | Live site URL — the card's main link |
| `archived` | Shows the orange "Public Archive" badge |

UI labels and toast messages live in **`src/i18n/ui.ts`**. Edit, save, and the dev server hot-reloads.

---

## Design System

Tokens live in `src/styles/global.css` and are mapped into Tailwind via `@theme inline`:

| Token | Dark | Light | Purpose |
|-------|------|-------|---------|
| `--bg` | `#0e0e10` | `#e8e8ec` | Page background |
| `--accent` | `#ff8a80` | `#ff8a80` | Brand coral |
| `--hi` | `#e8e8ec` | `#1a1a1a` | Primary text |
| `--mid` | `#808088` | `#62626a` | Secondary text |
| `--lo` | `#32323a` | `#c8c8d0` | Borders, elevated surfaces |
| `--dim` | `#2a2a3080` | `#fafafa80` | Card backgrounds |
| `--item` | `#a0a0a8` | `#4a4a4a` | Link/text items |

Layout classes include `.page`, `.link-list`, `.featured-link`, `.proj-item` and `.about-text`. The page uses a 720px centred column with an optional radial glow.

Spacing is fluid, not breakpoint-based. Page padding, toolbar padding and control size, avatar and card icon sizes, card gaps and option-card padding are `clamp()` tokens (`--pad-x`, `--toolbar-control-size`, `--avatar-size`, `--card-icon-size` and friends in `:root`) interpolated between a 384px phone viewport and the 720px content cap. Browser zoom changes the layout viewport width, so the old `max-width: 480px` spacing steps made padding, toolbar buttons and menu offsets jump mid-zoom; do not reintroduce spacing breakpoints. Structural breakpoints (two-column grids at 620px) remain.

App-like viewport behavior: `html` gets a definite height and `body` uses `min-height: 100dvh`, so pages fit the visible screen exactly (no browser-toolbar overflow) and only scroll when content genuinely exceeds it.

### Card-based layout

The card-based layout includes project glows and star counts, a contribution calendar, a two-column home links grid and a centred hero on the Links page.

---

## Experimental Options

`/extras` is a small lab for the optional parts of the site. Every option is a switch with a short description, stored in `localStorage` and applied to `<html>` before the first paint.

| Option | Effect on `<html>` | Storage key | Default |
|--------|--------------------|-------------|---------|
| Page load text animations | (absence of `data-textanim="off"`) | `textanim` | **off** (`'on'` enables them) |
| Hide snack bar | `data-toast="off"` | `toast` | **off** (toasts shown; `'off'` hides them) |
| Page accent glow | (absence of `data-pageglow="off"`) | `pageglow` | **off** (only `'on'` enables the soft radial glow) |
| Pause the homepage tagline | Keeps the first tagline visible | `tagline-pause` | **off** (tagline rotates) |

The switches use checkboxes with `role="switch"` and a styled `.switch-ui` track. **Reset preferences** restores system theme, browser language and the default Extras settings. It preserves scroll history and GitHub data caches.

The theme switch transition is picked separately, with an accessible radio group (`fieldset` + real `input type="radio"`, name `theme-transition`) in the "Theme switch transition" group. Selecting a mode saves `localStorage['themetransition']` immediately — it is used the next time a theme toggle runs, nothing changes on select.

| Mode | Effect |
|------|--------|
| `none` | Instant swap |
| `fade` | Short-lived CSS colour transitions across the page (~300ms) |
| `crossfade` | View Transitions API crossfade — **default** |
| `circle` | Clip-path circle growing out of the theme button (~500ms) |

`crossfade` and `circle` need `document.startViewTransition`; without it, or with `prefers-reduced-motion: reduce`, the switch falls back to instant rather than a half-animated page.

---

## Toolbar

On Home, click the handle to open the page picker. On another page, click the current page name. The handle links back to Home. The picker includes home, projects, games, links, website and extras. Register new main pages in `SITE_PAGES` in `src/data/site.ts`.

The breadcrumb, Theme and Language menus share one set of hover, press and open states. The page menu highlights the current route, the Theme menu highlights the chosen mode, and the Language menu highlights the active language. Use the arrow keys to move through an open menu, Enter or Space to choose, or Escape to return focus to the trigger.

---

## Theme System

Three modes picked from the toolbar's theme dropdown: **system**, **light** and **dark**. `system` (monitor icon) is the default and follows the OS preference live.

Two attributes on `<html>` drive everything:

- `data-theme` — the *resolved* theme (`light` / `dark`), used by all CSS tokens
- `data-theme-mode` — the *chosen* mode (`system` / `light` / `dark`), used for the toggle icon (monitor / sun / moon) and resolution

How it works:

1. **No-FOUC:** an inline script in `BaseHead.astro` reads `localStorage['theme']` and applies the resolved theme before first paint (the same script also applies the experimental options and the manual scroll restoration)
2. **CSS:** tokens flip under `[data-theme="light"]`; dark is the markup default
3. **Persistence:** `localStorage['theme']` stores `'system'`, `'light'` or `'dark'` (older `'light'`/`'dark'` values remain valid)
4. **Live OS changes:** a `matchMedia('(prefers-color-scheme)')` listener re-resolves while in system mode
5. **View Transitions:** `astro:before-swap` copies both attributes onto the incoming page so navigation never resets your choice
6. **Switch transition:** the chosen mode drives `applyTheme()`. `fade` adds `.theme-transition` to `<html>` for one shared 300ms sweep, so every element fades its colours on the same clock instead of some snapping. `crossfade` and `circle` snapshot the whole page with the View Transitions API — every component, text run and card changes at the exact same instant — scoped to a temporary `html.theme-vt` class (plus `data-theme-vt`) so Astro's own page navigation transitions are untouched. The class is removed when the transition finishes or is skipped.

---

## Translation System

Fully static bilingual rendering — **both languages are in the HTML**, one is hidden by CSS:

```html
<span data-lang="en">building tools for the web</span>
<span data-lang="sk">tvorím nástroje pre web</span>
```

```css
:root[lang="sk"] [data-lang="en"] { display: none !important; }
```

Language selection flow:

1. **First visit:** the no-FOUC script in `BaseHead.astro` detects the browser languages (`navigator.languages`) — any Slovak variant picks `sk`, everything else picks `en`
2. **Manual switch:** pick a language from the toolbar's language dropdown (`en` ↔ `sk`)
3. **Persistence:** `localStorage['lang']` always wins over detection on later visits

Switching sets `<html lang>` and saves the choice. CSS reveals the matching text. JavaScript updates selected menu states, tooltips and accessibility labels. Use `data-i18n-label` with the corresponding UI key for controls with localized `aria-label` and `title` attributes.

The tagline rotates through two phrases per language every 8 seconds and fades between them. The homepage reserves space for both phrases to keep the bio in place. Visitors can pause rotation in Extras.

---

## Toasts

Manual theme/language changes confirm themselves with a solid, card-rounded toast (top center, auto-hides after 2s):

- Created once by `showToast()` in `app.ts` as `#toast` with `role="status"` for screen readers
- Styled purely from design tokens (`--hi` solid background, `--bg` text, 14px card radius), so it automatically matches the active theme and stays readable over the page
- Slide-up + fade animation, disabled under `prefers-reduced-motion`
- **Theme toasts** are localized by the current site language ("Switched to dark theme" / "Prepnuté na tmavú tému")
- **Language toasts** are fixed in the target language ("Switched to English" / "Prepnuté na slovenčinu")
- **Option toasts** confirm the `/extras` toggles ("Page glow disabled", …)
- **Copy-email toasts** reuse the same system (`copiedEmail` key)
- `data-toast="off"` (the "Hide snack bar" option) suppresses the toast element entirely

---

## Games Page

`/games/` lists the browser games from the
[yungsamd17/play](https://github.com/yungsamd17/play) repo. The page itself
is a normal site page (toolbar, theme, language, page glow and view
transitions all come from the shared layout); only the list is external.
`initGames()` in `app.ts` fetches
`https://yungsamd17.github.io/play/games.json` at runtime, paints the last
cached manifest from `localStorage['games-cache']` first, and clones the
`ProjectCard` template in `games.astro` for each game, so a game pushed to
the play repo appears here without a website rebuild. Manifest strings are
filled with `textContent`, and icons render only allowlisted `path`/`circle`
SVG shapes from the manifest's structured icon data. Game descriptions in
the manifest are English in both language modes; the page chrome is
localized through `src/i18n/ui.ts` like every other page.

## Links Page: Copy Username or Email

Copy the username from the Links page header or the email address from the Email row. `app.ts` uses the Clipboard API when available and falls back to copying from a temporary textarea. The buttons and their result messages follow the selected language.

---

## Scroll Behavior

Navigation scrolling is fully instant — no animated scroll-to-top and no animated scroll restore.

- `history.scrollRestoration` is set to `manual` before the first paint, so the browser never restores a stale offset by itself.
- The **homepage** remembers where it was left on the next visit using `sessionStorage['scroll-positions']`. Back from **My Website** or **Games** to **Projects** restores the position of that Projects history entry. Other pages open at the top.
- On reload the page stays hidden (`html { visibility: hidden }`) until the remembered offset is restored, with a 300ms fallback that reveals it if the script never runs — this prevents the stale-position flash on pull-to-refresh.

---

## Contribution Graph

The home page renders a GitHub contribution calendar.

- **Build time:** `src/components/Contributions.astro` calls `fetchContributions()` in `src/lib/contributions.ts`, which reads the public [jogruber mirror](https://github-contributions-api.jogruber.de) (`?y=last` = the rolling year ending today). No token needed. If the request fails the section is simply left out of the page.
- **Stale tabs:** returning to a tab left open revalidates the numbers in the background (throttled to once per five minutes) and rolls today/tomorrow over, so contributions made after the page loaded, or a new day after midnight, show without a reload.
- **Instant render:** cells are opaque by default, so the calendar paints with the page. The latest fetched calendar is remembered in localStorage and painted over the build-time one before the page is revealed, so returning visitors never watch it rebuild. The background refresh then swaps fresh numbers in place with a soft fade, but only while the shape (week columns and month labels) matches; a reshaped calendar waits for the next pre-reveal paint. Month labels mark only real, not placeholder, month starts.
- **Complete weeks:** `buildContributions()` always fills the final column to seven cells. Days GitHub has not reported yet are placeholder entries (`future: true`): empty styling, no date, no tooltip. A Sunday or mid-week load renders the same grid as any other day.
- **Fingerprint:** `contributionSignature()` hashes the dates, counts and levels, so a changed calendar is detectable without localStorage.
- **Tooltip:** one shared, viewport-anchored tooltip (`[data-contrib-tip]`) shows the contribution count and the date with its year. Hit areas are forgiving: dated cells fill the 2px gaps around them for every pointer, and edge dates (Sundays on top, Saturdays at the bottom, the current week on the right) reach 7px past the graph via `::after` insets, so a slightly-off click or tap still lands on the nearest date. The drawn squares do not change.
- **Sizing:** squares and gaps scale with the site’s base font size. The calendar clips older weeks at the left edge as space narrows, keeping month labels aligned with their columns.
- **Cell states:** empty cells use the same surface colour as the link and button cards, tomorrow is dimmed and non-interactive, and later days are hidden. Today is always a real, clickable day: when the painted data ends before today (a stale build or cache, or no contributions yet today), `updateContribDayVisibility()` promotes today's placeholder to a dated zero day with a tooltip, and the background refresh replaces the zero with the real count when it lands. When today falls past the last painted cell entirely, which happens on a Sunday after a Saturday build because the final column is already complete, it first appends the missing week column (up to two) so the new week shows immediately instead of waiting for the next load's reshaped paint.

---

## GitHub Stars on /projects

Projects with a `repo: 'owner/name'` field in `site.ts` get a live star count.

- **Build time:** `projects.astro` queries the GitHub API. When `GITHUB_TOKEN` is present in the build environment it is sent as a bearer token (5000 req/h instead of the anonymous 60 req/h). Locally: `GITHUB_TOKEN="$(gh auth token)" npm run build`.
- **Runtime:** `initProjectStars()` in `app.ts` re-checks the counts in the browser and caches them in `localStorage['stars-cache']` (6h TTL), falling back to the stale cached value when the API is rate-limited.
- Counts below 3 are hidden, so tiny repos show no chip at all.
- Lookups fail soft: if the API is unreachable or rate-limited the chip is omitted and the build still succeeds.

---

## My Website and Changelog

The **Other** section on Projects links to **My Website** at `/website/`. Its card uses the square avatar and shows **Since 2023**, **Astro** and **Open source**. The page introduces the site, links to the source repository, shows the five newest changelog entries and presents four homepage designs from 2023 to 2026. The link below the changelog opens the full commit history on GitHub.

When making a user-facing site change, add a dated entry to the top of `src/data/changelog.ts` with a title and description in English and Slovak. Update an existing entry if it covers the same change. Keep older entries in the file. The page caps descriptions at 150 characters per language and three lines on mobile or two on wider screens. Longer descriptions end with an ellipsis.

The timeline starts on the first design. Selecting an edition or using the previous and next controls swaps its caption, screenshot and source revision in place. The caption and image alt text follow the active language. Each edition uses a fragment such as `/website/#early-web`, which selects that design when opened. Existing edition paths under `/history/` and `/website/` redirect to the corresponding fragment.

The screenshot opens in a centred dialog sized to fit the viewport. The page stays at its current scroll position while the dialog is open. Escape or a backdrop click closes it and returns focus to the preview. The card reserves room for each caption so it keeps its size while switching versions. The screenshot fade respects reduced motion and the text animation setting in Extras.

Previews follow the site's resolved theme: an edition with `light: true` ships `<slug>-light.webp`, and the main screenshot, timeline thumbnails and full-size view switch together when the toolbar changes theme. The 03.2026 edition uses the final iteration of that layout from just before the card redesign (`470bb36`), captured in both themes; the 2023 and 2024 versions stay dark.

The first edition keeps the original 2023 blog, whose later form looked too much like the portfolio version; the other editions show their last form before the next rebuild. Labels stay the year each design first appeared.

Editions live in `src/data/history.ts`. To add one, append an entry with `slug`, `date`, `label`, `revision`, `title`, `description`, `alt`, `focus` and `accent`, then place `public/assets/history/<slug>.webp` (1120×740) beside the others. The accent colors the selected timeline row, dot and preview glow. The first entry is shown at `/website/`. Every entry is addressable at `/website/#<slug>`. The `website*` and `history*` UI keys in `src/i18n/ui.ts` have English and Slovak labels.

---

## Adding a New Language

Example: French (`fr`).

> ⚠️ The language dropdown currently offers two languages (`en` ↔ `sk`). A third language needs another `data-lang-value` option in `LangToggle.astro`.

1. **`src/data/site.ts`** — extend the `Locale` type with `'fr'` and add `fr` text to every `desc`
2. **`src/i18n/ui.ts`** — add a `fr` object with all keys from `en` (including the `toastTheme*` keys)
3. **`src/styles/global.css`** — extend the hide rules with every new language pair:
   ```css
   :root[lang="fr"] [data-lang="en"],
   :root[lang="en"] [data-lang="fr"],
   :root[lang="sk"] [data-lang="fr"],
   :root[lang="fr"] [data-lang="sk"] { display: none !important; }
   ```
4. **`src/components/BaseHead.astro`** — extend the browser-language detection (`l?.toLowerCase().startsWith('sk')` → include `'fr'`)
5. **`src/scripts/app.ts`** — extend `currentLang()` and the `data-lang-value` handler in `initLang()` to cover the third language
6. **Localized content** — extend `Localized.astro` and the explicit `data-lang` blocks. Add translations to `src/data/history.ts` and `src/data/changelog.ts`, and extend the date formatter and caption switching in `WebsiteHistory.astro`.

---

## 404 Page

GitHub Pages only serves a custom 404 from a root-level `404.html`, so that file has to exist. To make the clean URL work too, `scripts/publish-404.mjs` runs as `postbuild` and copies it to `dist/404/index.html`, so both of these serve the page:

- `/404/` (and `/404`, which redirects to the slash), the readable link
- `/404.html`, kept only because GitHub Pages falls back to it for unknown paths

The page is marked `<meta name="robots" content="noindex">` (the `noindex` prop on `BaseLayout` / `BaseHead`) since it is a dead end, not content. Its copy lives in `notFoundTitle`, `notFoundText`, `notFoundJoke` and `notFoundHome` in `src/i18n/ui.ts`.

---

## Dynamic OG Images

`src/pages/og/[slug].png.ts` prerenders 1200×630 share cards for the homepage, Projects, Links, My Website, Extras and 404 using sharp. Each card shows the handle and site URL in the top corners. The homepage uses Sam’s name and the homepage tagline. My Website has a card featuring the current design screenshot. The other cards feature the circular avatar.

`BaseHead.astro` maps pages to their cards and sets `twitter:card` to `summary_large_image`. The generated images live under `/og/`, and `docs/assets/og/` holds reference copies of all six cards.

Example — home page card (`docs/assets/og/`):

![OG card example](assets/og/index.png)

Share cards render glyphs from the same bundled Inter Variable font as the site. They use the dark theme’s background and text colors, and descriptions wrap to fit the card.

---

## Icons & Manifest

`npm run build` runs `scripts/generate-icons.mjs` to render the transparent circular icons from `public/assets/logo.jpg`. The shared page head and downloader link to the multi-size favicon and 180×180 Apple touch icon. The manifest uses the 192×192 and 512×512 PNGs, and the homepage avatar reuses the 192×192 PNG. The same script generates the square `website-avatar.png` for the My Website project card, whose frame rounds its corners.

Project icons live in `public/projects/` as SVG (small and crisp at any size).

---

## Downloader

`/downloader` downloads one plugin or theme from [yungsamd17/BetterDiscordAddons](https://github.com/yungsamd17/BetterDiscordAddons) at a time. It uses vanilla JavaScript, a fixed dark theme and inline SVG icons. See [the downloader README](../public/downloader/README.md) for URL examples.

---

## Analytics

Visits are counted with [GoatCounter](https://www.goatcounter.com) (`yungsamd17.goatcounter.com`): anonymous and cookieless, with no personal data. The snippet lives in `src/components/BaseHead.astro`, so every page is covered. Automatic counting is disabled (`no_onload`) because `ClientRouter` swaps pages without a reload; `src/scripts/app.ts` counts each `astro:page-load` instead, which fires on the first load and after every swap, so each page is counted exactly once. Only the first count keeps the real referrer, later counts are internal navigation. There is no CSP or service worker on this site to allowlist.

---

## Deployment

Automatic via **`.github/workflows/deploy.yml`** (official `withastro/action`):

1. Push to `main` to build the site and run `npm test` against the source and generated pages. GitHub Pages deploys only after the tests pass.
2. Manual runs possible via **Actions → Deploy to GitHub Pages → Run workflow**
3. One-time setup: repo **Settings → Pages → Source → GitHub Actions**

Sitemap is generated at `/sitemap-index.xml` by `@astrojs/sitemap` (the `/extras/` lab and legacy timeline redirects are excluded).

---

## Commit Message Types

Recommended commit message format for this project:

### Types:
- **feat** - New features (easter eggs, new pages, etc.)
- **fix** - Bug fixes (typos, broken functionality)
- **style** - UI/UX changes (CSS updates, layout changes)
- **refactor** - Code cleanup without changing functionality
- **docs** - Documentation updates (README, comments)
- **perf** - Performance improvements
- **chore** - Maintenance (updating deps, configs)

### Examples:
```
feat(site): add dark mode toggle
fix(i18n): correct slovak about text
style(pages): update project card hover effects
refactor(site): remove unused theme code
docs(site): document language selection
chore(site): update astro
```

---

## License

This project is licensed under the MIT License - see the [LICENSE](../LICENSE) file for details.

---

**Last updated:** December 2026
