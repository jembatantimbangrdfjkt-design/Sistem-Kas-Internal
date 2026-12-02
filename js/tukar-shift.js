// Pengajuan dan persetujuan tukar shift.

function handleSaveTukarShift(e) {
    if (e) e.preventDefault();
    if (!requireLogin('Login dulu untuk mengajukan tukar shift.')) return;

    // Anggota selalu mengajukan atas nama sendiri (dikunci juga oleh rules di server).
    const pemohon = appState.role === 'ANGGOTA' ? appState.adminName : document.getElementById('tsPemohon')?.value;
    const tglShiftPemohon = document.getElementById('tsTglPemohon')?.value;
    const pengganti = document.getElementById('tsPengganti')?.value;
    const tglShiftPengganti = document.getElementById('tsTglPengganti')?.value || '-';
    const alasan = document.getElementById('tsAlasan')?.value;

    if (!pemohon || !tglShiftPemohon || !pengganti || !alasan) {
        showToast('Semua kolom wajib (*) pengajuan tukar shift harus diisi!', 'error');
        return;
    }
    if (pemohon === pengganti) {
        showToast('Pemohon dan pengganti tidak boleh orang yang sama!', 'error');
        return;
    }

    const newTS = {
        tglPengajuan: todayStr(),
        pemohon,
        tglShiftPemohon,
        pengganti,
        tglShiftPengganti,
        alasan,
        status: 'PENDING',
        disetujuiOleh: ''
    };

    const tsRef = database.ref('tukar_shift').push();
    tsRef.set(newTS)
        .then(() => {
            notifyApprovers('tukarShift', tsRef.key);
            showToast('Pengajuan tukar shift berhasil dikirim. Menunggu ACC PIC.', 'success');
            document.getElementById('formTukarShift')?.reset();
            document.getElementById('tsTglPemohon').value = todayStr();
            applyMemberLock();
        })
        .catch(err => {
            showWriteError(err, 'Gagal mengirim pengajuan.');
        });
}

function updateTukarShiftStatus(id, newStatus) {
    const canApprove = isSuperAdmin();
    if (!canApprove) {
        showToast('Hanya PIC Ahmad Rafi yang berhak memproses tukar shift!', 'error');
        if(!appState.isAdminLoggedIn) toggleAuthModal();
        return;
    }

    const approverName = appState.adminName || "PIC Ahmad Rafi";
    database.ref(`tukar_shift/${id}`).update({
        status: newStatus,
        disetujuiOleh: approverName,
        tglProses: todayStr()
    }).then(() => {
        showToast(`Tukar Shift berhasil ${newStatus === 'APPROVED' ? 'DISETUJUI' : 'DITOLAK'}`, newStatus === 'APPROVED' ? 'success' : 'info');
    }).catch(err => showWriteError(err, 'Gagal memproses status tukar shift.'));
}

function renderTukarShiftTable() {
    const tbody = document.getElementById('tsTableBody');
    if (!tbody) return;

    const entries = appState.tukarShiftEntries || [];
    const sorted = [...entries].sort((a, b) => String(b.tglPengajuan).localeCompare(String(a.tglPengajuan)));

    if (!sorted.length) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center py-6 text-slate-400">Belum ada pengajuan tukar shift.</td></tr>`;
        return;
    }

    const isApprover = isSuperAdmin();

    tbody.innerHTML = sorted.map(item => {
        let badgeClass = "bg-orange-100 text-orange-800 border-orange-200";
        let statusText = "<i class='fa-solid fa-clock mr-1'></i> Menunggu ACC";

        if (item.status === 'APPROVED') {
            badgeClass = "bg-blue-100 text-blue-800 border-blue-200";
            statusText = `<i class='fa-solid fa-circle-check mr-1'></i> ACC (${esc(item.disetujuiOleh || 'PIC')})`;
        } else if (item.status === 'REJECTED') {
            badgeClass = "bg-slate-200 text-slate-700 border-slate-300";
            statusText = `<i class='fa-solid fa-circle-xmark mr-1'></i> Ditolak (${esc(item.disetujuiOleh || 'PIC')})`;
        }

        let actionCol = `-`;
        if (isApprover) {
            if (item.status === 'PENDING') {
                actionCol = `
                    <div class="flex items-center justify-center space-x-1.5">
                        <button onclick="updateTukarShiftStatus('${item.id}', 'APPROVED')" title="Setujui" class="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs shadow transition">ACC</button>
                        <button onclick="updateTukarShiftStatus('${item.id}', 'REJECTED')" title="Tolak" class="px-2 py-1 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg text-xs shadow transition">Tolak</button>
                        ${deleteButton('tukar_shift', item.id)}
                    </div>`;
            } else {
                actionCol = `
                    <div class="flex items-center justify-center space-x-1">
                        <button onclick="updateTukarShiftStatus('${item.id}', 'PENDING')" title="Reset ke Pending" class="px-2 py-1 bg-slate-100 text-slate-600 rounded text-[10px] mr-1"><i class="fa-solid fa-rotate-left"></i></button>
                        ${deleteButton('tukar_shift', item.id)}
                    </div>`;
            }
        } else if (appState.isAdminLoggedIn) {
            actionCol = deleteButton('tukar_shift', item.id);
        }

        return `
        <tr class="hover:bg-slate-50 transition">
            <td class="p-3 font-medium text-slate-500 whitespace-nowrap">${esc(item.tglPengajuan)}</td>
            <td class="p-3">
                <div class="font-bold text-slate-800">${esc(item.pemohon)}</div>
                <div class="text-[10px] text-blue-600 bg-blue-50 inline-block px-1.5 py-0.5 rounded mt-1 border border-blue-200">Shift Asli: ${esc(item.tglShiftPemohon)}</div>
            </td>
            <td class="p-3">
                <div class="font-bold text-slate-800">${esc(item.pengganti)}</div>
                ${item.tglShiftPengganti !== '-' ? `<div class="text-[10px] text-orange-600 bg-orange-50 inline-block px-1.5 py-0.5 rounded mt-1 border border-orange-200">Shift Asli: ${esc(item.tglShiftPengganti)}</div>` : ''}
            </td>
            <td class="p-3 text-slate-600 max-w-xs truncate" title="${esc(item.alasan)}">${esc(item.alasan)}</td>
            <td class="p-3 min-w-0">
                <span class="inline-flex max-w-full px-2.5 py-1 rounded-full border text-[10px] leading-tight font-bold whitespace-normal break-words ${badgeClass}">${statusText}</span>
                ${['APPROVED','REJECTED'].includes(item.status) ? `<div class="mt-1 text-[10px] leading-snug text-slate-500 whitespace-normal">oleh ${esc(item.disetujuiOleh || 'SPV')}</div>` : ''}
                ${item.status === 'REJECTED' && item.alasanDitolak ? `<div class="mt-1.5 text-[10px] leading-snug text-rose-700 whitespace-normal break-words"><b>Alasan ditolak:</b> ${esc(item.alasanDitolak)}</div>` : ''}
            </td>
            <td class="p-3 text-center whitespace-nowrap">${actionCol}</td>
        </tr>`;
    }).join('');
}

function updatePendingTukarBadge() {
    const pending = appState.tukarShiftEntries.filter(c => c.status === 'PENDING').length;
    const badge = document.getElementById('pendingTukarBadge');
    if (badge) {
        if (pending > 0) {
            badge.innerText = pending;
            badge.classList.remove('hidden');
        } else {
            badge.classList.add('hidden');
        }
    }
}
