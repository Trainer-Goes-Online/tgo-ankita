'use client';

import { collectSignals } from '@/lib/client-signals';
import { ITEM_ID, PRODUCT_LABEL } from '@/lib/free-class';
import { ga4ViewItem, once } from '@/lib/ga4';
import type { SendableEvent } from '@/lib/meta-capi';

/**
 * The one place a page calls to record something from the browser.
 *
 * Only the landing-page view lives here. The registration itself is reported
 * by /api/register on the server (Meta `lead_event`, GA4 `generate_lead`),
 * because that is where it is proven.
 */

/** Fire-and-forget: analytics must never block or fail a click. `eventName`
 *  is the closed union, so a typo does not compile. */
function capi(eventName: SendableEvent) {
  const s = collectSignals();
  try {
    void fetch('/api/meta/event', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ eventName, ...s }),
      keepalive: true,
    });
  } catch {
    /* ignore */
  }
}

/** Landing page: the offer has been seen. Once per SESSION. */
export function trackViewItem() {
  once('view_item', () => {
    capi('ViewContent');
    ga4ViewItem({ item_id: ITEM_ID, item_name: PRODUCT_LABEL });
  });
}
