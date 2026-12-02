// Jadwal seragam harian.

function getSeragamIcon(item) {
    const pakaian = String(item?.baju || '').toLowerCase();
    if (/wearpack|pdl|rompi|safety/.test(pakaian)) return 'fa-vest';
    if (/kemeja|pdh|dinas/.test(pakaian)) return 'fa-user-tie';
    if (/batik|polo|kaos|shirt/.test(pakaian)) return 'fa-shirt';
    return item?.icon || 'fa-shirt';
}

function renderSeragam() {
    const container = document.getElementById('seragamGrid');
    if (!container) return;
    const data = appState.seragamData || DEFAULT_SERAGAM;

    container.innerHTML = HARI_KEYS.map(key => {
        const item = data[key] || DEFAULT_SERAGAM[key];
        const c = SERAGAM_COLORS[item.color] || SERAGAM_COLORS['blue'];
        return `
        <div class="p-3 bg-slate-50 rounded-xl border border-slate-200 text-center flex flex-col items-center justify-center transition hover:shadow-md hover:-translate-y-0.5 duration-200">
            <p class="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-2">${esc(item.hari)}</p>
            <div class="w-10 h-10 ${c.bg} ${c.text} rounded-2xl flex items-center justify-center mb-2 shadow-sm">
                <i class="fa-solid ${esc(getSeragamIcon(item))} text-lg"></i>
            </div>
            <p class="text-[11px] font-bold text-slate-800 leading-tight">${esc(item.baju)}</p>
            <p class="text-[9px] text-slate-500 mt-1 line-clamp-2">${esc(item.ket)}</p>
        </div>
        `;
    }).join('');
}

function openEditSeragamModal() {
    const container = document.getElementById('seragamFormInputs');
    const data = appState.seragamData || DEFAULT_SERAGAM;
    
    container.innerHTML = HARI_KEYS.map(key => {
        const item = data[key] || DEFAULT_SERAGAM[key];
        return `
        <div class="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
            <p class="text-xs font-bold text-slate-700 uppercase border-b border-slate-200 pb-1 mb-2">${esc(item.hari)}</p>
            <div>
                <label class="block text-[10px] font-bold text-slate-600 mb-1">Pakaian / Baju</label>
                <input type="text" id="edit_srgm_baju_${key}" value="${esc(item.baju)}" required class="w-full text-xs border border-slate-300 rounded-lg px-2 py-1.5 focus:ring-2 focus:ring-indigo-500 outline-none bg-white">
            </div>
            <div>
                <label class="block text-[10px] font-bold text-slate-600 mb-1">Bawahan / Ket Tambahan</label>
                <input type="text" id="edit_srgm_ket_${key}" value="${esc(item.ket)}" class="w-full text-xs border border-slate-300 rounded-lg px-2 py-1.5 focus:ring-2 focus:ring-indigo-500 outline-none bg-white">
            </div>
        </div>
        `;
    }).join('');
    
    toggleEditSeragamModal(true);
}

function toggleEditSeragamModal(show=true) {
    document.getElementById('editSeragamModal').classList.toggle('hidden', !show);
}

function handleSaveSeragam(e) {
    e.preventDefault();
    if (!appState.isAdminLoggedIn) return showToast('Akses ditolak', 'error');

    let newData = {};
    const oldData = appState.seragamData || DEFAULT_SERAGAM;

    HARI_KEYS.forEach(key => {
        newData[key] = {
            hari: oldData[key].hari,
            icon: oldData[key].icon,
            color: oldData[key].color,
            baju: document.getElementById(`edit_srgm_baju_${key}`).value,
            ket: document.getElementById(`edit_srgm_ket_${key}`).value
        };
    });

    database.ref('seragam').set(newData).then(() => {
        showToast('Jadwal seragam berhasil diperbarui!', 'success');
        toggleEditSeragamModal(false);
    }).catch(() => {
        showToast('Gagal menyimpan jadwal seragam.', 'error');
    });
}
