'use client';

import { useEffect } from 'react';

import { findSlot } from '@/lib/free-class';

/**
 * The source file's thank-you <script>: show the slot from ?slot= in the
 * "Your class" card, as "Mon, 21 Dec · 7:30 AM IST". Only a known slot id is shown,
 * so the url cannot put arbitrary text on the page. Renders nothing.
 */
export default function SlotLabel() {
  useEffect(() => {
    const slot = findSlot(new URLSearchParams(window.location.search).get('slot') ?? '');
    const el = document.getElementById('slotLabel');
    if (slot && el) el.textContent = `${slot.label} IST`;
  }, []);

  return null;
}
