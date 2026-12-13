import type { Metadata } from "next";
import { Inter } from "next/font/google";
import QueryProvider from "@/providers/QueryProvider";
import "./globals.css";

const PmsMain = Inter({
  variable: "--font-main",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "The Grand Hotel",
  description:
    "Thoughtful rooms, warm hospitality, and simple booking at The Grand Hotel.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${PmsMain.variable} h-full antialiased`}>
      <body className="min-h-full bg-white text-gray-900">
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
