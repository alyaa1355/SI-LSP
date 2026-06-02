"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { collection, query, where, getDocs, doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useRouter } from "next/navigation";
import Link from "next/link";

// Import UI
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, ArrowRight, ClipboardCheck, Clock, CheckCircle2 } from "lucide-react";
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
          // Cari pendaftaran (assessment) milik Asesi ini
          const assessmentsRef = collection(db, "assessments");
          const q = query(assessmentsRef, where("asesiId", "==", user.uid));
          const snapshot = await getDocs(q);

          const assessmentsData = [];
          for (const docSnap of snapshot.docs) {
            const data = docSnap.data();
            
            // Ambil judul skema untuk ditampilkan
            let schemeTitle = "Skema Tidak Diketahui";
            try {
              const schemeRef = doc(db, "schemes", data.schemeId);
              const schemeData = await getDoc(schemeRef);
              if (schemeData.exists()) schemeTitle = schemeData.data().title;
            } catch (err) {}

            assessmentsData.push({
              id: docSnap.id,
              schemeTitle,
              ...data,
            });
          }
          
          // Mengurutkan dari yang terbaru di sisi client agar tidak butuh index complex di Firebase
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
    return <div className="flex h-[50vh] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard Utama</h1>
        <p className="text-muted-foreground mt-1">
          Selamat datang kembali, <span className="font-semibold text-foreground">{user?.name}</span>.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-l-4 border-l-primary">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Status Akun</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold uppercase">{user?.role}</div>
          </CardContent>
        </Card>
      </div>

      {/* --- BAGIAN KHUSUS ASESI --- */}
      {user?.role === "asesi" && (
        <div className="space-y-4 pt-6 border-t">
          <h2 className="text-xl font-bold">Status Pendaftaran Sertifikasi Anda</h2>
          
          {myAssessments.length === 0 ? (
            <Card className="bg-muted/30 border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-10 text-center">
                <ClipboardCheck className="h-10 w-10 text-muted-foreground mb-4" />
                <p className="text-muted-foreground mb-4">Anda belum mendaftar skema sertifikasi apapun.</p>
                <Link href="/dashboard/register-scheme">
                  <Button>Lihat Daftar Skema</Button>
                </Link>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myAssessments.map((assessment) => (
                <Card key={assessment.id} className="shadow-sm relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-4">
                    {assessment.status === "pra_asesmen" && <Badge variant="secondary" className="bg-yellow-100 text-yellow-800">Melengkapi Data</Badge>}
                    {assessment.status === "menunggu_verifikasi" && <Badge className="bg-blue-500">Menunggu Verifikasi Admin</Badge>}
                  </div>
                  <CardHeader>
                    <CardTitle className="text-lg pr-24">{assessment.schemeTitle}</CardTitle>
                    <CardDescription>ID Tiket: {assessment.id}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    
                    {/* Progress Indicator */}
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-sm">
                        {assessment.apl01 ? <CheckCircle2 className="h-4 w-4 text-green-500" /> : <Clock className="h-4 w-4 text-muted-foreground" />}
                        <span className={assessment.apl01 ? "text-foreground font-medium" : "text-muted-foreground"}>Data Diri (APL-01)</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        {assessment.apl02 ? <CheckCircle2 className="h-4 w-4 text-green-500" /> : <Clock className="h-4 w-4 text-muted-foreground" />}
                        <span className={assessment.apl02 ? "text-foreground font-medium" : "text-muted-foreground"}>Asesmen Mandiri (APL-02)</span>
                      </div>
                    </div>

                  </CardContent>
                  <CardFooter className="bg-muted/20 border-t pt-4">
                    {/* Logika Tombol Dinamis */}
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
                      <Button variant="outline" className="w-full" disabled>
                        Berkas Sedang Diperiksa Admin
                      </Button>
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