/**
 * Pabbly Connect: the fulfilment hand-off.
 *
 * Analytics tells Meta and GA4 that a registration happened. This tells the
 * automation WHO registered, so they actually receive the class: the WhatsApp
 * reminders, the Zoom link the evening before, the row in a sheet.
 *
 * It is fired from /api/register and nowhere else, and it goes FIRST, before
 * Meta and GA4: no payment gateway holds a second copy of who signed up, so
 * this is the only record that the person exists. Fulfilment must never depend
 * on analytics being switched on.
 *
 * Failure here must never fail the registration. It reports its own success
 * and swallows its own errors; the caller logs the result.
 *
 * ── Why this payload carries the Meta match keys too ──────────────────────
 * Pabbly is the ONLY place the full, unhashed record of a registration exists.
 * Meta receives hashes and nothing descriptive and GA4 receives no PII at all.
 * So `fbc`, `fbp`, `client_ip_address`, `client_user_agent`, `external_id` and
 * `lead_event_id` ride along, which is what makes it possible to rebuild or
 * reconcile a Meta event later from the sheet.
 */

export const pabblyReady = () => Boolean(process.env.PABBLY_WEBHOOK_URL);

export type PabblyLead = {
  leadId: string;
  createdAt: string;
  firstName: string;
  lastName: string;
  email: string;
  /** Full E.164 with the plus, e.g. +919876543210. */
  phone: string;
  /** "+91", kept apart from `phone`. */
  dialCode: string;
  countryCode: string;
  fbc: string;
  fbp: string;
  clientIp: string;
  clientUserAgent: string;
  externalId: string;
  eventSourceUrl: string;
  isTest: boolean;
  /** The same id sent to Meta as the lead_event event_id. */
  leadEventId: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmContent: string;
  utmTerm: string;
  fbclid: string;
  referrer: string;
  landingUrl: string;
  product: string;
  /** The free-class answers. */
  pregnancyWeek: string;
  classSlot: string;
  classDate: string;
  classTime: string;
  classStartsAt: string;
  communityLink: string;
};

/* Every key is emitted on every call, empty string where unknown. Pabbly
   builds its field mapper from the FIRST payload it sees, so a key that is
   merely absent on the first test call cannot be mapped afterwards without
   re-running the trigger. */
const s = (v: unknown) => (v == null ? '' : String(v));

/* One constant behind both `type` and `event`, so a workflow branching on
   either takes the same path. */
const RECORD_TYPE = 'free_class_registration';

export async function sendPabblyLead(p: PabblyLead): Promise<{ ok: boolean; status: number }> {
  const url = process.env.PABBLY_WEBHOOK_URL ?? '';
  if (!url) return { ok: false, status: 0 };

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      /* Flat keys, no nesting: Pabbly maps fields one level deep. */
      body: JSON.stringify({
        lead_id: s(p.leadId),
        created_at: s(p.createdAt),
        first_name: s(p.firstName),
        last_name: s(p.lastName),
        email: s(p.email),
        phone: s(p.phone),
        /* Not asked on this form. Kept so the standard column set is intact. */
        city: '',
        dial_code: s(p.dialCode),
        country_code: s(p.countryCode),
        type: RECORD_TYPE,
        fbc: s(p.fbc),
        fbp: s(p.fbp),
        client_ip_address: s(p.clientIp),
        client_user_agent: s(p.clientUserAgent),
        external_id: s(p.externalId),
        event_source_url: s(p.eventSourceUrl),
        /* Boolean, not the string "false": a Pabbly router condition on a
           non-empty string treats "false" as true. */
        is_test: Boolean(p.isTest),
        lead_event_id: s(p.leadEventId),
        utm_source: s(p.utmSource),
        utm_medium: s(p.utmMedium),
        utm_campaign: s(p.utmCampaign),
        utm_content: s(p.utmContent),
        utm_term: s(p.utmTerm),
        fbclid: s(p.fbclid),
        referrer: s(p.referrer),
        landing_url: s(p.landingUrl),

        event: RECORD_TYPE,
        name: `${s(p.firstName)} ${s(p.lastName)}`.trim(),
        product: s(p.product),

        /* ── The class ───────────────────────────────────────────────────
           `class_slot` is the button she picked, as shown ("Today 6:00 PM").
           `class_date` / `class_time` / `class_starts_at` are that choice as a
           real IST date, worked out at the moment she registered, so the
           reminder templates can name the actual day. */
        pregnancy_week: s(p.pregnancyWeek),
        class_slot: s(p.classSlot),
        class_date: s(p.classDate),
        class_time: s(p.classTime),
        class_starts_at: s(p.classStartsAt),
        community_link: s(p.communityLink),
      }),
    });
    return { ok: res.ok, status: res.status };
  } catch {
    return { ok: false, status: 0 };
  }
}
