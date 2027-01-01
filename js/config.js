// Data master, konstanta, dan state aplikasi.

// ================= DATA MASTER & CONSTANTS =================
// Daftar anggota disimpan di /members dan dikelola SUPERADMIN (menu Pengaturan -> Anggota).
// Daftar di bawah hanya bawaan: dipakai selama /members masih kosong.
const DEFAULT_MEMBER_ORDER = [
    "Ahmad Rafi Al Hadad", "Kiki Zakyah Apriyani", "Vitri Khardiyanti", "Shopwatul Musfiqoh", "Lisnawati Dewi",
    "Opan", "Diva Kirana Ramadhani", "Makiyatul Husna", "Nia Sumarni",
    "Asep Sinuraya", "Latifa Safitri", "Indah Farihatuzzaman", "Tiara Adelia Agustin", "Putri Parliah",
    "Muhammad Rifki", "Rizka", "Hilmah Hapsari", "Pirda Ripiani"
];

// Diisi ulang oleh applyMembers() (js/anggota.js) setiap /members berubah.
let MEMBERS = [];                // semua anggota (aktif & nonaktif): { id, nama, aktif, urutan, pola, offset }
let MASTER_MEMBERS = [];         // nama anggota aktif, urut sesuai jadwal
let ORDERED_JADWAL_MEMBERS = []; // sama dengan MASTER_MEMBERS

// Orang yang ada di /members tapi bukan anggota operasional, dicocokkan dari
// nama depan (huruf kecil). Tidak masuk MASTER_MEMBERS, jadi tidak muncul di
// kas, cuti, tukar shift, jadwal, maupun rekap. Tetap terlihat di
// Pengaturan -> Anggota, dan riwayat lama atas nama mereka tetap tersimpan.
const EXCLUDED_MEMBER_FIRST_NAMES = ['mida', 'camilia'];
function isExcludedMember(nama) {
    const first = String(nama || '').trim().split(/\s+/)[0].toLowerCase();
    return EXCLUDED_MEMBER_FIRST_NAMES.includes(first);
}

// Bulan pertama periode kas (bulan ke-1). Kewajiban iuran dihitung dari sini.
const KAS_START_PERIOD = '2026-08';
// Iuran naik mulai bulan ini. Bulan sebelumnya tetap dihitung dengan tarif lama,
// supaya yang sudah lunas tidak jadi menunggak.
const IURAN_BARU_PERIOD = '2027-01';
const DEFAULT_IURAN_LAMA = 20000; // pengganti bila settings/iuranPerBulan kosong
const DEFAULT_IURAN_BARU = 25000; // pengganti bila settings/iuranBaru kosong
const MONTHS_ID = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const DAYS_ABBR = ['Mg', 'Sn', 'Sl', 'Rb', 'Km', 'Jm', 'Sb']; // index 0 is Sunday
const FB_LIMIT_BYTES = 1024 * 1024 * 1024; // 1 GB
const DEFAULT_LEAVE_QUOTA = 12; // Jatah Cuti Tahunan Standard
const LEAVE_OPEN_DATE = '2027-01-01'; // Pengajuan cuti ditutup sebelum tanggal ini

// Shift Pattern Constants
const SHIFT_ANCHOR_DATE = '2026-10-01'; // Reference date for base calculation
const SHIFT_CYCLE = ['P', 'P', 'S', 'S', 'M', 'M', 'X', 'X']; // The 8 day repeating cycle
// Grup rotasi bawaan (offset dalam siklus 8 hari).
const DEFAULT_SHIFT_OFFSETS = {
    "Kiki Zakyah Apriyani": 7, "Vitri Khardiyanti": 7, "Shopwatul Musfiqoh": 7, "Lisnawati Dewi": 7,
    "Opan": 1, "Diva Kirana Ramadhani": 1, "Makiyatul Husna": 1, "Nia Sumarni": 1,
    "Asep Sinuraya": 3, "Latifa Safitri": 3, "Indah Farihatuzzaman": 3, "Tiara Adelia Agustin": 3, "Putri Parliah": 3,
    "Muhammad Rifki": 5, "Rizka": 5, "Hilmah Hapsari": 5, "Pirda Ripiani": 5
};

// Jadwal khusus per tanggal, menggantikan pola otomatis.
// P = shift 1 (pagi), S = shift 2 (sore), M = malam. Anggota yang tidak disebut: libur (X).
// Cuti dan tukar shift yang sudah di-ACC tetap didahulukan.
const JADWAL_KHUSUS = {
    '2027-01-01': {},
    '2027-01-02': { P: ["Asep Sinuraya"] },
    '2027-01-03': {},
    '2027-01-04': {
        P: ["Opan", "Ahmad Rafi Al Hadad", "Diva Kirana Ramadhani", "Makiyatul Husna"],
        S: ["Tiara Adelia Agustin", "Latifa Safitri"]
    },
    '2027-01-05': {},
    '2027-01-06': {
        P: ["Kiki Zakyah Apriyani", "Vitri Khardiyanti", "Shopwatul Musfiqoh", "Lisnawati Dewi"],
        S: ["Nia Sumarni", "Makiyatul Husna"]
    },
    '2027-01-07': {
        P: ["Muhammad Rifki", "Hilmah Hapsari", "Rizka", "Pirda Ripiani"],
        S: ["Asep Sinuraya", "Latifa Safitri"]
    },
    '2027-01-08': {
        P: ["Kiki Zakyah Apriyani", "Vitri Khardiyanti", "Lisnawati Dewi", "Shopwatul Musfiqoh"],
        S: ["Indah Farihatuzzaman", "Putri Parliah"]
    }
};

// ================= APPLICATION STATE =================
let appState = {
    // Diisi dari Firebase Auth + /roles/{uid} oleh js/auth.js.
    isLoggedIn: false,      // login dengan peran apa pun
    isAdminLoggedIn: false, // login sebagai ADMIN, SPV, atau SUPERADMIN (boleh mengelola data)
    uid: null,
    username: null,
    adminName: null,        // nama dari /roles/{uid}/nama
    role: 'GUEST',          // 'GUEST', 'ANGGOTA', 'ADMIN', 'SPV', 'SUPERADMIN'
    activeTab: 'dashboard',
    iuranLama: DEFAULT_IURAN_LAMA, // sebelum IURAN_BARU_PERIOD (settings/iuranPerBulan)
    iuranBaru: DEFAULT_IURAN_BARU, // mulai IURAN_BARU_PERIOD (settings/iuranBaru)
    targetPeriod: '2026-08', // target pelunasan kas, format YYYY-MM
    saldoAwal: 0,
    kasEntries: [],
    pengeluaranEntries: [],
    inventarisEntries: [],
    cutiEntries: [],
    jadwalCutiEntries: [],
    jadwalManual: {},       // { tanggal: { idAnggota: shift } }
    rekapCutiEntries: [],
    tukarShiftEntries: [],
    seragamData: null,
    customCutiQuota: {},
    customLogo: null,
    // Hanya terisi untuk SUPERADMIN (manajemen akun):
    roles: {},
    usernames: {},
    defaultPassword: null,
    notifSettings: null,
    // URL Apps Script pengirim notifikasi (dibaca semua orang)
    notifRelayUrl: null
};

let confirmActionCallback = null;

const HARI_KEYS = ['senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu', 'minggu', 'libur'];
const DEFAULT_SERAGAM = {
    senin: { hari: 'Senin', baju: 'Kemeja Putih / PDH', ket: 'Bawahan Hitam/Navy', icon: 'fa-user-tie', color: 'blue' },
    selasa: { hari: 'Selasa', baju: 'Kemeja Putih / PDH', ket: 'Bawahan Hitam/Navy', icon: 'fa-user-tie', color: 'blue' },
    rabu: { hari: 'Rabu', baju: 'Wearpack / PDL', ket: 'Safety Shoes Wajib', icon: 'fa-vest', color: 'orange' },
    kamis: { hari: 'Kamis', baju: 'Wearpack / PDL', ket: 'Safety Shoes Wajib', icon: 'fa-vest', color: 'orange' },
    jumat: { hari: 'Jumat', baju: 'Batik / Bebas Rapi', ket: 'Celana Bahan Panjang', icon: 'fa-shirt', color: 'emerald' },
    sabtu: { hari: 'Sabtu', baju: 'Polo / Kaos', ket: 'Celana Panjang/Jeans', icon: 'fa-tshirt', color: 'purple' },
    minggu: { hari: 'Minggu', baju: 'Polo / Kaos', ket: 'Celana Panjang/Jeans', icon: 'fa-tshirt', color: 'purple' },
    libur: { hari: 'Libur Nasional', baju: 'Polo / Kaos', ket: 'Celana Panjang/Jeans', icon: 'fa-tshirt', color: 'rose' }
};

const SERAGAM_COLORS = {
    'blue': { bg: 'bg-blue-100', text: 'text-blue-600' },
    'orange': { bg: 'bg-orange-100', text: 'text-orange-600' },
    'emerald': { bg: 'bg-emerald-100', text: 'text-emerald-600' },
    'purple': { bg: 'bg-purple-100', text: 'text-purple-600' },
    'rose': { bg: 'bg-rose-100', text: 'text-rose-600' }
};

// ================= AUTH =================
// Firebase Auth butuh format email. Pengguna cukup mengetik username;
// aplikasi menambahkan domain ini. Domain milik project sendiri, jadi
// email reset password tidak mungkin sampai ke pihak lain.
const AUTH_EMAIL_DOMAIN = 'kas-database-7a19b.firebaseapp.com';
// Tanpa titik: username dipakai sebagai key di /usernames, dan Firebase melarang titik di key.
const USERNAME_PATTERN = /^[a-z0-9_-]{3,30}$/;
const STAFF_ROLES = ['ADMIN', 'SPV', 'SUPERADMIN'];
const ASSIGNABLE_ROLES = ['ANGGOTA', 'ADMIN', 'SPV'];
