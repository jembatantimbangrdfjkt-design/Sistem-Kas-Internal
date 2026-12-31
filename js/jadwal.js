// Pola shift dan tabel jadwal.

// Shift yang diubah lewat tabel (js/jadwal-edit.js); null kalau tidak ada.
function getManualShift(member, targetDateString) {
    return (appState.jadwalManual[targetDateString] || {})[member.id] || null;
}

function getBaseShift(memberName, targetDateString) {
    const member = getMemberRecord(memberName);
    if (!member || member.pola === 'TANPA') return '-';
    return getManualShift(member, targetDateString) || getAutoShift(memberName, targetDateString);
}

// Jadwal tanpa perubahan manual: jadwal khusus, lalu pola anggota.
function getAutoShift(memberName, targetDateString) {
    const member = getMemberRecord(memberName);
    if (!member || member.pola === 'TANPA') return '-';

    // Jadwal khusus (js/config.js) menggantikan pola otomatis di tanggal itu.
    const khusus = JADWAL_KHUSUS[targetDateString];
    if (khusus) return Object.keys(khusus).find(kode => khusus[kode].includes(memberName)) || 'X';

    // Pola kantor: Senin–Jumat pagi, Minggu libur, Sabtu selang-seling (Pk / libur).
    if (member.pola === 'KANTOR') {
        const [y, m, d] = targetDateString.split('-').map(Number);
        const targetDate = new Date(y, m-1, d);
        const dayOfWeek = targetDate.getDay(); 

        if (dayOfWeek >= 1 && dayOfWeek <= 5) return 'P';
        if (dayOfWeek === 0) return 'X';
        if (dayOfWeek === 6) {
            const diffDays = getDaysDiffUTC('2026-10-03', targetDateString);
            const diffWeeks = Math.floor(diffDays / 7);
            if (diffWeeks % 2 === 0) return 'Pk'; 
            return 'X';
        }
    }

    const offset = Number(member.offset);
    if (!Number.isInteger(offset)) return '-';

    let diffDays = getDaysDiffUTC(SHIFT_ANCHOR_DATE, targetDateString);
    let index = (offset + diffDays) % 8;
    if (index < 0) index += 8; 

    return SHIFT_CYCLE[index];
}

function getShift(memberName, targetDateString) {
    // Periksa arsip jadwal cuti yang masih aktif.
    const arsipCuti = appState.jadwalCutiEntries || [];
    const cutiAktif = arsipCuti.find(c =>
        c.nama === memberName &&
        targetDateString >= c.tglMulai &&
        targetDateString <= c.tglSelesai
    );
    if (cutiAktif) return { val: 'C', type: 'cuti' };

    // Periksa rekap bulanan agar warna cuti bulan yang sudah lewat
    // tetap terlihat meskipun detail jadwalnya telah dibersihkan.
    const rekapCuti = appState.rekapCutiEntries || [];
    const cutiTerekap = rekapCuti.find(item => {
        if (item.nama !== memberName || !item.rentangTanggal) return false;
        const range = String(item.rentangTanggal).split(' s/d ');
        if (range.length !== 2) return false;
        const mulai = range[0].trim();
        const selesai = range[1].trim();
        return targetDateString >= mulai && targetDateString <= selesai;
    });
    if (cutiTerekap) return { val: 'C', type: 'cuti' };

    const approvedSwaps = (appState.tukarShiftEntries || []).filter(ts => ts.status === 'APPROVED');

    for (const ts of approvedSwaps) {
        const isSameDaySwap = ts.tglShiftPengganti === '-';

        if (isSameDaySwap) {
            if (targetDateString === ts.tglShiftPemohon) {
                if (memberName === ts.pemohon) return { val: getBaseShift(ts.pengganti, targetDateString), type: 'swap' };
                if (memberName === ts.pengganti) return { val: getBaseShift(ts.pemohon, targetDateString), type: 'swap' };
            }
        } else {
            if (targetDateString === ts.tglShiftPemohon) {
                if (memberName === ts.pengganti) return { val: getBaseShift(ts.pemohon, ts.tglShiftPemohon), type: 'swap' };
                if (memberName === ts.pemohon) return { val: getBaseShift(ts.pengganti, ts.tglShiftPemohon), type: 'swap' }; 
            }
            if (targetDateString === ts.tglShiftPengganti) {
                if (memberName === ts.pemohon) return { val: getBaseShift(ts.pengganti, ts.tglShiftPengganti), type: 'swap' };
                if (memberName === ts.pengganti) return { val: getBaseShift(ts.pemohon, ts.tglShiftPengganti), type: 'swap' };
            }
        }
    }
    return { val: getBaseShift(memberName, targetDateString), type: 'normal' };
}

function setJadwalBulanIni() {
    const d = new Date();
    const b = document.getElementById('jadwalBulan');
    const t = document.getElementById('jadwalTahun');
    if(b && t) {
        b.value = d.getMonth() + 1;
        if (!Array.from(t.options).some(opt => parseInt(opt.value) === d.getFullYear())) {
            const opt = document.createElement('option');
            opt.value = d.getFullYear(); opt.text = d.getFullYear();
            t.appendChild(opt);
        }
        t.value = d.getFullYear();
    }
    renderJadwalTable();
}

function renderJadwalTable() {
    const bulanSelect = document.getElementById('jadwalBulan');
    const tahunSelect = document.getElementById('jadwalTahun');
    if (!bulanSelect || !tahunSelect) return;

    const year = parseInt(tahunSelect.value);
    const month = parseInt(bulanSelect.value);
    const daysInMonth = new Date(year, month, 0).getDate();

    let thead1 = `<tr><th rowspan="2" class="p-2 border border-slate-400 bg-slate-700 text-white w-10 text-center">NO.</th><th rowspan="2" class="p-2 border border-slate-400 bg-slate-700 text-white min-w-[180px]">NAMA</th>`;
    let thead2 = `<tr>`;

    for(let d=1; d<=daysInMonth; d++) {
        const dayOfWeek = new Date(year, month-1, d).getDay();
        const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
        const colClass = isWeekend ? 'bg-slate-300 font-bold' : 'bg-slate-100 font-semibold';
        thead1 += `<th class="px-1 py-1.5 border border-slate-300 min-w-[28px] text-center text-[10px] text-slate-700 ${colClass}">${DAYS_ABBR[dayOfWeek]}</th>`;
        thead2 += `<th class="px-1 py-1 border border-slate-300 text-center text-[11px] bg-slate-50 text-slate-800 font-bold">${d}</th>`;
    }
    thead1 += `</tr>`;
    thead2 += `</tr>`;

    document.getElementById('jadwalThead').innerHTML = thead1 + thead2;

    const bisaEdit = canEditJadwal();
    document.getElementById('jadwalEditHint')?.classList.toggle('hidden', !bisaEdit);

    let tbody = '';
    ORDERED_JADWAL_MEMBERS.forEach((member, i) => {
        const record = getMemberRecord(member);
        tbody += `<tr class="hover:bg-slate-100 transition-colors">
            <td class="p-1.5 border border-slate-300 text-center text-slate-500 font-medium">${i+1}</td>
            <td class="p-1.5 border border-slate-300 font-semibold text-slate-800 whitespace-nowrap px-2">${esc(member)}</td>`;

        for(let d=1; d<=daysInMonth; d++) {
            const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            const shiftData = getShift(member, dateStr);
            const shift = shiftData.val;

            let bg = 'bg-white';
            let text = 'text-slate-800';

            if (shiftData.type === 'swap') { 
                bg = 'bg-blue-600'; text = 'text-white'; 
            } else if (shiftData.type === 'cuti') { 
                bg = 'bg-yellow-400'; text = 'text-slate-900'; 
            } else if (shift === 'X') { 
                bg = 'bg-red-600'; text = 'text-white'; 
            } else if (shift === 'Pk') { 
                bg = 'bg-slate-200'; text = 'text-slate-900'; 
            }

            // Sel cuti dan tukar shift diubah lewat menunya masing-masing.
            const isi = bisaEdit && shiftData.type === 'normal' && shift !== '-'
                ? `<button type="button" data-id="${esc(record.id)}" data-tgl="${dateStr}" title="Ubah shift" aria-haspopup="menu" class="w-full cursor-pointer hover:opacity-60 ${getManualShift(record, dateStr) ? 'underline decoration-2 underline-offset-2' : ''}">${shift}</button>`
                : shift;
            tbody += `<td class="p-1 border border-slate-300 text-center text-[11px] font-bold ${bg} ${text}">${isi}</td>`;
        }
        tbody += `</tr>`;
    });

    document.getElementById('jadwalTbody').innerHTML = tbody;
}
