"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { CldUploadWidget } from "next-cloudinary";

// Import komponen UI
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Loader2, Save, UploadCloud, CheckCircle2 } from "lucide-react";
import Image from "next/image";

export default function APL01Page() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const assessmentId = params?.id;

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [schemeTitle, setSchemeTitle] = useState("");

  const [formData, setFormData] = useState({
    address: "",
    education: "",
    jobTitle: "",
    company: "",
    identityDocumentUrl: "", 
  });

  useEffect(() => {
    const fetchAssessmentData = async () => {
      if (!assessmentId || !user) return;

      try {
        const assessmentRef = doc(db, "assessments", assessmentId);
        const assessmentSnap = await getDoc(assessmentRef);

        if (assessmentSnap.exists()) {
          const data = assessmentSnap.data();
          
          if (data.asesiId !== user.uid) {
            alert("Akses ditolak.");
            router.push("/dashboard");
            return;
          }

          const schemeSnap = await getDoc(doc(db, "schemes", data.schemeId));
          if (schemeSnap.exists()) {
            setSchemeTitle(schemeSnap.data().title);
          }

          if (data.apl01) {
            setFormData(data.apl01);
          }
        } else {
          router.push("/dashboard");
        }
      } catch (error) {
        console.error("Gagal mengambil data:", error);
      } finally {
        setIsLoading(false);
      }
    };

    if (!authLoading) {
      if (user?.role !== "asesi") router.push("/dashboard");
      else fetchAssessmentData();
    }
  }, [user, authLoading, assessmentId, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assessmentId) return;

    if (!formData.identityDocumentUrl) {
      alert("Mohon unggah dokumen identitas (KTP/Ijazah) terlebih dahulu.");
      return;
    }

    setIsSubmitting(true);
    try {
      await updateDoc(doc(db, "assessments", assessmentId), {
        apl01: formData,
        updatedAt: new Date(),
      });

      alert("Data APL-01 berhasil disimpan!");
      // Setelah APL-01 selesai, arahkan langsung ke dashboard untuk langkah selanjutnya
      router.push("/dashboard"); 
    } catch (error) {
      console.error("Gagal menyimpan APL-01:", error);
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
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Formulir APL-01</h1>
        <p className="text-muted-foreground mt-1">
          Rincian Data Permohonan Sertifikasi. Skema: <strong className="text-foreground">{schemeTitle}</strong>
        </p>
      </div>

      <Card className="shadow-md">
        <CardHeader className="bg-muted/30 border-b">
          <CardTitle>Data Pribadi & Pekerjaan</CardTitle>
          <CardDescription>Harap isi data berikut dengan benar sesuai identitas asli Anda.</CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-6 pt-6">
            
            <div className="space-y-4">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Profil Dasar</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Nama Lengkap</Label>
                  <Input value={user?.name || ""} disabled className="bg-muted" />
                </div>
                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input value={user?.email || ""} disabled className="bg-muted" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="address">Alamat Lengkap</Label>
                <Textarea 
                  id="address" 
                  value={formData.address}
                  onChange={(e) => setFormData({...formData, address: e.target.value})}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="education">Pendidikan Terakhir</Label>
                <Input 
                  id="education" 
                  value={formData.education}
                  onChange={(e) => setFormData({...formData, education: e.target.value})}
                  required
                />
              </div>
            </div>

            <div className="space-y-4 pt-4 border-t">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Data Pekerjaan (Opsional)</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="jobTitle">Jabatan / Profesi</Label>
                  <Input 
                    id="jobTitle" 
                    value={formData.jobTitle}
                    onChange={(e) => setFormData({...formData, jobTitle: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="company">Nama Perusahaan / Instansi</Label>
                  <Input 
                    id="company" 
                    value={formData.company}
                    onChange={(e) => setFormData({...formData, company: e.target.value})}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4 pt-4 border-t">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                Kelengkapan Dokumen <span className="text-destructive">*</span>
              </h3>
              
              <div className="flex flex-col sm:flex-row gap-6 items-start">
                <div className="flex-1 space-y-4 w-full">
                  <p className="text-sm text-muted-foreground">
                    Unggah scan/foto Kartu Tanda Penduduk (KTP) atau Ijazah terakhir Anda. Format yang didukung: JPG, PNG.
                  </p>
                  
                  <CldUploadWidget 
                    uploadPreset={process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET}
                    onSuccess={(result: any) => {
                      // PERBAIKAN: Menggunakan functional state update (prev)
                      // Ini menjamin form tidak akan tereset karena kita mengambil data paling terakhir
                      setFormData((prev) => ({
                        ...prev, 
                        identityDocumentUrl: result.info.secure_url
                      }));
                    }}
                  >
                    {({ open }) => {
                      return (
                        <Button 
                          type="button" 
                          variant="outline" 
                          className="w-full sm:w-auto border-dashed border-2 hover:bg-muted/50"
                          onClick={() => open()}
                        >
                          <UploadCloud className="mr-2 h-4 w-4" />
                          {formData.identityDocumentUrl ? "Unggah Ulang Dokumen" : "Pilih File Dokumen"}
                        </Button>
                      );
                    }}
                  </CldUploadWidget>
                </div>

                {formData.identityDocumentUrl && (
                  <div className="w-full sm:w-48 flex flex-col gap-2">
                    <div className="relative aspect-video sm:aspect-square w-full rounded-md overflow-hidden border">
                      <Image 
                        src={formData.identityDocumentUrl} 
                        alt="Preview Dokumen" 
                        fill 
                        className="object-cover"
                      />
                    </div>
                    <div className="flex items-center text-xs text-green-600 font-medium">
                      <CheckCircle2 className="h-3 w-3 mr-1" /> Berhasil diunggah
                    </div>
                  </div>
                )}
              </div>
            </div>

          </CardContent>
          <CardFooter className="justify-end border-t pt-6 bg-muted/10">
            <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
              {isSubmitting ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Menyimpan...</>
              ) : (
                <><Save className="mr-2 h-4 w-4" /> Simpan Data APL-01</>
              )}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}