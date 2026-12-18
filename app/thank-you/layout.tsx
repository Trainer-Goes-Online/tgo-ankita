import type { Metadata } from 'next';

/**
 * Keeps /thank-you out of the index (the source file's <meta name="robots"
 * content="noindex">). The page carries the community invite: indexed, it
 * hands the joining steps to anyone who searches, past the registration that
 * puts them in Pabbly.
 */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function ThankYouLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
