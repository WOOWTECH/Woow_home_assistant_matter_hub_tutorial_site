#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'data/v2.0.55-feature-manifest.json'), 'utf8'));
const html = fs.readFileSync(path.join(root, 'ch17_controller_compatibility.html'), 'utf8');

const expected = manifest.entries
  .filter((item) => item.category === 'matterOverride')
  .map((item) => item.name)
  .sort();
const rowMatches = [...html.matchAll(/<tr\s+data-matter-type="([a-z0-9_]+)">([\s\S]*?)<\/tr>/g)];
const rows = rowMatches.map((match) => match[1]);
const actual = [...new Set(rows)].sort();
const duplicates = rows.filter((name, index) => rows.indexOf(name) !== index);
const missing = expected.filter((name) => !actual.includes(name));
const extra = actual.filter((name) => !expected.includes(name));

const errors = [];
if (expected.length !== 52) errors.push(`manifest mapping_override 數量不是 52：${expected.length}`);
if (rows.length !== 52) errors.push(`ch17 distinct-row 候選數不是 52：${rows.length}`);
if (duplicates.length) errors.push(`重複列：${[...new Set(duplicates)].join(', ')}`);
if (missing.length) errors.push(`缺少：${missing.join(', ')}`);
if (extra.length) errors.push(`多出：${extra.join(', ')}`);
for (const [, type, body] of rowMatches) {
  const cells = [...body.matchAll(/<td>([\s\S]*?)<\/td>/g)].map((match) => match[1].replace(/<[^>]+>/g, '').trim());
  if (cells.length !== 6) {
    errors.push(`${type} 欄位數不是 6：${cells.length}`);
    continue;
  }
  for (const value of cells.slice(1)) {
    if (!['yes', 'partial', 'no', 'unknown'].includes(value)) errors.push(`${type} 含無效支援值：${value}`);
  }
}

if (errors.length) {
  console.error('✗ Controller matrix 驗證失敗');
  errors.forEach((error) => console.error(`  - ${error}`));
  process.exit(1);
}

console.log('✓ Controller matrix：52 個 Matter override identifier 各有一列');
