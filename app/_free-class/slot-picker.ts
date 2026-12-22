import { CLASS_DATES, CLASS_TIMES, dateParts } from '@/lib/free-class';

/**
 * The date picker and batch times that replace each form's <!--SLOT_PICKER-->.
 *
 * Rendered as static markup with EVERY date and time. Which of them are still
 * bookable depends on the moment she opens the page, so ./register.tsx hides
 * past dates, disables batches that have started, and picks the first open
 * slot on mount. Nothing here is selected until then.
 */
const dates = CLASS_DATES.map((date) => {
  const { weekday, day, month } = dateParts(date);
  return `<button type="button" class="date" data-date="${date}" aria-pressed="false"><span class="dw">${weekday}</span><span class="dd">${day}</span><span class="dm">${month}</span></button>`;
}).join('');

const times = CLASS_TIMES.map(
  (t) =>
    `<button type="button" class="slot" data-time="${t.key}" aria-pressed="false"><span class="sd">${t.part}</span><span class="st">${t.time}</span></button>`,
).join('');

export const SLOT_PICKER = `<div class="picker">
        <span class="lbl">Pick a date</span>
        <div class="dates">${dates}</div>
        <span class="lbl picker-times-lbl">Pick a batch time <span class="picker-day"></span></span>
        <div class="slots times">${times}</div>
        <p class="picker-none" hidden>All batches for these dates are booked. New dates are coming soon, so message us on WhatsApp at 9664044943 to hold a spot.</p>
      </div>`;

export const withSlotPicker = (html: string) => html.replaceAll('<!--SLOT_PICKER-->', SLOT_PICKER);
