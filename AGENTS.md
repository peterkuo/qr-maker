# qr-maker

- 繁體中文（台灣）溝通，公開網頁原文、預設 HTML、GitHub About 與 README 採英文。
- 共通規範見同層 `../webapp-kit/AGENTS.md`（備援快照：`docs/WEBAPP-RULES.md`）。
- 裝置優先順序：一般全裝置工具（行動裝置優先排錯觸控，桌機雙欄即時對照）。
- 語系歸類：(C) 可泛化工具，支援完整 18 語系。
- R053 分享歸類：成果／生成器型，但為避免混淆「產出的 QR 圖片」與「分享工具連結」，主頁保留圖片匯出／複製／分享圖檔，工具連結分享置於「？」頂端。
- 隱私邊界：`localStorage`（`qr-maker.prefs`，`schemaVersion: 1`）僅記非敏感偏好（語言、預設容錯、PNG 尺寸、配色），**嚴禁**持久化 Wi-Fi 密碼、名片個資、聯絡資訊或文字輸入。
- 離線白名單：`tools/verify.mjs` 僅放行 `https://peterkuo.github.io/webApps/`（R042 作者清單連結）與 `https://peterkuo.github.io/webApps/feedback/`（意見與許願箱）。
- 驗證指令：
  - `node tools/prepare-preview.mjs`
  - `node --test tools/verify.mjs`
  - `node tools/smoke.mjs`
