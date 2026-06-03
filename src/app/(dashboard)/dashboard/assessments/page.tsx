"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { collection, getDocs, doc, updateDoc, query, where, addDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useRouter } from "next/navigation";
import Link from "next/link";

// Import UI Komponen
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, FileSignature, CheckCircle, XCircle, User } from "lucide-react";

interface AssessmentData {
  id: string;
  asesiId: string;
  schemeId: string;
  status: string;
  finalResult?: string;
  asesiName?: string;
  schemeTitle?: string;
  batchName?: string;
}

export default function AssessorAssessmentsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [assessments, setAssessments] = useState<AssessmentData[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // State untuk Modal Penilaian
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedAssessment, setSelectedAssessment] = useState<AssessmentData | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchData = async () => {
    if (!user) return;
    setIsLoading(true);

    try {
      // 1. Ambil data pendukung untuk mendapatkan nama
      const usersSnap = await getDocs(collection(db, "users"));
      const usersList = usersSnap.docs.map(d => ({ id: d.id, ...d.data() }));

      const schemesSnap = await getDocs(collection(db, "schemes"));
      const schemesList = schemesSnap.docs.map(d => ({ id: d.id, ...d.data() }));

      const batchesSnap = await getDocs(collection(db, "batches"));
      const batchesList = batchesSnap.docs.map(d => ({ id: d.id, ...d.data() }));

      // 2. Ambil Pendaftaran yang DITUGASKAN KE ASESOR INI
      const qAssess = query(collection(db, "assessments"), where("assessorId", "==", user.uid));
      const assessSnap = await getDocs(qAssess);
      
      const assessList: AssessmentData[] = [];

      assessSnap.docs.forEach((d) => {
        const data = d.data();
        
        // Asesor hanya menilai yang statusnya "dijadwalkan" atau sudah "selesai"
        if (data.status === "dijadwalkan" || data.status === "selesai") {
          const asesiUser = usersList.find(u => u.id === data.asesiId);
          const schemeData = schemesList.find(s => s.id === data.schemeId);
          const batchData = batchesList.find(b => b.id === data.batchId);

          assessList.push({
            id: d.id,
            asesiId: data.asesiId,
            schemeId: data.schemeId,
            status: data.status,
            finalResult: data.finalResult,
            asesiName: asesiUser ? (asesiUser as any).name : "Asesi Tidak Diketahui",
            schemeTitle: schemeData ? (schemeData as any).title : "Skema Terhapus",
            batchName: batchData ? (batchData as any).batchName : "Gelombang Terhapus",
          });
        }
      });

      setAssessments(assessList);
    } catch (error) {
      console.error("Gagal mengambil data penilaian:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading) {
      if (user?.role !== "asesor") router.push("/dashboard");
      else fetchData();
    }
  }, [user, authLoading, router]);

  const openGradingDialog = (assessment: AssessmentData) => {
    setSelectedAssessment(assessment);
    setIsDialogOpen(true);
  };

  // Fungsi untuk menyimpan hasil penilaian
  const handleGrade = async (result: "Kompeten" | "Belum Kompeten") => {
    if (!selectedAssessment) return;

    const confirmMessage = `Apakah Anda yakin ingin memberikan nilai "${result}" kepada ${selectedAssessment.asesiName}? Keputusan ini bersifat final.`;
    if (!window.confirm(confirmMessage)) return;

    setIsSubmitting(true);
    try {
      // 1. Update status dan hasil akhir di Firestore
      await updateDoc(doc(db, "assessments", selectedAssessment.id), {
        status: "selesai",
        finalResult: result,
        updatedAt: new Date(),
      });

      // 2. Kirim Notifikasi ke Asesi
      await addDoc(collection(db, "notifications"), {
        userId: selectedAssessment.asesiId,
        title: "📄 Hasil Penilaian Sertifikasi",
        message: `Ujian sertifikasi Anda untuk skema "${selectedAssessment.schemeTitle}" telah dinilai. Hasil akhir Anda adalah: ${result.toUpperCase()}.`,
        isRead: false,
        createdAt: new Date(),
      });

      alert("Penilaian berhasil disimpan!");
      setIsDialogOpen(false);
      fetchData(); // Segarkan data tabel
    } catch (error) {
      console.error("Gagal menyimpan penilaian:", error);
      alert("Terjadi kesalahan saat menyimpan data.");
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
        <h1 className="text-3xl font-bold tracking-tight">Daftar Penilaian Asesi</h1>
        <p className="text-muted-foreground mt-1">
          Berikan penilaian kompetensi kepada Asesi yang telah ditugaskan kepada Anda.
        </p>
      </div>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nama Asesi</TableHead>
              <TableHead>Skema & Gelombang</TableHead>
              <TableHead>Status Ujian</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {assessments.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                  Belum ada jadwal Asesi yang ditugaskan kepada Anda.
                </TableCell>
              </TableRow>
            ) : (
              assessments.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">{item.asesiName}</TableCell>
                  <TableCell>
                    <div className="font-medium">{item.schemeTitle}</div>
                    <div className="text-xs text-muted-foreground">{item.batchName}</div>
                  </TableCell>
                  <TableCell>
                    {item.status === "dijadwalkan" ? (
                      <Badge className="bg-blue-500">Siap Dinilai</Badge>
                    ) : (
                      <Badge className={item.finalResult === "Kompeten" ? "bg-green-500" : "bg-red-500"}>
                        Selesai ({item.finalResult})
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {item.status === "dijadwalkan" ? (
                      <Button size="sm" asChild>
                        <Link href={`/dashboard/assessments/${item.id}`}>
                          <FileSignature className="h-4 w-4 mr-2" /> Tinjau & Nilai
                        </Link>
                      </Button>
                    ) : (
                      <Button variant="secondary" size="sm" asChild disabled>
                        <span>Lihat Hasil</span>
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Modal / Dialog Penilaian */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[450px]">
          <DialogHeader>
            <DialogTitle>Keputusan Penilaian Asesi</DialogTitle>
            <DialogDescription>
              Pastikan Anda telah memeriksa seluruh bukti observasi dan kelengkapan dokumen Asesi sebelum memberikan keputusan akhir.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 pt-2">
            <div className="rounded-lg border bg-muted/50 p-4 space-y-3">
              <div className="flex items-center gap-3 border-b pb-3">
                <div className="bg-primary/10 p-2 rounded-full">
                  <User className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Peserta Sertifikasi</div>
                  <div className="font-bold text-base">{selectedAssessment?.asesiName}</div>
                </div>
              </div>
              
              <div>
                <div className="text-xs text-muted-foreground mb-1">Skema Sertifikasi</div>
                <div className="text-sm font-medium">{selectedAssessment?.schemeTitle}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground mb-1">ID Pendaftaran (Ref)</div>
                <div className="text-xs font-mono bg-background p-1 border rounded">{selectedAssessment?.id}</div>
              </div>
            </div>

            <div className="pt-2">
              <p className="text-sm font-medium mb-3 text-center">Berdasarkan bukti yang terkumpul, Asesi dinyatakan:</p>
              <div className="grid grid-cols-2 gap-3">
                <Button 
                  variant="outline" 
                  className="border-green-500 text-green-600 hover:bg-green-50"
                  disabled={isSubmitting}
                  onClick={() => handleGrade("Kompeten")}
                >
                  <CheckCircle className="w-4 h-4 mr-2" /> Kompeten
                </Button>
                <Button 
                  variant="outline" 
                  className="border-red-500 text-red-600 hover:bg-red-50"
                  disabled={isSubmitting}
                  onClick={() => handleGrade("Belum Kompeten")}
                >
                  <XCircle className="w-4 h-4 mr-2" /> Belum Kompeten
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}