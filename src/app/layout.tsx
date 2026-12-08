import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI 보고 분석 대시보드",
  description: "엑셀 기반 내부 보고 AI 분석 대시보드"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
