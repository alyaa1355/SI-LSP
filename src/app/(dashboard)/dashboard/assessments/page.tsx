"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { collection, query, where, getDocs, doc, updateDoc, addDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useRouter } from "next/navigation";

// Import UI
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, ClipboardEdit, CheckCircle2, XCircle } from "lucide-react";

interface AssessmentAssignment {
  id: string;
  asesiId: string;
  schemeId: string;
  status: string;
  scheduleDate?: string;
  asesiName?: string;
  schemeTitle?: string;
  finalResult?: string;
  notes?: string;
}

export default function AssessorAssessmentsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [assignments, setAssignments] = useState<AssessmentAssignment[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // State untuk Form Penilaian
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<AssessmentAssignment | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const [finalResult, setFinalResult] = useState<"Kompeten" | "Belum Kompeten" | "">("");
  const [notes, setNotes] = useState("");

  const fetchAssignments = async () => {
    setIsLoading(true);
    try {
      // 1. Ambil data assessment khusus untuk Asesor yang sedang login
      const q = query(
        collection(db, "assessments"), 
        where("assessorId", "==", user?.uid)
      );
      const snapshot = await getDocs(q);
      
      let list: AssessmentAssignment[] = [];

      for (const d of snapshot.docs) {
        const data = d.data();
        let asesiName = "Memuat...";
        let schemeTitle = "Memuat...";

        list.push({
          id: d.id,
          ...data,
          asesiName,
          schemeTitle,
        } as AssessmentAssignment);
      }

      // 2. Tarik nama Asesi dan nama Skema
      for (let i = 0; i < list.length; i++) {
        const userSnap = await getDocs(query(collection(db, "users"), where("__name__", "==", list[i].asesiId)));
        if (!userSnap.empty) list[i].asesiName = userSnap.docs[0].data().name;

        const schemeSnap = await getDocs(query(collection(db, "schemes"), where("__name__", "==", list[i].schemeId)));
        if (!schemeSnap.empty) list[i].schemeTitle = schemeSnap.docs[0].data().title;
      }

      // Urutkan: yang belum dinilai (dijadwalkan) di atas, yang selesai di bawah
      list.sort((a, b) => {
        if (a.status === "dijadwalkan" && b.status === "selesai") return -1;
        if (a.status === "selesai" && b.status === "dijadwalkan") return 1;
        return 0;
      });

      setAssignments(list);
    } catch (error) {
      console.error("Gagal mengambil tugas asesor:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading) {
      if (user?.role !== "asesor") router.push("/dashboard");
      else fetchAssignments();
    }
  }, [user, authLoading, router]);

  const openGradingDialog = (item: AssessmentAssignment) => {
    setSelectedItem(item);
    setFinalResult((item.finalResult as any) || "");
    setNotes(item.notes || "");
    setIsDialogOpen(true);
  };

  const handleSaveGrading = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem || !finalResult) {
      alert("Harap pilih hasil keputusan (Kompeten / Belum Kompeten).");
      return;
    }

    setIsSubmitting(true);
    try {
      await updateDoc(doc(db, "assessments", selectedItem.id), {
        finalResult: finalResult,
        notes: notes,
        status: "selesai", // Status diubah menjadi selesai
        updatedAt: new Date(),
      });

      // 2. TAMBAHAN REVISI: Picu Notifikasi Real-time ke Asesi!
      await addDoc(collection(db, "notifications"), {
        userId: selectedItem.asesiId, // Dikirim ke ID Asesi terkait
        title: finalResult === "Kompeten" ? "🎉 Selamat! Anda Dinyatakan Kompeten" : "⚠️ Hasil Penilaian Sertifikasi",
        message: finalResult === "Kompeten" 
          ? `Selamat! Anda dinyatakan LULUS (Kompeten) pada skema ${selectedItem.schemeTitle}. E-Certificate Anda kini sudah terbit dan dapat diunduh di tab Sertifikat Saya. Catatan Asesor: ${notes || '-'}`
          : `Hasil penilaian untuk skema ${selectedItem.schemeTitle} dinyatakan Belum Kompeten. Silakan hubungi Admin LSP untuk remedial. Catatan Asesor: ${notes || '-'}`,
        isRead: false,
        createdAt: new Date(),
      });

      alert("Penilaian berhasil disimpan & Notifikasi terkirim!");
      setIsDialogOpen(false);
      fetchAssignments(); // Refresh data
    } catch (error) {
      console.error("Gagal menyimpan penilaian:", error);
      alert("Terjadi kesalahan saat menyimpan data.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Format tanggal agar rapi
  const formatDate = (dateString?: string) => {
    if (!dateString) return "Belum diatur";
    return new Date(dateString).toLocaleString("id-ID", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  if (authLoading || isLoading) {
    return <div className="flex h-[80vh] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Tugas Penilaian</h1>
        <p className="text-muted-foreground mt-1">
          Daftar Asesi yang ditugaskan kepada Anda untuk dilakukan asesmen.
        </p>
      </div>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nama Asesi</TableHead>
              <TableHead>Skema & Tanggal Ujian</TableHead>
              <TableHead>Status & Hasil</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {assignments.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                  Belum ada Asesi yang ditugaskan kepada Anda.
                </TableCell>
              </TableRow>
            ) : (
              assignments.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">{item.asesiName}</TableCell>
                  <TableCell>
                    <div className="font-medium">{item.schemeTitle}</div>
                    <div className="text-xs text-muted-foreground">{formatDate(item.scheduleDate)}</div>
                  </TableCell>
                  <TableCell>
                    {item.status === "dijadwalkan" && <Badge className="bg-purple-500">Menunggu Ujian</Badge>}
                    {item.status === "selesai" && (
                      <Badge variant="outline" className={item.finalResult === "Kompeten" ? "border-green-500 text-green-600 bg-green-50" : "border-red-500 text-red-600 bg-red-50"}>
                        {item.finalResult === "Kompeten" ? <CheckCircle2 className="w-3 h-3 mr-1 inline" /> : <XCircle className="w-3 h-3 mr-1 inline" />}
                        {item.finalResult}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button 
                      variant={item.status === "selesai" ? "secondary" : "default"} 
                      size="sm"
                      onClick={() => openGradingDialog(item)}
                    >
                      <ClipboardEdit className="h-4 w-4 mr-2" />
                      {item.status === "selesai" ? "Lihat/Edit Hasil" : "Beri Nilai"}
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Modal / Dialog Penilaian Akhir */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Berita Acara Penilaian Akhir</DialogTitle>
            <DialogDescription>
              Evaluasi untuk <strong>{selectedItem?.asesiName}</strong> pada skema {selectedItem?.schemeTitle}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveGrading} className="space-y-6 pt-4">
            
            <div className="space-y-3">
              <Label className="text-base">Rekomendasi Keputusan <span className="text-destructive">*</span></Label>
              <div className="flex gap-4">
                <Button
                  type="button"
                  variant={finalResult === "Kompeten" ? "default" : "outline"}
                  className={`flex-1 ${finalResult === "Kompeten" ? "bg-green-600 hover:bg-green-700" : ""}`}
                  onClick={() => setFinalResult("Kompeten")}
                >
                  <CheckCircle2 className="w-4 h-4 mr-2" /> Kompeten (K)
                </Button>
                <Button
                  type="button"
                  variant={finalResult === "Belum Kompeten" ? "destructive" : "outline"}
                  className="flex-1"
                  onClick={() => setFinalResult("Belum Kompeten")}
                >
                  <XCircle className="w-4 h-4 mr-2" /> Belum Kompeten (BK)
                </Button>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <Label htmlFor="notes">Catatan Tambahan (Opsional)</Label>
              <Textarea 
                id="notes" 
                placeholder="Berikan umpan balik atau alasan atas keputusan di atas..." 
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="min-h-[100px]"
              />
            </div>

            <div className="flex justify-end pt-4 border-t">
              <Button type="submit" disabled={isSubmitting || !finalResult}>
                {isSubmitting ? "Menyimpan..." : "Kirim Hasil Penilaian"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}