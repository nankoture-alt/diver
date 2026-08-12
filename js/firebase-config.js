// =====================================================================
// firebase-config.js
// ここにあなた自身のFirebaseプロジェクトの設定値を入れてください。
// 取得方法は README.md の「1. Firebaseプロジェクトを作る」を参照。
// =====================================================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider
} from "https://www.gstatic.com/firebasejs/10.13.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";

// ▼▼▼ ここを自分のFirebaseプロジェクトの値に書き換える ▼▼▼
const firebaseConfig = {
  apiKey: "AIzaSyBMsCofaw43LuRrV8ZSx2qPNFzkLVynYJQ",
  authDomain: "diver-app-1f093.firebaseapp.com",
  projectId: "diver-app-1f093",
  storageBucket: "diver-app-1f093.firebasestorage.app",
  messagingSenderId: "955385084769",
  appId: "1:955385084769:web:62998bd80642a33e79a320"
};
// ▲▲▲ ここまで ▲▲▲

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();
