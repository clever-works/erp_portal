import type { MetadataRoute } from "next";

/** Lets phones install Bcore from the browser ("Add to Home Screen") so it opens full screen like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Bcore ERP",
    short_name: "Bcore",
    description: "Check in, leave, payslips and site work for Bcore staff.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f4f5f7",
    theme_color: "#0033a0",
    categories: ["business", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
