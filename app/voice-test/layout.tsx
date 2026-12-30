import type { Metadata } from "next";
import type { ReactNode } from "react";

/** a private test: reachable by its address only, not linked and not for search engines */
export const metadata: Metadata = {
  title: "Voice test",
  description: "A short loop with spoken street names.",
  robots: { index: false, follow: false },
};

export default function VoiceTestLayout({ children }: { children: ReactNode }) {
  return children;
}
