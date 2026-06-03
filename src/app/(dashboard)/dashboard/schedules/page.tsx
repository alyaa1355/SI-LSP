"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { collection, getDocs, doc, updateDoc, addDoc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useRouter } from "next/navigation";

// Import UI
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, CheckSquare, Calendar, User, MapPin } from "lucide-react";

interface AssessmentData {
  id: string;
  asesiId: string;
  schemeId: string;
  batchId?: string;
  status: string;
  asesiName?: string;
  schemeTitle?: string;
  batchName?: string;
  examDate?: string;
  method?: string;
  assessorName?: string;
  createdAt?: any;
}

export default function SchedulesPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [assessments, setAssessments] = useState<AssessmentData[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // State untuk Modal/Dialog Verifikasi
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedAssessment, setSelectedAssessment] = useState<AssessmentData | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!authLoading) {
      if (user?.role !== "admin") {
        router.push("/dashboard");
        return;
      }

      // Mulai proses memuat data Real-Time
      let unsubscribeAssessments: () => void;

      const setupRealtimeListener = async () => {
        setIsLoading(true);
        try {
          // 1. Ambil data pendukung (Master Data) sekali saja
          const usersSnap = await getDocs(collection(db, "users"));
          const usersList = usersSnap.docs.map(d => ({ id: d.id, ...d.data() }));

          const schemesSnap = await getDocs(collection(db, "schemes"));
          const schemesList = schemesSnap.docs.map(d => ({ id: d.id, ...d.data() }));

          const batchesSnap = await getDocs(collection(db, "batches"));
          const batchesList = batchesSnap.docs.map(d => ({ id: d.id, ...d.data() }));

          // 2. Pasang Listener REAL-TIME ke koleksi assessments
          unsubscribeAssessments = onSnapshot(collection(db, "assessments"), (snapshot) => {
            const assessList: AssessmentData[] = [];

            snapshot.docs.forEach((d) => {
              const data = d.data();
              
              if (data.status !== "pra_asesmen") {
                // Relasi Data
                const asesiUser = usersList.find(u => u.id === data.asesiId);
                const schemeData = schemesList.find(s => s.id === data.schemeId);
                const batchData = batchesList.find(b => b.id === data.batchId);
                
                let assessorName = "Asesor Tidak Ditemukan";
                if (batchData && (batchData as any).assessorId) {
                  const assessorUser = usersList.find(u => u.id === (batchData as any).assessorId);
                  if (assessorUser) assessorName = (assessorUser as any).name;
                }

                assessList.push({
                  id: d.id,
                  asesiId: data.asesiId,
                  schemeId: data.schemeId,
                  batchId: data.batchId,
                  status: data.status,
                  asesiName: asesiUser ? (asesiUser as any).name : "Asesi Tidak Diketahui",
                  schemeTitle: schemeData ? (schemeData as any).title : "Skema Terhapus",
                  batchName: batchData ? (batchData as any).batchName : "Gelombang Terhapus",
                  examDate: batchData ? (batchData as any).examDate : undefined,
                  method: batchData ? (batchData as any).method : undefined,
                  assessorName: assessorName,
                  createdAt: data.createdAt,
                });
              }
            });

            // Urutkan data dari yang paling baru
            assessList.sort((a, b) => {
              const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
              const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
              return timeB - timeA;
            });

            setAssessments(assessList);
            setIsLoading(false); // Matikan loading setelah data pertama kali masuk
          }, (error) => {
            console.error("Gagal mendengarkan data assessments:", error);
            setIsLoading(false);
          });

        } catch (error) {
          console.error("Gagal menyiapkan data Master:", error);
          setIsLoading(false);
        }
      };

      setupRealtimeListener();

      // Bersihkan listener saat Admin berpindah halaman
      return () => {
        if (unsubscribeAssessments) unsubscribeAssessments();
      };
    }
  }, [user, authLoading, router]);

  const openVerificationDialog = (assessment: AssessmentData) => {
    setSelectedAssessment(assessment);
    setIsDialogOpen(true);
  };

  const handleVerify = async () => {
    if (!selectedAssessment) return;

    setIsSubmitting(true);
    try {
      // 1. Update status menjadi dijadwalkan
      await updateDoc(doc(db, "assessments", selectedAssessment.id), {
        status: "dijadwalkan",
        updatedAt: new Date(),
      });

      // 2. Kirim Notifikasi Real-time ke Asesi
      await addDoc(collection(db, "notifications"), {
        userId: selectedAssessment.asesiId,
        title: "✅ Berkas Pendaftaran Diverifikasi",
        message: `Selamat! Berkas sertifikasi Anda untuk skema "${selectedAssessment.schemeTitle}" pada gelombang ${selectedAssessment.batchName} telah divalidasi. Jadwal ujian Anda telah aktif.`,
        isRead: false,
        createdAt: new Date(),
      });

      alert("Berkas berhasil diverifikasi & Notifikasi terkirim!");
      setIsDialogOpen(false);
      // TIDAK PERLU MEMANGGIL fetchData() LAGI! onSnapshot akan memuat ulangnya secara otomatis!
    } catch (error) {
      console.error("Gagal memverifikasi:", error);
      alert("Terjadi kesalahan.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (authLoading || isLoading) {
    return <div className="flex h-[80vh] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Verifikasi Pendaftar (Real-Time)</h1>
        <p className="text-muted-foreground mt-1">
          Halaman ini memantau pendaftar secara langsung. Anda tidak perlu memuat ulang halaman.
        </p>
      </div>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nama Asesi</TableHead>
              <TableHead>Skema & Gelombang</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {assessments.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="h-24 text-center text-muted-foreground flex flex-col items-center justify-center">
                  <div className="flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Mendengarkan data pendaftar baru...
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              assessments.map((item) => (
                <TableRow key={item.id} className="transition-all hover:bg-muted/50">
                  <TableCell className="font-medium">{item.asesiName}</TableCell>
                  <TableCell>
                    <div className="font-medium">{item.schemeTitle}</div>
                    <div className="text-xs text-muted-foreground">{item.batchName}</div>
                  </TableCell>
                  <TableCell>
                    {item.status === "menunggu_verifikasi" && <Badge className="bg-blue-500 animate-pulse">Menunggu Verifikasi</Badge>}
                    {item.status === "dijadwalkan" && <Badge className="bg-purple-500">Tervalidasi / Siap Ujian</Badge>}
                    {item.status === "selesai" && <Badge className="bg-green-500">Selesai / Lulus</Badge>}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => openVerificationDialog(item)}
                      className="border-primary text-primary hover:bg-primary/10"
                    >
                      <CheckSquare className="h-4 w-4 mr-2" />
                      {item.status === "menunggu_verifikasi" ? "Verifikasi Berkas" : "Lihat Detail"}
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Modal / Dialog Validasi */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[450px]">
          <DialogHeader>
            <DialogTitle>Validasi Berkas Asesi</DialogTitle>
            <DialogDescription>
              Tinjau informasi gelombang ujian yang dipilih oleh Asesi sebelum memberikan persetujuan.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 pt-2">
            <div className="rounded-lg border bg-muted/50 p-4 space-y-3">
              <div>
                <div className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Nama Peserta</div>
                <div className="font-semibold text-base">{selectedAssessment?.asesiName}</div>
              </div>
              
              <div className="grid grid-cols-2 gap-2 pt-2 border-t">
                <div>
                  <div className="text-xs text-muted-foreground mb-1">Skema</div>
                  <div className="text-sm font-medium">{selectedAssessment?.schemeTitle}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground mb-1">Gelombang</div>
                  <div className="text-sm font-medium">{selectedAssessment?.batchName}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t">
                <div>
                  <div className="text-xs text-muted-foreground mb-1 flex items-center gap-1"><Calendar className="w-3 h-3"/> Jadwal Ujian</div>
                  <div className="text-sm font-medium">
                    {selectedAssessment?.examDate ? new Date(selectedAssessment.examDate).toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" }) : "-"}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground mb-1 flex items-center gap-1"><MapPin className="w-3 h-3"/> Pelaksanaan</div>
                  <div className="text-sm font-medium">{selectedAssessment?.method}</div>
                </div>
              </div>

              <div className="pt-2 border-t">
                <div className="text-xs text-muted-foreground mb-1 flex items-center gap-1"><User className="w-3 h-3"/> Asesor Penguji</div>
                <div className="text-sm font-medium">{selectedAssessment?.assessorName}</div>
              </div>
            </div>

            {selectedAssessment?.status === "menunggu_verifikasi" ? (
              <>
                <p className="text-sm text-muted-foreground">
                  Dengan mengklik tombol di bawah, berkas Asesi dianggap valid, jadwal ujian akan diaktifkan, dan notifikasi akan dikirimkan.
                </p>
                <div className="flex justify-end pt-2">
                  <Button onClick={handleVerify} disabled={isSubmitting} className="w-full">
                    {isSubmitting ? "Memproses..." : "Validasi & Aktifkan Jadwal"}
                  </Button>
                </div>
              </>
            ) : (
              <div className="flex justify-end pt-2">
                <Button variant="secondary" onClick={() => setIsDialogOpen(false)} className="w-full">
                  Tutup
                </Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}