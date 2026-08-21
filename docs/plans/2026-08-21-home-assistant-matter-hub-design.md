# Home Assistant Matter Hub Stable 2.0.55 教學網站設計

**狀態：** 已核准  
**日期：** 2026-08-21  
**產品基準：** Home Assistant Matter Hub Stable `v2.0.55`，commit `6c8e8403d488fb06d2ac02d9199b92a0b8e8dccf`  
**網站：** `https://matter-hub-guide.woowtech.io/`  
**Repository：** `WOOWTECH/Woow_home_assistant_matter_hub_tutorial_site`

## 1. 目標

建立一個 WoowTech 繁體中文資源中心，以 22 章完整教學涵蓋 Stable 2.0.55 可由使用者操作或維運的功能，並提供四個入口：

1. 完整教學目錄
2. 銷售與導入指南
3. 提示詞工具箱
4. Skill 實戰手冊

教學以台灣繁體中文撰寫，稱呼讀者為「你」，不使用 emoji。每章 8–12 節、至少 4 個 FAQ，並包含故障排除與官方來源。特定選單、預設值、版本行為與限制均需以 v2.0.55 原始碼、官方文件或實機唯讀驗證為依據。

## 2. 非目標與版本邊界

- 不把 Alpha `2.1.0-alpha.870` 或 Testing `4.1.0-testing.25` 功能寫成 Stable 功能。
- 不把 Matter Hub 說成一般 Matter Controller；它的主要用途是將 Home Assistant 實體向外暴露成 Matter Bridge／Server Mode 節點。
- 不宣稱 v2.0.55 有可導覽的獨立 Diagnostics 頁。原始碼雖有 `DiagnosticsPage.tsx`，但 `routes.tsx` 未註冊路由；教學只涵蓋實際可到達的 Health、Bridge diagnostics、Network diagnostics 與 API。
- 不為了截圖建立、刪除或修改 Bridge、Standalone Device、Fabric、PIN、Plugin、使用者、憑證或配對。
- 不把示意圖偽裝成真實產品截圖。

每個功能使用三個獨立標籤：**release channel**（Stable／Alpha／Testing）、**product maturity**（正式／實驗性／deprecated）與 **controller support**（Apple／Google／Alexa／Aqara／SmartThings）。進入 Stable 不代表已脫離實驗性；v2.0.55 的 multi-entity Server Mode、Camera／Security Plugins 與部分 Matter 1.4 overrides 必須標示為實驗性。

來源衝突時的優先序為：v2.0.55 exact-tag 可到達程式碼與 schema → 同 tag README／changelog → 同 tag docs-site → Add-on mirror 固定 commit → 實機唯讀觀察。文件與程式碼衝突時不猜測，採程式碼可證實的保守描述。Testing callback architecture 明確列為 Stable 章節黑名單。

## 3. 資訊架構

網站沿用 `chapters.json` 作為單一資料來源，使用：

- `scripts/build_nav.js` 產生 `<head>`、側欄、pager、教學卡片與 sitemap。
- `scripts/check_links.js` 驗證頁面、連結、錨點、FAQ、圖示與結構。
- `index.html` 作為四卡資源總覽。
- `tutorial.html` 作為 22 章教學目錄。
- `sales.html`、`prompts.html`、`skills.html` 作為獨立手冊。

四個部分形成敘事順序：

1. **基礎：安裝與介面**（第 1–4 章）
2. **核心：篩選與映射**（第 5–12 章）
3. **配對：控制器與 Fabric**（第 13–17 章）
4. **維運：監控、安全與復原**（第 18–22 章）

## 4. 22 章課綱

| 章 | 檔案 | 主題 | 必須涵蓋 |
|---|---|---|---|
| 01 | `ch1_overview.html` | Matter Hub 是什麼 | Bridge、Fabric、Controller、Endpoint、與 HA Matter 整合差異、Stable/Alpha/Testing 邊界、限制 |
| 02 | `ch2_install.html` | 安裝 Stable 2.0.55 | Add-on、Docker、global npm、持久化與升級；Add-on Ingress/Host Network/HA API/amd64/aarch64；全部 stable CLI/environment start options 與低資源注意事項 |
| 03 | `ch3_dashboard.html` | Dashboard 與介面 | Widget 自訂/排序/重設、統計、捷徑、語言、深淺色模式、system-log dialog、版本不一致、WebSocket 警告、健康摘要 |
| 04 | `ch4_create_bridge.html` | 建立 Bridge | Wizard 十種範本、network preflight、Alexa port warning、remediation/filter guards、手動建立、Area Setup、批次建立、自動埠、名稱/圖示/國碼/優先序、匯入預覽 |
| 05 | `ch5_filters.html` | Filter Engine | Include/Exclude、ANY/ALL、wildcard、entity regex、domain、platform、labels、area、category、device/product/manufacturer/class、any-field regex、預覽與 Filter Reference |
| 06 | `ch6_bridge_settings.html` | Bridge 進階設定 | 全部 v2.0.55 Feature Flags、身份穩定、cover/fan 行為、vacuum/Alexa、強制同步、session recovery、watchdog、raw JSON |
| 07 | `ch7_entity_mapping.html` | Devices 與 Entity Mapping | Devices 搜尋/篩選/排序、failed-only、名稱、停用、Matter override、vendor/product/serial、mapping profile 匯出/預覽/選擇性匯入、裝置圖片上傳/移除/自動解析、controller support chips |
| 08 | `ch8_composed_entities.html` | 組合與關聯實體 | Composed subentities、battery、power/energy/current/voltage、humidity/pressure/temperature、fault/filter、utility meter、EVSE、節流與 debounce |
| 09 | `ch9_device_mapping_controls.html` | 控制設備映射 | light、switch、plug、lock、cover、climate、fan、air purifier、humidifier；各類 feature flags 與 controller 差異 |
| 10 | `ch10_device_mapping_sensors.html` | 感測與能源映射 | sensor、binary_sensor、weather、溫濕度/壓力/空品、contact/motion/occupancy、smoke/leak/freeze/rain、energy/electrical/battery/EVSE |
| 11 | `ch11_device_mapping_special.html` | 特殊設備映射 | media_player/speaker、valve/pump/water_heater、select/mode、alarm/event/siren/doorbell、dishwasher、vacuum、lawn_mower、automation/button/input_boolean/input_button/remote/scene/script、momentary/auto-reset 與 service areas |
| 12 | `ch12_standalone_devices.html` | Standalone／Server Mode | 實驗性 Server Mode 節點、最多十個關聯實體、第一個主實體、排序、建立/編輯/刪除、配對、適用控制器、Plugin 限制 |
| 13 | `ch13_commissioning_multifabric.html` | Commissioning 與 Multi-Fabric | QR/手動碼安全、Fabric、session/subscription、加入多控制器、移除 Fabric、reset commissioning、orphan cleanup |
| 14 | `ch14_apple_home.html` | Apple Home | 配對前提、Home App 流程、橋接器與房間整理、重新命名、常見 No Response、Apple 相容限制 |
| 15 | `ch15_google_home.html` | Google Home | Google Home App 配對、Google optimized template、裝置同步、房間整理、支援與限制 |
| 16 | `ch16_amazon_alexa.html` | Amazon Alexa | Alexa App 配對、必須由 5540 完成首次配對、約 80–100 裝置規模限制、cover/light/vacuum flags、疑難排解 |
| 17 | `ch17_controller_compatibility.html` | 控制器相容性 | Apple/Google/Alexa/Aqara/SmartThings matrix、Matter type 差異、多 Fabric 策略、分拆 Bridge、可預期限制 |
| 18 | `ch18_bridge_operations.html` | Bridge 與啟動管理 | start/stop/restart、批次操作、優先序拖曳、Startup、Force Sync、匯入/匯出、裝置樹、clusters、失敗原因、圖示、mapping profile 與 device-image 維運 |
| 19 | `ch19_health_network_map.html` | Health 與 Network Map | HA/Bridge/Fabric health、uptime、session/subscription、mDNS test、介面與位址、Network Map 拖曳/復原/重設/fit、system log、metrics、translation editor 的 override/custom language/import/export/reset |
| 20 | `ch20_network_security.html` | 網路與安全 | IPv6、mDNS、VLAN、OTBR/Thread 關係、防火牆、Ingress/base path、storage/log/protocol/mDNS/refresh/timeout start options、Basic Auth、IP allowlist、Lock Credentials、秘密資料處理 |
| 21 | `ch21_plugins_api.html` | Plugins、API、WebSocket | 實驗性 Camera/Security built-ins、npm/tgz/symlink、enable/disable/uninstall、schema/secret、circuit breaker、標準 Bridge 限制、REST/WebSocket/health/metrics |
| 22 | `ch22_backup_troubleshooting.html` | 備份與完整排錯 | Backup/Restore 範圍、assets、更新檢查、Auto Recovery、遷移、低資源、No Response、配對失敗、硬重設與災難復原 |

## 5. 功能覆蓋原則

### UI 頁面

Dashboard、Bridges、Bridge Wizard、Area Setup、Bridge Details/Edit、Devices、Standalone Devices、Network Map、Health、Labels/Filter Reference、Lock Credentials、Plugins、Settings、Startup 均至少有一章明確教學。功能盤點同時檢查 route、top-bar dialog 與頁內嵌入元件，明確涵蓋 preflight、system log、mapping-profile import/export、device image 與 translation editor，不只依賴 `routes.tsx`。404 與全域語言/狀態提示納入介面導覽或網站品質範圍。

### Bridge 與 Filter

完整列出十種 wizard template、一般/Server Mode、匯入匯出與批次操作。Filter 需涵蓋 v2.0.55 schema 所有 matcher，並解釋 Include ANY/ALL 與 Exclude 的評估方式。過時的單一 `label` matcher 標示 deprecated，不當成建議新寫法。

### Mapping 與裝置型別

第 8–11 章共同構成完整 reference。除了 HA domain，還要列出 Matter override type、相關 Feature Flags、linked entity 欄位及 Apple/Google/Alexa/Aqara 相容警告。內容採「用途、需要的 HA 實體、暴露結果、控制器限制、常見失敗」固定欄位，避免只列名稱。另建立 pinned feature manifest 與 domain-to-chapter checker，逐項比對 v2.0.55 `HomeAssistantDomain`，避免遺漏 automation、button、input_boolean、input_button、remote、scene、script 等較少被提及的 domain。

### 維運與安全

備份、更新、recovery、身份穩定、健康檢查、網路診斷、憑證與 API 都需有操作風險標示。Basic Auth 不描述成多帳號/RBAC/SSO；Lock Credentials 不展示真實 PIN。Plugin 安裝列為進階高風險操作，提醒套件供應鏈與備份。

## 6. 四卡資源中心

- **`tutorial.html`：** 22 章入口、四部分分組、建議閱讀路線。
- **`sales.html`：** 適合情境、需求盤點、控制器/網路/裝置上限、導入階段、風險揭露與驗收清單；不做誇張相容性承諾。
- **`prompts.html`：** 至少 45 組 Matter Hub 專用提示詞，涵蓋規劃、Filter、mapping、controller、network、diagnostics、security、backup；所有提示詞使用假資料。
- **`skills.html`：** 獨立 Skill 手冊，教代理如何查核 v2.0.55、避免越權操作、輸出功能矩陣、寫章節、審核安全與執行發布驗證。

## 7. 截圖與秘密資料安全

截圖來源為使用者提供的 Home Assistant 測試環境，但自動化只能唯讀：

- 可開啟頁面、分頁、展開區塊、搜尋與無副作用的篩選。
- 可開啟表單供截圖，但不得按 Save/Create/Delete/Pair/Reset/Install/Uninstall/Restore。
- 不新增或刪除 Bridge、Fabric、Standalone Device、Lock Credential、Plugin 或 Controller pairing。
- 截圖前以 DOM masking 或 overlay 明確遮蔽 QR payload、manual pairing code、setup PIN／commissioning passcode、discriminator、Lock PIN、Fabric/Node ID、HA token、IP、URL 中的秘密、log 內容與憑證。
- 所有首次 capture 只寫入 gitignored `artifacts/raw-screenshots/`；人工核准並確認遮蔽後，才複製到 `assets/screenshots/`。
- 每張 PNG 需人工開啟複查；不安全或需要改變狀態的畫面直接不截。
- `.env`、`storage_state.json`、整個 `artifacts/`、raw screenshots 與 probe artifacts 必須 gitignore。
- 完成後提醒使用者輪替測試帳號密碼。

## 8. 作者、查證與審查流程

內容分六條互不衝突的平行 lane：

1. 第 1–4 章
2. 第 5–8 章
3. 第 9–12 章
4. 第 13–17 章
5. 第 18–22 章
6. Hub、銷售、提示詞與 Skill 手冊

每條 lane 只修改自己的檔案。父流程整合後，再由獨立 reviewer 進行：

- **事實/版本/安全審查：** 逐項對照 v2.0.55 原始碼、官方文件與實機唯讀行為。
- **品牌/結構/可讀性審查：** Taiwan Traditional Chinese、WoowTech 品牌、8–12 sections、FAQ、troubleshooting、source links、responsive tables。

Critical 與 Important findings 全部修正後重審。任何無法證實的功能降級為保守描述或刪除。

## 9. 驗證與發布

發布前必須通過：

- `node scripts/build_nav.js --check`
- `node scripts/check_links.js`
- 22 章各 8–12 sections、至少 4 FAQ、troubleshooting 與 official sources
- Stable/Alpha/Testing 混用與其他產品 stale-term 掃描
- HTML 中無敏感值、QR、manual code、token、PIN 或真實內網資訊
- 所有 HTML 在 1200、360、320 px：HTTP 200、CSS 載入、無 console/page error、無水平 overflow
- sitemap、hub、三本手冊與代表章節 HTTPS 200；直接開啟 `404.html` 為 200，未知路徑為 HTTP 404 並顯示 branded body

完成後建立 GitHub repository、推送 `main`、啟用 GitHub Pages，設定 Pages custom domain 並保存 repository `CNAME`。Cloudflare 先建立 DNS-only CNAME：`matter-hub-guide.woowtech.io` → `woowtech.github.io`，等待 GitHub domain validation 與憑證後再更新為 proxied；兩階段 mutation 前都需列出精確效果並取得確認。最終驗證 custom hostname 正常服務，且 GitHub Pages project URL 正確 redirect 到 custom hostname。