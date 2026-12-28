"use client";

import { useEffect } from "react";

/** the key from the private link, until a signed-in profile has been tied to it (components/ProfilePanel.tsx) */
export const APPROVE_KEY = "pacecasso:approve-key";

export default function ApproveLink() {
  useEffect(() => {
    const key = window.location.hash.match(/^#key=([0-9a-f]{64})$/)?.[1];
    try {
      if (key) localStorage.setItem(APPROVE_KEY, key);
    } catch {
      /* storage is off: the profile page then has no key to use */
    }
    // replace: the key does not stay in the history
    window.location.replace("/profile#approve");
  }, []);
  return <p className="p-8 text-sm">Opening your profile...</p>;
}
