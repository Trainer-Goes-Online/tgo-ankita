'use client';

/**
 * Browser-side GA4 events. The registration's `generate_lead` is sent from the
 * server (lib/ga4-server.ts), so this file only carries the landing page view.
 *
 * All failures are swallowed: analytics must never throw into a click.
 */

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

function send(name: string, params: Record<string, unknown>) {
  if (typeof window === 'undefined') return;
  try {
    if (typeof window.gtag === 'function') {
      window.gtag('event', name, params);
      return;
    }
    /* gtag.js has not finished loading. Queue onto dataLayer exactly as gtag
       itself would, by pushing the `arguments` object, so the tag replays the
       event when it initialises. Dropping it here instead would lose every
       event fired by an effect that beat the afterInteractive script, which is
       a race we would only notice as quietly missing top-of-funnel data. */
    window.dataLayer = window.dataLayer || [];
    function gtagShim() {
      // eslint-disable-next-line prefer-rest-params
      (window.dataLayer as unknown[]).push(arguments);
    }
    (gtagShim as (...args: unknown[]) => void)('event', name, params);
  } catch {
    /* never throw into a click */
  }
}

/** The offer has been seen. No value: the class is free. */
export const ga4ViewItem = (item: { item_id: string; item_name: string }) =>
  send('view_item', { items: [{ ...item, quantity: 1 }] });

/* Some events should fire once rather than on every render. The flag is stamped BEFORE the call, so a rapid double-click or a
   tab closed mid-navigation still dedupes. */
export function once(key: string, fire: () => void) {
  if (typeof window === 'undefined') return;

  /* This gate deliberately does NOT check for window.gtag.
     trackViewItem fires Meta's ViewContent from inside this callback, and while
     the check was here a page with no GA4 tag returned early and killed the
     META event too. Meta must never go dark because GA4 is misconfigured.
     GA4's own send() queues safely on its own. */

  /* Per-SESSION: a durable key would mean a returning visitor never produces
     another ViewContent, which starves retargeting audiences. */
  const k = `pp_ga4_${key}`;
  try {
    const store = window.sessionStorage;
    if (store.getItem(k)) return;
    store.setItem(k, '1');
  } catch {
    /* private mode: fire anyway rather than lose the event */
  }
  fire();
}
