#!/usr/bin/env node
/** Static regression gate for the public-site Docker build context. */
'use strict';

const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const dockerfile = fs.readFileSync(path.join(ROOT, 'Dockerfile'), 'utf8');
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'chapters.json'), 'utf8'));
const errors = [];

if (!/^COPY \*\.html \.\/$/m.test(dockerfile)) errors.push('Dockerfile 必須用 COPY *.html ./ 包含 22 章與 hub 手冊');
for (const file of ['index.html', 'tutorial.html', 'sales.html', 'prompts.html', 'skills.html', '404.html', ...(cfg.chapters || []).map((chapter) => chapter.file)]) {
  if (!fs.existsSync(path.join(ROOT, file))) errors.push(`缺少 Docker build 所需頁面 ${file}`);
}
for (const required of ['COPY assets ./assets', 'COPY robots.txt sitemap.xml LICENSE ./']) {
  if (!dockerfile.includes(required)) errors.push(`Dockerfile 缺少：${required}`);
}
for (const forbidden of ['COPY scripts', 'COPY data', 'COPY .env', 'COPY chapters.json']) {
  if (dockerfile.includes(forbidden)) errors.push(`Dockerfile 不可發佈 authoring input：${forbidden}`);
}
if ((cfg.chapters || []).length !== 22) errors.push(`chapters.json 應有 22 章，目前為 ${(cfg.chapters || []).length}`);

if (errors.length) {
  console.error(`✗ check_dockerfile 發現 ${errors.length} 個問題`);
  errors.forEach((error) => console.error(`  · ${error}`));
  process.exit(1);
}
console.log('✓ check_dockerfile：22 章、hub 手冊、404 與公開資源均在 image copy contract 內');
