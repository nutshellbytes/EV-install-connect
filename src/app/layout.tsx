import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { siteConfig } from "@/config/site";
import { SiteChrome } from "@/components/layout/SiteChrome";
import { MotionProvider } from "@/components/ui/MotionProvider";
import { CompareProvider } from "@/components/directory/CompareProvider";
import { GoogleAnalytics } from "@/components/analytics/GoogleAnalytics";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  display: "swap",
  weight: ["500", "600", "700"],
  variable: "--font-jakarta",
});

export const viewport: Viewport = {
  themeColor: "#072E2D",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.domain),
  title: {
    default: `${siteConfig.name} | Find Trusted UK EV Charger Installers`,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  category: "Home & Energy Infrastructure",
  keywords: [
    "EV charger installer UK",
    "home EV charger installation",
    "OZEV approved EV installer",
    "NICEIC EV charger electrician",
    "NAPIT EV charger installer",
    "workplace EV charging UK",
    "Ohme installer UK",
    "Hypervolt installer UK",
    "myenergi zappi installer",
    "BS 7671 EV installation",
  ],
  authors: [{ name: siteConfig.name, url: siteConfig.domain }],
  creator: siteConfig.name,
  publisher: siteConfig.name,
  alternates: {
    languages: {
      "en-GB": "/",
    },
    types: {
      "application/rss+xml": `${siteConfig.domain}/feed.xml`,
    },
  },
  other: {
    "ai-content-index": `${siteConfig.domain}/llms.txt`,
    "llms-txt": `${siteConfig.domain}/llms.txt`,
  },
  openGraph: {
    type: "website",
    locale: siteConfig.locale,
    url: siteConfig.domain,
    siteName: siteConfig.name,
    title: `${siteConfig.name} | Find Trusted UK EV Charger Installers`,
    description: siteConfig.description,
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: `${siteConfig.name} — Independent UK EV Charger Installer Directory`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${siteConfig.name} | Find Trusted UK EV Charger Installers`,
    description: siteConfig.description,
    images: ["/twitter-image"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-GB" className={`${inter.variable} ${jakarta.variable}`}>
      <body className="flex min-h-screen flex-col bg-canvas text-ink antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-forest focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
        >
          Skip to main content
        </a>
        <MotionProvider>
          <CompareProvider>
            <SiteChrome>{children}</SiteChrome>
            <GoogleAnalytics />
          </CompareProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
