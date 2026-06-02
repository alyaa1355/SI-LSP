"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "next/navigation";
import { collection, getDocs, addDoc, deleteDoc, doc, serverTimestamp, updateDoc, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import Link from "next/link";

// Import UI
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PlusCircle, Loader2, Trash2, List } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

interface Scheme {
  id: string;
  schemeCode: string;
  title: string;
  description?: string;
  isActive?: boolean;
}

export default function SchemesPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  
  const [schemes, setSchemes] = useState<Scheme[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const [formData, setFormData] = useState({
    schemeCode: "",
    title: "",
    description: ""
  });

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const schemesRef = collection(db, "schemes");
      const snap = await getDocs(schemesRef);
      const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Scheme[];
      setSchemes(data);
    } catch (error) {
      console.error("Error fetching schemes:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading) {
      if (user?.role !== "admin") router.push("/dashboard");
      else fetchData();
    }
  }, [user, authLoading, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await addDoc(collection(db, "schemes"), {
        ...formData,
        isActive: true, // Skema baru otomatis aktif
        createdAt: serverTimestamp()
      });
      setFormData({ schemeCode: "", title: "", description: "" });
      setIsDialogOpen(false);
      fetchData();
    } catch (error) {
      console.error("Error saving scheme:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    // 1. Berikan peringatan yang lebih jelas kepada Admin
    if (!window.confirm("Hapus skema ini? Peringatan: Semua Gelombang (Batch) ujian yang terkait dengan skema ini juga akan terhapus secara permanen.")) {
      return;
    }

    try {
      // 2. Hapus dokumen Skema utama terlebih dahulu
      await deleteDoc(doc(db, "schemes", id));

      // 3. QA FIX: Cascade Delete untuk Gelombang (Batches) terkait
      // Cari semua batch yang memiliki schemeId sama dengan id skema yang baru dihapus
      const qBatches = query(collection(db, "batches"), where("schemeId", "==", id));
      const batchSnap = await getDocs(qBatches);

      // Siapkan array berisi sekumpulan perintah hapus (Promises)
      const deletePromises = batchSnap.docs.map((batchDoc) => 
        deleteDoc(doc(db, "batches", batchDoc.id))
      );

      // Eksekusi semua perintah hapus secara bersamaan
      await Promise.all(deletePromises);

      // 4. Segarkan tabel setelah semua proses selesai
      fetchData();
      alert("Skema beserta seluruh gelombang yang terkait berhasil dihapus!");

    } catch (error) {
      console.error("Error menghapus skema dan relasinya:", error);
      alert("Terjadi kesalahan saat menghapus data.");
    }
  };

  // FUNGSI BARU: Mengubah status Aktif / Nonaktif
  const handleToggleStatus = async (id: string, currentStatus: boolean | undefined) => {
    try {
      // Jika status saat ini true, maka ubah jadi false. Jika false/undefined, ubah jadi true.
      const newStatus = currentStatus === true ? false : true;
      
      await updateDoc(doc(db, "schemes", id), {
        isActive: newStatus
      });
      
      // Refresh data setelah berhasil diubah
      fetchData();
    } catch (error) {
      console.error("Error updating status:", error);
      alert("Gagal mengubah status skema.");
    }
  };

  if (authLoading || isLoading) {
    return <div className="flex h-full items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Manajemen Skema</h1>
          <p className="text-muted-foreground mt-1">Kelola daftar skema sertifikasi LSP.</p>
        </div>

        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button className="flex items-center gap-2">
              <PlusCircle className="h-4 w-4" /> Tambah Skema
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Tambah Skema Baru</DialogTitle>
              <DialogDescription>Masukkan detail skema sertifikasi baru.</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label htmlFor="schemeCode">Kode Skema</Label>
                <Input id="schemeCode" placeholder="Misal: SS-01" value={formData.schemeCode} onChange={(e) => setFormData({...formData, schemeCode: e.target.value})} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="title">Judul Skema</Label>
                <Input id="title" placeholder="Misal: Pemrograman Web" value={formData.title} onChange={(e) => setFormData({...formData, title: e.target.value})} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Deskripsi (Opsional)</Label>
                <Input id="description" placeholder="Deskripsi singkat skema" value={formData.description} onChange={(e) => setFormData({...formData, description: e.target.value})} />
              </div>
              <div className="flex justify-end pt-4">
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Menyimpan..." : "Simpan Skema"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {schemes.length === 0 ? (
          <div className="col-span-full flex flex-col items-center justify-center p-8 border rounded-lg border-dashed bg-card/50 text-center">
            <p className="text-muted-foreground">Belum ada skema yang ditambahkan.</p>
          </div>
        ) : (
          schemes.map((scheme) => (
            <Card key={scheme.id} className="relative overflow-hidden flex flex-col hover:border-primary/50 transition-colors">
              {/* TOMBOL TOGGLE STATUS */}
              <div className="absolute top-3 right-3 z-10">
                <Badge 
                  className={`cursor-pointer transition-colors ${scheme.isActive === true ? "bg-green-500 hover:bg-green-600" : "bg-slate-200 hover:bg-slate-300 text-slate-700"}`}
                  onClick={() => handleToggleStatus(scheme.id, scheme.isActive)}
                  title="Klik untuk mengubah status"
                >
                  {scheme.isActive === true ? "Aktif" : "Nonaktif"}
                </Badge>
              </div>

              <CardHeader className="pb-3 pr-24">
                <p className="text-xs font-mono text-muted-foreground mb-1">{scheme.schemeCode}</p>
                <CardTitle className="text-xl leading-tight">{scheme.title}</CardTitle>
              </CardHeader>
              <CardContent className="flex-1 pb-16">
                <p className="text-sm text-muted-foreground line-clamp-3">
                  {scheme.description || "Tidak ada deskripsi."}
                </p>
              </CardContent>
              <div className="absolute bottom-0 left-0 right-0 p-3 bg-card border-t flex justify-between items-center gap-2">
                <Button variant="outline" size="sm" asChild className="w-full">
                  <Link href={`/dashboard/schemes/${scheme.id}`}>
                    <List className="h-4 w-4 mr-2" /> Kelola Unit
                  </Link>
                </Button>
                <Button variant="destructive" size="icon" className="shrink-0" onClick={() => handleDelete(scheme.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}