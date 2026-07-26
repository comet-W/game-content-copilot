import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GameContent Copilot - 游戏社区AI内容助手",
  description: "输入游戏版本公告，AI自动生成小红书/微博/B站差异化文案+标题+配图Prompt",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
