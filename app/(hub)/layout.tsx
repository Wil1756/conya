import type { Metadata } from "next";
import PwaClient from "../_components/pwa-client";
import { pwaMetadata, pwaViewport } from "../_lib/pwa";
import "./globals.css";

export const metadata: Metadata = {
  title: "Conya | Project Hub",
  description: "Local-first site supervision workspace for civil and construction teams in Uganda and East Africa.",
  ...pwaMetadata,
};

export const viewport = pwaViewport;

export default function HubLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <PwaClient />
        {children}
      </body>
    </html>
  );
}
