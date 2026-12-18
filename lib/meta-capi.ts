import crypto from 'crypto';

/**
 * Meta Conversions API primitives, shared by every server-side event route.
 *
 * ── Health & wellness: CUSTOM EVENTS ONLY ────────────────────────────────
 * This dataset carries Meta's "Health and wellness condition" restriction.
 * Meta blocks the mid/lower-funnel STANDARD events (Purchase, AddToCart,
 * InitiateCheckout, Lead, Subscribe) by name for such datasets, so none of
 * them is sent. The free-class registration, which would be a standard Lead,
 * goes as the neutral custom event `lead_event`, and campaigns optimise on it
 * directly (no Custom Conversion).
 *
 * ViewContent is upper-funnel and is not in the blocked set, so it stays.
 * Never add a standard Lead/Purchase here, browser or server: it re-triggers
 * the restriction. See META_HEALTH_WELLNESS_RESTRICTION_SOP.md.
 *
 * Payload hygiene, the other half of the classification risk:
 *
 *   `custom_data`: EMPTY on every event this funnel sends. No content_name,
 *   no product string, no pregnancy week, no UTM. custom_data is NOT hashed
 *   and IS read, and a pregnancy week on every lead is a plain-text health
 *   declaration.
 *
 *   `event_source_url`: reduced to the ORIGIN, so a path can never carry one
 *   either.
 *
 * `user_data` stays maximal: it is all SHA-256 hashed, it is what EMQ is
 * scored on, and it declares nothing about the offer.
 */

export type Utm = {
  source?: string;
  medium?: string;
  campaign?: string;
  content?: string;
  term?: string;
};

/**
 * Strip an event_source_url to its origin.
 *
 * Applied server-side rather than trusted from the caller, because the caller
 * is a browser posting `window.location.href` and that is precisely the value
 * with the health-y path and the fbclid on it. Falls back to the raw string
 * only if it will not parse, a malformed url is not a leak.
 */
export function originOnly(url: string): string {
  try {
    return new URL(url).origin;
  } catch {
    return url;
  }
}

/** Meta's standard events still sent. Only the upper-funnel ViewContent. */
export type StandardEvent = 'ViewContent';

/**
 * Custom events, a closed union: a free-form string is how a health term
 * eventually reaches Meta as an event name. Adding a name is a review, not an
 * edit.
 *
 *   lead_event  free-class registration, sent by /api/register only
 *               (in place of the standard Lead)
 */
export type CustomEvent = 'lead_event';

export type SendableEvent = StandardEvent | CustomEvent;

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

/* Normalisation rules are Meta's, not ours. Each helper returns undefined for
   an empty field rather than hashing the empty string, which would otherwise
   ship a hash that matches every other empty field. */
export function hashEmail(v: string) {
  const s = v.trim().toLowerCase();
  return s ? sha256Hex(s) : undefined;
}
export function hashPhone(v: string) {
  const s = v.replace(/\D/g, ''); // E.164 without the plus
  return s ? sha256Hex(s) : undefined;
}
export function hashName(v: string) {
  const s = v.trim().toLowerCase();
  return s ? sha256Hex(s) : undefined;
}
export function hashCountry(v: string) {
  const s = v.trim().toLowerCase(); // ISO 3166-1 alpha-2
  return s ? sha256Hex(s) : undefined;
}

/* City: lowercase, and strip spaces and punctuation entirely. Meta's own
   normalisation removes them, so "New Delhi" and "newdelhi" must hash to the
   same value or the match is silently lost. */
export function hashCity(v: string) {
  const s = v.trim().toLowerCase().replace(/[^a-z]/g, '');
  return s ? sha256Hex(s) : undefined;
}

export type UserSignals = {
  email?: string;
  phone?: string;
  firstName?: string;
  lastName?: string;
  country?: string;
  city?: string;
  externalId?: string;
  fbc?: string;
  fbp?: string;
  clientIp?: string;
  clientUserAgent?: string;
};

function buildUserData(u: UserSignals) {
  return {
    ...(u.email && { em: [hashEmail(u.email)!] }),
    ...(u.phone && { ph: [hashPhone(u.phone)!] }),
    ...(u.firstName && { fn: [hashName(u.firstName)!] }),
    ...(u.lastName && { ln: [hashName(u.lastName)!] }),
    ...(u.country && { country: [hashCountry(u.country)!] }),
    ...(u.city && { ct: [hashCity(u.city)!] }),
    ...(u.externalId && { external_id: [sha256Hex(u.externalId)] }),
    ...(u.fbc && { fbc: u.fbc }),
    ...(u.fbp && { fbp: u.fbp }),
    ...(u.clientIp && { client_ip_address: u.clientIp }),
    ...(u.clientUserAgent && { client_user_agent: u.clientUserAgent }),
  };
}

/**
 * One event, one POST. Returns Meta's response so routes can log it; never
 * throws into a request, because a failed analytics call must not fail a
 * registration or a page.
 */
export async function sendCapiEvent(params: {
  pixelId: string;
  accessToken: string;
  eventName: SendableEvent;
  eventId: string;
  eventSourceUrl: string;
  user: UserSignals;
  testEventCode?: string;
}): Promise<{ ok: boolean; status: number; body: unknown }> {
  const body = {
    data: [
      {
        event_name: params.eventName,
        event_time: Math.floor(Date.now() / 1000),
        event_id: params.eventId,
        event_source_url: originOnly(params.eventSourceUrl),
        action_source: 'website',
        user_data: buildUserData(params.user),
        /* Empty on purpose: the class is free (a zero value would report a
           transaction that never happened) and anything descriptive here is
           read in plain text. See the note at the top of this file. */
        custom_data: {},
      },
    ],
    ...(params.testEventCode && { test_event_code: params.testEventCode }),
  };

  try {
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${params.pixelId}/events?access_token=${params.accessToken}`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      },
    );
    return { ok: res.ok, status: res.status, body: await res.json() };
  } catch (e) {
    return { ok: false, status: 0, body: String(e) };
  }
}
