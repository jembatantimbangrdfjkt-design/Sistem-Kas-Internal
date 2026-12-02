// Dashboard: ringkasan, grafik, rekap bulanan, storage, anggota belum bayar.

function calculateSummary() {
    const totalMasuk = sumBy(appState.kasEntries, 'total');
    const totalKeluar = sumBy(appState.pengeluaranEntries, 'nominal');
    const saldoAkhir = appState.saldoAwal + totalMasuk - totalKeluar;
    return {
        saldoAwal: appState.saldoAwal,
        totalPemasukan: totalMasuk,
        totalPengeluaran: totalKeluar,
        saldoAkhir: saldoAkhir,
        pemasukanCount: appState.kasEntries.length,
        pengeluaranCount: appState.pengeluaranEntries.length
    };
}

function updateAppFavicon() {
    let favicon = document.getElementById('appFavicon');
    if (!favicon) {
        favicon = document.createElement('link');
        favicon.id = 'appFavicon';
        favicon.rel = 'icon';
        document.head.appendChild(favicon);
    }

    // Logo resmi UPT berbentuk lingkaran; area di luar lingkaran transparan.
    favicon.type = 'image/png';
    favicon.href = 'assets/favicon.png';
}

function renderLogo() {
    // Logo resmi ditanam langsung pada HTML dan tidak dapat diklik/diubah dari UI.
    updateAppFavicon();
}

function triggerLogoChange() {
    document.getElementById('logoFileInput')?.click();
}

function handleLogoUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
        appState.customLogo = e.target.result;
        try { localStorage.setItem('kasinternal_logo', appState.customLogo); } catch (err) {}
        renderLogo();
        showToast('Logo berhasil diperbarui!', 'success');
    };
    reader.readAsDataURL(file);
}

function normalizeInvItem(id, item) {
    const qty = Number(item.qty) || 0;
    const logs = Array.isArray(item.logs) ? item.logs.map(l => ({ ...l, tanggal: normalizeDateOnly(l.tanggal) })) : [];
    const qtyKeluar = logs.length ? sumBy(logs, 'qty') : (Number(item.qtyKeluar) || 0);
    const sisa = Math.max(0, qty - qtyKeluar);
    return {
        id,
        ...item,
        tanggalMasuk: normalizeDateOnly(item.tanggalMasuk),
        tanggalKeluar: item.tanggalKeluar ? normalizeDateOnly(item.tanggalKeluar) : '',
        qty,
        qtyKeluar,
        sisa,
        logs
    };
}

function renderInventarisDashboard() {
    let totalMasuk = 0, totalKeluar = 0;
    let countMasuk = 0, countKeluar = 0;
    let sisaQty = 0, countSisa = 0;

    const invData = appState.inventarisEntries || [];
    invData.forEach(item => {
        totalMasuk += item.qty;
        countMasuk++;

        totalKeluar += item.qtyKeluar;
        if(item.qtyKeluar > 0) countKeluar += item.logs ? item.logs.length : (item.tanggalKeluar ? 1 : 0);

        sisaQty += item.sisa;
        if(item.sisa > 0) countSisa++;
    });

    setTxt('invQtyMasuk', fmtNum(totalMasuk)); setTxt('invCountMasuk', countMasuk);
    setTxt('invQtyKeluar', fmtNum(totalKeluar)); setTxt('invCountKeluar', countKeluar);
    setTxt('invQtySisa', fmtNum(sisaQty)); setTxt('invCountSisa', countSisa);

    const tbodyIn = document.getElementById('dashInvIn');
    const tbodyOut = document.getElementById('dashInvOut');

    if(tbodyIn) {
        const recentIn = [...invData].sort((a,b) => String(b.tanggalMasuk).localeCompare(String(a.tanggalMasuk))).slice(0,5);
        if(!recentIn.length) tbodyIn.innerHTML = `<tr><td colspan="3" class="text-center py-4 text-slate-400">Belum ada barang masuk.</td></tr>`;
        else tbodyIn.innerHTML = recentIn.map(i => `<tr><td class="p-2.5 text-slate-500">${i.tanggalMasuk}</td><td class="p-2.5 font-bold text-slate-800">${esc(i.nama)}</td><td class="p-2.5 text-right font-bold text-blue-600">${fmtNum(i.qty)} ${esc(i.satuan)}</td></tr>`).join('');
    }

    if(tbodyOut) {
        let allLogs = [];
        invData.forEach(item => {
            if (item.logs && item.logs.length) {
                item.logs.forEach(l => allLogs.push({ ...l, nama: item.nama, satuan: item.satuan }));
            } else if (item.tanggalKeluar && item.qtyKeluar > 0) {
                allLogs.push({ tanggal: item.tanggalKeluar, qty: item.qtyKeluar, nama: item.nama, satuan: item.satuan });
            }
        });
        const recentOut = allLogs.sort((a,b) => String(b.tanggal).localeCompare(String(a.tanggal))).slice(0,5);
        if(!recentOut.length) tbodyOut.innerHTML = `<tr><td colspan="3" class="text-center py-4 text-slate-400">Belum ada barang keluar.</td></tr>`;
        else tbodyOut.innerHTML = recentOut.map(i => `<tr><td class="p-2.5 text-slate-500">${i.tanggal}</td><td class="p-2.5 font-bold text-slate-800">${esc(i.nama)}</td><td class="p-2.5 text-right font-bold text-orange-600">${fmtNum(i.qty)} ${esc(i.satuan)}</td></tr>`).join('');
    }
}

function renderCutiDashboard() {
    const cuti = appState.cutiEntries || [];
    const pending = cuti.filter(c => c.status === 'PENDING').length;
    const approved = cuti.filter(c => c.status === 'APPROVED').length;
    const rejected = cuti.filter(c => c.status === 'REJECTED').length;

    setTxt('dashCutiPending', pending);
    setTxt('dashCutiApproved', approved);
    setTxt('dashCutiRejected', rejected);

    const tbody = document.getElementById('dashRecentCutiBody');
    if(tbody) {
        const recent = [...cuti].sort((a,b) => String(b.tglPengajuan).localeCompare(String(a.tglPengajuan))).slice(0,5);
        if(!recent.length) tbody.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-slate-400">Belum ada pengajuan cuti.</td></tr>`;
        else tbody.innerHTML = recent.map(item => {
            const namaCuti = item.nama || item.namaAnggota || item.pemohon || 'Nama tidak tersedia';
            let badgeClass = "bg-orange-100 text-orange-800 border-orange-200";
            let statusText = "<i class='fa-solid fa-clock mr-1'></i> Menunggu ACC";
            let rejectionNote = "";
            if (item.status === 'APPROVED') {
                badgeClass = "bg-blue-100 text-blue-800 border-blue-200";
                statusText = "<i class='fa-solid fa-check mr-1'></i> Disetujui";
            } else if (item.status === 'REJECTED') {
                badgeClass = "bg-rose-100 text-rose-800 border-rose-200";
                statusText = "<i class='fa-solid fa-xmark mr-1'></i> Ditolak";
                rejectionNote = item.alasanDitolak
                    ? `<div class="mt-1.5 text-[10px] leading-snug text-rose-700 whitespace-normal break-words text-left"><b>Alasan SPV:</b> ${esc(item.alasanDitolak)}</div>`
                    : `<div class="mt-1 text-[10px] text-slate-400 text-left">Alasan penolakan belum tercatat.</div>`;
            }
            return `
            <tr class="hover:bg-slate-50 transition">
                <td class="p-2.5 font-medium text-slate-500 whitespace-nowrap">${esc(item.tglPengajuan || '-')}</td>
                <td class="p-2.5 font-bold text-slate-800">${esc(namaCuti)}</td>
                <td class="p-2.5 font-medium text-slate-600 whitespace-nowrap">${esc(item.tglMulai || '-')} s/d ${esc(item.tglSelesai || '-')}</td>
                <td class="p-2.5 font-bold text-orange-600 whitespace-nowrap">${esc(item.durasi ?? '-')} Hari</td>
                <td class="p-2.5 text-slate-600 break-words">${esc(item.alasan || '-')}</td>
                <td class="p-2.5 text-center align-top">
                    <span class="inline-flex px-2 py-1 rounded-full border text-[10px] font-bold whitespace-nowrap ${badgeClass}">${statusText}</span>
                    ${rejectionNote}
                </td>
            </tr>`;
        }).join('');
    }
}

function updatePendingCutiBadge() {
    const pending = (appState.cutiEntries || []).filter(c => c.status === 'PENDING').length;
    const badge = document.getElementById('pendingCutiBadge');
    if (badge) {
        if (pending > 0) {
            badge.innerText = pending;
            badge.classList.remove('hidden');
        } else {
            badge.classList.add('hidden');
        }
    }
}

function renderDashboard() {
    const s = calculateSummary();
    setTxt('dashSaldoAwal', formatRupiah(s.saldoAwal));
    setTxt('dashTotalPemasukan', formatRupiah(s.totalPemasukan));
    setTxt('dashPemasukanCount', s.pemasukanCount);
    setTxt('dashTotalPengeluaran', formatRupiah(s.totalPengeluaran));
    setTxt('dashPengeluaranCount', s.pengeluaranCount);
    setTxt('dashSaldoAkhir', formatRupiah(s.saldoAkhir));

    renderMonthly();
    renderCharts();
    renderStorage();
    renderInventarisDashboard();
    renderCutiDashboard();
    renderTukarShiftDashboard();
    renderSeragam();
    renderUnpaidMembers();
    renderRecentIncome();
    renderRecentExpense();
}

function renderTukarShiftDashboard() {
    const tbody = document.getElementById('dashRecentTukarBody');
    if (!tbody) return;

    const entries = appState.tukarShiftEntries || [];
    const recent = [...entries].sort((a, b) => String(b.tglPengajuan || '').localeCompare(String(a.tglPengajuan || ''))).slice(0, 5);

    if (!recent.length) {
        tbody.innerHTML = `<tr><td colspan="5" class="text-center py-4 text-slate-400">Belum ada pengajuan tukar shift.</td></tr>`;
        return;
    }

    tbody.innerHTML = recent.map(item => {
        const namaPemohon = item.pemohon || item.namaPemohon || item.nama || 'Nama tidak tersedia';
        const namaPengganti = item.pengganti || item.namaPengganti || item.ditukarDengan || 'Nama tidak tersedia';
        let badgeClass = "bg-orange-100 text-orange-800 border-orange-200";
        let statusText = "<i class='fa-solid fa-clock mr-1'></i> Menunggu";

        if (item.status === 'APPROVED') {
            badgeClass = "bg-blue-100 text-blue-800 border-blue-200";
            statusText = `<i class='fa-solid fa-check mr-1'></i> ACC (${esc(item.disetujuiOleh)})`;
        } else if (item.status === 'REJECTED') {
            badgeClass = "bg-slate-200 text-slate-700 border-slate-300";
            statusText = `<i class='fa-solid fa-xmark mr-1'></i> Ditolak`;
        }

        return `
        <tr class="hover:bg-slate-50 transition">
            <td class="p-2.5 font-medium text-slate-500 whitespace-nowrap">${esc(item.tglPengajuan)}</td>
            <td class="p-2.5 font-bold text-slate-800">${esc(namaPemohon)}</td>
            <td class="p-2.5 font-bold text-slate-800">${esc(namaPengganti)}</td>
            <td class="p-2.5 text-slate-600 max-w-xs truncate" title="${esc(item.alasan)}">${esc(item.alasan)}</td>
            <td class="p-2.5 text-center whitespace-nowrap"><span class="px-2 py-1 rounded-full border text-[10px] font-bold ${badgeClass}">${statusText}</span></td>
        </tr>`;
    }).join('');
}

function renderRecentIncome() {
    const tbody = document.getElementById('dashRecentIncome');
    if(!tbody) return;
    const recent = [...appState.kasEntries].sort(byDateDesc).slice(0,5);
    if(!recent.length) { tbody.innerHTML = `<tr><td colspan="4" class="text-center py-4 text-slate-400">Belum ada kas.</td></tr>`; return; }
    tbody.innerHTML = recent.map(i => `<tr>
        <td class="p-2.5 text-slate-500">${i.tanggal}</td><td class="p-2.5 font-bold">${esc(i.nama)}</td><td class="p-2.5">${i.jumlahBulan} Bln</td><td class="p-2.5 text-right font-bold text-blue-600">${formatRupiah(i.total)}</td>
    </tr>`).join('');
}

function renderRecentExpense() {
    const tbody = document.getElementById('dashRecentExpense');
    if(!tbody) return;
    const recent = [...appState.pengeluaranEntries].sort(byDateDesc).slice(0,5);
    if(!recent.length) { tbody.innerHTML = `<tr><td colspan="4" class="text-center py-4 text-slate-400">Belum ada pengeluaran.</td></tr>`; return; }
    tbody.innerHTML = recent.map(i => `<tr>
        <td class="p-2.5 text-slate-500">${i.tanggal}</td><td class="p-2.5 font-bold">${esc(i.judul)}</td><td class="p-2.5">${esc(i.kategori)}</td><td class="p-2.5 text-right font-bold text-orange-600">${formatRupiah(i.nominal)}</td>
    </tr>`).join('');
}

let chartKasInst = null, chartInvInst = null;

function barGradient(ctx, top, bottom) {
    const g = ctx.createLinearGradient(0, 0, 0, 300);
    g.addColorStop(0, top); g.addColorStop(1, bottom);
    return g;
}

function buildBarChart(canvasId, labelA, labelB, colorsA, colorsB, fmt) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || typeof Chart === 'undefined') return null;
    const ctx = canvas.getContext('2d');
    return new Chart(ctx, {
        type: 'bar',
        data: {
            labels: MONTHS_ID.map(m => m.slice(0, 3)),
            datasets: [
                { label: labelA, data: [], backgroundColor: barGradient(ctx, colorsA[0], colorsA[1]), borderRadius: 6, borderSkipped: false, maxBarThickness: 22 },
                { label: labelB, data: [], backgroundColor: barGradient(ctx, colorsB[0], colorsB[1]), borderRadius: 6, borderSkipped: false, maxBarThickness: 22 }
            ]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8, font: { family: 'Plus Jakarta Sans', weight: '600' } } },
                tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${fmt(c.parsed.y)}` } }
            },
            scales: {
                x: { grid: { display: false }, ticks: { font: { family: 'Plus Jakarta Sans' } } },
                y: { beginAtZero: true, grid: { color: 'rgba(100,116,139,.15)' }, ticks: { font: { family: 'Plus Jakarta Sans' }, callback: v => fmt(v, true) } }
            }
        }
    });
}

function renderCharts() {
    if (typeof Chart === 'undefined') return;
    const ym = document.getElementById('dashMonth')?.value || todayYM();
    const yr = ym.slice(0, 4);
    setTxt('chartYearKas', yr);
    setTxt('chartYearInv', yr);
    const key = m => yr + '-' + String(m + 1).padStart(2, '0');

    if (!chartKasInst) {
        chartKasInst = buildBarChart('chartKas', 'Masuk', 'Keluar', ['#60a5fa', '#1d4ed8'], ['#fdba74', '#ea580c'],
            (v, short) => short ? (v >= 1e6 ? (v / 1e6) + ' jt' : v >= 1e3 ? (v / 1e3) + ' rb' : v) : formatRupiah(v));
    }
    if (!chartInvInst) {
        chartInvInst = buildBarChart('chartInv', 'Barang Masuk', 'Barang Keluar', ['#94a3b8', '#475569'], ['#fb923c', '#c2410c'],
            v => fmtNum(v));
    }
    if (chartKasInst) {
        chartKasInst.data.datasets[0].data = MONTHS_ID.map((_, m) => sumBy(appState.kasEntries.filter(e => mk(e.tanggal) === key(m)), 'total'));
        chartKasInst.data.datasets[1].data = MONTHS_ID.map((_, m) => sumBy(appState.pengeluaranEntries.filter(e => mk(e.tanggal) === key(m)), 'nominal'));
        chartKasInst.update();
    }
    if (chartInvInst) {
        chartInvInst.data.datasets[0].data = MONTHS_ID.map((_, m) => sumBy(appState.inventarisEntries.filter(e => mk(e.tanggalMasuk) === key(m)), 'qty'));
        chartInvInst.data.datasets[1].data = MONTHS_ID.map((_, m) => sumBy(appState.inventarisEntries.flatMap(e => e.logs || []).filter(l => mk(l.tanggal) === key(m)), 'qty'));
        chartInvInst.update();
    }
}

function renderMonthly() {
    const sel = document.getElementById('dashMonth');
    if (!sel) return;
    if (!sel.value) sel.value = todayYM();
    const ym = sel.value, yr = ym.slice(0, 4);
    const kas = appState.kasEntries, exp = appState.pengeluaranEntries;

    const inM = kas.filter(e => mk(e.tanggal) === ym);
    const outM = exp.filter(e => mk(e.tanggal) === ym);
    const i = sumBy(inM, 'total'), o = sumBy(outM, 'nominal'), net = i - o;

    setTxt('mIn', formatRupiah(i)); setTxt('mInCount', inM.length);
    setTxt('mOut', formatRupiah(o)); setTxt('mOutCount', outM.length);
    const netEl = document.getElementById('mNet');
    const moodEl = document.getElementById('mNetEmoji');
    const moodStatusEl = document.getElementById('mNetStatus');
    if (netEl) {
        netEl.innerText = (net > 0 ? '+ ' : net < 0 ? '- ' : '') + formatRupiah(Math.abs(net));
        netEl.className = 'text-xl font-extrabold ' + (net > 0 ? 'text-emerald-600' : net < 0 ? 'text-orange-600' : 'text-slate-600');
    }
    if (moodEl) {
        moodEl.textContent = net > 0 ? '😊' : net < 0 ? '😢' : '😐';
        moodEl.setAttribute('aria-label', net > 0 ? 'Kas surplus' : net < 0 ? 'Kas defisit' : 'Kas seimbang');
        moodEl.classList.remove('mood-happy', 'mood-sad', 'mood-neutral');
        void moodEl.offsetWidth;
        moodEl.classList.add(net > 0 ? 'mood-happy' : net < 0 ? 'mood-sad' : 'mood-neutral');
    }
    if (moodStatusEl) {
        moodStatusEl.textContent = net > 0 ? 'Kas surplus, pemasukan lebih besar' : net < 0 ? 'Kas defisit, pengeluaran lebih besar' : 'Pemasukan dan pengeluaran seimbang';
        moodStatusEl.className = 'text-[11px] ' + (net > 0 ? 'text-emerald-600' : net < 0 ? 'text-orange-600' : 'text-slate-500');
    }

    let max = 1;
    const rows = MONTHS_ID.map((name, m) => {
        const k = yr + '-' + String(m + 1).padStart(2, '0');
        const a = sumBy(kas.filter(e => mk(e.tanggal) === k), 'total');
        const b = sumBy(exp.filter(e => mk(e.tanggal) === k), 'nominal');
        max = Math.max(max, a, b);
        return { k, name, a, b };
    });

    const body = document.getElementById('monthlyTable');
    if (!body) return;
    body.innerHTML = rows.map(r => {
        const n = r.a - r.b;
        return `<tr class="${r.k === ym ? 'bg-blue-50 font-semibold' : ''}">
            <td class="p-2.5">${r.name} ${yr}</td>
            <td class="p-2.5 text-right text-blue-600">${formatRupiah(r.a)}</td>
            <td class="p-2.5 text-right text-orange-600">${formatRupiah(r.b)}</td>
            <td class="p-2.5 text-right ${n >= 0 ? 'text-slate-700' : 'text-orange-700'}">${formatRupiah(n)}</td>
            <td class="p-2.5"><div class="bar-track mb-1"><div class="bar-fill bg-blue-500" style="width:${r.a / max * 100}%"></div></div><div class="bar-track"><div class="bar-fill bg-orange-500" style="width:${r.b / max * 100}%"></div></div></td>
        </tr>`;
    }).join('');
}

function renderStorage() {
    if (!document.getElementById('fbUsed')) return;

    // Estimasi seluruh node yang dipakai aplikasi. ID Firebase adalah key,
    // bukan bagian dari value record, sehingga dikeluarkan dari JSON.
    const pack = arr => Object.fromEntries((arr || []).map(({ id, ...value }) => [id, value]));
    const users = Array.isArray(appState.users)
        ? Object.fromEntries(appState.users.map((user, index) => [user.id || String(index), (() => { const { id, ...value } = user; return value; })()]))
        : (appState.users || {});
    const databaseData = {
        users,
        seragam: appState.seragamData || {},
        settings: {
            iuranPerBulan: appState.iuranPerBulan,
            saldoAwal: appState.saldoAwal,
            targetMonth: appState.targetMonth
        },
        customCutiQuota: appState.customCutiQuota || {},
        kas: pack(appState.kasEntries),
        pengeluaran: pack(appState.pengeluaranEntries),
        inventaris: pack(appState.inventarisEntries),
        cuti: pack(appState.cutiEntries),
        tukar_shift: pack(appState.tukarShiftEntries)
    };

    // Ukuran UTF-8 dari JSON: estimasi, bukan angka billing resmi Firebase.
    const bytes = new TextEncoder().encode(JSON.stringify(databaseData)).length;
    const records = Object.values(databaseData).reduce((total, node) => {
        return total + (node && typeof node === 'object' ? Object.keys(node).length : 1);
    }, 0);
    const avg = records ? bytes / records : 0;
    const pct = bytes / FB_LIMIT_BYTES * 100;

    setTxt('fbUsed', fmtBytes(bytes));
    setTxt('fbPct', (pct < 0.01 ? '< 0,01' : pct.toFixed(2).replace('.', ',')) + '%');
    setTxt('fbRecords', records.toLocaleString('id-ID'));
    setTxt('fbAvg', fmtBytes(Math.round(avg)));
    setTxt('fbLeft', avg ? '± ' + Math.floor((FB_LIMIT_BYTES - bytes) / avg).toLocaleString('id-ID') + ' record' : '-');

    const bar = document.getElementById('fbBar');
    if (bar) {
        bar.style.width = Math.max(pct, 0.5) + '%';
        bar.className = 'bar-fill ' + (pct >= 90 ? 'bg-orange-500' : pct >= 70 ? 'bg-orange-500' : 'bg-blue-500');
    }
}

function renderUnpaidMembers() {
    const container = document.getElementById('unpaidMembersGrid');
    if (!container) return;

    let reqMonths = getRequiredMonthsCount(appState.targetMonth);
    const reqAmount = reqMonths * appState.iuranPerBulan;
    const targetMonthName = MONTHS_ID[appState.targetMonth - 1] || 'Bulan';
    setTxt('currentMonthName', targetMonthName);

    let unpaidList = [];
    MASTER_MEMBERS.forEach(m => {
        const tot = sumBy(appState.kasEntries.filter(e => e.nama === m), 'total');
        if (tot < reqAmount) {
            unpaidList.push({ nama: m, dibayar: tot, kurang: reqAmount - tot });
        }
    });

    if (unpaidList.length === 0) {
        container.innerHTML = `<div class="col-span-full py-6 text-center text-slate-500 bg-white/50 rounded-xl border border-dashed border-slate-300"><i class="fa-solid fa-check-circle text-emerald-500 text-2xl mb-2 block"></i>Semua anggota telah lunas hingga ${targetMonthName}!</div>`;
        return;
    }

    container.innerHTML = unpaidList.sort((a, b) => b.kurang - a.kurang).map(u => `
        <div class="bg-white p-4 rounded-xl border border-orange-200 shadow-sm flex items-center justify-between transition hover:shadow-md">
            <div>
                <h4 class="font-bold text-slate-800 text-sm max-w-[150px] truncate" title="${esc(u.nama)}">${esc(u.nama)}</h4>
                <p class="text-[10px] text-slate-500 mt-1">Sisa tunggakan:</p>
            </div>
            <div class="text-right">
                <span class="text-sm font-extrabold text-orange-600 block">${formatRupiah(u.kurang)}</span>
            </div>
        </div>
    `).join('');
}
