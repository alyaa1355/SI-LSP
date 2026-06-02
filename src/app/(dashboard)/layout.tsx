"use client";

import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import Sidebar from "@/components/shared/Sidebar";
import Navbar from "@/components/shared/Navbar";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    // Proteksi Rute: Jika selesai loading dan tidak ada user, tendang ke login
    if (!loading && !user) {
      router.push("/login");
    }
  }, [user, loading, router]);

  // Tampilkan layar loading yang elegan saat mengecek status auth
  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <div className="animate-pulse flex flex-col items-center">
          <div className="h-8 w-8 rounded-full border-4 border-primary border-t-transparent animate-spin"></div>
          <p className="mt-4 text-sm font-medium text-muted-foreground">Memuat sistem LSP...</p>
        </div>
      </div>
    );
  }

  // Jika tidak ada user (sedang proses redirect), jangan render apapun
  if (!user) return null;

  return (
    <div className="flex h-screen w-full overflow-hidden bg-muted/20">
      <Sidebar user={user} />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Navbar user={user} />
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
}