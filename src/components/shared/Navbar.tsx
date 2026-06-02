"use client";

import { useState, useEffect } from "react";
import { LogOut, Menu, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { auth, db } from "@/lib/firebase";
import { signOut } from "firebase/auth";
import { useRouter } from "next/navigation";
import { UserData } from "@/hooks/useAuth";
import { collection, query, where, onSnapshot, orderBy, doc, updateDoc } from "firebase/firestore";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

interface NavbarProps {
  user: UserData | null;
}

interface Notification {
  id: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: any;
}

export default function Navbar({ user }: NavbarProps) {
  const router = useRouter();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  
  // Hitung jumlah notifikasi yang belum dibaca
  const unreadCount = notifications.filter(n => !n.isRead).length;

  // REVISI KRUSIAL: Real-time Listener menggunakan onSnapshot
  useEffect(() => {
    if (!user) return;

    const notifyRef = collection(db, "notifications");
    // Menguping database untuk user yang sedang login
    const q = query(
      notifyRef, 
      where("userId", "==", user.uid),
      orderBy("createdAt", "desc")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Notification[];
      setNotifications(list);
    }, (error) => {
      console.error("Gagal mendengarkan notifikasi:", error);
    });

    return () => unsubscribe();
  }, [user]);

  const handleLogout = async () => {
    await signOut(auth);
    router.push("/login");
  };

  const markAllAsRead = async () => {
    try {
      notifications.forEach(async (n) => {
        if (!n.isRead) {
          await updateDoc(doc(db, "notifications", n.id), { isRead: true });
        }
      });
    } catch (err) {
      console.error("Gagal memperbarui status baca:", err);
    }
  };

  return (
    <header className="flex h-16 items-center justify-between border-b bg-card px-6 shadow-sm z-50">
      <div className="flex items-center md:hidden">
        <Button variant="ghost" size="icon">
          <Menu className="h-5 w-5" />
        </Button>
        <span className="ml-2 font-bold text-primary">LSP-PRO</span>
      </div>
      
      <div className="hidden md:flex items-center text-sm font-medium text-muted-foreground">
        Selamat datang, <span className="text-foreground font-semibold ml-1">{user?.name || "Pengguna"}</span>
      </div>

      <div className="flex items-center gap-4">
        {/* TAB NOTIFIKASI MEWAH (POPOVER SHADCN) */}
        {user?.role === "asesi" && (
          <Popover onOpenChange={(open) => open && markAllAsRead()}>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" className="relative h-9 w-9 rounded-full border">
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground animate-bounce">
                    {unreadCount}
                  </span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-80 p-0" align="end">
              <div className="p-4 border-b bg-muted/40">
                <h4 className="font-semibold text-sm">Pemberitahuan Sistem</h4>
                <p className="text-xs text-muted-foreground mt-0.5">Info validasi & kelulusan Anda</p>
              </div>
              <div className="max-h-64 overflow-y-auto divide-y">
                {notifications.length === 0 ? (
                  <div className="p-4 text-center text-xs text-muted-foreground">
                    Belum ada pemberitahuan baru.
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div key={n.id} className={`p-4 text-xs transition-colors ${!n.isRead ? "bg-primary/5 font-medium" : "bg-background"}`}>
                      <div className="text-slate-800 font-semibold mb-0.5">{n.title}</div>
                      <div className="text-muted-foreground leading-relaxed">{n.message}</div>
                    </div>
                  ))
                )}
              </div>
            </PopoverContent>
          </Popover>
        )}

        <div className="text-xs font-bold uppercase text-foreground bg-secondary px-3 py-1 rounded-full tracking-wider border">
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