// Listener Firebase Realtime Database.

function startRealtimeListeners() {
    database.ref('users').on('value', snapshot => {
        if (snapshot.exists()) {
            appState.users = snapshot.val();
            renderStorage();
        } else {
            appState.users = DEFAULT_ADMIN_ACCOUNTS;
            database.ref('users').set(DEFAULT_ADMIN_ACCOUNTS);
        }
        if (appState.activeTab === 'profil' && isUserRafi()) renderAccountManagement();
    });

    database.ref('seragam').on('value', snapshot => {
        appState.seragamData = snapshot.val() || null;
        renderSeragam();
        renderStorage();
    });

    database.ref('settings').on('value', snapshot => {
        const settings = snapshot.val() || {};
        appState.iuranPerBulan = Number(settings.iuranPerBulan) || 10000;
        appState.saldoAwal = Number(settings.saldoAwal) || 0;
        appState.targetMonth = Number(settings.targetMonth) || 8;

        const iuranElem = document.getElementById('settingIuranPerBulan');
        const monthSelect = document.getElementById('selectedKasMonth');
        if (iuranElem) iuranElem.value = appState.iuranPerBulan;
        if (monthSelect) monthSelect.value = appState.targetMonth;

        renderDashboard();
        renderLaporan();
    });

    database.ref('customCutiQuota').on('value', snapshot => {
        appState.customCutiQuota = snapshot.val() || {};
        renderRekapCutiGrid();
        renderStorage();
        onCutiMemberChange();
    });

    database.ref('kas').on('value', snapshot => {
        const data = snapshot.val() || {};
        appState.kasEntries = Object.entries(data).map(([id, item]) => ({ id, ...item, tanggal: normalizeDateOnly(item.tanggal) }));
        renderDashboard();
        renderKasTable();
        renderLaporan();
    });

    database.ref('pengeluaran').on('value', snapshot => {
        const data = snapshot.val() || {};
        appState.pengeluaranEntries = Object.entries(data).map(([id, item]) => ({ id, ...item, tanggal: normalizeDateOnly(item.tanggal) }));
        renderDashboard();
        renderPengeluaranTable();
        renderLaporan();
    });

    database.ref('inventaris').on('value', snapshot => {
        const data = snapshot.val() || {};
        appState.inventarisEntries = Object.entries(data).map(([id, item]) => normalizeInvItem(id, item));
        renderDashboard();
        renderInventarisTable();
    });

    database.ref('rekap_cuti').on('value', snapshot => {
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

    database.ref('jadwal_cuti').on('value', snapshot => {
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

    database.ref('cuti').on('value', snapshot => {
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
        const arsipUpdates = {};
        appState.cutiEntries
            .filter(item => item.status === 'APPROVED' && item.nama && item.tglMulai && item.tglSelesai)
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

    database.ref('tukar_shift').on('value', snapshot => {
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
