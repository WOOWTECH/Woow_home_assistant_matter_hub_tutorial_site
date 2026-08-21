# Home Assistant Matter Hub Stable 2.0.55 Tutorial Site Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 建立並發布一套涵蓋 Home Assistant Matter Hub Stable 2.0.55 全部使用者功能的 22 章繁體中文 WoowTech 資源中心。

**Architecture:** 以 WoowTech `Woow_ha_tutorial_site` 為靜態網站基底，`chapters.json` 是章節、SEO、導覽與 sitemap 的單一資料來源；`build_nav.js` 負責生成，`check_links.js` 與 responsive validator 負責發布閘門。章節由互不重疊的平行作者 lane 撰寫，再做獨立事實/安全與品牌/品質審查。實機截圖只允許唯讀互動並先遮蔽敏感資料。

**Tech Stack:** HTML5、CSS、vanilla JavaScript、Node.js、Playwright、GitHub Pages、Cloudflare DNS、Git。

---

## 實作規範

- 工作目錄：`/data/pi-agent/home/pi-cwd-20260817/Woow_home_assistant_matter_hub_tutorial_site`
- 產品事實基準：`/tmp/pi-github-repos/RiDDiX/home-assistant-matter-hub` 的 `v2.0.55` / `6c8e8403d488fb06d2ac02d9199b92a0b8e8dccf`
- Add-on 事實基準：`WOOWTECH/Woow_ha_matter_hub_add_on` 固定 commit `a68dc435da8eb206e9efd51388d5d1ce798aefe0` 的 `hamh/config.yaml`；若實作開始前 mirror 已更新，仍先以此 immutable commit 查證。
- 來源優先序：exact-tag code/schema → tagged README/changelog → tagged docs-site → pinned Add-on mirror → 實機唯讀觀察。
- 每個功能分別標記 release channel、product maturity 與 controller support；Stable 中的實驗性功能不得省略 maturity 標示，Testing callback architecture 不得進入 Stable 章節。
- 文章語言：台灣繁體中文；稱讀者為「你」；不使用 emoji。
- 每章：8–12 個 `<section>`、每節 `id` + `data-nav`、每個 `<h2>` 有有效 `data-icon`、至少 4 FAQ、troubleshooting、official sources。
- 同一工作樹只允許一位 writer；平行 lane 使用獨立 managed worktree。
- 不把任何帳號、密碼、token、QR、manual pairing code、PIN、Fabric/Node ID 或私有 IP 放進 prompt、HTML、log 或 commit。

### Task 1: 固定 fork 基線與產品 metadata

**Files:**
- Modify: `.gitignore`
- Modify: `README.md`
- Modify: `STYLE.md`
- Modify: `chapters.json`
- Delete: `ch*.html`
- Delete: `appendix_*.html`
- Delete: `assets/screenshots/ch*/`
- Delete: `sitemap.xml`
- Keep: `index.html`, `tutorial.html`, `sales.html`, `prompts.html`, `skills.html`, `404.html`, `scripts/`, `assets/css/`, `assets/js/`, `.github/workflows/`

**Step 1: 確認初始基線**

Run:
```bash
git status --short --branch
git remote -v
node scripts/check_links.js
```
Expected: template repository clean；原有 HA 教學通過原始檢查。

**Step 2: 清除舊產品內容**

刪除原有 22 章、附錄與章節截圖，但保留 hub 與生成/檢查基礎設施。不得使用舊 HA 章節作為 Matter Hub 內容。

**Step 3: 改寫產品 metadata**

在 `chapters.json.site` 設定：

```json
{
  "title": "Home Assistant Matter Hub 完整指南",
  "brand": "Matter Hub 指南",
  "subtitle": "Stable 2.0.55 完整功能",
  "baseUrl": "https://matter-hub-guide.woowtech.io",
  "repoUrl": "https://github.com/WOOWTECH/Woow_home_assistant_matter_hub_tutorial_site",
  "locale": "zh_TW",
  "ogImage": "assets/og/matter-hub-guide.png"
}
```

保留 hub 架構；先將 `chapters` 重設為空陣列，之後由 Task 3 填入。

**Step 4: 強化秘密資料忽略規則**

確認 `.gitignore` 至少包含：

```gitignore
.env
storage_state.json
node_modules/
scripts/probe_login.png
assets/screenshots/**/*.raw.png
artifacts/
```

**Step 5: 驗證 stale content 已清除**

Run:
```bash
rg -n "新居入住|ch1_login|Tailscale|Headscale|Nginx Proxy Manager|Nextcloud|Immich" . \
  -g '*.html' -g '*.json' -g '*.md' -g '*.js'
```
Expected: 只有計畫文件中的歷史/範例文字；發布內容無舊產品文案。

**Step 6: Commit**

```bash
git add -A
git commit -m "fork: scaffold Matter Hub tutorial site"
```

### Task 2: 把內容品質規則變成可執行檢查

**Files:**
- Modify: `scripts/check_links.js`
- Create: `scripts/check_content.js`
- Create: `scripts/check_sensitive.js`
- Create: `scripts/check_feature_manifest.js`
- Create: `data/v2.0.55-feature-manifest.json`
- Modify: `.github/workflows/*.yml`
- Modify: `package.json` only if the template already tracks it; otherwise keep dependencies untracked

**Step 1: 寫失敗檢查案例**

建立暫存 fixture 或讓 checker 對一個只有 7 sections、3 FAQ、缺 troubleshooting/source 的章節執行。

Run:
```bash
node scripts/check_content.js --fixture=tests/fixtures/invalid-chapter.html
```
Expected: FAIL，明確列出 section、FAQ、troubleshooting、sources 四類錯誤。

**Step 2: 實作結構檢查**

`check_content.js` 必須支援兩種 CLI：不帶參數時檢查全部 chapter；帶 positional HTML paths 時只檢查指定 lane。必須以 fixture 測試這個 contract，並驗證：

- 每章 8–12 sections
- 每章至少 4 `<details class="faq">`
- `troubleshoot` section 存在
- official sources section 存在且至少一個 `https://` 來源
- `<section>` 的 `id`、`data-nav` 與 `<h2 data-icon>`
- 禁止 emoji、簡體高風險詞與第一人稱「您」式文案（只警告不誤殺 URL/程式碼）

**Step 3: 實作敏感資料掃描**

`check_sensitive.js` 掃描發布文字與 scripts，但排除 `.env`、git metadata、node_modules、PNG binary。至少檢查：

- HA long-lived access token 常見格式
- `HA_PASS=`、Authorization header、cookie/storage state
- Matter manual pairing code、QR payload、setup PIN、commissioning passcode、discriminator、Lock PIN 欄位的實值
- 私有 IP 與真實測試 hostname；白名單只允許文件範例網段與正式公開 domain

**Step 4: 建立固定功能 manifest 與完整性檢查**

`data/v2.0.55-feature-manifest.json` 記錄每個 route、embedded/modal workflow、start option、filter matcher、feature flag、HA domain、Matter override、Plugin、API/health capability 的來源、章節、release channel、product maturity 與 controller support。`check_feature_manifest.js` 至少從 v2.0.55 的 `HomeAssistantDomain` 固定清單驗證 domain-to-chapter coverage，並檢查 Testing callback architecture 黑名單。

**Step 5: 接入 CI**

CI 依序執行：

```bash
node scripts/build_nav.js --check
node scripts/check_links.js
node scripts/check_content.js
node scripts/check_sensitive.js
node scripts/check_feature_manifest.js
```

**Step 6: 驗證 checker**

Run invalid fixture 與 positional-file fixture，確認錯誤範圍正確；改成有效樣本後重跑全部檢查，應 PASS。

**Step 7: Commit**

```bash
git add scripts data .github
[ -f package.json ] && git add package.json || true
git commit -m "test: enforce Matter Hub content and secret safety"
```

### Task 3: 建立 chapters.json 與 22 個章節骨架

**Files:**
- Modify: `chapters.json`
- Create: `ch1_overview.html`
- Create: `ch2_install.html`
- Create: `ch3_dashboard.html`
- Create: `ch4_create_bridge.html`
- Create: `ch5_filters.html`
- Create: `ch6_bridge_settings.html`
- Create: `ch7_entity_mapping.html`
- Create: `ch8_composed_entities.html`
- Create: `ch9_device_mapping_controls.html`
- Create: `ch10_device_mapping_sensors.html`
- Create: `ch11_device_mapping_special.html`
- Create: `ch12_standalone_devices.html`
- Create: `ch13_commissioning_multifabric.html`
- Create: `ch14_apple_home.html`
- Create: `ch15_google_home.html`
- Create: `ch16_amazon_alexa.html`
- Create: `ch17_controller_compatibility.html`
- Create: `ch18_bridge_operations.html`
- Create: `ch19_health_network_map.html`
- Create: `ch20_network_security.html`
- Create: `ch21_plugins_api.html`
- Create: `ch22_backup_troubleshooting.html`

**Step 1: 填入 22 章 metadata**

依設計文件的四部分、檔名與標題填寫 `chapters.json`。每章提供 6–8 字 navLabel、pagerTitle、card 及約 120–160 字 description。

**Step 2: 建立固定 skeleton**

每個 skeleton 先提供 9 個 section：`why`、兩個概念節、`steps`、兩個主題節、`troubleshoot`、`faq`、`sources`。每個 skeleton 先放入 4 個明確標示為待作者替換的 FAQ 與一筆 pinned source，使結構 checker 通過；最終不得超過 12 sections。

**Step 3: 驗證結構骨架**

Run:
```bash
node scripts/check_content.js
```
Expected: PASS；CI 不提交已知失敗的 draft。內容完整度由 lane author 與 Task 10 的 feature manifest 全域檢查把關。

**Step 4: 生成導覽**

```bash
node scripts/build_nav.js
node scripts/build_nav.js --check
```
Expected: PASS；22 章、`tutorial.html` 與 sitemap 同步。

**Step 5: Commit**

```bash
git add chapters.json ch*.html tutorial.html sitemap.xml
git commit -m "feat: define 22-chapter Matter Hub curriculum"
```

### Task 4: 平行撰寫第 1–4 章（基礎）

**Files:** `ch1_overview.html` through `ch4_create_bridge.html`

**Step 1:** 在獨立 worktree 撰寫第 1–4 章，只修改上述檔案。  
**Step 2:** 逐項核對 pinned add-on commit、v2.0.55 `routes.tsx`、embedded/modal components、Dashboard、templates 與 Area Setup 原始碼；第 2 章涵蓋 Add-on/Docker/global npm、persistence、upgrade 與 stable start options，第 3–4 章涵蓋 theme/system log 與完整 preflight/remediation。  
**Step 3:** 每章加入 troubleshooting、至少 4 FAQ、official sources。  
**Step 4:** Run `node scripts/check_content.js ch1_overview.html ch2_install.html ch3_dashboard.html ch4_create_bridge.html`。  
**Step 5:** Commit：`feat: write Matter Hub foundation chapters`。

### Task 5: 平行撰寫第 5–8 章（Filter 與 Mapping 基礎）

**Files:** `ch5_filters.html` through `ch8_composed_entities.html`

**Step 1:** 以 `packages/common/src/schemas/bridge-config-schema.ts` 與 `entity-mapping.ts` 建立 feature matrix。  
**Step 2:** 確保所有 matcher、ANY/ALL、全部 Feature Flags、linked entity 欄位、mapping-profile 匯出/預覽/選擇性匯入與 device-image upload/remove/auto resolution 都有落點。  
**Step 3:** 不猜測 UI 名稱；找不到路由或欄位時採保守描述。  
**Step 4:** Run `node scripts/check_content.js ch5_filters.html ch6_bridge_settings.html ch7_entity_mapping.html ch8_composed_entities.html`。  
**Step 5:** Commit：`feat: document filters and entity mappings`。

### Task 6: 平行撰寫第 9–12 章（完整裝置類型與 Server Mode）

**Files:** `ch9_device_mapping_controls.html` through `ch12_standalone_devices.html`

**Step 1:** 從 v2.0.55 endpoint 實作與 `supported-device-types.md` 建立 HA domain → Matter type → controller 支援矩陣。  
**Step 2:** 依設計文件分配控制、感測/能源、特殊設備，不漏掉 weather、valve、vacuum、mower、water_heater、select、alarm、event、siren、humidifier、automation、button、input_boolean、input_button、remote、scene、script；說明 momentary/persistent、auto-reset、controller 限制與 `disableMomentaryFlip`。  
**Step 3:** Server Mode 明確標為 Stable 內的實驗性功能，說明最多十個關聯實體、第一個為 primary，並明示 Plugins 不適用。  
**Step 4:** Run `node scripts/check_content.js ch9_device_mapping_controls.html ch10_device_mapping_sensors.html ch11_device_mapping_special.html ch12_standalone_devices.html` 與 `node scripts/check_feature_manifest.js --chapters=9-12`。  
**Step 5:** Commit：`feat: add complete device mapping reference`。

### Task 7: 平行撰寫第 13–17 章（Controller 與 Multi-Fabric）

**Files:** `ch13_commissioning_multifabric.html` through `ch17_controller_compatibility.html`

**Step 1:** 以官方 multi-fabric 與 controller compatibility 文件為主，原始碼 support chips 為輔。  
**Step 2:** 分開 Apple Home、Google Home、Alexa 流程；不得把一個平台的步驟複製成另一平台。  
**Step 3:** Alexa 明示 5540 首次配對與約 80–100 裝置規模限制，並標記為控制器限制。  
**Step 4:** Aqara/SmartThings 只寫可證實的相容性，不承諾完整支援；每項分開標記 channel、maturity 與 controller support。  
**Step 5:** Run `node scripts/check_content.js ch13_commissioning_multifabric.html ch14_apple_home.html ch15_google_home.html ch16_amazon_alexa.html ch17_controller_compatibility.html`。  
**Step 6:** Commit：`feat: document controller pairing and multi-fabric`。

### Task 8: 平行撰寫第 18–22 章（維運、安全與復原）

**Files:** `ch18_bridge_operations.html` through `ch22_backup_troubleshooting.html`

**Step 1:** 涵蓋 startup ordering、批次操作、匯入匯出、mapping profile/device images、health、network map、network diagnostics、system log、translation editor、全部 stable start options、lock credentials、settings、plugins、API、backup/recovery。  
**Step 2:** 說明 v2.0.55 沒有可導覽的獨立 Diagnostics page。  
**Step 3:** Camera/Security 與其他實驗性-in-Stable 功能標示 maturity；Plugin 安裝加供應鏈警告；Basic Auth 不描述為 RBAC/SSO。  
**Step 4:** 第 22 章建立症狀 → 檢查 → 安全修復 → 何時重設的 troubleshooting matrix。  
**Step 5:** Run `node scripts/check_content.js ch18_bridge_operations.html ch19_health_network_map.html ch20_network_security.html ch21_plugins_api.html ch22_backup_troubleshooting.html`。  
**Step 6:** Commit：`feat: add Matter Hub operations and recovery chapters`。

### Task 9: 平行改寫四卡 Hub 與三本手冊

**Files:**
- Modify: `index.html`
- Modify: `tutorial.html` only through generator output
- Modify: `sales.html`
- Modify: `prompts.html`
- Modify: `skills.html`
- Modify: `404.html`
- Create: `assets/og/matter-hub-guide.png`

**Step 1:** 先用 stale-term scan 證明舊內容存在或頁面仍是 template 文案。  
**Step 2:** 將 index 改為 Matter Hub 四卡 hub。  
**Step 3:** 銷售指南涵蓋需求盤點、控制器選擇、網路條件、規模、風險與驗收，不做絕對相容承諾。  
**Step 4:** prompts 至少 45 組，分類可搜尋/複製，全部使用假值。  
**Step 5:** skills 為獨立可讀手冊，涵蓋研究、作者、查核、安全、截圖與發布。  
**Step 6:** 建立產品 OG image 與 Matter Hub 404。  
**Step 7:** Run `node scripts/check_links.js` 與 responsive spot checks。  
**Step 8:** Commit：`feat: build Matter Hub four-card resource hub`。

### Task 10: 整合平行工作並生成網站

**Files:**
- Modify: all generated page heads/sidebar/pager/footer
- Modify: `tutorial.html`
- Modify: `sitemap.xml`

**Step 1:** 逐一整合各 worktree commit，發生衝突時只由父流程處理。  
**Step 2:** Run `node scripts/build_nav.js`。  
**Step 3:** Review generated diff，確認無手寫內容被 generator 覆寫。  
**Step 4:** Run build-nav、links、content、sensitive 與 feature-manifest 五個檢查；全域 run 只在所有 lane 已整合後執行。  
**Step 5:** Commit：`chore: generate Matter Hub navigation and sitemap`。

### Task 11: 唯讀探測與安全截圖

**Files:**
- Modify: `scripts/probe_login.js`
- Create or Modify: `scripts/capture_matter_hub.js`
- Modify: `scripts/annotations.json`
- Create locally only: `artifacts/raw-screenshots/*.png`
- Create after manual approval: `assets/screenshots/ch*/NN_*.png`
- Never commit: `.env`, `storage_state.json`, `artifacts/`, raw/probe images

**Step 1: 在本機建立秘密設定**

建立 gitignored `.env`，內容只在本機輸入，不出現在工具輸出、agent prompt 或 commit。

**Step 2: 執行唯讀 login probe**

```bash
node scripts/probe_login.js
```
Expected: 成功到達 HA；console 不輸出帳密或 token。

**Step 3: 建立安全 shot allowlist**

只允許 Dashboard、list/detail、Devices、Network Map、Health、Labels、Settings、Plugins 等無副作用頁面。任何 action 只可展開、切換 view、搜尋、hover、Escape。

**Step 4: 實作 redaction**

所有初始 capture 只寫入 gitignored `artifacts/raw-screenshots/`。截圖前遮蔽 QR payload、manual pairing code、setup PIN／commissioning passcode、discriminator、Lock PIN、Fabric/Node ID、IP、log、credential、token 與具識別性的 hostname。若 selector 無法可靠遮蔽，跳過該畫面；只有人工核准的 redacted PNG 才複製到 `assets/screenshots/`。

**Step 5: 捕捉並人工檢查每張 PNG**

```bash
node scripts/capture_matter_hub.js
```

逐張以 image reader 開啟，確認：畫面載入、註解不遮住重點、無秘密、無執行 mutation。

**Step 6: 插入 figures 並重跑 generator/checkers**  
**Step 7: Commit：`docs: add redacted Matter Hub interface screenshots`。

### Task 12: 獨立事實、版本與安全審查

**Files:** Read-only review first; parent/fix worker later modifies findings.

**Step 1:** 由 fresh-context reviewer 逐章對照 v2.0.55 source/docs，輸出 Critical/Important/Minor findings 與 claim count。  
**Step 2:** 另一 fresh reviewer 檢查安全：配對碼、PIN、憑證、網路暴露、破壞性步驟、Plugin 供應鏈、backup/restore。  
**Step 3:** 由單一 fix writer 修正 Critical/Important。  
**Step 4:** 讓 reviewer 重讀修正版，直到「checked N claims, no new corrections」。  
**Step 5:** Commit message 包含查證與修正數，例如：`fix: correct Matter Hub v2.0.55 claims (checked N, fixed M)`。

### Task 13: 獨立品牌、結構與可用性審查

**Files:** all HTML/CSS/JS

**Step 1:** 檢查 WoowTech palette、字體、語氣、無 emoji、Traditional Chinese、4-card hub consistency。  
**Step 2:** 檢查每章 8–12 sections、FAQ、troubleshooting、sources、data tables、圖示與 cross-links。  
**Step 3:** 檢查 sales/prompts/skills standalone page 的 mobile table、clipboard failure、font/radius/404 path safety。  
**Step 4:** 單一 fix writer 修正 Critical/Important，再重審。  
**Step 5:** Commit：`fix: resolve Matter Hub quality review findings`。

### Task 14: 全站發布閘門

**Files:**
- Create or Modify: `scripts/validate_responsive.js`
- Create: `artifacts/responsive-report.json` locally; do not commit unless sanitized

**Step 1: 靜態檢查**

```bash
node scripts/build_nav.js --check
node scripts/check_links.js
node scripts/check_content.js
node scripts/check_sensitive.js
node scripts/check_feature_manifest.js
```
Expected: all exit 0。

**Step 2: Stale/version scan**

```bash
rg -n "Headscale|Tailscale|Nginx Proxy Manager|Nextcloud|Immich|2\.1\.0-alpha|4\.1\.0-testing" \
  -g '*.html' -g '*.json' -g '*.md'
```
Expected: alpha/testing 僅出現在明確的版本警告/設計文件；其他產品名稱不出現在發布頁。

**Step 3: Responsive matrix**

以本機 HTTP server 測試全部 HTML：1200、360、320 px。每頁需 HTTP 200、CSS 已載入、沒有 page/console error、`scrollWidth <= clientWidth`。

**Step 4: Git hygiene**

```bash
git status --short
git ls-files | rg '(^|/)(\.env|storage_state\.json|probe_login\.png)$'
```
Expected: 無未預期變更；第二個命令無輸出。

**Step 5: Commit validator/report code**

```bash
git add scripts/validate_responsive.js
git commit -m "test: validate Matter Hub site release matrix"
```

### Task 15: 建立 GitHub repo 並發布 Pages

**Files:** Git remote, root `CNAME`, and GitHub repository settings

**Step 1:** 確認所有 release gates 再建立空 public repo：`WOOWTECH/Woow_home_assistant_matter_hub_tutorial_site`。  
**Step 2:** 將 origin 改為新 repo URL。  
**Step 3:** Push 尚未包含 `CNAME` 的 `main`。  
**Step 4:** 啟用 GitHub Pages `main` / root，先驗證 `https://woowtech.github.io/Woow_home_assistant_matter_hub_tutorial_site/` 的 hub、tutorial、三本手冊、代表章節、sitemap 與 `404.html` 都回 200。  
**Step 5:** 確認 project URL 正常後，建立 root `CNAME`，內容只有 `matter-hub-guide.woowtech.io`，commit/push，並在 Pages 設定同一 custom domain；DNS 尚未建立時允許顯示 pending。  
**Step 6:** 檢查 Actions 與 Pages deployment 成功；從此 project URL 可預期 redirect 到 custom hostname，不再要求它獨立回 200。

### Task 16: Cloudflare 自訂網域與最終驗收

**Files:** Cloudflare DNS record; no repository secret files

**Step 1: Read current Cloudflare DNS state**  
確認 `matter-hub-guide.woowtech.io` 不與現有 record 衝突。

**Step 2: 取得 mutation 確認**  
向使用者說明兩階段 mutation：

1. 建立 Type `CNAME`、Name `matter-hub-guide`、Target `woowtech.github.io`、Proxied `false`、TTL Auto，供 GitHub 驗證 domain 與簽發憑證。
2. GitHub 驗證完成後，將同一筆 record 更新為 Proxied `true`。

使用者明確批准這兩個精確效果後才執行；若只批准第一步，第二步需另行詢問。

**Step 3: 建立 DNS-only record**  
使用 Cloudflare API/MCP 建立 `proxied:false`，保留 record ID；等待 GitHub domain validation，憑證存在後嘗試開啟 HTTPS enforcement。

**Step 4: 啟用 Cloudflare proxy**  
只在已取得第二階段批准且 GitHub 驗證完成後，將同一 record 更新為 `proxied:true`。

**Step 5: 驗證公開網站**

```bash
curl -I https://matter-hub-guide.woowtech.io/
curl -I https://matter-hub-guide.woowtech.io/tutorial.html
curl -I https://matter-hub-guide.woowtech.io/ch1_overview.html
curl -I https://matter-hub-guide.woowtech.io/ch22_backup_troubleshooting.html
curl -I https://matter-hub-guide.woowtech.io/sitemap.xml
curl -I https://matter-hub-guide.woowtech.io/not-found-test
```

Expected: custom hostname 的所有既有資源與直接 `404.html` HTTPS 200；`/not-found-test` 回 HTTP 404 且 body 為 branded 404。GitHub Pages project URL 正確 redirect 到 custom hostname；沒有 redirect loop/mixed content。

**Step 6: 最終交付**

回報 live URL、repo、commit SHA、GitHub checks、Cloudflare record ID、驗證頁面與任何 residual risk。提醒使用者輪替測試環境密碼。