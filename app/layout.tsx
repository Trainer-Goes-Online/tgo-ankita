import type { Metadata, Viewport } from 'next';
import { Fraunces, Manrope } from 'next/font/google';

import Analytics from '@/components/Analytics';
import MetaPixel from '@/components/MetaPixel';
import { siteUrl } from '@/lib/site-url';

import './globals.css';

/* Fraunces headlines, Manrope body. Both are variable, so next/font takes no
   weight array. Fraunces also loads its optical-size axis, as the source page's
   Google Fonts link does (opsz 9..144): without it large headlines render with
   the text-size cut and look heavier than the design. */
const display = Fraunces({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  axes: ['opsz'],
  variable: '--font-display',
  display: 'swap',
});

const body = Manrope({
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
});

const TITLE = 'Free Live Prenatal Yoga Class | Bindwithyoga';
const DESCRIPTION =
  'Join a free live prenatal yoga class with Ankita Singh. Prepare for a normal delivery and shorter labour hours. Any week of pregnancy. Live on Zoom.';

/* '' when NEXT_PUBLIC_SITE_URL is unset, which is the current state. The
   metadata block below omits metadataBase and the OG url rather than naming a
   domain nobody owns. */
const SITE_URL = siteUrl();

export const metadata: Metadata = {
  ...(SITE_URL && { metadataBase: new URL(SITE_URL) }),
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    ...(SITE_URL && { url: SITE_URL }),
    title: TITLE,
    description: DESCRIPTION,
    siteName: 'Bindwithyoga',
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  /* The page's own background, so the phone browser chrome blends into it. */
  themeColor: '#FFF7F9',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${display.variable} ${body.variable}`}>
      <body>
        <MetaPixel />
        {/* GA4 + Clarity, from env. Renders nothing until the ids are set.
            Without this every browser-side GA4 call is a silent no-op. */}
        <Analytics />
        {children}
      </body>
    </html>
  );
}
