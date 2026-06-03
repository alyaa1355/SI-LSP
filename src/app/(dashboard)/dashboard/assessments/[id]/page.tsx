"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { doc, getDoc, updateDoc, addDoc, collection } from "firebase/firestore";
import { db } from "@/lib/firebase";
import Image from "next/image";
import Link from "next/link";
import { toast } from "sonner";

// Import Komponen UI
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, ArrowLeft, CheckCircle, XCircle, FileText, User, MapPin } from "lucide-react";

export default function ReviewAssessmentPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const assessmentId = params?.id;

  const [assessment, setAssessment] = useState<any>(null);
  const [asesiName, setAsesiName] = useState("Memuat...");
  const [schemeTitle, setSchemeTitle] = useState("Memuat...");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const fetchDetail = async () => {
      if (!assessmentId || !user) return;
      setIsLoading(true);

      try {
        const assessRef = doc(db, "assessments", assessmentId);
        const assessSnap = await getDoc(assessRef);

        if (!assessSnap.exists()) {
          toast.error("Data pendaftaran tidak ditemukan.");
          router.push("/dashboard/assessments");
          return;
        }

        const data = assessSnap.data();

        // Validasi Keamanan: Pastikan Asesor hanya membuka data yang ditugaskan padanya
        if (data.assessorId !== user.uid) {
          toast.error("Akses ditolak. Ini bukan Asesi Anda.");
          router.push("/dashboard/assessments");
          return;
        }

        setAssessment({ id: assessSnap.id, ...data });

        // Ambil nama Asesi dan nama Skema
        const userSnap = await getDoc(doc(db, "users", data.asesiId));
        if (userSnap.exists()) setAsesiName(userSnap.data().name);

        const schemeSnap = await getDoc(doc(db, "schemes", data.schemeId));
        if (schemeSnap.exists()) setSchemeTitle(schemeSnap.data().title);

      } catch (error) {
        console.error("Gagal memuat detail:", error);
        toast.error("Terjadi kesalahan saat memuat data.");
      } finally {
        setIsLoading(false);
      }
    };

    if (!authLoading) {
      if (user?.role !== "asesor") router.push("/dashboard");
      else fetchDetail();
    }
  }, [user, authLoading, assessmentId, router]);

  const handleGrade = async (result: "Kompeten" | "Belum Kompeten") => {
    if (!assessment) return;

    const confirmMessage = `Apakah Anda yakin memberikan nilai "${result}" kepada ${asesiName}? Keputusan ini bersifat final.`;
    if (!window.confirm(confirmMessage)) return;

    setIsSubmitting(true);
    try {
      await updateDoc(doc(db, "assessments", assessment.id), {
        status: "selesai",
        finalResult: result,
        updatedAt: new Date(),
      });

      await addDoc(collection(db, "notifications"), {
        userId: assessment.asesiId,
        title: "📄 Hasil Penilaian Sertifikasi",
        message: `Ujian sertifikasi Anda untuk skema "${schemeTitle}" telah dinilai. Hasil akhir Anda adalah: ${result.toUpperCase()}.`,
        isRead: false,
        createdAt: new Date(),
      });

      toast.success("Penilaian berhasil disimpan!");
      router.push("/dashboard/assessments");
    } catch (error) {
      console.error("Gagal menyimpan penilaian:", error);
      toast.error("Terjadi kesalahan saat menyimpan data.");
      setIsSubmitting(false);
    }
  };

  if (authLoading || isLoading) {
    return <div className="flex h-[80vh] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  const apl01 = assessment?.apl01 || {};
  const isFinished = assessment?.status === "selesai";

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-10">
      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" asChild>
          <Link href="/dashboard/assessments"><ArrowLeft className="h-4 w-4" /></Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Tinjauan Berkas Asesi</h1>
          <p className="text-muted-foreground text-sm mt-1">Skema: {schemeTitle}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* KOLOM KIRI: Identitas & Dokumen */}
        <div className="md:col-span-2 space-y-6">
          <Card>
            <CardHeader className="bg-muted/30 border-b pb-4">
              <CardTitle className="text-lg flex items-center gap-2">
                <User className="h-5 w-5 text-primary"/> Data Pribadi (APL-01)
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-6">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground block mb-1">Nama Lengkap</span>
                  <span className="font-semibold">{asesiName}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block mb-1">NIK</span>
                  <span className="font-mono bg-muted px-2 py-1 rounded">{apl01.nik || "Tidak ada data"}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block mb-1">No. Telepon</span>
                  <span>{apl01.phone || "-"}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block mb-1">Pendidikan</span>
                  <span>{apl01.education || "-"}</span>
                </div>
                <div className="col-span-2">
                  <span className="text-muted-foreground block mb-1">Alamat Lengkap</span>
                  <span className="text-muted-foreground">{apl01.address || "-"}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="bg-muted/30 border-b pb-4">
              <CardTitle className="text-lg flex items-center gap-2">
                <FileText className="h-5 w-5 text-primary"/> Kelengkapan Bukti (APL-02)
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              {assessment?.apl02 ? (
                <div className="flex items-center gap-3 p-4 bg-green-50 text-green-700 rounded-md border border-green-200">
                  <CheckCircle className="h-5 w-5" />
                  <div>
                    <p className="font-medium">Asesmen Mandiri Selesai</p>
                    <p className="text-sm opacity-90">Asesi telah mengklaim kompeten pada seluruh unit skema ini.</p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-red-500">Asesi belum melengkapi APL-02.</p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* KOLOM KANAN: Bukti Gambar & Keputusan */}
        <div className="space-y-6">
          <Card>
            <CardHeader className="bg-muted/30 border-b pb-4">
              <CardTitle className="text-lg">Dokumen Identitas</CardTitle>
              <CardDescription>KTP / Ijazah Terakhir</CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              {apl01.identityDocumentUrl ? (
                <a href={apl01.identityDocumentUrl} target="_blank" rel="noopener noreferrer" className="block relative aspect-[4/3] w-full rounded-md overflow-hidden border-2 border-muted hover:opacity-90 transition-opacity">
                  <Image 
                    src={apl01.identityDocumentUrl} 
                    alt="Dokumen Identitas Asesi" 
                    fill 
                    className="object-cover"
                  />
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
                    <span className="text-white font-medium text-sm">Klik untuk perbesar</span>
                  </div>
                </a>
              ) : (
                <div className="aspect-[4/3] w-full bg-muted flex items-center justify-center rounded-md border-2 border-dashed">
                  <span className="text-muted-foreground text-sm">Tidak ada dokumen</span>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-primary/20 shadow-md">
            <CardHeader className="bg-primary/5 border-b pb-4">
              <CardTitle className="text-lg">Keputusan Asesor</CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-4">
              {isFinished ? (
                <div className="text-center space-y-2">
                  <p className="text-sm text-muted-foreground">Status Penilaian:</p>
                  <Badge className={`text-sm px-4 py-1 ${assessment.finalResult === "Kompeten" ? "bg-green-500 hover:bg-green-600" : "bg-red-500 hover:bg-red-600"}`}>
                    {assessment.finalResult}
                  </Badge>
                </div>
              ) : (
                <>
                  <p className="text-sm text-muted-foreground text-center">Berikan penilaian berdasarkan bukti-bukti yang terlampir.</p>
                  <div className="grid grid-cols-1 gap-3">
                    <Button 
                      variant="outline" 
                      className="border-green-500 text-green-600 hover:bg-green-50"
                      disabled={isSubmitting}
                      onClick={() => handleGrade("Kompeten")}
                    >
                      <CheckCircle className="w-4 h-4 mr-2" /> Kompeten (K)
                    </Button>
                    <Button 
                      variant="outline" 
                      className="border-red-500 text-red-600 hover:bg-red-50"
                      disabled={isSubmitting}
                      onClick={() => handleGrade("Belum Kompeten")}
                    >
                      <XCircle className="w-4 h-4 mr-2" /> Belum Kompeten (BK)
                    </Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>

      </div>
    </div>
  );
}