import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, setPersistence, browserLocalPersistence } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDECHzD1FNOMv1orL1NsGOZk0o3wC4e0Zs",
  authDomain: "veleriox-screenplay-studio.firebaseapp.com",
  projectId: "veleriox-screenplay-studio",
  storageBucket: "veleriox-screenplay-studio.firebasestorage.app",
  messagingSenderId: "885036484104",
  appId: "1:885036484104:web:fc3f91e4890c76a42633bd"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

setPersistence(auth, browserLocalPersistence).catch(() => {});

export { app, auth, db };
