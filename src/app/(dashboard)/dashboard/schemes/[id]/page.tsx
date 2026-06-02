"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { 
  collection, getDocs, getDoc, addDoc, updateDoc, deleteDoc, doc, serverTimestamp, query, where 
} from "firebase/firestore";
import { db } from "@/lib/firebase";

// Import UI Components
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PlusCircle, Loader2, Edit, Trash2, ArrowLeft, MinusCircle } from "lucide-react";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";

interface SchemeInfo {
  title: string;
  schemeCode: string;
}

interface Unit {
  id: string;
  schemeId: string;
  unitCode: string;
  title: string;
  standardType: string;
  elements: string[];
}

export default function UnitsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  
  // Perbaikan 1: Menambahkan tipe parameter untuk keamanan di Next.js terbaru
  const params = useParams<{ id: string }>();
  // Menggunakan optional chaining untuk mencegah error jika params belum siap
  const schemeId = params?.id; 

  const [schemeInfo, setSchemeInfo] = useState<SchemeInfo | null>(null);
  const [units, setUnits] = useState<Unit[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    unitCode: "",
    title: "",
    standardType: "SKKNI",
    elements: [""], 
  });

  const fetchData = async () => {
    // Jangan jalankan fetch jika schemeId belum ada
    if (!schemeId) return;

    setIsLoading(true);
    try {
      const schemeSnap = await getDoc(doc(db, "schemes", schemeId));
      if (schemeSnap.exists()) {
        setSchemeInfo(schemeSnap.data() as SchemeInfo);
      } else {
        router.push("/dashboard/schemes"); 
        return;
      }

      const unitsRef = collection(db, "units");
      const q = query(unitsRef, where("schemeId", "==", schemeId));
      const unitsSnap = await getDocs(q);
      const unitsData = unitsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Unit[];
      setUnits(unitsData);

    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading) {
      if (user?.role !== "admin") {
        router.push("/dashboard");
      } else if (schemeId) {
        fetchData();
      }
    }
  }, [user, authLoading, schemeId, router]);

  const handleElementChange = (index: number, value: string) => {
    const newElements = [...formData.elements];
    newElements[index] = value;
    setFormData({ ...formData, elements: newElements });
  };

  const addElementField = () => {
    setFormData({ ...formData, elements: [...formData.elements, ""] });
  };

  const removeElementField = (index: number) => {
    const newElements = formData.elements.filter((_, i) => i !== index);
    setFormData({ ...formData, elements: newElements });
  };

  const resetForm = () => {
    setFormData({ unitCode: "", title: "", standardType: "SKKNI", elements: [""] });
    setEditingId(null);
  };

  const openEditDialog = (unit: Unit) => {
    setFormData({
      unitCode: unit.unitCode,
      title: unit.title,
      standardType: unit.standardType || "SKKNI",
      elements: unit.elements && unit.elements.length > 0 ? unit.elements : [""],
    });
    setEditingId(unit.id);
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Perbaikan 2: Validasi tegas mencegah penyimpanan jika schemeId kosong
    if (!schemeId) {
      alert("Error: ID Skema tidak valid. Silakan kembali ke daftar skema.");
      return;
    }

    setIsSubmitting(true);
    const cleanedElements = formData.elements.filter(el => el.trim() !== "");

    try {
      if (editingId) {
        await updateDoc(doc(db, "units", editingId), { 
          ...formData, 
          elements: cleanedElements,
          updatedAt: serverTimestamp() 
        });
      } else {
        await addDoc(collection(db, "units"), { 
          ...formData, 
          elements: cleanedElements,
          schemeId: schemeId, 
          createdAt: serverTimestamp() 
        });
      }
      resetForm();
      setIsDialogOpen(false);
      fetchData();
    } catch (error) {
      console.error("Gagal menyimpan unit:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Hapus unit kompetensi ini?")) return;
    try {
      await deleteDoc(doc(db, "units", id));
      fetchData();
    } catch (error) {
      console.error("Gagal menghapus:", error);
    }
  };

  if (authLoading || isLoading) {
    return <div className="flex h-full items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4">
        <Link href="/dashboard/schemes" className="flex items-center text-sm text-muted-foreground hover:text-primary transition-colors w-fit">
          <ArrowLeft className="h-4 w-4 mr-1" /> Kembali ke Daftar Skema
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Unit Kompetensi</h1>
            <p className="text-muted-foreground mt-1">
              Skema: <span className="font-semibold text-foreground">{schemeInfo?.schemeCode} - {schemeInfo?.title}</span>
            </p>
          </div>

          <Dialog open={isDialogOpen} onOpenChange={(open) => { setIsDialogOpen(open); if (!open) resetForm(); }}>
            <DialogTrigger asChild>
              <Button className="flex items-center gap-2" onClick={resetForm}>
                <PlusCircle className="h-4 w-4" /> Tambah Unit
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[600px] max-h-[90vh] flex flex-col">
              <DialogHeader>
                <DialogTitle>{editingId ? "Edit Unit Kompetensi" : "Tambah Unit Baru"}</DialogTitle>
                <DialogDescription>Isi detail unit dan daftar elemen kompetensinya.</DialogDescription>
              </DialogHeader>
              
              <ScrollArea className="flex-1 px-1">
                <form id="unit-form" onSubmit={handleSubmit} className="space-y-4 pt-4 pb-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="unitCode">Kode Unit</Label>
                      <Input id="unitCode" placeholder="Misal: J.620100.004.01" value={formData.unitCode} onChange={(e) => setFormData({...formData, unitCode: e.target.value})} required />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="standardType">Jenis Standar</Label>
                      <select 
                        id="standardType"
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                        value={formData.standardType}
                        onChange={(e) => setFormData({...formData, standardType: e.target.value})}
                      >
                        <option value="SKKNI">SKKNI (Standar Nasional)</option>
                        <option value="Standar Khusus">Standar Khusus</option>
                        <option value="Standar Internasional">Standar Internasional</option>
                      </select>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="title">Judul Unit Kompetensi</Label>
                    <Input id="title" placeholder="Misal: Menggunakan Struktur Data" value={formData.title} onChange={(e) => setFormData({...formData, title: e.target.value})} required />
                  </div>

                  <div className="space-y-3 pt-4 border-t">
                    <div className="flex items-center justify-between">
                      <Label className="text-base font-semibold">Daftar Elemen Kompetensi</Label>
                      <Button type="button" variant="outline" size="sm" onClick={addElementField} className="h-8 text-xs">
                        <PlusCircle className="h-3 w-3 mr-1" /> Tambah Kolom
                      </Button>
                    </div>
                    
                    <div className="space-y-2">
                      {formData.elements.map((element, index) => (
                        <div key={index} className="flex items-center gap-2">
                          <span className="text-sm font-medium text-muted-foreground w-6">{index + 1}.</span>
                          <Input 
                            placeholder={`Elemen kompetensi ${index + 1}`} 
                            value={element} 
                            onChange={(e) => handleElementChange(index, e.target.value)}
                            required
                          />
                          {formData.elements.length > 1 && (
                            <Button type="button" variant="ghost" size="icon" onClick={() => removeElementField(index)} className="text-destructive hover:bg-destructive/10">
                              <MinusCircle className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </form>
              </ScrollArea>
              
              <div className="flex justify-end pt-4 border-t mt-2">
                <Button type="submit" form="unit-form" disabled={isSubmitting}>
                  {isSubmitting ? "Menyimpan..." : (editingId ? "Simpan Perubahan" : "Simpan Unit")}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {units.length === 0 ? (
          <div className="col-span-full flex flex-col items-center justify-center p-8 border rounded-lg border-dashed bg-card/50 text-center">
            <p className="text-muted-foreground">Belum ada unit kompetensi untuk skema ini.</p>
            <Button variant="link" onClick={() => setIsDialogOpen(true)}>Tambah sekarang</Button>
          </div>
        ) : (
          units.map((unit) => (
            <Card key={unit.id} className="relative overflow-hidden group">
              <CardHeader className="pb-3 border-b bg-muted/20">
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <Badge variant="outline" className="mb-2 bg-background">{unit.standardType}</Badge>
                    <p className="text-xs font-mono text-muted-foreground">{unit.unitCode}</p>
                    <CardTitle className="text-lg leading-tight mt-1">{unit.title}</CardTitle>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-4 pb-14">
                <h4 className="text-sm font-semibold mb-2">Elemen ({unit.elements?.length || 0}):</h4>
                <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
                  {unit.elements?.slice(0, 3).map((el, i) => (
                    <li key={i} className="truncate">{el}</li>
                  ))}
                  {(unit.elements?.length || 0) > 3 && (
                    <li className="text-xs italic mt-1 list-none text-primary">+ {(unit.elements?.length || 0) - 3} elemen lainnya</li>
                  )}
                </ul>
              </CardContent>
              <div className="absolute bottom-0 left-0 right-0 p-3 bg-card border-t flex justify-end gap-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                <Button variant="secondary" size="sm" onClick={() => openEditDialog(unit)}>
                  <Edit className="h-4 w-4 mr-2" /> Edit
                </Button>
                <Button variant="destructive" size="sm" onClick={() => handleDelete(unit.id)}>
                  <Trash2 className="h-4 w-4 mr-2" /> Hapus
                </Button>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}