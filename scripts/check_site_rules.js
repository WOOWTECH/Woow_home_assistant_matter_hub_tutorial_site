#!/usr/bin/env node
/**
 * check_site_rules.js — 本站專屬的額外房規（kit 的 check_links.js 沒有的部分）。
 *
 *   node scripts/check_site_rules.js               # 檢查 zh-TW（repo 根目錄）
 *   SITE_ROOT=en node scripts/check_site_rules.js  # 檢查 en/
 *
 * 這些規則原本住在本站舊版 check_links.js／build_nav.js；換成共用 kit 之後搬到這裡，kit 檔案保持 byte-identical。
 *   1. 共用連結解析器 lib/html_links.js：不允許的 URL scheme、穿越網站根目錄、無效 percent encoding、
 *      query string、單引號屬性，以及「跨頁 fragment」（foo.html#bar 的 bar 必須存在於 foo.html）
 *   2. 內容頁 FAQ 至少 4 則（kit 只擋 < 3）
 *   3. 重複 id 用較寬的比對（單／雙引號、大小寫、= 兩側空白）
 *
 * 有任何錯誤就 exit 1。
 */

'use strict';

const fs = require('fs');
const path = require('path');
const i18n = require('./lib/i18n');
const { validateHtmlLinks } = require('./lib/html_links');

const { repoRoot: REPO_ROOT, root: ROOT, subdir: SUBDIR } = i18n.resolveRoot();
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'chapters.json'), 'utf8'));
const rootCfg = SUBDIR ? JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'chapters.json'), 'utf8')) : cfg;
// 根目錄相對連結（/assets/…）永遠相對於網域根 = repo 根目錄，所以 basePrefix 取主站 baseUrl。
const BASE_PREFIX = new URL(rootCfg.site.baseUrl).pathname.replace(/\/$/, '') + '/'; // 自訂網域時為 "/"

const CATALOG = (cfg.hub && cfg.hub.catalog) || 'index.html';
const HUB_PAGES = (cfg.hub && cfg.hub.pages) || [];
const NON_CONTENT = new Set(['index.html', '404.html', CATALOG, ...HUB_PAGES]);

const errors = [];
const htmlFiles = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html')).sort();

for (const file of htmlFiles) {
  const html = fs.readFileSync(path.join(ROOT, file), 'utf8');

  // 3. 重複 id（寬鬆比對）
  const allIds = [...html.matchAll(/\bid\s*=\s*(["'])(.*?)\1/gi)].map((m) => m[2]);
  const dupes = allIds.filter((id, i) => allIds.indexOf(id) !== i);
  [...new Set(dupes)].forEach((id) => errors.push(`${file}: 重複的 id="${id}"`));

  // 2. 內容頁 FAQ ≥ 4
  if (!NON_CONTENT.has(file)) {
    const faq = (html.match(/<details class="faq">/g) || []).length;
    if (faq < 4) errors.push(`${file}: 常見問題只有 ${faq} 則，房規要求至少 4 則`);
  }
}

// 1. 共用連結解析器：以 repo 根目錄為 root，語系子目錄的頁面以 "<subdir>/<file>" 傳入，
//    這樣 en/ 的 ../assets/ 會正確落在 repo 內、ch2.html 會落在 en/ch2.html。
const files = htmlFiles.map((f) => (SUBDIR ? `${SUBDIR}/${f}` : f));
errors.push(...validateHtmlLinks({ root: REPO_ROOT, files, basePrefix: BASE_PREFIX }));

if (errors.length) {
  console.error(`\n✗ check_site_rules 發現 ${errors.length} 個問題：`);
  errors.forEach((e) => console.error('  · ' + e));
  process.exit(1);
}

console.log(`✓ check_site_rules：${SUBDIR ? SUBDIR + '/ ' : ''}${htmlFiles.length} 個頁面的跨頁錨點、URL scheme、FAQ 數與 id 都符合本站房規`);
