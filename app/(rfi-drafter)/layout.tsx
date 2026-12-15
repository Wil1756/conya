import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Conya | RFI and variation drafts",
  description: "Turn a construction PDF into a reviewable RFI or variation response draft.",
  icons: { icon: "/conya-mark.svg" },
};

export default function RfiDrafterLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
