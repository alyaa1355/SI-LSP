"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import Link from "next/link";

// Komponen UI
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
// PERBAIKAN: Menambahkan import MapPin dan Monitor untuk ikon lokasi/metode
import { Loader2, Users, BookOpen, Calendar, CheckCircle, Clock, AlertCircle, MapPin, Monitor } from "lucide-react";

export default function DashboardPage() {
  const { user, loading: authLoading } = useAuth();
  
  // State untuk menampung ringkasan data
  const [stats, setStats] = useState<any>({});
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      if (!user) return;
      setIsLoading(true);

      try {
        if (user.role === "admin") {
          // --- DATA UNTUK ADMIN ---
          const usersSnap = await getDocs(collection(db, "users"));
          const asesiCount = usersSnap.docs.filter(d => d.data().role === "asesi").length;
          const asesorCount = usersSnap.docs.filter(d => d.data().role === "asesor").length;

          const schemesSnap = await getDocs(query(collection(db, "schemes"), where("isActive", "==", true)));
          
          const assessSnap = await getDocs(query(collection(db, "assessments"), where("status", "==", "menunggu_verifikasi")));

          setStats({
            asesi: asesiCount,
            asesor: asesorCount,
            activeSchemes: schemesSnap.size,
            pendingVerification: assessSnap.size,
          });

        } else if (user.role === "asesor") {
          // --- DATA UNTUK ASESOR ---
          const assessSnap = await getDocs(query(collection(db, "assessments"), where("assessorId", "==", user.uid)));
          const totalAssigned = assessSnap.size;
          const pendingGrading = assessSnap.docs.filter(d => d.data().status === "dijadwalkan").length;
          
          setStats({ totalAssigned, pendingGrading });

        } else if (user.role === "asesi") {
          // --- DATA UNTUK ASESI ---
          const assessSnap = await getDocs(query(collection(db, "assessments"), where("asesiId", "==", user.uid)));
          
          // PERBAIKAN: Ambil juga data batch dan skema untuk menampilkan detail jadwal
          const batchesSnap = await getDocs(collection(db, "batches"));
          const batchesList = batchesSnap.docs.map(d => ({ id: d.id, ...d.data() }));

          const schemesSnap = await getDocs(collection(db, "schemes"));
          const schemesList = schemesSnap.docs.map(d => ({ id: d.id, ...d.data() }));

          const myAssessments = assessSnap.docs.map(d => {
            const data = d.data();
            const batchInfo = batchesList.find(b => b.id === data.batchId) as any;
            const schemeInfo = schemesList.find(s => s.id === data.schemeId) as any;

            return {
              id: d.id,
              ...data,
              schemeTitle: schemeInfo ? schemeInfo.title : "Skema Tidak Ditemukan",
              batchName: batchInfo ? batchInfo.batchName : "-",
              examDate: batchInfo ? batchInfo.examDate : null,
              method: batchInfo ? batchInfo.method : "-",
              location: batchInfo ? batchInfo.location : "-",
            };
          });
          
          setStats({ myAssessments });
        }
      } catch (error) {
        console.error("Gagal mengambil data dashboard:", error);
      } finally {
        setIsLoading(false);
      }
    };

    if (!authLoading) fetchDashboardData();
  }, [user, authLoading]);

  if (authLoading || isLoading) {
    return (
      <div className="space-y-8">
        {/* Skeleton untuk Bagian Judul (Header) */}
        <div className="space-y-2">
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-5 w-96" />
        </div>

        {/* Skeleton untuk Bagian Kartu (Cards) */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-32 rounded-lg" />
          <Skeleton className="h-32 rounded-lg" />
          <Skeleton className="h-32 rounded-lg" />
          <Skeleton className="h-32 rounded-lg" />
        </div>

        {/* Skeleton untuk Bagian Tombol Aksi di bawah */}
        <div className="flex gap-4">
          <Skeleton className="h-10 w-40" />
          <Skeleton className="h-10 w-40" />
        </div>
      </div>
    );
  }

  // Render berdasarkan Role
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard Utama</h1>
        <p className="text-muted-foreground mt-1">Selamat datang kembali, {user?.name}.</p>
      </div>

      {user?.role === "admin" && <AdminView stats={stats} />}
      {user?.role === "asesor" && <AsesorView stats={stats} />}
      {user?.role === "asesi" && <AsesiView stats={stats} />}
    </div>
  );
}

// ==========================================
// KOMPONEN TAMPILAN ADMIN
// ==========================================
function AdminView({ stats }: { stats: any }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Asesi Terdaftar</CardTitle>
            <Users className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.asesi || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Asesor Aktif</CardTitle>
            <CheckCircle className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.asesor || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Skema Aktif</CardTitle>
            <BookOpen className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.activeSchemes || 0}</div>
          </CardContent>
        </Card>
        <Card className={stats.pendingVerification > 0 ? "border-orange-500 bg-orange-50/50" : ""}>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Menunggu Verifikasi</CardTitle>
            <AlertCircle className={`w-4 h-4 ${stats.pendingVerification > 0 ? "text-orange-500" : "text-muted-foreground"}`} />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.pendingVerification || 0}</div>
            {stats.pendingVerification > 0 && (
              <p className="text-xs text-orange-600 mt-1">Butuh tindakan Anda</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="flex gap-4">
        <Button asChild><Link href="/dashboard/schedules">Mulai Verifikasi Berkas</Link></Button>
        <Button variant="outline" asChild><Link href="/dashboard/batches">Kelola Gelombang</Link></Button>
      </div>
    </div>
  );
}

// ==========================================
// KOMPONEN TAMPILAN ASESOR
// ==========================================
function AsesorView({ stats }: { stats: any }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Total Asesi Ditugaskan</CardTitle>
            <Users className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalAssigned || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">Keseluruhan waktu</p>
          </CardContent>
        </Card>
        <Card className={stats.pendingGrading > 0 ? "border-blue-500 bg-blue-50/50" : ""}>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Belum Dinilai (Jadwal Aktif)</CardTitle>
            <Clock className={`w-4 h-4 ${stats.pendingGrading > 0 ? "text-blue-500" : "text-muted-foreground"}`} />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.pendingGrading || 0}</div>
            {stats.pendingGrading > 0 && (
              <p className="text-xs text-blue-600 mt-1">Segera berikan penilaian</p>
            )}
          </CardContent>
        </Card>
      </div>
      <Button asChild><Link href="/dashboard/assessments">Lihat Daftar Asesi Saya</Link></Button>
    </div>
  );
}

// ==========================================
// KOMPONEN TAMPILAN ASESI
// ==========================================
function AsesiView({ stats }: { stats: any }) {
  const assessments = stats.myAssessments || [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Status Sertifikasi Anda</h2>
        <Button asChild size="sm"><Link href="/dashboard/register-scheme">Daftar Skema Baru</Link></Button>
      </div>

      {assessments.length === 0 ? (
        <Card className="border-dashed bg-muted/30 p-8 text-center">
          <p className="text-muted-foreground mb-4">Anda belum mendaftar ke gelombang ujian mana pun.</p>
          <Button asChild><Link href="/dashboard/register-scheme">Lihat Jadwal & Daftar</Link></Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {assessments.map((item: any) => (
            <Card key={item.id} className="relative overflow-hidden shadow-sm">
              <CardHeader className="pb-3">
                <div className="flex justify-between items-start">
                  <CardTitle className="text-lg">
                    {/* PERBAIKAN: Tampilkan Nama Skema di Kartu */}
                    {item.schemeTitle}
                  </CardTitle>
                  <Badge variant={
                    item.status === "pra_asesmen" ? "secondary" : 
                    item.status === "menunggu_verifikasi" ? "default" :
                    item.status === "dijadwalkan" ? "destructive" : "outline"
                  }>
                    {item.status.replace("_", " ").toUpperCase()}
                  </Badge>
                </div>
                <p className="text-xs font-mono text-muted-foreground">ID: {item.id}</p>
              </CardHeader>
              <CardContent className="space-y-4">
                
                {/* Info dinamis sesuai status & kelengkapan dokumen */}
                {item.status === "pra_asesmen" && !item.apl01 && (
                  <p className="text-sm text-muted-foreground">Langkah 1: Silakan lengkapi formulir APL-01 (Data Pribadi) Anda.</p>
                )}
                {item.status === "pra_asesmen" && item.apl01 && (
                  <p className="text-sm text-muted-foreground">Langkah 2: Silakan lanjutkan mengisi APL-02 (Asesmen Mandiri) agar berkas dapat ditinjau.</p>
                )}
                {item.status === "menunggu_verifikasi" && (
                  <p className="text-sm text-muted-foreground">Berkas Anda sedang dalam antrean verifikasi Admin. Mohon tunggu notifikasi selanjutnya.</p>
                )}
                
                {/* PERBAIKAN: Menampilkan Detail Jadwal Ujian */}
                {item.status === "dijadwalkan" && (
                  <div className="bg-blue-50/50 border border-blue-100 rounded-md p-3 space-y-3">
                    <p className="text-sm font-medium text-blue-600">Jadwal Anda telah aktif! Persiapkan diri Anda.</p>
                    <div className="grid grid-cols-1 gap-2 text-sm">
                      <div className="flex items-center text-muted-foreground">
                        <Calendar className="w-4 h-4 mr-2 text-primary" />
                        {item.examDate ? new Date(item.examDate).toLocaleString("id-ID", { dateStyle: "full", timeStyle: "short" }) : "-"}
                      </div>
                      <div className="flex items-start text-muted-foreground">
                        {item.method === "Online" ? <Monitor className="w-4 h-4 mr-2 mt-0.5 text-primary shrink-0" /> : <MapPin className="w-4 h-4 mr-2 mt-0.5 text-primary shrink-0" />}
                        <span>{item.method} ({item.location})</span>
                      </div>
                    </div>
                  </div>
                )}

                {item.status === "selesai" && (
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">Hasil Akhir:</span>
                    <Badge className={item.finalResult === "Kompeten" ? "bg-green-500" : "bg-red-500"}>
                      {item.finalResult || "Menunggu"}
                    </Badge>
                  </div>
                )}
                
                <div className="pt-4 border-t flex gap-2">
                  <Button variant="outline" size="sm" asChild className="flex-1">
                    <Link href={`/dashboard/apl01/${item.id}`}>
                      {item.apl01 ? "Edit APL-01" : "Isi APL-01"}
                    </Link>
                  </Button>
                  
                  {(item.apl01 || item.status !== "pra_asesmen") && (
                    <Button 
                      variant={item.apl02 ? "outline" : "default"} 
                      size="sm" 
                      asChild 
                      className="flex-1"
                    >
                      <Link href={`/dashboard/apl02/${item.id}`}>
                        {item.apl02 ? "Lihat APL-02" : "Isi APL-02"}
                      </Link>
                    </Button>
                  )}
                </div>
                
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}