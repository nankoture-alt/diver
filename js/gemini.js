// =====================================================================
// gemini.js — Gemini APIとの通信
// APIキーはユーザーのブラウザ内(localStorage)にのみ保存し、
// クライアントから直接 Google の Generative Language API を叩く。
// =====================================================================

const MODEL_MAP = {
  lite: "gemini-flash-lite-latest",
  flash: "gemini-flash-latest"
};

const ENDPOINT = (model, key) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;

export function getGeminiKey() {
  return localStorage.getItem("diver_gemini_key") || "";
}

export function setGeminiKey(key) {
  localStorage.setItem("diver_gemini_key", key);
}

/**
 * @param {string} modelKey  "lite" | "flash"
 * @param {string} systemPrompt  セットアッププロンプト(小説の世界観)
 * @param {Array<{role:'user'|'model', text:string}>} history
 * @returns {Promise<string>} AIの返答テキスト
 */
export async function generateReply(modelKey, systemPrompt, history) {
  const key = getGeminiKey();
  if (!key) {
    throw new Error("NO_API_KEY");
  }
  const model = MODEL_MAP[modelKey] || MODEL_MAP.lite;

  const body = {
    systemInstruction: {
      role: "system",
      parts: [{ text: buildSystemInstruction(systemPrompt) }]
    },
    contents: history.map((m) => ({
      role: m.role === "model" ? "model" : "user",
      parts: [{ text: m.text }]
    })),
    generationConfig: {
      temperature: 1.0,
      maxOutputTokens: 1024
    }
  };

  const res = await fetch(ENDPOINT(model, key), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error("Gemini API error:", errText);
    throw new Error("API_ERROR");
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
  if (!text) throw new Error("EMPTY_RESPONSE");
  return text.trim();
}

function buildSystemInstruction(setupPrompt) {
  return (
    `あなたは対話型小説シミュレーター「DIVER」のゲームマスターです。\n` +
    `以下のセットアッププロンプトに従って物語を進行してください。\n\n` +
    `【セットアッププロンプト】\n${setupPrompt}\n\n` +
    `【入力形式のルール】\n` +
    `ユーザーの発言のうち「――」(ダッシュ記号)で囲まれた部分は「行動・地の文」、` +
    `囲まれていない部分は「セリフ」です。あなたの返答でもこのルールに従い、` +
    `行動や情景描写は「――」で囲み、キャラクターのセリフはそのまま書いてください。`
  );
}

/**
 * セットアッププロンプトの叩き台をAIに生成させる
 */
export async function generateSetupDraft(hint) {
  const key = getGeminiKey();
  if (!key) throw new Error("NO_API_KEY");
  const model = MODEL_MAP.lite;

  const body = {
    contents: [
      {
        role: "user",
        parts: [
          {
            text:
              `対話型小説シミュレーターのセットアッププロンプトの叩き台を1つ作ってください。` +
              `舞台設定・ユーザーの役柄・物語のトーンを含む、日本語で200〜400字程度の文章にしてください。` +
              `説明や前置きは不要で、プロンプト本文のみを出力してください。` +
              (hint ? `\n参考にしてほしい要望: ${hint}` : "")
          }
        ]
      }
    ],
    generationConfig: { temperature: 1.1, maxOutputTokens: 512 }
  };

  const res = await fetch(ENDPOINT(model, key), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  if (!res.ok) throw new Error("API_ERROR");
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
  return text.trim();
}
