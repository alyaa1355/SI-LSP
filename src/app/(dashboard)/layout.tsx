"use client";

import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import Sidebar from "@/components/shared/Sidebar";
import Navbar from "@/components/shared/Navbar";

/* ============================================================
   DashboardLayout — Aurora Corporate
   Struktur: Sidebar tetap kiri + Navbar sticky atas + Main scrollable
   Latar: Aurora mesh gradient (safir/amethyst/toska) di main area
   ============================================================ */

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.push("/login");
    }
  }, [user, loading, router]);

  /* ── Loading State ── */
  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-aurora-mesh">
        {/* Dekorasi blur di belakang */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div className="absolute -top-32 -left-32 h-96 w-96 rounded-full bg-gradient-to-br from-[oklch(0.46_0.22_258/0.12)] to-transparent blur-3xl animate-aurora-pulse" />
          <div className="absolute -bottom-32 -right-32 h-80 w-80 rounded-full bg-gradient-to-tl from-[oklch(0.55_0.18_295/0.10)] to-transparent blur-3xl animate-aurora-pulse [animation-delay:1.5s]" />
        </div>

        <div className="relative flex flex-col items-center gap-5 animate-fade-up">
          {/* Spinner dengan cincin gradien */}
          <div className="relative h-12 w-12">
            <div className="absolute inset-0 rounded-full bg-gradient-aurora opacity-20 animate-ping" />
            <div
              className="h-12 w-12 rounded-full border-[3px] border-transparent animate-spin"
              style={{
                borderTopColor: 'oklch(0.46 0.22 258)',
                borderRightColor: 'oklch(0.55 0.18 295 / 0.5)',
                background: 'conic-gradient(from 0deg, oklch(0.46 0.22 258 / 0.15), transparent)',
              }}
            />
          </div>

          {/* Teks */}
          <div className="flex flex-col items-center gap-1">
            <span
              className="text-base font-semibold text-gradient-primary"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Memuat Sistem LSP
            </span>
            <span className="text-xs font-medium text-muted-foreground tracking-widest uppercase">
              Mohon tunggu sebentar
            </span>
          </div>

          {/* Progress dots */}
          <div className="flex gap-1.5">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="h-1.5 w-1.5 rounded-full bg-primary/40 animate-bounce"
                style={{ animationDelay: `${i * 0.15}s` }}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="flex h-screen w-full overflow-hidden bg-aurora-mesh">

      {/* ── Dekorasi Aurora di Background (pointer-events:none) ── */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        {/* Blob safir — kiri atas */}
        <div
          className="absolute -top-48 -left-48 h-[600px] w-[600px] rounded-full opacity-[0.055] blur-[100px]"
          style={{ background: 'radial-gradient(circle, oklch(0.46 0.22 258), transparent 70%)' }}
        />
        {/* Blob amethyst — kanan tengah */}
        <div
          className="absolute top-1/3 -right-40 h-[480px] w-[480px] rounded-full opacity-[0.045] blur-[90px]"
          style={{ background: 'radial-gradient(circle, oklch(0.55 0.18 295), transparent 70%)' }}
        />
        {/* Blob toska — kiri bawah */}
        <div
          className="absolute -bottom-40 left-1/4 h-[420px] w-[420px] rounded-full opacity-[0.04] blur-[80px]"
          style={{ background: 'radial-gradient(circle, oklch(0.58 0.16 195), transparent 70%)' }}
        />
        {/* Dot grid pattern di atas blobs */}
        <div className="absolute inset-0 bg-dots opacity-40" />
      </div>

      {/* ── Sidebar ── */}
      <aside className="relative z-20 shrink-0 animate-slide-in-left">
        {/*
          Sidebar sudah memiliki latar sendiri dari var(--sidebar).
          Tambahkan class ini di komponen Sidebar jika belum ada:
          bg-sidebar/90 backdrop-blur-xl border-r border-sidebar-border
        */}
        <Sidebar user={user} />
      </aside>

      {/* ── Area Konten Utama ── */}
      <div className="relative z-10 flex flex-1 flex-col overflow-hidden">

        {/* Navbar sticky */}
        <header className="shrink-0 animate-fade-up">
          {/*
            Navbar sudah punya latar sendiri.
            Saran class di komponen Navbar:
            bg-background/80 backdrop-blur-xl border-b border-border/60
          */}
          <Navbar user={user} />
        </header>

        {/* Main content scroll area */}
        <main
          className="flex-1 overflow-y-auto animate-fade-up-delay-1"
          style={{
            /* Padding yang lebih generous untuk konten elegan */
            padding: 'clamp(1.25rem, 2.5vw, 2rem)',
          }}
        >
          {/*
            Wrapper ini memberi max-width konten agar tidak terlalu lebar
            di layar ultrawide, sambil tetap responsif
          */}
          <div className="mx-auto w-full max-w-screen-2xl">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}