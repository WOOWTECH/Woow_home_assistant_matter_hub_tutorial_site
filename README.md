# Home Assistant Matter Hub Stable 2.0.55 資源中心

WoowTech 製作的台灣繁體中文靜態網站，完整整理 Home Assistant Matter Hub Stable 2.0.55 的安裝、Bridge、Filter、Entity Mapping、Controller 配對、維運、安全與疑難排解。

- 預定網站：<https://matter-hub-guide.woowtech.io/>
- 目標 repository：<https://github.com/WOOWTECH/Woow_home_assistant_matter_hub_tutorial_site>
- 產品事實基準：upstream `v2.0.55` / `6c8e8403d488fb06d2ac02d9199b92a0b8e8dccf`
- Add-on 基準：mirror commit `a68dc435da8eb206e9efd51388d5d1ce798aefe0`
- 授權：內容採 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.zh-hant)

## 四卡資源中心

| 類別 | 頁面 | 用途 |
|---|---|---|
| 完整教學 | `tutorial.html` | 22 章 Stable 2.0.55 教學 |
| 銷售指南 | `sales.html` | 導入需求、限制、風險與驗收 |
| 提示詞工具箱 | `prompts.html` | 規劃、篩選、映射、診斷與安全提示詞 |
| Skill 實戰手冊 | `skills.html` | 研究、撰寫、查證、安全與發布流程 |

`index.html` 是四卡入口；`tutorial.html`、章節導覽、SEO 與 sitemap 由 `chapters.json` 和 `scripts/build_nav.js` 產生。

## 22 章架構

1. **基礎：安裝與介面**：第 1–4 章
2. **核心：篩選與映射**：第 5–12 章
3. **配對：控制器與 Fabric**：第 13–17 章
4. **維運：監控、安全與復原**：第 18–22 章

完整檔名、標題與 SEO 文案都在 `chapters.json`。功能覆蓋基準位於 `data/v2.0.55-feature-manifest.json`。

## 本機預覽

```bash
python3 -m http.server 8080
```

開啟 <http://localhost:8080/>。

## 產生與驗證

```bash
node scripts/build_nav.js
node scripts/build_nav.js --check
node scripts/check_links.js
node scripts/check_content.js
node scripts/check_sensitive.js
node scripts/check_feature_manifest.js
node scripts/check_dockerfile.js
node scripts/test_checks.js
```

### 本機瀏覽器與響應式驗收

這項驗收不連線到 Home Assistant，也不讀取 `.env`。它會啟動暫時性的 localhost 靜態伺服器，逐一檢查 28 個公開 HTML 頁面在 1200、360 與 320 px 的版面，並驗證自訂 HTTP 404。

```bash
npm install --no-save --no-package-lock playwright
npx playwright install chromium
node scripts/validate_responsive.js
```

JSON 報告會寫入 gitignored `artifacts/responsive-report.json`；四張供人工檢視的本機站台截圖會寫入 `artifacts/responsive/`。Playwright、`node_modules/` 與 npm metadata 都只供本機使用，不應提交。

- `build_nav.js`：產生 head、側欄、pager、footer、教學目錄與 sitemap。
- `check_links.js`：檢查檔案、連結、錨點、ID、圖示與 sitemap。
- `check_content.js`：檢查每章 section、FAQ、troubleshooting、來源與語氣。
- `check_sensitive.js`：阻擋 token、配對碼、PIN、cookie、私有網路與測試 hostname 洩漏。
- `check_feature_manifest.js`：以 digest 固定的 canonical catalog 確認 v2.0.55 功能、HA domain、來源與章節落點。
- `check_dockerfile.js`：解析所有 `COPY`，只允許公開站台資產，並檢查 raw／authoring context 排除規則。
- `test_checks.js`：執行 checker 的正負 regression cases。
- `validate_responsive.js`：以 Chromium 執行 28 頁 × 3 viewport 矩陣，檢查 CSS、瀏覽器錯誤、水平溢位、44 px 控制項與品牌 404。

## 截圖安全

實機截圖只能做唯讀互動。不得建立、儲存、刪除、配對、重設、安裝、解除安裝或還原任何項目。初始 capture 只能寫入 gitignored `artifacts/raw-screenshots/`，並遮蔽 QR payload、manual code、setup PIN、commissioning passcode、discriminator、Lock PIN、Fabric/Node ID、token、IP、log 與憑證。人工複查後才可放入公開的 `assets/screenshots/`。

本 repository 不追蹤 `.env`、`storage_state.json`、`node_modules/`、probe image、raw screenshot 或 `artifacts/`。

## 來源與商標

Matter Hub 原始專案：<https://github.com/RiDDiX/home-assistant-matter-hub/tree/v2.0.55>。Home Assistant、Matter 及各 Controller 名稱屬其各自權利人；本教學與其無隸屬關係。