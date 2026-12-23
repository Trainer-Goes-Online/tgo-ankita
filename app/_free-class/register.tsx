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
 *  - The video testimonials: a thumbnail until tapped, then the player.
 *  - The WhatsApp row (./wa-wall.ts) scrolls on its own and loops, pausing
 *    while hovered, touched or open. Arrows step it, a tap opens that message
 *    full size with prev / next, Esc or a tap outside closes it.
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

/** Full-size viewer for the WhatsApp row. One at a time, built on demand. */
function openWa(start: number) {
  const imgs = [...document.querySelectorAll<HTMLImageElement>('.wa-card:not([aria-hidden]) img')];
  if (!imgs.length) return;
  let i = start;
  const box = document.createElement('div');
  box.className = 'wa-box';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.innerHTML =
    '<span class="wa-n"></span><img alt="WhatsApp message from a Bindwithyoga mother">' +
    '<button type="button" class="wa-x" aria-label="Close">&#215;</button>' +
    '<button type="button" class="wa-l" aria-label="Previous">&#8249;</button>' +
    '<button type="button" class="wa-r" aria-label="Next">&#8250;</button>';
  const img = box.querySelector('img')!;
  const n = box.querySelector('.wa-n')!;
  const show = () => {
    i = (i + imgs.length) % imgs.length;
    img.src = imgs[i].currentSrc || imgs[i].src;
    n.textContent = `${i + 1} / ${imgs.length}`;
  };
  const close = () => {
    box.remove();
    document.removeEventListener('keydown', onKey);
    document.body.style.overflow = '';
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowRight') { i += 1; show(); }
    if (e.key === 'ArrowLeft') { i -= 1; show(); }
  };
  box.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('.wa-l')) { i -= 1; show(); }
    else if (t.closest('.wa-r')) { i += 1; show(); }
    else if (t === box || t.closest('.wa-x')) close();
  });
  document.addEventListener('keydown', onKey);
  document.body.style.overflow = 'hidden';
  document.body.appendChild(box);
  show();
}

type Paused = HTMLElement & { _pause?: (ms: number) => void };

/**
 * Slow continuous scroll of a sideways row that holds its cards TWICE, so
 * wrapping from the middle back to the start is invisible. Used by the
 * WhatsApp row (always) and the video row (only on phones, where it is a
 * row; on desktop it is a grid that does not overflow, so this idles).
 *
 * Built for real phones:
 *  - only whole pixels are written to scrollLeft (mobile browsers can drop
 *    fractional writes, which froze the row);
 *  - hover pauses only for a real mouse (a tap fires a mouseenter with no
 *    mouseleave, which used to pause the row for good);
 *  - it runs even with "reduce motion" on: it is slow and stops on touch.
 * It pauses for 4 s after a touch, wheel or arrow, while a message is open,
 * and for good once a video is playing in the row. Returns a stop function.
 */
function autoScroll(row: HTMLElement | null, speed = 35): () => void {
  if (!row) return () => {};
  let pausedUntil = 0;
  let hover = false;
  let pos = row.scrollLeft;
  let last = performance.now();
  let raf = 0;
  const pause = (ms: number) => { pausedUntil = performance.now() + ms; };
  const tick = (now: number) => {
    const dt = Math.min(64, now - last);
    last = now;
    const half = row.scrollWidth / 2;
    const run =
      !hover &&
      now > pausedUntil &&
      half > row.clientWidth &&
      !document.querySelector('.wa-box') &&
      !row.querySelector('.yt-frame');
    if (run) {
      if (Math.abs(row.scrollLeft - pos) > 3) pos = row.scrollLeft; // she moved it
      pos += (speed * dt) / 1000;
      if (pos >= half) pos -= half;
      const px = Math.floor(pos);
      if (px !== row.scrollLeft) row.scrollLeft = px;
    } else {
      pos = row.scrollLeft;
    }
    raf = requestAnimationFrame(tick);
  };
  const enter = (e: PointerEvent) => { if (e.pointerType === 'mouse') hover = true; };
  const leave = () => { hover = false; };
  const touch = () => pause(4000);
  row.addEventListener('pointerenter', enter);
  row.addEventListener('pointerleave', leave);
  row.addEventListener('touchstart', touch, { passive: true });
  row.addEventListener('wheel', touch, { passive: true });
  (row as Paused)._pause = pause;
  raf = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(raf);
    row.removeEventListener('pointerenter', enter);
    row.removeEventListener('pointerleave', leave);
    row.removeEventListener('touchstart', touch);
    row.removeEventListener('wheel', touch);
  };
}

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

/**
 * Sticky CTA bar: on screen from the top of the page (client, 23 Dec 2026).
 * It hides only while the #book form is on screen, so it never covers it.
 */
function stickyCta(): () => void {
  const bar = document.querySelector<HTMLElement>('.sticky-cta');
  if (!bar) return () => {};
  const show = (on: boolean) => {
    bar.classList.toggle('on', on);
    bar.setAttribute('aria-hidden', String(!on));
    bar.querySelector('a')?.setAttribute('tabindex', on ? '0' : '-1');
  };
  show(true);
  const book = document.getElementById('book');
  if (!book || !('IntersectionObserver' in window)) return () => {};
  const io = new IntersectionObserver(([e]) => show(!e.isIntersecting));
  io.observe(book);
  return () => io.disconnect();
}

/** The hero form shows only this many upcoming dates (client, 23 Dec 2026). */
const HERO_DATES = 3;

/** On mount: hide dates with nothing left to book, open the first one.
    `limit` keeps only the first N dates that still have an open batch. */
function initPicker(picker: HTMLElement, limit?: number) {
  /* Remembered on the element, so a re-run after a closed batch keeps it. */
  if (limit !== undefined) picker.dataset.limit = String(limit);
  const max = Number(picker.dataset.limit || Infinity);
  const dates = [...picker.querySelectorAll<HTMLButtonElement>('.date')];
  let shown = 0;
  dates.forEach((b) => {
    const open = SLOTS.some((s) => s.date === b.dataset.date && isOpen(s));
    b.hidden = !open || shown >= max;
    if (!b.hidden) shown++;
  });
  picker.style.setProperty('--date-cols', String(Math.min(Math.max(shown, 1), 4)));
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

    /* The first picker is the hero form's; #book keeps every date. */
    document.querySelectorAll<HTMLElement>('.picker').forEach((p, i) => initPicker(p, i === 0 ? HERO_DATES : Infinity));
    const stopSticky = stickyCta();
    const stopRows = [
      autoScroll(document.querySelector<HTMLElement>('.wa-row'), 40),
      autoScroll(document.querySelector<HTMLElement>('.yt-grid'), 30),
    ];

    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;

      /* The WhatsApp row: arrows scroll a card-width-ish step, cards open. */
      const nav = target?.closest<HTMLButtonElement>('.wa-nav');
      if (nav) {
        const row = nav.parentElement?.querySelector<HTMLElement>('.wa-row');
        if (row) {
          (row as Paused)._pause?.(4000);
          row.scrollBy({ left: (nav.classList.contains('wa-prev') ? -1 : 1) * row.clientWidth * 0.8, behavior: 'smooth' });
        }
        return;
      }
      const wa = target?.closest<HTMLButtonElement>('.wa-card');
      if (wa?.dataset.wa) {
        openWa(Number(wa.dataset.wa));
        return;
      }

      /* A video testimonial: swap the thumbnail for the player, playing. */
      const yt = target?.closest<HTMLButtonElement>('.yt');
      const id = yt?.dataset.yt;
      if (yt && id && /^[\w-]{11}$/.test(id)) {
        const frame = document.createElement('div');
        frame.className = 'yt-frame';
        const iframe = document.createElement('iframe');
        iframe.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`;
        iframe.title = yt.getAttribute('aria-label') ?? 'Testimonial video';
        iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
        iframe.allowFullscreen = true;
        frame.appendChild(iframe);
        yt.replaceWith(frame);
        return;
      }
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
      stopRows.forEach((stop) => stop());
      stopSticky();
      document.removeEventListener('click', onClick);
      document.removeEventListener('submit', onSubmit);
    };
  }, []);

  return null;
}
