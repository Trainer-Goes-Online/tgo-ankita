/**
 * / · Bindwithyoga · Free Live Prenatal Yoga Class.
 *
 * The page is prenatal-free-class.html, rendered as static HTML from
 * ./_free-class/landing-body.ts. Its behaviour (the date picker and batch times, the two
 * registration forms, ViewContent) is attached by ./_free-class/register.tsx.
 */
import type { Metadata } from 'next';

import { LANDING_BODY } from './_free-class/landing-body';
import RegisterForms from './_free-class/register';
import { withSlotPicker } from './_free-class/slot-picker';
import { withWaWall } from './_free-class/wa-wall';
import './_free-class/free-class.css';

export const metadata: Metadata = {
  title: 'Free Live Prenatal Yoga Class | Bindwithyoga',
  description:
    'Join a free live prenatal yoga class with Ankita Singh. Prepare for a normal delivery and shorter labour hours. Any week of pregnancy. Live on Zoom.',
};

const LANDING_HTML = withWaWall(withSlotPicker(LANDING_BODY));

export default function Page() {
  return (
    <>
      <main className="fc" dangerouslySetInnerHTML={{ __html: LANDING_HTML }} />
      <RegisterForms />
    </>
  );
}
