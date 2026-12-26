import { t, type UIKey } from '../i18n/ui';
import { STAR_FILLED_PATH } from '../icons';
import { SITE } from '../data/site';
import { contributionSignature, contributionTooltip, fetchContributions, type ContributionDay, type ContributionsData } from '../lib/contributions';

function getStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function setStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

type ThemeMode = 'system' | 'light' | 'dark';

function currentLang(): 'en' | 'sk' {
  return document.documentElement.lang === 'sk' ? 'sk' : 'en';
}

function browserLang(): 'en' | 'sk' {
  const prefs = navigator.languages?.length ? navigator.languages : [navigator.language];
  return prefs.some((lang) => lang?.toLowerCase().startsWith('sk')) ? 'sk' : 'en';
}

function systemPrefersDark(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function currentThemeMode(): ThemeMode {
  const mode = document.documentElement.dataset.themeMode;
  return mode === 'light' || mode === 'dark' ? mode : 'system';
}

function resolveTheme(mode: ThemeMode): 'light' | 'dark' {
  if (mode !== 'system') return mode;
  return systemPrefersDark() ? 'dark' : 'light';
}

// Fade uses CSS transitions. Crossfade and circle use View Transitions when available.

type ThemeTransition = 'none' | 'fade' | 'crossfade' | 'circle';
type ThemeViewTransition = { finished: Promise<void> };
type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => ThemeViewTransition;
};

const THEME_TRANSITIONS: readonly ThemeTransition[] = ['none', 'fade', 'crossfade', 'circle'];
const THEME_TRANSITION_DEFAULT: ThemeTransition = 'crossfade';
const THEME_TRANSITION_KEY = 'themetransition';
/* Keep in sync with --theme-transition in src/styles/global.css. */
const THEME_TRANSITION_MS = 300;

let themeTransitionTimer: ReturnType<typeof setTimeout> | undefined;
let themeViewTransition: ThemeViewTransition | undefined;

function currentThemeTransition(): ThemeTransition {
  const stored = getStorage(THEME_TRANSITION_KEY);
  return THEME_TRANSITIONS.includes(stored as ThemeTransition)
    ? (stored as ThemeTransition)
    : THEME_TRANSITION_DEFAULT;
}

function commitTheme(mode: ThemeMode, resolved: 'light' | 'dark') {
  const root = document.documentElement;
  root.dataset.themeMode = mode;
  root.dataset.theme = resolved;
  root.classList.toggle('dark', resolved === 'dark');
  document.querySelectorAll<HTMLElement>('[data-theme-value]').forEach((option) => {
    option.setAttribute('aria-checked', String(option.dataset.themeValue === mode));
  });
}

/** Centre of the visible theme button — the origin of the circular reveal. */
function themeTogglePoint(): { x: number; y: number } {
  const toggles = document.querySelectorAll<HTMLElement>('[data-theme-toggle]');
  for (const toggle of toggles) {
    const rect = toggle.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    }
  }
  return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
}

function clearViewTransitionScaffold() {
  const root = document.documentElement;
  root.classList.remove('theme-vt');
  delete root.dataset.themeVt;
  root.style.removeProperty('--vt-x');
  root.style.removeProperty('--vt-y');
}

function applyTheme(mode: ThemeMode) {
  const root = document.documentElement;
  const resolved = resolveTheme(mode);
  const changed = root.dataset.theme != null && root.dataset.theme !== resolved;

  if (!changed) {
    commitTheme(mode, resolved);
    return;
  }

  const kind = currentThemeTransition();
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // A previous sweep, if any, never outlives this one.
  clearTimeout(themeTransitionTimer);
  themeTransitionTimer = undefined;
  root.classList.remove('theme-transition');

  if (kind === 'none' || reduceMotion) {
    commitTheme(mode, resolved);
    return;
  }

  if (kind === 'fade') {
    // One class for the length of the switch: every element then fades its
    // colours on the same clock instead of each component using its own
    // timing (or snapping straight to the new colours). Added before the
    // attributes change so the old values are the transition's start.
    root.classList.add('theme-transition');
    themeTransitionTimer = setTimeout(() => {
      root.classList.remove('theme-transition');
      themeTransitionTimer = undefined;
    }, THEME_TRANSITION_MS);
    commitTheme(mode, resolved);
    return;
  }

  const doc = document as ViewTransitionDocument;
  const start = doc.startViewTransition;
  if (!start) {
    commitTheme(mode, resolved);
    return;
  }

  // Scoped to this one switch via `html.theme-vt`, so Astro's own page
  // navigation view transitions keep their default crossfade.
  const point = themeTogglePoint();
  root.dataset.themeVt = kind;
  root.style.setProperty('--vt-x', `${point.x}px`);
  root.style.setProperty('--vt-y', `${point.y}px`);
  root.classList.add('theme-vt');

  let transition: ThemeViewTransition;
  try {
    transition = start.call(doc, () => {
      if (themeViewTransition === transition) commitTheme(mode, resolved);
    });
  } catch {
    clearViewTransitionScaffold();
    commitTheme(mode, resolved);
    return;
  }

  themeViewTransition = transition;
  const cleanup = () => {
    // A newer switch owns the scaffold now; leave its classes alone.
    if (themeViewTransition !== transition) return;
    themeViewTransition = undefined;
    clearViewTransitionScaffold();
  };
  transition.finished.then(cleanup, cleanup);
}

function localizedLabel(el: HTMLElement, key: UIKey, lang: 'en' | 'sk') {
  const label = t(key, lang);
  return el.dataset.i18nLabel === 'copyHandle' ? `@${el.dataset.copy}, ${label}` : label;
}

function updateLocalizedLabels() {
  const lang = currentLang();
  document.querySelectorAll<HTMLElement>('[data-i18n-label]').forEach((el) => {
    const key = el.classList.contains('copied') ? copiedLabel(el) : el.dataset.i18nLabel as UIKey;
    const label = localizedLabel(el, key, lang);
    el.setAttribute('aria-label', label);
    if (el.hasAttribute('title')) el.title = label;
  });
  document.querySelectorAll<HTMLElement>('[data-lang-value]').forEach((option) => {
    option.setAttribute('aria-checked', String(option.dataset.langValue === lang));
  });
  document.querySelectorAll('[data-nf-digit]').forEach((digit, index) => {
    digit.setAttribute('aria-label', `${t('notFoundPopDigit', lang)} ${index + 1}`);
  });
  document.querySelectorAll<HTMLElement>('.proj-stat[data-stars]').forEach(updateStarLabel);
}

/**
 * Copy text to the clipboard.
 *
 * The async Clipboard API only exists in secure contexts and can still reject
 * (denied permission, no user activation, unfocused document), so fall back to
 * a hidden textarea + execCommand('copy') — that keeps the button working on
 * http previews and older browsers.
 */
async function copyText(text: string): Promise<boolean> {
  if (window.isSecureContext && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {}
  }

  const active = document.activeElement as HTMLElement | null;
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.setAttribute('aria-hidden', 'true');
  area.style.position = 'fixed';
  area.style.top = '0';
  area.style.left = '0';
  area.style.width = '1px';
  area.style.height = '1px';
  area.style.padding = '0';
  area.style.border = 'none';
  area.style.opacity = '0';
  area.style.pointerEvents = 'none';
  document.body.appendChild(area);

  let copied = false;
  try {
    area.focus({ preventScroll: true });
    area.select();
    area.setSelectionRange(0, text.length);
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  } finally {
    area.remove();
    active?.focus({ preventScroll: true });
  }

  return copied;
}

function copiedLabel(btn: HTMLElement) {
  return btn.dataset.i18nLabel === 'copyHandle' ? 'copiedHandle' : 'copiedEmail';
}

function initCopyButtons() {
  document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach((btn) => {
    let copiedTimer: ReturnType<typeof setTimeout> | undefined;
    btn.addEventListener('click', async () => {
      const ok = await copyText(btn.dataset.copy ?? '');
      if (!ok) {
        showToast(t(btn.dataset.i18nLabel === 'copyHandle' ? 'copyHandleFailed' : 'copyFailed', currentLang()));
        return;
      }
      const message = t(copiedLabel(btn), currentLang());
      showToast(message);
      // morph the icon into a check for two seconds
      btn.classList.add('copied');
      btn.setAttribute('aria-label', localizedLabel(btn, copiedLabel(btn), currentLang()));
      clearTimeout(copiedTimer);
      copiedTimer = setTimeout(() => {
        btn.classList.remove('copied');
        btn.setAttribute('aria-label', localizedLabel(btn, btn.dataset.i18nLabel as UIKey, currentLang()));
        copiedTimer = undefined;
      }, 2000);
    });
  });
}

function closeAllMenus() {
  document.querySelectorAll<HTMLElement>('.menu-panel.open').forEach((p) => p.classList.remove('open'));
  document.querySelectorAll<HTMLElement>('[aria-haspopup="menu"][aria-expanded="true"]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
}

function toggleMenu(panel: HTMLElement | null) {
  if (!panel) return;
  const isOpen = panel.classList.contains('open');
  closeAllMenus();
  if (!isOpen) {
    panel.classList.add('open');
    const trigger = panel.parentElement?.querySelector<HTMLElement>('button[aria-haspopup="menu"]');
    trigger?.setAttribute('aria-expanded', 'true');
  }
}

const TOOLBAR_MENU_ITEMS = '[role="menuitem"], [role="menuitemradio"]';

/** Arrow/Home/End navigation and Escape for the toolbar dropdowns. */
function wireMenuKeyboard(trigger: HTMLElement, panel: HTMLElement | null) {
  if (!panel) return;
  const items = () => Array.from(panel.querySelectorAll<HTMLElement>(TOOLBAR_MENU_ITEMS));
  const focusAt = (index: number) => {
    const list = items();
    if (list.length) list[(index + list.length) % list.length].focus();
  };

  trigger.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    if (!panel.classList.contains('open')) toggleMenu(panel);
    focusAt(e.key === 'ArrowUp' ? items().length - 1 : 0);
  });

  panel.addEventListener('keydown', (e) => {
    const list = items();
    const current = list.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); focusAt(current + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); focusAt(current - 1); }
    else if (e.key === 'Home') { e.preventDefault(); focusAt(0); }
    else if (e.key === 'End') { e.preventDefault(); focusAt(list.length - 1); }
    else if (e.key === 'Escape') { e.preventDefault(); closeAllMenus(); trigger.focus(); }
    else if (e.key === 'Tab') { closeAllMenus(); trigger.focus(); }
    else if (e.key === ' ' && list[current] instanceof HTMLAnchorElement) {
      e.preventDefault();
      list[current].click();
    }
  });
}

const wiredMenuTriggers = new WeakSet<HTMLButtonElement>();

function initToolbarMenus() {
  document.querySelectorAll<HTMLButtonElement>('.rd-toolbar button[aria-haspopup="menu"]').forEach((trigger) => {
    if (wiredMenuTriggers.has(trigger)) return;
    const panel = trigger.parentElement?.querySelector<HTMLElement>('.menu-panel');
    if (!panel) return;
    wiredMenuTriggers.add(trigger);
    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleMenu(panel);
      // keyboard-generated clicks have detail 0: move into the menu
      if (e.detail === 0 && panel.classList.contains('open')) {
        panel.querySelector<HTMLElement>(TOOLBAR_MENU_ITEMS)?.focus();
      }
    });
    panel.addEventListener('click', (e) => {
      const link = (e.target as Element).closest('a[role="menuitem"]');
      if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      closeAllMenus();
      if (link.hasAttribute('aria-current')) {
        e.preventDefault();
        trigger.focus();
      }
    });
    wireMenuKeyboard(trigger, panel);
  });
}

function initTheme() {
  const saved = getStorage('theme');
  applyTheme(saved === 'light' || saved === 'dark' ? saved : 'system');

  document.querySelectorAll<HTMLElement>('[data-theme-value]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const mode = btn.dataset.themeValue as ThemeMode;
      if (mode === currentThemeMode()) {
        closeAllMenus();
        return;
      }
      setStorage('theme', mode);
      // Close the menu before the transition snapshots the page, so the old
      // frame is the plain page rather than page + open menu.
      closeAllMenus();
      applyTheme(mode);
      showToast(t(mode === 'system' ? 'toastThemeSystem' : mode === 'light' ? 'toastThemeLight' : 'toastThemeDark', currentLang()));
    });
  });
}

/* ── experimental: page load text animations ── */

function textAnimDisabled(): boolean {
  return document.documentElement.dataset.textanim === 'off';
}

function applyTextAnim(disabled: boolean) {
  if (disabled) document.documentElement.dataset.textanim = 'off';
  else delete document.documentElement.dataset.textanim;
}

function initTextAnim() {
  applyTextAnim(getStorage('textanim') !== 'on');
  const toggle = document.getElementById('textanim-toggle') as HTMLInputElement | null;
  if (!toggle) return;
  toggle.checked = !textAnimDisabled();
  toggle.addEventListener('change', () => {
    const disabled = !toggle.checked;
    applyTextAnim(disabled);
    setStorage('textanim', disabled ? 'off' : 'on');
    showToast(t(disabled ? 'toastTextAnimOff' : 'toastTextAnimOn', currentLang()));
  });
}

/* ── experimental: page accent glow on the viewport ── */

function pageGlowDisabled(): boolean {
  return document.documentElement.dataset.pageglow === 'off';
}

function applyPageGlowDisabled(disabled: boolean) {
  if (disabled) document.documentElement.dataset.pageglow = 'off';
  else delete document.documentElement.dataset.pageglow;
}

function initPageGlow() {
  // The switch reads "Page accent glow", so checked = the glow is visible.
  // Fresh visitors get no glow; only an explicit 'on' enables it.
  applyPageGlowDisabled(getStorage('pageglow') !== 'on');
  const toggle = document.getElementById('pageglow-toggle') as HTMLInputElement | null;
  if (!toggle) return;
  toggle.checked = !pageGlowDisabled();
  toggle.addEventListener('change', () => {
    const enabled = toggle.checked;
    applyPageGlowDisabled(!enabled);
    setStorage('pageglow', enabled ? 'on' : 'off');
    showToast(t(enabled ? 'toastPageGlowOn' : 'toastPageGlowOff', currentLang()));
  });
}

/* ── experimental: hide the snack bar ── */

function applyToastHidden(hidden: boolean) {
  if (hidden) document.documentElement.dataset.toast = 'off';
  else delete document.documentElement.dataset.toast;
}

function initToastToggle() {
  applyToastHidden(getStorage('toast') === 'off');
  const toggle = document.getElementById('toast-toggle') as HTMLInputElement | null;
  if (!toggle) return;
  toggle.checked = toastHidden();
  toggle.addEventListener('change', () => {
    applyToastHidden(toggle.checked);
    setStorage('toast', toggle.checked ? 'off' : 'on');
    // hidden toasts suppress their own confirmation by design
    showToast(t(toggle.checked ? 'toastToastOff' : 'toastToastOn', currentLang()));
  });
}

/* ── experimental: theme switch transition picker (radio group on /extras) ── */

function initThemeTransitionPicker() {
  const inputs = Array.from(document.querySelectorAll<HTMLInputElement>('input[data-theme-transition]'));
  if (!inputs.length) return;
  const current = currentThemeTransition();
  for (const input of inputs) {
    input.checked = input.value === current;
    input.addEventListener('change', () => {
      if (!input.checked) return;
      if (!THEME_TRANSITIONS.includes(input.value as ThemeTransition)) return;
      setStorage(THEME_TRANSITION_KEY, input.value);
      showToast(t('toastThemeTransition', currentLang()));
    });
  }
}

function initResetPreferences() {
  document.querySelector('[data-reset-preferences]')?.addEventListener('click', () => {
    try {
      for (const key of ['theme', 'lang', 'textanim', 'pageglow', 'toast', THEME_TRANSITION_KEY, TAGLINE_PAUSE_KEY]) {
        localStorage.removeItem(key);
      }
    } catch {}

    clearTimeout(langSwitchTimer);
    langSwitchTimer = undefined;
    document.documentElement.classList.remove('lang-switching');
    applyLanguage(browserLang());
    themeViewTransition = undefined;
    clearViewTransitionScaffold();
    clearTimeout(themeTransitionTimer);
    themeTransitionTimer = undefined;
    document.documentElement.classList.remove('theme-transition');
    commitTheme('system', resolveTheme('system'));
    applyTextAnim(true);
    applyPageGlowDisabled(true);
    applyToastHidden(false);
    document.querySelectorAll<HTMLInputElement>('.extras-options input[type="checkbox"]').forEach((input) => {
      input.checked = input.defaultChecked;
    });
    document.querySelectorAll<HTMLInputElement>('input[data-theme-transition]').forEach((input) => {
      input.checked = input.value === THEME_TRANSITION_DEFAULT;
    });
    showToast(t('toastPreferencesReset', currentLang()));
  });
}

/* ── scroll memory ── */

// Every navigation is instant: no animated scroll-to-top and no animated
// scroll restore. The outgoing page records where it was left, and the
// incoming page jumps straight to its remembered offset (or the top).
// The path is read from the swap event because on a history traversal the
// URL has already changed by the time the events fire.
let navToPath = '';
let restoreProjectsOnBack = false;
let reloadRestored = false;

const SCROLL_STORE = 'scroll-positions';

function pageKey(path: string): string {
  return path.replace(/\/+$/, '') || '/';
}

function readScrollMap(): Record<string, number> {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(SCROLL_STORE) ?? '{}');
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function rememberScroll(path: string, y: number) {
  try {
    const map = readScrollMap();
    map[pageKey(path)] = Math.max(0, Math.round(y));
    sessionStorage.setItem(SCROLL_STORE, JSON.stringify(map));
  } catch {}
}

function rememberedScroll(path: string): number {
  const y = readScrollMap()[pageKey(path)];
  return typeof y === 'number' && Number.isFinite(y) ? y : 0;
}

/* ── contributions: rendered with the page, revalidated in place ──
   The calendar is rendered at build time and paints with the page — no
   reveal animation. The freshest calendar is also remembered in localStorage
   and painted before the page is revealed, so a visitor never sees yesterday's
   grid turn into today's. In the background the numbers are revalidated and
   swapped in place, but only while the fresh calendar keeps the same shape
   (week columns and month labels) as the one on screen. A rolling window from
   a later day changes that shape — a new week column pops in and every date
   shifts — so that swap waits for the next load's pre-reveal paint. The API
   response is never served from an HTTP cache. */

const CONTRIB_CACHE_KEY = 'contributions-cache';

/** Read the remembered calendar. Accepts only well-formed entries, so a manual
    edit of localStorage can never break the page. */
function readContribCache(): { sig: string; data: ContributionsData } | null {
  try {
    const parsed = JSON.parse(getStorage(CONTRIB_CACHE_KEY) ?? 'null');
    if (!parsed || typeof parsed.sig !== 'string' || !parsed.data || typeof parsed.data !== 'object') return null;
    const data = parsed.data as ContributionsData;
    if (
      !Array.isArray(data.weeks) || !Array.isArray(data.months)
      || typeof data.total !== 'number' || typeof data.from !== 'string' || typeof data.to !== 'string'
    ) return null;
    for (const week of data.weeks) {
      if (!Array.isArray(week) || week.some((day) => day !== null && typeof day?.date !== 'string')) return null;
    }
    return { sig: parsed.sig, data };
  } catch {
    return null;
  }
}

function writeContribCache(sig: string, data: ContributionsData) {
  try {
    setStorage(CONTRIB_CACHE_KEY, JSON.stringify({ sig, data }));
  } catch {}
}

/** Paint the remembered calendar over the build-time one before the page is
    revealed: the shape may change here, because nothing is on screen yet. */
function paintContribCache() {
  const cached = readContribCache();
  if (!cached) return;
  document.querySelectorAll<HTMLElement>('[data-contrib-grid]').forEach((grid) => {
    const sig = grid.dataset.contribSig ?? '';
    if (!sig || cached.sig === sig) return;
    // Never paint remembered data older than what the build already shows.
    const paintedTo = grid.dataset.contribTo ?? '';
    if (paintedTo && cached.data.to < paintedTo) return;
    grid.dataset.contribSig = cached.sig;
    applyContributions(grid, cached.data);
  });
}

/** True when the freshly fetched calendar matches the painted one in shape:
    same number of week columns and the same month labels in the same
    columns. The numbers may differ; the layout may not. */
function contribLayoutMatches(grid: HTMLElement, data: ContributionsData): boolean {
  const main = grid.parentElement;
  if (!main || main.style.getPropertyValue('--weeks') !== String(data.weeks.length)) return false;
  const spans = main.querySelectorAll<HTMLElement>('.rd-contrib-months span');
  if (spans.length !== data.months.length) return false;
  return data.months.every((month, index) => {
    const span = spans[index];
    return span.textContent === month.label && span.style.getPropertyValue('--week') === String(month.col);
  });
}

/** Rebuild the calendar in place from fresh data (same markup as the build). */
function applyContributions(grid: HTMLElement, data: ContributionsData) {
  const { weeks } = data;
  const main = grid.parentElement;
  const monthsEl = main?.querySelector<HTMLElement>('.rd-contrib-months') ?? null;
  const totalEl = grid.closest('.rd-contrib-section')?.querySelector<HTMLElement>('.rd-head-total') ?? null;
  const rangeEl = grid.closest('.rd-contrib-section')?.querySelector('[data-contrib-range]');

  main?.style.setProperty('--weeks', String(weeks.length));
  if (monthsEl) {
    // Update month labels in place so an unchanged label never flickers.
    const existing = Array.from(monthsEl.children) as HTMLElement[];
    data.months.forEach((month, index) => {
      let span = existing[index];
      if (!span) {
        span = document.createElement('span');
        monthsEl.appendChild(span);
      }
      span.textContent = month.label;
      span.style.setProperty('--week', String(month.col));
    });
    while (monthsEl.children.length > data.months.length) monthsEl.lastElementChild?.remove();
  }

  const days = weeks.flat();
  // When the dates line up cell for cell, patch the squares in place so fresh
  // levels fade in through the background transition. A different grid (the
  // pre-reveal cached paint, or a rolled window) is rebuilt wholesale.
  const existing = Array.from(grid.children) as HTMLElement[];
  const sameDates = existing.length === days.length && days.every((day, index) => {
    const date = !day || day.future ? undefined : day.date;
    return existing[index].dataset.date === date;
  });
  if (sameDates) {
    days.forEach((day, index) => paintContributionCell(existing[index], day));
  } else {
    const cells = document.createDocumentFragment();
    days.forEach((day) => {
      const cell = document.createElement('span');
      paintContributionCell(cell, day);
      cells.appendChild(cell);
    });
    grid.replaceChildren(cells);
  }

  if (totalEl) totalEl.textContent = data.total.toLocaleString('en-US');
  if (rangeEl) rangeEl.textContent = `${data.from} / ${data.to}`;
  grid.dataset.contribTo = data.to;
  updateContribDayVisibility();
}

/** Paint one calendar cell, in place or new: an empty (or placeholder) square
    with no date, or a dated square with a level and tooltips. */
function paintContributionCell(cell: HTMLElement, day: ContributionDay | null) {
  cell.className = 'rd-contrib-cell';
  cell.setAttribute('aria-hidden', 'true');
  if (!day || day.future) {
    cell.removeAttribute('data-level');
    cell.removeAttribute('data-date');
    cell.removeAttribute('data-tip-en');
    cell.removeAttribute('data-tip-sk');
    cell.setAttribute('data-empty', '');
    return;
  }
  cell.removeAttribute('data-empty');
  cell.dataset.level = String(day.level);
  cell.dataset.date = day.date;
  const tip = contributionTooltip(day);
  cell.dataset.tipEn = tip.en;
  cell.dataset.tipSk = tip.sk;
}

function updateContribDayVisibility() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  document.querySelectorAll<HTMLElement>('.rd-contrib-grid').forEach((grid) => {
    let cells = Array.from(grid.querySelectorAll<HTMLElement>('.rd-contrib-cell'));
    const lastDateIndex = cells.findLastIndex((cell) => cell.dataset.date);
    if (lastDateIndex === -1) return;

    // Trailing padding follows the last supplied date, which can be older than today.
    const lastDate = new Date(`${cells[lastDateIndex].dataset.date}T00:00:00`);

    // On a Sunday the painted calendar can end at Saturday with a complete
    // final column, so today has no cell at all and the new week is missing
    // until the refreshed shape is painted on the next load. Append the
    // missing week column(s) up front; the loop below promotes today to a
    // clickable zero day, and the background refresh then matches the new
    // shape and swaps the real numbers in. Capped at two weeks so a very
    // stale build does not grow a long tail of invented empty weeks.
    const lastCellDate = new Date(lastDate);
    lastCellDate.setDate(lastCellDate.getDate() + cells.length - 1 - lastDateIndex);
    let appendedWeeks = 0;
    while (today > lastCellDate && appendedWeeks < 2) {
      for (let i = 0; i < 7; i++) {
        const cell = document.createElement('span');
        paintContributionCell(cell, null);
        grid.appendChild(cell);
      }
      lastCellDate.setDate(lastCellDate.getDate() + 7);
      appendedWeeks++;
    }
    if (appendedWeeks > 0) {
      const main = grid.parentElement;
      const weeks = Number(main?.style.getPropertyValue('--weeks'));
      if (main && Number.isFinite(weeks)) main.style.setProperty('--weeks', String(weeks + appendedWeeks));
      cells = Array.from(grid.querySelectorAll<HTMLElement>('.rd-contrib-cell'));
    }
    cells.forEach((cell, index) => {
      let date = cell.dataset.date ? new Date(`${cell.dataset.date}T00:00:00`) : undefined;
      if (!date && index > lastDateIndex) {
        date = new Date(lastDate);
        date.setDate(date.getDate() + index - lastDateIndex);
      }
      // Today is always a real, clickable day, even when the painted data
      // ends before it (a stale build or cache, or no contributions yet
      // today) and it would otherwise sit in the trailing padding as an
      // empty placeholder with no date or tooltip. The background refresh
      // replaces the zero with the real count when it lands. Earlier
      // missing days stay empty rather than claiming a count for them.
      if (!cell.dataset.date && date?.getTime() === today.getTime()) {
        const pad = (n: number) => String(n).padStart(2, '0');
        const iso = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
        paintContributionCell(cell, { date: iso, count: 0, level: 0 });
      }
      cell.toggleAttribute('data-tomorrow', date?.getTime() === tomorrow.getTime());
      cell.toggleAttribute('data-after-tomorrow', date !== undefined && date > tomorrow);
    });
  });
}

let lastContribRefresh = 0;

async function refreshContributions(grid: HTMLElement, currentSig: string) {
  if (grid.dataset.contribFetching) return;
  grid.dataset.contribFetching = 'true';
  lastContribRefresh = Date.now();
  const data = await fetchContributions(SITE.handle);
  delete grid.dataset.contribFetching;
  if (!data) return;

  const nextSig = contributionSignature(data);
  if (nextSig === currentSig) return;
  writeContribCache(nextSig, data);

  // A different-shaped calendar (a new week column, shifted month labels)
  // would visibly pop in over the painted page, so leave it for the cached
  // pre-reveal paint of the next load instead.
  if (!contribLayoutMatches(grid, data)) return;

  // Fresh numbers on the same shape: swap the calendar in place, no animation.
  grid.dataset.contribSig = nextSig;
  applyContributions(grid, data);
}

let contribReturnListener = false;

function initContributions() {
  document.querySelectorAll<HTMLElement>('[data-contrib-grid]').forEach((grid) => {
    if (grid.dataset.contribInit) return;
    grid.dataset.contribInit = 'true';

    const sig = grid.dataset.contribSig ?? '';
    // The build-time calendar is already visible; only revalidate the numbers.
    void refreshContributions(grid, sig);
  });
  updateContribDayVisibility();

  // A tab left open goes stale: contributions made later today, or a new
  // day rolling over at midnight, never show until a reload. Revalidate
  // when the visitor returns to the tab, throttled so quick tab switches
  // do not refetch. The day-visibility pass runs first so today/tomorrow
  // roll over even before the fresh numbers land.
  if (!contribReturnListener) {
    contribReturnListener = true;
    const revalidateOnReturn = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastContribRefresh < 5 * 60 * 1000) return;
      if (!document.querySelector('[data-contrib-grid]')) return;
      updateContribDayVisibility();
      document.querySelectorAll<HTMLElement>('[data-contrib-grid]').forEach((grid) => {
        void refreshContributions(grid, grid.dataset.contribSig ?? '');
      });
    };
    document.addEventListener('visibilitychange', revalidateOnReturn);
    window.addEventListener('focus', revalidateOnReturn);
  }
}

/* One shared, viewport-anchored tooltip for the contribution graph. Being
   fixed-position and clamped keeps it off the page edges (no sideways scroll)
   and its solid background never lets the cells show through. */
let contribTipAbort: AbortController | undefined;

function initContributionTooltip() {
  const tip = document.querySelector<HTMLElement>('[data-contrib-tip]');
  if (!tip) return;

  contribTipAbort?.abort();
  contribTipAbort = new AbortController();
  const { signal } = contribTipAbort;

  let activeCell: HTMLElement | undefined;
  let tipClearTimer: ReturnType<typeof setTimeout> | undefined;
  let touchStart: { id: number; x: number; y: number } | undefined;

  const cellFrom = (target: EventTarget | null) =>
    target instanceof Element
      ? (target.closest('.rd-contrib-cell:not([data-empty], [data-tomorrow], [data-after-tomorrow])') as HTMLElement | null)
      : null;

  const place = (cell: HTMLElement) => {
    const lang = currentLang();
    const text = (lang === 'sk' ? cell.dataset.tipSk : cell.dataset.tipEn) ?? cell.dataset.tipEn;
    if (!text) return;

    const wasVisible = !!activeCell;
    if (activeCell !== cell) {
      activeCell?.removeAttribute('data-contrib-active');
      cell.setAttribute('data-contrib-active', '');
      activeCell = cell;
    }
    clearTimeout(tipClearTimer);
    tipClearTimer = undefined;
    tip.textContent = text;

    // the closed tip keeps its layout box, so it can be measured while hidden
    const w = tip.offsetWidth;
    const h = tip.offsetHeight;
    const rect = cell.getBoundingClientRect();
    const pad = 8;
    const center = rect.left + rect.width / 2;
    const left = Math.min(Math.max(center, pad + w / 2), window.innerWidth - pad - w / 2);
    const above = rect.top - h - 8;
    const top = above >= pad ? above : Math.min(rect.bottom + 8, window.innerHeight - pad - h);

    if (!wasVisible) {
      // land on the first date without gliding in from the previous spot
      tip.style.transition = 'none';
      tip.style.left = `${left}px`;
      tip.style.top = `${top}px`;
      void tip.offsetWidth;
      tip.style.transition = '';
      tip.dataset.open = 'true';
      return;
    }

    // already open: the offsets transition, so the tip glides to the next date
    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
  };

  const hide = () => {
    if (!activeCell) return;
    activeCell.removeAttribute('data-contrib-active');
    activeCell = undefined;
    delete tip.dataset.open;
    // keep the text while it fades out, then release it
    clearTimeout(tipClearTimer);
    tipClearTimer = setTimeout(() => {
      tipClearTimer = undefined;
      if (!activeCell) tip.textContent = '';
    }, 240);
  };

  document.querySelectorAll<HTMLElement>('[data-contrib-grid]').forEach((grid) => {
    grid.addEventListener('pointerover', (event) => {
      if (event.pointerType === 'touch') return;
      const cell = cellFrom(event.target);
      if (cell) place(cell);
    }, { signal });
    grid.addEventListener('pointerout', (event) => {
      if (event.pointerType === 'touch') return;
      const cell = cellFrom(event.target);
      if (!cell) return;
      // moving straight onto a neighbouring day should just update the tip
      if (cellFrom(event.relatedTarget)) return;
      hide();
    }, { signal });
  });

  window.addEventListener('scroll', hide, { passive: true, signal });
  window.addEventListener('pointermove', (event) => {
    if (touchStart?.id !== event.pointerId) return;
    // A tap can move slightly before the finger lifts.
    if (Math.hypot(event.clientX - touchStart.x, event.clientY - touchStart.y) < 8) return;
    touchStart = undefined;
    hide();
  }, { passive: true, signal });
  const endTouch = (event: PointerEvent) => {
    if (touchStart?.id === event.pointerId) touchStart = undefined;
  };
  window.addEventListener('pointerup', endTouch, { signal });
  window.addEventListener('pointercancel', endTouch, { signal });
  window.addEventListener('pointercancel', hide, { signal });
  window.addEventListener('resize', hide, { signal });
  window.addEventListener('blur', hide, { signal });
  // Taps outside an interactive date dismiss the touch tooltip.
  document.addEventListener(
    'pointerdown',
    (event) => {
      const cell = cellFrom(event.target);
      if (!cell) hide();
      else if (event.pointerType === 'touch' && event.isPrimary) {
        touchStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
        place(cell);
      }
    },
    { signal }
  );
}

window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  if (currentThemeMode() === 'system') applyTheme('system');
});

document.addEventListener('click', (e) => {
  const target = e.target as Element | null;
  if (!target?.closest('.crumb-menu, .theme-menu, .lang-menu')) closeAllMenus();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeAllMenus();
});

// Android Chrome can drop the tab favicon when returning with the system back
// gesture (history/bfcache restore does not always repaint it). Re-pointing the
// icon links forces the browser to re-read and display them again.
let iconBust = false;
let iconRefreshTimer: ReturnType<typeof setTimeout> | undefined;

function refreshFavicon() {
  iconBust = !iconBust;
  document.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="apple-touch-icon"]').forEach((link) => {
    const base = link.dataset.baseHref ?? link.getAttribute('href');
    if (!base) return;
    link.dataset.baseHref = base;
    const url = new URL(base, location.href);
    if (iconBust) url.searchParams.set('r', '2');
    link.setAttribute('href', url.href);
  });
}

function scheduleFaviconRefresh() {
  if (iconRefreshTimer) return;
  iconRefreshTimer = setTimeout(() => {
    iconRefreshTimer = undefined;
    refreshFavicon();
  }, 150);
}

window.addEventListener('popstate', scheduleFaviconRefresh);
window.addEventListener('pageshow', (e) => {
  if (e.persisted) scheduleFaviconRefresh();
});

const TAGLINE_PAUSE_KEY = 'tagline-pause';
const TAGLINE_INTERVAL_MS = 8000;
const TAGLINE_FADE_MS = 480;

let taglineIndex = 0;
let taglineAnimate = false;
let taglineInterval: number | undefined;
let taglineFadeTimer: number | undefined;
let firstRotation = true;

function updateTagline() {
  const el = document.querySelector<HTMLElement>('[data-tagline]');
  if (!el) return;
  el.dataset.taglineIndex = String(taglineIndex);
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hadAnimation = el.classList.contains('tagline-animate');
  el.style.opacity = '';
  el.style.transform = '';
  el.classList.remove('tagline-animate', 'tagline-fadeout');
  if (hadAnimation) void el.offsetWidth;
  if (!reduce && taglineAnimate) el.classList.add('tagline-animate');
}

function startTaglineRotation() {
  window.clearTimeout(taglineInterval);
  window.clearTimeout(taglineFadeTimer);
  taglineFadeTimer = undefined;
  if (!document.querySelector('[data-tagline]') || getStorage(TAGLINE_PAUSE_KEY) === 'on') return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (firstRotation && !reduce) {
    taglineFadeTimer = window.setTimeout(() => {
      const el = document.querySelector<HTMLElement>('[data-tagline]');
      if (!el) return;
      el.style.opacity = '1';
      el.classList.remove('tagline-animate');
      el.classList.add('tagline-fadeout');
    }, TAGLINE_INTERVAL_MS - TAGLINE_FADE_MS);
    taglineInterval = window.setTimeout(() => {
      window.clearTimeout(taglineFadeTimer);
      taglineFadeTimer = undefined;
      const el = document.querySelector<HTMLElement>('[data-tagline]');
      if (el) {
        el.style.transform = 'translateY(5px)';
        el.classList.remove('tagline-fadeout');
      }
      firstRotation = false;
      taglineIndex = 1;
      taglineAnimate = true;
      updateTagline();
      startTaglineRotation();
    }, TAGLINE_INTERVAL_MS);
  } else {
    taglineInterval = window.setInterval(() => {
      taglineIndex = (taglineIndex + 1) % 2;
      taglineAnimate = true;
      updateTagline();
    }, TAGLINE_INTERVAL_MS);
  }
}

function initTagline() {
  taglineIndex = 0;
  taglineAnimate = false;
  firstRotation = true;
  updateTagline();
  startTaglineRotation();
}

function initTaglinePause() {
  const toggle = document.querySelector<HTMLInputElement>('#tagline-pause-toggle');
  if (!toggle) return;
  toggle.checked = getStorage(TAGLINE_PAUSE_KEY) === 'on';
  toggle.addEventListener('change', () => setStorage(TAGLINE_PAUSE_KEY, toggle.checked ? 'on' : 'off'));
}

let langSwitchTimer: ReturnType<typeof setTimeout> | undefined;

function applyLanguage(lang: 'en' | 'sk') {
  document.documentElement.lang = lang;
  updateLocalizedLabels();
  initTagline();
}

function initLang() {
  document.querySelectorAll<HTMLElement>('[data-lang-value]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const next = btn.dataset.langValue as 'en' | 'sk';
      if (next !== currentLang() && !langSwitchTimer) {
        const root = document.documentElement;
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const doSwitch = () => {
          setStorage('lang', next);
          applyLanguage(next);
        };
        if (reduce) {
          doSwitch();
        } else {
          root.classList.add('lang-switching');
          langSwitchTimer = setTimeout(() => {
            doSwitch();
            requestAnimationFrame(() => {
              root.classList.remove('lang-switching');
              langSwitchTimer = undefined;
            });
          }, 180);
        }
        showToast(t(next === 'sk' ? 'toastLangSk' : 'toastLangEn', next));
      }
      closeAllMenus();
    });
  });
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;

function toastHidden(): boolean {
  return document.documentElement.dataset.toast === 'off';
}

function showToast(message: string) {
  if (toastHidden()) return;
  let toast = document.getElementById('toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    toast.className = 'toast';
    toast.setAttribute('role', 'status');
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  void toast.offsetWidth;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
    toastTimer = undefined;
  }, 2000);
}

function updateAge() {
  const now = new Date();
  let age = now.getFullYear() - SITE.birthDate.getFullYear();
  const hadBirthday =
    now.getMonth() > SITE.birthDate.getMonth() ||
    (now.getMonth() === SITE.birthDate.getMonth() && now.getDate() >= SITE.birthDate.getDate());
  if (!hadBirthday) age--;
  // The markup already carries build-time values, so these writes only fire
  // when a cached page has gone stale — never on a normal load, no pop-in.
  document.querySelectorAll('.age').forEach((el) => {
    const next = String(age);
    if (el.textContent !== next) el.textContent = next;
  });
  const year = String(now.getFullYear());
  document.querySelectorAll('.year').forEach((el) => {
    if (el.textContent !== year) el.textContent = year;
  });
}

const STARS_CACHE_KEY = 'stars-cache';
const STARS_TTL = 6 * 60 * 60 * 1000;

function readStarsCache(): Record<string, { at: number; stars: number }> {
  try {
    const raw = localStorage.getItem(STARS_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeStarsCache(cache: Record<string, { at: number; stars: number }>) {
  try {
    localStorage.setItem(STARS_CACHE_KEY, JSON.stringify(cache));
  } catch {}
}

function updateStarLabel(stat: HTMLElement) {
  const label = t('githubStars', currentLang());
  stat.title = `${stat.dataset.stars} ${label}`;
  const suffix = stat.querySelector('.sr-only');
  if (suffix) suffix.textContent = ` ${label}`;
}

function setStatStars(stat: HTMLElement, stars: number) {
  const count = stars.toLocaleString('en-US');
  stat.dataset.stars = count;
  stat.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${STAR_FILLED_PATH}"/></svg>${count}<span class="sr-only"></span>`;
  updateStarLabel(stat);
}

async function initProjectStars() {
  const cards = Array.from(document.querySelectorAll<HTMLElement>('.proj-item[data-repo]'));
  if (!cards.length) return;
  const cache = readStarsCache();
  const now = Date.now();
  await Promise.all(
    cards.map(async (card) => {
      const repo = card.dataset.repo;
      if (!repo) return;
      const entry = cache[repo];
      const fresh = !!entry && typeof entry.stars === 'number' && now - entry.at <= STARS_TTL;

      let stars: number | null = null;
      if (fresh) {
        stars = entry.stars;
      } else {
        try {
          const res = await fetch(`https://api.github.com/repos/${repo}`, {
            headers: { Accept: 'application/vnd.github+json' },
          });
          if (!res.ok) {
            // fall back to stale cache if the network/rate limit fails
            if (entry) stars = entry.stars;
            else return;
          } else {
            const data = await res.json();
            const fetched = typeof data.stargazers_count === 'number' ? data.stargazers_count : 0;
            stars = fetched;
            cache[repo] = { at: now, stars: fetched };
            writeStarsCache(cache);
          }
        } catch {
          if (entry) stars = entry.stars;
          else return;
        }
      }

      if (stars == null || stars < 3) {
        // remove a stale stat if the count dropped below the gate
        card.querySelector('.proj-stat')?.remove();
        return;
      }

      const title = card.querySelector<HTMLElement>('.proj-title');
      if (!title) return;
      const existing = card.querySelector<HTMLElement>('.proj-stat');
      if (existing) {
        if (existing.dataset.stars !== stars.toLocaleString('en-US')) setStatStars(existing, stars);
      } else {
        const stat = document.createElement('span');
        stat.className = 'proj-stat';
        setStatStars(stat, stars);
        title.appendChild(stat);
      }
    })
  );
}

/* ── games page: manifest from the play repo ──
   The listing fetches games.json at runtime so a new game pushed to the
   play repo appears here without a website rebuild. The last manifest is
   cached and painted first (like the contribution graph), then refreshed.
   Cards are clones of the ProjectCard template in games.astro, filled with
   textContent and allowlisted SVG shapes only — manifest strings are never
   injected as HTML. */
const GAMES_MANIFEST_URL = 'https://yungsamd17.github.io/play/games.json';
const GAMES_CACHE_KEY = 'games-cache';

interface GameIconShape {
  kind: 'path' | 'circle';
  d?: string;
  cx?: number;
  cy?: number;
  r?: number;
  fill?: string;
}

interface GameEntry {
  slug: string;
  title: string;
  description: string;
  tags: string[];
  accent: string;
  accent2?: string;
  iconBg?: string;
  icon?: { viewBox?: string; shapes?: GameIconShape[] };
  playUrl: string;
  sourceUrl: string;
}

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

function validGame(game: unknown): game is GameEntry {
  if (!game || typeof game !== 'object') return false;
  const g = game as Record<string, unknown>;
  return (
    typeof g.slug === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(g.slug) &&
    typeof g.title === 'string' && g.title.length > 0 &&
    typeof g.description === 'string' &&
    Array.isArray(g.tags) && g.tags.every((tag) => typeof tag === 'string') &&
    typeof g.accent === 'string' && HEX_COLOR.test(g.accent) &&
    typeof g.playUrl === 'string' && g.playUrl.startsWith('https://yungsamd17.github.io/play/') &&
    typeof g.sourceUrl === 'string' && g.sourceUrl.startsWith('https://github.com/yungsamd17/play/')
  );
}

function gameIcon(game: GameEntry): Node {
  const shapes = game.icon?.shapes;
  if (Array.isArray(shapes) && shapes.length) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'game-icon');
    svg.setAttribute('viewBox', /^[0-9. -]+$/.test(game.icon?.viewBox ?? '') ? game.icon!.viewBox! : '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const fillFor = (fill?: string) =>
      fill === 'accent' ? game.accent
      : fill === 'accent2' && game.accent2 && HEX_COLOR.test(game.accent2) ? game.accent2
      : fill === 'bg' ? 'var(--bg)'
      : fill && HEX_COLOR.test(fill) ? fill
      : game.accent;
    for (const shape of shapes) {
      if (shape.kind === 'path' && typeof shape.d === 'string' && /^[0-9a-zA-Z .,+-]+$/.test(shape.d)) {
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', shape.d);
        path.setAttribute('fill', fillFor(shape.fill));
        svg.appendChild(path);
      } else if (
        shape.kind === 'circle' &&
        [shape.cx, shape.cy, shape.r].every((n) => typeof n === 'number' && Number.isFinite(n))
      ) {
        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle.setAttribute('cx', String(shape.cx));
        circle.setAttribute('cy', String(shape.cy));
        circle.setAttribute('r', String(shape.r));
        circle.setAttribute('fill', fillFor(shape.fill));
        svg.appendChild(circle);
      }
    }
    if (svg.childNodes.length) return svg;
  }
  const mono = document.createElement('span');
  mono.className = 'proj-mono';
  mono.textContent = game.title.charAt(0);
  return mono;
}

function renderGames(games: GameEntry[]) {
  const grid = document.querySelector<HTMLElement>('[data-games-grid]');
  const template = document.querySelector<HTMLTemplateElement>('[data-game-card-template]');
  const count = document.querySelector<HTMLElement>('[data-games-count]');
  const error = document.querySelector<HTMLElement>('[data-games-error]');
  if (!grid || !template) return;
  if (count) count.textContent = String(games.length);
  if (error) error.hidden = games.length > 0;
  const cards = games.map((game) => {
    const card = (template.content.firstElementChild as HTMLElement).cloneNode(true) as HTMLElement;
    card.style.setProperty('--accent', game.accent);
    if (game.iconBg && HEX_COLOR.test(game.iconBg)) card.style.setProperty('--icon-bg', game.iconBg);
    else card.style.removeProperty('--icon-bg');
    const playPath = new URL(game.playUrl).pathname;
    const overlay = card.querySelector<HTMLAnchorElement>('.proj-overlay');
    if (overlay) {
      overlay.href = playPath;
      overlay.setAttribute('aria-label', game.title);
    }
    const iconWrap = card.querySelector<HTMLElement>('.proj-icon-wrap');
    if (iconWrap) iconWrap.replaceChildren(gameIcon(game));
    const title = card.querySelector<HTMLElement>('.proj-title');
    if (title) title.textContent = game.title;
    const links = card.querySelectorAll<HTMLAnchorElement>('.proj-link');
    if (links[0]) links[0].href = playPath;
    if (links[1]) links[1].href = game.sourceUrl;
    // Manifest descriptions are English; both language slots show the same
    // text so the language toggle never blanks the card.
    card.querySelectorAll<HTMLElement>('.proj-desc span').forEach((span) => {
      span.textContent = game.description;
    });
    const meta = card.querySelector<HTMLElement>('.proj-meta');
    if (meta) {
      meta.replaceChildren(
        ...game.tags.map((tag) => {
          const chip = document.createElement('span');
          chip.className = 'proj-lang';
          chip.textContent = tag;
          return chip;
        })
      );
    }
    return card;
  });
  grid.replaceChildren(...cards);
}

function parseGamesManifest(data: unknown): GameEntry[] | null {
  if (!data || typeof data !== 'object') return null;
  const games = (data as Record<string, unknown>).games;
  if (!Array.isArray(games)) return null;
  const valid = games.filter(validGame);
  return valid.length ? valid : null;
}

async function initGames() {
  const grid = document.querySelector<HTMLElement>('[data-games-grid]');
  if (!grid) return;
  let painted = false;
  try {
    const cached = parseGamesManifest(JSON.parse(getStorage(GAMES_CACHE_KEY) ?? 'null'));
    if (cached) {
      renderGames(cached);
      painted = true;
    }
  } catch {}
  try {
    const res = await fetch(GAMES_MANIFEST_URL, { cache: 'no-cache' });
    if (!res.ok) throw new Error(String(res.status));
    const data: unknown = await res.json();
    const games = parseGamesManifest(data);
    if (!games) throw new Error('invalid manifest');
    setStorage(GAMES_CACHE_KEY, JSON.stringify(data));
    renderGames(games);
  } catch {
    if (!painted) {
      grid.replaceChildren();
      const error = document.querySelector<HTMLElement>('[data-games-error]');
      if (error) error.hidden = false;
    }
  }
}

function initHistoryBack() {
  const button = document.querySelector<HTMLButtonElement>('[data-history-back]');
  if (!button || history.length < 2) return;
  const navigation = (window as Window & { navigation?: { canGoBack: boolean } }).navigation;
  const externalReferrer = document.referrer && new URL(document.referrer).origin !== location.origin;
  const hasPrevious = navigation
    ? navigation.canGoBack || externalReferrer
    : history.state?.index > 0 || Boolean(document.referrer);
  if (!hasPrevious) return;
  button.hidden = false;
  button.addEventListener('click', () => history.back());
}

function initPage() {
  initToolbarMenus();
  initTheme();
  initTextAnim();
  initPageGlow();
  initToastToggle();
  initThemeTransitionPicker();
  initTaglinePause();
  initResetPreferences();
  initHistoryBack();
  // The site's navigation handlers manage scroll restoration.
  history.scrollRestoration = 'manual';
  // A reload (mobile pull-to-refresh included) restores the last recorded
  // offset instantly; a pull while already at the top records 0, so the page
  // stays at the top instead of animating back to a stale position.
  if (!reloadRestored) {
    reloadRestored = true;
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    if (nav?.type === 'reload') {
      const target = pageKey(location.pathname) === '/' ? rememberedScroll(location.pathname) : 0;
      window.scrollTo({ top: target, left: 0, behavior: 'instant' });
    }
  }
  // The remembered calendar replaces the build-time one while the page is
  // still hidden, so weeks and month labels never visibly reshuffle.
  paintContribCache();
  // Reveal the page now that the scroll position is correct.
  document.documentElement.style.visibility = '';
  initLang();
  updateLocalizedLabels();
  initCopyButtons();
  updateAge();
  initTagline();
  initContributions();
  initContributionTooltip();
  void initProjectStars();
  void initGames();
}

document.addEventListener('astro:before-swap', (event) => {
  // On a history traversal the URL has already changed by now, so take the
  // paths from the event instead of location.
  const fromPath = event.from.pathname;
  const toPath = event.to.pathname;
  navToPath = pageKey(toPath);
  restoreProjectsOnBack = event.navigationType === 'traverse' && event.direction === 'back'
    && (pageKey(fromPath) === '/website' || pageKey(fromPath) === '/games') && navToPath === '/projects';
  // The homepage remembers its scroll position across visits.
  if (pageKey(fromPath) === '/') rememberScroll(fromPath, window.scrollY);
  clearTimeout(langSwitchTimer);
  langSwitchTimer = undefined;
  document.documentElement.classList.remove('lang-switching');
  window.clearTimeout(taglineInterval);
  taglineInterval = undefined;
  window.clearTimeout(taglineFadeTimer);
  taglineFadeTimer = undefined;
  clearTimeout(toastTimer);
  toastTimer = undefined;
  const { newDocument } = event;
  newDocument.documentElement.dataset.theme = document.documentElement.dataset.theme;
  newDocument.documentElement.dataset.themeMode = document.documentElement.dataset.themeMode;
  newDocument.documentElement.lang = document.documentElement.lang;
  if (document.documentElement.classList.contains('dark')) newDocument.documentElement.classList.add('dark');
  else newDocument.documentElement.classList.remove('dark');
  if (textAnimDisabled()) newDocument.documentElement.dataset.textanim = 'off';
  else delete newDocument.documentElement.dataset.textanim;
  if (pageGlowDisabled()) newDocument.documentElement.dataset.pageglow = 'off';
  else delete newDocument.documentElement.dataset.pageglow;
  if (toastHidden()) newDocument.documentElement.dataset.toast = 'off';
  else delete newDocument.documentElement.dataset.toast;
});

document.addEventListener('astro:after-swap', () => {
  const toPath = navToPath || pageKey(location.pathname);
  navToPath = '';

  // Astro has already restored the offset stored for the Projects history entry.
  if (restoreProjectsOnBack) {
    restoreProjectsOnBack = false;
    return;
  }

  const target = toPath === '/' ? rememberedScroll(toPath) : 0;
  window.scrollTo({ top: target, left: 0, behavior: 'instant' });
});

document.addEventListener('astro:page-load', initPage);

// GoatCounter visit counts. The script's automatic counting is disabled in
// BaseHead.astro (no_onload) because ClientRouter swaps pages without a
// reload; astro:page-load fires on the first load and after every swap, so
// counting here covers each page exactly once. Only the first count keeps
// the real referrer, later ones are internal navigation.
type GoatCounter = {
  count?: (options: { path: string; referrer?: () => string }) => void;
};
let countedFirstPage = false;
document.addEventListener('astro:page-load', () => {
  const goatcounter = (window as { goatcounter?: GoatCounter }).goatcounter;
  if (!goatcounter?.count) return;
  goatcounter.count({
    path: location.pathname + location.search,
    ...(countedFirstPage ? { referrer: () => '' } : {}),
  });
  countedFirstPage = true;
});

// Keep the homepage's remembered scroll position fresh on reload.
window.addEventListener('pagehide', () => {
  if (pageKey(location.pathname) === '/') rememberScroll(location.pathname, window.scrollY);
});
