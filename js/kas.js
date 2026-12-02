// Pemasukan kas dan pengeluaran.

function calculateTotalKas() {
    const months = parseInt(document.getElementById('kasJumlahBulan')?.value || 1);
    const nominal = parseInt(document.getElementById('kasNominalPerBulan')?.value || 10000);
    const total = months * nominal;
    setTxt('kasTotalCalculated', formatRupiah(total));
}

function handleSaveKas(e) {
    e.preventDefault();
    if (!appState.isAdminLoggedIn) return showToast('Akses Ditolak!', 'error');

    const tanggal = document.getElementById('kasTanggal').value;
    const nama = document.getElementById('kasNamaAnggota').value;
    const jumlahBulan = parseInt(document.getElementById('kasJumlahBulan').value);
    const nominalPerBulan = parseInt(document.getElementById('kasNominalPerBulan').value);
    const total = jumlahBulan * nominalPerBulan;
    const catatan = document.getElementById('kasCatatan').value.trim();

    if (!nama) return showToast('Pilih nama anggota!', 'error');

    const payload = { tanggal, nama, jumlahBulan, nominalPerBulan, total, catatan };

    database.ref('kas').push(payload).then(() => {
        sendToGoogleSheets({ type: 'KAS', ...payload });
        showToast('Pembayaran kas berhasil disimpan!', 'success');
        document.getElementById('formInputKas').reset();
        setDefaultDates();
        calculateTotalKas();
    }).catch(() => showToast('Gagal menyimpan data kas', 'error'));
}

function renderKasTable() {
    const tbody = document.getElementById('kasTableBody');
    if (!tbody) return;

    const q = (document.getElementById('searchKas')?.value || '').toLowerCase();
    const filterMonth = document.getElementById('filterKasMonth')?.value || '';

    const filtered = appState.kasEntries.filter(item => 
        (!filterMonth || mk(item.tanggal) === filterMonth) &&
        (item.nama || '').toLowerCase().includes(q)
    ).sort((a,b) => String(b.tanggal).localeCompare(String(a.tanggal)));

    setTxt('kasFilterTotal', formatRupiah(sumBy(filtered, 'total')));

    if (!filtered.length) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center py-6 text-slate-400">Tidak ada transaksi kas.</td></tr>`;
        return;
    }

    tbody.innerHTML = filtered.map(item => `
        <tr class="hover:bg-slate-50 transition">
            <td class="p-3 whitespace-nowrap text-slate-500">${item.tanggal}</td>
            <td class="p-3 font-bold text-slate-800">${esc(item.nama)}</td>
            <td class="p-3 font-medium">${item.jumlahBulan} Bulan</td>
            <td class="p-3 font-bold text-blue-600">${formatRupiah(item.total)}</td>
            <td class="p-3 text-slate-500 truncate max-w-xs">${esc(item.catatan || '-')}</td>
            <td class="p-3 text-center whitespace-nowrap">${deleteButton('kas', item.id)}</td>
        </tr>
    `).join('');
}

function handleSavePengeluaran(e) {
    e.preventDefault();
    if (!appState.isAdminLoggedIn) return showToast('Akses Ditolak!', 'error');

    const tanggal = document.getElementById('expTanggal').value;
    const judul = document.getElementById('expJudul').value.trim();
    const kategori = document.getElementById('expKategori').value;
    const nominal = parseInt(document.getElementById('expNominal').value);
    const catatan = document.getElementById('expCatatan').value.trim();

    const payload = { tanggal, judul, kategori, nominal, catatan };

    database.ref('pengeluaran').push(payload).then(() => {
        sendToGoogleSheets({ type: 'PENGELUARAN', ...payload });
        showToast('Pengeluaran berhasil dicatat!', 'success');
        document.getElementById('formInputPengeluaran').reset();
        setDefaultDates();
    }).catch(() => showToast('Gagal menyimpan pengeluaran', 'error'));
}

function renderPengeluaranTable() {
    const tbody = document.getElementById('expTableBody');
    if (!tbody) return;

    const q = (document.getElementById('searchPengeluaran')?.value || '').toLowerCase();
    const filterMonth = document.getElementById('filterExpMonth')?.value || '';

    const filtered = appState.pengeluaranEntries.filter(item => 
        (!filterMonth || mk(item.tanggal) === filterMonth) &&
        ((item.judul || '').toLowerCase().includes(q) || (item.kategori || '').toLowerCase().includes(q))
    ).sort((a,b) => String(b.tanggal).localeCompare(String(a.tanggal)));

    setTxt('expFilterTotal', formatRupiah(sumBy(filtered, 'nominal')));

    if (!filtered.length) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center py-6 text-slate-400">Tidak ada pengeluaran.</td></tr>`;
        return;
    }

    tbody.innerHTML = filtered.map(item => `
        <tr class="hover:bg-slate-50 transition">
            <td class="p-3 whitespace-nowrap text-slate-500">${item.tanggal}</td>
            <td class="p-3 font-bold text-slate-800">${esc(item.judul)}</td>
            <td class="p-3 font-medium"><span class="px-2 py-0.5 rounded-full bg-slate-100 border text-[10px] text-slate-600">${esc(item.kategori)}</span></td>
            <td class="p-3 font-bold text-orange-600">${formatRupiah(item.nominal)}</td>
            <td class="p-3 text-slate-500 truncate max-w-xs">${esc(item.catatan || '-')}</td>
            <td class="p-3 text-center whitespace-nowrap">${deleteButton('pengeluaran', item.id)}</td>
        </tr>
    `).join('');
}
