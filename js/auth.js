// Login, logout, profil, dan manajemen akun.
//
// Login memakai Firebase Auth. Peran (ANGGOTA/ADMIN/SPV/SUPERADMIN) dan nama
// dibaca dari /roles/{uid}. Pengecekan di sini hanya mengatur tampilan;
// pembatasan akses yang sebenarnya ada di database.rules.json.
//
// Struktur data akun:
//   /roles/{uid}          { role, nama, username, active, mustChangePassword }
//   /usernames/{username} { uid, email }   -> akun login yang aktif untuk username itu
//   /admin/defaultPassword                 -> hanya bisa dibaca SUPERADMIN
//
// Reset password: paket gratis Firebase tidak mengizinkan aplikasi mengganti
// password orang lain. Jadi reset = buat akun login baru (username sama,
// password default), pindahkan role ke akun baru, lalu arahkan /usernames ke
// akun baru. Data kas/cuti tidak terpengaruh karena terikat ke nama, bukan uid.

let ownRoleRef = null;
let listenersForRole = null;     // peran yang listener datanya sedang berjalan
let lastLoginPassword = null;    // dipakai sekali untuk menolak "ganti ke password yang sama"

function usernameToEmail(username) {
    return `${String(username).trim().toLowerCase()}@${AUTH_EMAIL_DOMAIN}`;
}

// Email unik untuk akun pengganti saat reset. Tanda "+" tidak boleh ada di
// username, jadi tidak mungkin bentrok dengan username lain.
function freshEmailFor(username) {
    return `${String(username).trim().toLowerCase()}+${Date.now().toString(36)}@${AUTH_EMAIL_DOMAIN}`;
}

function emailToUsername(email) {
    const e = String(email || '');
    const suffix = '@' + AUTH_EMAIL_DOMAIN;
    return e.endsWith(suffix) ? e.slice(0, -suffix.length).split('+')[0] : e;
}

function isSuperAdmin() {
    return appState.isAdminLoggedIn && appState.role === 'SUPERADMIN';
}

function authErrorMessage(err) {
    switch (err && err.code) {
        case 'auth/invalid-credential':
        case 'auth/invalid-login-credentials':
        case 'auth/wrong-password':
        case 'auth/user-not-found':
        case 'auth/invalid-email':
            return 'Username atau password salah.';
        case 'auth/user-disabled': return 'Akun ini diblokir. Hubungi SUPERADMIN.';
        case 'auth/too-many-requests': return 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.';
        case 'auth/network-request-failed': return 'Tidak ada koneksi internet.';
        case 'auth/email-already-in-use': return 'Username sudah dipakai akun lain.';
        case 'auth/weak-password': return 'Password terlalu lemah (minimal 6 karakter).';
        case 'auth/requires-recent-login': return 'Sesi sudah terlalu lama. Silakan login lagi, lalu ulangi.';
        default: return isPermissionDenied(err) ? 'Akses ditolak oleh server.' : 'Terjadi kesalahan. Coba lagi.';
    }
}

// ================= SESI =================

function initAuth() {
    auth.onAuthStateChanged(user => {
        if (ownRoleRef) { ownRoleRef.off(); ownRoleRef = null; }
        if (!user) { applySession(null, null); return; }

        // Pantau role sendiri: kalau SUPERADMIN menonaktifkan, mereset, atau
        // mengubah peran akun ini, perubahannya langsung berlaku.
        ownRoleRef = database.ref(`roles/${user.uid}`);
        ownRoleRef.on('value', snap => {
            const r = snap.val();
            if (!r || r.active !== true || !r.role) {
                showToast(r
                    ? 'Akun Anda dinonaktifkan. Hubungi SUPERADMIN.'
                    : 'Akun ini tidak punya akses (mungkin password baru saja direset). Silakan login ulang.', 'error');
                auth.signOut();
                return;
            }
            applySession(user, r);
        }, err => {
            console.error('Gagal membaca role:', err);
            showToast('Gagal memuat hak akses akun.', 'error');
            auth.signOut();
        });
    });
}

function applySession(user, roleData) {
    const wasLoggedIn = appState.isLoggedIn;

    if (user) {
        appState.isLoggedIn = true;
        appState.uid = user.uid;
        appState.username = roleData.username || emailToUsername(user.email);
        appState.adminName = roleData.nama || appState.username;
        appState.role = roleData.role;
        appState.isAdminLoggedIn = STAFF_ROLES.includes(roleData.role);
    } else {
        appState.isLoggedIn = false;
        appState.uid = null;
        appState.username = null;
        appState.adminName = null;
        appState.role = 'GUEST';
        appState.isAdminLoggedIn = false;
        lastLoginPassword = null;
    }

    // Akun dengan password default harus ganti password dulu sebelum bisa mengubah data.
    const mustChange = !!user && roleData.mustChangePassword === true;

    // Data dibaca untuk semua orang, termasuk tamu (aturan lama: tamu boleh melihat).
    // Listener diulang saat peran berubah karena SUPERADMIN butuh listener tambahan.
    if (listenersForRole !== appState.role) {
        stopRealtimeListeners();
        clearAccountData();
        startRealtimeListeners();
        listenersForRole = appState.role;
    }

    if (user) setAuthModal(false);
    setForcePasswordModal(mustChange);
    if (!user && appState.activeTab === 'profil') switchTab('dashboard');
    updateUIState();
    applyMemberLock();
    if (user && !wasLoggedIn && !mustChange) showToast(`Login berhasil. Selamat datang ${appState.adminName}`, 'success');
}

function requireLogin(message) {
    if (appState.isLoggedIn) return true;
    showToast(message || 'Silakan login terlebih dahulu.', 'info');
    setAuthModal(true);
    return false;
}

function setAuthModal(show) {
    document.getElementById('authModal')?.classList.toggle('hidden', !show);
    if (show) setTimeout(() => document.getElementById('loginUsername')?.focus(), 50);
}

function setForcePasswordModal(show) {
    const modal = document.getElementById('forcePasswordModal');
    if (!modal) return;
    const wasHidden = modal.classList.contains('hidden');
    modal.classList.toggle('hidden', !show);
    if (show && wasHidden) {
        document.getElementById('formForcePassword')?.reset();
        setTxt('forcePasswordName', appState.adminName || '');
        setTimeout(() => document.getElementById('forceNewPass')?.focus(), 50);
    }
}

function logout() {
    auth.signOut()
        .then(() => showToast('Anda telah logout.', 'info'))
        .catch(() => showToast('Gagal logout. Coba lagi.', 'error'));
}

// Tombol di sidebar: login kalau belum, logout kalau sudah.
function toggleAuthModal() {
    if (appState.isLoggedIn) logout();
    else setAuthModal(true);
}

// Tombol "Login Admin" di halaman yang khusus admin.
function promptAdminLogin() {
    if (!appState.isLoggedIn) return setAuthModal(true);
    if (confirm('Fitur ini khusus Admin. Keluar dari akun ini lalu login dengan akun Admin?')) logout();
}

// Cari email akun login yang aktif untuk username ini. Akun yang dibuat
// langsung di Console (mis. SUPERADMIN pertama) tidak punya entri, jadi
// dipakai email standar username@domain.
function resolveLoginEmail(username) {
    return database.ref(`usernames/${username}`).get()
        .then(snap => (snap.val() && snap.val().email) || usernameToEmail(username))
        .catch(() => usernameToEmail(username));
}

function handleLogin(e) {
    if (e) e.preventDefault();
    const username = document.getElementById('loginUsername').value.trim().toLowerCase();
    const password = document.getElementById('loginPassword').value;
    if (!username || !password) return showToast('Isi username dan password.', 'error');
    if (!USERNAME_PATTERN.test(username)) return showToast('Username atau password salah.', 'error');

    const btn = document.getElementById('loginSubmitBtn');
    if (btn) btn.disabled = true;
    lastLoginPassword = password;
    resolveLoginEmail(username)
        .then(email => auth.signInWithEmailAndPassword(email, password))
        .then(() => { document.getElementById('loginPassword').value = ''; })
        .catch(err => { lastLoginPassword = null; showToast(authErrorMessage(err), 'error'); })
        .finally(() => { if (btn) btn.disabled = false; });
}

// Layar wajib ganti password (akun baru / habis direset).
function handleForcePasswordChange(e) {
    if (e) e.preventDefault();
    const user = auth.currentUser;
    if (!user) return;
    const newPass = document.getElementById('forceNewPass').value;
    const confPass = document.getElementById('forceConfPass').value;

    if (newPass.length < 6) return showToast('Password baru minimal 6 karakter.', 'error');
    if (newPass !== confPass) return showToast('Password baru tidak cocok dengan konfirmasi!', 'error');
    if (lastLoginPassword && newPass === lastLoginPassword) return showToast('Password baru harus berbeda dari password default.', 'error');

    const btn = document.getElementById('forcePasswordBtn');
    if (btn) btn.disabled = true;
    user.updatePassword(newPass)
        .then(() => database.ref(`roles/${user.uid}/mustChangePassword`).set(false))
        .then(() => {
            lastLoginPassword = null;
            showToast('Password berhasil diganti. Selamat datang!', 'success');
            // Listener role sendiri akan menutup layar ini dan memuat data.
        })
        .catch(err => {
            if (err && err.code === 'auth/requires-recent-login') {
                showToast('Sesi sudah terlalu lama. Silakan login lagi dengan password default.', 'error');
                auth.signOut();
                return;
            }
            showToast(authErrorMessage(err), 'error');
        })
        .finally(() => { if (btn) btn.disabled = false; });
}

// Anggota hanya boleh mengajukan cuti / tukar shift atas nama sendiri.
// Rules di server juga menolak pengajuan atas nama orang lain.
function applyMemberLock() {
    const lock = appState.role === 'ANGGOTA';
    const ownName = MASTER_MEMBERS.includes(appState.adminName) ? appState.adminName : '';
    ['cutiNamaAnggota', 'tsPemohon'].forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        if (lock) el.value = ownName;
        el.disabled = lock;
        el.classList.toggle('bg-slate-100', lock);
    });
    if (lock) onCutiMemberChange();
}

// ================= PROFIL =================

function handleUpdateProfile(e) {
    if (e) e.preventDefault();
    const user = auth.currentUser;
    if (!user) return;

    const oldPass = document.getElementById('profOldPass').value;
    const newPass = document.getElementById('profNewPass').value;
    const confPass = document.getElementById('profConfPass').value;

    if (newPass.length < 6) return showToast('Password baru minimal 6 karakter.', 'error');
    if (newPass !== confPass) return showToast('Password baru tidak cocok dengan konfirmasi!', 'error');
    if (newPass === oldPass) return showToast('Password baru harus berbeda dari password lama.', 'error');

    const cred = firebase.auth.EmailAuthProvider.credential(user.email, oldPass);
    user.reauthenticateWithCredential(cred)
        .then(() => user.updatePassword(newPass))
        .then(() => {
            showToast('Password berhasil diubah.', 'success');
            document.getElementById('formProfile').reset();
        })
        .catch(err => {
            const wrongOld = ['auth/invalid-credential', 'auth/invalid-login-credentials', 'auth/wrong-password'].includes(err.code);
            showToast(wrongOld ? 'Password lama salah.' : authErrorMessage(err), 'error');
        });
}

// ================= MANAJEMEN AKUN (SUPERADMIN) =================

function renderAccountManagement() {
    const defaultInput = document.getElementById('defaultPasswordInput');
    if (defaultInput && document.activeElement !== defaultInput) defaultInput.value = appState.defaultPassword || '';
    setTxt('defaultPasswordStatus', appState.defaultPassword ? 'Sudah diatur' : 'Belum diatur: akun baru belum bisa dibuat');

    const tbody = document.getElementById('accountManagementBody');
    if (!tbody || !isSuperAdmin()) return;
    renderNewAccountMemberOptions();
    const entries = Object.entries(appState.roles || {})
        .filter(([, r]) => r)
        .sort(([, a], [, b]) => String(a.nama || '').localeCompare(String(b.nama || '')));
    if (!entries.length) {
        tbody.innerHTML = '<tr><td colspan="5" class="p-4 text-center text-slate-400">Belum ada akun.</td></tr>';
        return;
    }
    tbody.innerHTML = entries.map(([uid, r]) => {
        const isSelf = uid === appState.uid;
        const username = esc(r.username || (isSelf ? appState.username : '') || '-');
        const active = r.active === true;
        let status = active
            ? '<span class="px-2 py-1 rounded-full bg-emerald-100 text-emerald-700 font-bold">Aktif</span>'
            : '<span class="px-2 py-1 rounded-full bg-slate-200 text-slate-600 font-bold">Nonaktif</span>';
        if (r.mustChangePassword === true) {
            status += '<span class="px-2 py-1 rounded-full bg-amber-100 text-amber-800 font-bold" title="Masih memakai password default">Belum ganti password</span>';
        }
        let actions = '<span class="text-slate-400">Akun Anda</span>';
        if (!isSelf) {
            const id = esc(uid);
            actions = active
                ? `<button onclick="setManagedAccountActive('${id}', false)" class="px-2.5 py-1.5 rounded-lg bg-amber-100 text-amber-800 font-bold hover:bg-amber-200 whitespace-nowrap">Nonaktifkan</button>`
                : `<button onclick="setManagedAccountActive('${id}', true)" class="px-2.5 py-1.5 rounded-lg bg-emerald-100 text-emerald-800 font-bold hover:bg-emerald-200 whitespace-nowrap">Aktifkan</button>`;
            if (r.username) {
                actions += `<button onclick="resetManagedAccountPassword('${id}')" class="px-2.5 py-1.5 rounded-lg bg-blue-100 text-blue-700 font-bold hover:bg-blue-200 whitespace-nowrap">Reset Password</button>`;
            }
            actions += `<button onclick="deleteManagedAccount('${id}')" class="px-2.5 py-1.5 rounded-lg bg-rose-100 text-rose-700 font-bold hover:bg-rose-200 whitespace-nowrap">Hapus</button>`;
        }
        return `<tr class="align-middle">
            <td class="p-3 font-semibold break-words">${esc(r.nama || 'Tanpa nama')}</td>
            <td class="p-3 break-all">${username}</td>
            <td class="p-3">${esc(r.role || '-')}</td>
            <td class="p-3"><div class="flex flex-wrap gap-1.5">${status}</div></td>
            <td class="p-3"><div class="flex flex-wrap justify-end gap-1.5">${actions}</div></td>
        </tr>`;
    }).join('');
}

const OTHER_NAME = '__lainnya__';

// Dropdown nama untuk akun baru: daftar anggota (nama harus sama persis
// dengan data lama supaya riwayat cuti/kas tersambung), plus "Lainnya" untuk
// Admin/SPV yang bukan anggota. Anggota yang sudah punya akun tidak bisa dipilih.
function renderNewAccountMemberOptions() {
    const select = document.getElementById('newAccountMember');
    if (!select) return;
    const current = select.value;
    const taken = new Set(Object.values(appState.roles || {}).filter(Boolean).map(r => r.nama));
    select.innerHTML = '<option value="">-- Pilih Nama --</option>' +
        MASTER_MEMBERS.slice().sort().map(m => {
            const has = taken.has(m);
            return `<option value="${esc(m)}"${has ? ' disabled' : ''}>${esc(m)}${has ? ' (sudah punya akun)' : ''}</option>`;
        }).join('') +
        `<option value="${OTHER_NAME}">Lainnya (bukan anggota, mis. SPV)</option>`;
    if (current && [...select.options].some(o => o.value === current && !o.disabled)) select.value = current;
    onNewAccountMemberChange();
}

function onNewAccountMemberChange() {
    const isOther = document.getElementById('newAccountMember')?.value === OTHER_NAME;
    const other = document.getElementById('newAccountOtherName');
    if (!other) return;
    other.classList.toggle('hidden', !isOther);
    other.required = isOther;
}

function handleSaveDefaultPassword(e) {
    if (e) e.preventDefault();
    if (!isSuperAdmin()) return showToast('Hanya SUPERADMIN.', 'error');
    const value = document.getElementById('defaultPasswordInput').value;
    if (value.length < 6) return showToast('Password default minimal 6 karakter.', 'error');
    database.ref('admin/defaultPassword').set(value)
        .then(() => showToast('Password default disimpan. Berlaku untuk akun baru dan reset berikutnya.', 'success'))
        .catch(err => showWriteError(err, 'Gagal menyimpan password default.'));
}

function toggleDefaultPasswordVisible() {
    const input = document.getElementById('defaultPasswordInput');
    if (input) input.type = input.type === 'password' ? 'text' : 'password';
}

// Buat akun login baru dengan password default lewat instance kedua,
// supaya SUPERADMIN tidak ter-logout. Mengembalikan { uid, email }.
function createLoginAccount(username, preferFresh) {
    const secondary = getSecondaryAuth();
    const password = appState.defaultPassword;
    const attempt = email => secondary.createUserWithEmailAndPassword(email, password)
        .then(cred => secondary.signOut().then(() => ({ uid: cred.user.uid, email })));
    if (preferFresh) return attempt(freshEmailFor(username));
    // Username yang dulu pernah dipakai lalu dihapus masih tercatat di Auth;
    // dalam kasus itu pakai email pengganti.
    return attempt(usernameToEmail(username)).catch(err => {
        if (err && err.code === 'auth/email-already-in-use') return attempt(freshEmailFor(username));
        throw err;
    });
}

// Cek data akun baru. Mengembalikan pesan kesalahan, atau null kalau valid.
// reserved: username/nama yang sudah dipakai di batch yang sama (import).
function validateNewAccount({ nama, username, role, isOther }, reserved = { usernames: new Set(), names: new Set() }) {
    if (!nama) return isOther ? 'Isi nama lengkap.' : 'Pilih nama.';
    if (!USERNAME_PATTERN.test(username)) return 'Username 3–30 karakter: huruf kecil, angka, strip, atau garis bawah. Tanpa spasi dan titik.';
    if (!ASSIGNABLE_ROLES.includes(role)) return 'Hak akses tidak valid.';
    if (role === 'ANGGOTA' && !MASTER_MEMBERS.includes(nama)) return 'Akun ANGGOTA harus memakai nama dari daftar anggota.';
    if (isOther && MASTER_MEMBERS.includes(nama)) return `${nama} ada di daftar anggota. Pilih namanya langsung dari daftar.`;
    const roles = Object.values(appState.roles || {}).filter(Boolean);
    if ((appState.usernames || {})[username] || roles.some(r => r.username === username) || username === appState.username || reserved.usernames.has(username)) {
        return 'Username sudah dipakai.';
    }
    if (roles.some(r => r.nama === nama) || reserved.names.has(nama)) return `${nama} sudah punya akun.`;
    return null;
}

// Buat akun login (password default) + /roles + /usernames.
function createAccount({ nama, username, role }, extra = {}) {
    let created = null;
    return createLoginAccount(username, false)
        .then(acc => {
            created = acc;
            return database.ref().update({
                [`roles/${acc.uid}`]: {
                    role, nama, username, active: true, mustChangePassword: true,
                    createdAt: new Date().toISOString(),
                    createdBy: appState.adminName,
                    ...extra
                },
                [`usernames/${username}`]: { uid: acc.uid, email: acc.email }
            });
        })
        .catch(err => {
            console.error(err);
            const e = new Error(created
                ? 'Akun login sudah dibuat, tapi hak akses gagal disimpan. Coba lagi dengan username yang sama.'
                : authErrorMessage(err));
            throw e;
        });
}

function handleCreateAccount(e) {
    if (e) e.preventDefault();
    if (!isSuperAdmin()) return showToast('Hanya SUPERADMIN yang dapat membuat akun.', 'error');
    if (!appState.defaultPassword) return showToast('Atur password default dulu (di atas form ini).', 'error');

    const picked = document.getElementById('newAccountMember').value;
    const isOther = picked === OTHER_NAME;
    const account = {
        nama: isOther ? document.getElementById('newAccountOtherName').value.trim() : picked,
        username: document.getElementById('newAccountUsername').value.trim().toLowerCase(),
        role: document.getElementById('newAccountRole').value,
        isOther
    };
    const problem = validateNewAccount(account);
    if (problem) return showToast(problem, 'error');

    const btn = document.getElementById('createAccountBtn');
    if (btn) btn.disabled = true;
    createAccount(account)
        .then(() => {
            document.getElementById('formCreateAccount').reset();
            onNewAccountMemberChange();
            showToast(`Akun ${account.nama} dibuat. Login: "${account.username}" + password default, lalu wajib ganti password.`, 'success');
        })
        .catch(err => showToast(err.message, 'error'))
        .finally(() => { if (btn) btn.disabled = false; });
}

function resetManagedAccountPassword(uid) {
    if (!isSuperAdmin()) return showToast('Akses ditolak. Hanya SUPERADMIN.', 'error');
    const r = (appState.roles || {})[uid];
    if (!r || uid === appState.uid) return showToast('Password akun Anda sendiri diganti lewat form Pengaturan Profil.', 'error');
    if (!r.username) return showToast('Akun ini dibuat lewat Console dan tidak punya username di aplikasi.', 'error');
    if (!appState.defaultPassword) return showToast('Atur password default dulu.', 'error');
    if (!confirm(`Reset password ${r.nama} (${r.username}) ke password default?\n\nSaat login berikutnya ${r.nama} wajib mengganti password. Kalau sedang login, ${r.nama} akan langsung ter-logout.`)) return;

    let created = null;
    createLoginAccount(r.username, true)
        .then(acc => {
            created = acc;
            const { resetAt, resetBy, ...rest } = r;
            return database.ref().update({
                [`roles/${acc.uid}`]: { ...rest, mustChangePassword: true, resetAt: new Date().toISOString(), resetBy: appState.adminName },
                [`roles/${uid}`]: null,
                [`usernames/${r.username}`]: { uid: acc.uid, email: acc.email }
            });
        })
        .then(() => showToast(`Password ${r.nama} direset ke password default.`, 'success'))
        .catch(err => {
            console.error(err);
            showToast(created ? 'Reset gagal disimpan. Coba lagi.' : authErrorMessage(err), 'error');
        });
}

function setManagedAccountActive(uid, active) {
    if (!isSuperAdmin()) return showToast('Akses ditolak. Hanya SUPERADMIN.', 'error');
    const r = (appState.roles || {})[uid];
    if (!r || uid === appState.uid) return showToast('Akun Anda sendiri tidak dapat dinonaktifkan.', 'error');
    const action = active ? 'mengaktifkan' : 'menonaktifkan';
    if (!confirm(`Yakin ${action} akun ${r.nama || 'ini'}?`)) return;
    database.ref(`roles/${uid}/active`).set(!!active)
        .then(() => showToast(`Akun berhasil ${active ? 'diaktifkan' : 'dinonaktifkan'}.`, 'success'))
        .catch(err => showWriteError(err, 'Gagal mengubah status akun.'));
}

function deleteManagedAccount(uid) {
    if (!isSuperAdmin()) return showToast('Akses ditolak. Hanya SUPERADMIN.', 'error');
    const r = (appState.roles || {})[uid];
    if (!r || uid === appState.uid) return showToast('Akun Anda sendiri tidak dapat dihapus.', 'error');
    if (!confirm(`Hapus akun ${r.nama || 'ini'}?\n\nAkun tidak bisa dipakai lagi. Kalau hanya sementara, pakai "Nonaktifkan" saja.`)) return;
    const updates = { [`roles/${uid}`]: null };
    const mapped = r.username && (appState.usernames || {})[r.username];
    if (mapped && mapped.uid === uid) updates[`usernames/${r.username}`] = null; // username bisa dipakai lagi
    database.ref().update(updates)
        .then(() => showToast('Akun dihapus.', 'success'))
        .catch(err => showWriteError(err, 'Gagal menghapus akun.'));
}
