# 專案交接

## 目標與使用情境
- 靜態 Web App「QR Code 產生器（`qr-maker`）」：100% 本機即時生成真靜態 QR Code（網址／純文字、Wi-Fi、名片 vCard 3.0、電話／Email），永久有效零轉址、零上傳，輸出印刷級向量 SVG 與高解析 PNG（512 / 1024 / 2048 px）。
- 目標裝置：一般全裝置工具（行動裝置單頁緊湊、桌機雙欄即時對照）。

## 使用者已確認的偏好、專案例外及原因
- 命名：`qr-maker`（繁中 `QR Code 產生器`、英文 `QR Maker`）。
- 範圍：專注 QR 產生器；QR 解碼器日後另建獨立 App（如 `qr-read`），不混在同一工具。
- 功能：4 模式（網址／文字、Wi-Fi、名片、電話／Email）、四級容錯 L/M/Q/H、強制 4 格靜區、高對比色票＋對比度／反轉防呆警示、選配中央文字短標或本機 Logo（自動鎖定 H 容錯）。
- 視覺：無印風印刷工坊、深靛青 `#234B5E`、純 1.5px SVG 線條圖示、零 emoji。
- R053 分享歸類：主頁為產出 QR 圖檔下載／複製，工具網址分享收於「？」頂端。
- 捷徑與隱私：支援加入主畫面與 `#mode=text|wifi|vcard|contact` 切換；首版不做 Siri 捷徑；`localStorage` 僅存非敏感偏好，不保存輸入內容或密碼。

## 檔案分工、資料保存、版本與快取機制
- `index.html` / `style.css` / `app.js` / `qr-core.js` / `locales.js`：主介面、樣式、互動與 MIT `@paulmillr/qr` 0.3.0 編碼核心、完整 18 語系。
- `sw.js` / `site.js` / `download.js` / `versions.js` / `version.js`：瀏覽器自動更新、安裝版手動更新、離線快取隔離、`Ctrl+S`/`⌘S` 下載與歷史版本。
- `localStorage`：`qr-maker.language`、`qr-maker.prefs`（含 `schemaVersion: 1`，僅記 `ecc`/`pngSize`/`fg`/`bg`）。

## 單檔離線版產生與驗收、授權和素材來源
- `node tools/offline.mjs` 產出 `offline.html`（內嵌 CSS、JS、18 語系、MIT LICENSE 與 `@paulmillr/qr` 聲明），以 `file://` 可獨立離線運作。
- 授權與第三方聲明詳見 `docs/RIGHTS.md` 與 `LICENSE`。

## 本次更新的通用偏好與範本同步狀態
- 2026-12-26 自最新 `webapp-kit` 建立（`.webapp-kit` 基準完整），依 `TASTE.md`、`design.md`、`languages.md`、`legal.md`、`publishing.md` 建置。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態
- 待發布流程同步後更新。

## 本機預覽、測試、建置及發布指令
- 預覽準備：`node tools/prepare-preview.mjs`
- 本機預覽：`node tools/preview.mjs`
- 單元與規範驗收：`node --test tools/verify.mjs`
- 無頭瀏覽器煙霧測試：`node tools/smoke.mjs`

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 儲存庫：`https://github.com/peterkuo/qr-maker`（公開、`main` 根目錄）
- 正式網址：`https://peterkuo.github.io/qr-maker/`

## 如何查核線上版本與本機待發布內容
- `git rev-parse HEAD` 比對 `git ls-remote origin refs/heads/main`
- `node tools/smoke.mjs --url https://peterkuo.github.io/qr-maker/`

## 統計、搜尋驗證及索引狀態
- GoatCounter 端點：`https://taione.goatcounter.com/count`（僅正式站線上首頁計數，不含參數與離線檔）。

## 已測項目與結果、實機待測項目
- `node --test tools/verify.mjs`：20/20 PASS（含 18 語系完整度、離線單檔與白名單、Service Worker 快取隔離、GoatCounter 隱私隔離、QR 編碼與 4 格靜區單元測試）。
- `node tools/stability-lint.mjs qr-maker`：PASS（0 error, 0 warn）。
- `node tools/stability-smoke.mjs qr-maker`：PASS（5/5 gates：clean load、corrupt localStorage 自癒、3 視窗溢位檢查、離線操作、連點耐受）。
- 無頭 Edge CDP E2E 實測：PASS（UTF-8 中文網址、Wi-Fi 含密碼顯示切換、vCard 3.0、聯絡電話／Email、中央文字自動鎖 H、低對比警告與重設、`localStorage` 零個資殘留、`de`/`ar` RTL 桌機與手機零溢位）。
- 實機待測：iOS Safari / Android Chrome 實機掃碼、加入主畫面與螢幕鍵盤操作。

## 已知限制與下一步
- 實機 iOS Safari / Android Chrome 掃碼與 Clipboard API 寫入 PNG 行為可再做實機覆核。
- 下一步可依規劃另開獨立專案 `qr-read` 開發安全 QR 解碼器。
