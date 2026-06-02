"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { collection, query, where, getDocs, doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useRouter } from "next/navigation";

// Import UI
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, Award, Printer, CheckCircle } from "lucide-react";

interface CertificateData {
  id: string;
  schemeTitle: string;
  schemeCode: string;
  issueDate: string;
  asesiName: string;
}

export default function CertificatesPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [certificates, setCertificates] = useState<CertificateData[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedCert, setSelectedCert] = useState<CertificateData | null>(null);

  useEffect(() => {
    const fetchCertificates = async () => {
      if (!user) return;

      try {
        const q = query(
          collection(db, "assessments"),
          where("asesiId", "==", user.uid),
          where("status", "==", "selesai"),
          where("finalResult", "==", "Kompeten")
        );
        const snapshot = await getDocs(q);

        let list: CertificateData[] = [];

        for (const d of snapshot.docs) {
          const data = d.data();

          let schemeTitle = "Skema Tidak Diketahui";
          let schemeCode = "-";
          try {
            const schemeRef = doc(db, "schemes", data.schemeId);
            const schemeData = await getDoc(schemeRef);
            if (schemeData.exists()) {
              schemeTitle = schemeData.data().title;
              schemeCode = schemeData.data().schemeCode;
            }
          } catch (err) {}

          list.push({
            id: d.id,
            schemeTitle,
            schemeCode,
            issueDate: data.updatedAt
              ? new Date(data.updatedAt.toDate()).toLocaleDateString("id-ID", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })
              : "Tanggal Tidak Tersedia",
            asesiName: user.name || "Nama Peserta",
          });
        }

        setCertificates(list);
      } catch (error) {
        console.error("Gagal mengambil sertifikat:", error);
      } finally {
        setIsLoading(false);
      }
    };

    if (!authLoading) {
      if (user?.role !== "asesi") router.push("/dashboard");
      else fetchCertificates();
    }
  }, [user, authLoading, router]);

  const openCertificate = (cert: CertificateData) => {
    setSelectedCert(cert);
    setIsDialogOpen(true);
  };

  const handlePrint = () => {
    window.print();
  };

  if (authLoading || isLoading) {
    return (
      <div className="flex h-[80vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400;1,600&family=IM+Fell+English:ital@0;1&family=Cinzel:wght@400;600;700&family=Lato:wght@300;400&display=swap');

        .cert-card {
          background: linear-gradient(135deg, #faf8f3 0%, #fff 60%, #faf8f3 100%);
          border: 1px solid #d4b896;
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }
        .cert-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 12px 40px rgba(139, 100, 60, 0.18);
        }
        .cert-card-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          background: linear-gradient(90deg, #e8f5e9, #f1f8e9);
          color: #2e7d32;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          padding: 4px 10px;
          border-radius: 20px;
          border: 1px solid #a5d6a7;
        }
        .cert-card-title {
          font-family: 'Cormorant Garamond', serif;
          font-size: 1.25rem;
          font-weight: 600;
          color: #2c1f10;
          line-height: 1.35;
        }
        .cert-card-code {
          font-family: 'Lato', sans-serif;
          font-size: 0.78rem;
          letter-spacing: 0.08em;
          color: #8b6340;
        }
        .cert-card-date {
          font-family: 'Lato', sans-serif;
          font-size: 0.82rem;
          color: #6b5a47;
        }
        .cert-card-date strong {
          color: #2c1f10;
          font-weight: 600;
        }
        .cert-btn {
          background: linear-gradient(135deg, #8b6340, #c8974f) !important;
          color: #fff !important;
          border: none !important;
          font-family: 'Lato', sans-serif;
          font-weight: 700;
          letter-spacing: 0.05em;
          font-size: 0.82rem;
          text-transform: uppercase;
        }
        .cert-btn:hover {
          background: linear-gradient(135deg, #7a5532, #b8843e) !important;
        }

        /* === SERTIFIKAT UTAMA (CONTAINER QUERIES) === */
        .certificate-outer {
          /* Kunci utama agar responsif proporsional seperti gambar */
          container-type: inline-size; 
          
          position: relative;
          background-color: #fffdf7 !important; /* Paksa warna terang dari dark mode */
          color: #1a1208 !important; /* Paksa warna gelap dari dark mode */
          border: 0.4cqi solid #c4985a;
          box-shadow: inset 0 0 0 1.2cqi #fffdf7, inset 0 0 0 1.6cqi #e8c98a, inset 0 0 0 2cqi #fffdf7, inset 0 0 0 2.4cqi #c4985a;
          padding: 8cqi 10cqi;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          width: 100%;
          aspect-ratio: 297 / 210; /* Rasio presisi A4 Landscape */
          overflow: hidden;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }

        /* Amankan semua elemen di dalam dari dark mode */
        .certificate-outer * {
          color: inherit;
        }

        /* Corner ornaments */
        .cert-corner {
          position: absolute;
          width: 10cqi;
          height: 10cqi;
          opacity: 0.45;
        }
        .cert-corner.tl { top: 3.5cqi; left: 3.5cqi; }
        .cert-corner.tr { top: 3.5cqi; right: 3.5cqi; transform: scaleX(-1); }
        .cert-corner.bl { bottom: 3.5cqi; left: 3.5cqi; transform: scaleY(-1); }
        .cert-corner.br { bottom: 3.5cqi; right: 3.5cqi; transform: scale(-1, -1); }

        /* Background watermark */
        .cert-watermark {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          pointer-events: none;
          opacity: 0.035;
        }

        .cert-org {
          font-family: 'Cinzel', serif;
          font-size: 1.2cqi;
          letter-spacing: 0.35em;
          text-transform: uppercase;
          color: #9a7540 !important;
          margin-bottom: 1cqi;
        }

        .cert-headline {
          font-family: 'Cinzel', serif;
          font-size: 5cqi;
          font-weight: 700;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: #1a1208 !important;
          line-height: 1.1;
          margin-bottom: 0.5cqi;
        }

        .cert-sub-headline {
          font-family: 'Cinzel', serif;
          font-size: 1.8cqi;
          letter-spacing: 0.22em;
          color: #9a7540 !important;
          text-transform: uppercase;
          margin-bottom: 4cqi;
        }

        .cert-divider {
          width: 40cqi;
          height: 1px;
          background: linear-gradient(90deg, transparent, #c4985a, transparent);
          margin: 0 auto 4cqi;
          position: relative;
        }
        .cert-divider::before {
          content: '❧';
          position: absolute;
          top: -1.5cqi;
          left: 50%;
          transform: translateX(-50%);
          font-size: 3cqi;
          color: #c4985a;
          background: #fffdf7;
          padding: 0 1.5cqi;
        }

        .cert-presented {
          font-family: 'IM Fell English', serif;
          font-style: italic;
          font-size: 2cqi;
          color: #6b5a3e !important;
          margin-bottom: 1cqi;
        }

        .cert-name {
          font-family: 'Cormorant Garamond', serif;
          font-size: 6cqi;
          font-weight: 600;
          color: #1a1208 !important;
          letter-spacing: 0.02em;
          line-height: 1.15;
          margin-bottom: 1cqi;
          position: relative;
          display: inline-block;
          padding-bottom: 1.5cqi;
        }
        .cert-name::after {
          content: '';
          position: absolute;
          bottom: 0;
          left: 5%;
          width: 90%;
          height: 1px;
          background: linear-gradient(90deg, transparent, #c4985a, transparent);
        }

        .cert-kompeten-label {
          font-family: 'IM Fell English', serif;
          font-style: italic;
          font-size: 1.8cqi;
          color: #6b5a3e !important;
          margin: 3cqi 0 1cqi;
        }

        .cert-kompeten-badge {
          display: inline-block;
          background: linear-gradient(135deg, #1b5e20, #2e7d32) !important;
          color: #fff !important;
          font-family: 'Cinzel', serif;
          font-size: 1.5cqi;
          letter-spacing: 0.25em;
          font-weight: 700;
          padding: 1.5cqi 4.5cqi;
          border-radius: 0.3cqi;
          text-transform: uppercase;
          margin-bottom: 3cqi;
          box-shadow: 0 0.5cqi 1.5cqi rgba(27, 94, 32, 0.25);
        }

        .cert-scheme-title {
          font-family: 'Cormorant Garamond', serif;
          font-size: 2.8cqi;
          font-weight: 700;
          color: #1a1208 !important;
          margin-bottom: 0.5cqi;
          line-height: 1.3;
          max-width: 80%;
        }

        .cert-scheme-code {
          font-family: 'Lato', sans-serif;
          font-size: 1.3cqi;
          letter-spacing: 0.15em;
          color: #9a7540 !important;
          text-transform: uppercase;
          margin-bottom: 5cqi;
        }

        .cert-footer {
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          width: 100%;
          padding: 0 3cqi;
          margin-top: auto;
        }

        .cert-footer-left {
          text-align: left;
        }

        .cert-footer-left .label {
          font-family: 'Lato', sans-serif;
          font-size: 1.1cqi;
          color: #9a7540 !important;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          margin-bottom: 0.5cqi;
        }

        .cert-footer-left .value {
          font-family: 'Cormorant Garamond', serif;
          font-size: 1.8cqi;
          color: #2c1f10 !important;
          font-weight: 600;
        }

        .cert-footer-left .cert-id {
          font-family: 'Lato', sans-serif;
          font-size: 1cqi;
          color: #b5a08a !important;
          letter-spacing: 0.08em;
          margin-top: 1.5cqi;
        }

        .cert-sig-block {
          text-align: center;
          min-width: 25cqi;
        }

        .cert-sig-line {
          width: 25cqi;
          border-bottom: 1px solid #c4985a;
          margin: 0 auto 1cqi;
          height: 8cqi;
          display: flex;
          align-items: flex-end;
          justify-content: center;
          padding-bottom: 1cqi;
        }

        .cert-sig-approved {
          font-family: 'Cormorant Garamond', serif;
          font-style: italic;
          font-size: 3.2cqi;
          color: #c4985a !important;
          opacity: 0.45;
          transform: rotate(-8deg);
          display: inline-block;
        }

        .cert-sig-name {
          font-family: 'Cinzel', serif;
          font-size: 1.1cqi;
          letter-spacing: 0.12em;
          color: #2c1f10 !important;
          text-transform: uppercase;
          font-weight: 600;
        }

        .cert-sig-title {
          font-family: 'Lato', sans-serif;
          font-size: 1.1cqi;
          color: #9a7540 !important;
          margin-top: 0.5cqi;
        }

        @media print {
          @page {
            size: A4 landscape;
            margin: 0;
          }
          body {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .print\\:hidden { display: none !important; }
          .certificate-outer {
            width: 100vw;
            height: 100vh;
            max-width: none;
            border: 0.5vw solid #c4985a; /* Border disesuaikan saat print */
          }
        }
      `}</style>

      <div className="space-y-6">
        <div className="print:hidden">
          <h1 className="text-3xl font-bold tracking-tight">Sertifikat Saya</h1>
          <p className="text-muted-foreground mt-1">
            Daftar sertifikat kompetensi yang berhasil Anda raih.
          </p>
        </div>

        {/* Grid kartu sertifikat */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 print:hidden">
          {certificates.length === 0 ? (
            <div className="col-span-full p-8 border rounded-lg border-dashed bg-card/50 text-center text-muted-foreground">
              Anda belum memiliki sertifikat. Selesaikan ujian dan dapatkan hasil Kompeten!
            </div>
          ) : (
            certificates.map((cert) => (
              <div key={cert.id} className="cert-card rounded-xl overflow-hidden flex flex-col">
                <div style={{ background: "linear-gradient(90deg, #8b6340, #c8974f)", height: "4px" }} />
                <div className="p-6 flex flex-col flex-1">
                  <div className="cert-card-badge mb-4 self-start">
                    <CheckCircle size={12} />
                    Lulus Kompeten
                  </div>

                  <div style={{ color: "#c8974f", fontSize: "22px", marginBottom: "8px", opacity: 0.5 }}>❧</div>

                  <p className="cert-card-title mb-1">{cert.schemeTitle}</p>
                  <p className="cert-card-code mb-4">{cert.schemeCode}</p>

                  <div style={{ flex: 1 }} />

                  <div
                    style={{
                      borderTop: "1px solid #e8d9c4",
                      paddingTop: "14px",
                      marginBottom: "16px",
                    }}
                  >
                    <p className="cert-card-date">
                      Diterbitkan:{" "}
                      <br />
                      <strong>{cert.issueDate}</strong>
                    </p>
                  </div>

                  <button
                    className="cert-btn w-full flex items-center justify-center gap-2 py-2 px-4 rounded-md cursor-pointer"
                    onClick={() => openCertificate(cert)}
                  >
                    <Award size={14} /> Lihat Sertifikat
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Modal E-Certificate - Diperbaiki menggunakan !max-w-4xl untuk override Shadcn UI */}
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent className="!max-w-4xl w-[95vw] bg-white border-none print:m-0 print:p-0 print:border-none print:shadow-none print:max-w-none">
            <DialogHeader className="print:hidden">
              <DialogTitle
                style={{
                  fontFamily: "'Cormorant Garamond', serif",
                  fontSize: "1.2rem",
                  letterSpacing: "0.05em",
                  color: "#2c1f10",
                }}
              >
                ✦ E-Certificate
              </DialogTitle>
            </DialogHeader>

            {/* Sertifikat Virtual Landscape - 100% Responsif dengan CQI */}
            <div className="certificate-outer">
              {(["tl", "tr", "bl", "br"] as const).map((pos) => (
                <svg
                  key={pos}
                  className={`cert-corner ${pos}`}
                  viewBox="0 0 72 72"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path d="M4 4 L4 28 Q4 4 28 4 Z" stroke="#c4985a" strokeWidth="1.5" fill="#c4985a" fillOpacity="0.15" />
                  <path d="M4 4 L40 4" stroke="#c4985a" strokeWidth="1" />
                  <path d="M4 4 L4 40" stroke="#c4985a" strokeWidth="1" />
                  <path d="M10 10 Q10 26 26 26 Q10 26 10 42" stroke="#c4985a" strokeWidth="0.8" fill="none" opacity="0.6" />
                  <circle cx="4" cy="4" r="2.5" fill="#c4985a" />
                  <circle cx="40" cy="4" r="1.5" fill="#c4985a" opacity="0.5" />
                  <circle cx="4" cy="40" r="1.5" fill="#c4985a" opacity="0.5" />
                </svg>
              ))}

              <div className="cert-watermark">
                <Award style={{ width: "50cqi", height: "50cqi", color: "#c4985a" }} />
              </div>

              <p className="cert-org">Lembaga Sertifikasi Profesi</p>
              <h1 className="cert-headline">Sertifikat</h1>
              <p className="cert-sub-headline">Kompetensi Profesi</p>

              <div className="cert-divider" />

              <p className="cert-presented">Dengan bangga diberikan kepada:</p>
              <h2 className="cert-name">{selectedCert?.asesiName}</h2>

              <p className="cert-kompeten-label">Telah dinyatakan</p>
              <div className="cert-kompeten-badge">✓ &nbsp; Kompeten</div>

              <p
                style={{
                  fontFamily: "'IM Fell English', serif",
                  fontStyle: "italic",
                  fontSize: "1.8cqi",
                  color: "#6b5a3e",
                  marginBottom: "1cqi",
                }}
              >
                pada bidang kompetensi:
              </p>
              <p className="cert-scheme-title">{selectedCert?.schemeTitle}</p>
              <p className="cert-scheme-code">Kode Skema: {selectedCert?.schemeCode}</p>

              <div
                style={{
                  width: "30cqi",
                  height: "1px",
                  background: "linear-gradient(90deg, transparent, #c4985a, transparent)",
                  margin: "0 auto 4cqi",
                }}
              />

              <div className="cert-footer">
                <div className="cert-footer-left">
                  <p className="label">Tanggal Diterbitkan</p>
                  <p className="value">{selectedCert?.issueDate}</p>
                  <p className="cert-id">ID: {selectedCert?.id}</p>
                </div>

                <div className="cert-sig-block">
                  <div className="cert-sig-line">
                    <span className="cert-sig-approved">Approved</span>
                  </div>
                  <p className="cert-sig-name">Ketua LSP-PRO</p>
                  <p className="cert-sig-title">Lembaga Sertifikasi Profesi</p>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-4 print:hidden gap-2">
              <Button variant="outline" className="text-black" onClick={() => setIsDialogOpen(false)}>
                Tutup
              </Button>
              <Button
                onClick={handlePrint}
                style={{
                  background: "linear-gradient(135deg, #8b6340, #c8974f)",
                  border: "none",
                  color: "#fff",
                }}
                className="gap-2"
              >
                <Printer className="h-4 w-4" /> Cetak / Simpan PDF
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </>
  );
}