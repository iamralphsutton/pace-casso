import type { MetadataRoute } from "next";

/** Lets phones and desktop browsers install the site as an app; it opens on the home page (Ralph, Dec 29). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/draw",
    name: "PaceCasso",
    // under the icon: the space lets a phone break it as Pace / Casso, never PaceCas / so
    short_name: "Pace Casso",
    description: "Upload a logo or a picture and get a running route that draws it on New York City streets.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f7f4ee",
    theme_color: "#ffffff",
    icons: [
      { src: "/app-icon-192.png?v=2", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/app-icon-512.png?v=2", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/app-icon-maskable-512.png?v=2", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
