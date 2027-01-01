// Laporan, pengaturan iuran, saldo awal, dan reset data.

function renderLaporan() {
    const rekapTbody = document.getElementById('rekapAnggotaTable');
    const jurnalTbody = document.getElementById('jurnalTableBody');
    if (!rekapTbody || !jurnalTbody) return;

    setTxt('rekapTarifBadge', formatRupiah(appState.iuranBaru));

    const reqAmount = getRequiredAmount(appState.targetPeriod);

    rekapTbody.innerHTML = MASTER_MEMBERS.map((m, idx) => {
        const totalPaid = sumBy(appState.kasEntries.filter(e => e.nama === m), 'total');
        const monthsPaid = getPaidMonthsCount(totalPaid);
        const isLunas = totalPaid >= reqAmount;

        return `
        <tr class="hover:bg-slate-50 transition">
            <td class="p-2.5 border-r text-center text-slate-500 font-medium">${idx + 1}</td>
            <td class="p-2.5 border-r font-bold text-slate-800 text-left">${esc(m)}</td>
            <td class="p-2.5 font-extrabold text-blue-700">${formatRupiah(totalPaid)}</td>
            <td class="p-2.5 font-bold text-slate-700">${monthsPaid} Bulan</td>
            <td class="p-2.5">
                <span class="px-2.5 py-1 rounded-full text-[10px] font-bold ${isLunas ? 'bg-blue-100 text-blue-800 border border-blue-200' : 'bg-orange-100 text-orange-800 border border-orange-200'}">
                    ${isLunas ? 'LUNAS' : 'ADA TUNGGAKAN'}
                </span>
            </td>
        </tr>`;
    }).join('');

    const allTx = [
        ...appState.kasEntries.map(k => ({ tanggal: k.tanggal, jenis: 'Pemasukan', nama: k.nama, ket: k.catatan || `Kas ${k.jumlahBulan} Bulan`, nominal: k.total, isMasuk: true })),
        ...appState.pengeluaranEntries.map(e => ({ tanggal: e.tanggal, jenis: 'Pengeluaran', nama: e.judul, ket: `${e.kategori} - ${e.catatan || ''}`, nominal: e.nominal, isMasuk: false }))
    ].sort((a,b) => String(a.tanggal).localeCompare(String(b.tanggal)));

    if (!allTx.length) {
        jurnalTbody.innerHTML = `<tr><td colspan="5" class="text-center py-6 text-slate-400">Belum ada transaksi.</td></tr>`;
        setTxt('jurnalTotalSaldo', formatRupiah(appState.saldoAwal));
    } else {
        let runningSaldo = appState.saldoAwal;
        jurnalTbody.innerHTML = allTx.map(t => {
            if (t.isMasuk) runningSaldo += t.nominal;
            else runningSaldo -= t.nominal;

            return `
            <tr class="hover:bg-slate-50 transition">
                <td class="p-3 text-slate-500 whitespace-nowrap">${t.tanggal}</td>
                <td class="p-3"><span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${t.isMasuk ? 'bg-blue-100 text-blue-800' : 'bg-orange-100 text-orange-800'}">${t.jenis}</span></td>
                <td class="p-3 font-bold text-slate-800">${esc(t.nama)}</td>
                <td class="p-3 text-slate-500 truncate max-w-xs">${esc(t.ket)}</td>
                <td class="p-3 text-right font-extrabold ${t.isMasuk ? 'text-blue-600' : 'text-orange-600'}">
                    ${t.isMasuk ? '+' : '-'} ${formatRupiah(t.nominal)}
                </td>
            </tr>`;
        }).join('');
        setTxt('jurnalTotalSaldo', formatRupiah(runningSaldo));
    }
}

// ================= TARGET PELUNASAN (bulan + tahun) =================

// Isi pilihan tahun dan set dropdown sesuai appState.targetPeriod.
function syncTargetPeriodPicker() {
    const bulan = document.getElementById('kasTargetBulan');
    const tahun = document.getElementById('kasTargetTahun');
    if (!bulan || !tahun) return;
    const [ty, tm] = appState.targetPeriod.split('-').map(Number);
    const startYear = Number(KAS_START_PERIOD.slice(0, 4));
    const lastYear = Math.max(new Date().getFullYear() + 1, ty);
    const years = [];
    for (let y = startYear; y <= lastYear; y++) years.push(y);
    if (tahun.options.length !== years.length) {
        tahun.innerHTML = years.map(y => `<option value="${y}">${y}</option>`).join('');
    }
    bulan.value = tm;
    tahun.value = ty;
    const n = getRequiredMonthsCount(appState.targetPeriod);
    setTxt('kasTargetInfo', n > 0 ? `bulan ke-${n} kas` : `sebelum periode kas (${formatPeriod(KAS_START_PERIOD)})`);
}

function setTargetPeriod(period) {
    appState.targetPeriod = period;
    syncTargetPeriodPicker();
    if (appState.isAdminLoggedIn) {
        // targetMonth tetap ditulis supaya versi aplikasi lama masih bisa membaca.
        database.ref('settings').update({ targetPeriod: period, targetMonth: Number(period.slice(5, 7)) })
            .catch(err => showWriteError(err, 'Gagal menyimpan target bulan.'));
    }
    renderUnpaidMembers();
    renderLaporan();
}

function changeTargetPeriod() {
    const m = Number(document.getElementById('kasTargetBulan').value);
    const y = Number(document.getElementById('kasTargetTahun').value);
    setTargetPeriod(`${y}-${String(m).padStart(2, '0')}`);
}

function setTargetPeriodBulanIni() {
    setTargetPeriod(todayYM());
}

function renderIuranInfo() {
    setTxt('kasIuranInfo', `Sebelum ${formatPeriod(IURAN_BARU_PERIOD)}: ${formatRupiah(appState.iuranLama)}. Mulai ${formatPeriod(IURAN_BARU_PERIOD)}: ${formatRupiah(appState.iuranBaru)}.`);
}

// Hanya mengubah tarif mulai IURAN_BARU_PERIOD; tarif lama tidak disentuh.
function updateIuranSetting(val) {
    appState.iuranBaru = parseInt(val);
    renderIuranInfo();
    if(appState.isAdminLoggedIn) database.ref('settings/iuranBaru').set(appState.iuranBaru).catch(err => showWriteError(err, 'Gagal menyimpan iuran.'));
    renderUnpaidMembers();
    renderLaporan();
}

function openSaldoAwalModal() {
    if(!appState.isAdminLoggedIn) return showToast('Login Admin required', 'error');
    document.getElementById('inputSaldoAwal').value = appState.saldoAwal;
    toggleSaldoAwalModal(true);
}

function toggleSaldoAwalModal(show=true) {
    document.getElementById('saldoAwalModal')?.classList.toggle('hidden', !show);
}

function handleSaveSaldoAwal(e) {
    e.preventDefault();
    if(!appState.isAdminLoggedIn) return;
    const val = parseInt(document.getElementById('inputSaldoAwal').value) || 0;
    database.ref('settings/saldoAwal').set(val).then(() => {
        showToast('Saldo Awal diperbarui', 'success');
        toggleSaldoAwalModal(false);
    }).catch(err => showWriteError(err, 'Gagal menyimpan saldo awal.'));
}

function toggleResetModal(show=true) {
    if(!appState.isAdminLoggedIn) return showToast('Login Admin required', 'error');
    document.getElementById('resetModal')?.classList.toggle('hidden', !show);
}

function executeResetData(mode) {
    if(!appState.isAdminLoggedIn) return;
    if (mode === 'empty') {
        Promise.all([
            database.ref('kas').remove(),
            database.ref('pengeluaran').remove(),
            database.ref('settings/saldoAwal').set(0)
        ]).then(() => {
            showToast('Semua data kas berhasil dikosongkan', 'success');
            toggleResetModal(false);
        }).catch(err => showWriteError(err, 'Gagal mengosongkan data kas.'));
    }
}

function openResetUnpaidModal() {
    if(!appState.isAdminLoggedIn) return showToast('Login Admin required', 'error');
    toggleResetUnpaidModal(true);
}

function toggleResetUnpaidModal(show=true) {
    document.getElementById('resetUnpaidModal')?.classList.toggle('hidden', !show);
}

function executeResetUnpaid(mode) {
    if(!appState.isAdminLoggedIn) return;
    const reqMonths = getRequiredMonthsCount(appState.targetPeriod);
    const reqAmount = getRequiredAmount(appState.targetPeriod);

    if (mode === 'mark-all-paid') {
        const updates = {};
        MASTER_MEMBERS.forEach((m, idx) => {
            const totalPaid = sumBy(appState.kasEntries.filter(e => e.nama === m), 'total');
            if (totalPaid < reqAmount) {
                const diff = reqAmount - totalPaid;
                const months = reqMonths - getPaidMonthsCount(totalPaid);
                const key = database.ref('kas').push().key;
                updates[`kas/${key}`] = {
                    tanggal: todayStr(),
                    nama: m,
                    jumlahBulan: months,
                    nominalPerBulan: Math.round(diff / months), // rata-rata bila melewati dua tarif
                    total: diff,
                    catatan: `Pelunasan s/d ${formatPeriod(appState.targetPeriod)}`
                };
            }
        });
        if (Object.keys(updates).length > 0) {
            database.ref().update(updates).then(() => {
                showToast('Semua anggota ditandai lunas!', 'success');
                toggleResetUnpaidModal(false);
            }).catch(err => showWriteError(err, 'Gagal menandai lunas.'));
        } else {
            showToast('Semua anggota sudah lunas.', 'info');
            toggleResetUnpaidModal(false);
        }
    } else if (mode === 'clear-month-kas') {
        const targetYMStr = appState.targetPeriod;
        const toRemove = appState.kasEntries.filter(e => mk(e.tanggal) === targetYMStr);
        const updates = {};
        toRemove.forEach(e => { updates[`kas/${e.id}`] = null; });
        
        if (Object.keys(updates).length > 0) {
            database.ref().update(updates).then(() => {
                showToast('Catatan kas bulan target dibersihkan!', 'success');
                toggleResetUnpaidModal(false);
            }).catch(err => showWriteError(err, 'Gagal membersihkan catatan kas.'));
        } else {
            showToast('Tidak ada catatan kas pada bulan terpilih.', 'info');
            toggleResetUnpaidModal(false);
        }
    }
}
