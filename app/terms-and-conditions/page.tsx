import type { Metadata } from 'next';
import Link from 'next/link';

import LegalPageLayout from '@/components/LegalPageLayout';
import { LEGAL, LEGAL_STRUCTURE_KNOWN } from '@/lib/legal';

export const metadata: Metadata = {
  title: `Terms and Conditions | ${LEGAL.brand}`,
  description: `The terms that apply when you join the ${LEGAL.product}.`,
  robots: { index: true, follow: true },
};

export default function TermsPage() {
  return (
    <LegalPageLayout
      title="Terms and Conditions"
      effectiveDate={LEGAL.effectiveDate}
      intro={`These terms apply when you register for or take part in the ${LEGAL.product}. By registering you agree to them.`}
    >
      {/* The legal structure is NAMED ONLY WHEN IT IS KNOWN. Asserting one is
          not a detail: it decides who the counterparty is, who is liable, and
          which name has to match the PAN and the gateway's merchant record.
          LEGAL.structure is empty, so this sentence runs without the phrase,
          which asserts nothing untrue. Fill the field and the sentence
          reshapes itself around it. */}
      <h2>1. Who we are</h2>
      <p>
        The class is provided by {LEGAL.entity}
        {LEGAL_STRUCTURE_KNOWN ? `, ${LEGAL.structure},` : ','} trading as{' '}
        {LEGAL.tradeName}, {LEGAL.address}.
      </p>

      <h2>2. What you are registering for</h2>
      <p>
        One free live prenatal yoga class with Ankita Singh, about 60 minutes,
        delivered on Zoom at the batch time you choose when you register,
        followed by time for questions. There is no fee, and registering does
        not commit you to anything further.
      </p>

      <h2>3. Classes and scheduling</h2>
      <ul>
        <li>
          The class runs live at the time you chose. Your Zoom joining link is
          emailed to you separately, and reminders are sent on WhatsApp.
        </li>
        <li>
          To move to another batch, message us on WhatsApp at {LEGAL.phone}.
        </li>
        <li>
          We may move a class for reasons outside our control. Registered
          participants will be told as early as possible.
        </li>
        <li>You are responsible for your own internet access and device.</li>
      </ul>

      <h2>4. Health disclaimer</h2>
      <p>
        The class is educational and for general wellness only.{' '}
        <strong>It is not medical advice</strong> and does not replace care from
        your doctor or gynaecologist. Prenatal yoga supports your pregnancy; it
        cannot guarantee a normal delivery or any particular outcome, and
        decisions about your delivery rest with your medical team.
      </p>
      <p>
        If you have a high-risk pregnancy, placenta previa, a history of
        pre-term labour, high blood pressure, gestational diabetes or any
        complication, consult your doctor before starting or altering any
        physical practice. Stop immediately and seek medical help if you feel
        pain, dizziness, bleeding or breathlessness. You take part at your own
        risk.
      </p>

      <h2>5. Your access</h2>
      <ul>
        <li>Access is personal to you and must not be shared or resold.</li>
        <li>
          Recording, redistributing or republishing any session or guide is not
          permitted.
        </li>
        <li>
          We may withdraw access for abusive conduct toward staff or other
          participants.
        </li>
      </ul>

      <h2>6. Intellectual property</h2>
      <p>
        All class content and materials remain the property of {LEGAL.entity}. You get a personal, non-transferable
        licence to use them for your own benefit.
      </p>

      <h2>7. Results</h2>
      <p>
        We describe what participants commonly notice. We do not promise a
        specific outcome, and results vary with individual circumstances,
        consistency and health status.
      </p>

      <h2>8. Fees</h2>
      <p>
        The class is free and no payment is taken. See our{' '}
        <Link href="/refund-policy">Refund Policy</Link>.
      </p>

      <h2>9. Liability</h2>
      <p>
        To the extent permitted by law, we are not liable for any loss arising
        from your taking part in the free class. Nothing in these
        terms limits liability that cannot lawfully be limited.
      </p>

      <h2>10. Governing law</h2>
      <p>
        These terms are governed by the laws of India, and the courts of{' '}
        {LEGAL.jurisdiction} have exclusive jurisdiction.
      </p>

      <h2>11. Contact</h2>
      <p>
        {LEGAL.entity}, trading as {LEGAL.tradeName}, {LEGAL.address}.
        <br />
        <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>
        {' · '}
        <a href={`tel:${LEGAL.phoneHref}`}>{LEGAL.phone}</a>
      </p>
    </LegalPageLayout>
  );
}
