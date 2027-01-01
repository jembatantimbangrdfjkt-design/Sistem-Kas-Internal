// Listener Firebase Realtime Database.
// Dimulai oleh js/auth.js (juga untuk tamu) dan diulang saat peran berubah.

let activeListeners = [];

function listen(path, onValue) {
    const ref = database.ref(path);
    ref.on('value', onValue, err => console.warn(`Tidak bisa membaca /${path}:`, err && err.message));
    activeListeners.push(ref);
}

function stopRealtimeListeners() {
    activeListeners.forEach(ref => ref.off());
    activeListeners = [];
}

// Data akun hanya untuk SUPERADMIN; dikosongkan saat peran berganti.
function clearAccountData() {
    Object.assign(appState, { roles: {}, usernames: {}, defaultPassword: null, notifSettings: null });
    notifDraft = null;
}

function startRealtimeListeners() {
    if (isSuperAdmin()) {
        listen('roles', snapshot => {
            appState.roles = snapshot.val() || {};
            if (appState.activeTab === 'pengaturan') renderAccountManagement();
        });
        listen('usernames', snapshot => {
            appState.usernames = snapshot.val() || {};
        });
        listen('admin/defaultPassword', snapshot => {
            appState.defaultPassword = snapshot.val() || null;
            if (appState.activeTab === 'pengaturan') renderAccountManagement();
        });
        listen('admin/notifikasi', snapshot => {
            appState.notifSettings = snapshot.val() || null;
            notifDraft = null; // ambil ulang dari database
            if (appState.activeTab === 'pengaturan') renderNotifSettings();
        });
    }

    listen('members', snapshot => {
        applyMembers(snapshot.val());
        onMembersChanged();
    });

    listen('notifRelay/url', snapshot => {
        appState.notifRelayUrl = snapshot.val() || null;
        notifDraft = null;
        if (appState.activeTab === 'pengaturan') renderNotifSettings();
    });

    listen('seragam', snapshot => {
        appState.seragamData = snapshot.val() || null;
        renderSeragam();
        renderStorage();
    });

    listen('settings', snapshot => {
        const settings = snapshot.val() || {};
        appState.iuranLama = Number(settings.iuranPerBulan) || DEFAULT_IURAN_LAMA;
        appState.iuranBaru = Number(settings.iuranBaru) || DEFAULT_IURAN_BARU;
        appState.saldoAwal = Number(settings.saldoAwal) || 0;
        appState.targetPeriod = /^\d{4}-\d{2}$/.test(settings.targetPeriod || '')
            ? settings.targetPeriod
            : legacyTargetToPeriod(settings.targetMonth);

        const iuranElem = document.getElementById('settingIuranPerBulan');
        if (iuranElem) iuranElem.value = appState.iuranBaru;
        renderIuranInfo();
        syncTargetPeriodPicker();

        renderDashboard();
        renderLaporan();
    });

    listen('customCutiQuota', snapshot => {
        appState.customCutiQuota = snapshot.val() || {};
        renderRekapCutiGrid();
        renderStorage();
        onCutiMemberChange();
    });

    listen('kas', snapshot => {
        const data = snapshot.val() || {};
        appState.kasEntries = Object.entries(data).map(([id, item]) => ({ id, ...item, tanggal: normalizeDateOnly(item.tanggal) }));
        renderDashboard();
        renderKasTable();
        renderLaporan();
    });

    listen('pengeluaran', snapshot => {
        const data = snapshot.val() || {};
        appState.pengeluaranEntries = Object.entries(data).map(([id, item]) => ({ id, ...item, tanggal: normalizeDateOnly(item.tanggal) }));
        renderDashboard();
        renderPengeluaranTable();
        renderLaporan();
    });

    listen('inventaris', snapshot => {
        const data = snapshot.val() || {};
        appState.inventarisEntries = Object.entries(data).map(([id, item]) => normalizeInvItem(id, item));
        renderDashboard();
        renderInventarisTable();
    });

    listen('rekap_cuti', snapshot => {
        const data = snapshot.val() || {};
        appState.rekapCutiEntries = [];
        Object.entries(data).forEach(([bulan, records]) => {
            Object.entries(records || {}).forEach(([id, item]) => {
                appState.rekapCutiEntries.push({ id, bulan, ...item });
            });
        });
        renderRekapCutiGrid();
        if (appState.activeTab === 'cuti') onCutiMemberChange();
        if (appState.activeTab === 'jadwal') renderJadwalTable();
    });

    listen('jadwal_cuti', snapshot => {
        const data = snapshot.val() || {};
        appState.jadwalCutiEntries = Object.entries(data).map(([id, item]) => ({
            id,
            ...item,
            nama: item.nama || '',
            tglMulai: normalizeDateOnly(item.tglMulai),
            tglSelesai: normalizeDateOnly(item.tglSelesai)
        }));
        // Simpan rekap per bulan, lalu bersihkan detail jadwal yang seluruh tanggalnya
        // sudah lewat. Rekap bulanan dan total pemakaian tetap dipertahankan.
        archiveAndPruneExpiredCuti(data);
        if (appState.activeTab === 'jadwal') renderJadwalTable();
    });

    listen('jadwal_manual', snapshot => {
        appState.jadwalManual = snapshot.val() || {};
        if (appState.activeTab === 'jadwal') renderJadwalTable();
    });

    listen('cuti', snapshot => {
        const data = snapshot.val() || {};
        appState.cutiEntries = Object.entries(data).map(([id, item]) => ({
            id,
            ...item,
            nama: item.nama || item.namaAnggota || item.pemohon || '',
            tglPengajuan: normalizeDateOnly(item.tglPengajuan || item.createdAt),
            tglMulai: normalizeDateOnly(item.tglMulai || item.mulai),
            tglSelesai: normalizeDateOnly(item.tglSelesai || item.selesai),
            status: String(item.status || 'PENDING').toUpperCase()
        }));

        // Migrasi otomatis: salin semua cuti yang sudah ACC ke arsip jadwal.
        // Arsip memakai ID yang sama, tetapi berada di node Firebase terpisah.
        // Hanya dijalankan oleh Admin/SPV/SUPERADMIN (anggota tidak punya izin tulis).
        const arsipUpdates = {};
        appState.cutiEntries
            .filter(item => appState.isAdminLoggedIn && item.status === 'APPROVED' && item.nama && item.tglMulai && item.tglSelesai)
            .forEach(item => {
                arsipUpdates[item.id] = {
                    nama: item.nama,
                    tglMulai: item.tglMulai,
                    tglSelesai: item.tglSelesai,
                    durasi: item.durasi || '',
                    tglDisetujui: item.tglProses || todayStr(),
                    disetujuiOleh: item.disetujuiOleh || 'SPV'
                };
            });
        if (Object.keys(arsipUpdates).length) {
            database.ref('jadwal_cuti').update(arsipUpdates)
                .catch(() => console.warn('Arsip jadwal cuti belum berhasil disinkronkan.'));
        }

        renderCutiTable();
        renderCutiDashboard();
        updatePendingCutiBadge();
        if(appState.activeTab === 'jadwal') renderJadwalTable();
    });

    listen('tukar_shift', snapshot => {
        const data = snapshot.val() || {};
        appState.tukarShiftEntries = Object.entries(data).map(([id, item]) => ({
            id,
            ...item,
            pemohon: item.pemohon || item.namaPemohon || item.nama || '',
            pengganti: item.pengganti || item.namaPengganti || item.ditukarDengan || '',
            tglPengajuan: normalizeDateOnly(item.tglPengajuan || item.createdAt),
            tglShiftPemohon: normalizeDateOnly(item.tglShiftPemohon || item.tanggalShiftPemohon),
            tglShiftPengganti: (item.tglShiftPengganti || item.tanggalShiftPengganti || '-') !== '-'
                ? normalizeDateOnly(item.tglShiftPengganti || item.tanggalShiftPengganti)
                : '-',
            status: String(item.status || 'PENDING').toUpperCase()
        }));
        renderTukarShiftTable();
        renderTukarShiftDashboard();
        updatePendingTukarBadge();
        if(appState.activeTab === 'jadwal') renderJadwalTable();
    });
}
