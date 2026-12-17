import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "HablaYa — Speak Spanish",
    short_name: "HablaYa",
    description: "Learn to speak Spanish out loud, one phrase at a time.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#e2604f", // coral, like the launch intro (Android shows it while the app starts)
    theme_color: "#e2604f",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
