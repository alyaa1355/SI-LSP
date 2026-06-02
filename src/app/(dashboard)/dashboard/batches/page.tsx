"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { collection, getDocs, addDoc, doc, deleteDoc, serverTimestamp, query, orderBy, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useRouter } from "next/navigation";

// Import komponen UI
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { PlusCircle, Loader2, Trash2, MapPin, Monitor } from "lucide-react";

// Struktur Data
interface Batch {
  id: string;
  batchName: string;
  schemeId: string;
  schemeTitle?: string;
  method: "Online" | "Offline";
  location: string;
  examDate: string;
  assessorId: string;
  assessorName?: string;
  isActive: boolean;
}

export default function BatchesPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [batches, setBatches] = useState<Batch[]>([]);
  const [schemes, setSchemes] = useState<any[]>([]);
  const [assessors, setAssessors] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // State Form
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    batchName: "",
    schemeId: "",
    method: "Offline",
    location: "",
    examDate: "",
    assessorId: "",
  });

  const fetchData = async () => {
    setIsLoading(true);
    try {
      // 1. Ambil Data Skema (Untuk Dropdown & Tabel)
      const schemesSnap = await getDocs(query(collection(db, "schemes"), where("isActive", "==", true)));
      const schemesList = schemesSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      setSchemes(schemesList);

      // 2. Ambil Data Asesor (Untuk Dropdown & Tabel)
      const usersSnap = await getDocs(query(collection(db, "users"), where("role", "==", "asesor")));
      const assessorsList = usersSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      setAssessors(assessorsList);

      // 3. Ambil Data Gelombang
      const batchesSnap = await getDocs(query(collection(db, "batches"), orderBy("createdAt", "desc")));
      const batchesList = batchesSnap.docs.map(d => {
        const data = d.data();
        // Relasikan nama skema dan nama asesor
        const scheme = schemesList.find(s => s.id === data.schemeId);
        const assessor = assessorsList.find(a => a.id === data.assessorId);
        
        return {
          id: d.id,
          ...data,
          schemeTitle: scheme ? (scheme as any).title : "Skema Terhapus",
          assessorName: assessor ? (assessor as any).name : "Asesor Belum Diplot",
        } as Batch;
      });

      setBatches(batchesList);
    } catch (error) {
      console.error("Error mengambil data:", error);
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
      await addDoc(collection(db, "batches"), {
        ...formData,
        isActive: true, // Otomatis aktif saat dibuat
        createdAt: serverTimestamp(),
      });

      setFormData({ batchName: "", schemeId: "", method: "Offline", location: "", examDate: "", assessorId: "" });
      setIsDialogOpen(false);
      fetchData();
    } catch (error) {
      console.error("Gagal menyimpan gelombang:", error);
      alert("Terjadi kesalahan.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Hapus gelombang ujian ini? Asesi yang sudah mendaftar ke gelombang ini akan kehilangan jadwal.")) return;
    try {
      await deleteDoc(doc(db, "batches", id));
      fetchData();
    } catch (error) {
      console.error("Gagal menghapus:", error);
    }
  };

  if (authLoading || isLoading) {
    return <div className="flex h-full items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Manajemen Gelombang Ujian</h1>
          <p className="text-muted-foreground mt-1">Buat jadwal batch ujian untuk skema tertentu beserta lokasi dan asesornya.</p>
        </div>

        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button className="flex items-center gap-2"><PlusCircle className="h-4 w-4" /> Buat Gelombang Baru</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>Buat Gelombang Ujian</DialogTitle>
              <DialogDescription>Atur detail pelaksanaan ujian secara kolektif.</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 pt-4">
              
              <div className="space-y-2">
                <Label>Nama Gelombang</Label>
                <Input placeholder="Misal: Batch 1 - Mei 2026" value={formData.batchName} onChange={e => setFormData({...formData, batchName: e.target.value})} required />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Skema Sertifikasi</Label>
                  <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={formData.schemeId} onChange={e => setFormData({...formData, schemeId: e.target.value})} required>
                    <option value="" disabled>Pilih Skema</option>
                    {schemes.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>Asesor Penguji</Label>
                  <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={formData.assessorId} onChange={e => setFormData({...formData, assessorId: e.target.value})} required>
                    <option value="" disabled>Pilih Asesor</option>
                    {assessors.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Metode Ujian</Label>
                  <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={formData.method} onChange={e => setFormData({...formData, method: e.target.value as any})} required>
                    <option value="Offline">Offline (Tatap Muka)</option>
                    <option value="Online">Online (Daring)</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>Jadwal Ujian</Label>
                  <Input type="datetime-local" value={formData.examDate} onChange={e => setFormData({...formData, examDate: e.target.value})} required />
                </div>
              </div>

              <div className="space-y-2">
                <Label>{formData.method === "Online" ? "Link Meeting (Zoom/Meet)" : "Alamat Lengkap TUK (Tempat Uji Kompetensi)"}</Label>
                <Input placeholder={formData.method === "Online" ? "https://zoom.us/j/..." : "Jl. Jend. Sudirman No..."} value={formData.location} onChange={e => setFormData({...formData, location: e.target.value})} required />
              </div>

              <div className="flex justify-end pt-4">
                <Button type="submit" disabled={isSubmitting}>{isSubmitting ? "Menyimpan..." : "Simpan Gelombang"}</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nama Gelombang & Skema</TableHead>
              <TableHead>Pelaksanaan</TableHead>
              <TableHead>Asesor Penguji</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {batches.length === 0 ? (
              <TableRow><TableCell colSpan={4} className="h-24 text-center text-muted-foreground">Belum ada gelombang ujian.</TableCell></TableRow>
            ) : (
              batches.map((batch) => (
                <TableRow key={batch.id}>
                  <TableCell>
                    <div className="font-bold text-base">{batch.batchName}</div>
                    <div className="text-sm text-muted-foreground">{batch.schemeTitle}</div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2 mb-1">
                      {batch.method === "Online" ? <Monitor className="w-4 h-4 text-blue-500" /> : <MapPin className="w-4 h-4 text-red-500" />}
                      <span className="font-medium">{batch.method}</span>
                    </div>
                    <div className="text-xs text-muted-foreground">{new Date(batch.examDate).toLocaleString("id-ID")}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">{batch.assessorName}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(batch.id)}>
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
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