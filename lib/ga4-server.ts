/**
 * GA4 Measurement Protocol, server-side `generate_lead`.
 *
 * Sent from /api/register, the one place a registration is proven, so GA4 and
 * Meta count the same registrations.
 *
 * client_id is the catch. GA4 attributes a server event to a session only if
 * it carries the _ga cookie's client id, so the browser sends it up with the
 * form. Without it GA4 still records the lead, but as a new unattributed
 * session.
 */

const ENDPOINT = 'https://www.google-analytics.com/mp/collect';

export const ga4ServerReady = () =>
  Boolean(process.env.NEXT_PUBLIC_GA4_ID && process.env.GA4_API_SECRET);

export async function sendGa4Lead(params: {
  clientId: string;
  leadId: string;
  itemId: string;
  itemName: string;
}): Promise<{ ok: boolean; status: number }> {
  const measurementId = process.env.NEXT_PUBLIC_GA4_ID ?? '';
  const apiSecret = process.env.GA4_API_SECRET ?? '';
  if (!measurementId || !apiSecret) return { ok: false, status: 0 };

  const body = {
    /* A client_id is mandatory. Falling back to the lead id keeps the event
       rather than dropping it, at the cost of it landing as its own session. */
    client_id: params.clientId || `srv.${params.leadId}`,
    non_personalized_ads: false,
    events: [
      {
        name: 'generate_lead',
        params: {
          /* Traces a GA4 row back to the Pabbly record and the Meta event that
             share this id. */
          lead_id: params.leadId,
          /* No value, no currency: the class is free, and a zero would put a
             row of nothing in GA4's revenue reports. */
          items: [{ item_id: params.itemId, item_name: params.itemName, quantity: 1 }],
        },
      },
    ],
  };

  try {
    const res = await fetch(
      `${ENDPOINT}?measurement_id=${measurementId}&api_secret=${apiSecret}`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      },
    );
    // The MP endpoint returns 204 with no body on success.
    return { ok: res.ok, status: res.status };
  } catch {
    return { ok: false, status: 0 };
  }
}
