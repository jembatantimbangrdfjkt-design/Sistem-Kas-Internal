// Cuti: pengajuan, kuota, rekap, arsip, dan persetujuan.

function calculateDurasiCuti() {
    const start = document.getElementById('cutiTglMulai')?.value;
    const end = document.getElementById('cutiTglSelesai')?.value;
    const display = document.getElementById('cutiDurasiDisplay');
    if (!display) return 1;

    if (!start || !end) {
        display.innerText = "1 Hari";
        return 1;
    }

    const d1 = new Date(start);
    const d2 = new Date(end);
    const diffTime = d2.getTime() - d1.getTime();
    let diffDays = Math.ceil(diffTime / (1000 * 3600 * 24)) + 1;

    if (isNaN(diffDays) || diffDays < 1) diffDays = 1;

    display.innerText = `${diffDays} Hari`;
    return diffDays;
}

// ================= PERIODE CUTI =================
// Jatah cuti dihitung per tahun kalender. Setiap 1 Januari pemakaian mulai dari 0 dan jatah
// kembali ke DEFAULT_LEAVE_QUOTA, tanpa perlu mengubah data.

function isLeaveOpen() {
    return todayStr() >= LEAVE_OPEN_DATE;
}

// Jatah khusus disimpan per tahun ("2027_Nama"). Kunci tanpa tahun adalah jatah 2026.
function leaveQuotaKey(memberName, year) {
    return year <= '2026' ? memberName : `${year}_${memberName}`;
}

function leaveDaysInYear(start, end, year) {
    const from = `${year}-01-01`;
    const to = `${year}-12-31`;
    return calculateDateRangeDays(start > from ? start : from, end < to ? end : to);
}

// Pesan kesalahan periode, atau '' jika boleh diajukan.
function leavePeriodError(start, end) {
    if (!isLeaveOpen()) return `Pengajuan cuti ditutup dan dibuka lagi tanggal ${formatLeaveDate(LEAVE_OPEN_DATE)}.`;
    if (start && start < LEAVE_OPEN_DATE) return `Tanggal cuti paling awal ${formatLeaveDate(LEAVE_OPEN_DATE)}.`;
    if (start && end && end < start) return 'Tanggal selesai cuti tidak boleh sebelum tanggal mulai.';
    if (start && end && start.slice(0, 4) !== end.slice(0, 4)) return 'Cuti yang melewati pergantian tahun harus diajukan terpisah per tahun.';
    return '';
}

function formatLeaveDate(dateString) {
    const [year, month, day] = dateString.split('-').map(Number);
    return `${day} ${MONTHS_ID[month - 1]} ${year}`;
}

function getMemberLeaveStats(memberName, year = todayStr().slice(0, 4)) {
    if (!memberName) return { totalQuota: DEFAULT_LEAVE_QUOTA, usedDays: 0, remainingDays: DEFAULT_LEAVE_QUOTA };

    const customQuota = appState.customCutiQuota[leaveQuotaKey(memberName, year)];
    const totalQuota = customQuota !== undefined ? Number(customQuota) : DEFAULT_LEAVE_QUOTA;

    // Penggunaan cuti yang sudah disetujui dihitung dari arsip permanen,
    // bukan dari riwayat pengajuan yang dapat dihapus.
    const arsipCuti = appState.jadwalCutiEntries || [];
    const arsipIds = new Set(arsipCuti.map(item => item.id).filter(Boolean));
    const usedHistoricalDays = (appState.rekapCutiEntries || [])
        .filter(item => item.nama === memberName && String(item.bulan).startsWith(`${year}-`))
        .reduce((total, item) => total + (Number(item.totalHari) || 0), 0);
    const usedActiveDays = arsipCuti
        .filter(item => item.nama === memberName)
        .reduce((total, item) => total + leaveDaysInYear(item.tglMulai, item.tglSelesai, year), 0);

    // Pengajuan PENDING tetap mengurangi sisa cuti sementara.
    // Jika sudah memiliki arsip (misalnya status di-reset), jangan dihitung dua kali.
    const pendingDays = (appState.cutiEntries || [])
        .filter(item => item.nama === memberName && item.status === 'PENDING' && !arsipIds.has(item.id))
        .reduce((total, item) => total + leaveDaysInYear(item.tglMulai, item.tglSelesai, year), 0);

    const usedDays = usedHistoricalDays + usedActiveDays + pendingDays;
    const remainingDays = Math.max(0, totalQuota - usedDays);

    return { totalQuota, usedDays, remainingDays };
}

function calculateDateRangeDays(start, end) {
    if (!start || !end) return 0;
    const startDate = new Date(`${start}T00:00:00`);
    const endDate = new Date(`${end}T00:00:00`);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate < startDate) return 0;
    return Math.floor((endDate - startDate) / 86400000) + 1;
}

function onCutiMemberChange() {
    const selectEl = document.getElementById('cutiNamaAnggota');
    const infoBox = document.getElementById('cutiQuotaInfoBox');
    const warningMsg = document.getElementById('quotaWarningMsg');
    const submitBtn = document.getElementById('btnSubmitCuti');

    if (!selectEl || !infoBox) return;

    if (!isLeaveOpen()) {
        infoBox.classList.add('hidden');
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.classList.add('opacity-50', 'cursor-not-allowed');
        }
        return;
    }

    const memberName = selectEl.value;
    if (!memberName) {
        infoBox.classList.add('hidden');
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.classList.remove('opacity-50', 'cursor-not-allowed');
        }
        return;
    }

    const tglMulai = document.getElementById('cutiTglMulai')?.value;
    const periodError = leavePeriodError(tglMulai, document.getElementById('cutiTglSelesai')?.value);
    const stats = getMemberLeaveStats(memberName, tglMulai >= LEAVE_OPEN_DATE ? tglMulai.slice(0, 4) : undefined);
    const currentRequestedDurasi = calculateDurasiCuti();

    setTxt('quotaTotalDisplay', `${stats.totalQuota} Hari`);
    setTxt('quotaUsedDisplay', `${stats.usedDays} Hari`);
    setTxt('quotaRemainingDisplay', `${stats.remainingDays} Hari`);

    infoBox.classList.remove('hidden');

    if (periodError || stats.remainingDays <= 0) {
        if (warningMsg) {
            warningMsg.innerText = periodError || `Sisa cuti ${memberName} telah habis (${stats.remainingDays} Hari)! Tidak dapat membuat pengajuan cuti baru.`;
            warningMsg.classList.remove('hidden');
        }
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.classList.add('opacity-50', 'cursor-not-allowed');
        }
    } else if (currentRequestedDurasi > stats.remainingDays) {
        if (warningMsg) {
            warningMsg.innerText = `Durasi cuti (${currentRequestedDurasi} Hari) melebihi sisa cuti tersisa (${stats.remainingDays} Hari).`;
            warningMsg.classList.remove('hidden');
        }
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.classList.add('opacity-50', 'cursor-not-allowed');
        }
    } else {
        if (warningMsg) warningMsg.classList.add('hidden');
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.classList.remove('opacity-50', 'cursor-not-allowed');
        }
    }
}

function openEditQuotaModal() {
    if (!isSuperAdmin()) {
        showToast('Hanya PIC Ahmad Rafi yang berhak mengubah Jatah Cuti Karyawan!', 'error');
        return;
    }
    toggleEditQuotaModal(true);
}

function toggleEditQuotaModal(show = true) {
    const modal = document.getElementById('editQuotaModal');
    if (modal) modal.classList.toggle('hidden', !show);
}

function onQuotaMemberSelectChange() {
    const member = document.getElementById('editQuotaMember')?.value;
    const input = document.getElementById('editQuotaDays');
    if (!input) return;
    if (member) {
        const stats = getMemberLeaveStats(member);
        input.value = stats.totalQuota;
    } else {
        input.value = DEFAULT_LEAVE_QUOTA;
    }
}

function handleSaveCustomQuota(e) {
    if (e) e.preventDefault();
    if (!isSuperAdmin()) {
        showToast('Akses Ditolak! Hanya Ahmad Rafi yang dapat mengubah jatah cuti.', 'error');
        return;
    }

    const member = document.getElementById('editQuotaMember')?.value;
    const days = parseInt(document.getElementById('editQuotaDays')?.value);

    if (!member || isNaN(days) || days < 0) {
        showToast('Pilih karyawan dan masukkan jumlah jatah cuti yang valid!', 'error');
        return;
    }

    database.ref(`customCutiQuota/${leaveQuotaKey(member, todayStr().slice(0, 4))}`).set(days)
        .then(() => {
            showToast(`Jatah Cuti untuk ${member} berhasil diubah menjadi ${days} Hari oleh PIC Rafi.`, 'success');
            toggleEditQuotaModal(false);
            onCutiMemberChange();
            renderRekapCutiGrid();
        })
        .catch(err => showWriteError(err, 'Gagal memperbarui jatah cuti.'));
}

function renderRekapCutiGrid() {
    renderLeavePeriodUI();
    const container = document.getElementById('rekapCutiGrid');
    if (!container) return;

    container.innerHTML = MASTER_MEMBERS.slice().sort().map(member => {
        const stats = getMemberLeaveStats(member);
        const isHabis = stats.remainingDays <= 0;
        const isHampirHabis = stats.remainingDays <= 3 && !isHabis;

        const bgBadge = isHabis ? 'bg-red-100 text-red-800 border-red-200' : isHampirHabis ? 'bg-amber-100 text-amber-800 border-amber-200' : 'bg-blue-50 text-blue-800 border-blue-200';

        return `
            <div class="p-3.5 rounded-xl border ${bgBadge} transition shadow-sm hover:shadow-md">
                <div class="flex items-center justify-between mb-1">
                    <h4 class="font-extrabold text-xs truncate max-w-[140px]" title="${esc(member)}">${esc(member)}</h4>
                    <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${isHabis ? 'bg-red-200 text-red-900' : 'bg-white/80 text-slate-700'}">${stats.remainingDays} Hari Sisa</span>
                </div>
                <div class="flex items-center justify-between text-[11px] mt-2 pt-2 border-t border-black/5">
                    <span class="text-slate-500 font-medium">Terpakai: <b>${stats.usedDays}</b>/${stats.totalQuota} Hari</span>
                    <span class="font-bold ${isHabis ? 'text-red-700' : 'text-blue-700'}">${isHabis ? 'Habis' : 'Tersedia'}</span>
                </div>
            </div>
        `;
    }).join('');
}

function handleSaveCuti(e) {
    if (e) e.preventDefault();
    if (!requireLogin('Login dulu untuk mengajukan cuti.')) return;
    if (appState.isAdminLoggedIn && appState.role === 'SPV') {
        showToast('Akun SPV hanya dapat menyetujui atau menolak pengajuan cuti anggota.', 'error');
        return;
    }

    // Anggota selalu mengajukan atas nama sendiri (dikunci juga oleh rules di server).
    const nama = appState.role === 'ANGGOTA' ? appState.adminName : document.getElementById('cutiNamaAnggota')?.value;
    const tglMulai = document.getElementById('cutiTglMulai')?.value;
    const tglSelesai = document.getElementById('cutiTglSelesai')?.value;
    const alasan = document.getElementById('cutiAlasan')?.value;
    const durasi = calculateDurasiCuti();

    if (!nama || !tglMulai || !tglSelesai || !alasan) {
        showToast('Semua field pengajuan cuti wajib diisi!', 'error');
        return;
    }

    const periodError = leavePeriodError(tglMulai, tglSelesai);
    if (periodError) {
        showToast(periodError, 'error');
        return;
    }

    const stats = getMemberLeaveStats(nama, tglMulai.slice(0, 4));
    if (stats.remainingDays <= 0) {
        showToast(`Pengajuan gagal! Sisa cuti ${nama} sudah habis (0 Hari).`, 'error');
        return;
    }

    if (durasi > stats.remainingDays) {
        showToast(`Durasi pengajuan (${durasi} Hari) melebihi sisa cuti tersisa (${stats.remainingDays} Hari)!`, 'error');
        return;
    }

    const newCuti = {
        tglPengajuan: todayStr(),
        nama,
        tglMulai,
        tglSelesai,
        durasi,
        alasan,
        status: 'PENDING',
        disetujuiOleh: ''
    };

    const cutiRef = database.ref('cuti').push();
    cutiRef.set(newCuti)
        .then(() => {
            notifyApprovers('cuti', cutiRef.key);
            showToast('Pengajuan cuti berhasil dikirim. Menunggu ACC SPV.', 'success');
            document.getElementById('formPengajuanCuti')?.reset();
            setDefaultDates();
            applyMemberLock();
            onCutiMemberChange();
        })
        .catch(err => {
            showWriteError(err, 'Gagal mengirim pengajuan cuti.');
        });
}

function monthKeyFromDate(dateString) {
    return String(dateString || '').slice(0, 7);
}

function shiftMonthKey(monthKey, offset) {
    const parts = monthKey.split('-').map(Number);
    const date = new Date(parts[0], parts[1] - 1 + offset, 1);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function monthBounds(monthKey) {
    const [year, month] = monthKey.split('-').map(Number);
    return {
        start: `${monthKey}-01`,
        end: `${year}-${String(month).padStart(2, '0')}-${String(new Date(year, month, 0).getDate()).padStart(2, '0')}`
    };
}

function archiveAndPruneExpiredCuti(rawData) {
    if (!appState.isAdminLoggedIn) return;
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const firstDayCurrentMonth = `${currentMonth}-01`;

    Object.entries(rawData || {}).forEach(([id, item]) => {
        const nama = item.nama || '';
        const start = normalizeDateOnly(item.tglMulai);
        const end = normalizeDateOnly(item.tglSelesai);
        if (!nama || !start || !end || end >= firstDayCurrentMonth) return;

        const firstMonth = monthKeyFromDate(start);
        const lastMonth = monthKeyFromDate(end);
        let month = firstMonth;
        const writes = [];

        while (month <= lastMonth) {
            const bounds = monthBounds(month);
            const overlapStart = start > bounds.start ? start : bounds.start;
            const overlapEnd = end < bounds.end ? end : bounds.end;
            const days = calculateDateRangeDays(overlapStart, overlapEnd);
            if (days > 0) {
                const record = {
                    nama,
                    totalHari: days,
                    rentangTanggal: `${overlapStart} s/d ${overlapEnd}`,
                    sumberId: id,
                    disetujuiOleh: item.disetujuiOleh || 'SPV',
                    tglDisetujui: item.tglProses || item.tglDisetujui || ''
                };
                writes.push(database.ref(`rekap_cuti/${month}/${id}`).update(record));
            }
            month = shiftMonthKey(month, 1);
        }

        Promise.all(writes).then(() => {
            return database.ref(`jadwal_cuti/${id}`).remove();
        }).catch(error => {
            console.error('Gagal mengarsipkan/membersihkan jadwal cuti:', id, error);
        });
    });
}

function updateCutiStatus(id, newStatus) {
    const canApprove = appState.isAdminLoggedIn && appState.role === 'SPV';
    if (!canApprove) {
        showToast('Hanya SPV (Mida Ru\'yati Laila) yang berhak memproses pengajuan cuti!', 'error');
        return;
    }

    let alasanDitolak = '';
    if (newStatus === 'REJECTED') {
        alasanDitolak = window.prompt('Masukkan alasan penolakan cuti (wajib diisi):', '')?.trim() || '';
        if (!alasanDitolak) {
            showToast('Alasan penolakan wajib diisi. Pengajuan belum diproses.', 'error');
            return;
        }
    }

    const approverName = appState.adminName || "Mida Ru'yati Laila (SPV)";
    const updates = {
        status: newStatus,
        disetujuiOleh: approverName,
        tglProses: newStatus === 'PENDING' ? '' : todayStr(),
        alasanDitolak: newStatus === 'REJECTED' ? alasanDitolak : ''
    };

    const cutiItem = (appState.cutiEntries || []).find(item => item.id === id);
    database.ref(`cuti/${id}`).update(updates).then(() => {
        if (newStatus === 'APPROVED' && cutiItem) {
            const arsip = {
                nama: cutiItem.nama,
                tglMulai: cutiItem.tglMulai,
                tglSelesai: cutiItem.tglSelesai,
                durasi: cutiItem.durasi || '',
                tglDisetujui: todayStr(),
                disetujuiOleh: approverName
            };
            return database.ref(`jadwal_cuti/${id}`).set(arsip).then(() => {
                showToast('Cuti disetujui. Arsip jadwal tersimpan terpisah dari riwayat pengajuan.', 'success');
                renderCutiTable();
                if (appState.activeTab === 'jadwal') renderJadwalTable();
            });
        }

        showToast(
            newStatus === 'REJECTED' ? 'Pengajuan cuti ditolak. Alasan penolakan tersimpan.' :
            'Status pengajuan dikembalikan menjadi menunggu. Arsip jadwal yang sudah tercatat tetap dipertahankan.',
            'info'
        );
        renderCutiTable();
    }).catch(err => showWriteError(err, 'Gagal memproses cuti atau menyimpan arsip jadwal.'));
}

// Anggota boleh membatalkan pengajuannya sendiri selama masih menunggu ACC.
// SPV boleh membatalkan cuti yang sudah di-ACC (dikunci juga oleh rules di server).
function canCancelCuti(item) {
    if (!appState.isLoggedIn || !item) return false;
    if (item.status === 'PENDING') return item.nama === appState.adminName;
    return item.status === 'APPROVED' && appState.role === 'SPV';
}

function cancelCuti(id) {
    const item = (appState.cutiEntries || []).find(c => c.id === id);
    if (!canCancelCuti(item)) {
        showToast('Cuti ini tidak dapat dibatalkan dari akun Anda.', 'error');
        return;
    }

    const wasApproved = item.status === 'APPROVED';
    const info = `${item.nama}, ${item.tglMulai} s/d ${item.tglSelesai}`;
    if (!confirm(wasApproved
        ? `Batalkan cuti yang sudah disetujui?\n\n${info}\n\nJatah cuti dikembalikan dan jadwal shift kembali normal.`
        : `Batalkan pengajuan cuti ini?\n\n${info}`)) return;

    const updates = {
        [`cuti/${id}/status`]: 'CANCELLED',
        [`cuti/${id}/dibatalkanOleh`]: appState.adminName,
        [`cuti/${id}/tglDibatalkan`]: todayStr()
    };
    if (wasApproved) {
        // Kuota dan jadwal dibaca dari arsip, jadi arsip dihapus dalam satu penulisan
        // yang sama. Bulan yang sudah lewat tersimpan di rekap_cuti.
        updates[`jadwal_cuti/${id}`] = null;
        const lastMonth = monthKeyFromDate(item.tglSelesai);
        for (let month = monthKeyFromDate(item.tglMulai); month && month <= lastMonth; month = shiftMonthKey(month, 1)) {
            updates[`rekap_cuti/${month}/${id}`] = null;
        }
    }

    database.ref().update(updates).then(() => {
        showToast(wasApproved ? 'Cuti dibatalkan. Jatah cuti dan jadwal sudah dikembalikan.' : 'Pengajuan cuti dibatalkan.', 'success');
        renderCutiTable();
        onCutiMemberChange();
    }).catch(err => showWriteError(err, 'Gagal membatalkan cuti.'));
}

function cancelCutiButton(item) {
    if (!canCancelCuti(item)) return '';
    return `<button onclick="cancelCuti('${item.id}')" title="Batalkan Cuti" class="px-2.5 py-1 bg-slate-100 hover:bg-rose-50 text-rose-600 border border-slate-200 font-bold rounded-lg text-xs transition inline-flex items-center"><i class="fa-solid fa-ban mr-1"></i> Batalkan</button>`;
}

function renderCutiTable() {
    const tbody = document.getElementById('cutiTableBody');
    if (!tbody) return;

    const q = (document.getElementById('searchCuti')?.value || '').toLowerCase();
    const st = document.getElementById('filterCutiStatus')?.value || '';

    const filtered = appState.cutiEntries.filter(item => 
        (!st || item.status === st) &&
        ((item.nama || '').toLowerCase().includes(q) || (item.alasan || '').toLowerCase().includes(q) || (item.alasanDitolak || '').toLowerCase().includes(q))
    ).sort((a, b) => String(b.tglPengajuan || '').localeCompare(String(a.tglPengajuan || '')));

    renderRekapCutiGrid();

    if (!filtered.length) {
        tbody.innerHTML = `<tr><td colspan="7" class="text-center py-6 text-slate-400">Belum ada data pengajuan cuti.</td></tr>`;
        return;
    }

    const isApprover = appState.isAdminLoggedIn && appState.role === 'SPV';

    tbody.innerHTML = filtered.map(item => {
        let badgeClass = "bg-orange-100 text-orange-800 border-orange-200";
        let statusText = "<i class='fa-solid fa-clock mr-1'></i> Menunggu ACC SPV";

        if (item.status === 'APPROVED') {
            badgeClass = "bg-blue-100 text-blue-800 border-blue-200";
            statusText = `<i class='fa-solid fa-circle-check mr-1'></i> Disetujui`;
        } else if (item.status === 'REJECTED') {
            badgeClass = "bg-slate-200 text-slate-700 border-slate-300";
            statusText = `<i class='fa-solid fa-circle-xmark mr-1'></i> Ditolak`;
        } else if (item.status === 'CANCELLED') {
            badgeClass = "bg-slate-100 text-slate-500 border-slate-200";
            statusText = `<i class='fa-solid fa-ban mr-1'></i> Dibatalkan`;
        }

        let actionCol = `-`;
        if (isApprover) {
            if (item.status === 'PENDING') {
                actionCol = `
                    <div class="flex items-center justify-center gap-1 flex-wrap">
                        <button onclick="updateCutiStatus('${item.id}', 'APPROVED')" title="ACC / Setujui Cuti" class="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs shadow transition inline-flex items-center">
                            <i class="fa-solid fa-check mr-1"></i> ACC
                        </button>
                        <button onclick="updateCutiStatus('${item.id}', 'REJECTED')" title="Tolak Cuti" class="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg text-xs shadow transition inline-flex items-center">
                            <i class="fa-solid fa-xmark mr-1"></i> Tolak
                        </button>
                    </div>`;
            } else {
                actionCol = cancelCutiButton(item) || `<span class="text-slate-400 text-[10px]">-</span>`;
            }
        } else if (appState.isAdminLoggedIn) {
            // Pengajuan cuti adalah catatan alur persetujuan: tidak bisa dihapus, hanya dibatalkan.
            actionCol = cancelCutiButton(item) || `<span class="text-slate-400 text-[10px]">-</span>`;
        } else {
            actionCol = cancelCutiButton(item) || '-';
        }

        return `
        <tr class="hover:bg-slate-50 transition">
            <td class="p-3 text-slate-500 whitespace-nowrap">${esc(item.tglPengajuan)}</td>
            <td class="p-3 font-bold text-slate-800">${esc(item.nama)}</td>
            <td class="p-3 text-slate-600 font-medium whitespace-nowrap">${esc(item.tglMulai)} s/d ${esc(item.tglSelesai)}</td>
            <td class="p-3 font-bold text-orange-600 whitespace-nowrap">${item.durasi} Hari</td>
            <td class="p-3 text-slate-600 truncate max-w-xs" title="${esc(item.alasan)}">${esc(item.alasan)}</td>
            <td class="p-3"><span class="px-2.5 py-1 rounded-full border text-[10px] font-bold whitespace-nowrap ${badgeClass}">${statusText}</span></td>
            <td class="p-3 text-center whitespace-nowrap">${actionCol}</td>
        </tr>`;
    }).join('');
}

// ================= BACKUP & HAPUS CUTI TAHUN LALU (SUPERADMIN) =================

function isOldLeaveEnd(dateString) {
    const end = normalizeDateOnly(dateString);
    return !!end && end < `${todayStr().slice(0, 4)}-01-01`;
}

// Hanya data yang seluruhnya berakhir sebelum tahun ini. Cuti tahun berjalan tidak pernah ikut.
function pickOldLeaveData({ cuti, jadwal_cuti, rekap_cuti, customCutiQuota }) {
    const year = todayStr().slice(0, 4);
    const pick = (data, test) => Object.fromEntries(Object.entries(data || {}).filter(([key, item]) => test(key, item)));
    return {
        cuti: pick(cuti, (id, item) => isOldLeaveEnd(item.tglSelesai || item.selesai)),
        jadwal_cuti: pick(jadwal_cuti, (id, item) => isOldLeaveEnd(item.tglSelesai)),
        rekap_cuti: pick(rekap_cuti, bulan => bulan.slice(0, 4) < year),
        customCutiQuota: pick(customCutiQuota, key => (/^\d{4}_/.test(key) ? key.slice(0, 4) : '2026') < year)
    };
}

function renderLeavePeriodUI() {
    const open = isLeaveOpen();
    setTxt('rekapCutiTahun', todayStr().slice(0, 4));
    setTxt('cutiTutupTanggal', formatLeaveDate(LEAVE_OPEN_DATE));
    document.getElementById('cutiTutupInfo')?.classList.toggle('hidden', open);

    const year = todayStr().slice(0, 4);
    const hasOld = appState.cutiEntries.some(item => isOldLeaveEnd(item.tglSelesai))
        || appState.jadwalCutiEntries.some(item => isOldLeaveEnd(item.tglSelesai))
        || appState.rekapCutiEntries.some(item => String(item.bulan).slice(0, 4) < year);
    document.getElementById('btnBackupCuti')?.classList.toggle('hidden', !(open && hasOld && isSuperAdmin()));
}

async function backupAndClearOldLeave() {
    if (!isSuperAdmin()) return showToast('Hanya SUPERADMIN yang dapat menghapus data cuti lama.', 'error');
    if (!isLeaveOpen()) return showToast('Data cuti lama baru bisa dihapus setelah periode baru dibuka.', 'error');

    let old;
    try {
        // Dibaca langsung dari server supaya backup lengkap.
        const nodes = ['cuti', 'jadwal_cuti', 'rekap_cuti', 'customCutiQuota'];
        const snapshots = await Promise.all(nodes.map(node => database.ref(node).once('value')));
        old = pickOldLeaveData(Object.fromEntries(nodes.map((node, i) => [node, snapshots[i].val()])));
    } catch (err) {
        return showWriteError(err, 'Gagal membaca data cuti. Tidak ada yang dihapus.');
    }

    const updates = {};
    Object.entries(old).forEach(([node, items]) => Object.keys(items).forEach(key => { updates[`${node}/${key}`] = null; }));
    if (!Object.keys(updates).length) return showToast('Tidak ada data cuti lama.', 'info');

    const fileName = `Backup_Cuti_sebelum_${todayStr().slice(0, 4)}_${todayStr()}.json`;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(old, null, 2)], { type: 'application/json' }));
    link.download = fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);

    document.getElementById('confirmTitle').innerText = 'Hapus data cuti lama?';
    document.getElementById('confirmMessage').innerText =
        `Backup ${fileName} sedang diunduh. Pastikan file itu sudah ada di folder Downloads sebelum melanjutkan. ` +
        `${Object.keys(old.cuti).length} pengajuan, rekap, dan jatah cuti lama akan dihapus permanen dari Firebase.`;
    confirmActionCallback = () => {
        closeConfirmModal();
        // Satu penulisan: semuanya terhapus, atau tidak ada yang terhapus sama sekali.
        database.ref().update(updates)
            .then(() => showToast('Data cuti lama sudah dihapus dari Firebase.', 'success'))
            .catch(err => {
                console.error(err);
                showToast(isPermissionDenied(err)
                    ? 'Tidak ada data yang dihapus. Rules Firebase terbaru belum di-publish.'
                    : 'Gagal menghapus. Tidak ada data yang dihapus.', 'error');
            });
    };
    document.getElementById('btnActionConfirm').onclick = () => { if (confirmActionCallback) confirmActionCallback(); };
    document.getElementById('confirmModal').classList.remove('hidden');
}

// Halaman yang dibiarkan terbuka ikut berganti saat tanggal berganti.
let leaveRenderedDate = todayStr();
setInterval(() => {
    if (leaveRenderedDate === todayStr()) return;
    leaveRenderedDate = todayStr();
    renderCutiTable();
    onCutiMemberChange();
}, 60000);
