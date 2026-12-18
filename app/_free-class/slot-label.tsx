'use client';

import { useEffect } from 'react';

import { findSlot } from '@/lib/free-class';

/**
 * The source file's thank-you <script>: show the slot from ?slot= in the
 * "Your class" card, as "Today 6:00 PM IST". Only a known slot label is shown,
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
