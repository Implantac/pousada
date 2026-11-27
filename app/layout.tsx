import type { Metadata, Viewport } from "next";
import { Space_Grotesk, Inter } from "next/font/google";
import "./globals.css";

const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-display", display: "swap" });
const inter = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });

export const metadata: Metadata = {
  title: "Pousada do Sossego — Gestão",
  description: "Sistema moderno de gestão hoteleira: reservas, acomodações, frigobar, estoque, estacionamento e financeiro.",
  icons: [{ rel: "icon", url: "/favicon.svg", type: "image/svg+xml" }],
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#10261F", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${grotesk.variable} ${inter.variable}`}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
