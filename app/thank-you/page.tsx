/**
 * /thank-you · the free class is booked.
 *
 * The page is thank-you.html, rendered as static HTML from
 * ../_free-class/thank-you-body.ts. Two things are filled in here: the
 * WhatsApp community invite (NEXT_PUBLIC_WHATSAPP_INVITE) and, in the browser,
 * the slot she picked (../_free-class/slot-label.tsx).
 */
import type { Metadata } from 'next';

import { WHATSAPP_INVITE } from '@/lib/free-class';
import { LEGAL } from '@/lib/legal';

import SlotLabel from '../_free-class/slot-label';
import { THANK_YOU_BODY } from '../_free-class/thank-you-body';
import '../_free-class/free-class.css';

export const metadata: Metadata = {
  title: 'You Are Booked | Free Prenatal Class',
};

const PLACEHOLDER = 'https://chat.whatsapp.com/REPLACE-WITH-INVITE-CODE';

/* Until the community invite is set, the button opens a WhatsApp chat with
   Ankita's number (the same number the page already gives for changing a
   batch), so the most important step on the page is never a dead link. */
const invite = WHATSAPP_INVITE || `https://wa.me/${LEGAL.phoneHref.replace(/\D/g, '')}`;
const escapeAttr = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

const html = THANK_YOU_BODY.replace(PLACEHOLDER, escapeAttr(invite)).replace(
  /(<a href="[^"]*chat\.whatsapp[^"]*"|<a href="https:\/\/wa\.me\/[^"]*")/,
  '$1 target="_blank" rel="noopener noreferrer"',
);

export default function Page() {
  return (
    <>
      <main className="fc fc-ty" dangerouslySetInnerHTML={{ __html: html }} />
      <SlotLabel />
    </>
  );
}
