// Notifikasi email ke approver, dikirim lewat Gmail (Apps Script) atau Brevo.
//
// Aplikasi hanya memberi tahu Apps Script ("ada cuti baru, id X") beserta token
// login. Apps Script (apps-script/notifikasi.gs) memeriksa token, membaca setting
// dari database, lalu mengirim email: langsung dari akun Google pemilik script
// (GMAIL), atau lewat API Brevo (BREVO). API key Brevo tidak pernah ada di browser.
//
//   /notifRelay/url        URL Web App Apps Script (boleh dibaca semua; ditulis SUPERADMIN)
//   /admin/notifikasi      setting pengirim & penerima (hanya SUPERADMIN)
//   /admin/brevoApiKey     API key Brevo (hanya bisa DITULIS SUPERADMIN; tidak bisa dibaca dari aplikasi)

const NOTIF_EVENTS = [
    { key: 'cuti', label: 'Pengajuan cuti baru', hint: 'Biasanya SPV yang menyetujui cuti.' },
    { key: 'tukarShift', label: 'Pengajuan tukar shift baru', hint: 'Biasanya SUPERADMIN yang menyetujui tukar shift.' }
];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Draf setting yang sedang diedit di halaman (disimpan saat klik Simpan).
let notifDraft = null;

function defaultNotifSettings() {
    return {
        enabled: false,
        provider: 'GMAIL',
        senderName: 'Sistem Kas Internal JT RDF',
        senderEmail: '',
        appUrl: location.origin + location.pathname,
        events: {
            cuti: { enabled: true, recipients: [] },
            tukarShift: { enabled: true, recipients: [] }
        }
    };
}

function normalizeNotifSettings(raw) {
    const base = defaultNotifSettings();
    const s = { ...base, ...(raw || {}) };
    if (s.provider !== 'BREVO') s.provider = 'GMAIL';
    s.events = {};
    NOTIF_EVENTS.forEach(({ key }) => {
        const ev = (raw && raw.events && raw.events[key]) || base.events[key];
        const list = Array.isArray(ev.recipients) ? ev.recipients : Object.values(ev.recipients || {});
        s.events[key] = { enabled: ev.enabled !== false, recipients: list.filter(Boolean) };
    });
    return s;
}

// ================= PEMICU (dipanggil setelah pengajuan tersimpan) =================

function notifyApprovers(type, id) {
    const url = appState.notifRelayUrl;
    const user = auth.currentUser;
    if (!url || !user || !id) return;
    user.getIdToken()
        .then(idToken => fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain' }, // hindari preflight CORS ke Apps Script
            body: JSON.stringify({ action: type, id, idToken })
        }))
        .then(res => res.json())
        .then(out => { if (!out.ok) console.warn('Notifikasi email tidak terkirim:', out.error); })
        .catch(err => console.warn('Notifikasi email gagal:', err));
}

// ================= HALAMAN SETTING (SUPERADMIN) =================

function renderNotifSettings() {
    if (!isSuperAdmin() || !document.getElementById('notifSettingsBox')) return;
    if (!notifDraft) notifDraft = { ...normalizeNotifSettings(appState.notifSettings), relayUrl: appState.notifRelayUrl || '' };
    const s = notifDraft;

    const setVal = (id, v) => { const el = document.getElementById(id); if (el && document.activeElement !== el) el.value = v ?? ''; };
    document.getElementById('notifEnabled').checked = !!s.enabled;
    setVal('notifProvider', s.provider);
    applyNotifProviderView(s.provider);
    setVal('notifRelayUrlInput', s.relayUrl);
    setVal('notifSenderName', s.senderName);
    setVal('notifSenderEmail', s.senderEmail);
    setVal('notifAppUrl', s.appUrl);

    const keyAt = appState.notifSettings && appState.notifSettings.apiKeyUpdatedAt;
    setTxt('notifApiKeyStatus', keyAt
        ? `Sudah diatur (${new Date(keyAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}). Kosongkan kalau tidak ingin mengganti.`
        : 'Belum diatur.');

    const box = document.getElementById('notifEventsBox');
    if (box) {
        box.innerHTML = NOTIF_EVENTS.map(({ key, label, hint }) => {
            const ev = s.events[key];
            const chips = ev.recipients.length
                ? ev.recipients.map((email, i) => `
                    <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-xs">
                        ${esc(email)}
                        <button type="button" onclick="removeNotifRecipient('${key}', ${i})" title="Hapus" class="text-slate-400 hover:text-rose-600"><i class="fa-solid fa-xmark"></i></button>
                    </span>`).join('')
                : '<span class="text-xs text-slate-400">Belum ada penerima.</span>';
            return `
            <div class="rounded-xl border border-slate-200 p-4 space-y-3">
                <div class="flex items-center justify-between gap-3">
                    <div>
                        <h4 class="text-sm font-bold text-slate-800">${esc(label)}</h4>
                        <p class="text-[11px] text-slate-500">${esc(hint)}</p>
                    </div>
                    <label class="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer">
                        <input type="checkbox" ${ev.enabled ? 'checked' : ''} onchange="notifDraft.events['${key}'].enabled = this.checked"> Aktif
                    </label>
                </div>
                <div class="flex flex-wrap gap-2">${chips}</div>
                <div class="flex gap-2">
                    <input type="email" id="notifAdd_${key}" placeholder="email penerima" autocomplete="off"
                        onkeydown="if (event.key === 'Enter') { event.preventDefault(); addNotifRecipient('${key}'); }"
                        class="flex-1 text-sm border border-slate-300 rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-blue-500">
                    <button type="button" onclick="addNotifRecipient('${key}')" class="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-xl"><i class="fa-solid fa-plus mr-1"></i>Tambah</button>
                </div>
            </div>`;
        }).join('');
    }
}

// Kolom khusus Brevo (email pengirim, API key) hanya tampil kalau Brevo dipilih.
function applyNotifProviderView(provider) {
    document.querySelectorAll('[data-brevo-only]').forEach(el => el.classList.toggle('hidden', provider !== 'BREVO'));
    setTxt('notifProviderHint', provider === 'BREVO'
        ? 'Butuh akun Brevo, email pengirim terverifikasi, dan API key.'
        : 'Email dikirim dari akun Google pemilik Apps Script (maks. 100 email/hari untuk Gmail biasa).');
}

function onNotifProviderChange() {
    readNotifForm();
    applyNotifProviderView(notifDraft.provider);
}

function addNotifRecipient(key) {
    readNotifForm();
    const input = document.getElementById(`notifAdd_${key}`);
    const email = (input?.value || '').trim().toLowerCase();
    if (!EMAIL_PATTERN.test(email)) return showToast('Format email tidak valid.', 'error');
    const list = notifDraft.events[key].recipients;
    if (list.includes(email)) return showToast('Email sudah ada di daftar.', 'info');
    if (list.length >= 10) return showToast('Maksimal 10 penerima per kejadian.', 'error');
    list.push(email);
    renderNotifSettings();
    document.getElementById(`notifAdd_${key}`)?.focus();
}

function removeNotifRecipient(key, index) {
    readNotifForm();
    notifDraft.events[key].recipients.splice(index, 1);
    renderNotifSettings();
}

function readNotifForm() {
    notifDraft.enabled = document.getElementById('notifEnabled').checked;
    notifDraft.provider = document.getElementById('notifProvider').value === 'BREVO' ? 'BREVO' : 'GMAIL';
    notifDraft.senderName = document.getElementById('notifSenderName').value.trim();
    notifDraft.senderEmail = document.getElementById('notifSenderEmail').value.trim().toLowerCase();
    notifDraft.appUrl = document.getElementById('notifAppUrl').value.trim();
    notifDraft.relayUrl = document.getElementById('notifRelayUrlInput').value.trim();
}

function handleSaveNotifSettings(e) {
    if (e) e.preventDefault();
    if (!isSuperAdmin()) return showToast('Hanya SUPERADMIN.', 'error');
    readNotifForm();
    const s = notifDraft;
    const relayUrl = s.relayUrl;
    const apiKey = document.getElementById('notifApiKey').value.trim();

    if (relayUrl && !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(relayUrl)) {
        return showToast('URL Apps Script harus berbentuk https://script.google.com/macros/s/.../exec', 'error');
    }
    if (s.senderEmail && !EMAIL_PATTERN.test(s.senderEmail)) return showToast('Email pengirim tidak valid.', 'error');
    if (s.enabled) {
        if (!relayUrl) return showToast('Isi URL Apps Script sebelum mengaktifkan notifikasi.', 'error');
        if (!s.senderName) return showToast('Nama pengirim wajib diisi.', 'error');
        if (s.provider === 'BREVO') {
            if (!s.senderEmail) return showToast('Email pengirim wajib diisi untuk Brevo.', 'error');
            if (!apiKey && !(appState.notifSettings && appState.notifSettings.apiKeyUpdatedAt)) return showToast('Isi API key Brevo.', 'error');
        }
    }

    const updates = {
        'admin/notifikasi': {
            enabled: s.enabled,
            provider: s.provider,
            senderName: s.senderName,
            senderEmail: s.senderEmail,
            appUrl: s.appUrl,
            events: s.events,
            apiKeyUpdatedAt: apiKey ? new Date().toISOString() : ((appState.notifSettings && appState.notifSettings.apiKeyUpdatedAt) || null),
            updatedAt: new Date().toISOString(),
            updatedBy: appState.adminName
        },
        'notifRelay/url': relayUrl || null
    };
    if (apiKey) updates['admin/brevoApiKey'] = apiKey;

    database.ref().update(updates)
        .then(() => {
            document.getElementById('notifApiKey').value = '';
            notifDraft = null; // muat ulang dari database
            showToast('Setting notifikasi disimpan.', 'success');
        })
        .catch(err => showWriteError(err, 'Gagal menyimpan setting notifikasi.'));
}

// Email tes ke semua penerima di setting.
function sendNotifTest() {
    runNotifTest(null, 'notifTestBtn');
}

// Email tes ke satu alamat (form tersembunyi "Tes kirim ke email tertentu").
function sendNotifTestTo() {
    const to = (document.getElementById('notifTestTo')?.value || '').trim().toLowerCase();
    if (!EMAIL_PATTERN.test(to)) return showToast('Isi email tujuan yang valid.', 'error');
    runNotifTest(to, 'notifTestToBtn');
}

function runNotifTest(to, buttonId) {
    if (!isSuperAdmin()) return showToast('Hanya SUPERADMIN.', 'error');
    const url = appState.notifRelayUrl;
    if (!url) return showToast('Simpan URL Apps Script dulu.', 'error');
    const btn = document.getElementById(buttonId);
    if (btn) btn.disabled = true;
    showToast('Mengirim email tes...', 'info');
    auth.currentUser.getIdToken()
        .then(idToken => fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain' },
            body: JSON.stringify(to ? { action: 'test', to, idToken } : { action: 'test', idToken })
        }))
        .then(res => res.json())
        .then(out => {
            if (out.ok) showToast(`Email tes terkirim ke: ${(out.sentTo || []).join(', ')}`, 'success');
            else showToast(`Email tes gagal: ${out.error}`, 'error');
        })
        .catch(err => {
            console.error(err);
            showToast('Tidak bisa menghubungi Apps Script. Periksa URL dan pastikan Web App di-deploy untuk "Anyone".', 'error');
        })
        .finally(() => { if (btn) btn.disabled = false; });
}
