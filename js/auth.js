// Login, logout, profil, dan manajemen akun.

function findAdminAccount(username, password) {
    const u = String(username).trim().toLowerCase();
    const users = Array.isArray(appState.users) ? appState.users : Object.values(appState.users);
    return users.find(a => {
        if (!a || a.active === false) return false;
        const names = Array.isArray(a.names) ? a.names : [];
        return names.some(name => u === String(name).toLowerCase().trim()) && a.password === password;
    }) || null;
}

function getManagedUserEntries() {
    const raw = appState.users || [];
    if (Array.isArray(raw)) return raw.map((account, index) => ({ key: String(index), account }));
    return Object.entries(raw).map(([key, account]) => ({ key, account }));
}

function renderAccountManagement() {
    const tbody = document.getElementById('accountManagementBody');
    if (!tbody || !isUserRafi() || !appState.isAdminLoggedIn) return;
    const entries = getManagedUserEntries().filter(x => x.account);
    if (!entries.length) {
        tbody.innerHTML = '<tr><td colspan="5" class="p-4 text-center text-slate-400">Belum ada akun.</td></tr>';
        return;
    }
    tbody.innerHTML = entries.map(({ key, account }) => {
        const display = esc(account.display || 'Tanpa nama');
        const aliases = Array.isArray(account.names) ? account.names : [];
        const username = esc(aliases[0] || '-');
        const role = esc(account.role || 'ADMIN');
        const active = account.active !== false;
        const isSelf = String(account.display || '').toLowerCase().includes('ahmad rafi');
        const status = active
            ? '<span class="px-2 py-1 rounded-full bg-emerald-100 text-emerald-700 font-bold">Aktif</span>'
            : '<span class="px-2 py-1 rounded-full bg-slate-200 text-slate-600 font-bold">Nonaktif</span>';
        let actions = '<span class="text-slate-400">Akun utama</span>';
        if (!isSelf) {
            actions = active
                ? `<button onclick="setManagedAccountActive('${esc(key)}', false)" class="px-2.5 py-1.5 rounded-lg bg-amber-100 text-amber-800 font-bold hover:bg-amber-200">Nonaktifkan</button>`
                : `<button onclick="setManagedAccountActive('${esc(key)}', true)" class="px-2.5 py-1.5 rounded-lg bg-emerald-100 text-emerald-800 font-bold hover:bg-emerald-200">Aktifkan</button>`;
            actions += ` <button onclick="deleteManagedAccount('${esc(key)}')" class="px-2.5 py-1.5 rounded-lg bg-rose-100 text-rose-700 font-bold hover:bg-rose-200">Hapus</button>`;
        }
        return `<tr><td class="p-3 font-semibold">${display}</td><td class="p-3">${username}</td><td class="p-3">${role}</td><td class="p-3">${status}</td><td class="p-3 text-center whitespace-nowrap">${actions}</td></tr>`;
    }).join('');
}

function handleCreateAccount(e) {
    if (e) e.preventDefault();
    if (!isUserRafi()) { showToast('Hanya Ahmad Rafi yang dapat membuat akun.', 'error'); return; }
    const display = document.getElementById('newAccountDisplay').value.trim();
    const username = document.getElementById('newAccountUsername').value.trim().toLowerCase();
    const password = document.getElementById('newAccountPassword').value;
    const role = document.getElementById('newAccountRole').value;
    if (!display || !username || password.length < 6) { showToast('Lengkapi data akun. Password minimal 6 karakter.', 'error'); return; }
    const all = getManagedUserEntries();
    const duplicate = all.some(({account}) => {
        if (!account) return false;
        const names = Array.isArray(account.names) ? account.names : [];
        return names.some(n => String(n).toLowerCase() === username) || String(account.display || '').toLowerCase() === display.toLowerCase();
    });
    if (duplicate) { showToast('Username atau nama tampilan sudah digunakan.', 'error'); return; }
    const newAccount = { names: [username, display.toLowerCase()], display, password, role, active: true, createdAt: new Date().toISOString(), createdBy: appState.adminName };
    database.ref('users').push(newAccount).then(() => {
        document.getElementById('formCreateAccount').reset();
        showToast(`Akun ${display} berhasil dibuat.`, 'success');
        renderAccountManagement();
    }).catch(err => { console.error(err); showToast('Gagal membuat akun. Periksa koneksi dan izin Firebase.', 'error'); });
}

function setManagedAccountActive(key, active) {
    if (!isUserRafi()) { showToast('Akses ditolak. Hanya Ahmad Rafi.', 'error'); return; }
    const entry = getManagedUserEntries().find(x => x.key === String(key));
    if (!entry || String(entry.account.display || '').toLowerCase().includes('ahmad rafi')) {
        showToast('Akun utama Ahmad Rafi tidak dapat dinonaktifkan.', 'error'); return;
    }
    const action = active ? 'mengaktifkan' : 'menonaktifkan';
    if (!confirm(`Yakin ${action} akun ${entry.account.display || 'ini'}?`)) return;
    database.ref(`users/${key}`).update({ active: !!active }).then(() => {
        showToast(`Akun berhasil ${active ? 'diaktifkan' : 'dinonaktifkan'}.`, 'success');
        renderAccountManagement();
    }).catch(err => { console.error(err); showToast('Gagal mengubah status akun.', 'error'); });
}

function deleteManagedAccount(key) {
    if (!isUserRafi()) { showToast('Akses ditolak. Hanya Ahmad Rafi.', 'error'); return; }
    const entry = getManagedUserEntries().find(x => x.key === String(key));
    if (!entry || String(entry.account.display || '').toLowerCase().includes('ahmad rafi')) {
        showToast('Akun utama Ahmad Rafi tidak dapat dihapus.', 'error'); return;
    }
    if (!confirm(`Hapus akun ${entry.account.display || 'ini'} secara permanen? Tindakan ini tidak dapat dibatalkan.`)) return;
    database.ref(`users/${key}`).remove().then(() => {
        showToast('Akun berhasil dihapus.', 'success');
        renderAccountManagement();
    }).catch(err => { console.error(err); showToast('Gagal menghapus akun.', 'error'); });
}

function toggleAuthModal() {
    const modal = document.getElementById('authModal');
    if (!modal) return;
    if (appState.isAdminLoggedIn) {
        appState.isAdminLoggedIn = false;
        appState.adminName = null;
        appState.role = 'GUEST';
        updateUIState();
        showToast('Anda telah logout dari mode Admin/SPV.', 'info');
        if(appState.activeTab === 'profil') switchTab('dashboard');
    } else {
        modal.classList.toggle('hidden');
    }
}

function handleLogin(e) {
    if (e) e.preventDefault();
    const u = document.getElementById('loginUsername').value.trim();
    const p = document.getElementById('loginPassword').value.trim();

    const acc = findAdminAccount(u, p);
    if (acc) {
        appState.adminName = acc.display;
        appState.role = acc.role;
        appState.isAdminLoggedIn = true;
        document.getElementById('authModal').classList.add('hidden');
        updateUIState();
        showToast(`Login Berhasil! Selamat datang ${acc.display}`, 'success');
    } else {
        showToast('Username atau Password salah!', 'error');
    }
}

function handleUpdateProfile(e) {
    if(e) e.preventDefault();
    if(!appState.isAdminLoggedIn) return;

    const newName = document.getElementById('profNewName').value.trim();
    const newPass = document.getElementById('profNewPass').value;
    const confPass = document.getElementById('profConfPass').value;

    if(newPass !== confPass) {
        showToast('Password baru tidak cocok dengan konfirmasi!', 'error');
        return;
    }

    database.ref('users').once('value', snapshot => {
        const users = snapshot.val();
        let userKey = null;
        for(let key in users) {
            if(users[key].display === appState.adminName) {
                userKey = key;
                break;
            }
        }

        if(userKey) {
            let updates = {
                password: newPass
            };

            if(newName !== "") {
                updates.display = newName;
                let existingNames = Array.isArray(users[userKey].names) ? users[userKey].names : [];
                if(!existingNames.includes(newName.toLowerCase())) {
                    existingNames.push(newName.toLowerCase());
                    updates.names = existingNames;
                }
            }

            database.ref(`users/${userKey}`).update(updates).then(() => {
                showToast('Profil berhasil diubah! Silakan login ulang.', 'success');
                document.getElementById('formProfile').reset();
                toggleAuthModal(); 
            }).catch(err => {
                showToast('Gagal mengubah profil.', 'error');
            });
        } else {
            showToast('Gagal menemukan akun Anda di database.', 'error');
        }
    });
}
