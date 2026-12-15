import type { Metadata, Viewport } from "next";

export const pwaMetadata = {
  applicationName: "Conya",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Conya",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/conya-mark.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
} satisfies Partial<Metadata>;

export const pwaViewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fcdc04" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0b0b" },
  ],
};
