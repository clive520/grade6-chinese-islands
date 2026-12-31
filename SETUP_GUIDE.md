# 《六上國語期末考：3D 學習島群島征服》Google 試算表部署指南

本專案前端部署於 **GitHub Pages**，雲端成績、教師帳號與班級設定全面儲存於您的 **Google 試算表**（透過 `Code.gs`）。

---

## 一、 建立 Google 試算表與 Apps Script（約 3 分鐘）
1. 打開 [Google 雲端硬碟](https://drive.google.com/)，新增一份 **Google 試算表**，命名為：`【六上國語】3D學習島期末複習資料庫`。
2. 點選上方選單 **「擴充功能」➔ 「Apps Script」**。
3. 將預設的 `程式碼.gs` 內容清空，完整貼上本專案的 [Code.gs](file:///d:/antigravity/國語/期末複習島/Code.gs) 並儲存。

## 二、 一鍵建立 4 張資料庫頁籤
1. 在 Apps Script 編輯器上方函式下拉選單選取 **`initSheetStructure`**，點擊 **「執行」**。
2. 首次執行需進行 Google 權限授權（審查權限 ➔ 進階 ➔ 前往專案 ➔ 允許）。
3. 回到試算表，即可看到自動建立好的 4 張表：**`教師帳號表`**、**`班級設定表`**、**`學生進度總表`**、**`答題明細表`**。

## 三、 部署為網頁應用程式 (Web App)
1. 點擊 Apps Script 右上角 **「部署」➔ 「新增部署」**。
2. 類型選擇 **「網頁應用程式 (Web app)」**：
   - **執行身分**：`我 (您的 Google 帳號)`
   - **誰可以存取**：`任何人 (Anyone)` *(讓教室平板與學生免登入 Google 帳號即可讀寫)*
3. 部署完成後，複製產生的 **網頁應用程式網址 (`https://script.google.com/macros/s/.../exec`)**。

## 四、 連接前端網站
1. 打開 [api.js](file:///d:/antigravity/國語/期末複習島/js/api.js)，將第 5 行的 `GAS_ENDPOINT` 填入剛複製的網址。
2. 推送更新到 GitHub Pages（`https://clive520.github.io/grade6-chinese-islands/`），即可開始使用！
   - **教師**：點擊「教師戰情室」➔ 切換到「新教師註冊開班」建立帳號並設定班級座號。
   - **學生**：直接從下拉選單選班級與座號即可登島複習！
