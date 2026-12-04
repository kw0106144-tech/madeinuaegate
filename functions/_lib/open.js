/* ONE rule for «open» (owner decision 2026-12-04, «مفتوحة لاخر يومها», replacing the 2026-11-29 rule «closes today = closed»): a tender,
   an RFQ or a buyer request is OPEN through the END of its closing day in the platform's country — a notice that closes today is OPEN
   until local midnight and CLOSED from the next day, everywhere. The closing date is a calendar day
   (YYYY-MM-DD) and «today» is the local day (TZ_HOURS east of UTC, no daylight saving), never the visitor's or the server's own zone.
   Every server reader imports this module: the assistants' search (lookup.js, which computes the status when it is asked, not on the build
   day) and its index's summary line (tools/build_index.mjs), the opportunities found outside (webopps.js), the members' daily report and
   the partner's morning report (member-daily.js, sultan-daily.js), the owner's daily report (owner-report.js) and the buyer-request
   follow-up (rfq-followup.js). The pages use the same rule in the browser: MIGOPEN / MIGLEFT (site.py EARLY_JS), and the build's counts
   in Python (site.py COUNTS, tools/daily_media/merge.py). functions/_tests/open.test.mjs holds the three together.
   Pure functions: no storage, no network. */
export const TZ_HOURS = 4;                                    // Asia/Dubai
const ISO = /^(\d{4})-(\d{2})-(\d{2})/;
export const SOON_DAYS = 7;                                   // «تنتهي قريباً»: the last 7 open days

/* today's calendar day in the platform's country */
export const localDay = (nowMs = Date.now()) => new Date(nowMs + TZ_HOURS * 3600e3).toISOString().slice(0, 10);
/* the closing day of a value ("2026-12-01", "2026-12-01T10:00:00Z" → "2026-12-01"); "" when it names no day */
export const closingDay = v => { const m = ISO.exec(String(v == null ? "" : v).trim()); return m ? m[0] : ""; };
/* calendar days from today to the closing day (0 = it closes today: still open, its last day; negative = past); null without a date */
export function daysLeft(deadline, nowMs = Date.now()) {
  const m = ISO.exec(String(deadline == null ? "" : deadline).trim()); if (!m) return null;
  const d = localDay(nowMs).split("-").map(Number);
  return Math.round((Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(d[0], d[1] - 1, d[2])) / 864e5);
}
/* THE rule: open = a closing date today or later (a notice without a date is not «open»: its status is unknown) */
export const isOpen = (deadline, nowMs = Date.now()) => { const c = closingDay(deadline); return !!c && c >= localDay(nowMs); };
/* closed = it has a closing date and that day is before today */
export const isClosed = (deadline, nowMs = Date.now()) => { const c = closingDay(deadline); return !!c && c < localDay(nowMs); };
/* "open" | "closing_soon" (open, at most SOON_DAYS days left, its closing day included) | "closed" | "unknown" (no date) */
export function statusOf(deadline, nowMs = Date.now()) {
  const n = daysLeft(deadline, nowMs);
  return n === null ? "unknown" : n < 0 ? "closed" : n <= SOON_DAYS ? "closing_soon" : "open";
}
/* a list's item that has no closing date may still be listed (its status is unknown); one with a date only while it is open */
export const openOrUndated = (deadline, nowMs = Date.now()) => !isClosed(deadline, nowMs);
/* the last day a notice is open: its closing date itself ("" without a date) */
export const lastOpenDay = deadline => closingDay(deadline);
