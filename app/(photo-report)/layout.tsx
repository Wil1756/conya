import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Conya | Site photo report",
  description: "Turn site photos and field notes into a reviewable daily report draft.",
  icons: { icon: "/conya-mark.svg" },
};

export default function PhotoReportLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
