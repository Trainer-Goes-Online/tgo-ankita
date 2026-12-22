import crypto from 'crypto';

import { NextResponse } from 'next/server';

import { ATTR_COOKIE, readAttrCookie } from '@/lib/attribution-edge';
import { WHATSAPP_INVITE, findSlot, isOpen } from '@/lib/free-class';
import { FUNNEL_CONFIG, capiReady, isTestMode } from '@/lib/funnel-config';
import { ga4ServerReady, sendGa4Lead } from '@/lib/ga4-server';
import { sendCapiEvent } from '@/lib/meta-capi';
import { pabblyReady, sendPabblyLead } from '@/lib/pabbly';
import { readClientIp, readClientUserAgent, readRequestCookie } from '@/lib/request-signals';

/**
 * THE REGISTRATION: the funnel's only conversion point. Both forms on the
 * landing page post here, and it does four things in a fixed order:
 *   1. validates the submission
 *   2. hands the record to Pabbly, so the person actually gets the class
 *   3. sends Meta's `lead_event` (custom: the dataset is health & wellness
 *      restricted, so the standard Lead is never sent)
 *   4. sends GA4's `generate_lead`
 *
 * Pabbly goes first because fulfilment must never depend on analytics being
 * switched on, and nothing else holds a copy of who registered.
 *
 * The conversion is sent from here, not the browser, because this is where the
 * submission is proven, where the visitor's own IP and user agent can be read
 * honestly, and because a public endpoint that accepts a conversion by name is
 * one anyone can post a fake conversion to. /api/meta/event refuses it.
 *
 * A failure to reach Meta or GA4 does NOT fail the request: refusing someone
 * the thank-you page because a third party was down would cost a real
 * registration to protect a number.
 */

const cut = (v: unknown, max = 256) => {
  const s = v == null ? '' : String(v);
  return s.length > max ? s.slice(0, max) : s;
};

/**
 * The WhatsApp number, as E.164. A bare 10-digit Indian mobile gets +91; a
 * number typed with its country code (91…, 0091…, +91…) keeps it. Anything
 * else is kept as typed digits with a plus, rather than guessed at.
 */
function toE164(raw: string): { phone: string; dialCode: string; country: string } | null {
  let d = raw.replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  if (d.length === 10) return { phone: `+91${d}`, dialCode: '+91', country: 'in' };
  if (d.length === 12 && d.startsWith('91')) return { phone: `+${d}`, dialCode: '+91', country: 'in' };
  if (d.length >= 8 && d.length <= 15) return { phone: `+${d}`, dialCode: '', country: '' };
  return null;
}

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, reason: 'bad-json' }, { status: 400 });
  }

  const name = cut(body.name, 120).trim().replace(/\s+/g, ' ');
  const email = cut(body.email, 160).trim();
  const week = cut(body.week, 40).trim();
  const slot = findSlot(cut(body.slot, 40));
  const phone = toE164(cut(body.whatsapp, 30));

  if (!name || !week) {
    return NextResponse.json({ ok: false, reason: 'missing-fields' }, { status: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ ok: false, reason: 'bad-email' }, { status: 400 });
  }
  if (!phone) {
    return NextResponse.json({ ok: false, reason: 'bad-phone' }, { status: 400 });
  }
  if (!slot) {
    return NextResponse.json({ ok: false, reason: 'bad-slot' }, { status: 400 });
  }
  if (!isOpen(slot)) {
    return NextResponse.json({ ok: false, reason: 'slot-closed' }, { status: 400 });
  }

  /* One name box on the form: the first word is the first name, the rest the
     last name. Meta matches better on both, and Pabbly gets `name` whole. */
  const [firstName, ...rest] = name.split(' ');
  const lastName = rest.join(' ');

  const leadId = crypto.randomUUID();
  const now = new Date();
  const createdAt = now.toISOString();

  /* From HEADERS, never the body: the browser cannot know its own IP, and a
     user agent sent up in JSON is trivially forged. */
  const clientIp = readClientIp(req);
  const clientUserAgent = readClientUserAgent(req);
  const eventSourceUrl = FUNNEL_CONFIG.fallbackEventSourceUrl;
  const externalId = cut(body.externalId, 64);

  /* Body first, cookie second: the client value is fresher when both exist,
     the cookie is what survives when the in-app browser blocks the script. */
  const fbc = cut(body.fbc) || cut(readRequestCookie(req, '_fbc'));
  const fbp = cut(body.fbp) || cut(readRequestCookie(req, '_fbp'));

  /* The campaign, from the edge cookie middleware.ts writes on the very first
     page view, falling back to the browser copy in the body. */
  const edge = readAttrCookie(readRequestCookie(req, ATTR_COOKIE));
  const utm = (body.utm ?? {}) as Record<string, unknown>;
  const pick = (bodyVal: unknown, edgeVal: unknown, max: number) =>
    cut(bodyVal, max) || cut(edgeVal, max);

  /* ── 1 · FULFILMENT, before anything else. ─────────────────────────── */
  const pabbly = pabblyReady()
    ? await sendPabblyLead({
        leadId,
        createdAt,
        firstName,
        lastName,
        email,
        phone: phone.phone,
        dialCode: phone.dialCode,
        countryCode: phone.country,
        fbc,
        fbp,
        clientIp,
        clientUserAgent,
        externalId,
        eventSourceUrl,
        isTest: isTestMode(),
        leadEventId: leadId,
        utmSource: pick(utm.source, edge.utmSource, 100),
        utmMedium: pick(utm.medium, edge.utmMedium, 100),
        utmCampaign: pick(utm.campaign, edge.utmCampaign, 100),
        utmContent: pick(utm.content, edge.utmContent, 100),
        utmTerm: pick(utm.term, edge.utmTerm, 100),
        fbclid: pick(body.fbclid, edge.fbclid, 200),
        referrer: pick(body.referrer, edge.referrer, 200),
        landingUrl: pick(body.landingUrl, edge.landingUrl, 300),
        product: FUNNEL_CONFIG.contentName,
        pregnancyWeek: week,
        classSlot: slot.label,
        classDate: slot.date,
        classTime: `${slot.time} IST`,
        classStartsAt: slot.startsAt,
        communityLink: WHATSAPP_INVITE,
      })
    : { ok: false, status: 0 };

  /* LOUD, not silent. Unset, every registration is lost and nothing else in
     the system would ever say so. */
  if (!pabblyReady()) {
    console.error('[register] PABBLY_WEBHOOK_URL is unset: this registration was NOT recorded anywhere');
  } else if (!pabbly.ok) {
    console.error(`[register] pabbly rejected the record http=${pabbly.status} lead=${leadId}`);
  }

  /* ── 2 · META. ─────────────────────────────────────────────────────── */
  const capi = capiReady()
    ? await sendCapiEvent({
        pixelId: FUNNEL_CONFIG.meta.pixelId,
        accessToken: FUNNEL_CONFIG.meta.accessToken,
        eventName: 'lead_event',
        /* Unique per registration and stable if this request is retried. */
        eventId: leadId,
        eventSourceUrl,
        user: {
          email,
          phone: phone.phone,
          firstName,
          lastName: lastName || undefined,
          country: phone.country || undefined,
          externalId: externalId || undefined,
          fbc: fbc || undefined,
          fbp: fbp || undefined,
          clientIp: clientIp || undefined,
          clientUserAgent: clientUserAgent || undefined,
        },
        testEventCode: FUNNEL_CONFIG.meta.testEventCode || undefined,
      })
    : { ok: false, status: 0, body: 'capi-not-configured' };

  if (!capiReady()) console.warn('[register] CAPI not configured, Meta lead_event not sent');

  /* ── 3 · GA4. ──────────────────────────────────────────────────────── */
  const ga4 = ga4ServerReady()
    ? await sendGa4Lead({
        clientId: cut(body.gaClientId, 64),
        leadId,
        itemId: FUNNEL_CONFIG.itemId,
        itemName: FUNNEL_CONFIG.contentName,
      })
    : { ok: false, status: 0 };

  console.log(`[register] ${leadId} lead_event capi=${capi.ok} ga4=${ga4.ok} pabbly=${pabbly.ok}`);

  return NextResponse.json({ ok: true, leadId, slot: slot.id });
}
