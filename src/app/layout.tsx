import type { Metadata } from "next";
import { Bricolage_Grotesque, DM_Sans } from "next/font/google";
import BrandIntro from "@/components/BrandIntro";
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

export const metadata: Metadata = {
  title: "Yaman Gençlik | English Studio",
  description:
    "Yaman Dede İmam Hatip Ortaokulu 5. sınıf öğrencileri için İngilizce öğrenme platformu.",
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
        <BrandIntro />
        {children}
      </body>
    </html>
  );
}
