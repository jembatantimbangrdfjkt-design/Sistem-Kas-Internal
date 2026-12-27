// Tema musiman yang berganti sendiri: Tahun Baru 2027, persiapan Ramadan,
// Ramadan, lalu Idul Fitri. Berdiri sendiri: tidak membaca atau menulis data kas.
//
// Mencoba tanggal lain (WIB): ?tanggal=2027-02-08 atau ?tanggal=2027-03-09T23:59:50
// Tanpa tema: ?tema=mati

(() => {
    // ================= TANGGAL (WIB) =================
    // Ramadan dan Idul Fitri masih perkiraan kalender pemerintah. Setelah sidang
    // isbat, cukup ubah dua tanggal ini kalau hasilnya berbeda, lalu naikkan ?v=
    // untuk file ini di index.html.
    const AWAL_RAMADAN = '2027-02-08';
    const IDUL_FITRI = '2027-03-10';

    const TAHUN_BARU = '2027-01-01';
    const MULAI_PERSIAPAN_RAMADAN = '2027-01-08';
    const TEMA_SELESAI = '2027-03-24';

    const wib = s => Date.parse(`${s.includes('T') ? s : s + 'T00:00:00'}+07:00`);
    const HARI_MS = 86400000;
    const tanggalPanjang = s => new Date(wib(s)).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });

    // Setiap fase berlaku dari `mulai` sampai fase berikutnya mulai.
    const FASE = [
        {
            mulai: '2026-12-01', palet: 'tahun-baru', kembangApi: true,
            judul: 'Menuju Tahun Baru <b>2027</b>',
            teks: () => 'Terima kasih atas kerja keras tim Jembatan Timbang RDF Plant Jakarta sepanjang 2026.',
            target: TAHUN_BARU, menuju: 'Menuju 1 Januari 2027'
        },
        {
            mulai: TAHUN_BARU, palet: 'tahun-baru', kembangApi: true,
            judul: 'Selamat Tahun Baru <b>2027</b>',
            teks: () => 'Semoga tahun ini lancar, sehat, dan selamat untuk seluruh tim Jembatan Timbang RDF Plant Jakarta.',
            layar: '2027'
        },
        {
            mulai: MULAI_PERSIAPAN_RAMADAN, palet: 'persiapan', ornamen: 'lentera',
            judul: 'Menyambut <b>Ramadan 1448 H</b>',
            teks: () => `Insyaallah puasa pertama ${tanggalPanjang(AWAL_RAMADAN)}. Mari siapkan diri dan jadwal kerja dari sekarang.`,
            target: AWAL_RAMADAN, menuju: 'Menuju Ramadan'
        },
        {
            mulai: AWAL_RAMADAN, palet: 'ramadan', ornamen: 'lentera',
            judul: 'Selamat Menunaikan <b>Ibadah Puasa</b>',
            teks: kini => `Hari ke-${Math.floor((kini - wib(AWAL_RAMADAN)) / HARI_MS) + 1} Ramadan 1448 H. Semoga ibadah dan pekerjaan kita dilancarkan.`,
            target: IDUL_FITRI, menuju: 'Menuju Idul Fitri'
        },
        {
            mulai: IDUL_FITRI, palet: 'idul-fitri', ornamen: 'ketupat', kembangApi: true,
            judul: 'Selamat <b>Idul Fitri 1448 H</b>',
            teks: () => 'Mohon maaf lahir dan batin dari seluruh tim Jembatan Timbang RDF Plant Jakarta.',
            layar: '1448 H'
        },
        { mulai: TEMA_SELESAI, selesai: true }
    ];
    const faseSaat = kini => FASE.filter(f => kini >= wib(f.mulai)).pop();

    const param = new URLSearchParams(location.search);
    const dashboard = document.getElementById('content-dashboard');
    if (param.get('tema') === 'mati' || !dashboard) return;

    const simulasi = param.get('tanggal') ? wib(param.get('tanggal')) : NaN;
    const geser = Number.isNaN(simulasi) ? 0 : simulasi - Date.now();
    const sekarang = () => Date.now() + geser;

    // ================= GAMBAR =================
    const lentera = (x, tali, s) => `
        <g transform="translate(${x} 0)"><g class="tb-ayun">
            <path d="M0 0v${tali}" stroke="var(--tm-aksen)" stroke-width="1.5"/>
            <g transform="translate(0 ${tali}) scale(${s})">
                <circle cy="4" r="4" fill="none" stroke="var(--tm-aksen)" stroke-width="2"/>
                <path d="M0 8c9 3 13 8 14 14h-28c1-6 5-11 14-14z" fill="var(--tm-aksen)"/>
                <path d="M-14 24h28l5 18-9 20h-20l-9-20z" fill="#fff1c4"/>
                <path d="M-14 24h28l5 18-9 20h-20l-9-20zM0 24v38M-19 42h38M-7 24l-3 18 5 20M7 24l3 18-5 20" fill="none" stroke="var(--tm-aksen)" stroke-width="2.5" stroke-linejoin="round"/>
                <path d="M-12 64h24l4 7h-32z" fill="var(--tm-aksen)"/>
            </g>
        </g></g>`;
    const ketupat = (x, tali, s) => `
        <g transform="translate(${x} 0)"><g class="tb-ayun">
            <path d="M0 0v${tali}" stroke="var(--tm-aksen)" stroke-width="1.5"/>
            <g transform="translate(0 ${tali}) scale(${s})">
                <path d="M-5 60c-2 12-8 18-13 26M5 60c2 12 8 18 13 26M0 62v28" fill="none" stroke="#b9dc6a" stroke-width="4" stroke-linecap="round"/>
                <g transform="translate(0 34) rotate(45)">
                    <path d="M-24-24h48v48h-48z" fill="#8cc63f"/>
                    <path d="M-24-24h12v12h-12zM0-24h12v12H0zM-12-12h12v12h-12zM12-12h12v12H12zM-24 0h12v12h-12zM0 0h12v12H0zM-12 12h12v12h-12zM12 12h12v12H12z" fill="#ffe07a"/>
                </g>
            </g>
        </g></g>`;
    const ORNAMEN = {
        lentera: `<path d="M122 26a36 36 0 1 0 26 60a30 30 0 1 1-26-60z" fill="var(--tm-aksen)"/>
            ${lentera(34, 34, 1)}${lentera(196, 62, 1.15)}`,
        ketupat: `${ketupat(40, 30, 0.95)}${ketupat(116, 62, 1.1)}${ketupat(192, 20, 0.95)}`
    };
    const TRUK = `
        <svg viewBox="0 0 300 74" aria-hidden="true">
            <path d="M62 8h122v38H62zM190 18h26l16 15v13h-42z" fill="var(--tm-aksen)"/>
            <path d="M205 23h9l10 10h-19z" fill="var(--tm-malam-2)"/>
            <path d="M82 8v38M102 8v38M122 8v38M142 8v38M162 8v38" stroke="#000" stroke-opacity=".2" stroke-width="2"/>
            <g fill="#060b1a" stroke="#d5ddf0" stroke-width="3">
                <circle cx="84" cy="49" r="7"/><circle cx="104" cy="49" r="7"/><circle cx="162" cy="49" r="7"/><circle cx="212" cy="49" r="7"/>
            </g>
            <path d="M30 58h240v6H30z" fill="#e4e9f2"/>
            <path d="M0 74l30-16v16zM300 74l-30-16v16zM60 64h12v10H60zM144 64h12v10h-12zM228 64h12v10h-12z" fill="#e4e9f2" fill-opacity=".5"/>
        </svg>`;

    // ---------- Kembang api ----------
    // Dua tempat: terus-menerus di dalam banner, dan sebentar di seluruh layar
    // saat halaman dibuka serta saat fase berganti. Tidak menghalangi klik.
    const tanpaGerak = matchMedia('(prefers-reduced-motion: reduce)');
    const acak = (a, b) => a + Math.random() * (b - a);

    function buatKembangApi(canvas, { warna, jeda, percikanPerLedakan, laju, saatSelesai }) {
        const ctx = canvas.getContext('2d');
        let roket = [], percikan = [];
        let berjalan = false, terlihat = true;
        let selesaiPada = 0, roketBerikut = 0, frameLalu = 0;

        function ledakkan(x, y) {
            const c = warna[Math.floor(Math.random() * warna.length)];
            const c2 = warna[Math.floor(Math.random() * warna.length)];
            const besar = acak(0.75, 1.25);
            for (let i = 0; i < percikanPerLedakan; i++) {
                const arah = (i / percikanPerLedakan) * Math.PI * 2 + acak(-0.05, 0.05);
                const v = laju * besar * (i % 3 ? acak(0.85, 1) : acak(0.3, 0.6));
                percikan.push({ x, y, vx: Math.cos(arah) * v, vy: Math.sin(arah) * v, umur: 0, maks: acak(1, 1.8), c: i % 3 ? c : c2 });
            }
        }

        function gambar(t) {
            const dt = Math.min((t - frameLalu) / 1000, 0.05);
            frameLalu = t;
            const w = canvas.clientWidth, h = canvas.clientHeight;
            const skala = Math.min(window.devicePixelRatio || 1, 2);
            const lebar = Math.round(w * skala), tinggi = Math.round(h * skala);
            if (canvas.width !== lebar || canvas.height !== tinggi) { canvas.width = lebar; canvas.height = tinggi; }
            ctx.setTransform(skala, 0, 0, skala, 0, 0);
            ctx.clearRect(0, 0, w, h);
            ctx.lineCap = 'round';

            if (t < selesaiPada && t >= roketBerikut) {
                const naik = acak(0.55, 0.8);
                const tuju = h * acak(0.12, 0.5);
                roket.push({ x: w * acak(0.06, 0.94), y: h, tuju, v: (h - tuju) / naik });
                roketBerikut = t + acak(jeda[0], jeda[1]);
            }

            ctx.lineWidth = 2;
            ctx.globalAlpha = 0.9;
            ctx.strokeStyle = '#f5b942';
            roket = roket.filter(r => {
                r.y -= r.v * dt;
                if (r.y <= r.tuju) { ledakkan(r.x, r.tuju); return false; }
                ctx.beginPath();
                ctx.moveTo(r.x, r.y);
                ctx.lineTo(r.x, r.y + Math.min(26, h * 0.1));
                ctx.stroke();
                return true;
            });

            const redam = Math.exp(-1.5 * dt);
            percikan = percikan.filter(p => (p.umur += dt) < p.maks);
            for (const p of percikan) {
                p.vx *= redam;
                p.vy = p.vy * redam + laju * 0.45 * dt;
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                ctx.globalAlpha = 1 - p.umur / p.maks;
                ctx.strokeStyle = p.c;
                ctx.beginPath();
                ctx.moveTo(p.x, p.y);
                ctx.lineTo(p.x - p.vx * 0.09, p.y - p.vy * 0.09);
                ctx.stroke();
            }

            const adaSisa = t < selesaiPada || roket.length || percikan.length;
            if (terlihat && adaSisa) return requestAnimationFrame(gambar);
            berjalan = false;
            if (!adaSisa && saatSelesai) saatSelesai();
        }

        function mulai() {
            if (berjalan || !terlihat || performance.now() >= selesaiPada) return;
            berjalan = true;
            frameLalu = performance.now();
            requestAnimationFrame(gambar);
        }

        // Berhenti menggambar saat canvas tidak terlihat (digulir atau pindah menu).
        new IntersectionObserver(([e]) => { terlihat = e.isIntersecting; mulai(); }).observe(canvas);

        return detik => { selesaiPada = performance.now() + detik * 1000; mulai(); };
    }

    function kembangApiLayar(detik) {
        if (tanpaGerak.matches || document.querySelector('.tb-layar-penuh')) return;
        const canvas = document.createElement('canvas');
        canvas.className = 'tb-layar-penuh no-print';
        canvas.setAttribute('aria-hidden', 'true');
        document.body.append(canvas);
        // Warna lebih pekat karena latar halaman terang.
        buatKembangApi(canvas, {
            warna: ['#f59e0b', '#ea580c', '#2563eb', '#dc2626', '#7c3aed', '#059669'],
            jeda: [220, 480], percikanPerLedakan: 72, laju: 300,
            saatSelesai: () => canvas.remove()
        })(detik);
    }

    // ================= BANNER =================
    let faseAktif = null;
    let banner = null;

    function pasang(fase) {
        if (banner) banner.remove();
        banner = null;
        const html = document.documentElement;
        if (fase && !fase.selesai) html.dataset.tema = fase.palet;
        else return delete html.dataset.tema;

        banner = document.createElement('div');
        banner.className = 'tb-banner no-print';
        banner.innerHTML = `
            ${fase.kembangApi ? '<canvas aria-hidden="true"></canvas>' : ''}
            <div class="tb-isi"><h2>${fase.judul}</h2><p></p></div>
            ${fase.ornamen ? `<svg class="tb-ornamen" viewBox="0 0 232 176" aria-hidden="true">${ORNAMEN[fase.ornamen]}</svg>` : ''}
            <div class="tb-timbangan">
                <div class="tb-layar${fase.target ? '' : ' tb-tiba'}">${fase.target
                    ? `<p>${fase.menuju}</p>` + ['Hari', 'Jam', 'Menit', 'Detik'].map(n => `<div><strong>00</strong><span>${n}</span></div>`).join('')
                    : `<div><strong>${fase.layar}</strong></div>`}</div>
                ${TRUK}
            </div>`;
        dashboard.prepend(banner);

        if (fase.kembangApi && !tanpaGerak.matches) {
            buatKembangApi(banner.querySelector('canvas'), {
                warna: ['#f5b942', '#ffe3a0', '#ff7a45', '#7db4ff', '#ffffff'],
                jeda: [700, 1500], percikanPerLedakan: 48, laju: 130
            })(Infinity);
        }
    }

    // Dicek tiap detik, jadi tema berganti tepat waktu tanpa memuat ulang halaman.
    function perbarui() {
        const kini = sekarang();
        const fase = faseSaat(kini);
        if (fase !== faseAktif) {
            const berganti = faseAktif !== null;
            faseAktif = fase;
            pasang(fase);
            if (fase && fase.kembangApi) kembangApiLayar(berganti ? 15 : 5);
        }
        if (!banner) return;

        const teks = banner.querySelector('.tb-isi p');
        const isi = fase.teks(kini);
        if (teks.textContent !== isi) teks.textContent = isi;

        if (fase.target) {
            const sisa = Math.max(0, Math.ceil((wib(fase.target) - kini) / 1000));
            const nilai = [Math.floor(sisa / 86400), Math.floor(sisa / 3600) % 24, Math.floor(sisa / 60) % 60, sisa % 60];
            banner.querySelectorAll('.tb-layar strong').forEach((el, i) => { el.textContent = String(nilai[i]).padStart(2, '0'); });
        }
    }

    perbarui();
    setInterval(perbarui, 1000);
})();
