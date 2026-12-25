import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { doc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { auth, db } from "./firebase.js";

export function observeAuth(callback, errorCallback) {
  return onAuthStateChanged(auth, callback, errorCallback);
}

export async function login(email, password) {
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function createAccount(displayName, email, password) {
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await updateProfile(credential.user, { displayName: displayName.trim() });
  await setDoc(doc(db, "users", credential.user.uid), {
    uid: credential.user.uid,
    email: credential.user.email,
    displayName: displayName.trim(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  return credential.user;
}

export function logout() {
  return signOut(auth);
}

export function resetPassword(email) {
  return sendPasswordResetEmail(auth, email.trim());
}
