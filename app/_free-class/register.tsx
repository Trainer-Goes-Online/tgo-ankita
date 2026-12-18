'use client';

import { useEffect } from 'react';

import { collectSignals } from '@/lib/client-signals';
import { trackViewItem } from '@/lib/track';

/**
 * The landing page's behaviour, attached to the static markup in
 * ./landing-body.ts. Renders nothing.
 *
 *  - ViewContent, once per session.
 *  - The slot buttons: exactly the source file's <script>, one selected slot
 *    per form, mirrored into that form's hidden `slot` input.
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
};

export default function RegisterForms() {
  useEffect(() => {
    trackViewItem();

    const onClick = (e: MouseEvent) => {
      const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('.slot');
      const group = btn?.closest('.slots');
      if (!btn || !group) return;
      group.querySelectorAll('.slot').forEach((b) => b.classList.remove('sel'));
      btn.classList.add('sel');
      const input = btn.closest('form')?.querySelector<HTMLInputElement>('input[name="slot"]');
      if (input && btn.dataset.slot) input.value = btn.dataset.slot;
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
