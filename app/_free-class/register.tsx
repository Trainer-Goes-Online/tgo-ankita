'use client';

import { useEffect } from 'react';

import { collectSignals } from '@/lib/client-signals';
import { SLOTS, dateParts, isOpen } from '@/lib/free-class';
import { trackViewItem } from '@/lib/track';

/**
 * The landing page's behaviour, attached to the static markup in
 * ./landing-body.ts. Renders nothing.
 *
 *  - ViewContent, once per session.
 *  - The date picker (./slot-picker.ts), per form: dates with no bookable
 *    batch left are hidden, batches that have started (or start within the
 *    cutoff) are disabled, and the first open slot is pre-selected. The chosen
 *    date + time goes into that form's hidden `slot` input as a slot id.
 *  - Both forms submit to /api/register, which records the person in Pabbly and
 *    reports the registration to Meta and GA4, then the visitor is sent to
 *    /thank-you?slot=… as the source file's thank-you page expects.
 *
 * Listeners are delegated from the document, so they work whether or not the
 * markup has been replaced since mount.
 */
const ERRORS: Record<string, string> = {
  'bad-phone': 'Please check your WhatsApp number.',
  'bad-email': 'Please check your email address.',
  'missing-fields': 'Please fill in every field.',
  'bad-slot': 'Please pick a date and a batch time.',
  'slot-closed': 'That batch has just closed. Please pick another time.',
};

const slotId = (date: string, time: string) => `${date}T${time}`;
const openSlot = (id: string) => {
  const s = SLOTS.find((x) => x.id === id);
  return s && isOpen(s) ? s : undefined;
};

/** Show the batch times for `date` in this picker, keep `prefer` if it is
 *  still open, else take the first open one, and mirror it into the form. */
function showDate(picker: HTMLElement, date: string, prefer?: string) {
  picker.querySelectorAll<HTMLButtonElement>('.date').forEach((b) => {
    const on = b.dataset.date === date;
    b.classList.toggle('sel', on);
    b.setAttribute('aria-pressed', String(on));
  });
  const day = picker.querySelector('.picker-day');
  if (day) {
    const { weekday, day: d, month } = dateParts(date);
    day.textContent = `· ${weekday} ${d} ${month}`;
  }
  const times = [...picker.querySelectorAll<HTMLButtonElement>('.times .slot')];
  times.forEach((b) => (b.disabled = !openSlot(slotId(date, b.dataset.time ?? ''))));
  const pick = times.find((b) => !b.disabled && b.dataset.time === prefer) ?? times.find((b) => !b.disabled);
  selectTime(picker, date, pick);
}

function selectTime(picker: HTMLElement, date: string, btn?: HTMLButtonElement) {
  picker.querySelectorAll<HTMLButtonElement>('.times .slot').forEach((b) => {
    const on = b === btn;
    b.classList.toggle('sel', on);
    b.setAttribute('aria-pressed', String(on));
  });
  const input = picker.closest('form')?.querySelector<HTMLInputElement>('input[name="slot"]');
  if (input) input.value = btn ? slotId(date, btn.dataset.time ?? '') : '';
}

/** On mount: hide dates with nothing left to book, open the first one. */
function initPicker(picker: HTMLElement) {
  const dates = [...picker.querySelectorAll<HTMLButtonElement>('.date')];
  dates.forEach((b) => {
    b.hidden = !SLOTS.some((s) => s.date === b.dataset.date && isOpen(s));
  });
  const first = dates.find((b) => !b.hidden);
  if (!first) {
    picker.querySelectorAll<HTMLElement>('.lbl, .dates, .times').forEach((el) => (el.hidden = true));
    const none = picker.querySelector<HTMLElement>('.picker-none');
    if (none) none.hidden = false;
    picker.closest('form')?.querySelector<HTMLButtonElement>('button[type="submit"]')?.setAttribute('disabled', '');
    return;
  }
  showDate(picker, first.dataset.date ?? '');
}

export default function RegisterForms() {
  useEffect(() => {
    trackViewItem();

    document.querySelectorAll<HTMLElement>('.picker').forEach(initPicker);

    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const picker = target?.closest<HTMLElement>('.picker');
      if (!picker) return;
      const dateBtn = target?.closest<HTMLButtonElement>('.date');
      if (dateBtn?.dataset.date) {
        const current = picker.querySelector<HTMLButtonElement>('.times .slot.sel')?.dataset.time;
        showDate(picker, dateBtn.dataset.date, current);
        return;
      }
      const timeBtn = target?.closest<HTMLButtonElement>('.times .slot');
      const date = picker.querySelector<HTMLButtonElement>('.date.sel')?.dataset.date;
      if (timeBtn && !timeBtn.disabled && date) selectTime(picker, date, timeBtn);
    };

    const onSubmit = async (e: SubmitEvent) => {
      const form = e.target as HTMLFormElement | null;
      if (!form?.classList.contains('reg')) return;
      e.preventDefault();

      const button = form.querySelector<HTMLButtonElement>('button[type="submit"]');
      if (!button || button.disabled) return;
      const label = button.textContent ?? '';

      /* The form is display:contents, so the message goes after the button. */
      let err = form.querySelector<HTMLParagraphElement>('.reg-err');
      if (err) err.remove();

      const data = new FormData(form);
      const slot = String(data.get('slot') ?? '');
      if (!openSlot(slot)) {
        err = document.createElement('p');
        err.className = 'reg-err';
        err.setAttribute('role', 'alert');
        err.textContent = slot ? ERRORS['slot-closed'] : ERRORS['bad-slot'];
        button.after(err);
        const picker = form.querySelector<HTMLElement>('.picker');
        if (picker) initPicker(picker);
        return;
      }

      button.disabled = true;
      button.textContent = 'Booking your class…';

      try {
        const res = await fetch('/api/register', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            name: data.get('name'),
            whatsapp: data.get('whatsapp'),
            email: data.get('email'),
            week: data.get('week'),
            slot,
            ...collectSignals(),
          }),
        });
        const json = (await res.json().catch(() => ({}))) as { ok?: boolean; reason?: string; slot?: string };
        if (!res.ok || !json.ok) throw new Error(json.reason || 'failed');

        window.location.assign(`/thank-you?slot=${encodeURIComponent(json.slot || slot)}`);
      } catch (error) {
        const reason = error instanceof Error ? error.message : '';
        err = document.createElement('p');
        err.className = 'reg-err';
        err.setAttribute('role', 'alert');
        err.textContent =
          ERRORS[reason] ??
          'Something went wrong. Please try again, or message us on WhatsApp at 9664044943.';
        button.after(err);
        button.disabled = false;
        button.textContent = label;
      }
    };

    document.addEventListener('click', onClick);
    document.addEventListener('submit', onSubmit);
    return () => {
      document.removeEventListener('click', onClick);
      document.removeEventListener('submit', onSubmit);
    };
  }, []);

  return null;
}
