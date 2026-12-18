# tgo-ankita

Bindwithyoga · Free Live Prenatal Yoga Class with Ankita Singh, live on Zoom.

    /  (landing + registration form)  ->  /thank-you

No payment. The registration form is the conversion: it posts to
`/api/register`, which hands the record to Pabbly first, then sends Meta's
`lead_event` (custom, the dataset is health & wellness restricted) and GA4's
`generate_lead`, all from the server. The landing page also sends
`ViewContent` once per session.

- The two pages are `prenatal-free-class.html` and `thank-you.html` from the
  workspace root, rendered as-is. Edit copy in `app/_free-class/landing-body.ts`
  and `app/_free-class/thank-you-body.ts`; their styles are in
  `app/_free-class/free-class.css`.
- The class slots (Today 6:00 PM, Today 7:00 PM, Tomorrow 7:30 AM,
  Tomorrow 9:00 AM) are fixed copy. `lib/free-class.ts` lists them and turns
  the chosen one into a real IST date for Pabbly. Change both together.
- `lib/legal.ts` holds every business fact the policy pages need.
- `.env.example` lists every variable and what breaks without it.
