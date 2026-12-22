/**
 * The ONE label the analytics layer uses: GA4's item name and Pabbly's
 * `product`. Deliberately NEUTRAL. The Meta dataset carries the health and
 * wellness restriction, which is applied by reading machine-readable surfaces,
 * so no pregnancy or condition word goes into a label that travels.
 */
export const PRODUCT_LABEL = 'Free Live Yoga Class';
export const ITEM_ID = 'bwy-free-class';

/**
 * The free class's bookable dates and batch times. EDIT THE DATES HERE: the
 * landing page's date picker, the register route's validation, the thank-you
 * label and Pabbly's class fields all read from these two lists.
 *
 * Every time runs on every date. Times are IST.
 */
export const CLASS_DATES = [
  '2026-12-21',
  '2026-12-22',
  '2026-12-23',
  '2026-12-24',
  '2026-12-28',
  '2026-12-29',
  '2026-12-30',
  '2026-12-31',
] as const;

export const CLASS_TIMES = [
  { key: '07:30', time: '7:30 AM', part: 'Morning' },
  { key: '09:00', time: '9:00 AM', part: 'Morning' },
  { key: '18:00', time: '6:00 PM', part: 'Evening' },
] as const;

/** A batch stops taking bookings this many minutes before it starts. */
export const BOOKING_CUTOFF_MIN = 60;

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-12-21" -> { weekday: 'Mon', day: '21', month: 'Dec' } */
export function dateParts(date: string) {
  const [y, mo, d] = date.split('-').map(Number);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return { weekday: WEEKDAYS[dt.getUTCDay()], day: String(d), month: MONTHS[mo - 1] };
}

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
};

export const SLOTS: Slot[] = CLASS_DATES.flatMap((date) =>
  CLASS_TIMES.map((t) => {
    const { weekday, day, month } = dateParts(date);
    const startsAt = `${date}T${t.key}:00+05:30`;
    return {
      id: `${date}T${t.key}`,
      date,
      time: t.time,
      label: `${weekday}, ${day} ${month} · ${t.time}`,
      startsAt,
      startMs: Date.parse(startsAt),
    };
  }),
);

export const findSlot = (id: string) => SLOTS.find((s) => s.id === id);

/** Still bookable: starts at least BOOKING_CUTOFF_MIN minutes from `now`. */
export const isOpen = (slot: Slot, now = Date.now()) =>
  slot.startMs - now >= BOOKING_CUTOFF_MIN * 60 * 1000;

/** The community invite on the thank-you page. Empty means not configured. */
export const WHATSAPP_INVITE = process.env.NEXT_PUBLIC_WHATSAPP_INVITE ?? '';
