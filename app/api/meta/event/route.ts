import { NextResponse } from 'next/server';

import { FUNNEL_CONFIG, capiReady } from '@/lib/funnel-config';
import { sendCapiEvent, sha256Hex, type SendableEvent } from '@/lib/meta-capi';
import { readClientIp, readClientUserAgent } from '@/lib/request-signals';

/**
 * The browser-triggered Meta events. Today that is ViewContent alone, sent
 * once per session from the landing page.
 *
 * The allow-list is what keeps a public endpoint from becoming a hole: only
 * reviewed names are accepted, and `lead_event` is explicitly NOT among them.
 * It is only ever sent by /api/register, where the registration is proven.
 *
 * The client IP and user agent are read from THIS request's headers, which is
 * the correct source: this is a fetch from the visitor's own browser.
 */
const ALLOWED: SendableEvent[] = ['ViewContent'];

export async function POST(req: Request) {
  if (!capiReady()) {
    return NextResponse.json({ ok: false, reason: 'capi-not-configured' });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, reason: 'bad-json' }, { status: 400 });
  }

  const eventName = String(body.eventName ?? '') as SendableEvent;
  if (!ALLOWED.includes(eventName)) {
    return NextResponse.json({ ok: false, reason: 'event-not-allowed' }, { status: 400 });
  }

  const str = (v: unknown) => (typeof v === 'string' && v ? v : undefined);
  const fbp = str(body.fbp);
  const externalId = str(body.externalId);

  /* Dedup key, deterministic so Meta's 48h window collapses double-fires: by
     the browser's own ids where we have them. */
  const seed = externalId || fbp || `${Date.now()}_${Math.random()}`;
  const eventId = sha256Hex(`${seed}|${eventName}`);

  const result = await sendCapiEvent({
    pixelId: FUNNEL_CONFIG.meta.pixelId,
    accessToken: FUNNEL_CONFIG.meta.accessToken,
    eventName,
    eventId,
    eventSourceUrl: str(body.eventSourceUrl) || FUNNEL_CONFIG.fallbackEventSourceUrl,
    user: {
      /* The landing page carries no form answer yet, so India is assumed: the
         class is run in IST for an Indian audience. */
      country: 'in',
      externalId,
      fbc: str(body.fbc),
      fbp,
      clientIp: readClientIp(req) || undefined,
      clientUserAgent: readClientUserAgent(req) || undefined,
    },
    testEventCode: FUNNEL_CONFIG.meta.testEventCode || undefined,
  });

  return NextResponse.json({ ok: result.ok, eventName, eventId });
}
