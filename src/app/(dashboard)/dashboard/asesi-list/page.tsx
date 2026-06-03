"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useRouter } from "next/navigation";

// Import UI Komponen
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Users, Mail, UserCircle, FileText, CheckCircle2 } from "lucide-react";

interface AsesiProfile {
  id: string;
  name: string;
  email: string;
  totalSchemes: number;
  assessmentsData: any[]; // Menyimpan data mentah APL untuk ditampilkan di modal
}

export default function AsesiListPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [asesiList, setAsesiList] = useState<AsesiProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // State untuk Modal Dokumen
  const [selectedAsesi, setSelectedAsesi] = useState<AsesiProfile | null>(null);

  useEffect(() => {
    const fetchMyAsesi = async () => {
      if (!user) return;
      setIsLoading(true);

      try {
        // 1. Cari pendaftaran yang ditugaskan ke Asesor ini
        const qAssess = query(collection(db, "assessments"), where("assessorId", "==", user.uid));
        const assessSnap = await getDocs(qAssess);
        
        // 2. Kelompokkan data pendaftaran (termasuk APL) berdasarkan ID Asesi
        const asesiDataMap: Record<string, any[]> = {};
        
        assessSnap.docs.forEach(doc => {
          const data = doc.data();
          const asesiId = data.asesiId;
          
          if (!asesiDataMap[asesiId]) {
            asesiDataMap[asesiId] = [];
          }
          // Simpan seluruh data dokumen pendaftaran ke dalam array Asesi tersebut
          asesiDataMap[asesiId].push({ id: doc.id, ...data });
        });

        const uniqueAsesiIds = Object.keys(asesiDataMap);

        if (uniqueAsesiIds.length === 0) {
          setAsesiList([]);
          setIsLoading(false);
          return;
        }

        // 3. Ambil data profil Asesi dari koleksi users
        const usersSnap = await getDocs(query(collection(db, "users"), where("role", "==", "asesi")));
        
        // 4. Gabungkan data
        const finalAsesiList: AsesiProfile[] = usersSnap.docs
          .filter(doc => uniqueAsesiIds.includes(doc.id))
          .map(doc => ({
            id: doc.id,
            name: doc.data().name,
            email: doc.data().email,
            totalSchemes: asesiDataMap[doc.id].length,
            assessmentsData: asesiDataMap[doc.id], // Masukkan data APL di sini
          }));

        setAsesiList(finalAsesiList);
      } catch (error) {
        console.error("Gagal mengambil daftar Asesi:", error);
      } finally {
        setIsLoading(false);
      }
    };

    if (!authLoading) {
      if (user?.role !== "asesor") {
        router.push("/dashboard");
      } else {
        fetchMyAsesi();
      }
    }
  }, [user, authLoading, router]);

  if (authLoading || isLoading) {
    return <div className="flex h-[80vh] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Daftar Asesi Saya</h1>
        <p className="text-muted-foreground mt-1">
          Informasi profil peserta ujian yang ditugaskan kepada Anda.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3 border-b mb-4">
          <CardTitle className="text-lg flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            Total Asesi: {asesiList.length} Orang
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Profil Asesi</TableHead>
                  <TableHead>Alamat Email</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {asesiList.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="h-24 text-center text-muted-foreground">
                      Belum ada Asesi yang ditugaskan kepada Anda.
                    </TableCell>
                  </TableRow>
                ) : (
                  asesiList.map((asesi) => (
                    <TableRow key={asesi.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <UserCircle className="h-5 w-5 text-muted-foreground" />
                          {asesi.name}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Mail className="h-4 w-4" />
                          {asesi.email}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => setSelectedAsesi(asesi)}
                        >
                          <FileText className="w-4 h-4 mr-2" /> Lihat Dokumen APL
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Modal / Dialog Dokumen APL */}
      <Dialog open={!!selectedAsesi} onOpenChange={(open) => !open && setSelectedAsesi(null)}>
        <DialogContent className="sm:max-w-[500px] max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Dokumen Asesi: {selectedAsesi?.name}</DialogTitle>
            <DialogDescription>
              Rincian pendaftaran dan status formulir APL milik peserta.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 pt-2">
            {selectedAsesi?.assessmentsData.map((assessment, index) => (
              <div key={assessment.id} className="rounded-lg border bg-muted/30 p-4 space-y-3">
                <div className="flex justify-between items-center border-b pb-2">
                  <span className="text-sm font-semibold">Pendaftaran #{index + 1}</span>
                  <Badge variant="outline">{assessment.status}</Badge>
                </div>

                {/* Data APL-01 */}
                <div>
                  <div className="text-xs text-muted-foreground font-semibold mb-1 uppercase">Data APL-01 (Identitas)</div>
                  {assessment.apl01 ? (
                    <div className="text-sm space-y-1 bg-background p-2 rounded border">
                      <div className="grid grid-cols-2">
                        <span className="text-muted-foreground">Nama:</span>
                        <span className="font-medium">{assessment.apl01.nama || "-"}</span>
                      </div>
                      <div className="grid grid-cols-2">
                        <span className="text-muted-foreground">NIK:</span>
                        <span className="font-medium">{assessment.apl01.nik || "-"}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="text-sm text-red-500 bg-red-50 p-2 rounded border border-red-100">Belum diisi</div>
                  )}
                </div>

                {/* Data APL-02 */}
                <div>
                  <div className="text-xs text-muted-foreground font-semibold mb-1 uppercase">Data APL-02 (Observasi)</div>
                  {assessment.apl02 ? (
                    <div className="text-sm space-y-1 bg-background p-2 rounded border flex items-center text-green-600">
                      <CheckCircle2 className="w-4 h-4 mr-2" />
                      Asesi telah mengisi asesmen mandiri.
                    </div>
                  ) : (
                    <div className="text-sm text-red-500 bg-red-50 p-2 rounded border border-red-100">Belum diisi</div>
                  )}
                </div>
              </div>
            ))}
          </div>
          
          <div className="flex justify-end pt-2">
            <Button variant="secondary" onClick={() => setSelectedAsesi(null)}>Tutup</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}