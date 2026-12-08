import type { Metadata } from "next";
import { Host_Grotesk, Inter, JetBrains_Mono, Tiny5 } from "next/font/google";
import "./globals.css";

const pixel = Tiny5({
  variable: "--font-tiny5",
  subsets: ["latin", "latin-ext"],
  axes: ["wdth", "BLED", "JITT", "ROND"],
  display: "swap",
});

const hostGrotesk = Host_Grotesk({
  variable: "--font-host-grotesk",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const mono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Dalece — Automatyzacje, praktyczne AI, integracje i IoT",
  description:
    "Tworzymy szyte na miarę rozwiązania między technologią a biznesem: automatyzacje procesów, integracje systemów, praktyczne wdrożenia AI oraz telemetrię IoT.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pl"
      className={`${pixel.variable} ${hostGrotesk.variable} ${inter.variable} ${mono.variable}`}
    >
      <body className="min-h-dvh bg-paper font-sans text-ink antialiased">
        {children}
      </body>
    </html>
  );
}
