// =====================================================================
// main.js — アプリのエントリーポイント。画面遷移と一覧画面を担当。
// =====================================================================
import { initAuth } from "./auth.js";
import {
  subscribeNovelList,
  listNovelsOnce,
  createNovel,
  renameNovel,
  deleteNovel,
  getNovel
} from "./novels.js";
import { generateSetupDraft, getGeminiKey, setGeminiKey } from "./gemini.js";
import { initChat, openNovel } from "./chat.js";

const views = {
  login: document.getElementById("view-login"),
  list: document.getElementById("view-list"),
  setup: document.getElementById("view-setup"),
  chat: document.getElementById("view-chat")
};

let currentUser = null;
let unsubscribeList = null;
let novelCache = [];
let cardMenuTargetId = null;

function showView(name) {
  Object.values(views).forEach((v) => v.classList.add("hidden"));
  views[name].classList.remove("hidden");
}

// ---------------------------------------------------------------
// 共通UIヘルパー(トースト・確認モーダル・名前変更モーダル)
// ---------------------------------------------------------------
window.diverToast = (msg) => {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.remove("hidden");
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => t.classList.add("hidden"), 2400);
};

window.diverConfirm = (message, onOk) => {
  const overlay = document.getElementById("confirmOverlay");
  document.getElementById("confirmMessage").textContent = message;
  overlay.classList.remove("hidden");

  const okBtn = document.getElementById("confirmOk");
  const cancelBtn = document.getElementById("confirmCancel");
  const cleanup = () => {
    overlay.classList.add("hidden");
    okBtn.removeEventListener("click", onOkHandler);
    cancelBtn.removeEventListener("click", onCancelHandler);
  };
  const onOkHandler = () => { cleanup(); onOk(); };
  const onCancelHandler = () => cleanup();
  okBtn.addEventListener("click", onOkHandler);
  cancelBtn.addEventListener("click", onCancelHandler);
};

window.diverRenamePrompt = (currentName, onSave) => {
  const overlay = document.getElementById("renameOverlay");
  const input = document.getElementById("renameInput");
  input.value = currentName || "";
  overlay.classList.remove("hidden");
  input.focus();

  const okBtn = document.getElementById("renameOk");
  const cancelBtn = document.getElementById("renameCancel");
  const cleanup = () => {
    overlay.classList.add("hidden");
    okBtn.removeEventListener("click", onOkHandler);
    cancelBtn.removeEventListener("click", onCancelHandler);
  };
  const onOkHandler = () => {
    const val = input.value.trim();
    cleanup();
    if (val) onSave(val);
  };
  const onCancelHandler = () => cleanup();
  okBtn.addEventListener("click", onOkHandler);
  cancelBtn.addEventListener("click", onCancelHandler);
};

// ---------------------------------------------------------------
// 認証
// ---------------------------------------------------------------
initAuth({
  onLogin: (user) => {
    currentUser = user;
    showView("list");
    subscribeList();
  },
  onLogout: () => {
    currentUser = null;
    if (unsubscribeList) unsubscribeList();
    showView("login");
  }
});

function subscribeList() {
  if (unsubscribeList) unsubscribeList();
  unsubscribeList = subscribeNovelList(currentUser.uid, (list) => {
    novelCache = list;
    renderNovelGrid(list);
  });
}

// ---------------------------------------------------------------
// 一覧画面
// ---------------------------------------------------------------
function renderNovelGrid(list) {
  const grid = document.getElementById("novelGrid");
  const empty = document.getElementById("emptyState");
  grid.innerHTML = "";
  empty.classList.toggle("hidden", list.length > 0);

  list.forEach((novel) => {
    const card = document.createElement("div");
    card.className = "novel-card" + (novel.cleared ? " cleared" : "");

    const menuBtn = document.createElement("button");
    menuBtn.className = "novel-card-menu";
    menuBtn.textContent = "⋮";
    menuBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      openCardMenu(novel.id);
    });
    card.appendChild(menuBtn);

    const name = document.createElement("div");
    name.className = "novel-card-name";
    name.textContent = novel.name;
    card.appendChild(name);

    const date = document.createElement("div");
    date.className = "novel-card-date";
    date.textContent = formatDate(novel.updatedAt);
    card.appendChild(date);

    if (novel.cleared) {
      const stamp = document.createElement("div");
      stamp.className = "cleared-stamp";
      stamp.innerHTML = "<span>CLEAR</span>";
      card.appendChild(stamp);
    }

    card.addEventListener("click", () => enterChat(novel.id));
    grid.appendChild(card);
  });
}

function formatDate(ts) {
  if (!ts?.toDate) return "";
  const d = ts.toDate();
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

function enterChat(novelId) {
  showView("chat");
  openNovel(currentUser.uid, novelId);
}

document.getElementById("createNovelBtn").addEventListener("click", () => {
  openSetupView();
});

// ---------------------------------------------------------------
// カードの「⋮」メニュー
// ---------------------------------------------------------------
function openCardMenu(novelId) {
  cardMenuTargetId = novelId;
  document.getElementById("cardMenuOverlay").classList.remove("hidden");
}
document.getElementById("closeCardMenu").addEventListener("click", () => {
  document.getElementById("cardMenuOverlay").classList.add("hidden");
});
document.getElementById("cardRenameBtn").addEventListener("click", () => {
  document.getElementById("cardMenuOverlay").classList.add("hidden");
  const novel = novelCache.find((n) => n.id === cardMenuTargetId);
  window.diverRenamePrompt(novel?.name, async (newName) => {
    await renameNovel(currentUser.uid, cardMenuTargetId, newName);
    window.diverToast("名前を変更しました");
  });
});
document.getElementById("cardDeleteBtn").addEventListener("click", () => {
  document.getElementById("cardMenuOverlay").classList.add("hidden");
  window.diverConfirm("この小説を完全に削除します。この操作は取り消せません。よろしいですか？", async () => {
    await deleteNovel(currentUser.uid, cardMenuTargetId);
    window.diverToast("削除しました");
  });
});

// ---------------------------------------------------------------
// 小説作成(セットアップ)画面
// ---------------------------------------------------------------
async function openSetupView() {
  document.getElementById("novelTitleInput").value = "";
  document.getElementById("setupPromptInput").value = "";

  const select = document.getElementById("inheritSelect");
  select.innerHTML = '<option value="">— 引き継がない(新規) —</option>';
  const list = novelCache.length ? novelCache : await listNovelsOnce(currentUser.uid);
  list.forEach((n) => {
    const opt = document.createElement("option");
    opt.value = n.id;
    opt.textContent = n.name;
    select.appendChild(opt);
  });

  showView("setup");
}

document.getElementById("setupBack").addEventListener("click", () => showView("list"));

document.getElementById("inheritSelect").addEventListener("change", async (e) => {
  const id = e.target.value;
  if (!id) return;
  const novel = await getNovel(currentUser.uid, id);
  if (novel) {
    document.getElementById("setupPromptInput").value = novel.setupPrompt || "";
  }
});

document.getElementById("regenSetupBtn").addEventListener("click", async () => {
  if (!getGeminiKey()) {
    window.diverToast("先に設定からGemini APIキーを登録してください");
    return;
  }
  const btn = document.getElementById("regenSetupBtn");
  btn.disabled = true;
  btn.textContent = "生成中…";
  try {
    const hint = document.getElementById("setupPromptInput").value.trim();
    const draft = await generateSetupDraft(hint);
    document.getElementById("setupPromptInput").value = draft;
  } catch (err) {
    console.error(err);
    window.diverToast("生成に失敗しました");
  }
  btn.disabled = false;
  btn.textContent = "AIに叩き台を生成させる";
});

document.getElementById("startNovelBtn").addEventListener("click", async () => {
  const title = document.getElementById("novelTitleInput").value.trim() || "無題の物語";
  const prompt = document.getElementById("setupPromptInput").value.trim();
  const inheritId = document.getElementById("inheritSelect").value;

  if (!prompt) {
    window.diverToast("セットアッププロンプトを入力してください");
    return;
  }

  let initialMessages = [];
  if (inheritId) {
    const src = await getNovel(currentUser.uid, inheritId);
    if (src) initialMessages = src.messages || [];
  }

  const id = await createNovel(currentUser.uid, {
    name: title,
    setupPrompt: prompt,
    model: "lite",
    messages: initialMessages
  });

  enterChat(id);
});

// ---------------------------------------------------------------
// チャット画面(chat.jsに委譲)
// ---------------------------------------------------------------
initChat({
  onBack: () => showView("list"),
  onDeleted: () => {
    window.diverToast("削除しました");
    showView("list");
  }
});

// ---------------------------------------------------------------
// 全体設定(Gemini APIキー)
// ---------------------------------------------------------------
const globalSettingsOverlay = document.getElementById("globalSettingsOverlay");
document.getElementById("openGlobalSettings").addEventListener("click", () => {
  document.getElementById("geminiKeyInput").value = getGeminiKey();
  globalSettingsOverlay.classList.remove("hidden");
});
document.getElementById("closeGlobalSettings").addEventListener("click", () => {
  globalSettingsOverlay.classList.add("hidden");
});
document.getElementById("saveGeminiKeyBtn").addEventListener("click", () => {
  const key = document.getElementById("geminiKeyInput").value.trim();
  setGeminiKey(key);
  window.diverToast("APIキーを保存しました");
  globalSettingsOverlay.classList.add("hidden");
});
