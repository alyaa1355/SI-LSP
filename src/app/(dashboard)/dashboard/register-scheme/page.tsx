"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "next/navigation";
import { 
  collection, getDocs, addDoc, serverTimestamp, query, where, orderBy 
} from "firebase/firestore";
import { db } from "@/lib/firebase";

// Import komponen UI
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, ArrowRight, Calendar, MapPin, Monitor } from "lucide-react";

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
  description: string;
}

export default function RegisterSchemePage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [schemes, setSchemes] = useState<Scheme[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      // 1. Ambil semua Batch yang aktif
      const batchesRef = collection(db, "batches");
      const qBatch = query(batchesRef, where("isActive", "==", true));
      const batchSnap = await getDocs(qBatch);
      const batchList = batchSnap.docs.map(d => ({ id: d.id, ...d.data() })) as Batch[];
      setBatches(batchList);

      // 2. Ambil semua Skema agar kita bisa menampilkan detailnya
      const schemesSnap = await getDocs(collection(db, "schemes"));
      const schemeList = schemesSnap.docs.map(d => ({ id: d.id, ...d.data() })) as Scheme[];
      
      // Hanya tampilkan skema yang memang punya gelombang aktif
      const activeSchemeIds = new Set(batchList.map(b => b.schemeId));
      const filteredSchemes = schemeList.filter(s => activeSchemeIds.has(s.id));
      
      setSchemes(filteredSchemes);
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
      // Buat pendaftaran (assessment) yang terikat ke BATCH tertentu
      const assessmentRef = await addDoc(collection(db, "assessments"), {
        asesiId: user.uid,
        schemeId: batch.schemeId,
        batchId: batch.id, // Menghubungkan pendaftaran ke gelombang spesifik
        assessorId: batch.assessorId, // Otomatis mendapatkan asesor dari batch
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

  if (authLoading || isLoading) {
    return <div className="flex h-[80vh] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Pendaftaran Sertifikasi</h1>
        <p className="text-muted-foreground mt-1">
          Pilih skema dan gelombang ujian yang tersedia. Jadwal dan lokasi sudah ditentukan per gelombang.
        </p>
      </div>

      {schemes.length === 0 ? (
        <Card className="bg-muted/30 border-dashed text-center p-12">
          <p className="text-muted-foreground">Saat ini belum ada gelombang ujian yang dibuka oleh Admin.</p>
        </Card>
      ) : (
        <div className="space-y-10">
          {schemes.map((scheme) => (
            <div key={scheme.id} className="space-y-4">
              <div className="border-b pb-2 flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold">{scheme.title}</h2>
                  <p className="text-sm text-muted-foreground">{scheme.schemeCode}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Menampilkan Gelombang yang sesuai dengan Skema ini */}
                {batches.filter(b => b.schemeId === scheme.id).map((batch) => (
                  <Card key={batch.id} className="hover:border-primary transition-colors">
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
                      <div className="flex items-start text-muted-foreground">
                        <MapPin className="w-4 h-4 mr-2 mt-0.5 text-primary" />
                        <span className="line-clamp-2">{batch.location}</span>
                      </div>
                    </CardContent>
                    <CardFooter>
                      <Button 
                        className="w-full" 
                        onClick={() => handleRegister(batch)}
                        disabled={processingId === batch.id}
                      >
                        {processingId === batch.id ? "Memproses..." : "Daftar Gelombang Ini"}
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                    </CardFooter>
                  </Card>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}