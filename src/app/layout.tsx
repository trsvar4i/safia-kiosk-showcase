import type { Metadata, Viewport } from "next";
import { Geologica } from "next/font/google";
import "./globals.css";

// Единый фирменный шрифт: тёплый гротеск с кириллицей и узбекской латиницей (Oʻ, Gʻ).
const geologica = Geologica({ variable: "--font-geologica", subsets: ["latin", "cyrillic"], display: "swap" });

export const metadata: Metadata = {
  title: "Safia Cafe & Bakery — касса самообслуживания",
  description: "Интерактивная презентация кассы самообслуживания Safia: 3D-стенд и полноценная симуляция заказа на RU / UZ / EN.",
};

export const viewport: Viewport = { themeColor: "#120c09" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body className={`${geologica.variable} antialiased`}>{children}</body>
    </html>
  );
}
