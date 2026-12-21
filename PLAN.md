# Implementation Plan: Pengamanan Sistem Kas Internal

Dokumen ini berisi rencana perbaikan keamanan aplikasi Sistem Kas Internal Jembatan Timbang RDF Jakarta. Tampilan dan fitur tetap seperti sekarang. Yang diganti adalah cara login dan perlindungan database.

## Latar belakang

Aplikasi ini (`index.html` + [js/](js/) + [css/](css/))  langsung membaca dan menulis ke Firebase Realtime Database (`kas-database-7a19b`). Ada lima masalah utama:

1. **Password tertulis di kode publik.** `DEFAULT_ADMIN_ACCOUNTS` di [js/config.js:79](js/config.js#L79) berisi username dan password asli 3 Admin dan 1 SPV. Password ini juga tersimpan di riwayat git.
2. **Login hanya dicek di browser.** `handleLogin` ([js/auth.js:113](js/auth.js#L113)) mencocokkan password dengan node `users` yang diunduh ke browser. Akibatnya semua password bisa dibaca siapa saja, dan login bisa dilewati lewat console browser (`appState.isAdminLoggedIn = true`).
3. **Database bisa diubah siapa saja.** Aplikasi tidak memakai Firebase Authentication tapi tetap bisa menulis, jadi Security Rules pasti terbuka. Siapa pun yang tahu URL database bisa membaca, mengubah, atau menghapus semua data tanpa membuka aplikasinya.
4. **Endpoint Google Sheets terbuka.** Apps Script di [js/sheets.js:4](js/sheets.js#L4) menerima data dari siapa saja.
5. **Hak super-admin dicek dari nama.** `isUserRafi()` ([js/cuti.js:114](js/cuti.js#L114)) memberi hak ke akun mana pun yang namanya mengandung "rafi".

Ada dua hal lain yang mempengaruhi rencana:
- Tamu (tanpa login) bisa mengajukan cuti ([js/cuti.js:196](js/cuti.js#L196)) dan tukar shift ([js/tukar-shift.js:3](js/tukar-shift.js#L3)).
- Setiap browser yang membuka aplikasi, termasuk tamu, ikut menulis ke `jadwal_cuti` dan `rekap_cuti` saat cuti lama diarsipkan ([js/realtime.js:122](js/realtime.js#L122), [js/cuti.js:267](js/cuti.js#L267)).

## Keputusan yang perlu diambil sebelum mulai

| # | Pertanyaan | Rekomendasi | Keputusan |
|---|---|---|---|
| A | Apakah tamu (siapa pun yang punya link) masih boleh **melihat** dashboard, saldo kas, dan daftar yang belum bayar? | **Tidak.** Data keuangan tim saat ini bisa dilihat semua orang di internet. Wajibkan login. | **Tamu boleh melihat, seperti aturan lama** (2026-12-02). Semua perubahan data, termasuk pengajuan cuti dan tukar shift, wajib login. |
| B | Siapa yang mengajukan cuti dan tukar shift? | **Semua 18 anggota dapat akun** dengan peran `ANGGOTA`. Alternatifnya, pengajuan tetap tanpa login, tapi rawan spam dan pengajuan palsu atas nama orang lain. | **Anggota dapat akun** (2026-12-02) |
| C | Format login | Tetap pakai **username**. Di belakang layar username diubah jadi email semu `<username>@kas-database-7a19b.firebaseapp.com` karena Firebase Auth butuh format email. Domain ini milik project sendiri, jadi email reset password tidak bisa sampai ke orang lain. | **Username** (2026-12-02) |

Rencana di bawah ditulis dengan asumsi semua rekomendasi diterima. Kalau keputusan A atau B berbeda, Fase 2 dan 3 perlu disesuaikan.

## Struktur peran baru

| Peran | Hak akses (sama dengan aturan lama) |
|---|---|
| `ANGGOTA` | Hak yang dulu dimiliki tamu: melihat semua menu, mengajukan cuti dan tukar shift (sekarang hanya atas nama sendiri), membatalkan pengajuan cuti sendiri selama masih menunggu ACC, mengganti password sendiri |
| `ADMIN` | Mengelola kas, pengeluaran, inventaris, seragam, laporan, pengaturan, dan menghapus data. Tidak bisa ACC cuti atau tukar shift |
| `SPV` | Hak `ADMIN`, ditambah ACC/tolak cuti dan membatalkan cuti yang sudah di-ACC. Tidak bisa mengajukan cuti |
| `SUPERADMIN` | Hak `ADMIN`, ditambah kuota cuti, ACC tukar shift, dan kelola akun (dulu: akun bernama "rafi"). Tidak bisa ACC cuti |

Tamu tanpa login tetap bisa melihat semua menu seperti dulu. Perubahan dari aturan lama: pengajuan cuti dan tukar shift wajib login (ANGGOTA hanya atas nama sendiri), dan nama tampilan tidak bisa diganti sendiri karena terkunci ke `/roles`.

Peran disimpan di database pada `/roles/{uid}` dan dibaca oleh Security Rules. Cara ini jalan di paket gratis Firebase (Spark) tanpa Cloud Functions.

---

## Fase 0: Darurat (±30 menit, tanpa ubah kode)

- [ ] **Backup database:** Firebase Console → Realtime Database → ⋮ → *Export JSON*. Simpan di tempat aman.
- [ ] **Beri tahu keempat pemilik akun** bahwa password mereka bocor di GitHub. Kalau password yang sama dipakai di tempat lain (email, SSO RDF), ganti di sana juga.
- [ ] Opsional: jadikan repo **private**. GitHub Pages untuk repo private butuh GitHub Pro. Kalau tidak memungkinkan, lanjut saja, karena setelah Fase 3 kode yang publik tidak lagi berbahaya.

## Fase 1: Siapkan Firebase Auth (±1 jam, di Console)

- [ ] Console → Authentication → aktifkan **Email/Password**.
- [ ] Buat akun **SUPERADMIN** (`rafi@kas-database-7a19b.firebaseapp.com`) dengan **password baru**. Akun lain dibuat SUPERADMIN dari aplikasi setelah Fase 2.
- [ ] Isi node `/roles`:
  ```json
  {
    "<uid>": { "role": "SUPERADMIN", "nama": "Ahmad Rafi Al Hadad", "active": true }
  }
  ```
  Kolom `nama` harus sama persis dengan nama di `MASTER_MEMBERS` ([js/config.js:4](js/config.js#L4)) supaya pengajuan cuti bisa dikunci ke nama sendiri.
- [x] ~~Authorized domains~~: tidak perlu. Login email/password tidak dicek terhadap daftar ini, dan domain Firebase Hosting (`kas-database-7a19b.web.app`) sudah terdaftar otomatis.

## Fase 2: Ubah kode (±1–2 hari kerja)

| # | Perubahan | Lokasi sekarang |
|---|---|---|
| 2.1 | Tambah `firebase-auth-compat.js` (versi sama, 10.12.2) | [index.html:8-9](index.html#L8-L9), [js/firebase.js](js/firebase.js) |
| 2.2 | **Hapus `DEFAULT_ADMIN_ACCOUNTS`** dan seed otomatis ke `users` | [js/config.js:79](js/config.js#L79), [js/realtime.js:4-12](js/realtime.js#L4-L12) |
| 2.3 | `handleLogin` memakai `signInWithEmailAndPassword(usernameKeEmail(u), p)` | [js/auth.js:113](js/auth.js#L113) |
| 2.4 | Pasang `onAuthStateChanged`: setelah login, baca `/roles/{uid}` lalu isi `appState.role` dan `appState.adminName`. Login bertahan saat halaman di-refresh. Listener data baru dimulai **setelah** login (keputusan A). | [js/realtime.js:3](js/realtime.js#L3), [js/main.js](js/main.js) |
| 2.5 | Logout memakai `auth.signOut()` | [js/auth.js:98](js/auth.js#L98) |
| 2.6 | Ganti password memakai `reauthenticateWithCredential` + `updatePassword`, bukan lagi menulis ke `users` | [js/auth.js:131](js/auth.js#L131) |
| 2.7 | Buat akun (khusus SUPERADMIN) lewat **instance Firebase kedua** supaya admin tidak ter-logout, lalu tulis `/roles/{uid}`. Menonaktifkan akun = `active: false`. Menghapus akun = hapus role; akun Auth tetap ada tapi tidak punya akses. | [js/auth.js:48-96](js/auth.js#L48-L96) |
| 2.8 | Ganti `isUserRafi()` dengan `appState.role === 'SUPERADMIN'` di semua pemanggilnya | [js/cuti.js:114](js/cuti.js#L114) |
| 2.9 | Arsip cuti otomatis hanya jalan kalau yang login ADMIN, SPV, atau SUPERADMIN | [js/realtime.js:122](js/realtime.js#L122), [js/cuti.js:267](js/cuti.js#L267) |
| 2.10 | Untuk `ANGGOTA`, nama pemohon di form cuti dan tukar shift diisi otomatis dan dikunci ke nama sendiri | [js/cuti.js:196](js/cuti.js#L196), [js/tukar-shift.js:3](js/tukar-shift.js#L3) |
| 2.11 | Hapus mode **"demo"** di Reset Data, karena menimpa seluruh data kas dengan data contoh | [js/laporan.js:111](js/laporan.js#L111) |
| 2.12 | Tambahkan `.catch()` di semua penulisan untuk menampilkan pesan "Akses ditolak", karena sekarang server bisa menolak | semua file di [js/](js/) |

Pengecekan `appState.isAdminLoggedIn` di UI tetap dipertahankan untuk mengatur tampilan. Keamanan yang sebenarnya pindah ke Security Rules.

## Fase 3: Security Rules (±setengah hari, termasuk pengujian)

Rules disimpan di repo sebagai `database.rules.json` supaya perubahannya tercatat. Garis besarnya:

```jsonc
{
  "rules": {
    ".read": false,
    ".write": false,
    "roles": {
      ".read": "auth != null",
      "$uid": {
        ".write": "root.child('roles/' + auth.uid + '/role').val() === 'SUPERADMIN' && root.child('roles/' + auth.uid + '/active').val() === true"
      }
    },
    "kas": {
      ".read": "<login & aktif>",
      ".write": "<ADMIN/SPV/SUPERADMIN & aktif>",
      "$id": {
        ".validate": "newData.hasChildren(['tanggal', 'nama', 'total']) && newData.child('total').isNumber() && newData.child('total').val() >= 0"
      }
    },
    "cuti": {
      ".read": "<login & aktif>",
      "$id": {
        ".write": "<data baru & nama === nama di roles> || <SPV: hanya mengubah status>"
      }
    }
    // pengeluaran, inventaris, seragam, settings: sama dengan kas
    // tukar_shift: mirip cuti, persetujuan oleh SUPERADMIN
    // customCutiQuota: SUPERADMIN
    // jadwal_cuti, rekap_cuti: ADMIN/SPV/SUPERADMIN
  }
}
```

Versi lengkapnya akan memakai pola yang sama untuk semua node. Rules diuji dengan **Rules Playground** di Console untuk skenario berikut:

- [ ] Tamu tidak bisa membaca maupun menulis apa pun
- [ ] `ANGGOTA` tidak bisa menulis ke kas, pengeluaran, atau inventaris
- [ ] `ANGGOTA` tidak bisa mengajukan cuti atas nama orang lain
- [ ] `ADMIN` tidak bisa menyetujui cuti
- [ ] Akun dengan `active: false` ditolak
- [ ] Hanya `SUPERADMIN` yang bisa mengubah `/roles`
- [ ] Data kas dengan `total` negatif atau bukan angka ditolak

## Fase 4: Google Sheets (±2 jam)

Endpoint Apps Script saat ini menerima data dari siapa saja. Perbaikannya:

1. Browser mengirim `idToken` Firebase (`auth.currentUser.getIdToken()`) bersama datanya.
2. Apps Script memverifikasi token ke `https://identitytoolkit.googleapis.com/v1/accounts:lookup`, lalu mengecek peran pengirim di `/roles`.
3. Data hanya ditulis ke Sheet kalau pengirimnya ADMIN, SPV, atau SUPERADMIN.

Kode Apps Script tidak ada di repo ini, jadi perlu diambil dari editor Apps Script.

## Fase 5: Urutan rilis

Urutan ini penting supaya aplikasi tidak berhenti bekerja di tengah jalan.

1. Selesaikan Fase 1: semua akun Auth dan `/roles` sudah ada.
2. Deploy kode Fase 2: `firebase deploy --only hosting`. Kode baru tetap jalan dengan rules lama yang masih terbuka.
3. Uji semua fitur dengan setiap peran.
4. **Publish rules Fase 3:** `firebase deploy --only database`, atau salin ke Console. Mulai titik ini kode lama dan akses langsung ke database ditolak.
5. Hapus node `/users` lama yang berisi password.
6. Pantau 1–2 hari. Kalau ada masalah, kembalikan rules sebelumnya dari Console (riwayat rules tersimpan di sana).

## Fase 6: Perapian (opsional, bertahap)

- [x] Keluarkan dua gambar base64 ke [assets/](assets/). Ukuran `index.html` turun dari 554 KB ke 125 KB.
- [ ] Hapus file `JT`. File ini gambar JPEG tanpa ekstensi dan tidak dipakai.
- [ ] Pindahkan `MASTER_MEMBERS`, offset shift, dan iuran ke `/settings` supaya bisa diatur dari UI tanpa edit kode.
- [x] Pecah file menjadi `index.html`, [css/styles.css](css/styles.css), dan 16 file di [js/](js/) per fitur.
- [ ] Aktifkan Firebase **App Check** (reCAPTCHA v3) untuk menghalangi skrip dan bot di luar aplikasi.
- [ ] Tulis README dan biasakan pesan commit yang jelas.

## Catatan

- **Data terhubung ke anggota lewat nama lengkap** (kas, cuti, rekap, tukar shift, kuota). Diputuskan tetap begini (2026-12-02) supaya riwayat lama tidak putus. Karena itu nama anggota tidak bisa diubah setelah dibuat.
- **Riwayat git tetap berisi password lama.** Ini tidak masalah selama password sudah diganti di Fase 1. Menulis ulang riwayat git tidak perlu.
- Paket gratis Firebase cukup. Batas Auth adalah 50 ribu pengguna aktif per bulan, dan semua fitur di atas tidak butuh paket Blaze.
- **Hosting memakai Firebase Hosting** (`firebase.json`, `.firebaserc`). Selalu pakai `--only hosting` atau `--only database`. `firebase deploy` tanpa `--only` ikut mem-publish rules.
- Langkah di Firebase Console (Fase 0, Fase 1, publish rules) dan perubahan Apps Script harus dikerjakan oleh pemilik project Firebase.
