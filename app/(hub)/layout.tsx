import type { Metadata } from "next";
import PwaClient from "../_components/pwa-client";
import { pwaMetadata, pwaViewport } from "../_lib/pwa";
import "./globals.css";

export const metadata: Metadata = {
  title: "Conya | Project Hub",
  description: "Turn site evidence into reviewable daily reports, checklists, RFIs, and variations. Free and local-first for civil and construction teams.",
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
