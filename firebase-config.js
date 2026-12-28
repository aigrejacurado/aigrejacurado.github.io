// A Igreja — Firebase (plano gratuito Spark)
// Projeto a-igreja-15efb na conta do Douglas. A apiKey é pública por
// natureza (identifica o projeto); a segurança fica nas regras do Firestore.
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyCEofKBRGXL8BmYVlKi64KH6h3AuOMID_I",
  authDomain: "a-igreja-15efb.firebaseapp.com",
  projectId: "a-igreja-15efb",
  storageBucket: "a-igreja-15efb.firebasestorage.app",
  messagingSenderId: "1041772127724",
  appId: "1:1041772127724:web:133f3ecd937e0a6e8b4cc9"
};
if (window.firebase && !firebase.apps.length) {
  firebase.initializeApp(window.FIREBASE_CONFIG);
}
window.dbIgreja = window.firebase ? firebase.firestore() : null;
window.authIgreja = window.firebase ? firebase.auth() : null;
