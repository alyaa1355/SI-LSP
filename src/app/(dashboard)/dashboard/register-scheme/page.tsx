"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "next/navigation";
import { 
  collection, getDocs, addDoc, serverTimestamp, query, where, orderBy 
} from "firebase/firestore";
import { db } from "@/lib/firebase";

// Import komponen UI dari shadcn
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, ArrowRight, CheckCircle2 } from "lucide-react";

// Mendefinisikan struktur data skema yang akan dibaca
interface Scheme {
  id: string;
  schemeCode: string;
  title: string;
  description: string;
  isActive: boolean;
}

export default function RegisterSchemePage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [schemes, setSchemes] = useState<Scheme[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);

// Mengambil skema yang berstatus Aktif
  const fetchActiveSchemes = async () => {
    setIsLoading(true);
    try {
      const schemesRef = collection(db, "schemes");
      
      // Kita kembalikan where, dan tambahkan orderBy agar Firebase memberikan link Index Otomatis
      const q = query(
        schemesRef, 
        where("isActive", "==", true),
        orderBy("createdAt", "desc")
      );
      
      const snapshot = await getDocs(q);
      
      const schemesData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Scheme[];
      
      setSchemes(schemesData);
    } catch (error) {
      // PERHATIKAN CONSOLE BROWSER SETELAH INI
      console.error("Gagal mengambil daftar skema:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading) {
      // Proteksi: Hanya Asesi yang boleh mendaftar skema
      if (user?.role !== "asesi") {
        router.push("/dashboard");
      } else {
        fetchActiveSchemes();
      }
    }
  }, [user, authLoading, router]);

  // Fungsi saat tombol "Daftar Sekarang" diklik
  const handleRegisterScheme = async (schemeId: string) => {
    if (!user) return;
    setProcessingId(schemeId); // Menandai tombol mana yang sedang loading

    try {
      // 1. Buat dokumen transaksi pendaftaran (assessment) baru
      const assessmentRef = await addDoc(collection(db, "assessments"), {
        asesiId: user.uid,
        schemeId: schemeId,
        status: "pra_asesmen", // Status awal pendaftaran
        createdAt: serverTimestamp(),
        // Struktur form APL-01 dan APL-02 disiapkan dalam keadaan kosong
        apl01: null,
        apl02: null, 
      });

      // 2. Arahkan pengguna ke halaman pengisian APL-01 dengan membawa ID pendaftarannya
      router.push(`/dashboard/apl01/${assessmentRef.id}`);
    } catch (error) {
      console.error("Gagal mendaftar skema:", error);
      alert("Terjadi kesalahan saat mendaftar. Silakan coba lagi.");
      setProcessingId(null);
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
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header Halaman */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Pendaftaran Sertifikasi</h1>
        <p className="text-muted-foreground mt-1">
          Pilih skema sertifikasi yang sesuai dengan bidang kompetensi Anda untuk memulai proses asesmen.
        </p>
      </div>

      {/* Grid Daftar Skema */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {schemes.length === 0 ? (
          <div className="col-span-full p-8 border rounded-lg border-dashed bg-card/50 text-center">
            <p className="text-muted-foreground">Saat ini tidak ada skema sertifikasi yang aktif atau terbuka untuk pendaftaran.</p>
          </div>
        ) : (
          schemes.map((scheme) => (
            <Card key={scheme.id} className="flex flex-col h-full hover:shadow-md transition-shadow">
              <CardHeader>
                <div className="flex justify-between items-start gap-4">
                  <div>
                    <CardTitle className="text-xl leading-tight">{scheme.title}</CardTitle>
                    <CardDescription className="mt-1 font-mono text-xs">{scheme.schemeCode}</CardDescription>
                  </div>
                  <Badge variant="secondary" className="bg-blue-100 text-blue-800 hover:bg-blue-100 shrink-0">
                    Tersedia
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="flex-1">
                <p className="text-sm text-muted-foreground line-clamp-3">
                  {scheme.description}
                </p>
                <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                  <span>Terdiri dari beberapa unit kompetensi</span>
                </div>
              </CardContent>
              <CardFooter className="pt-4 border-t">
                <Button 
                  className="w-full" 
                  onClick={() => handleRegisterScheme(scheme.id)}
                  disabled={processingId === scheme.id}
                >
                  {processingId === scheme.id ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Memproses...
                    </>
                  ) : (
                    <>
                      Daftar Sekarang <ArrowRight className="ml-2 h-4 w-4" />
                    </>
                  )}
                </Button>
              </CardFooter>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}