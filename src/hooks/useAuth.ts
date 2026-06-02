import { useState, useEffect } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";

// Kita mendefinisikan tipe data agar kode lebih aman dan rapi
export interface UserData {
  uid: string;
  email: string | null;
  name?: string;
  role?: "admin" | "asesor" | "asesi";
}

export function useAuth() {
  const [user, setUser] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Fungsi ini akan terus memantau perubahan status login di Firebase
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser: User | null) => {
      if (firebaseUser) {
        // Jika ada user yang login, kita ambil data role-nya dari Firestore
        try {
          const userDocRef = doc(db, "users", firebaseUser.uid);
          const userDocSnap = await getDoc(userDocRef);

          if (userDocSnap.exists()) {
            const data = userDocSnap.data();
            setUser({
              uid: firebaseUser.uid,
              email: firebaseUser.email,
              name: data.name,
              role: data.role,
            });
          } else {
            // Fallback jika data di Firestore belum ada
            setUser({ uid: firebaseUser.uid, email: firebaseUser.email });
          }
        } catch (error) {
          console.error("Gagal mengambil data user:", error);
        }
      } else {
        // Jika tidak ada yang login
        setUser(null);
      }
      setLoading(false); // Selesai memuat
    });

    // Membersihkan pemantau saat komponen tidak digunakan
    return () => unsubscribe();
  }, []);

  return { user, loading };
}