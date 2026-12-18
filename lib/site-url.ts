/**
 * The ONE place this codebase decides what its own origin is.
 *
 * No directive on this module, deliberately: `app/layout.tsx`, the API routes
 * and `lib/funnel-config.ts` all read it, and a `'use client'` file cannot be
 * imported by middleware or a route handler.
 *
 * THERE IS NO FALLBACK ORIGIN, and that is the point. This value becomes the
 * `event_source_url` on every server-side Meta event and in the Pabbly record,
 * so a hardcoded guess does not degrade
 * gracefully: it attributes live events to a domain nobody owns, and nothing
 * anywhere looks broken. An empty string is visibly wrong; a plausible wrong
 * host is not.
 *
 * Before setting NEXT_PUBLIC_SITE_URL, ask the domain which host actually serves:
 *
 *     curl -sS -o /dev/null -D - https://the-domain | grep -iE '^HTTP/|^location:'
 *
 * A 308 with a `location:` means that host is not canonical. House standard is
 * the apex with `www` redirecting into it. Any path or trailing slash is
 * stripped here: only the origin is returned.
 */
let warned = false;

export function siteUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_SITE_URL || '').trim();

  if (!raw) {
    if (!warned) {
      warned = true;
      console.error(
        '[site-url] NEXT_PUBLIC_SITE_URL is not set. Meta events and Pabbly records will carry an empty event_source_url. Set it before launch.',
      );
    }
    return '';
  }

  const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    return new URL(withProtocol).origin;
  } catch {
    console.error(`[site-url] NEXT_PUBLIC_SITE_URL is not a valid URL: ${raw}`);
    return '';
  }
}
