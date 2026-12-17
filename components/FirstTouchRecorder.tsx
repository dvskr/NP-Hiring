'use client';

import { useEffect } from 'react';
import { recordFirstTouch } from '@/lib/attribution/first-touch';

/**
 * Records how this browser first arrived (the referring site's host and the
 * link's utm values) once, in localStorage, for the account a sign-up later
 * makes (lib/attribution/first-touch.ts). Mounted once by the root layout,
 * so it runs on a full page load only, never on a client-side navigation.
 * Renders nothing, and never throws.
 */
export default function FirstTouchRecorder() {
  useEffect(() => {
    recordFirstTouch();
  }, []);

  return null;
}
