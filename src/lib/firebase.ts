import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Kita mengambil konfigurasi dari file .env.local tadi
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

// Pola ini mencegah inisialisasi ganda Firebase saat Next.js melakukan hot-reload di mode development
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// Mengekspor layanan Auth dan Firestore agar bisa dipakai di file lain
export const auth = getAuth(app);
export const db = getFirestore(app);