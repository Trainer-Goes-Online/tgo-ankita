/**
 * / · Bindwithyoga · Free Live Prenatal Yoga Class.
 *
 * The page is prenatal-free-class.html, rendered as static HTML from
 * ./_free-class/landing-body.ts. Its behaviour (slot picking, the two
 * registration forms, ViewContent) is attached by ./_free-class/register.tsx.
 */
import type { Metadata } from 'next';

import { LANDING_BODY } from './_free-class/landing-body';
import RegisterForms from './_free-class/register';
import './_free-class/free-class.css';

export const metadata: Metadata = {
  title: 'Free Live Prenatal Yoga Class | Bindwithyoga',
  description:
    'Join a free live prenatal yoga class with Ankita Singh. Prepare for a normal delivery and shorter labour hours. Any week of pregnancy. Live on Zoom.',
};

export default function Page() {
  return (
    <>
      <main className="fc" dangerouslySetInnerHTML={{ __html: LANDING_BODY }} />
      <RegisterForms />
    </>
  );
}
