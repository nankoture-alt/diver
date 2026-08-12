// =====================================================================
// chat.js — チャット画面(小説本編)のロジック
// =====================================================================
import { getNovel, updateMessages, updateModel, renameNovel, clearNovel, deleteNovel } from "./novels.js";
import { generateReply, getGeminiKey } from "./gemini.js";

const el = {
  title: document.getElementById("chatTitle"),
  modelSelect: document.getElementById("modelSelect"),
  list: document.getElementById("messageList"),
  form: document.getElementById("chatForm"),
  input: document.getElementById("chatInput"),
  sendBtn: document.getElementById("sendBtn"),
  dashBtn: document.getElementById("dashToggleBtn"),
  clearedBanner: document.getElementById("clearedBanner")
};

let currentUid = null;
let currentNovelId = null;
let currentNovel = null;
let dashMode = false;
let sending = false;

export function initChat({ onBack, onDeleted }) {
  el.form.addEventListener("submit", (e) => {
    e.preventDefault();
    handleSend();
  });

  el.input.addEventListener("input", () => {
    el.input.style.height = "auto";
    el.input.style.height = Math.min(el.input.scrollHeight, 140) + "px";
  });

  el.input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !isMobile()) {
      e.preventDefault();
      handleSend();
    }
  });

  el.dashBtn.addEventListener("click", () => {
    dashMode = !dashMode;
    el.dashBtn.classList.toggle("active", dashMode);
    if (dashMode) {
      wrapSelectionOrInsertDash();
    }
  });

  el.modelSelect.addEventListener("change", async () => {
    if (!currentUid || !currentNovelId) return;
    currentNovel.model = el.modelSelect.value;
    await updateModel(currentUid, currentNovelId, el.modelSelect.value);
  });

  document.getElementById("chatBack").addEventListener("click", () => onBack());

  // --- チャット設定シート ---
  const settingsOverlay = document.getElementById("chatSettingsOverlay");
  document.getElementById("openChatSettings").addEventListener("click", () => {
    settingsOverlay.classList.remove("hidden");
  });
  document.getElementById("closeChatSettings").addEventListener("click", () => {
    settingsOverlay.classList.add("hidden");
  });
  document.getElementById("renameFromSheetBtn").addEventListener("click", () => {
    settingsOverlay.classList.add("hidden");
    window.diverRenamePrompt?.(currentNovel.name, async (newName) => {
      await renameNovel(currentUid, currentNovelId, newName);
      currentNovel.name = newName;
      el.title.textContent = newName;
    });
  });
  document.getElementById("clearChatBtn").addEventListener("click", () => {
    settingsOverlay.classList.add("hidden");
    window.diverConfirm?.("この物語をクリアにします。以後この物語には書き込めなくなります。よろしいですか？", async () => {
      await clearNovel(currentUid, currentNovelId);
      currentNovel.cleared = true;
      applyClearedState();
    });
  });
  document.getElementById("deleteFromSheetBtn").addEventListener("click", () => {
    settingsOverlay.classList.add("hidden");
    window.diverConfirm?.("この小説を完全に削除します。この操作は取り消せません。よろしいですか？", async () => {
      await deleteNovel(currentUid, currentNovelId);
      onDeleted();
    });
  });
}

function isMobile() {
  return matchMedia("(pointer: coarse)").matches;
}

export async function openNovel(uid, novelId) {
  currentUid = uid;
  currentNovelId = novelId;
  el.list.innerHTML = "";
  currentNovel = await getNovel(uid, novelId);
  if (!currentNovel) return;

  el.title.textContent = currentNovel.name;
  el.modelSelect.value = currentNovel.model || "lite";
  dashMode = false;
  el.dashBtn.classList.remove("active");
  el.input.value = "";

  renderAllMessages();
  applyClearedState();
  scrollToBottom();
}

function applyClearedState() {
  const cleared = !!currentNovel.cleared;
  el.clearedBanner.classList.toggle("hidden", !cleared);
  el.form.classList.toggle("hidden", cleared);
}

function renderAllMessages() {
  el.list.innerHTML = "";
  (currentNovel.messages || []).forEach((m, idx) => renderMessage(m, idx));
}

function renderMessage(m, idx) {
  const wrap = document.createElement("div");
  wrap.className = `msg ${m.role === "user" ? "user" : "model"}`;
  wrap.dataset.idx = idx;

  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.innerHTML = formatText(m.text);
  wrap.appendChild(bubble);

  if (m.role === "user") {
    const tools = document.createElement("div");
    tools.className = "msg-tools";
    const editBtn = document.createElement("button");
    editBtn.textContent = "✎ 編集して再生成";
    editBtn.addEventListener("click", () => startEdit(wrap, idx, m.text));
    tools.appendChild(editBtn);
    wrap.appendChild(tools);
  }

  el.list.appendChild(wrap);
}

function formatText(text) {
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  // ――で囲まれた部分を「行動」として斜体表示
  return escaped.replace(/――(.+?)――/g, '<span class="action">――$1――</span>');
}

function startEdit(wrap, idx, originalText) {
  wrap.innerHTML = "";
  const box = document.createElement("textarea");
  box.className = "edit-box";
  box.value = originalText;
  box.rows = 3;
  wrap.appendChild(box);
  box.focus();

  const actions = document.createElement("div");
  actions.className = "edit-actions";

  const cancelBtn = document.createElement("button");
  cancelBtn.className = "btn ghost";
  cancelBtn.textContent = "キャンセル";
  cancelBtn.type = "button";
  cancelBtn.addEventListener("click", () => renderAllMessages());

  const regenBtn = document.createElement("button");
  regenBtn.className = "btn primary";
  regenBtn.textContent = "この内容で再生成";
  regenBtn.type = "button";
  regenBtn.addEventListener("click", () => regenerateFrom(idx, box.value.trim()));

  actions.appendChild(cancelBtn);
  actions.appendChild(regenBtn);
  wrap.appendChild(actions);
}

async function regenerateFrom(idx, newText) {
  if (!newText || sending) return;
  sending = true;
  // idx番目のユーザー発言を書き換え、それ以降を切り捨てる
  currentNovel.messages = currentNovel.messages.slice(0, idx);
  currentNovel.messages.push({ role: "user", text: newText, ts: Date.now() });
  renderAllMessages();
  await persistAndReply();
  sending = false;
}

async function handleSend() {
  const raw = el.input.value.trim();
  if (!raw || sending || !currentNovel || currentNovel.cleared) return;
  if (!getGeminiKey()) {
    window.diverToast?.("先に右上の設定からGemini APIキーを登録してください");
    return;
  }

  sending = true;
  el.sendBtn.disabled = true;
  el.input.value = "";
  el.input.style.height = "auto";

  currentNovel.messages = currentNovel.messages || [];
  currentNovel.messages.push({ role: "user", text: raw, ts: Date.now() });
  renderAllMessages();
  scrollToBottom();

  await persistAndReply();

  sending = false;
  el.sendBtn.disabled = false;
}

async function persistAndReply() {
  await updateMessages(currentUid, currentNovelId, currentNovel.messages);
  showTyping();
  try {
    const reply = await generateReply(
      currentNovel.model || "lite",
      currentNovel.setupPrompt || "",
      currentNovel.messages
    );
    currentNovel.messages.push({ role: "model", text: reply, ts: Date.now() });
  } catch (err) {
    console.error(err);
    const msg =
      err.message === "NO_API_KEY"
        ? "Gemini APIキーが設定されていません。"
        : "AIの応答取得に失敗しました。少し時間を置いて再送してください。";
    currentNovel.messages.push({ role: "model", text: `［エラー］${msg}`, ts: Date.now() });
  }
  hideTyping();
  await updateMessages(currentUid, currentNovelId, currentNovel.messages);
  renderAllMessages();
  scrollToBottom();
}

function showTyping() {
  const t = document.createElement("div");
  t.className = "msg model";
  t.id = "typingIndicator";
  t.innerHTML = '<div class="bubble typing-dots"><span></span><span></span><span></span></div>';
  el.list.appendChild(t);
  scrollToBottom();
}
function hideTyping() {
  document.getElementById("typingIndicator")?.remove();
}

function scrollToBottom() {
  requestAnimationFrame(() => {
    el.list.scrollTop = el.list.scrollHeight;
  });
}

/** ――ボタン: 選択範囲を――で囲むか、カーソル位置に――――を挿入してカーソルを中央に置く */
function wrapSelectionOrInsertDash() {
  const ta = el.input;
  const start = ta.selectionStart;
  const end = ta.selectionEnd;
  const val = ta.value;

  if (start !== end) {
    const selected = val.slice(start, end);
    ta.value = val.slice(0, start) + "――" + selected + "――" + val.slice(end);
    ta.selectionStart = start + 2;
    ta.selectionEnd = start + 2 + selected.length;
  } else {
    ta.value = val.slice(0, start) + "――――" + val.slice(start);
    ta.selectionStart = ta.selectionEnd = start + 2;
  }
  ta.focus();
  dashMode = false;
  el.dashBtn.classList.remove("active");
}
