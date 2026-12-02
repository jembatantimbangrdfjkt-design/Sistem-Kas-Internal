// Import akun lama dari file backup JSON (Firebase Console -> Export JSON).
//
// Struktur akun lama di node /users: { names: [...], display, password, role, active }.
// Password lama TIDAK dipakai (sudah bocor). Semua akun dibuat dengan password
// default dan wajib ganti password saat login pertama.

let importRows = [];

const IMPORT_OTHER_PREFIX = '__lainnya__:';

// Ambil daftar akun lama dari isi file: backup penuh ({ users: ... }) atau node users saja.
function extractLegacyUsers(data) {
    const looksLikeUser = u => u && typeof u === 'object' && (u.display || Array.isArray(u.names));
    const node = data && data.users !== undefined ? data.users : data;
    const list = Array.isArray(node) ? node : Object.values(node || {});
    return list.filter(looksLikeUser);
}

function cleanLegacyName(display) {
    return String(display || '').replace(/\s*\((SPV|ADMIN|PIC)[^)]*\)\s*$/i, '').trim();
}

// Cocokkan akun lama ke nama di daftar anggota (lewat nama tampilan atau alias).
function matchMemberName(user) {
    const candidates = [cleanLegacyName(user.display), ...(Array.isArray(user.names) ? user.names : [])]
        .map(s => String(s).trim().toLowerCase()).filter(Boolean);
    return MASTER_MEMBERS.find(m => candidates.includes(m.toLowerCase())) || null;
}

// Usulan username: alias terpendek yang sudah valid, atau kata pertama nama.
function suggestUsername(user) {
    const aliases = (Array.isArray(user.names) ? user.names : [])
        .map(s => String(s).trim().toLowerCase())
        .filter(s => USERNAME_PATTERN.test(s))
        .sort((a, b) => a.length - b.length);
    if (aliases.length) return aliases[0];
    const first = cleanLegacyName(user.display).toLowerCase().split(/\s+/)[0] || '';
    return first.replace(/[^a-z0-9_-]/g, '');
}

function handleImportFile(event) {
    const file = event.target.files && event.target.files[0];
    event.target.value = '';
    if (!file) return;
    if (!isSuperAdmin()) return showToast('Hanya SUPERADMIN.', 'error');
    setTxt('importFileName', file.name);

    const reader = new FileReader();
    reader.onload = () => {
        let data;
        try { data = JSON.parse(reader.result); }
        catch (e) { return showToast('File bukan JSON yang valid.', 'error'); }

        const users = extractLegacyUsers(data);
        if (!users.length) {
            document.getElementById('importPreview')?.classList.add('hidden');
            return showToast('Tidak ditemukan data akun (node "users") di file ini.', 'error');
        }
        importRows = users.map(u => {
            const member = matchMemberName(u);
            const role = ASSIGNABLE_ROLES.includes(u.role) ? u.role : 'ADMIN';
            return {
                display: u.display || (u.names || [])[0] || '-',
                nama: member || IMPORT_OTHER_PREFIX + cleanLegacyName(u.display),
                username: suggestUsername(u),
                role,
                legacyRole: u.role || '-',
                legacyActive: u.active !== false,
                status: null
            };
        });
        renderImportTable();
        document.getElementById('importPreview')?.classList.remove('hidden');
        setTxt('importProgress', `${importRows.length} akun ditemukan. Periksa lalu klik Import.`);
    };
    reader.onerror = () => showToast('Gagal membaca file.', 'error');
    reader.readAsText(file);
}

function importRowAccount(row) {
    const isOther = row.nama.startsWith(IMPORT_OTHER_PREFIX);
    return {
        nama: isOther ? row.nama.slice(IMPORT_OTHER_PREFIX.length).trim() : row.nama,
        username: String(row.username || '').trim().toLowerCase(),
        role: row.role,
        isOther
    };
}

// Akun yang sudah ada (nama atau username sama) tidak diimpor ulang.
function importRowExisting(row) {
    const acc = importRowAccount(row);
    const roles = Object.values(appState.roles || {}).filter(Boolean);
    return roles.some(r => r.nama === acc.nama) || roles.some(r => r.username === acc.username) ||
        !!(appState.usernames || {})[acc.username] || acc.username === appState.username;
}

function renderImportTable() {
    const tbody = document.getElementById('importTableBody');
    if (!tbody) return;
    tbody.innerHTML = importRows.map((row, i) => {
        const exists = importRowExisting(row);
        if (row.checked === undefined) row.checked = !exists && row.legacyActive;
        const otherLabel = row.nama.startsWith(IMPORT_OTHER_PREFIX) ? row.nama.slice(IMPORT_OTHER_PREFIX.length) : cleanLegacyName(row.display);
        const options = MASTER_MEMBERS.slice().sort()
            .map(m => `<option value="${esc(m)}"${row.nama === m ? ' selected' : ''}>${esc(m)}</option>`).join('') +
            `<option value="${esc(IMPORT_OTHER_PREFIX + otherLabel)}"${row.nama.startsWith(IMPORT_OTHER_PREFIX) ? ' selected' : ''}>Lainnya: ${esc(otherLabel)}</option>`;
        const roleOptions = ASSIGNABLE_ROLES.map(r => `<option value="${r}"${row.role === r ? ' selected' : ''}>${r}</option>`).join('');

        let note = row.status || '';
        if (!note) {
            const parts = [];
            if (exists) parts.push('<span class="text-slate-500">Sudah punya akun</span>');
            if (!row.legacyActive) parts.push('<span class="text-amber-700">Nonaktif di data lama</span>');
            parts.push(`<span class="text-slate-400">peran lama: ${esc(row.legacyRole)}</span>`);
            note = parts.join('<br>');
        }
        const dis = row.done ? ' disabled' : '';
        return `<tr>
            <td class="p-3"><input type="checkbox" ${row.checked ? 'checked' : ''}${dis} onchange="importRows[${i}].checked = this.checked"></td>
            <td class="p-3 font-semibold">${esc(row.display)}</td>
            <td class="p-3"><select${dis} onchange="importRows[${i}].nama = this.value" class="w-full text-xs border border-slate-300 rounded-lg px-2 py-1.5 bg-white">${options}</select></td>
            <td class="p-3"><input${dis} value="${esc(row.username)}" oninput="importRows[${i}].username = this.value" maxlength="30" autocapitalize="none" spellcheck="false" class="w-full text-xs border border-slate-300 rounded-lg px-2 py-1.5"></td>
            <td class="p-3"><select${dis} onchange="importRows[${i}].role = this.value" class="w-full text-xs border border-slate-300 rounded-lg px-2 py-1.5 bg-white">${roleOptions}</select></td>
            <td class="p-3 text-[11px] leading-snug">${note}</td>
        </tr>`;
    }).join('');
}

async function executeImport() {
    if (!isSuperAdmin()) return showToast('Hanya SUPERADMIN.', 'error');
    if (!appState.defaultPassword) return showToast('Atur password default dulu (di bagian Manajemen Akun).', 'error');
    const selected = importRows.filter(r => r.checked && !r.done);
    if (!selected.length) return showToast('Tidak ada akun yang dicentang.', 'info');

    // Validasi semua dulu supaya tidak berhenti di tengah jalan.
    const reserved = { usernames: new Set(), names: new Set() };
    for (const row of selected) {
        const acc = importRowAccount(row);
        acc.username = acc.username.trim().toLowerCase();
        const problem = validateNewAccount(acc, reserved);
        if (problem) {
            showToast(`${row.display}: ${problem}`, 'error');
            return;
        }
        reserved.usernames.add(acc.username);
        reserved.names.add(acc.nama);
    }
    if (!confirm(`Import ${selected.length} akun dengan password default?`)) return;

    const btn = document.getElementById('importExecuteBtn');
    if (btn) btn.disabled = true;
    let ok = 0, fail = 0;
    // Satu per satu, supaya tidak kena batas percobaan Firebase Auth.
    for (const [n, row] of selected.entries()) {
        setTxt('importProgress', `Mengimpor ${n + 1} dari ${selected.length}: ${row.display}...`);
        const acc = importRowAccount(row);
        try {
            await createAccount(acc, { importedFrom: 'backup' });
            row.done = true;
            row.checked = false;
            row.status = `<span class="text-emerald-700 font-bold">Berhasil</span> &middot; login: ${esc(acc.username)}`;
            ok++;
        } catch (err) {
            row.status = `<span class="text-rose-700 font-bold">Gagal:</span> ${esc(err.message)}`;
            fail++;
        }
        renderImportTable();
    }
    if (btn) btn.disabled = false;
    setTxt('importProgress', `Selesai: ${ok} berhasil, ${fail} gagal. Semua akun hasil import wajib ganti password saat login pertama.`);
    showToast(`Import selesai: ${ok} berhasil, ${fail} gagal.`, fail ? 'error' : 'success');
}
