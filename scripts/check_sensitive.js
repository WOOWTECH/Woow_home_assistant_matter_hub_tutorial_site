#!/usr/bin/env node
/** Fail when publishable text appears to contain live credentials or Matter commissioning data. */
'use strict';

const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TEXT_EXT = new Set(['.html', '.js', '.json', '.md', '.yml', '.yaml', '.txt', '.xml', '.css', '.svg']);
const SKIP_DIRS = new Set(['.git', 'node_modules', 'artifacts']);
const FIXTURE_PREFIX = path.join('tests', 'fixtures', 'sensitive-');
const PLACEHOLDER = /(?:your[-_ ]?(?:password|token)|example|placeholder|replace[-_ ]?me|change[-_ ]?me|redacted|x{3,}|<[^>]+>|&lt;[^&]+&gt;|\.{3}|你的(?:密碼|權杖)|假值|例如|範例|示例)/i;
const ALLOWED_PRIVATE = new Set([
  '192.168.0.1', '192.168.1.1', '192.168.1.10', '192.168.1.50', '192.168.1.100',
  '10.0.0.1', '10.0.0.10', '10.0.0.50', '10.0.0.100', '172.16.0.1',
]);
const errors = [];
const fixtureArg = process.argv.slice(2).find((arg) => arg.startsWith('--fixture='));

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
function report(file, lineNo, label) { errors.push(`${path.relative(ROOT, file)}:${lineNo}: ${label}`); }
function unquote(value) { return value.replace(/^["']|["'],?$/g, '').trim(); }
function isSecretValue(value, minimum = 6) {
  const clean = unquote(value);
  return clean.length >= minimum && !PLACEHOLDER.test(clean);
}
function normalizedDigits(value) { return String(value).replace(/\D/g, ''); }
function privateIpv6Kind(value) {
  const address = value.replace(/\/\d+$/, '');
  const first = Number.parseInt(address.split(':')[0], 16);
  if (!Number.isFinite(first)) return null;
  if ((first & 0xfe00) === 0xfc00) return 'IPv6 ULA';
  if ((first & 0xffc0) === 0xfe80) return 'IPv6 link-local';
  return null;
}

let files;
if (fixtureArg) {
  files = [path.resolve(ROOT, fixtureArg.slice('--fixture='.length))];
} else {
  files = walk(ROOT).filter((file) => {
    const rel = path.relative(ROOT, file);
    return rel !== 'scripts/check_sensitive.js' && !rel.startsWith(FIXTURE_PREFIX);
  });
}

for (const file of files) {
  if (!fs.existsSync(file)) { errors.push(`${path.relative(ROOT, file)}: fixture 不存在`); continue; }
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, index) => {
    const lineNo = index + 1;
    if (/\beyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/.test(line)) report(file, lineNo, '疑似 JWT／Home Assistant access token');

    const envRe = /["']?(HAMH_HOME_ASSISTANT_ACCESS_TOKEN|HA_TOKEN|HA_PASS)["']?\s*(?:=|:)\s*(?:["']([^"']+)["']|([^\s,#;`"'、]+))/gi;
    for (const match of line.matchAll(envRe)) {
      const value = match[2] || match[3] || '';
      if (isSecretValue(value, 6)) report(file, lineNo, `${match[1]} 含實值`);
    }

    const authRe = /["']?Authorization["']?\s*(?:=|:)\s*(?:["']([^"']+)["']|((?:(?:Bearer|Basic)\s+)?[^\s,;`]+))/gi;
    for (const match of line.matchAll(authRe)) {
      const value = match[1] || match[2] || '';
      if (isSecretValue(value.replace(/^(?:Bearer|Basic)\s+/i, ''), 8)) report(file, lineNo, 'Authorization header 含實值');
    }

    const cookieRe = /["']?(?:Cookie|Set-Cookie)["']?\s*(?:=|:)\s*(?:["']([^"']+)["']|([^\s,;]+=[^\s,;]+))/gi;
    for (const match of line.matchAll(cookieRe)) {
      const value = match[1] || match[2] || '';
      if (isSecretValue(value, 8)) report(file, lineNo, 'Cookie header 含實值');
    }
    if (/"cookies"\s*:\s*\[\s*\{/i.test(line)) report(file, lineNo, 'storage state cookie 內容');
    if (/\bMT:[A-Z0-9.\-]{6,}\b/.test(line)) report(file, lineNo, 'Matter QR payload');

    const commissioningRe = /["']?(manual(?:[ _-]+pairing)?[ _-]+code|手動配對碼|setup[ _-]+pin|commissioning[ _-]+passcode|配對密碼|discriminator|lock[ _-]+pin)["']?\s*(?:=|:)\s*["']?([0-9][0-9 ._-]{2,30})["']?/gi;
    for (const match of line.matchAll(commissioningRe)) {
      const digits = normalizedDigits(match[2]);
      if (digits.length >= 4 && digits.length <= 21 && !PLACEHOLDER.test(match[2])) report(file, lineNo, `${match[1]} 欄位含數值`);
    }

    const fabricNodeRe = /["']?((?:fabric|node)[ _-]*(?:id|identifier))["']?\s*(?:=|:)\s*["']?(0x[0-9a-f]{4,16}|\d{4,20})["']?/gi;
    for (const match of line.matchAll(fabricNodeRe)) {
      if (!PLACEHOLDER.test(match[2])) report(file, lineNo, `${match[1]} 欄位含識別值`);
    }

    for (const match of line.matchAll(/\b(?:10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2})\b/g)) {
      if (!ALLOWED_PRIVATE.has(match[0])) report(file, lineNo, `未核准的私有 IP ${match[0]}`);
    }
    for (const match of line.matchAll(/\b[0-9a-f]{2,4}:[0-9a-f:./]+\b/gi)) {
      const canonicalPrefix = /^(?:fc00::\/7|fe80::\/10)$/i.test(match[0]);
      const kind = privateIpv6Kind(match[0]);
      if (kind && !canonicalPrefix && !PLACEHOLDER.test(line)) report(file, lineNo, `${kind} 位址 ${match[0]}`);
    }
    if (/\b(?:woowtech-ha|ha-test|matter-test|staging-ha)\.woowtech\.io\b/i.test(line)) report(file, lineNo, '測試環境 hostname');
  });
}

if (errors.length) {
  console.error(`✗ check_sensitive 發現 ${errors.length} 個疑似敏感值`);
  errors.forEach((error) => console.error(`  · ${error}`));
  process.exit(1);
}
console.log(`✓ check_sensitive${fixtureArg ? ' (fixture)' : ''}：未在文字檔發現可辨識的秘密或測試環境資料`);
