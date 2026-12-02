// Data master, konstanta, dan state aplikasi.

// ================= DATA MASTER & CONSTANTS =================
const MASTER_MEMBERS = [
    "Ahmad Rafi Al Hadad", "Muhammad Rifki", "Hilmah Hapsari", "Indah Farihatuzzaman",
    "Diva Kirana Ramadhani", "Lisnawati Dewi", "Opan", "Kiki Zakyah Apriyani",
    "Latifa Safitri", "Pirda Ripiani", "Asep Sinuraya", "Makiyatul Husna",
    "Tiara Adelia Agustin", "Vitri Khardiyanti", "Nia Sumarni", "Rizka",
    "Putri Parliah", "Shopwatul Musfiqoh"
];

const ORDERED_JADWAL_MEMBERS = [
    "Ahmad Rafi Al Hadad", "Kiki Zakyah Apriyani", "Vitri Khardiyanti", "Shopwatul Musfiqoh", "Lisnawati Dewi",
    "Opan", "Diva Kirana Ramadhani", "Makiyatul Husna", "Nia Sumarni",
    "Asep Sinuraya", "Latifa Safitri", "Indah Farihatuzzaman", "Tiara Adelia Agustin", "Putri Parliah",
    "Muhammad Rifki", "Rizka", "Hilmah Hapsari", "Pirda Ripiani"
];

const START_MONTH = 8; // Agustus
const MONTHS_ID = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const DAYS_ABBR = ['Mg', 'Sn', 'Sl', 'Rb', 'Km', 'Jm', 'Sb']; // index 0 is Sunday
const FB_LIMIT_BYTES = 1024 * 1024 * 1024; // 1 GB
const DEFAULT_LEAVE_QUOTA = 12; // Jatah Cuti Tahunan Standard

// Shift Pattern Constants
const SHIFT_ANCHOR_DATE = '2026-10-01'; // Reference date for base calculation
const SHIFT_CYCLE = ['P', 'P', 'S', 'S', 'M', 'M', 'X', 'X']; // The 8 day repeating cycle
const MEMBER_SHIFT_OFFSETS = {
    "Kiki Zakyah Apriyani": 7, "Vitri Khardiyanti": 7, "Shopwatul Musfiqoh": 7, "Lisnawati Dewi": 7,
    "Opan": 1, "Diva Kirana Ramadhani": 1, "Makiyatul Husna": 1, "Nia Sumarni": 1,
    "Asep Sinuraya": 3, "Latifa Safitri": 3, "Indah Farihatuzzaman": 3, "Tiara Adelia Agustin": 3, "Putri Parliah": 3,
    "Muhammad Rifki": 5, "Rizka": 5, "Hilmah Hapsari": 5, "Pirda Ripiani": 5
};

// ================= APPLICATION STATE =================
let appState = {
    isAdminLoggedIn: false,
    adminName: null,
    role: 'GUEST', // 'GUEST', 'ADMIN', 'SPV'
    activeTab: 'dashboard',
    iuranPerBulan: 10000,
    targetMonth: 8,
    saldoAwal: 0,
    kasEntries: [],
    pengeluaranEntries: [],
    inventarisEntries: [],
    cutiEntries: [],
    jadwalCutiEntries: [],
    rekapCutiEntries: [],
    tukarShiftEntries: [],
    seragamData: null,
    customCutiQuota: {},
    customLogo: null,
    users: []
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

const DEFAULT_ADMIN_ACCOUNTS = [
    { names: ['pirda ripiani', 'pirda'], display: 'Pirda Ripiani', password: 'Pirda Upst!@#', role: 'ADMIN' },
    { names: ['ahmad rafi', 'ahmad rafi al hadad', 'rafi'], display: 'Ahmad Rafi', password: 'Rafi20', role: 'ADMIN' },
    { names: ['kiki zakiyah afriyani', 'kiki zakyah apriyani', 'kiki zakiyah', 'kiki'], display: 'Kiki Zakiyah Afriyani', password: 'Kiki20', role: 'ADMIN' },
    { names: ['mida ru\'yati laila', 'mida ruyati laila', 'mida', 'spv mida'], display: 'Mida Ru\'yati Laila (SPV)', password: 'Mida20', role: 'SPV' }
];
