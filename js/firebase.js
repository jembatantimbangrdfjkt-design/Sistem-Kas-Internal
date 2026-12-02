// Inisialisasi Firebase (Auth + Realtime Database).

const firebaseConfig = {
    apiKey: "AIzaSyALnbhMzsnobrtXeqAVY45YTlSfDXGdNVg",
    authDomain: "kas-database-7a19b.firebaseapp.com",
    databaseURL: "https://kas-database-7a19b-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "kas-database-7a19b",
    storageBucket: "kas-database-7a19b.firebasestorage.app",
    messagingSenderId: "131200737107",
    appId: "1:131200737107:web:059b7474ceb70619548ba6"
};

if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}
const database = firebase.database();
const auth = firebase.auth();

// Instance kedua khusus untuk membuat akun baru. createUserWithEmailAndPassword
// otomatis me-login akun baru; kalau dijalankan di instance utama, SUPERADMIN
// yang sedang membuat akun akan ter-logout.
function getSecondaryAuth() {
    const name = 'account-creator';
    const app = firebase.apps.find(a => a.name === name) || firebase.initializeApp(firebaseConfig, name);
    return app.auth();
}
