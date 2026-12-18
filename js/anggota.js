// Daftar anggota: dibaca dari /members (semua orang boleh membaca),
// dikelola SUPERADMIN di menu Pengaturan -> Anggota.
//
// /members/{id} = { nama, aktif, urutan, pola, offset }
//   pola  : 'ROTASI' (siklus 8 hari P-P-S-S-M-M-X-X), 'KANTOR' (Sen–Jum pagi), 'TANPA' (tidak ada di jadwal shift)
//   offset: posisi awal di siklus untuk pola ROTASI (grup)
//
// Nama tidak bisa diganti setelah dibuat: data kas, cuti, dan tukar shift
// tersambung ke anggota lewat nama.

const SHIFT_GROUPS = [
    { label: 'Grup A', offset: 7 },
    { label: 'Grup B', offset: 1 },
    { label: 'Grup C', offset: 3 },
    { label: 'Grup D', offset: 5 }
];
const MEMBER_PATTERNS = { ROTASI: 'Rotasi shift', KANTOR: 'Kantor (Sen–Jum pagi)', TANPA: 'Tanpa jadwal shift' };

let membersFromDatabase = false;

function buildDefaultMembers() {
    return DEFAULT_MEMBER_ORDER.map((nama, i) => {
        const offset = DEFAULT_SHIFT_OFFSETS[nama];
        return {
            id: `default_${i}`,
            nama,
            aktif: true,
            urutan: i + 1,
            pola: offset === undefined ? 'KANTOR' : 'ROTASI',
            offset: offset === undefined ? null : offset
        };
    });
}

// Pasang daftar anggota baru. raw = isi /members (null = belum dipindah ke database).
function applyMembers(raw) {
    membersFromDatabase = !!raw && Object.keys(raw).length > 0;
    const list = membersFromDatabase
        ? Object.entries(raw).map(([id, m]) => ({ id, ...m }))
        : buildDefaultMembers();
    MEMBERS = list
        .filter(m => m && m.nama)
        .sort((a, b) => (Number(a.urutan) || 0) - (Number(b.urutan) || 0) || String(a.nama).localeCompare(String(b.nama)));
    MASTER_MEMBERS = MEMBERS.filter(m => m.aktif !== false && !isExcludedMember(m.nama)).map(m => m.nama);
    ORDERED_JADWAL_MEMBERS = MASTER_MEMBERS.slice();
}

// Cari data anggota (termasuk yang nonaktif, supaya riwayat lama tetap terbaca).
function getMemberRecord(nama) {
    return MEMBERS.find(m => m.nama === nama) || null;
}

// Gambar ulang semua bagian yang memakai daftar anggota.
function onMembersChanged() {
    populateMemberDropdown();
    applyMemberLock();
    renderDashboard();
    renderRekapCutiGrid();
    renderLaporan();
    if (appState.activeTab === 'jadwal') renderJadwalTable();
    if (appState.activeTab === 'pengaturan') { renderMemberManagement(); renderAccountManagement(); }
}

applyMembers(null);

// ================= HALAMAN KELOLA ANGGOTA (SUPERADMIN) =================

function memberPatternLabel(m) {
    if (m.pola === 'ROTASI') {
        const g = SHIFT_GROUPS.find(x => x.offset === Number(m.offset));
        return g ? g.label : `Rotasi (offset ${m.offset})`;
    }
    return MEMBER_PATTERNS[m.pola] || '-';
}

// Pilihan pola: Grup A–D, Kantor, Tanpa jadwal. value = "ROTASI:7", "KANTOR", ...
function memberPatternOptions(selected) {
    const groupMembers = offset => MEMBERS.filter(m => m.aktif !== false && m.pola === 'ROTASI' && Number(m.offset) === offset).map(m => m.nama.split(' ')[0]);
    const today = todayStr();
    const opts = SHIFT_GROUPS.map(g => {
        const value = `ROTASI:${g.offset}`;
        const idx = ((g.offset + getDaysDiffUTC(SHIFT_ANCHOR_DATE, today)) % 8 + 8) % 8;
        const who = groupMembers(g.offset);
        const hint = `hari ini ${SHIFT_CYCLE[idx]}${who.length ? ' · ' + who.slice(0, 3).join(', ') + (who.length > 3 ? ', …' : '') : ''}`;
        return `<option value="${value}"${selected === value ? ' selected' : ''}>${g.label} (${esc(hint)})</option>`;
    });
    opts.push(`<option value="KANTOR"${selected === 'KANTOR' ? ' selected' : ''}>${MEMBER_PATTERNS.KANTOR}</option>`);
    opts.push(`<option value="TANPA"${selected === 'TANPA' ? ' selected' : ''}>${MEMBER_PATTERNS.TANPA}</option>`);
    return opts.join('');
}

function parsePatternValue(value) {
    if (String(value).startsWith('ROTASI:')) return { pola: 'ROTASI', offset: Number(value.split(':')[1]) };
    return { pola: value === 'KANTOR' ? 'KANTOR' : 'TANPA', offset: null };
}

function memberPatternValue(m) {
    return m.pola === 'ROTASI' ? `ROTASI:${m.offset}` : (m.pola || 'TANPA');
}

function renderMemberManagement() {
    if (!isSuperAdmin()) return;
    const tbody = document.getElementById('memberTableBody');
    if (!tbody) return;

    document.getElementById('memberMigrateBox')?.classList.toggle('hidden', membersFromDatabase);
    document.getElementById('formAddMember')?.classList.toggle('hidden', !membersFromDatabase);
    const addPattern = document.getElementById('newMemberPattern');
    if (addPattern) addPattern.innerHTML = memberPatternOptions(addPattern.value || 'ROTASI:7');

    const accountNames = new Set(Object.values(appState.roles || {}).filter(Boolean).map(r => r.nama));
    const today = todayStr();
    const activeCount = MEMBERS.filter(m => m.aktif !== false).length;
    setTxt('memberCountText', `${activeCount} aktif, ${MEMBERS.length - activeCount} nonaktif`);

    tbody.innerHTML = MEMBERS.map((m, i) => {
        const id = esc(m.id);
        const active = m.aktif !== false;
        const editable = membersFromDatabase;
        const shiftToday = active ? getBaseShift(m.nama, today) : '-';
        const moveBtns = editable ? `
            <button type="button" onclick="moveMember('${id}', -1)" ${i === 0 ? 'disabled' : ''} title="Naik" class="p-1 text-slate-500 hover:text-slate-800 disabled:opacity-30"><i class="fa-solid fa-arrow-up"></i></button>
            <button type="button" onclick="moveMember('${id}', 1)" ${i === MEMBERS.length - 1 ? 'disabled' : ''} title="Turun" class="p-1 text-slate-500 hover:text-slate-800 disabled:opacity-30"><i class="fa-solid fa-arrow-down"></i></button>` : '';
        const pattern = editable
            ? `<select onchange="updateMemberPattern('${id}', this.value)" class="w-full text-xs border border-slate-300 rounded-lg px-2 py-1.5 bg-white">${memberPatternOptions(memberPatternValue(m))}</select>`
            : esc(memberPatternLabel(m));
        const status = active
            ? '<span class="px-2 py-1 rounded-full bg-emerald-100 text-emerald-700 font-bold">Aktif</span>'
            : '<span class="px-2 py-1 rounded-full bg-slate-200 text-slate-600 font-bold">Nonaktif</span>';
        const action = !editable ? '' : active
            ? `<button type="button" onclick="setMemberActive('${id}', false)" class="px-2.5 py-1.5 rounded-lg bg-amber-100 text-amber-800 font-bold hover:bg-amber-200">Nonaktifkan</button>`
            : `<button type="button" onclick="setMemberActive('${id}', true)" class="px-2.5 py-1.5 rounded-lg bg-emerald-100 text-emerald-800 font-bold hover:bg-emerald-200">Aktifkan</button>`;
        return `<tr class="${active ? '' : 'opacity-60'}">
            <td class="p-3 whitespace-nowrap text-slate-400">${i + 1} ${moveBtns}</td>
            <td class="p-3 font-semibold">${esc(m.nama)}</td>
            <td class="p-3 min-w-[220px]">${pattern}</td>
            <td class="p-3 text-center font-bold">${esc(shiftToday)}</td>
            <td class="p-3 text-center">${accountNames.has(m.nama) ? '<i class="fa-solid fa-circle-check text-emerald-600" title="Sudah punya akun"></i>' : '<span class="text-slate-300">-</span>'}</td>
            <td class="p-3">${status}</td>
            <td class="p-3 text-center whitespace-nowrap">${action}</td>
        </tr>`;
    }).join('');
}

// Simpan daftar bawaan dari kode ke /members (sekali saja).
function migrateMembersToDatabase() {
    if (!isSuperAdmin()) return showToast('Hanya SUPERADMIN.', 'error');
    if (membersFromDatabase) return showToast('Daftar anggota sudah ada di database.', 'info');
    if (!confirm(`Simpan ${MEMBERS.length} anggota bawaan ke database? Setelah ini daftar anggota dikelola dari halaman ini.`)) return;
    const updates = {};
    MEMBERS.forEach((m, i) => {
        const key = database.ref('members').push().key;
        updates[`members/${key}`] = { nama: m.nama, aktif: true, urutan: i + 1, pola: m.pola, offset: m.pola === 'ROTASI' ? m.offset : null };
    });
    database.ref().update(updates)
        .then(() => showToast('Daftar anggota sudah dipindah ke database.', 'success'))
        .catch(err => showWriteError(err, 'Gagal memindahkan daftar anggota.'));
}

function handleAddMember(e) {
    if (e) e.preventDefault();
    if (!isSuperAdmin()) return showToast('Hanya SUPERADMIN.', 'error');
    if (!membersFromDatabase) return showToast('Pindahkan daftar anggota ke database dulu.', 'error');

    const nama = document.getElementById('newMemberName').value.trim().replace(/\s+/g, ' ');
    const { pola, offset } = parsePatternValue(document.getElementById('newMemberPattern').value);
    if (nama.length < 2) return showToast('Nama minimal 2 karakter.', 'error');
    if (/[.#$\[\]\/]/.test(nama)) return showToast('Nama tidak boleh memuat . # $ [ ] /', 'error');
    const clash = MEMBERS.find(m => m.nama.toLowerCase() === nama.toLowerCase());
    if (clash) return showToast(clash.aktif === false ? `${clash.nama} sudah ada (nonaktif). Aktifkan saja.` : `${clash.nama} sudah ada di daftar.`, 'error');
    if (!confirm(`Tambah anggota "${nama}"?\n\nNama tidak bisa diubah setelah disimpan, jadi pastikan ejaannya benar.`)) return;

    const urutan = MEMBERS.reduce((max, m) => Math.max(max, Number(m.urutan) || 0), 0) + 1;
    database.ref('members').push({ nama, aktif: true, urutan, pola, offset: pola === 'ROTASI' ? offset : null })
        .then(() => {
            document.getElementById('formAddMember').reset();
            showToast(`${nama} ditambahkan.`, 'success');
        })
        .catch(err => showWriteError(err, 'Gagal menambah anggota.'));
}

function updateMemberPattern(id, value) {
    if (!isSuperAdmin()) return;
    const m = MEMBERS.find(x => x.id === id);
    if (!m) return;
    const { pola, offset } = parsePatternValue(value);
    database.ref(`members/${id}`).update({ pola, offset: pola === 'ROTASI' ? offset : null })
        .then(() => showToast(`Pola shift ${m.nama} diubah ke ${memberPatternLabel({ pola, offset })}.`, 'success'))
        .catch(err => showWriteError(err, 'Gagal mengubah pola shift.'));
}

function setMemberActive(id, active) {
    if (!isSuperAdmin()) return;
    const m = MEMBERS.find(x => x.id === id);
    if (!m) return;
    const msg = active
        ? `Aktifkan kembali ${m.nama}?`
        : `Nonaktifkan ${m.nama}?\n\nNama tidak muncul lagi di pilihan kas, cuti, jadwal, dan daftar belum bayar. Riwayat lama tetap tersimpan. Akun loginnya (kalau ada) tidak ikut dinonaktifkan.`;
    if (!confirm(msg)) return;
    database.ref(`members/${id}/aktif`).set(!!active)
        .then(() => showToast(`${m.nama} ${active ? 'diaktifkan' : 'dinonaktifkan'}.`, 'success'))
        .catch(err => showWriteError(err, 'Gagal mengubah status anggota.'));
}

function moveMember(id, dir) {
    if (!isSuperAdmin()) return;
    const i = MEMBERS.findIndex(x => x.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= MEMBERS.length) return;
    // Tulis ulang urutan semua anggota supaya rapi (1..n).
    const order = MEMBERS.map(m => m.id);
    [order[i], order[j]] = [order[j], order[i]];
    const updates = {};
    order.forEach((mid, idx) => { updates[`members/${mid}/urutan`] = idx + 1; });
    database.ref().update(updates).catch(err => showWriteError(err, 'Gagal mengubah urutan.'));
}
