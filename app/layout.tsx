import type { Metadata, Viewport } from "next";
import { Space_Grotesk, Inter } from "next/font/google";
import "./globals.css";
import PwaRegistration from "@/components/PwaRegistration";

const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-display", display: "swap" });
const inter = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });

export const metadata: Metadata = {
  title: "Pousada do Sossego — Gestão",
  description: "Sistema moderno de gestão hoteleira: reservas, acomodações, frigobar, estoque, estacionamento e financeiro.",
  manifest: "/manifest.webmanifest",
  icons: [
    { rel: "icon", url: "/favicon.svg", type: "image/svg+xml" },
    { rel: "icon", url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    { rel: "apple-touch-icon", url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
  ],
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#10261F", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${grotesk.variable} ${inter.variable}`}>
      <body className="font-sans">
        {children}
        <PwaRegistration />
      </body>
    </html>
  );
}
