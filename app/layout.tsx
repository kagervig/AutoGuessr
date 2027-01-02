import type { Metadata } from "next";
import { Anton, Manrope, Outfit } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { GameStartProvider } from "@/app/components/GameStart/GameStartProvider";
import { MotionPreferences } from "@/app/components/ui/MotionPreferences";
import "./globals.css";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
});

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
});

const anton = Anton({
  variable: "--font-anton",
  weight: "400",
  subsets: ["latin"],
});

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "Autoguessr",
  description: "Can you identify the car?",
  openGraph: {
    title: "Autoguessr",
    description: "Can you identify the car?",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Autoguessr" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Autoguessr",
    description: "Can you identify the car?",
    images: ["/og-image.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${manrope.variable} ${outfit.variable} ${anton.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <MotionPreferences>
          <GameStartProvider>{children}</GameStartProvider>
        </MotionPreferences>
        <Analytics />
      </body>
    </html>
  );
}
