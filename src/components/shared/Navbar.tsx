"use client";

import { LogOut, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { auth } from "@/lib/firebase";
import { signOut } from "firebase/auth";
import { useRouter } from "next/navigation";
import { UserData } from "@/hooks/useAuth";

interface NavbarProps {
  user: UserData | null;
}

export default function Navbar({ user }: NavbarProps) {
  const router = useRouter();

  const handleLogout = async () => {
    await signOut(auth);
    router.push("/login");
  };

  return (
    <header className="flex h-16 items-center justify-between border-b bg-card px-6 shadow-sm">
      <div className="flex items-center md:hidden">
        {/* Placeholder untuk tombol menu mobile nanti */}
        <Button variant="ghost" size="icon">
          <Menu className="h-5 w-5" />
        </Button>
        <span className="ml-2 font-bold text-primary">LSP-PRO</span>
      </div>
      
      <div className="hidden md:flex items-center text-sm font-medium text-muted-foreground">
        Selamat datang, {user?.name || "Pengguna"}
      </div>

      <div className="flex items-center gap-4">
        <div className="text-sm font-semibold capitalize text-foreground bg-secondary px-3 py-1 rounded-full">
          {user?.role || "Loading..."}
        </div>
        <Button variant="ghost" size="sm" onClick={handleLogout} className="text-destructive hover:text-destructive hover:bg-destructive/10">
          <LogOut className="h-4 w-4 mr-2" />
          Keluar
        </Button>
      </div>
    </header>
  );
}