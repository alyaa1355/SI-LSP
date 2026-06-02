"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { collection, getDocs, doc, updateDoc, query, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useRouter } from "next/navigation";

// Import UI
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Loader2, ShieldAlert, UserCheck, Users } from "lucide-react";

interface UserData {
  id: string;
  name: string;
  email: string;
  role: "admin" | "asesor" | "asesi";
  createdAt?: any;
}

export default function UsersManagementPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [usersList, setUsersList] = useState<UserData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const fetchUsers = async () => {
    setIsLoading(true);
    try {
      // Mengambil semua data pengguna dari Firestore
      const usersRef = collection(db, "users");
      const snapshot = await getDocs(usersRef);
      
      const list = snapshot.docs.map(d => ({
        id: d.id,
        ...d.data()
      })) as UserData[];

      // Mengurutkan secara manual agar Admin selalu berada di atas
      list.sort((a, b) => {
        const roleWeight = { admin: 1, asesor: 2, asesi: 3 };
        return roleWeight[a.role] - roleWeight[b.role];
      });

      setUsersList(list);
    } catch (error) {
      console.error("Gagal mengambil data pengguna:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading) {
      // Proteksi rute: Hanya Admin yang boleh masuk
      if (user?.role !== "admin") router.push("/dashboard");
      else fetchUsers();
    }
  }, [user, authLoading, router]);

  // Fungsi untuk memperbarui Role pengguna
  const handleRoleChange = async (userId: string, newRole: "admin" | "asesor" | "asesi", userName: string) => {
    // Validasi keamanan sederhana
    if (userId === user?.uid) {
      alert("Anda tidak dapat mengubah hak akses akun Anda sendiri saat sedang login!");
      return;
    }

    if (!window.confirm(`Apakah Anda yakin ingin mengubah hak akses ${userName} menjadi ${newRole.toUpperCase()}?`)) {
      return;
    }

    setProcessingId(userId);
    try {
      await updateDoc(doc(db, "users", userId), {
        role: newRole,
        updatedAt: new Date(),
      });
      
      alert(`Berhasil! Hak akses ${userName} telah diperbarui menjadi ${newRole}.`);
      fetchUsers(); // Segarkan data tabel
    } catch (error) {
      console.error("Gagal memperbarui hak akses:", error);
      alert("Terjadi kesalahan saat memperbarui data.");
    } finally {
      setProcessingId(null);
    }
  };

  if (authLoading || isLoading) {
    return <div className="flex h-[80vh] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Manajemen Pengguna</h1>
        <p className="text-muted-foreground mt-1">
          Kelola seluruh akun yang terdaftar di sistem. Anda dapat menetapkan Asesor baru dari halaman ini.
        </p>
      </div>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nama Pengguna</TableHead>
              <TableHead>Email Akun</TableHead>
              <TableHead>Status Hak Akses</TableHead>
              <TableHead className="text-right">Aksi & Ubah Akses</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {usersList.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                  Belum ada data pengguna.
                </TableCell>
              </TableRow>
            ) : (
              usersList.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-2">
                      {item.role === "admin" ? <ShieldAlert className="w-4 h-4 text-red-500" /> : 
                       item.role === "asesor" ? <UserCheck className="w-4 h-4 text-green-500" /> : 
                       <Users className="w-4 h-4 text-blue-500" />}
                      {item.name}
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{item.email}</TableCell>
                  <TableCell>
                    <Badge 
                      variant="outline" 
                      className={
                        item.role === "admin" ? "border-red-500 text-red-600 bg-red-50" : 
                        item.role === "asesor" ? "border-green-500 text-green-600 bg-green-50" : 
                        "border-blue-500 text-blue-600 bg-blue-50"
                      }
                    >
                      {item.role.toUpperCase()}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end items-center gap-2">
                      {processingId === item.id ? (
                        <Loader2 className="w-5 h-5 animate-spin text-primary" />
                      ) : (
                        <select 
                          className="flex h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                          value={item.role}
                          onChange={(e) => handleRoleChange(item.id, e.target.value as any, item.name)}
                          disabled={item.id === user?.uid}
                          title={item.id === user?.uid ? "Tidak bisa mengubah akun sendiri" : "Ubah hak akses"}
                        >
                          <option value="asesi">Jadikan Asesi</option>
                          <option value="asesor">Jadikan Asesor</option>
                          <option value="admin">Jadikan Admin</option>
                        </select>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}