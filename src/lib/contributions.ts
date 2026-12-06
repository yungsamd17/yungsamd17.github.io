export interface ContributionDay {
  date: string;
  count: number;
  level: number;
  /** A day in the current week GitHub has not reported yet: an empty
      placeholder that finishes the column and never shows a tooltip. */
  future?: boolean;
}

export interface ContributionsData {
  /** 7-day columns, oldest first. `null` pads a partial first/last week. */
  weeks: (ContributionDay | null)[][];
  total: number;
  months: { label: string; col: number }[];
  from: string;
  to: string;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const tooltipDateOptions = { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' } as const;
const tooltipDateEn = new Intl.DateTimeFormat('en-US', tooltipDateOptions);
const tooltipDateSk = new Intl.DateTimeFormat('sk-SK', tooltipDateOptions);

export function contributionTooltip(day: ContributionDay) {
  const date = new Date(`${day.date}T00:00:00Z`);
  const valid = !Number.isNaN(date.getTime());
  const countSk = day.count === 1 ? 'príspevok' : day.count >= 2 && day.count <= 4 ? 'príspevky' : 'príspevkov';
  return {
    en: `${day.count} ${day.count === 1 ? 'contribution' : 'contributions'} on ${valid ? tooltipDateEn.format(date) : day.date}`,
    sk: `${day.count} ${countSk} · ${valid ? tooltipDateSk.format(date) : day.date}`,
  };
}

/** Turn a flat list of contribution days into the calendar grid. */
function buildContributions(days: unknown): ContributionsData | null {
  if (!Array.isArray(days) || days.length === 0) return null;

  const valid = (days as ContributionDay[])
    .filter((d) => typeof d?.date === 'string' && typeof d.count === 'number')
    .map((d) => ({ date: d.date, count: d.count, level: Math.max(0, Math.min(4, d.level ?? 0)) }));
  if (valid.length === 0) return null;

  // Pad the start so the grid always begins on a Sunday, and the end so the
  // final column has seven cells.
  const lead = new Date(`${valid[0].date}T00:00:00Z`).getUTCDay();
  const cells: (ContributionDay | null)[] = [...Array(lead).fill(null), ...valid];
  // Finish the current week with placeholder days so the final column always
  // has seven cells; loading mid-week used to render a short column that grew
  // into view when the numbers refreshed.
  const lastDate = new Date(`${valid[valid.length - 1].date}T00:00:00Z`);
  while (cells.length % 7 !== 0) {
    lastDate.setUTCDate(lastDate.getUTCDate() + 1);
    cells.push({ date: lastDate.toISOString().slice(0, 10), count: 0, level: 0, future: true });
  }

  const weeks: (ContributionDay | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  const months: { label: string; col: number }[] = [];
  // Label a month only where it actually begins in that week (GitHub-style),
  // so a partial first month does not get a stray label at column 0, and so a
  // placeholder day never hints at a month that has not started.
  weeks.forEach((week, col) => {
    const firstOfMonth = week.find((d) => d !== null && !d.future && d.date.endsWith('-01'));
    if (!firstOfMonth) return;
    const month = new Date(`${firstOfMonth.date}T00:00:00Z`).getUTCMonth();
    months.push({ label: MONTHS[month], col });
  });

  return {
    weeks,
    total: valid.reduce((sum, d) => sum + d.count, 0),
    months,
    from: valid[0].date,
    to: valid[valid.length - 1].date,
  };
}

/**
 * Stable fingerprint of a calendar. Used to decide whether freshly fetched data
 * differs from what is already on the page. Covers the dates as well as the
 * counts, so a rolling window counts as new.
 */
export function contributionSignature(data: ContributionsData): string {
  const counts = data.weeks
    .map((week) => week.map((d) => (d ? `${d.date}:${d.count}:${d.level}` : '-')).join(','))
    .join('|');
  const input = `${data.from}|${data.to}|${data.total}|${counts}`;
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

/**
 * GitHub contribution calendar. Uses the public jogruber mirror of GitHub's
 * contribution graph so no token is needed. Any failure returns null and the
 * section is simply left out of the page (build) or left untouched (client).
 */
export async function fetchContributions(handle: string): Promise<ContributionsData | null> {
  try {
    const res = await fetch(`https://github-contributions-api.jogruber.de/v4/${handle}?y=last`, {
      signal: AbortSignal.timeout(8000),
      headers: { Accept: 'application/json' },
      // Always ask the mirror for today's numbers; an HTTP-cached response
      // would keep the graph one build behind for every visitor.
      cache: 'no-store',
    });
    if (!res.ok) return null;

    const payload = (await res.json()) as { contributions?: unknown };
    return buildContributions(payload.contributions);
  } catch {
    return null;
  }
}
