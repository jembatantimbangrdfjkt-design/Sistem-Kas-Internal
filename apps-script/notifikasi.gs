/**
 * Pengirim notifikasi email untuk Sistem Kas Internal JT RDF.
 * Cara kirim diatur di aplikasi (Pengaturan -> Notifikasi Email):
 *   GMAIL : dikirim langsung dari akun Google pemilik script ini (MailApp)
 *   BREVO : dikirim lewat API Brevo
 *
 * Aplikasi web memanggil Web App ini setelah ada pengajuan cuti / tukar shift.
 * Script ini:
 *   1. memeriksa token login Firebase pengirim permintaan,
 *   2. membaca data pengajuan, setting, dan API key Brevo dari Realtime Database,
 *   3. mengirim email (Gmail atau Brevo), lalu menandai pengajuan supaya tidak dikirim dua kali.
 *
 * CARA PASANG (sekali saja):
 *   1. Login ke Google dengan akun yang punya akses Owner/Editor ke project Firebase
 *      "kas-database-7a19b" (script ini membaca database memakai izin akun tersebut).
 *   2. Buka https://script.google.com -> New project. Beri nama "Notifikasi Kas RDF".
 *   3. Salin isi file ini ke Code.gs.
 *   4. Project Settings -> centang "Show appsscript.json manifest file in editor",
 *      lalu ganti isi appsscript.json dengan file apps-script/appsscript.json dari repo.
 *   5. Deploy -> New deployment -> Type: Web app
 *        Execute as: Me
 *        Who has access: Anyone
 *      Izinkan akses yang diminta, lalu salin "Web app URL" (berakhiran /exec).
 *   6. Di aplikasi: Pengaturan -> Notifikasi Email -> tempel URL itu, pilih cara kirim,
 *      isi penerima, Simpan, lalu kirim email tes.
 *
 * Untuk GMAIL, email terkirim atas nama akun Google yang men-deploy script ini.
 *
 * Kalau kode ini diubah: Deploy -> Manage deployments -> edit -> Version: New version.
 * (URL tetap sama.)
 */

const FIREBASE_DB_URL = 'https://kas-database-7a19b-default-rtdb.asia-southeast1.firebasedatabase.app';
// Web API key Firebase (bukan rahasia; sama dengan yang ada di js/firebase.js).
const FIREBASE_WEB_API_KEY = 'AIzaSyALnbhMzsnobrtXeqAVY45YTlSfDXGdNVg';
const STAFF_ROLES = ['ADMIN', 'SPV', 'SUPERADMIN'];

function doPost(e) {
  let out;
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    out = handleRequest(req);
  } catch (err) {
    out = { ok: false, error: String(err && err.message || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return ContentService.createTextOutput('Notifikasi Kas RDF aktif.');
}

function handleRequest(req) {
  const uid = verifyIdToken(req.idToken);
  const role = dbGet('roles/' + uid);
  if (!role || role.active !== true || role.mustChangePassword === true) throw new Error('Akun tidak punya akses.');

  const cfg = dbGet('admin/notifikasi') || {};
  const apiKey = dbGet('admin/brevoApiKey');

  if (req.action === 'test') {
    if (role.role !== 'SUPERADMIN') throw new Error('Hanya SUPERADMIN yang bisa mengirim email tes.');
    // "to" = tes ke satu alamat tertentu; tanpa "to" = ke semua penerima di setting.
    let all;
    if (req.to) {
      const to = String(req.to).trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) throw new Error('Email tujuan tidak valid.');
      all = [to];
    } else {
      all = uniq([].concat(recipientsOf(cfg, 'cuti'), recipientsOf(cfg, 'tukarShift')));
    }
    if (!all.length) throw new Error('Belum ada penerima.');
    sendEmail(cfg, apiKey, all, 'Email tes - Sistem Kas Internal JT RDF', layout(
      'Email tes berhasil',
      '<p>Pengaturan notifikasi email sudah benar. Email ini dikirim oleh ' + esc(role.nama) + '.</p>',
      cfg.appUrl));
    return { ok: true, sentTo: all };
  }

  const kinds = {
    cuti: { path: 'cuti', build: buildCutiEmail },
    tukarShift: { path: 'tukar_shift', build: buildTukarShiftEmail }
  };
  const kind = kinds[req.action];
  if (!kind) throw new Error('Permintaan tidak dikenal.');
  if (!/^[-\w]{10,40}$/.test(String(req.id || ''))) throw new Error('ID tidak valid.');

  if (!cfg.enabled) return { ok: true, skipped: 'notifikasi nonaktif' };
  const ev = (cfg.events || {})[req.action] || {};
  if (ev.enabled === false) return { ok: true, skipped: 'kejadian ini nonaktif' };
  const to = recipientsOf(cfg, req.action);
  if (!to.length) return { ok: true, skipped: 'belum ada penerima' };

  // Kunci supaya dua permintaan untuk pengajuan yang sama tidak mengirim dua email.
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const path = kind.path + '/' + req.id;
    const item = dbGet(path);
    if (!item) throw new Error('Pengajuan tidak ditemukan.');
    if (item.notifikasiEmail && item.notifikasiEmail.terkirim) return { ok: true, skipped: 'sudah dikirim' };
    if (String(item.status || 'PENDING').toUpperCase() !== 'PENDING') return { ok: true, skipped: 'bukan pengajuan baru' };

    const mail = kind.build(item);
    try {
      sendEmail(cfg, apiKey, to, mail.subject, layout(mail.title, mail.body, cfg.appUrl));
      dbPatch(path + '/notifikasiEmail', { terkirim: new Date().toISOString(), jumlahPenerima: to.length });
      return { ok: true, sentTo: to };
    } catch (err) {
      dbPatch(path + '/notifikasiEmail', { gagal: String(err.message || err).slice(0, 300), waktu: new Date().toISOString() });
      throw err;
    }
  } finally {
    lock.releaseLock();
  }
}

// ---------- isi email ----------

function buildCutiEmail(c) {
  return {
    subject: 'Pengajuan cuti: ' + c.nama + ' (' + c.tglMulai + ' s/d ' + c.tglSelesai + ')',
    title: 'Pengajuan cuti baru menunggu persetujuan',
    body: table([
      ['Nama', c.nama],
      ['Tanggal', c.tglMulai + ' s/d ' + c.tglSelesai],
      ['Durasi', (c.durasi || '-') + ' hari'],
      ['Alasan', c.alasan],
      ['Diajukan', c.tglPengajuan]
    ])
  };
}

function buildTukarShiftEmail(t) {
  return {
    subject: 'Pengajuan tukar shift: ' + t.pemohon + ' dengan ' + t.pengganti,
    title: 'Pengajuan tukar shift baru menunggu persetujuan',
    body: table([
      ['Pemohon', t.pemohon],
      ['Tanggal shift pemohon', t.tglShiftPemohon],
      ['Pengganti', t.pengganti],
      ['Tanggal shift pengganti', t.tglShiftPengganti || '-'],
      ['Alasan', t.alasan],
      ['Diajukan', t.tglPengajuan]
    ])
  };
}

function table(rows) {
  return '<table cellpadding="6" style="border-collapse:collapse;font-size:14px">' + rows.map(function (r) {
    return '<tr><td style="color:#64748b;vertical-align:top;white-space:nowrap">' + esc(r[0]) +
      '</td><td style="color:#0f172a;font-weight:600">' + esc(r[1] == null ? '-' : r[1]) + '</td></tr>';
  }).join('') + '</table>';
}

function layout(title, body, appUrl) {
  const button = appUrl
    ? '<p style="margin-top:24px"><a href="' + esc(appUrl) + '" style="background:#2563eb;color:#fff;padding:10px 18px;border-radius:10px;text-decoration:none;font-weight:600">Buka aplikasi</a></p>'
    : '';
  return '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#0f172a">' +
    '<h2 style="font-size:18px">' + esc(title) + '</h2>' + body + button +
    '<p style="margin-top:28px;font-size:12px;color:#94a3b8">Email otomatis dari Sistem Kas Internal Jembatan Timbang RDF Jakarta.</p></div>';
}

// ---------- pengiriman ----------

function sendEmail(cfg, apiKey, to, subject, html) {
  if (cfg.provider === 'BREVO') return sendBrevo(cfg, apiKey, to, subject, html);
  return sendGmail(cfg, to, subject, html);
}

function sendGmail(cfg, to, subject, html) {
  if (MailApp.getRemainingDailyQuota() < to.length) throw new Error('Kuota kirim Gmail hari ini sudah habis. Coba lagi besok.');
  MailApp.sendEmail({
    to: to.join(','),
    subject: subject,
    htmlBody: html,
    name: cfg.senderName || 'Sistem Kas RDF'
  });
}

function sendBrevo(cfg, apiKey, to, subject, html) {
  if (!apiKey) throw new Error('API key Brevo belum diatur.');
  if (!cfg.senderEmail) throw new Error('Email pengirim belum diatur.');
  const res = UrlFetchApp.fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'post',
    contentType: 'application/json',
    headers: { 'api-key': apiKey, accept: 'application/json' },
    payload: JSON.stringify({
      sender: { name: cfg.senderName || 'Sistem Kas RDF', email: cfg.senderEmail },
      to: to.map(function (email) { return { email: email }; }),
      subject: subject,
      htmlContent: html
    }),
    muteHttpExceptions: true
  });
  const code = res.getResponseCode();
  if (code < 200 || code >= 300) {
    let msg = res.getContentText();
    try { msg = JSON.parse(msg).message || msg; } catch (e) {}
    throw new Error('Brevo menolak (' + code + '): ' + msg);
  }
}

// ---------- Firebase ----------

function verifyIdToken(idToken) {
  if (!idToken) throw new Error('Belum login.');
  const res = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + FIREBASE_WEB_API_KEY, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({ idToken: idToken }),
    muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) throw new Error('Sesi login tidak valid. Coba login ulang.');
  const users = JSON.parse(res.getContentText()).users || [];
  if (!users.length || !users[0].localId) throw new Error('Sesi login tidak valid.');
  return users[0].localId;
}

function dbRequest(path, options) {
  const res = UrlFetchApp.fetch(FIREBASE_DB_URL + '/' + path + '.json', Object.assign({
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    muteHttpExceptions: true
  }, options || {}));
  const code = res.getResponseCode();
  if (code !== 200) throw new Error('Gagal mengakses database (' + code + '). Pastikan akun Apps Script punya akses ke project Firebase.');
  return JSON.parse(res.getContentText());
}

function dbGet(path) { return dbRequest(path); }

function dbPatch(path, obj) {
  return dbRequest(path, { method: 'patch', contentType: 'application/json', payload: JSON.stringify(obj) });
}

// ---------- util ----------

function recipientsOf(cfg, key) {
  const ev = (cfg.events || {})[key] || {};
  const list = Array.isArray(ev.recipients) ? ev.recipients : Object.keys(ev.recipients || {}).map(function (k) { return ev.recipients[k]; });
  return uniq(list.filter(function (x) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(x)); }));
}

function uniq(arr) {
  return arr.filter(function (x, i) { return arr.indexOf(x) === i; });
}

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
