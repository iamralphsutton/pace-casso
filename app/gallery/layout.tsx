import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Gallery",
  description: "Running routes that draw a picture on city streets in New York, Chicago, San Francisco and Washington, DC. Pick one and go.",
};

export default function GalleryLayout({ children }: { children: ReactNode }) {
  return children;
}
