// Ubah jadwal langsung dari tabel (Admin, SPV, SUPERADMIN).
//
// /jadwal_manual/{YYYY-MM-DD}/{idAnggota} = 'P' | 'S' | 'M' | 'X'
// Menggantikan jadwal khusus dan pola otomatis di tanggal itu. "Otomatis"
// menghapus datanya. Cuti dan tukar shift yang sudah di-ACC tetap didahulukan.

const PILIHAN_SHIFT = { P: 'Pagi', S: 'Sore', M: 'Malam', X: 'Libur' };

function canEditJadwal() {
    return appState.isAdminLoggedIn && membersFromDatabase;
}

function closeJadwalMenu() {
    document.getElementById('jadwalMenu')?.remove();
}

function openJadwalMenu(btn) {
    closeJadwalMenu();
    const member = MEMBERS.find(m => m.id === btn.dataset.id);
    if (!canEditJadwal() || !member) return;
    const tanggal = btn.dataset.tgl;
    const manual = getManualShift(member, tanggal);
    const [y, m, d] = tanggal.split('-').map(Number);

    const item = (kode, label, aktif) => `<button type="button" role="menuitem" data-kode="${kode}" class="w-full text-left px-3 py-2 rounded-lg hover:bg-blue-50 focus:bg-blue-50 outline-none ${aktif ? 'bg-blue-100 text-blue-700' : 'text-slate-700'}">${label}</button>`;
    const menu = document.createElement('div');
    menu.id = 'jadwalMenu';
    menu.setAttribute('role', 'menu');
    menu.className = 'fixed z-50 w-48 bg-white border border-slate-300 rounded-xl shadow-xl p-1.5 text-xs font-bold';
    menu.innerHTML = `<p class="px-3 py-1.5 text-[11px] text-slate-500">${esc(member.nama)}<br>${d} ${MONTHS_ID[m - 1]} ${y}</p>`
        + Object.entries(PILIHAN_SHIFT).map(([kode, label]) => item(kode, `${kode} - ${label}`, manual === kode)).join('')
        + item('', `Otomatis (${getAutoShift(member.nama, tanggal)})`, !manual);
    menu.addEventListener('click', e => {
        const pilihan = e.target.closest('[data-kode]');
        if (!pilihan) return;
        closeJadwalMenu();
        saveJadwalManual(member, tanggal, pilihan.dataset.kode);
    });
    document.body.appendChild(menu);

    // Tampil di bawah sel; pindah ke atas atau geser bila keluar layar.
    const r = btn.getBoundingClientRect();
    const top = r.bottom + menu.offsetHeight + 8 > window.innerHeight ? r.top - menu.offsetHeight - 4 : r.bottom + 4;
    menu.style.top = `${Math.max(8, top)}px`;
    menu.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - menu.offsetWidth - 8))}px`;
    menu.querySelector('[data-kode]').focus({ preventScroll: true });
}

function saveJadwalManual(member, tanggal, kode) {
    if (!canEditJadwal()) return showToast('Akses Ditolak!', 'error');
    if (kode && !PILIHAN_SHIFT[kode]) return;
    return database.ref(`jadwal_manual/${tanggal}/${member.id}`).set(kode || null)
        .then(() => showToast(`Jadwal ${member.nama} disimpan.`, 'success'))
        .catch(err => showWriteError(err, 'Gagal menyimpan jadwal.'));
}

document.addEventListener('click', e => {
    const btn = e.target.closest('#jadwalTbody button[data-tgl]');
    if (btn) openJadwalMenu(btn);
    else if (!e.target.closest('#jadwalMenu')) closeJadwalMenu();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeJadwalMenu(); });
document.addEventListener('scroll', closeJadwalMenu, true);
window.addEventListener('resize', closeJadwalMenu);
