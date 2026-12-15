import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Conya | Project Hub",
  description: "A local-only civil construction project workspace.",
};

export default function HubLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
