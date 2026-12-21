# AyomJogja

> *Biar Tetap Teduh, Bukan Bikin Waswas.*

---

## a. Nama Produk
**AyomJogja** — Aplikasi Mobile Pelaporan & Mitigasi Pohon Rawan Berbasis Spasial untuk Daerah Istimewa Yogyakarta (DIY).

---

## b. Deskripsi Produk
**AyomJogja** adalah aplikasi *mobile* berbasis React Native dan Expo yang menjembatani **Warga** dan **Operator / Petugas Lapangan (BPBD & DLH)** di wilayah Daerah Istimewa Yogyakarta dalam memantau, melaporkan, dan menindaklanjuti potensi bahaya pohon (seperti pohon miring, lapuk, retak, atau sudah tumbang).

Aplikasi ini dirancang dengan pemisahan peran (*role-based access*) yang jelas agar alur mitigasi berjalan cepat, transparan, dan real-time:

### Fitur Utama Warga
- **Peta Sebaran Interaktif**: Melihat titik laporan pohon rawan di seluruh wilayah DIY secara real-time beserta status penanganannya.
- **Lapor Pohon Cepat**: Membuat laporan lengkap dengan deteksi otomatis koordinat GPS (atau pilih titik manual di mini peta), deteksi otomatis 5 wilayah DIY, unggah foto dari kamera/galeri yang dikompresi otomatis, kategori (*Preventif* / *Kejadian*), dan tingkat urgensi (*Rendah* / *Sedang* / *Darurat*).
- **Riwayat, Edit, dan Hapus**: Memantau seluruh laporan pribadi dengan filter status. Laporan masih dapat diedit atau dihapus selama berstatus **Menunggu**.
- **Linimasa & Bukti Penanganan**: Melihat progres penanganan 3 tahap lengkap dengan catatan tindakan dan foto bukti sesudah dari petugas.
- **Profil Warga**: Menampilkan informasi akun (`fullName`, `email`, `UID`, tanggal bergabung) dan ringkasan statistik laporan pribadi.

### Fitur Utama Operator (Petugas Lapangan)
- **Peta Operasional**: Memantau sebaran laporan dengan kode warna pin berdasarkan status (*Menunggu*, *Diproses*, *Selesai*, *Ditolak*).
- **Antrean Tugas Prioritas**: Daftar tiket aktif yang otomatis diurutkan dari tingkat urgensi paling mendesak (*Darurat* → *Sedang* → *Rendah*), dilengkapi badge angka laporan menunggu pada tab navigasi.
- **Tindak Lanjut Terverifikasi**: Mengambil dan mengunci tiket tugas (`diproses`), menandai **Selesai** dengan kewajiban mengisi catatan tindakan dan foto bukti sesudah, atau **Tolak Laporan** beserta alasan wajib.
- **Profil & Statistik Penanganan**: Menampilkan `UID` akun operator, total kasus yang ditangani, persentase tingkat penyelesaian, rata-rata waktu tuntas, sebaran kategori/urgensi kasus selesai, serta riwayat kasus per status.

---

## c. Komponen Pembangun Produk

### Teknologi & Pustaka Utama
| Komponen | Teknologi / Library | Fungsi |
|---|---|---|
| **Framework Mobile** | React Native & Expo (SDK dengan Expo Router) | Pembangunan aplikasi lintas platform dan navigasi berbasis file (*file-based routing*). |
| **Bahasa Pemrograman** | TypeScript | Penulisan kode dengan tipe data yang aman dan terstruktur. |
| **Backend & Autentikasi** | Firebase Authentication | Manajemen login, registrasi akun warga, dan sesi pengguna berbasis peran. |
| **Basis Data Real-Time** | Firebase Realtime Database | Penyimpanan dan sinkronisasi langsung data `users`, `reports`, dan `reportPhotos` (Base64). |
| **Peta & Lokasi** | `react-native-maps`, `expo-location` | Visualisasi peta interaktif, marker kustom, pembacaan GPS, dan *reverse geocoding* alamat. |
| **Media & Kompresi** | `expo-image-picker`, `expo-image-manipulator` | Pengambilan foto dari kamera/galeri dan kompresi otomatis ke format JPEG Base64 (< 600 KB). |
| **Antarmuka & Tipografi** | `@expo/vector-icons`, `Bricolage Grotesque`, `Plus Jakarta Sans`, `react-native-safe-area-context` | Ikonografi, tipografi kustom, serta penyesuaian area aman layar dan indikator gestur Android. |

### Struktur Direktori Utama
```text
src/
├── app/
│   ├── _layout.tsx            # Root layout & pemuatan font kustom
│   ├── index.tsx              # Splash screen & pengarah rute berdasarkan peran
│   ├── auth/
│   │   ├── login.tsx          # Halaman masuk (form & akun demo)
│   │   └── register.tsx       # Halaman pendaftaran akun warga
│   ├── warga/
│   │   ├── _layout.tsx        # Bottom tabs Warga (Peta, Lapor, Riwayat, Profil)
│   │   ├── index.tsx          # Peta sebaran laporan Warga
│   │   ├── create.tsx         # Form lapor pohon & mode edit laporan
│   │   ├── my-reports.tsx     # Riwayat laporan pribadi & aksi Edit/Hapus
│   │   └── profile.tsx        # Profil & ringkasan laporan Warga
│   ├── operator/
│   │   ├── _layout.tsx        # Bottom tabs Operator (Peta, Antrean + badge, Profil)
│   │   ├── index.tsx          # Peta operasional Operator
│   │   ├── queue.tsx          # Antrean tugas berdasarkan prioritas urgensi
│   │   └── profile.tsx        # UID, statistik penanganan, & riwayat kasus Operator
│   └── report/
│       └── [id].tsx           # Detail / Tiket laporan adaptif (Warga & Operator)
├── components/
│   ├── MapPinMarker.tsx       # Komponen pin peta kustom sesuai status
│   └── ReportBadges.tsx       # Badge status & tingkat urgensi
├── constants/
│   └── theme.ts               # Palet warna, tipografi, dan konstanta layout
├── lib/
│   ├── firebase.ts            # Konfigurasi Firebase Auth & Realtime Database
│   ├── authErrors.ts          # Pemetaan pesan error autentikasi Firebase
│   ├── format.ts              # Format tanggal, koordinat, dan deteksi wilayah DIY
│   ├── imageHelper.ts         # Pengambilan & kompresi gambar ke Base64 Data URI
│   └── useReports.ts          # Custom hook sinkronisasi real-time data laporan
└── types/
    └── database.ts            # Definisi tipe TypeScript (UserProfile, TreeReport, dll.)
```

---

## d. Sumber Data
Aplikasi ini menggunakan kombinasi **data primer (crowdsourcing real-time)** dan **referensi geospasial** sebagai berikut:

1. **Firebase Realtime Database (Data Primer Aplikasi)**:
   - Node `users/{uid}`: Menyimpan profil akun (`uid`, `fullName`, `email`, `role`, `createdAt`).
   - Node `reports/{reportId}`: Menyimpan laporan pohon dari warga (`title`, `description`, `category`, `urgency`, `status`, `latitude`, `longitude`, `address`, `district`, `userId`, `userName`, `operatorId`, `operatorName`, `actionNote`, `createdAt`, `updatedAt`, `resolvedAt`).
   - Node `reportPhotos/{reportId}`: Menyimpan foto bukti kondisi awal (`before`) dan sesudah penanganan (`after`) dalam format *Data URI JPEG Base64* yang sudah dikompresi.
2. **Sensor GPS Perangkat & Reverse Geocoding (`expo-location`)**:
   - Mengambil koordinat lokasi pelapor secara langsung dan menerjemahkannya menjadi nama jalan/wilayah di DIY.
3. **Referensi Koordinat Pusat 5 Wilayah DIY (`src/lib/format.ts`)**:
   - Data titik acuan administratif untuk pemetaan otomatis laporan ke wilayah **Kota Yogyakarta**, **Sleman**, **Bantul**, **Kulon Progo**, dan **Gunungkidul**.
4. **Penyedia Peta Dasar (`react-native-maps` / Google Maps Android)**:
   - Menyediakan layer peta dasar jalan dan lingkungan untuk Daerah Istimewa Yogyakarta.

---

## e. Tangkapan Layar Komponen Penting Produk

### 1. Pembuka & Autentikasi
| Splash Screen | Halaman Masuk (Login) | Daftar Akun Warga |
| :---: | :---: | :---: |
| <img src="docs/screenshot/01-splash.png" width="220" alt="Splash Screen" /> | <img src="docs/screenshot/02-login.png" width="220" alt="Halaman Masuk" /> | <img src="docs/screenshot/03-register.png" width="220" alt="Daftar Akun Warga" /> |

### 2. Antarmuka Warga
| Peta Sebaran | Riwayat Laporan | Detail Laporan | Profil Warga |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshot/04-warga-peta.png" width="220" alt="Peta Warga" /> | <img src="docs/screenshot/06-warga-riwayat.png" width="220" alt="Riwayat Warga" /> | <img src="docs/screenshot/07-warga-detail.png" width="220" alt="Detail Laporan Warga" /> | <img src="docs/screenshot/08-warga-profil.png" width="220" alt="Profil Warga" /> |

#### Alur Form Lapor Pohon
| Bagian 1 (Lokasi & Peta) | Bagian 2 (Foto & Judul) | Bagian 3 (Kategori, Urgensi & Kirim) |
| :---: | :---: | :---: |
| <img src="docs/screenshot/05-warga-lapor-01.png" width="220" alt="Form Lapor Bagian 1" /> | <img src="docs/screenshot/05-warga-lapor-02.png" width="220" alt="Form Lapor Bagian 2" /> | <img src="docs/screenshot/05-warga-lapor-03.png" width="220" alt="Form Lapor Bagian 3" /> |

### 3. Antarmuka Operator & Detail Tiket
| Peta Operator (1) | Peta Operator (2) | Antrean Tugas |
| :---: | :---: | :---: |
| <img src="docs/screenshot/09-operator-peta-01.png" width="220" alt="Peta Operator 1" /> | <img src="docs/screenshot/09-operator-peta-02.png" width="220" alt="Peta Operator 2" /> | <img src="docs/screenshot/10-operator-antrean.png" width="220" alt="Antrean Tugas Operator" /> |

#### Detail Tiket & Profil Statistik Operator
| Tiket Tindak Lanjut (1) | Tiket Tindak Lanjut (2) | Profil & Statistik (1) | Profil & Statistik (2) |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshot/11-operator-tiket-01.png" width="220" alt="Tiket Operator 1" /> | <img src="docs/screenshot/11-operator-tiket-02.png" width="220" alt="Tiket Operator 2" /> | <img src="docs/screenshot/12-operator-profil-01.png" width="220" alt="Profil Operator 1" /> | <img src="docs/screenshot/12-operator-profil-02.png" width="220" alt="Profil Operator 2" /> |

---

## Cara Menjalankan Proyek Secara Lokal

1. **Clone repositori**
   ```bash
   git clone https://github.com/wikyproductions/responsi-pgpbl-2026.git
   cd responsi-pgpbl-2026
   ```

2. **Pasang dependensi**
   ```bash
   npm install
   ```

3. **Siapkan variabel lingkungan (`.env`)**
   Buat file `.env` di root proyek dan isi konfigurasi Firebase serta akun demo:
   ```env
   EXPO_PUBLIC_FIREBASE_API_KEY=...
   EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=...
   EXPO_PUBLIC_FIREBASE_DATABASE_URL=...
   EXPO_PUBLIC_FIREBASE_PROJECT_ID=...
   EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=...
   EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
   EXPO_PUBLIC_FIREBASE_APP_ID=...

   EXPO_PUBLIC_DEMO_WARGA_EMAIL=warga@ayomjogja.id
   EXPO_PUBLIC_DEMO_WARGA_PASSWORD=...
   EXPO_PUBLIC_DEMO_OPERATOR_EMAIL=...
   EXPO_PUBLIC_DEMO_OPERATOR_PASSWORD=...
   ```

4. **Jalankan server pengembangan**
   ```bash
   npx expo start -c
   ```
   Tekan **`a`** untuk membuka di Android Emulator atau pindai QR code menggunakan Expo Go.

---

## Catatan Pengembangan
- Riwayat *commit* pada repositori ini mendokumentasikan proses pengembangan bertahap mulai dari inisialisasi proyek, autentikasi & *role-based routing*, integrasi peta & Firebase Realtime Database, formulir pelaporan dengan kompresi foto, hingga halaman antrean, detail tiket adaptif, dan statistik profil operator.