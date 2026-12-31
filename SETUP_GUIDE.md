# 《六上國語期末考：3D 學習島群島征服》部署與 Firebase 設定指南

本專案前端為純靜態網頁，可直接部署至 **GitHub Pages**，雲端資料庫與教師登入使用 **Firebase Firestore + Firebase Authentication**。

---

## 一、建立 Firebase 專案與資料庫
1. 前往 [Firebase Console](https://console.firebase.google.com/)，點擊 **「新增專案」**。
2. 在左側選單開啟：
   - **Build ➔ Authentication**：點選「Get started」，在 Sign-in method 啟用 **Google** 登入。
   - **Build ➔ Firestore Database**：點選「建立資料庫」，選擇離台灣最近的地區（如 `asia-east1` 台灣），先以測試模式或自訂安全規則建立。
3. 點擊左側專案設定（齒輪圖示）➔ **您的應用程式 ➔ 新增網頁應用程式 (`</>`)**，複製產生的 `firebaseConfig`。
4. 打開本專案的 `期末複習島/js/api.js`：
   - 將 `firebaseConfig` 貼入 `FIREBASE_CONFIG` 物件中。
   - 在 `TEACHER_EMAILS` 陣列填入老師的 Google Email（例如 `["teacher@gmail.com"]`），確保只有老師本人能開啟教師戰情室。

---

## 二、部署至 GitHub Pages
1. 將 `期末複習島/` 內的檔案推送到您的 GitHub 儲存庫。
2. 至 GitHub 儲存庫的 **Settings ➔ Pages**：
   - Source 選擇 **Deploy from a branch**，選取對應分支與資料夾（若放在根目錄則選 `/ (root)`）。
3. 取得 GitHub Pages 產生的 `https://<您的帳號>.github.io/...` 網址後，**記得回到 Firebase Console ➔ Authentication ➔ Settings ➔ Authorized domains**，將 `<您的帳號>.github.io` 加入授權網域，教師 Google 登入才能正常彈出視窗！

---

## 三、離線／單機測試說明
- 在尚未填入 `FIREBASE_CONFIG` 前，系統會自動切換為 **本機 `localStorage` 模式**，學生與教師戰情室皆可立即體驗測試。
