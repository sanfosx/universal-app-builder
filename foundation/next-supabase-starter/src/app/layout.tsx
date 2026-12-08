import type { Metadata } from "next";
import { businessConfig } from "@/config/business";
import "./globals.css";

export const metadata: Metadata = {
  title: businessConfig.business.name,
  description: businessConfig.business.description,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang={businessConfig.locale.language.split("-")[0]}>
      <body>{children}</body>
    </html>
  );
}
