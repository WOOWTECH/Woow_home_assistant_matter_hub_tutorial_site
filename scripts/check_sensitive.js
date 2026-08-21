#!/usr/bin/env node
/** Fail when publishable text appears to contain live credentials or Matter commissioning data. */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const TEXT_EXT = new Set(['.html', '.js', '.json', '.md', '.yml', '.yaml', '.txt', '.xml', '.css', '.svg']);
const SKIP_DIRS = new Set(['.git', 'node_modules', 'artifacts']);
const PLACEHOLDER = /(?:your[-_ ]?(?:password|token)|example|placeholder|replace[-_ ]?me|<[^>]+>|\.{3}|你的(?:密碼|權杖)|假值)/i;
const ALLOWED_PRIVATE = new Set([
  '192.168.0.1', '192.168.1.1', '192.168.1.10', '192.168.1.50', '192.168.1.100',
  '10.0.0.1', '10.0.0.10', '10.0.0.50', '10.0.0.100', '172.16.0.1',
]);
const errors = [];

function walk(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory() && SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(full));
    else if (TEXT_EXT.has(path.extname(entry.name).toLowerCase())) files.push(full);
  }
  return files;
}

function report(file, lineNo, label) {
  errors.push(`${path.relative(ROOT, file)}:${lineNo}: ${label}`);
}

for (const file of walk(ROOT)) {
  const rel = path.relative(ROOT, file);
  if (rel === 'scripts/check_sensitive.js') continue;
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, index) => {
    const lineNo = index + 1;
    if (/\beyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/.test(line)) {
      report(file, lineNo, '疑似 JWT／Home Assistant access token');
    }
    const authMatch = line.match(/\bAuthorization\s*:\s*(?:Bearer|Basic)\s+([A-Za-z0-9+/_=-]{12,})/i);
    if (authMatch && !PLACEHOLDER.test(authMatch[1])) {
      report(file, lineNo, 'Authorization header 含實值');
    }
    const envMatch = line.match(/\bHA_(?:PASS|TOKEN)\s*=\s*([A-Za-z0-9!@$%^&*._+\/-]{6,})/i);
    if (envMatch && !PLACEHOLDER.test(envMatch[1])) {
      report(file, lineNo, 'HA secret environment variable 含實值');
    }
    if (/"cookies"\s*:\s*\[\s*\{/i.test(line) || /\bCookie\s*:\s*[^;\s]+=[^;\s]{6,}/i.test(line)) {
      report(file, lineNo, 'cookie／storage state 內容');
    }
    if (/\bMT:[A-Z0-9.\-]{6,}\b/.test(line)) report(file, lineNo, 'Matter QR payload');

    const hasCommissionContext = /(?:manual\s*(?:pairing\s*)?code|手動配對碼|setup\s*pin|commissioning\s*passcode|配對密碼|discriminator|lock\s*pin)/i.test(line);
    if (hasCommissionContext && /\b\d{4,21}\b/.test(line)) {
      report(file, lineNo, 'Matter commissioning／Lock PIN 欄位含數值');
    }

    for (const match of line.matchAll(/\b(?:10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2})\b/g)) {
      if (!ALLOWED_PRIVATE.has(match[0])) report(file, lineNo, `未核准的私有 IP ${match[0]}`);
    }
    if (/\b(?:woowtech-ha|ha-test|matter-test|staging-ha)\.woowtech\.io\b/i.test(line)) {
      report(file, lineNo, '測試環境 hostname');
    }
  });
}

if (errors.length) {
  console.error(`✗ check_sensitive 發現 ${errors.length} 個疑似敏感值`);
  errors.forEach((error) => console.error(`  · ${error}`));
  process.exit(1);
}
console.log('✓ check_sensitive：未在文字檔發現可辨識的秘密或測試環境資料');
