// Tema Tahun Baru 2027. Berdiri sendiri: tidak membaca atau menulis data kas.
// Mati otomatis setelah 31 Januari 2027 (WIB).
// Untuk mencoba: ?tema=2027 (tampilan setelah pergantian tahun), ?tema=mati (tanpa tema).

(() => {
    const TAHUN_BARU = Date.parse('2027-01-01T00:00:00+07:00');
    const TEMA_SELESAI = Date.parse('2027-02-01T00:00:00+07:00');
    const mode = new URLSearchParams(location.search).get('tema');
    if (mode === 'mati' || (mode !== '2027' && Date.now() >= TEMA_SELESAI)) return;

    const dashboard = document.getElementById('content-dashboard');
    if (!dashboard) return;
    document.documentElement.classList.add('tema-2027');

    const banner = document.createElement('div');
    banner.className = 'tb-banner no-print';
    banner.innerHTML = `
        <canvas aria-hidden="true"></canvas>
        <div class="tb-isi">
            <h2></h2>
            <p></p>
        </div>
        <div class="tb-timbangan">
            <div class="tb-layar"></div>
            <svg viewBox="0 0 300 74" aria-hidden="true">
                <g fill="#f5b942">
                    <path d="M62 8h122v38H62z"/>
                    <path d="M190 18h26l16 15v13h-42z"/>
                </g>
                <path d="M205 23h9l10 10h-19z" fill="#14264f"/>
                <path d="M82 8v38M102 8v38M122 8v38M142 8v38M162 8v38" stroke="#c98d1f" stroke-width="2"/>
                <g fill="#060b1a" stroke="#d5ddf0" stroke-width="3">
                    <circle cx="84" cy="49" r="7"/><circle cx="104" cy="49" r="7"/><circle cx="162" cy="49" r="7"/><circle cx="212" cy="49" r="7"/>
                </g>
                <path d="M30 58h240v6H30z" fill="#d5ddf0"/>
                <path d="M0 74l30-16v16zM300 74l-30-16v16zM60 64h12v10H60zM144 64h12v10h-12zM228 64h12v10h-12z" fill="#7d8fbd"/>
            </svg>
        </div>`;
    dashboard.prepend(banner);

    const judul = banner.querySelector('h2');
    const teks = banner.querySelector('p');
    const layar = banner.querySelector('.tb-layar');

    // ---------- Kembang api ----------
    // Dua tempat: terus-menerus di dalam banner, dan sebentar di seluruh layar
    // saat halaman dibuka serta saat pergantian tahun. Tidak menghalangi klik.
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

    if (!tanpaGerak.matches) {
        buatKembangApi(banner.querySelector('canvas'), {
            warna: ['#f5b942', '#ffe3a0', '#ff7a45', '#7db4ff', '#ffffff'],
            jeda: [700, 1500], percikanPerLedakan: 48, laju: 130
        })(Infinity);
    }

    // ---------- Hitung mundur ----------
    let sudahTiba = null;
    let angka = [];

    function perbarui() {
        const sisa = mode === '2027' ? 0 : Math.max(0, Math.ceil((TAHUN_BARU - Date.now()) / 1000));
        const tiba = sisa === 0;
        if (tiba !== sudahTiba) {
            const baruSajaTiba = tiba && sudahTiba === false;
            sudahTiba = tiba;
            layar.classList.toggle('tb-tiba', tiba);
            if (tiba) {
                judul.innerHTML = 'Selamat Tahun Baru <b>2027</b>';
                teks.textContent = 'Semoga tahun ini lancar, sehat, dan selamat untuk seluruh tim Jembatan Timbang RDF Plant Jakarta.';
                layar.innerHTML = '<div><strong>2027</strong></div>';
            } else {
                judul.innerHTML = 'Menuju Tahun Baru <b>2027</b>';
                teks.textContent = 'Terima kasih atas kerja keras tim Jembatan Timbang RDF Plant Jakarta sepanjang 2026.';
                layar.innerHTML = ['Hari', 'Jam', 'Menit', 'Detik'].map(n => `<div><strong>00</strong><span>${n}</span></div>`).join('');
                angka = [...layar.querySelectorAll('strong')];
            }
            if (baruSajaTiba) kembangApiLayar(15);
        }
        if (tiba) return clearInterval(jam);
        [Math.floor(sisa / 86400), Math.floor(sisa / 3600) % 24, Math.floor(sisa / 60) % 60, sisa % 60]
            .forEach((n, i) => { angka[i].textContent = String(n).padStart(2, '0'); });
    }

    const jam = setInterval(perbarui, 1000);
    perbarui();
    kembangApiLayar(5);
})();
