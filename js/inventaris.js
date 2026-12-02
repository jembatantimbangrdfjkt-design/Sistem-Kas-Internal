// Inventaris: tambah, keluar, edit, ekspor, cetak.

function handleSaveInventaris(e) {
    e.preventDefault();
    if (!appState.isAdminLoggedIn) return showToast('Akses Ditolak!', 'error');

    const tanggalMasuk = document.getElementById('invTglMasuk').value;
    const nama = document.getElementById('invNama').value.trim();
    const qty = parseInt(document.getElementById('invQty').value);
    const satuan = document.getElementById('invSatuan').value;
    const tanggalKeluar = document.getElementById('invTglKeluar').value || '';

    const payload = { tanggalMasuk, nama, qty, satuan, tanggalKeluar, qtyKeluar: 0, logs: [] };

    database.ref('inventaris').push(payload).then(() => {
        showToast('Inventaris barang disimpan!', 'success');
        document.getElementById('formInputInventaris').reset();
        setDefaultDates();
    }).catch(() => showToast('Gagal menyimpan inventaris', 'error'));
}

function renderInventarisTable() {
    const tbody = document.getElementById('invTableBody');
    const stokBody = document.getElementById('invStokBody');
    if (!tbody) return;

    const q = (document.getElementById('searchInventaris')?.value || '').toLowerCase();
    const statusFilter = document.getElementById('filterInvStatus')?.value || '';

    const filtered = appState.inventarisEntries.filter(item => {
        const matchName = (item.nama || '').toLowerCase().includes(q);
        if (statusFilter === 'ada') return matchName && item.sisa > 0;
        if (statusFilter === 'keluar') return matchName && item.sisa === 0;
        return matchName;
    }).sort((a,b) => String(b.tanggalMasuk).localeCompare(String(a.tanggalMasuk)));

    setTxt('invFilterTotal', sumBy(filtered, 'qty'));

    if (!filtered.length) {
        tbody.innerHTML = `<tr><td colspan="8" class="text-center py-6 text-slate-400">Tidak ada inventaris.</td></tr>`;
    } else {
        tbody.innerHTML = filtered.map(item => `
            <tr class="hover:bg-slate-50 transition">
                <td class="p-3 text-slate-500 whitespace-nowrap">${item.tanggalMasuk}</td>
                <td class="p-3 font-bold text-slate-800">${esc(item.nama)}</td>
                <td class="p-3 font-semibold text-blue-600">${item.qty} ${esc(item.satuan)}</td>
                <td class="p-3 font-semibold text-orange-600">${item.qtyKeluar} ${esc(item.satuan)}</td>
                <td class="p-3 font-bold ${item.sisa > 0 ? 'text-emerald-600' : 'text-slate-400'}">${item.sisa} ${esc(item.satuan)}</td>
                <td class="p-3 text-slate-500 whitespace-nowrap">${item.tanggalKeluar || '-'}</td>
                <td class="p-3">
                    <span class="inline-flex whitespace-nowrap px-2 py-0.5 rounded-full text-[10px] font-bold ${item.sisa > 0 ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' : 'bg-slate-200 text-slate-600'}">
                        ${item.sisa > 0 ? 'Masih Ada' : 'Habis'}
                    </span>
                </td>
                <td class="p-3 text-center whitespace-nowrap no-print">
                    ${appState.isAdminLoggedIn ? `
                        <button onclick="openInvKeluarModal('${item.id}')" title="Catat Keluar" class="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition mr-1"><i class="fa-solid fa-arrow-up-from-bracket"></i></button>
                        <button onclick="openInvEditModal('${item.id}')" title="Edit Data" class="p-1.5 text-amber-600 hover:bg-amber-50 rounded-lg transition mr-1"><i class="fa-solid fa-pen-to-square"></i></button>
                        ${deleteButton('inventaris', item.id)}
                    ` : '-'}
                </td>
            </tr>
        `).join('');
    }

    if (stokBody) {
        const aggregated = {};
        appState.inventarisEntries.forEach(item => {
            const k = item.nama.trim().toLowerCase();
            if (!aggregated[k]) {
                aggregated[k] = { nama: item.nama, satuan: item.satuan, masuk: 0, keluar: 0 };
            }
            aggregated[k].masuk += item.qty;
            aggregated[k].keluar += item.qtyKeluar;
        });

        const stokList = Object.values(aggregated);
        if (!stokList.length) {
            stokBody.innerHTML = `<tr><td colspan="5" class="text-center py-4 text-slate-400">Belum ada data stok.</td></tr>`;
        } else {
            stokBody.innerHTML = stokList.map(item => {
                const sisa = Math.max(0, item.masuk - item.keluar);
                return `
                <tr class="hover:bg-slate-50 transition">
                    <td class="p-3 font-bold text-slate-800">${esc(item.nama)}</td>
                    <td class="p-3 text-slate-500">${esc(item.satuan)}</td>
                    <td class="p-3 font-semibold text-blue-600">${fmtNum(item.masuk)}</td>
                    <td class="p-3 font-semibold text-orange-600">${fmtNum(item.keluar)}</td>
                    <td class="p-3 font-extrabold ${sisa > 0 ? 'text-emerald-600' : 'text-slate-400'}">${fmtNum(sisa)}</td>
                </tr>`;
            }).join('');
        }
    }
}

function openInvKeluarModal(id) {
    const item = appState.inventarisEntries.find(i => i.id === id);
    if (!item) return;
    document.getElementById('invKeluarId').value = id;
    setTxt('invKeluarNama', item.nama);
    setTxt('invKeluarSatuan', `(${item.satuan})`);
    setTxt('invKeluarInfo', `Stok Tersisa: ${item.sisa} ${item.satuan}`);
    document.getElementById('invKeluarQty').max = item.sisa;
    document.getElementById('invKeluarQty').value = 1;
    document.getElementById('invKeluarTanggal').value = todayStr();
    toggleInvKeluarModal(true);
}

function toggleInvKeluarModal(show=true) {
    document.getElementById('invKeluarModal')?.classList.toggle('hidden', !show);
}

function handleSaveInvKeluar(e) {
    e.preventDefault();
    if (!appState.isAdminLoggedIn) return showToast('Akses Ditolak!', 'error');

    const id = document.getElementById('invKeluarId').value;
    const qtyOut = parseInt(document.getElementById('invKeluarQty').value);
    const tanggal = document.getElementById('invKeluarTanggal').value;

    const item = appState.inventarisEntries.find(i => i.id === id);
    if (!item) return;

    if (qtyOut > item.sisa) return showToast('Quantity keluar melebihi stok tersisa!', 'error');

    const logs = Array.isArray(item.logs) ? [...item.logs] : [];
    logs.push({ tanggal, qty: qtyOut });

    const newQtyKeluar = item.qtyKeluar + qtyOut;

    database.ref(`inventaris/${id}`).update({
        qtyKeluar: newQtyKeluar,
        tanggalKeluar: tanggal,
        logs: logs
    }).then(() => {
        showToast('Barang keluar dicatat!', 'success');
        toggleInvKeluarModal(false);
    }).catch(() => showToast('Gagal mencatat barang keluar', 'error'));
}

function openInvEditModal(id) {
    const item = appState.inventarisEntries.find(i => i.id === id);
    if (!item) return;
    document.getElementById('editInvId').value = id;
    document.getElementById('editInvTglMasuk').value = item.tanggalMasuk;
    document.getElementById('editInvNama').value = item.nama;
    document.getElementById('editInvQty').value = item.qty;
    document.getElementById('editInvSatuan').value = item.satuan;
    document.getElementById('editInvTglKeluar').value = item.tanggalKeluar || '';
    toggleInvEditModal(true);
}

function toggleInvEditModal(show=true) {
    document.getElementById('invEditModal')?.classList.toggle('hidden', !show);
}

function handleUpdateInventaris(e) {
    e.preventDefault();
    if (!appState.isAdminLoggedIn) return showToast('Akses Ditolak!', 'error');

    const id = document.getElementById('editInvId').value;
    const tanggalMasuk = document.getElementById('editInvTglMasuk').value;
    const nama = document.getElementById('editInvNama').value.trim();
    const qty = parseInt(document.getElementById('editInvQty').value);
    const satuan = document.getElementById('editInvSatuan').value;
    const tanggalKeluar = document.getElementById('editInvTglKeluar').value || '';

    database.ref(`inventaris/${id}`).update({
        tanggalMasuk, nama, qty, satuan, tanggalKeluar
    }).then(() => {
        showToast('Inventaris berhasil diperbarui!', 'success');
        toggleInvEditModal(false);
    }).catch(() => showToast('Gagal memperbarui inventaris', 'error'));
}

function exportExcelInventaris() {
    let csv = 'Tanggal Masuk,Nama Barang,Quantity Masuk,Satuan,Quantity Keluar,Sisa,Tanggal Keluar,Status\n';
    appState.inventarisEntries.forEach(item => {
        csv += `"${item.tanggalMasuk}","${item.nama}",${item.qty},"${item.satuan}",${item.qtyKeluar},${item.sisa},"${item.tanggalKeluar || ''}","${item.sisa > 0 ? 'Masih Ada' : 'Habis'}"\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `Laporan_Inventaris_${todayStr()}.csv`;
    link.click();
}

function printInventaris() {
    document.body.classList.add('print-inventaris');
    window.print();
    setTimeout(() => { document.body.classList.remove('print-inventaris'); }, 1000);
}
