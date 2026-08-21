#!/usr/bin/env node
/** Structural and editorial checks for generated tutorial chapters. */
'use strict';

const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SOURCE_COMMITS = [
  '6c8e8403d488fb06d2ac02d9199b92a0b8e8dccf',
  'a68dc435da8eb206e9efd51388d5d1ce798aefe0',
];
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'chapters.json'), 'utf8'));
const listed = new Set((cfg.chapters || []).map((chapter) => chapter.file));
const args = process.argv.slice(2);
const fixtureArg = args.find((arg) => arg.startsWith('--fixture='));
const positional = args.filter((arg) => !arg.startsWith('--'));

function resolveFiles() {
  if (fixtureArg) return [fixtureArg.slice('--fixture='.length)];
  if (positional.length) return positional;
  return [...listed];
}
function countListItems(body) {
  return (body.match(/<li\b/gi) || []).length;
}

const files = resolveFiles();
const css = fs.readFileSync(path.join(ROOT, 'assets/css/style.css'), 'utf8');
const validIcons = new Set([...css.matchAll(/section h2\[data-icon="([^"]+)"\]::before/g)].map((match) => match[1]));
const errors = [];
const emoji = /\p{Extended_Pictographic}/u;

for (const input of files) {
  const filePath = path.resolve(ROOT, input);
  const rel = path.relative(ROOT, filePath);
  if (!fs.existsSync(filePath)) { errors.push(`${input}: 檔案不存在`); continue; }
  if (!fixtureArg && positional.length && !listed.has(path.basename(input))) {
    errors.push(`${input}: positional 模式只接受 chapters.json 列出的章節`);
    continue;
  }

  const html = fs.readFileSync(filePath, 'utf8');
  const sections = [...html.matchAll(/<section\b([^>]*)>([\s\S]*?)<\/section>/gi)];
  if (sections.length < 8 || sections.length > 12) errors.push(`${rel}: section 數量為 ${sections.length}，必須介於 8–12`);

  const ids = [];
  const byId = new Map();
  for (const section of sections) {
    const attrs = section[1];
    const body = section[2];
    const id = (attrs.match(/\bid="([A-Za-z0-9_]+)"/) || [])[1];
    const nav = (attrs.match(/\bdata-nav="([^"]+)"/) || [])[1];
    if (!id) errors.push(`${rel}: section 缺少合法 id`);
    else { ids.push(id); byId.set(id, body); }
    if (!nav) errors.push(`${rel}: section ${id || '(無 id)'} 缺少 data-nav`);
    const h2 = body.match(/<h2\b([^>]*)>/i);
    if (!h2) { errors.push(`${rel}: section ${id || '(無 id)'} 缺少 h2`); continue; }
    const icon = (h2[1].match(/\bdata-icon="([^"]+)"/) || [])[1];
    if (!icon) errors.push(`${rel}: section ${id || '(無 id)'} 的 h2 缺 data-icon`);
    else if (!validIcons.has(icon)) errors.push(`${rel}: data-icon="${icon}" 未定義於 style.css`);
  }
  [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))].forEach((id) => errors.push(`${rel}: 重複 section id="${id}"`));

  const faqBody = byId.get('faq');
  if (!faqBody) {
    errors.push(`${rel}: 缺少 id="faq" section`);
  } else {
    const faqCount = (faqBody.match(/<details\b[^>]*\bclass="[^"]*\bfaq\b[^"]*"/gi) || []).length;
    if (faqCount < 4) errors.push(`${rel}: faq section 只有 ${faqCount} 則 FAQ，至少需要 4 則`);
  }

  const troubleshootBody = byId.get('troubleshoot');
  if (!troubleshootBody) {
    errors.push(`${rel}: 缺少 id="troubleshoot" section`);
  } else if (countListItems(troubleshootBody) < 4) {
    errors.push(`${rel}: troubleshoot 只有 ${countListItems(troubleshootBody)} 個清單項目，至少需要 4 個`);
  }

  const stepsBody = byId.get('steps');
  if (!stepsBody) {
    errors.push(`${rel}: 缺少 id="steps" section`);
  } else {
    const ol = stepsBody.match(/<ol\b[^>]*\bclass="[^"]*\bsteps\b[^"]*"[^>]*>([\s\S]*?)<\/ol>/i);
    if (!ol) errors.push(`${rel}: steps section 必須包含 <ol class="steps">`);
    else if (countListItems(ol[1]) < 4) errors.push(`${rel}: steps 只有 ${countListItems(ol[1])} 步，至少需要 4 步`);
  }

  const sourcesBody = byId.get('sources');
  if (!sourcesBody) {
    errors.push(`${rel}: 缺少 id="sources" section`);
  } else {
    const hrefs = [...sourcesBody.matchAll(/href="(https:\/\/[^"#?\s]+[^"\s]*)"/gi)].map((match) => match[1]);
    if (!hrefs.length) errors.push(`${rel}: sources section 至少需要一個 https 來源`);
    if (!hrefs.some((href) => SOURCE_COMMITS.some((commit) => href.includes(commit)))) {
      errors.push(`${rel}: sources section 至少需要一個固定到 v2.0.55 或 pinned Add-on commit 的來源`);
    }
  }

  const visibleText = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ');
  if (emoji.test(visibleText)) errors.push(`${rel}: 內容含 emoji`);
  if (/您/.test(visibleText)) errors.push(`${rel}: 請使用「你」，不要使用「您」`);
}

if (errors.length) {
  console.error(`✗ check_content 發現 ${errors.length} 個問題`);
  errors.forEach((error) => console.error(`  · ${error}`));
  process.exit(1);
}
const mode = fixtureArg ? 'fixture' : positional.length ? 'positional' : 'global';
console.log(`✓ check_content (${mode})：${files.length} 個檔案符合內容結構規格`);
