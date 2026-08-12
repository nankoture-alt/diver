// =====================================================================
// auth.js — Googleアカウントでのログイン/ログアウト管理
// =====================================================================
import { auth, googleProvider } from "./firebase-config.js";
import {
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.13.0/firebase-auth.js";

export function initAuth({ onLogin, onLogout }) {
  document.getElementById("loginBtn").addEventListener("click", async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error(err);
      window.diverToast?.("ログインに失敗しました");
    }
  });

  document.getElementById("logoutBtn").addEventListener("click", async () => {
    await signOut(auth);
  });

  onAuthStateChanged(auth, (user) => {
    if (user) onLogin(user);
    else onLogout();
  });
}
