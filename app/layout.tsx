import type { Metadata } from "next";
import { Host_Grotesk, Tiny5 } from "next/font/google";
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
  weight: ["600", "700"],
  display: "swap",
});

const title = "Dalece — Automatyzacje, praktyczne AI, integracje i IoT";
const description =
  "Tworzymy szyte na miarę rozwiązania między technologią a biznesem: automatyzacje procesów, integracje systemów, praktyczne wdrożenia AI oraz telemetrię IoT.";

export const metadata: Metadata = {
  metadataBase: new URL("https://dalecehq.github.io"),
  title,
  description,
  // obrazek do podglądu linku: app/opengraph-image.png i app/twitter-image.png
  openGraph: {
    type: "website",
    locale: "pl_PL",
    siteName: "Dalece",
    url: "/",
    title: "Dalece. Poza horyzont.",
    description,
  },
  twitter: {
    card: "summary_large_image",
    title: "Dalece. Poza horyzont.",
    description,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pl"
      className={`${pixel.variable} ${hostGrotesk.variable}`}
    >
      <body className="min-h-dvh bg-paper font-sans text-ink antialiased">
        {children}
      </body>
    </html>
  );
}
