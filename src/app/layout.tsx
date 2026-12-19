import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AuthProvider } from "@/components/auth/auth-context";
import { BgmPlayer } from "@/components/audio/bgm-player";
import { MobileOrientationGuard } from "@/components/layout/mobile-orientation-guard";
import { BoilFilterDefs } from "@/components/ui/boil-filter-defs";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "나의 비밀 화원 | 나의 성장 기록",
  description: "종이 질감 위의 흑백 선화 스케치북, 나만의 성장 기록 화원",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ko"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col paper-canvas text-neutral-900">
        <BoilFilterDefs />
        <AuthProvider>
          {children}
          <BgmPlayer />
          <MobileOrientationGuard />
        </AuthProvider>
      </body>
    </html>
  );
}
