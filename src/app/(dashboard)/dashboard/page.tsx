"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { collection, query, where, getDocs, doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useRouter } from "next/navigation";
import Link from "next/link";

// Import UI Components
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, ArrowRight, ClipboardCheck, Clock, CheckCircle2, Calendar, MapPin, Monitor, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function DashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [myAssessments, setMyAssessments] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      if (!user) return;

      try {
        if (user.role === "asesi") {
          const assessmentsRef = collection(db, "assessments");
          const q = query(assessmentsRef, where("asesiId", "==", user.uid));
          const snapshot = await getDocs(q);

          const assessmentsData = [];
          for (const docSnap of snapshot.docs) {
            const data = docSnap.data();
            
            // 1. Ambil info detail Skema Sertifikasi
            let schemeTitle = "Skema Tidak Diketahui";
            try {
              const schemeRef = doc(db, "schemes", data.schemeId);
              const schemeData = await getDoc(schemeRef);
              if (schemeData.exists()) schemeTitle = schemeData.data().title;
            } catch (err) {}

            // 2. REVISI: Ambil info detail Gelombang Ujian (Batch) secara dinamis
            let batchInfo = null;
            if (data.batchId) {
              try {
                const batchRef = doc(db, "batches", data.batchId);
                const batchData = await getDoc(batchRef);
                if (batchData.exists()) {
                  batchInfo = batchData.data();
                }
              } catch (err) {
                console.error("Gagal mengambil data batch:", err);
              }
            }

            assessmentsData.push({
              id: docSnap.id,
              schemeTitle,
              batchInfo,
              ...data,
            });
          }
          
          // Urutkan berdasarkan waktu pendaftaran terbaru
          assessmentsData.sort((a, b) => b.createdAt?.toMillis() - a.createdAt?.toMillis());
          setMyAssessments(assessmentsData);
        }
      } catch (error) {
        console.error("Gagal memuat data dashboard:", error);
      } finally {
        setIsLoading(false);
      }
    };

    if (!authLoading) {
      fetchDashboardData();
    }
  }, [user, authLoading]);

  if (authLoading || isLoading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard Utama</h1>
        <p className="text-muted-foreground mt-1">
          Selamat datang kembali, <span className="font-semibold text-foreground">{user?.name}</span>.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-l-4 border-l-primary shadow-sm bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Status Hak Akses</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold uppercase text-primary">{user?.role}</div>
          </CardContent>
        </Card>
      </div>

      {/* --- LAYER KHUSUS ASESI --- */}
      {user?.role === "asesi" && (
        <div className="space-y-4 pt-6 border-t">
          <h2 className="text-xl font-bold tracking-tight">Status Pendaftaran Sertifikasi</h2>
          
          {myAssessments.length === 0 ? (
            <Card className="bg-muted/30 border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <ClipboardCheck className="h-12 w-12 text-muted-foreground mb-4" />
                <p className="text-muted-foreground mb-4">Anda belum terdaftar di gelombang ujian manapun.</p>
                <Link href="/dashboard/register-scheme">
                  <Button>Lihat Gelombang Tersedia</Button>
                </Link>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {myAssessments.map((assessment) => (
                <Card key={assessment.id} className="shadow-md relative overflow-hidden flex flex-col justify-between">
                  {/* Badge Status Utama */}
                  <div className="absolute top-4 right-4">
                    {assessment.status === "pra_asesmen" && <Badge variant="secondary" className="bg-yellow-100 text-yellow-800 hover:bg-yellow-100">Melengkapi Berkas</Badge>}
                    {assessment.status === "menunggu_verifikasi" && <Badge className="bg-blue-500 hover:bg-blue-500">Menunggu Verifikasi</Badge>}
                    {assessment.status === "dijadwalkan" && <Badge className="bg-purple-600 hover:bg-purple-600">Siap Ujian</Badge>}
                    {assessment.status === "selesai" && <Badge className="bg-green-600 hover:bg-green-600">Selesai</Badge>}
                  </div>

                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg font-bold pr-36 leading-tight">{assessment.schemeTitle}</CardTitle>
                    <CardDescription className="text-xs font-mono">ID Tiket: {assessment.id}</CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-4 flex-1">
                    {/* Progress Ceklis Form */}
                    <div className="space-y-2 border-b pb-4">
                      <div className="flex items-center gap-2 text-sm">
                        {assessment.apl01 ? <CheckCircle2 className="h-4 w-4 text-green-500" /> : <Clock className="h-4 w-4 text-muted-foreground" />}
                        <span className={assessment.apl01 ? "text-foreground font-medium" : "text-muted-foreground"}>Data Pribadi (APL-01)</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        {assessment.apl02 ? <CheckCircle2 className="h-4 w-4 text-green-500" /> : <Clock className="h-4 w-4 text-muted-foreground" />}
                        <span className={assessment.apl02 ? "text-foreground font-medium" : "text-muted-foreground"}>Asesmen Mandiri (APL-02)</span>
                      </div>
                    </div>

                    {/* REVISI: Kartu Detail Informasi Ujian Real-Time */}
                    {assessment.batchInfo && (
                      <div className="p-3 bg-muted/50 rounded-lg space-y-2 text-sm border">
                        <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                          <AlertCircle className="w-4 h-4 text-primary" />
                          Info Pelaksanaan ({assessment.batchInfo.batchName})
                        </div>
                        <div className="grid grid-cols-1 gap-1 text-muted-foreground text-xs">
                          <div className="flex items-center gap-2">
                            <Calendar className="w-3.5 h-3.5 text-primary shrink-0" />
                            <span>{new Date(assessment.batchInfo.examDate).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })} WIB</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {assessment.batchInfo.method === "Online" ? <Monitor className="w-3.5 h-3.5 text-blue-500 shrink-0" /> : <MapPin className="w-3.5 h-3.5 text-red-500 shrink-0" />}
                            <span className="font-semibold text-slate-700">{assessment.batchInfo.method}</span>
                          </div>
                          <div className="flex items-start gap-2 mt-1 bg-white p-2 rounded border">
                            <span className="font-mono break-all text-slate-800 selection:bg-blue-200">
                              {assessment.batchInfo.method === "Online" ? (
                                <a href={assessment.batchInfo.location} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline font-sans">
                                  Klik Sini Masuk Zoom / Meet
                                </a>
                              ) : (
                                assessment.batchInfo.location
                              )}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </CardContent>

                  <CardFooter className="bg-muted/20 border-t pt-4">
                    {assessment.status === "pra_asesmen" && !assessment.apl01 && (
                      <Button className="w-full" onClick={() => router.push(`/dashboard/apl01/${assessment.id}`)}>
                        Isi Formulir APL-01 <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                    )}
                    
                    {assessment.status === "pra_asesmen" && assessment.apl01 && !assessment.apl02 && (
                      <Button className="w-full" onClick={() => router.push(`/dashboard/apl02/${assessment.id}`)}>
                        Lanjut ke APL-02 <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                    )}

                    {assessment.status === "menunggu_verifikasi" && (
                      <Button variant="outline" className="w-full bg-blue-50/50 border-blue-200 text-blue-700" disabled>
                        Berkas Sedang Diperiksa Admin
                      </Button>
                    )}

                    {assessment.status === "dijadwalkan" && (
                      <Button className="w-full bg-purple-600 hover:bg-purple-700 text-white" disabled>
                        Silakan Hadir Sesuai Jadwal Di Atas
                      </Button>
                    )}

                    {assessment.status === "selesai" && (
                      <div className="w-full text-center space-y-2">
                        <div className={`p-2 rounded text-sm font-bold ${assessment.finalResult === "Kompeten" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>
                          Hasil Akhir: {assessment.finalResult}
                        </div>
                        {assessment.finalResult === "Kompeten" && (
                          <Link href="/dashboard/certificates" className="block w-full">
                            <Button variant="outline" className="w-full border-green-500 text-green-700 hover:bg-green-50">
                              Unduh E-Certificate
                            </Button>
                          </Link>
                        )}
                      </div>
                    )}
                  </CardFooter>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}