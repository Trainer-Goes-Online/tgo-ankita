/**
 * The ONE label the analytics layer uses: GA4's item name and Pabbly's
 * `product`. Deliberately NEUTRAL. The Meta dataset carries the health and
 * wellness restriction, which is applied by reading machine-readable surfaces,
 * so no pregnancy or condition word goes into a label that travels.
 */
export const PRODUCT_LABEL = 'Free Live Yoga Class';
export const ITEM_ID = 'bwy-free-class';

/**
 * The free class's bookable dates and batch times. EDIT THE SCHEDULE HERE: the
 * landing page's date picker, the trimester question, the register route's
 * validation, the thank-you label and Pabbly's class fields all read from it.
 *
 * Times are IST. Every time runs on every date, except the batches listed in
 * SKIPPED_SLOTS.
 *
 * Two kinds of dates:
 *  - CLASS_DATES: one-off dates, open to everyone.
 *  - The weekly schedule from WEEKLY_FROM to WEEKLY_UNTIL: every Mon to Thu,
 *    but each trimester only sees its own weekdays (TRIMESTERS below), so the
 *    page asks "Which trimester are you in?" before showing these dates.
 */
export const CLASS_DATES = [
  '2026-12-21',
  '2026-12-22',
  '2026-12-23',
  '2026-12-24',
  '2026-12-28',
  '2026-12-29',
  '2026-12-30',
  /* 31 Dec: no class (client unavailable), shown with every batch greyed out.
     1 Jan: the 6 PM batch only, 7:30 and 9:00 shown greyed out. */
  '2026-12-31',
  '2027-01-01',
] as const;

export const CLASS_TIMES = [
  { key: '07:30', time: '7:30 AM', part: 'Morning' },
  { key: '09:00', time: '9:00 AM', part: 'Morning' },
  { key: '18:00', time: '6:00 PM', part: 'Evening' },
] as const;

/**
 * Batches that do not run: "date T time". They cannot be booked, and the form
 * shows them greyed out like a closed batch (client, 29 Dec 2026).
 */
export const SKIPPED_SLOTS: readonly string[] = [
  '2026-12-31T07:30',
  '2026-12-31T09:00',
  '2026-12-31T18:00',
  '2027-01-01T07:30',
  '2027-01-01T09:00',
];

/** The weekly, trimester-based schedule: first and last date it generates. */
export const WEEKLY_FROM = '2027-01-04';
export const WEEKLY_UNTIL = '2027-03-31';

/**
 * The trimester question, shown as a pop-up on every page load from
 * QUESTION_LIVE_FROM: midnight IST on 2 Jan (client). 1 Jan 6 PM is the last
 * batch before it; between its booking cut-off and midnight nothing is bookable.
 * `days` are weekdays: 0 Sun, 1 Mon, 2 Tue, 3 Wed, 4 Thu, 5 Fri, 6 Sat.
 * An option with no days cannot book: `early` (Week 1-5) is told to come
 * back from Week 6 (client, Dec 2026).
 */
export const QUESTION_LIVE_FROM = '2027-01-02T00:00:00+05:30';

export const TRIMESTERS: readonly {
  key: string;
  title: string;
  weeks: string;
  label: string;
  days: readonly number[];
}[] = [
  { key: 'early', title: 'Trimester 1 (Early)', weeks: 'Week 1 to Week 5', label: 'Week 1-5', days: [] },
  { key: 't12', title: 'Trimester 1 & 2', weeks: 'Week 6 to Week 24', label: 'Trimester 1 & 2 (Week 6-24)', days: [1, 2, 3] },
  { key: 't3', title: 'Trimester 3', weeks: 'Week 25 to Week 40', label: 'Trimester 3 (Week 25-40)', days: [1, 3, 4] },
];

/** The option that is told to wait instead of being shown batches. */
export const EARLY_KEY = 'early';
export const findTrimester = (key: unknown) => TRIMESTERS.find((t) => t.key === key);

/** A batch stops taking bookings this many minutes before it starts. */
export const BOOKING_CUTOFF_MIN = 90;

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const weekdayOf = (date: string) => {
  const [y, mo, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
};

/** "2026-12-21" -> { weekday: 'Mon', day: '21', month: 'Dec' } */
export function dateParts(date: string) {
  const [, mo, d] = date.split('-').map(Number);
  return { weekday: WEEKDAYS[weekdayOf(date)], day: String(d), month: MONTHS[mo - 1] };
}

/** Every Mon to Thu from WEEKLY_FROM to WEEKLY_UNTIL, as "YYYY-MM-DD". */
const WEEKLY_DATES: string[] = (() => {
  const days = new Set<number>(TRIMESTERS.flatMap((t) => [...t.days]));
  const out: string[] = [];
  const end = Date.parse(`${WEEKLY_UNTIL}T00:00:00Z`);
  for (let t = Date.parse(`${WEEKLY_FROM}T00:00:00Z`); t <= end; t += 86_400_000) {
    const date = new Date(t).toISOString().slice(0, 10);
    if (days.has(weekdayOf(date))) out.push(date);
  }
  return out;
})();

/** Every date the picker can show, in order. */
export const ALL_DATES: string[] = [...CLASS_DATES, ...WEEKLY_DATES];

export type Slot = {
  /** What the form sends and the thank-you url carries: "2026-12-21T07:30". */
  id: string;
  /** IST date, "2026-12-21". */
  date: string;
  /** "7:30 AM" */
  time: string;
  /** As shown to her and sent to Pabbly: "Mon, 21 Dec · 7:30 AM". */
  label: string;
  /** ISO start with the IST offset: "2026-12-21T07:30:00+05:30". */
  startsAt: string;
  startMs: number;
  /** Weekly-schedule slot: bookable only by a trimester that runs that day. */
  weekly: boolean;
  /** 0 Sun … 6 Sat. */
  weekday: number;
};

export const SLOTS: Slot[] = ALL_DATES.flatMap((date) =>
  CLASS_TIMES.filter((t) => !SKIPPED_SLOTS.includes(`${date}T${t.key}`)).map((t) => {
    const { weekday, day, month } = dateParts(date);
    const startsAt = `${date}T${t.key}:00+05:30`;
    return {
      id: `${date}T${t.key}`,
      date,
      time: t.time,
      label: `${weekday}, ${day} ${month} · ${t.time}`,
      startsAt,
      startMs: Date.parse(startsAt),
      weekly: date >= WEEKLY_FROM,
      weekday: weekdayOf(date),
    };
  }),
);

export const findSlot = (id: string) => SLOTS.find((s) => s.id === id);

/**
 * A one-off date on which every batch is skipped (31 Dec). The picker still
 * shows it, with every time greyed out, until that day is over in IST.
 */
export const isClosedDayShown = (date: string, now = Date.now()) =>
  (CLASS_DATES as readonly string[]).includes(date) &&
  !SLOTS.some((s) => s.date === date) &&
  now < Date.parse(`${date}T00:00:00+05:30`) + 86_400_000;

/** Still bookable: starts at least BOOKING_CUTOFF_MIN minutes from `now`. */
export const isOpen = (slot: Slot, now = Date.now()) =>
  slot.startMs - now >= BOOKING_CUTOFF_MIN * 60 * 1000;

/** Whether this trimester may book this slot (one-off dates: everyone). */
export const fitsTrimester = (slot: Slot, trimester?: string | null) => {
  if (!slot.weekly) return true;
  const t = findTrimester(trimester);
  return Boolean(t && t.days.includes(slot.weekday));
};

/** Whether the page should ask the trimester question now. */
export const questionLive = (now = Date.now()) => now >= Date.parse(QUESTION_LIVE_FROM);

/** The community invite on the thank-you page. Empty means not configured. */
export const WHATSAPP_INVITE = process.env.NEXT_PUBLIC_WHATSAPP_INVITE ?? '';
