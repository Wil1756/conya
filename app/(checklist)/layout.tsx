import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Conya | Site checklist",
  description: "A local, reviewable civil site checklist and evidence summary.",
  icons: { icon: "/conya-mark.svg" },
};

export default function ChecklistLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
