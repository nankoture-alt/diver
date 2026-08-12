# DIVER — 小説体験型シミュレーター

黒×白基調のモダンなUIで、AI(Gemini)とチャット形式で物語を紡いでいく
対話型小説シミュレーターです。GitHub Pages上で動作し、ログインには
Firebase Authentication、データ保存には Firestore を使います。

このREADMEは **プログラミング未経験の方** でも上から順番にコピペしていけば
公開まで辿り着けるように書いています。所要時間の目安は30〜45分です。

---

## できること / 前提

- 複数の「小説(チャット)」を作成・一覧管理(名前変更・削除・クリア表示)
- 作成時にAIへの「セットアッププロンプト」を書く(AIに叩き台を作らせることも可)
- 既存チャットの記憶を引き継いで新しい物語を始められる
- セリフと「――行動――」を区別してAIに伝える専用入力ボタン
- 自分の発言を編集してその場から再生成
- モデル選択(Flash Lite / Flash)、スマホ・タブレット完全対応
- Googleアカウントでログインし、Firestoreにクラウド保存

> **公開範囲についての注意**
> 当初「限定公開」にしたいというご要望がありましたが、GitHub Pagesの無料枠は
> 基本的に誰でもURLを知っていればアクセスできる「公開」設定になります(有料の
> GitHub Pro/Team等でリポジトリを非公開にしつつPagesを使う方法はありますが、
> 個人の完全な限定公開は制約があります)。今回はその制約を許容し、
> **「URLを知らない人にはまず見つからない」+「中身はGoogleログインしないと
> 使えない」** という二段構えで実質的な限定公開に近い形にしています。

---

## 1. Firebaseプロジェクトを作る

1. https://console.firebase.google.com/ を開き、Googleアカウントでログイン
2. 「プロジェクトを追加」→ プロジェクト名を入力(例: `diver-app`)→ 作成
3. 左メニュー「構築」→「Authentication」→「始める」
   - 「Sign-in method」タブ →「Google」を選び、有効にして保存
4. 左メニュー「構築」→「Firestore Database」→「データベースの作成」
   - ロケーションは `asia-northeast1`(東京)などお好みで
   - モードは「テストモードで開始」でOK(後で手順6のルールに置き換えます)
5. 左メニュー「プロジェクトの概要」の歯車 →「プロジェクトの設定」
   - 「マイアプリ」→ `</>`(ウェブ)のアイコンをクリックしてアプリを登録
   - アプリのニックネームは何でもOK(例: `diver-web`)。Firebase Hostingの
     チェックは不要です
   - 表示された `firebaseConfig` の中身(apiKey, authDomain, projectId など)
     をメモ帳などにコピーしておく

6. Firestoreのセキュリティルールを設定(左メニュー「Firestore Database」→
   「ルール」タブ)。以下に置き換えて「公開」:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid}/novels/{novelId} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```

これで「自分のデータは自分しか読み書きできない」状態になります。

---

## 2. Gemini APIキーを取得する

1. https://aistudio.google.com/apikey を開く
2. 「APIキーを作成」をクリックし、表示されたキー(`AIzaSy...`)をコピー
3. このキーはアプリ内の「設定」画面に自分で貼り付けます(コードには書きません)

> 注意: このアプリはブラウザから直接Gemini APIを呼び出す構成のため、
> ブラウザの開発者ツールを見れば動作中はAPIキーが見える状態になります。
> 家族・友人など信頼できる範囲での利用を想定し、**無料枠の範囲で使う**か
> Google AI Studio側で利用量アラート・上限を設定しておくことをおすすめします。

---

## 3. コードにFirebaseの設定値を入れる

`js/firebase-config.js` を開き、次の部分を手順1でメモした値に書き換えて保存します。

```js
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};
```

---

## 4. GitHubにアップロードしてPagesを公開する

1. https://github.com にログイン(アカウントがなければ新規作成)
2. 右上の「+」→「New repository」→ 名前を入力(例: `diver`)→ Public のまま作成
3. 作成したリポジトリのページで「Add file」→「Upload files」を選び、
   このフォルダの中身(`index.html`, `css/`, `js/`, `README.md`)をまとめて
   ドラッグ&ドロップしてアップロード → 「Commit changes」
4. リポジトリの「Settings」タブ →左メニュー「Pages」
   - 「Source」を `Deploy from a branch` にし、Branch は `main` / `/(root)` を選択して保存
5. 数分待つと、ページ上部に `https://あなたのユーザー名.github.io/diver/` の
   ようなURLが表示されます。これが公開URLです

6. Firebase Authenticationに戻り、「Authentication」→「Settings」→
   「承認済みドメイン」に、上記の `あなたのユーザー名.github.io` を追加します
   (これをしないとログインがブロックされます)

---

## 5. 使ってみる

1. 公開されたURLを開き、「Googleでログイン」
2. 右上の歯車アイコン →「API設定」から、手順2で取得したGemini APIキーを保存
3. 一覧画面右下の「＋」から小説を作成
   - セットアッププロンプトを自分で書くか、「AIに叩き台を生成させる」で
     たたき台を作らせて編集する
   - 既存の物語の続きから始めたい場合は「記憶を引き継ぐ」で選択
4. チャット画面で会話を進める
   - 入力欄左の「――」ボタンを押すと、地の文(行動描写)を``――``で
     囲む入力ができます
   - 自分の発言の下にある「✎ 編集して再生成」から、送った内容を書き換えて
     そこからやり直せます
   - 上部のセレクトボックスでモデル(Flash Lite / Flash)を切り替え可能
   - 右上の歯車から「名前変更」「このチャットをクリアにする」「削除」

---

## フォルダ構成

```
diver/
├─ index.html          … 画面全体(一覧・作成・チャット・各種モーダル)
├─ css/
│   └─ style.css        … 黒白基調のデザイン一式(モバイル対応込み)
├─ js/
│   ├─ firebase-config.js … あなたのFirebaseプロジェクト設定(要編集)
│   ├─ auth.js             … Googleログイン/ログアウト
│   ├─ novels.js           … 小説(チャット)一覧のFirestore CRUD
│   ├─ gemini.js           … Gemini APIとの通信
│   ├─ chat.js             … チャット画面のロジック
│   └─ main.js             … 画面遷移・一覧画面・全体設定
└─ README.md
```

---

## よくあるトラブル

- **ログインボタンを押しても何も起きない** → `firebase-config.js` の値が
  埋め込み前のまま(`YOUR_API_KEY`等)になっていないか確認してください。
- **ログインでポップアップがブロックされる/エラーになる** → 手順4-6の
  「承認済みドメイン」の追加を忘れていないか確認してください。
- **メッセージを送るとエラーが出る** → 右上の設定からGemini APIキーが
  正しく保存されているか確認してください。無料枠の上限に達している
  可能性もあります。
- **モデル名を変更したい** → `js/gemini.js` の `MODEL_MAP` 内の文字列
  (`gemini-flash-lite-latest` など)を、Google AI Studioで確認できる
  最新のモデルIDに書き換えてください。
