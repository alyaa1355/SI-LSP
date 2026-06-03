import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
// 1. IMPORT KOMPONEN SONNER DARI SHADCN
import { Toaster } from "@/components/ui/sonner"; 

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "LSP-PRO | Sistem Sertifikasi Profesional",
  description: "Platform Manajemen Terpadu untuk Lembaga Sertifikasi Profesi.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {children}
        {/* 2. PASANG TOASTER DI SINI. Parameter richColors membuat notifikasi sukses menjadi hijau, error menjadi merah */}
        <Toaster position="bottom-right" richColors /> 
      </body>
    </html>
  );
}