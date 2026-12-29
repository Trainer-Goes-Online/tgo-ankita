'use client';

import { useEffect } from 'react';

import { collectSignals } from '@/lib/client-signals';
import {
  EARLY_KEY,
  SLOTS,
  TRIMESTERS,
  dateParts,
  findTrimester,
  fitsTrimester,
  isClosedDayShown,
  isOpen,
  questionLive,
} from '@/lib/free-class';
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
 *  - The trimester question (from QUESTION_LIVE_FROM): a pop-up on arrival.
 *    Asked on every page load. Her answer decides which weekly dates the
 *    pickers show, is saved in a cookie and sent with the form. "Change"
 *    re-opens it.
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
  'bad-trimester': 'Please tell us your trimester, then pick a batch.',
};

const now = () => Date.now();

/* ── The trimester question ─────────────────────────────────────────────── */
/* Every selection is written to this cookie straight away; /api/register reads
   it (if the form did not send one) and passes it to the Pabbly webhook. */
const TRI_COOKIE = 'bwy_trimester';
const readTriCookie = () => {
  const m = document.cookie.match(/(?:^|;\s*)bwy_trimester=([^;]+)/);
  const v = m ? decodeURIComponent(m[1]) : null;
  return findTrimester(v) ? v : null;
};
const writeTriCookie = (key: string) => {
  document.cookie = `${TRI_COOKIE}=${encodeURIComponent(key)}; path=/; max-age=${60 * 60 * 24 * 30}; SameSite=Lax`;
};

/* Confirmed answer for THIS page view. Not remembered between loads: the
   question is asked again on every visit and refresh (client, Dec 2026). */
let trimester: string | null = null;

/**
 * Freezes the page behind the pop-up. overflow:hidden on <body> alone does not
 * stop phones (iOS Safari above all) from scrolling the page underneath, so
 * <body> is pinned in place at its scroll position, and everything behind the
 * pop-up is made inert: no taps, no keyboard focus, no screen-reader access.
 * Returns the unlock.
 */
function lockPage(box: HTMLElement): () => void {
  const y = window.scrollY;
  const html = document.documentElement;
  const body = document.body;
  const prev = { html: html.style.cssText, body: body.style.cssText };
  html.style.overflow = 'hidden';
  Object.assign(body.style, { position: 'fixed', top: `-${y}px`, left: '0', right: '0', width: '100%', overflow: 'hidden' });
  const behind = [...body.children].filter((el) => el !== box) as HTMLElement[];
  behind.forEach((el) => el.setAttribute('inert', ''));
  /* A scroll gesture on the dim backdrop goes nowhere. Inside the card it
     scrolls only if the card itself is taller than the screen. */
  const stop = (e: Event) => {
    const card = box.querySelector<HTMLElement>('.tri-card');
    const inCard = card && card.contains(e.target as Node) && card.scrollHeight > card.clientHeight;
    if (!inCard) e.preventDefault();
  };
  box.addEventListener('wheel', stop, { passive: false });
  box.addEventListener('touchmove', stop, { passive: false });
  return () => {
    behind.forEach((el) => el.removeAttribute('inert'));
    html.style.cssText = prev.html;
    body.style.cssText = prev.body;
    window.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior });
  };
}

/** Week 1-5 confirmed: the forms drop their fields and the sticky bar shows
 *  the Week 6 note instead of its button (CSS keys off this class). */
const markEarly = () =>
  document.documentElement.classList.toggle('tri-early-on', trimester === EARLY_KEY && questionLive(now()));

function setTrimester(key: string) {
  trimester = key;
  writeTriCookie(key);
  markEarly();
  document.querySelectorAll<HTMLElement>('.picker').forEach((p) => initPicker(p));
}

/** The pop-up. Tap an option to select it (saved to the cookie at once), then
 *  Confirm. Confirming is the only way out, because the weekly batches cannot
 *  be shown until she has answered. Her last answer comes pre-selected. */
function askTrimester() {
  if (document.querySelector('.tri-box')) return;
  let picked = trimester ?? readTriCookie();
  const box = document.createElement('div');
  box.className = 'tri-box';
  box.innerHTML =
    '<div class="tri-card" role="dialog" aria-modal="true" aria-labelledby="tri-q" aria-describedby="tri-sub">' +
    '<span class="tri-eyebrow">One quick question</span>' +
    '<h2 id="tri-q">Which trimester are you in&nbsp;right&nbsp;now?</h2>' +
    '<p id="tri-sub">We will show you the batches designed for your stage of&nbsp;pregnancy.</p>' +
    '<div class="tri-opts" role="radiogroup" aria-labelledby="tri-q">' +
    TRIMESTERS.map(
      (t) =>
        `<button type="button" role="radio" class="tri-opt" data-tri="${t.key}" aria-checked="false">` +
        `<span class="tri-t">${t.title}</span><span class="tri-w">${t.weeks}</span>` +
        '<span class="tri-dot" aria-hidden="true"></span></button>',
    ).join('') +
    '</div>' +
    '<div class="tri-early" role="status" hidden><b>Our classes begin from Week 6 of pregnancy.</b>' +
    ' Please come back and enroll once you reach Week 6. We would love to have you then.</div>' +
    '<button type="button" class="tri-confirm" disabled></button>' +
    '</div>';
  const confirm = box.querySelector<HTMLButtonElement>('.tri-confirm')!;
  const early = box.querySelector<HTMLElement>('.tri-early')!;
  const mark = () => {
    box.querySelectorAll<HTMLButtonElement>('.tri-opt').forEach((o) => {
      const on = o.dataset.tri === picked;
      o.classList.toggle('sel', on);
      o.setAttribute('aria-checked', String(on));
    });
    confirm.disabled = !picked;
    early.hidden = picked !== EARLY_KEY;
    confirm.innerHTML =
      picked === EARLY_KEY ? 'Okay, Got It' : 'Confirm &amp; See Batches <span aria-hidden="true">&#8594;</span>';
  };
  box.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const opt = t.closest<HTMLButtonElement>('.tri-opt');
    if (opt?.dataset.tri) {
      picked = opt.dataset.tri;
      writeTriCookie(picked);
      mark();
      return;
    }
    if (t.closest('.tri-confirm') && picked) {
      unlock();
      box.remove();
      setTrimester(picked);
    }
  });
  /* Mandatory: Esc does nothing, and Tab stays inside the pop-up. */
  box.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') e.preventDefault();
    if (e.key !== 'Tab') return;
    const items = [...box.querySelectorAll<HTMLButtonElement>('button:not([disabled])')];
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  mark();
  document.body.appendChild(box);
  const unlock = lockPage(box);
  (box.querySelector<HTMLButtonElement>('.tri-opt.sel') ?? box.querySelector<HTMLButtonElement>('.tri-opt'))?.focus();
}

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
  return s && isOpen(s, now()) && fitsTrimester(s, trimester) ? s : undefined;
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
  /* Every time is shown; one that has closed, or does not run that day
     (SKIPPED_SLOTS), is greyed out and cannot be picked. */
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
    bar.querySelectorAll('a, button').forEach((el) => el.setAttribute('tabindex', on ? '0' : '-1'));
  };
  show(true);
  const book = document.getElementById('book');
  if (!book || !('IntersectionObserver' in window)) return () => {};
  const io = new IntersectionObserver(([e]) => show(!e.isIntersecting));
  io.observe(book);
  return () => io.disconnect();
}

/** Both forms show only this many upcoming dates (client, 23 Dec 2026). */
const SHOW_DATES = 3;

/** On mount: hide dates with nothing left to book, open the first one.
    `limit` keeps only the first N dates that still have an open batch. */
function initPicker(picker: HTMLElement, limit?: number) {
  /* Remembered on the element, so a re-run after a closed batch keeps it. */
  if (limit !== undefined) picker.dataset.limit = String(limit);
  picker.classList.add('ready');
  const max = Number(picker.dataset.limit || Infinity);
  const dates = [...picker.querySelectorAll<HTMLButtonElement>('.date')];
  const tri = findTrimester(trimester);
  const triLine = picker.querySelector<HTMLElement>('.picker-tri');
  const triName = picker.querySelector('.picker-tri-name');
  const isEarly = tri?.key === EARLY_KEY;
  if (triLine) triLine.hidden = !(tri && questionLive(now()));
  if (triName && tri) triName.textContent = isEarly ? 'Week 1 to Week 5' : tri.label;
  const pre = picker.querySelector('.picker-tri-pre');
  if (pre) pre.textContent = isEarly ? 'You selected' : 'Showing batches for';
  /* Reset what an earlier run may have hidden. */
  picker.querySelectorAll<HTMLElement>('.lbl, .dates, .times').forEach((el) => (el.hidden = false));
  const none = picker.querySelector<HTMLElement>('.picker-none');
  if (none) none.hidden = true;
  const earlyNote = picker.querySelector<HTMLElement>('.picker-early');
  if (earlyNote) earlyNote.hidden = true;
  const submit = picker.closest('form')?.querySelector<HTMLButtonElement>('button[type="submit"]');
  submit?.removeAttribute('disabled');
  /* Week 1-5: no batches, just the come-back-from-Week-6 note. */
  if (isEarly && questionLive(now())) {
    picker.querySelectorAll<HTMLElement>('.lbl, .dates, .times').forEach((el) => (el.hidden = true));
    if (earlyNote) earlyNote.hidden = false;
    submit?.setAttribute('disabled', '');
    selectTime(picker, '', undefined);
    return;
  }
  const hasOpen = (date?: string) =>
    SLOTS.some((s) => s.date === date && isOpen(s, now()) && fitsTrimester(s, trimester));
  let shown = 0;
  dates.forEach((b) => {
    /* A date with a bookable batch counts toward the limit. A no-class day
       still to come (31 Dec) is shown too, all its times greyed out, but does
       not use up one of the limited places, so a bookable date is not pushed
       out by it. */
    const open = hasOpen(b.dataset.date);
    const closedDay = !open && isClosedDayShown(b.dataset.date ?? '', now());
    b.hidden = !(open || closedDay) || shown >= max;
    /* Nothing to book that day: greyed out and not tappable, like a closed batch. */
    b.disabled = closedDay;
    if (!b.hidden && open) shown++;
  });
  const visible = dates.filter((b) => !b.hidden).length;
  picker.style.setProperty('--date-cols', String(Math.min(Math.max(visible, 1), 4)));
  /* Open on the first date that can actually be booked. */
  const first = dates.find((b) => !b.hidden && hasOpen(b.dataset.date));
  if (!first) {
    picker.querySelectorAll<HTMLElement>('.lbl, .dates, .times').forEach((el) => (el.hidden = true));
    if (none) none.hidden = false;
    picker.closest('form')?.querySelector<HTMLButtonElement>('button[type="submit"]')?.setAttribute('disabled', '');
    return;
  }
  showDate(picker, first.dataset.date ?? '');
}

export default function RegisterForms() {
  useEffect(() => {
    trackViewItem();

    document.querySelectorAll<HTMLElement>('.picker').forEach((p) => initPicker(p, SHOW_DATES));
    if (questionLive(now()) && !trimester) askTrimester();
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
      if (target?.closest('.sticky-change')) {
        askTrimester();
        return;
      }
      const picker = target?.closest<HTMLElement>('.picker');
      if (!picker) return;
      if (target?.closest('.picker-tri-change')) {
        askTrimester();
        return;
      }
      const dateBtn = target?.closest<HTMLButtonElement>('.date');
      if (dateBtn?.disabled) return;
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
      const chosen = SLOTS.find((x) => x.id === slot);
      if (chosen?.weekly && !findTrimester(trimester)) {
        askTrimester();
        return;
      }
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
            trimester,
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
