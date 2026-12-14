import type { Metadata } from "next";
import { Inter } from "next/font/google";
import QueryProvider from "@/providers/QueryProvider";
import "./globals.css";

const PmsMain = Inter({
  variable: "--font-main",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Mofe Hotels — Property Management System",
  description:
    "Operations workspace for Mofe Hotels: room availability, reservations, guest records, housekeeping, and payments.",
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
