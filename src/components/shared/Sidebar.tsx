"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Users, BookOpen, CheckSquare, FileText, UserCircle, CalendarDays } from "lucide-react";
import { cn } from "@/lib/utils";
import { UserData } from "@/hooks/useAuth";

interface SidebarProps {
  user: UserData | null;
}

export default function Sidebar({ user }: SidebarProps) {
  const pathname = usePathname();

  // Konfigurasi menu berdasarkan Role
  const menus = {
    admin: [
      { name: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
      { name: "Manajemen Pengguna", path: "/dashboard/users", icon: Users },
      { name: "Skema Sertifikasi", path: "/dashboard/schemes", icon: BookOpen },
      { name: "Gelombang Ujian", path: "/dashboard/batches", icon: CalendarDays }, // <--- TAMBAHKAN BARIS INI
      { name: "Verifikasi Pendaftar", path: "/dashboard/schedules", icon: CheckSquare },
    ],
    asesor: [
      { name: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
      { name: "Daftar Asesi", path: "/dashboard/asesi-list", icon: Users },
      { name: "Penilaian (APL-02)", path: "/dashboard/assessments", icon: FileText },
    ],
    asesi: [
      { name: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
      { name: "Daftar Skema", path: "/dashboard/register-scheme", icon: BookOpen },
      { name: "Data Pribadi (APL-01)", path: "/dashboard/apl01", icon: UserCircle },
      { name: "Sertifikat Saya", path: "/dashboard/certificates", icon: FileText },
    ],
  };

  // Mencegah error jika role belum terdeteksi
  const currentMenu = user?.role ? menus[user.role] : [];

  return (
    <div className="flex h-full w-64 flex-col border-r bg-card shadow-sm hidden md:flex">
      <div className="flex h-16 items-center px-6 border-b">
        <span className="text-xl font-bold text-primary tracking-tight">Certify</span>
      </div>
      <nav className="flex-1 space-y-1 px-4 py-6 overflow-y-auto">
        {currentMenu.map((item) => {
          const isActive = pathname === item.path;
          const Icon = item.icon;
          return (
            <Link
              key={item.name}
              href={item.path}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
                isActive 
                  ? "bg-primary text-primary-foreground shadow" 
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground"
              )}
            >
              <Icon className="h-4 w-4" />
              {item.name}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}