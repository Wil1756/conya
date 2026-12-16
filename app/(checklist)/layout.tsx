import type { Metadata } from "next";
import PwaClient from "../_components/pwa-client";
import { pwaMetadata, pwaViewport } from "../_lib/pwa";
import "./globals.css";

export const metadata: Metadata = {
  title: "Conya | Site checklist",
  description: "A local, reviewable civil site checklist and evidence summary.",
  ...pwaMetadata,
};

export const viewport = pwaViewport;

export default function ChecklistLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <PwaClient />
        {children}
      </body>
    </html>
  );
}
