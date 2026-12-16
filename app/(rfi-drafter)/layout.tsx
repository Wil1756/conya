import type { Metadata } from "next";
import PwaClient from "../_components/pwa-client";
import { pwaMetadata, pwaViewport } from "../_lib/pwa";
import "./globals.css";

export const metadata: Metadata = {
  title: "Conya | RFI and variation drafts",
  description: "Turn a construction PDF into a reviewable RFI or variation response draft.",
  ...pwaMetadata,
};

export const viewport = pwaViewport;

export default function RfiDrafterLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <PwaClient />
        {children}
      </body>
    </html>
  );
}
