import type { Metadata } from "next";
import PwaClient from "../_components/pwa-client";
import { pwaMetadata, pwaViewport } from "../_lib/pwa";
import "./globals.css";

export const metadata: Metadata = {
  title: "Conya | Site photo report",
  description: "Turn site photos and field notes into a reviewable daily report draft.",
  ...pwaMetadata,
};

export const viewport = pwaViewport;

export default function PhotoReportLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <PwaClient />
        {children}
      </body>
    </html>
  );
}
