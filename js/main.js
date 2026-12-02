// Titik masuk: dijalankan setelah semua script dimuat.

window.addEventListener('DOMContentLoaded', () => {
    try { appState.customLogo = localStorage.getItem('kasinternal_logo'); } catch (e) { }
    populateMemberDropdown();
    setDefaultDates();
    syncTargetPeriodPicker();
    renderLogo();
    updateUIState();
    initAuth(); // memuat data (juga untuk tamu) dan memantau status login

    const printDateElem = document.getElementById('printDate');
    if (printDateElem) printDateElem.innerText = new Date().toLocaleDateString('id-ID', { dateStyle: 'full' });

    const printDateInv = document.getElementById('printDateInv');
    if (printDateInv) printDateInv.innerText = new Date().toLocaleDateString('id-ID', { dateStyle: 'full' });
});
