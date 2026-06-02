"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { doc, getDoc, collection, query, where, getDocs, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { CldUploadWidget } from "next-cloudinary";

// Import komponen UI
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Save, UploadCloud, CheckCircle2, AlertCircle } from "lucide-react";
import Image from "next/image";

// Definisi tipe data agar rapi
interface Unit {
  id: string;
  unitCode: string;
  title: string;
  elements: string[];
}

interface UnitAssessment {
  isCompetent: boolean | null;
  portfolioUrl: string;
}

export default function APL02Page() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const assessmentId = params?.id;

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [schemeTitle, setSchemeTitle] = useState("");
  const [units, setUnits] = useState<Unit[]>([]);

  // State untuk menyimpan jawaban Asesi (K/BK dan URL Bukti)
  // Formatnya: { "unitId1": { isCompetent: true, portfolioUrl: "http..." }, ... }
  const [apl02Data, setApl02Data] = useState<Record<string, UnitAssessment>>({});

  useEffect(() => {
    const fetchAssessmentAndUnits = async () => {
      if (!assessmentId || !user) return;

      try {
        // 1. Ambil data pendaftaran
        const assessmentRef = doc(db, "assessments", assessmentId);
        const assessmentSnap = await getDoc(assessmentRef);

        if (!assessmentSnap.exists()) {
          alert("Data pendaftaran tidak ditemukan.");
          router.push("/dashboard");
          return;
        }

        const data = assessmentSnap.data();
        if (data.asesiId !== user.uid) {
          alert("Akses ditolak.");
          router.push("/dashboard");
          return;
        }

        // Validasi keamanan: Pastikan APL-01 sudah diselesaikan
        if (!data.apl01) {
          alert("Anda harus melengkapi Formulir APL-01 terlebih dahulu.");
          router.push(`/dashboard/apl01/${assessmentId}`);
          return;
        }

        // 2. Ambil judul skema
        const schemeSnap = await getDoc(doc(db, "schemes", data.schemeId));
        if (schemeSnap.exists()) {
          setSchemeTitle(schemeSnap.data().title);
        }

        // 3. Ambil daftar Unit Kompetensi untuk skema ini
        const unitsRef = collection(db, "units");
        const q = query(unitsRef, where("schemeId", "==", data.schemeId));
        const unitsSnap = await getDocs(q);
        
        const fetchedUnits = unitsSnap.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })) as Unit[];
        
        setUnits(fetchedUnits);

        // 4. Inisialisasi state apl02Data jika sebelumnya belum ada
        if (data.apl02) {
          // Jika sudah pernah diisi (mode edit)
          const existingData: Record<string, UnitAssessment> = {};
          data.apl02.forEach((item: any) => {
            existingData[item.unitId] = { isCompetent: item.isCompetent, portfolioUrl: item.portfolioUrl };
          });
          setApl02Data(existingData);
        } else {
          // Jika baru pertama kali buka
          const initialData: Record<string, UnitAssessment> = {};
          fetchedUnits.forEach(unit => {
            initialData[unit.id] = { isCompetent: null, portfolioUrl: "" };
          });
          setApl02Data(initialData);
        }

      } catch (error) {
        console.error("Gagal mengambil data:", error);
      } finally {
        setIsLoading(false);
      }
    };

    if (!authLoading) {
      if (user?.role !== "asesi") router.push("/dashboard");
      else fetchAssessmentAndUnits();
    }
  }, [user, authLoading, assessmentId, router]);

  // Fungsi untuk menangani pilihan Kompeten / Belum Kompeten
  const handleCompetencyChange = (unitId: string, value: boolean) => {
    setApl02Data(prev => ({
      ...prev,
      [unitId]: { ...prev[unitId], isCompetent: value }
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assessmentId) return;

    // Validasi: Pastikan semua unit sudah dijawab K atau BK
    const allAnswered = units.every(unit => apl02Data[unit.id]?.isCompetent !== null);
    if (!allAnswered) {
      alert("Mohon nilai diri Anda (Kompeten / Belum) untuk seluruh Unit Kompetensi sebelum menyimpan.");
      return;
    }

    setIsSubmitting(true);
    try {
      // Ubah format objek state menjadi array untuk disimpan di database
      const formattedApl02 = units.map(unit => ({
        unitId: unit.id,
        unitCode: unit.unitCode,
        isCompetent: apl02Data[unit.id].isCompetent,
        portfolioUrl: apl02Data[unit.id].portfolioUrl,
      }));

      await updateDoc(doc(db, "assessments", assessmentId), {
        apl02: formattedApl02,
        status: "menunggu_verifikasi", // Ubah status agar masuk ke antrean Admin
        updatedAt: new Date(),
      });

      alert("Asesmen Mandiri berhasil diselesaikan! Silakan tunggu verifikasi dari Admin.");
      router.push("/dashboard"); 
    } catch (error) {
      console.error("Gagal menyimpan APL-02:", error);
      alert("Terjadi kesalahan saat menyimpan data.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (authLoading || isLoading) {
    return (
      <div className="flex h-[80vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Formulir APL-02</h1>
        <p className="text-muted-foreground mt-1">
          Asesmen Mandiri. Silakan nilai kemampuan Anda berdasarkan kriteria pada Skema: <strong className="text-foreground">{schemeTitle}</strong>
        </p>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-md p-4 flex items-start gap-3">
        <AlertCircle className="h-5 w-5 text-blue-600 mt-0.5 shrink-0" />
        <div className="text-sm text-blue-800">
          <p className="font-semibold mb-1">Petunjuk Pengisian:</p>
          <ul className="list-disc list-inside space-y-1">
            <li>Baca setiap Elemen Kompetensi dengan saksama.</li>
            <li>Pilih <strong>Kompeten (K)</strong> jika Anda merasa mampu, atau <strong>Belum Kompeten (BK)</strong> jika tidak.</li>
            <li>Unggah bukti yang relevan (Sertifikat, Foto Proyek, Surat Keterangan) untuk mendukung klaim kompetensi Anda.</li>
          </ul>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {units.length === 0 ? (
          <div className="p-8 border rounded-lg border-dashed bg-card/50 text-center text-muted-foreground">
            Belum ada Unit Kompetensi yang ditambahkan oleh Admin untuk skema ini.
          </div>
        ) : (
          units.map((unit, index) => {
            const currentData = apl02Data[unit.id] || { isCompetent: null, portfolioUrl: "" };
            
            return (
              <Card key={unit.id} className="shadow-sm overflow-hidden">
                <CardHeader className="bg-muted/30 border-b pb-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div>
                      <Badge variant="outline" className="mb-2">Unit {index + 1}</Badge>
                      <CardTitle className="text-lg">{unit.title}</CardTitle>
                      <CardDescription className="font-mono mt-1">{unit.unitCode}</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                
                <CardContent className="pt-4 space-y-6">
                  {/* Daftar Elemen Kompetensi */}
                  <div>
                    <h4 className="text-sm font-semibold mb-2">Elemen Kompetensi yang dinilai:</h4>
                    <ul className="list-decimal list-inside text-sm text-muted-foreground space-y-1">
                      {unit.elements && unit.elements.map((el, i) => (
                        <li key={i}>{el}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t">
                    {/* Pemilihan K / BK */}
                    <div className="space-y-3">
                      <h4 className="text-sm font-semibold">Apakah Anda merasa Kompeten? <span className="text-destructive">*</span></h4>
                      <div className="flex gap-3">
                        <Button
                          type="button"
                          variant={currentData.isCompetent === true ? "default" : "outline"}
                          className={`flex-1 ${currentData.isCompetent === true ? "bg-green-600 hover:bg-green-700" : ""}`}
                          onClick={() => handleCompetencyChange(unit.id, true)}
                        >
                          Kompeten (K)
                        </Button>
                        <Button
                          type="button"
                          variant={currentData.isCompetent === false ? "destructive" : "outline"}
                          className="flex-1"
                          onClick={() => handleCompetencyChange(unit.id, false)}
                        >
                          Belum Kompeten (BK)
                        </Button>
                      </div>
                    </div>

                    {/* Upload Bukti Portofolio */}
                    <div className="space-y-3">
                      <h4 className="text-sm font-semibold">Bukti Pendukung (Portofolio)</h4>
                      <CldUploadWidget 
                        uploadPreset={process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET}
                        onSuccess={(result: any) => {
                          setApl02Data(prev => ({
                            ...prev,
                            [unit.id]: { ...prev[unit.id], portfolioUrl: result.info.secure_url }
                          }));
                        }}
                      >
                        {({ open }) => (
                          <div className="flex items-center gap-4">
                            <Button 
                              type="button" 
                              variant="secondary" 
                              className="border-dashed border-2 hover:bg-muted/80 flex-1"
                              onClick={() => open()}
                            >
                              <UploadCloud className="mr-2 h-4 w-4" />
                              {currentData.portfolioUrl ? "Ubah Bukti" : "Unggah Bukti"}
                            </Button>
                            
                            {/* Preview Indikator Sukses */}
                            {currentData.portfolioUrl && (
                              <div className="h-10 w-10 relative rounded border overflow-hidden shrink-0">
                                <Image src={currentData.portfolioUrl} alt="Bukti" fill className="object-cover" />
                              </div>
                            )}
                          </div>
                        )}
                      </CldUploadWidget>
                      <p className="text-xs text-muted-foreground">Bisa berupa foto hasil kerja, dokumen, atau sertifikat terkait.</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}

        <div className="flex justify-end pt-4">
          <Button type="submit" size="lg" disabled={isSubmitting || units.length === 0} className="w-full sm:w-auto">
            {isSubmitting ? (
              <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Mengirimkan Pendaftaran...</>
            ) : (
              <><Save className="mr-2 h-4 w-4" /> Simpan & Selesaikan Pendaftaran</>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}