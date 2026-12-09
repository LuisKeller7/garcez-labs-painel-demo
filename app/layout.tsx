import type { Metadata, Viewport } from "next";
import { Outfit } from "next/font/google";
import "./globals.css";

// Demonstração (portfólio): Outfit em tudo, visual liquid glass escuro.
// As variáveis --font-geist-* e --font-display continuam com o mesmo nome para não mexer em todo o CSS.
const outfit = Outfit({ variable: "--font-geist-sans", subsets: ["latin"], weight: ["300", "400", "500", "600", "700"] });
const outfitNum = Outfit({ variable: "--font-geist-mono", subsets: ["latin"], weight: ["400", "500", "600"] });
const display = Outfit({ variable: "--font-display", subsets: ["latin"], weight: ["500", "600", "700"] });

export const metadata: Metadata = {
  title: "Garcez Labs · Painel comercial (demo)",
  description: "Demonstração de painel comercial com dados fictícios, feita pela Garcez Labs.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#0c0716",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${outfit.variable} ${outfitNum.variable} ${display.variable}`}>
      <body>{children}</body>
    </html>
  );
}
