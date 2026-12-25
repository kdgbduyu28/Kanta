export type LyricLine = { timeMs: number; line: string };

/** The stamps a line starts with: [mm:ss], [mm:ss.xx], [mm:ss.xxx] or [mm:ss:xx]. */
const LEADING = /^(?:\s*\[\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?\])+/;
const STAMP = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
/** Per-word times some files carry inside the line: <00:12.34> or [00:12.34]. */
const WORD_STAMP = /<\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?>|\[\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?\]/g;
const OFFSET = /^\s*\[offset:\s*([+-]?\d+)\s*\]/im;

/**
 * Parses synced LRC text. Tag lines like [ar:...] are skipped, except [offset:ms], where a positive
 * number shows every line that much earlier. A line with several stamps repeats.
 */
export function parseLrc(text: string): LyricLine[] {
  const offset = Number(OFFSET.exec(text)?.[1] ?? 0);
  const out: LyricLine[] = [];
  for (const raw of text.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/)) {
    const lead = LEADING.exec(raw)?.[0];
    if (!lead) continue;
    const line = raw.slice(lead.length).replace(WORD_STAMP, '').replace(/\s+/g, ' ').trim();
    for (const s of lead.matchAll(STAMP)) {
      const ms = Number((s[3] ?? '0').padEnd(3, '0'));
      out.push({ timeMs: Math.max(0, Number(s[1]) * 60_000 + Number(s[2]) * 1000 + ms - offset), line });
    }
  }
  return out.sort((a, b) => a.timeMs - b.timeMs);
}

/** Index of the line being sung at positionMs; -1 before the first line. */
export function activeLineIndex(lines: LyricLine[], positionMs: number): number {
  let lo = 0;
  let hi = lines.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lines[mid].timeMs <= positionMs) {
      ans = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return ans;
}
