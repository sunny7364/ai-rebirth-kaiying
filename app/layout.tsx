import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "重生之 AI 写手 | 爽文创作工坊",
  description: "AI 驱动的重生流爽文创作工具，支持随时打断、实时协作",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body className="h-screen overflow-hidden">{children}</body>
    </html>
  );
}
