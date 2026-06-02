"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { collection, getDocs, doc, updateDoc, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useRouter } from "next/navigation";

// Import UI
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, CalendarPlus, UserCheck } from "lucide-react";

interface AssessmentData {
  id: string;
  asesiId: string;
  schemeId: string;
  status: string;
  asesiName?: string;
  schemeTitle?: string;
  assessorId?: string;
  scheduleDate?: string;
}

interface Asesor {
  uid: string;
  name: string;
}

export default function SchedulesPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [assessments, setAssessments] = useState<AssessmentData[]>([]);
  const [asesors, setAsesors] = useState<Asesor[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // State untuk Modal/Dialog Plotting
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedAssessment, setSelectedAssessment] = useState<AssessmentData | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // State Form
  const [selectedAsesor, setSelectedAsesor] = useState("");
  const [scheduleDate, setScheduleDate] = useState("");

  const fetchData = async () => {
    setIsLoading(true);
    try {
      // 1. Ambil daftar Asesor untuk pilihan di dropdown
      const usersRef = collection(db, "users");
      const asesorQuery = query(usersRef, where("role", "==", "asesor"));
      const asesorSnap = await getDocs(asesorQuery);
      const asesorList = asesorSnap.docs.map(d => ({ uid: d.id, name: d.data().name || "Asesor Tanpa Nama" }));
      setAsesors(asesorList);

      // 2. Ambil semua Assessment
      const assessSnap = await getDocs(collection(db, "assessments"));
      let assessList: AssessmentData[] = [];

      for (const d of assessSnap.docs) {
        const data = d.data();
        
        // Filter manual: Kita hanya butuh yang sudah di-submit Asesi (bukan pra_asesmen)
        if (data.status !== "pra_asesmen") {
          let asesiName = "Memuat...";
          let schemeTitle = "Memuat...";

          assessList.push({
            id: d.id,
            asesiId: data.asesiId,
            schemeId: data.schemeId,
            status: data.status,
            assessorId: data.assessorId,
            scheduleDate: data.scheduleDate,
            asesiName,
            schemeTitle,
          });
        }
      }

      // 3. Tarik nama Asesi dan nama Skema agar tabel mudah dibaca
      // Ini adalah trik Relasi NoSQL sederhana di sisi Client
      for (let i = 0; i < assessList.length; i++) {
        const userSnap = await getDocs(query(collection(db, "users"), where("__name__", "==", assessList[i].asesiId)));
        if (!userSnap.empty) assessList[i].asesiName = userSnap.docs[0].data().name;

        const schemeSnap = await getDocs(query(collection(db, "schemes"), where("__name__", "==", assessList[i].schemeId)));
        if (!schemeSnap.empty) assessList[i].schemeTitle = schemeSnap.docs[0].data().title;
      }

      setAssessments(assessList);
    } catch (error) {
      console.error("Gagal mengambil data:", error);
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

  const openScheduleDialog = (assessment: AssessmentData) => {
    setSelectedAssessment(assessment);
    setSelectedAsesor(assessment.assessorId || "");
    setScheduleDate(assessment.scheduleDate || "");
    setIsDialogOpen(true);
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAssessment) return;

    setIsSubmitting(true);
    try {
      await updateDoc(doc(db, "assessments", selectedAssessment.id), {
        assessorId: selectedAsesor,
        scheduleDate: scheduleDate,
        status: "dijadwalkan", // Status berubah menjadi dijadwalkan
        updatedAt: new Date(),
      });

      alert("Jadwal dan Asesor berhasil diplot!");
      setIsDialogOpen(false);
      fetchData(); // Refresh tabel
    } catch (error) {
      console.error("Gagal menyimpan jadwal:", error);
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
        <h1 className="text-3xl font-bold tracking-tight">Verifikasi & Penjadwalan</h1>
        <p className="text-muted-foreground mt-1">
          Kelola berkas pendaftaran Asesi, tentukan jadwal ujian, dan tugaskan Asesor.
        </p>
      </div>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nama Asesi</TableHead>
              <TableHead>Skema Sertifikasi</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {assessments.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                  Belum ada pendaftaran yang masuk antrean verifikasi.
                </TableCell>
              </TableRow>
            ) : (
              assessments.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">{item.asesiName}</TableCell>
                  <TableCell>{item.schemeTitle}</TableCell>
                  <TableCell>
                    {item.status === "menunggu_verifikasi" && <Badge className="bg-blue-500">Menunggu Verifikasi</Badge>}
                    {item.status === "dijadwalkan" && <Badge className="bg-purple-500">Dijadwalkan</Badge>}
                    {item.status === "selesai" && <Badge className="bg-green-500">Selesai / Lulus</Badge>}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => openScheduleDialog(item)}
                      className="border-primary text-primary hover:bg-primary/10"
                    >
                      {item.status === "dijadwalkan" ? <UserCheck className="h-4 w-4 mr-2" /> : <CalendarPlus className="h-4 w-4 mr-2" />}
                      {item.status === "dijadwalkan" ? "Ubah Jadwal" : "Plot Jadwal"}
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Modal / Dialog Plotting Asesor */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Penjadwalan Ujian</DialogTitle>
            <DialogDescription>
              Tugaskan Asesor dan tentukan tanggal ujian untuk Asesi <strong>{selectedAssessment?.asesiName}</strong>.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveSchedule} className="space-y-4 pt-4">
            <div className="space-y-2">
              <Label htmlFor="asesor">Pilih Asesor</Label>
              <select 
                id="asesor"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={selectedAsesor}
                onChange={(e) => setSelectedAsesor(e.target.value)}
                required
              >
                <option value="" disabled>-- Pilih Asesor --</option>
                {asesors.length === 0 ? (
                  <option value="" disabled>Belum ada user dengan role Asesor</option>
                ) : (
                  asesors.map(a => <option key={a.uid} value={a.uid}>{a.name}</option>)
                )}
              </select>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="date">Tanggal & Waktu Ujian</Label>
              <Input 
                id="date" 
                type="datetime-local" 
                value={scheduleDate}
                onChange={(e) => setScheduleDate(e.target.value)}
                required 
              />
            </div>

            <div className="flex justify-end pt-4 border-t mt-4">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Menyimpan..." : "Simpan Penjadwalan"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}