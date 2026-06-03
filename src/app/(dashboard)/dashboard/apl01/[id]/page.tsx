"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { CldUploadWidget } from "next-cloudinary";
import { toast } from "sonner";

// IMPORT ZOD & REACT HOOK FORM
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";

// Import komponen UI
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Loader2, Save, UploadCloud, CheckCircle2 } from "lucide-react";
import Image from "next/image";

// 1. BUAT SKEMA VALIDASI ZOD
const formSchema = z.object({
  nik: z.string().length(16, { message: "NIK harus tepat 16 digit angka." }),
  phone: z.string().min(10, { message: "Nomor telepon minimal 10 digit." }),
  address: z.string().min(5, { message: "Alamat wajib diisi (minimal 5 karakter)." }),
  education: z.string().min(2, { message: "Pendidikan terakhir wajib diisi." }),
  jobTitle: z.string().optional(),
  company: z.string().optional(),
  identityDocumentUrl: z.string().min(1, { message: "Mohon unggah dokumen identitas (KTP/Ijazah)." }),
});

// Tipe data berdasarkan skema di atas
type FormData = z.infer<typeof formSchema>;

export default function APL01Page() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const assessmentId = params?.id;

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [schemeTitle, setSchemeTitle] = useState("");

  // 2. INISIALISASI REACT HOOK FORM
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      nik: "",
      phone: "",
      address: "",
      education: "",
      jobTitle: "",
      company: "",
      identityDocumentUrl: "",
    },
  });

  // Memantau perubahan URL gambar untuk UI
  const currentImageUrl = watch("identityDocumentUrl");

  useEffect(() => {
    const fetchAssessmentData = async () => {
      if (!assessmentId || !user) return;

      try {
        const assessmentRef = doc(db, "assessments", assessmentId);
        const assessmentSnap = await getDoc(assessmentRef);

        if (assessmentSnap.exists()) {
          const data = assessmentSnap.data();
          
          if (data.asesiId !== user.uid) {
            toast.error("Akses ditolak.");
            router.push("/dashboard");
            return;
          }

          const schemeSnap = await getDoc(doc(db, "schemes", data.schemeId));
          if (schemeSnap.exists()) {
            setSchemeTitle(schemeSnap.data().title);
          }

          if (data.apl01) {
            // 3. MASUKKAN DATA KE DALAM FORM JIKA SUDAH ADA DI DATABASE
            Object.keys(data.apl01).forEach((key) => {
              setValue(key as keyof FormData, data.apl01[key]);
            });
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
  }, [user, authLoading, assessmentId, router, setValue]);

  // 4. FUNGSI KETIKA FORM VALID & DIKIRIM
  const onSubmit = async (data: FormData) => {
    if (!assessmentId) return;

    setIsSubmitting(true);
    try {
      await updateDoc(doc(db, "assessments", assessmentId), {
        apl01: data, // Langsung kirim data yang sudah divalidasi Zod
        updatedAt: new Date(),
      });

      toast.success("Data APL-01 berhasil disimpan dengan aman!");
      router.push("/dashboard"); 
    } catch (error) {
      console.error("Gagal menyimpan APL-01:", error);
      toast.error("Terjadi kesalahan saat menyimpan data ke server.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Fungsi untuk menangani error jika ada field yang terlewat
  const onError = () => {
    toast.error("Terdapat kesalahan pengisian. Silakan periksa kembali pesan berwarna merah pada formulir.");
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
        {/* 5. PASANGKAN RHF PADA FORM HTML */}
        <form onSubmit={handleSubmit(onSubmit, onError)}>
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
                
                <div className="space-y-2">
                  <Label htmlFor="nik">Nomor Induk Kependudukan (NIK) <span className="text-destructive">*</span></Label>
                  {/* Gunakan register("nama_field") untuk menghubungkan input dengan RHF */}
                  <Input 
                    id="nik" 
                    type="number"
                    placeholder="16 Digit NIK"
                    {...register("nik")}
                    className={errors.nik ? "border-destructive" : ""}
                  />
                  {/* Tampilkan pesan error jika ada */}
                  {errors.nik && <p className="text-xs text-destructive font-medium">{errors.nik.message}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone">No. Telepon / WhatsApp <span className="text-destructive">*</span></Label>
                  <Input 
                    id="phone" 
                    type="tel"
                    placeholder="08xxxxxxxxxx"
                    {...register("phone")}
                    className={errors.phone ? "border-destructive" : ""}
                  />
                  {errors.phone && <p className="text-xs text-destructive font-medium">{errors.phone.message}</p>}
                </div>
              </div>

              <div className="space-y-2 mt-4">
                <Label htmlFor="address">Alamat Lengkap <span className="text-destructive">*</span></Label>
                <Textarea 
                  id="address" 
                  {...register("address")}
                  className={errors.address ? "border-destructive" : ""}
                />
                {errors.address && <p className="text-xs text-destructive font-medium">{errors.address.message}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="education">Pendidikan Terakhir <span className="text-destructive">*</span></Label>
                <Input 
                  id="education" 
                  {...register("education")}
                  className={errors.education ? "border-destructive" : ""}
                />
                {errors.education && <p className="text-xs text-destructive font-medium">{errors.education.message}</p>}
              </div>
            </div>

            <div className="space-y-4 pt-4 border-t">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Data Pekerjaan (Opsional)</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="jobTitle">Jabatan / Profesi</Label>
                  <Input id="jobTitle" {...register("jobTitle")} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="company">Nama Perusahaan / Instansi</Label>
                  <Input id="company" {...register("company")} />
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
                      // Set value khusus untuk upload URL dan hilangkan errornya
                      setValue("identityDocumentUrl", result.info.secure_url, { shouldValidate: true });
                    }}
                  >
                    {({ open }) => {
                      return (
                        <Button 
                          type="button" 
                          variant="outline" 
                          className={`w-full sm:w-auto border-dashed border-2 hover:bg-muted/50 ${errors.identityDocumentUrl ? "border-destructive text-destructive" : ""}`}
                          onClick={() => open()}
                        >
                          <UploadCloud className="mr-2 h-4 w-4" />
                          {currentImageUrl ? "Unggah Ulang Dokumen" : "Pilih File Dokumen"}
                        </Button>
                      );
                    }}
                  </CldUploadWidget>
                  {errors.identityDocumentUrl && <p className="text-xs text-destructive font-medium">{errors.identityDocumentUrl.message}</p>}
                </div>

                {currentImageUrl && (
                  <div className="w-full sm:w-48 flex flex-col gap-2">
                    <div className="relative aspect-video sm:aspect-square w-full rounded-md overflow-hidden border">
                      <Image 
                        src={currentImageUrl} 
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