import type { Metadata } from 'next';

import LegalPageLayout from '@/components/LegalPageLayout';
import { LEGAL } from '@/lib/legal';

export const metadata: Metadata = {
  title: `Refund Policy | ${LEGAL.brand}`,
  description: `Refund terms for the ${LEGAL.product}.`,
  robots: { index: true, follow: true },
};

/**
 * The refund policy for a free class. Nothing is sold on this site, so there
 * is nothing to refund; the page stays because the footer links to it and ad
 * platforms check that it exists. If a paid offer is added later, this page
 * needs that offer's real terms, from the client, before it goes live.
 */
export default function RefundPolicyPage() {
  return (
    <LegalPageLayout
      title="Refund Policy"
      effectiveDate={LEGAL.effectiveDate}
      intro={`The ${LEGAL.product} is free. This page explains what that means for payments and refunds.`}
    >
      <h2>1. No payment is taken</h2>
      <p>
        Registering for the {LEGAL.product} costs nothing. We do not ask for a
        card, a UPI payment or a deposit, so there is no charge to refund.
      </p>

      <h2>2. If you were charged</h2>
      <p>
        If money has been taken from you in connection with this class, it did
        not come from this site. Write to us straight away at{' '}
        <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a> with the details and
        we will help you sort it out.
      </p>

      <h2>3. Changing or cancelling your class</h2>
      <p>
        You can move to another batch or cancel at any time by messaging us on
        WhatsApp at <a href={`tel:${LEGAL.phoneHref}`}>{LEGAL.phone}</a>.
      </p>

      <h2>4. Contact</h2>
      <p>
        {LEGAL.entity}, trading as {LEGAL.tradeName}, {LEGAL.address}.
        <br />
        Questions about this policy:{' '}
        <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>
        {' · '}
        <a href={`tel:${LEGAL.phoneHref}`}>{LEGAL.phone}</a>.
      </p>
    </LegalPageLayout>
  );
}
