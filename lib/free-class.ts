/**
 * The ONE label the analytics layer uses: GA4's item name and Pabbly's
 * `product`. Deliberately NEUTRAL. The Meta dataset carries the health and
 * wellness restriction, which is applied by reading machine-readable surfaces,
 * so no pregnancy or condition word goes into a label that travels.
 */
export const PRODUCT_LABEL = 'Free Live Yoga Class';
export const ITEM_ID = 'bwy-free-class';

/**
 * The free class's bookable slots, exactly as the landing page offers them.
 *
 * No directive: the register route (server) and the thank-you page both read
 * this. The labels are fixed copy, "Today" and "Tomorrow" relative to the day
 * the visitor books. The register route turns the label into a real IST date
 * and time for Pabbly, so the reminder messages can name the actual day.
 */
export const SLOTS = [
  { label: 'Today 6:00 PM', dayOffset: 0, time: '6:00 PM', h: 18, m: 0 },
  { label: 'Today 7:00 PM', dayOffset: 0, time: '7:00 PM', h: 19, m: 0 },
  { label: 'Tomorrow 7:30 AM', dayOffset: 1, time: '7:30 AM', h: 7, m: 30 },
  { label: 'Tomorrow 9:00 AM', dayOffset: 1, time: '9:00 AM', h: 9, m: 0 },
] as const;

export type SlotLabel = (typeof SLOTS)[number]['label'];

export const findSlot = (label: string) => SLOTS.find((s) => s.label === label);

const IST_OFFSET_MS = 330 * 60 * 1000;

/** The slot as a concrete IST date ("2026-12-18") and an ISO start time with
 *  the +05:30 offset, both measured from `now`. */
export function resolveSlot(slot: (typeof SLOTS)[number], now = new Date()) {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  const day = new Date(
    Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() + slot.dayOffset),
  );
  const date = day.toISOString().slice(0, 10);
  const hh = String(slot.h).padStart(2, '0');
  const mm = String(slot.m).padStart(2, '0');
  return { date, startsAt: `${date}T${hh}:${mm}:00+05:30` };
}

/** The community invite on the thank-you page. Empty means not configured. */
export const WHATSAPP_INVITE = process.env.NEXT_PUBLIC_WHATSAPP_INVITE ?? '';
