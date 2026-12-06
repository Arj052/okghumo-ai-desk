import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { IBM_Plex_Mono, Inter, Plus_Jakarta_Sans } from "next/font/google";
import { colors, media } from "@/lib/design-tokens";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
  preload: false,
});

const description =
  "An AI desk for adventure operators: it answers customer enquiries from your own data and shows you what it did while you were away. Concept demo.";

export const metadata: Metadata = {
  title: "OkGhumo AI Desk — for adventure operators",
  description,
  openGraph: {
    title: "OkGhumo AI Desk",
    description,
    type: "website",
    images: [media.ctaDusk],
  },
  twitter: {
    card: "summary_large_image",
    title: "OkGhumo AI Desk",
    description,
  },
};

export const viewport: Viewport = {
  themeColor: colors.bg,
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${inter.variable} ${plexMono.variable} antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-dvh">
        {/* Marks JS as available, so reveal animations only hide content when they can show it again */}
        <Script id="js-flag" strategy="beforeInteractive">
          {"document.documentElement.classList.add('js')"}
        </Script>
        {children}
      </body>
    </html>
  );
}
