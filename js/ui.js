// Navigasi tab, dropdown, salam, state tampilan, dan modal konfirmasi hapus.

function toggleDropdown(id) {
    const drop = document.getElementById(id);
    const chev = document.getElementById('lainnyaChevron');
    if (drop.classList.contains('hidden')) {
        drop.classList.remove('hidden');
        setTimeout(() => {
            drop.classList.remove('opacity-0', 'scale-95');
            drop.classList.add('opacity-100', 'scale-100');
            if(chev) chev.classList.add('rotate-180');
        }, 10);
    } else {
        drop.classList.remove('opacity-100', 'scale-100');
        drop.classList.add('opacity-0', 'scale-95');
        if(chev) chev.classList.remove('rotate-180');
        setTimeout(() => drop.classList.add('hidden'), 200);
    }
}

window.addEventListener('click', function(e) {
    if (!e.target.closest('#dropdownContainer')) {
        const drop = document.getElementById('lainnyaDropdown');
        const chev = document.getElementById('lainnyaChevron');
        if (drop && !drop.classList.contains('hidden')) {
            drop.classList.remove('opacity-100', 'scale-100');
            drop.classList.add('opacity-0', 'scale-95');
            if(chev) chev.classList.remove('rotate-180');
            setTimeout(() => drop.classList.add('hidden'), 200);
        }
    }
});

function switchTab(tabId) {
    appState.activeTab = tabId;
    const dropdown = document.getElementById('lainnyaDropdown');
    const dropdownChevron = document.getElementById('lainnyaChevron');
    if (dropdown) {
        dropdown.classList.add('hidden', 'opacity-0', 'scale-95');
        dropdown.classList.remove('opacity-100', 'scale-100');
    }
    if (dropdownChevron) dropdownChevron.classList.remove('rotate-180');
    document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
    
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('bg-white', 'text-orange-600', 'shadow');
        btn.classList.add('text-white/80', 'hover:bg-white/10');
    });

    document.querySelectorAll('#lainnyaDropdown button').forEach(btn => {
        btn.classList.remove('bg-orange-50', 'text-orange-600');
        btn.classList.add('text-slate-700');
    });

    const activeContent = document.getElementById(`content-${tabId}`);
    if (activeContent) activeContent.classList.remove('hidden');

    const isDropdownTab = false;
    
    if (isDropdownTab) {
        const parentBtn = document.getElementById('tab-lainnya');
        if (parentBtn) {
            parentBtn.classList.remove('text-white/80', 'hover:bg-white/10');
            parentBtn.classList.add('bg-white', 'text-orange-600', 'shadow');
        }
        const activeItem = document.getElementById(`tab-${tabId}`);
        if (activeItem) {
            activeItem.classList.remove('text-slate-700');
            activeItem.classList.add('bg-orange-50', 'text-orange-600');
        }
    } else {
        const activeBtn = document.getElementById(`tab-${tabId}`);
        if (activeBtn) {
            activeBtn.classList.remove('text-white/80', 'hover:bg-white/10');
            activeBtn.classList.add('bg-white', 'text-orange-600', 'shadow');
        }
    }

    if (tabId === 'dashboard') renderDashboard();
    else if (tabId === 'input-kas') renderKasTable();
    else if (tabId === 'input-pengeluaran') renderPengeluaranTable();
    else if (tabId === 'inventaris') renderInventarisTable();
    else if (tabId === 'cuti') renderCutiTable();
    else if (tabId === 'tukar-shift') renderTukarShiftTable();
    else if (tabId === 'jadwal') renderJadwalTable();
    else if (tabId === 'laporan') renderLaporan();
    else if (tabId === 'profil') renderProfileTab();
    else if (tabId === 'pengaturan') renderSettingsPage();
}

function renderProfileTab() {
    const notice = document.getElementById('profilAuthNotice');
    const box = document.getElementById('profilSettingsBox');
    if(appState.isLoggedIn) {
        notice.classList.add('hidden');
        box.classList.remove('hidden');
        document.getElementById('formProfile').reset();
        document.getElementById('profCurrentName').value = `${appState.adminName} (${appState.username} · ${appState.role})`;
    } else {
        notice.classList.remove('hidden');
        box.classList.add('hidden');
    }
}

function updateUIState() {
    const on = appState.isAdminLoggedIn;
    const isSpv = appState.role === 'SPV';
    const userIsRafi = isSuperAdmin();

    renderGreeting();

    const btnRafi = document.getElementById('btnEditQuotaRafi');
    if (btnRafi) {
        if (userIsRafi) btnRafi.classList.remove('hidden');
        else btnRafi.classList.add('hidden');
    }

    const btnSeragam = document.getElementById('btnEditSeragam');
    if (btnSeragam) {
        if (on) btnSeragam.classList.remove('hidden');
        else btnSeragam.classList.add('hidden');
    }

    const statusDot = document.getElementById('statusDot');
    if (statusDot) statusDot.className = `w-2 h-2 rounded-full ${on ? 'bg-blue-400' : 'bg-orange-400'} mr-2 animate-pulse`;

    const loggedIn = appState.isLoggedIn;
    setTxt('statusText', loggedIn ? `Mode ${appState.role} (${appState.adminName})` : 'Mode Tamu (Hanya Lihat)');
    setTxt('authBtnText', loggedIn ? 'Logout' : 'Login');

    const authIcon = document.getElementById('authIcon');
    if (authIcon) authIcon.className = loggedIn ? 'fa-solid fa-right-from-bracket mr-2 text-orange-300' : 'fa-solid fa-lock mr-2 text-blue-300';

    // Menu Pengaturan hanya untuk SUPERADMIN.
    document.getElementById('tab-pengaturan')?.classList.toggle('hidden', !userIsRafi);
    if (!userIsRafi && appState.activeTab === 'pengaturan') switchTab('dashboard');
    document.getElementById('lockProfilBadge')?.classList.toggle('hidden', appState.isLoggedIn);

    ['lockKasBadge', 'lockExpBadge', 'lockInvBadge', 'lockReportBadge', 'kasAuthNotice', 'pengeluaranAuthNotice', 'invAuthNotice', 'laporanAuthNotice'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle('hidden', on);
    });

    const cutiRoleText = document.getElementById('cutiRoleText');
    const tsRoleText = document.getElementById('tsRoleText');
    const cutiFormWrapper = document.getElementById('cutiFormWrapper');
    if (cutiFormWrapper) cutiFormWrapper.classList.toggle('hidden', isSpv);

    if (isSpv) {
        if (cutiRoleText) cutiRoleText.innerHTML = `<b class="text-orange-600"><i class="fa-solid fa-user-check mr-1"></i> Mode SPV:</b> Hanya memproses ACC atau penolakan pengajuan anggota.`;
        if (tsRoleText) tsRoleText.innerHTML = `<i class="fa-solid fa-user mr-1 text-slate-500"></i> Mode SPV: Hanya dapat melihat tukar shift.`;
    } else {
        if (cutiRoleText) {
            if (on && userIsRafi) {
                cutiRoleText.innerHTML = `<b class="text-amber-600"><i class="fa-solid fa-user-gear mr-1"></i> PIC Rafi:</b> Akses Pengelolaan Jatah Cuti Karyawan.`;
            } else if (on && appState.role === 'ADMIN') {
                cutiRoleText.innerHTML = `<b class="text-blue-600"><i class="fa-solid fa-user-shield mr-1"></i> Mode Admin:</b> Tidak bisa ACC Cuti (Hanya SPV).`;
            } else {
                cutiRoleText.innerHTML = `<i class="fa-solid fa-user mr-1 text-slate-500"></i> Mode Anggota: Mengajukan cuti dan menunggu ACC SPV.`;
            }
        }

        if (tsRoleText) {
            if (on && userIsRafi) {
                tsRoleText.innerHTML = `<b class="text-blue-600"><i class="fa-solid fa-user-check mr-1"></i> PIC Ahmad Rafi:</b> ACC Tukar Shift.`;
            } else if(on && appState.role === 'ADMIN') {
                tsRoleText.innerHTML = `<b class="text-blue-600"><i class="fa-solid fa-user-shield mr-1"></i> Mode Admin:</b> Tidak bisa ACC Tukar Shift (Hanya PIC).`;
            } else {
                tsRoleText.innerHTML = `<i class="fa-solid fa-user mr-1 text-slate-500"></i> Mode Anggota: Mengajukan Tukar Shift.`;
            }
        }
    }

    renderDashboard();
    renderKasTable();
    renderPengeluaranTable();
    renderInventarisTable();
    renderCutiTable();
    renderTukarShiftTable();
    renderLaporan();
    if(appState.activeTab === 'profil') renderProfileTab();
    if(appState.activeTab === 'pengaturan') renderSettingsPage();
}

// ================= HALAMAN PENGATURAN (SUPERADMIN) =================

let activeSettingsTab = 'akun';

function switchSettingsTab(key) {
    activeSettingsTab = key;
    document.querySelectorAll('.settings-pane').forEach(el => el.classList.toggle('hidden', el.id !== `settingsPane-${key}`));
    document.querySelectorAll('.settings-tab-btn').forEach(btn => {
        const on = btn.id === `settingsTabBtn-${key}`;
        btn.classList.toggle('bg-slate-800', on);
        btn.classList.toggle('text-white', on);
        btn.classList.toggle('bg-white', !on);
        btn.classList.toggle('text-slate-600', !on);
    });
    renderSettingsPage();
}

function renderSettingsPage() {
    if (!isSuperAdmin()) return;
    if (!document.querySelector('.settings-tab-btn.bg-slate-800')) return switchSettingsTab(activeSettingsTab);
    if (activeSettingsTab === 'akun') renderAccountManagement();
    else if (activeSettingsTab === 'anggota') renderMemberManagement();
    else if (activeSettingsTab === 'notifikasi') renderNotifSettings();
}

function getGreeting() {
    const h = new Date().getHours();
    if (h >= 4 && h < 12) return { text: 'Selamat Pagi', icon: 'fa-sun' };
    if (h >= 12 && h < 15) return { text: 'Selamat Siang', icon: 'fa-cloud-sun' };
    if (h >= 15 && h < 18) return { text: 'Selamat Sore', icon: 'fa-mug-hot' };
    return { text: 'Selamat Malam', icon: 'fa-moon' };
}

function renderGreeting() {
    const banner = document.getElementById('greetingBanner');
    if (!banner) return;
    if (!appState.isLoggedIn || !appState.adminName) { banner.classList.add('hidden'); return; }
    const g = getGreeting();
    setTxt('greetText', `${g.text}, ${appState.adminName}`);
    setTxt('greetDate', new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
    const icon = document.getElementById('greetIcon');
    if (icon) icon.className = `fa-solid ${g.icon}`;
    banner.classList.remove('hidden');
}
setInterval(renderGreeting, 60000);

function deleteButton(path, id) {
    if (!appState.isAdminLoggedIn) return '';
    return `<button onclick="confirmDelete('${path}', '${id}')" title="Hapus Data" class="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition"><i class="fa-solid fa-trash-can"></i></button>`;
}

function confirmDelete(path, id) {
    if (!appState.isAdminLoggedIn) return showToast('Akses Ditolak!', 'error');
    if (path === 'cuti') return showToast('Pengajuan cuti tidak bisa dihapus. Gunakan Batal.', 'error');
    const modal = document.getElementById('confirmModal');
    if (!modal) return;
    
    document.getElementById('confirmTitle').innerText = 'Hapus Data?';
    document.getElementById('confirmMessage').innerText = 'Data ini akan terhapus secara permanen dari sistem database.';
    
    confirmActionCallback = () => {
        database.ref(`${path}/${id}`).remove().then(() => {
            showToast('Data berhasil dihapus', 'success');
            closeConfirmModal();
        }).catch(err => showWriteError(err, 'Gagal menghapus data'));
    };

    const btnConfirm = document.getElementById('btnActionConfirm');
    btnConfirm.onclick = () => { if (confirmActionCallback) confirmActionCallback(); };

    modal.classList.remove('hidden');
}

function closeConfirmModal() {
    const modal = document.getElementById('confirmModal');
    if (modal) modal.classList.add('hidden');
    confirmActionCallback = null;
}
