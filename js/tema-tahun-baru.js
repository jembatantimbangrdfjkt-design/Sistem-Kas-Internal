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

    // ---------- Kembang api (hanya di dalam banner) ----------
    const canvas = banner.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const WARNA = ['#f5b942', '#ffe3a0', '#ff7a45', '#7db4ff', '#ffffff'];
    const tanpaGerak = matchMedia('(prefers-reduced-motion: reduce)');
    let percikan = [];
    let berjalan = false;
    let selesaiPada = 0;
    let ledakanBerikut = 0;
    let frameLalu = 0;

    function ledakkan(w, h) {
        const x = w * (0.1 + Math.random() * 0.8);
        const y = h * (0.12 + Math.random() * 0.45);
        const warna = WARNA[Math.floor(Math.random() * WARNA.length)];
        for (let i = 0; i < 44; i++) {
            const arah = (i / 44) * Math.PI * 2;
            const laju = 45 + Math.random() * 75;
            percikan.push({ x, y, vx: Math.cos(arah) * laju, vy: Math.sin(arah) * laju, umur: 0, maks: 0.9 + Math.random() * 0.7, warna });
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

        if (w && t < selesaiPada && t >= ledakanBerikut) {
            ledakkan(w, h);
            ledakanBerikut = t + 350 + Math.random() * 450;
        }
        percikan = percikan.filter(p => (p.umur += dt) < p.maks);
        for (const p of percikan) {
            p.vx *= 1 - 1.1 * dt;
            p.vy = p.vy * (1 - 1.1 * dt) + 38 * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            ctx.globalAlpha = (1 - p.umur / p.maks) * 0.85;
            ctx.strokeStyle = p.warna;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x - p.vx * 0.07, p.y - p.vy * 0.07);
            ctx.stroke();
        }
        if (t < selesaiPada || percikan.length) requestAnimationFrame(gambar);
        else berjalan = false;
    }

    function nyalakan(detik) {
        if (tanpaGerak.matches) return;
        const t = performance.now();
        selesaiPada = t + detik * 1000;
        if (berjalan) return;
        berjalan = true;
        ledakanBerikut = 0;
        frameLalu = t;
        requestAnimationFrame(gambar);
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
            if (baruSajaTiba) nyalakan(20);
        }
        if (tiba) return clearInterval(jam);
        [Math.floor(sisa / 86400), Math.floor(sisa / 3600) % 24, Math.floor(sisa / 60) % 60, sisa % 60]
            .forEach((n, i) => { angka[i].textContent = String(n).padStart(2, '0'); });
    }

    const jam = setInterval(perbarui, 1000);
    perbarui();
    nyalakan(6);
})();
