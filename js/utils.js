// Fungsi bantu umum: format, tanggal, toast, dropdown anggota.

// ================= UTILITIES =================
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mk = t => String(t || '').slice(0, 7);
const sumBy = (arr, key) => arr.reduce((s, e) => s + (Number(e[key]) || 0), 0);
const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };
const byDateDesc = (a, b) => String(b.tanggal || b.tglPengajuan).localeCompare(String(a.tanggal || a.tglPengajuan));

function showToast(msg, type = 'info') {
    const container = document.getElementById('toastContainer');
    if(!container) return;
    const t = document.createElement('div');
    const colors = {
        'success': 'bg-emerald-500',
        'error': 'bg-rose-500',
        'info': 'bg-blue-500'
    };
    t.className = `${colors[type]} text-white px-4 py-2 rounded-lg shadow-lg text-sm font-semibold transition-opacity duration-300`;
    t.innerText = msg;
    container.appendChild(t);
    setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }, 3000);
}

function isPermissionDenied(err) {
    return !!err && (err.code === 'PERMISSION_DENIED' || /permission[_ ]denied/i.test(err.message || ''));
}

// Pesan gagal simpan. Sejak Security Rules aktif, server bisa menolak penulisan.
function showWriteError(err, fallback) {
    console.error(err);
    showToast(isPermissionDenied(err) ? 'Akses ditolak oleh server. Akun Anda tidak punya izin untuk tindakan ini.' : fallback, 'error');
}

function todayStr() {
    const n = new Date();
    return [n.getFullYear(), String(n.getMonth() + 1).padStart(2, '0'), String(n.getDate()).padStart(2, '0')].join('-');
}
function todayYM() { return todayStr().slice(0, 7); }

function formatRupiah(number) {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(number || 0);
}

function fmtNum(n) { return (Number(n) || 0).toLocaleString('id-ID'); }

function fmtBytes(b) {
    if (b < 1024) return b + ' B';
    if (b < 1048576) return (b / 1024).toFixed(1) + ' KB';
    if (b < 1073741824) return (b / 1048576).toFixed(2) + ' MB';
    return (b / 1073741824).toFixed(2) + ' GB';
}

function normalizeDateOnly(value) {
    if (!value) return '';
    const text = String(value).trim();
    const dateOnly = text.match(/^\d{4}-\d{2}-\d{2}/);
    return dateOnly ? dateOnly[0] : text;
}

function getDaysDiffUTC(d1str, d2str) {
    const [y1,m1,d1] = d1str.split('-').map(Number);
    const [y2,m2,d2] = d2str.split('-').map(Number);
    const date1 = Date.UTC(y1, m1-1, d1);
    const date2 = Date.UTC(y2, m2-1, d2);
    return Math.floor((date2 - date1) / (1000 * 60 * 60 * 24));
}

// Jumlah bulan iuran yang wajib dibayar dari awal periode kas sampai target (inklusif).
function getRequiredMonthsCount(targetPeriod) {
    const [sy, sm] = KAS_START_PERIOD.split('-').map(Number);
    const [ty, tm] = String(targetPeriod || KAS_START_PERIOD).split('-').map(Number);
    return Math.max(0, (ty - sy) * 12 + (tm - sm) + 1);
}

// Jumlah bulan yang masih memakai tarif iuran lama.
function getIuranLamaMonths() {
    return getRequiredMonthsCount(IURAN_BARU_PERIOD) - 1;
}

// Total iuran wajib dari awal periode kas sampai target (inklusif).
function getRequiredAmount(targetPeriod) {
    const months = getRequiredMonthsCount(targetPeriod);
    const lama = Math.min(months, getIuranLamaMonths());
    return lama * appState.iuranLama + (months - lama) * appState.iuranBaru;
}

// Jumlah bulan yang lunas oleh total pembayaran, dihitung dari bulan pertama.
function getPaidMonthsCount(totalPaid) {
    const lama = getIuranLamaMonths();
    const totalLama = lama * appState.iuranLama;
    if (totalPaid < totalLama) return Math.floor(totalPaid / appState.iuranLama);
    return lama + Math.floor((totalPaid - totalLama) / appState.iuranBaru);
}

// "2026-10" -> "Oktober 2026"
function formatPeriod(period) {
    const [y, m] = String(period || '').split('-').map(Number);
    return m ? `${MONTHS_ID[m - 1]} ${y}` : '-';
}

// Data lama hanya menyimpan nomor bulan (periode Agustus 2026 - Juli 2027).
function legacyTargetToPeriod(month) {
    const m = Number(month) || 8;
    return `${m >= 8 ? 2026 : 2027}-${String(m).padStart(2, '0')}`;
}

function populateMemberDropdown() {
    const kasSelect = document.getElementById('kasNamaAnggota');
    const cutiSelect = document.getElementById('cutiNamaAnggota');
    const editQuotaSelect = document.getElementById('editQuotaMember');
    const tsPemohonSelect = document.getElementById('tsPemohon');
    const tsPenggantiSelect = document.getElementById('tsPengganti');

    const optionsHtml = '<option value="">-- Pilih Anggota --</option>' + 
        MASTER_MEMBERS.slice().sort().map(m => `<option value="${esc(m)}">${esc(m)}</option>`).join('');

    if (kasSelect) kasSelect.innerHTML = optionsHtml;
    if (cutiSelect) cutiSelect.innerHTML = optionsHtml;
    if (editQuotaSelect) editQuotaSelect.innerHTML = optionsHtml;
    if (tsPemohonSelect) tsPemohonSelect.innerHTML = optionsHtml;
    if (tsPenggantiSelect) tsPenggantiSelect.innerHTML = optionsHtml;
}

function setDefaultDates() {
    const t = todayStr();
    ['kasTanggal', 'expTanggal', 'invTglMasuk', 'cutiTglMulai', 'cutiTglSelesai', 'tsTglPemohon'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = t;
    });
    calculateDurasiCuti();
    setJadwalBulanIni();
}
