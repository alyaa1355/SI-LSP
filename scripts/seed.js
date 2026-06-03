// scripts/seed.js
const admin = require("firebase-admin");
const { faker } = require("@faker-js/faker/locale/id_ID"); // Menggunakan data berformat Indonesia
const serviceAccount = require("../serviceAccountKey.json");

// Inisialisasi Firebase Admin
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const db = admin.firestore();

// Daftar koleksi yang akan dikelola
const COLLECTIONS = ["users", "schemes", "batches", "assessments", "notifications"];

/**
 * FUNGSI 1: MENGHAPUS SELURUH DATA (RESET FIRESTORE & AUTH)
 */
async function clearDatabase() {
  console.log("Memulai proses penghapusan data lama...");

  // 1. Hapus semua akun dari Firebase Authentication
  try {
    const listUsersResult = await admin.auth().listUsers(1000); // Ambil maksimal 1000 akun
    const uids = listUsersResult.users.map((userRecord) => userRecord.uid);
    
    if (uids.length > 0) {
      await admin.auth().deleteUsers(uids);
      console.log(`✅ Berhasil menghapus ${uids.length} akun dari Firebase Auth.`);
    }
  } catch (error) {
    console.log("Catatan: Gagal membersihkan Firebase Auth.", error.message);
  }

  // 2. Hapus semua data dari Firestore
  for (const collectionName of COLLECTIONS) {
    const snapshot = await db.collection(collectionName).get();
    const batch = db.batch();
    snapshot.docs.forEach((doc) => {
      batch.delete(doc.ref);
    });
    await batch.commit();
    console.log(`✅ Koleksi ${collectionName} di Firestore berhasil dikosongkan.`);
  }
}

/**
 * FUNGSI 2: MENYUNTIKKAN DATA DUMMY
 */
async function seedDatabase() {
  console.log("\nMemulai proses seeding data baru...");

  try {
    // 1. Generate Users (Admin, Asesor, Asesi) TERINTEGRASI AUTHENTICATION
    const userIds = { admin: [], asesor: [], asesi: [] };
    
    // PERBAIKAN: Fungsi generateUsers yang menggunakan admin.auth()
    const generateUsers = async (role, count) => {
      for (let i = 0; i < count; i++) {
        const fakeName = faker.person.fullName();
        const fakeEmail = faker.internet.email().toLowerCase();
        
        try {
          // A. Buat akun di Firebase Auth dengan kata sandi default
          const userRecord = await admin.auth().createUser({
            email: fakeEmail,
            password: "password123", // KATA SANDI UNTUK SEMUA AKUN DUMMY
            displayName: fakeName,
          });

          // B. Simpan profil ke Firestore menggunakan UID dari Auth
          await db.collection("users").doc(userRecord.uid).set({
            name: fakeName,
            email: fakeEmail,
            role: role,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
          });
          
          userIds[role].push(userRecord.uid);
        } catch (error) {
          console.error(`Gagal membuat user ${fakeEmail}:`, error.message);
        }
      }
      console.log(`✅ Berhasil menyuntikkan ${count} pengguna (${role}).`);
    };

    await generateUsers("admin", 2);
    await generateUsers("asesor", 15);
    await generateUsers("asesi", 30);

// 2. Generate Schemes (15 Skema)
    const schemeIds = [];
    const schemeBatch = db.batch(); // Variabel penampung bernama schemeBatch
    
    for (let i = 0; i < 15; i++) {
      const schemeRef = db.collection("schemes").doc();
      
      // PERBAIKAN: Ubah 'batch.set' menjadi 'schemeBatch.set'
      schemeBatch.set(schemeRef, {
        schemeCode: `SS-${faker.string.numeric(3)}`,
        title: `Skema ${faker.person.jobArea()}`,
        description: faker.lorem.paragraph(),
        isActive: faker.datatype.boolean({ probability: 0.8 }), // 80% kemungkinan aktif
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      
      schemeIds.push({ id: schemeRef.id, title: schemeRef.id }); // Menyimpan ID untuk relasi
    }
    await schemeBatch.commit();
    console.log(`✅ Berhasil menyuntikkan 15 Skema Sertifikasi.`);

    // 3. Generate Batches (20 Gelombang Ujian)
    const batchIds = [];
    const examBatch = db.batch();
    for (let i = 0; i < 20; i++) {
      const batchRef = db.collection("batches").doc();
      const method = faker.helpers.arrayElement(["Online", "Offline"]);
      const randomSchemeId = faker.helpers.arrayElement(schemeIds).id;
      const randomAsesorId = faker.helpers.arrayElement(userIds.asesor);

      examBatch.set(batchRef, {
        batchName: `Batch ${i + 1} - ${faker.date.month()} 2026`,
        schemeId: randomSchemeId,
        method: method,
        location: method === "Online" ? faker.internet.url() : faker.location.streetAddress(),
        examDate: faker.date.future().toISOString(),
        assessorId: randomAsesorId,
        isActive: true,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      batchIds.push({ id: batchRef.id, schemeId: randomSchemeId, assessorId: randomAsesorId });
    }
    await examBatch.commit();
    console.log(`✅ Berhasil menyuntikkan 20 Gelombang Ujian.`);

    // 4. Generate Assessments (Pendaftaran Asesi)
    const assessmentBatch = db.batch();
    for (let i = 0; i < 40; i++) {
      const assessmentRef = db.collection("assessments").doc();
      const randomAsesiId = faker.helpers.arrayElement(userIds.asesi);
      const randomBatch = faker.helpers.arrayElement(batchIds);
      const statuses = ["pra_asesmen", "menunggu_verifikasi", "dijadwalkan", "selesai"];
      const randomStatus = faker.helpers.arrayElement(statuses);

      assessmentBatch.set(assessmentRef, {
        asesiId: randomAsesiId,
        schemeId: randomBatch.schemeId,
        batchId: randomBatch.id,
        assessorId: randomBatch.assessorId,
        status: randomStatus,
        finalResult: randomStatus === "selesai" ? faker.helpers.arrayElement(["Kompeten", "Belum Kompeten"]) : null,
        apl01: randomStatus !== "pra_asesmen" ? { nama: faker.person.fullName(), nik: faker.string.numeric(16) } : null,
        apl02: randomStatus !== "pra_asesmen" ? { isCompetent: true } : null,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    }
    await assessmentBatch.commit();
    console.log(`✅ Berhasil menyuntikkan 40 Data Pendaftaran (Assessments).`);

    console.log("\n🎉 SEEDING SELESAI! Database telah terisi dengan data dummy yang saling berelasi.");
  } catch (error) {
    console.error("❌ Terjadi kesalahan saat seeding:", error);
  }
}

// Menjalankan argumen terminal
const action = process.argv[2];

if (action === "--seed") {
  seedDatabase().then(() => process.exit());
} else if (action === "--clear") {
  clearDatabase().then(() => process.exit());
} else if (action === "--reset") {
  clearDatabase().then(() => seedDatabase()).then(() => process.exit());
} else {
  console.log("Harap masukkan argumen: --seed, --clear, atau --reset");
  process.exit();
}