// Kirim data ke Google Sheets (Apps Script).

// ================= GOOGLE SHEETS API =================
const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbyM7Z_lvb56gbgwiC9yVJ0nUpDSb32PebUyuhZhyGeZ-1UniEHYqr45FyTg8dbhaN4/exec";

function sendToGoogleSheets(payload) {
    if (!GOOGLE_SCRIPT_URL || GOOGLE_SCRIPT_URL.trim() === "" || GOOGLE_SCRIPT_URL.includes("URL_APPS_SCRIPT_ANDA")) return;

    const normalizedPayload = {
        ...payload,
        ...(payload.tanggal ? { tanggal: normalizeDateOnly(payload.tanggal) } : {})
    };

    fetch(GOOGLE_SCRIPT_URL, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify(normalizedPayload)
    }).catch(err => console.error("Error kirim ke Google Sheets:", err));
}
