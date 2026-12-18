import { ITEM_ID, PRODUCT_LABEL } from '@/lib/free-class';
import { siteUrl } from '@/lib/site-url';

/**
 * Every server-side constant the registration and tracking routes need.
 *
 * The funnel is free: there is no price, no gateway and no order. The one
 * conversion is the registration form, handled by /api/register.
 */

export const FUNNEL_CONFIG = {
  contentName: PRODUCT_LABEL,
  itemId: ITEM_ID,
  /* '' when NEXT_PUBLIC_SITE_URL is unset. There is no fallback origin: see
     lib/site-url.ts for why a plausible wrong host is worse than none. */
  fallbackEventSourceUrl: siteUrl(),
  meta: {
    pixelId: process.env.META_PIXEL_ID ?? '',
    accessToken: process.env.META_CAPI_ACCESS_TOKEN ?? '',
    testEventCode: process.env.META_CAPI_TEST_EVENT_CODE ?? '',
  },
} as const;

/** True only when a real CAPI call can be made. Routes check this and skip
 *  quietly rather than posting to Meta with an empty pixel id. */
export const capiReady = () =>
  Boolean(FUNNEL_CONFIG.meta.pixelId && FUNNEL_CONFIG.meta.accessToken);

/**
 * A Meta test event code means this deployment is being verified, not live:
 * events sent with one do not count toward optimisation. It rides to Pabbly as
 * `is_test` so a test registration can be routed away from live messages.
 */
export const isTestMode = () => Boolean(FUNNEL_CONFIG.meta.testEventCode);
