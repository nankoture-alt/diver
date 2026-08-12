// =====================================================================
// novels.js — 小説(チャット)データの読み書き(Firestore)
// =====================================================================
import { db } from "./firebase-config.js";
import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  query,
  orderBy
} from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";

const novelsCol = (uid) => collection(db, "users", uid, "novels");
const novelDoc = (uid, id) => doc(db, "users", uid, "novels", id);

/** 一覧をリアルタイム購読する。unsubscribe関数を返す */
export function subscribeNovelList(uid, callback) {
  const q = query(novelsCol(uid), orderBy("updatedAt", "desc"));
  return onSnapshot(q, (snap) => {
    const list = [];
    snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
    callback(list);
  });
}

export async function listNovelsOnce(uid) {
  const q = query(novelsCol(uid), orderBy("updatedAt", "desc"));
  const snap = await getDocs(q);
  const list = [];
  snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
  return list;
}

export async function getNovel(uid, id) {
  const snap = await getDoc(novelDoc(uid, id));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function createNovel(uid, { name, setupPrompt, model, messages }) {
  const ref = await addDoc(novelsCol(uid), {
    name: name || "無題の物語",
    setupPrompt: setupPrompt || "",
    model: model || "lite",
    messages: messages || [],
    cleared: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  return ref.id;
}

export async function renameNovel(uid, id, name) {
  await updateDoc(novelDoc(uid, id), { name, updatedAt: serverTimestamp() });
}

export async function deleteNovel(uid, id) {
  await deleteDoc(novelDoc(uid, id));
}

export async function clearNovel(uid, id) {
  await updateDoc(novelDoc(uid, id), { cleared: true, updatedAt: serverTimestamp() });
}

export async function updateMessages(uid, id, messages) {
  await updateDoc(novelDoc(uid, id), { messages, updatedAt: serverTimestamp() });
}

export async function updateModel(uid, id, model) {
  await updateDoc(novelDoc(uid, id), { model, updatedAt: serverTimestamp() });
}
