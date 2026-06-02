"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "next/navigation";
import { collection, getDocs, addDoc, serverTimestamp, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";

// Import komponen UI
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, ArrowRight, Calendar, MapPin, Monitor, AlertCircle } from "lucide-react";

interface Batch {
  id: string;
  batchName: string;
  schemeId: string;
  method: "Online" | "Offline";
  location: string;
  examDate: string;
  assessorId: string;
}

interface Scheme {
  id: string;
  title: string;
  schemeCode: string;
}

interface AssessmentHistory {
  schemeId: string;
  batchId: string;
  status: string;
}

export default function RegisterSchemePage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [schemes, setSchemes] = useState<Scheme[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [history, setHistory] = useState<AssessmentHistory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const fetchData = async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      // 1. Ambil Batch aktif
      const qBatch = query(collection(db, "batches"), where("isActive", "==", true));
      const batchSnap = await getDocs(qBatch);
      
      // Ambil waktu saat ini
      const now = new Date();

      // Petakan data dan saring HANYA gelombang yang belum kedaluwarsa
      const batchList = batchSnap.docs
        .map(d => ({ id: d.id, ...d.data() }) as Batch)
        .filter(batch => {
          // Ubah examDate (string) menjadi format Date JavaScript
          const examDate = new Date(batch.examDate);
          // Hanya kembalikan data jika jadwal ujian masih di masa depan
          return examDate >= now;
        });
        
      setBatches(batchList);

      // 2. Ambil Skema
      const schemesSnap = await getDocs(collection(db, "schemes"));
      const schemeList = schemesSnap.docs.map(d => ({ id: d.id, ...d.data() })) as Scheme[];
      
      const activeSchemeIds = new Set(batchList.map(b => b.schemeId));
      setSchemes(schemeList.filter(s => activeSchemeIds.has(s.id)));

      // 3. QA FIX: Ambil Riwayat Pendaftaran Asesi ini
      const qHistory = query(collection(db, "assessments"), where("asesiId", "==", user.uid));
      const historySnap = await getDocs(qHistory);
      setHistory(historySnap.docs.map(d => d.data() as AssessmentHistory));

    } catch (error) {
      console.error("Gagal memuat data pendaftaran:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading) {
      if (user?.role !== "asesi") router.push("/dashboard");
      else fetchData();
    }
  }, [user, authLoading, router]);

  const handleRegister = async (batch: Batch) => {
    if (!user) return;
    setProcessingId(batch.id);

    try {
      const assessmentRef = await addDoc(collection(db, "assessments"), {
        asesiId: user.uid,
        schemeId: batch.schemeId,
        batchId: batch.id,
        assessorId: batch.assessorId,
        status: "pra_asesmen",
        createdAt: serverTimestamp(),
        apl01: null,
        apl02: null,
      });

      router.push(`/dashboard/apl01/${assessmentRef.id}`);
    } catch (error) {
      console.error("Gagal mendaftar:", error);
      alert("Terjadi kesalahan.");
      setProcessingId(null);
    }
  };

  // QA FIX: Fungsi untuk mengecek apakah tombol daftar harus dimatikan
  const getRegistrationStatus = (batch: Batch) => {
    // Cek apakah sudah pernah daftar di Batch INI
    const inSameBatch = history.find(h => h.batchId === batch.id);
    if (inSameBatch) {
      return { disabled: true, text: "Sudah Terdaftar di Gelombang Ini" };
    }

    // Cek apakah sedang aktif di skema ini (tapi di batch lain yang belum selesai ujiannya)
    const activeInScheme = history.find(h => h.schemeId === batch.schemeId && h.status !== "selesai");
    if (activeInScheme) {
      return { disabled: true, text: "Selesaikan Ujian Sebelumnya" };
    }

    return { disabled: false, text: "Daftar Gelombang Ini" };
  };

  if (authLoading || isLoading) {
    return <div className="flex h-[80vh] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Pendaftaran Sertifikasi</h1>
        <p className="text-muted-foreground mt-1">Pilih skema dan gelombang ujian yang tersedia.</p>
      </div>

      {schemes.length === 0 ? (
        <Card className="bg-muted/30 border-dashed text-center p-12">
          <p className="text-muted-foreground">Saat ini belum ada gelombang ujian yang dibuka oleh Admin.</p>
        </Card>
      ) : (
        <div className="space-y-10">
          {schemes.map((scheme) => (
            <div key={scheme.id} className="space-y-4">
              <div className="border-b pb-2">
                <h2 className="text-2xl font-bold">{scheme.title}</h2>
                <p className="text-sm text-muted-foreground">{scheme.schemeCode}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {batches.filter(b => b.schemeId === scheme.id).map((batch) => {
                  const regStatus = getRegistrationStatus(batch);
                  
                  return (
                    <Card key={batch.id} className={regStatus.disabled ? "opacity-75 bg-muted/20" : "hover:border-primary transition-colors"}>
                      <CardHeader className="pb-3">
                        <div className="flex justify-between items-start">
                          <CardTitle className="text-lg">{batch.batchName}</CardTitle>
                          <Badge variant={batch.method === "Online" ? "default" : "secondary"}>
                            {batch.method === "Online" ? <Monitor className="w-3 h-3 mr-1" /> : <MapPin className="w-3 h-3 mr-1" />}
                            {batch.method}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-3 text-sm">
                        <div className="flex items-center text-muted-foreground">
                          <Calendar className="w-4 h-4 mr-2 text-primary" />
                          {new Date(batch.examDate).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}
                        </div>
                      </CardContent>
                      <CardFooter>
                        <Button 
                          className="w-full" 
                          variant={regStatus.disabled ? "secondary" : "default"}
                          onClick={() => handleRegister(batch)}
                          disabled={processingId === batch.id || regStatus.disabled}
                        >
                          {processingId === batch.id ? "Memproses..." : regStatus.text}
                          {!regStatus.disabled && <ArrowRight className="ml-2 h-4 w-4" />}
                          {regStatus.disabled && <AlertCircle className="ml-2 h-4 w-4 text-muted-foreground" />}
                        </Button>
                      </CardFooter>
                    </Card>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}