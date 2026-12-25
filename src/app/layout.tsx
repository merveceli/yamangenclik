import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, DM_Sans } from "next/font/google";
import BrandIntro from "@/components/BrandIntro";
import NavigationProgress from "@/components/NavigationProgress";
import PWARegister from "@/components/PWARegister";
import OfflineIndicator from "@/components/OfflineIndicator";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin", "latin-ext"],
  variable: "--font-bricolage",
  weight: ["600", "700", "800"],
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin", "latin-ext"],
  variable: "--font-dm-sans",
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#202020",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "Yaman Gençlik | English Studio",
  description:
    "Yaman Dede İmam Hatip Ortaokulu 5. sınıf öğrencileri için İngilizce öğrenme platformu.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "YamanEng",
  },
  openGraph: {
    type: "website",
    locale: "tr_TR",
    siteName: "Yaman Gençlik | English Studio",
    title: "Yaman Gençlik | English Studio",
    description:
      "Yaman Dede İmam Hatip Ortaokulu 5. sınıf öğrencileri için etkileşimli İngilizce kelime ve grammar oyunları.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Yaman Gençlik | English Studio",
    description:
      "Yaman Dede İmam Hatip Ortaokulu 5. sınıf öğrencileri için etkileşimli İngilizce kelime ve grammar oyunları.",
  },
  icons: {
    icon: [
      { url: "/icon.png", type: "image/png", sizes: "256x256" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    shortcut: "/icon.png",
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="tr"
      className={`h-full antialiased ${bricolage.variable} ${dmSans.variable}`}
    >
      <body className="min-h-full font-sans bg-[var(--bg-canvas)] text-[var(--text-primary)] selection:bg-[var(--school-red-soft)] selection:text-[var(--school-red)]">
        <Suspense fallback={null}>
          <NavigationProgress />
        </Suspense>
        <PWARegister />
        <OfflineIndicator />
        <BrandIntro />
        {children}
      </body>
    </html>
  );
}
