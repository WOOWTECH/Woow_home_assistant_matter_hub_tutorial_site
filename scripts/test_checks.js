#!/usr/bin/env node
/** Deterministic regression tests for custom release checkers. */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..');
let failures = 0;

function run(label, args, expectedStatus, expectedText) {
  const result = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8' });
  const output = `${result.stdout || ''}${result.stderr || ''}`;
  const statusOk = result.status === expectedStatus;
  const textOk = !expectedText || expectedText.every((text) => output.includes(text));
  if (!statusOk || !textOk) {
    failures += 1;
    console.error(`✗ ${label}: expected status ${expectedStatus}, got ${result.status}`);
    if (!textOk) console.error(`  missing output: ${expectedText.filter((text) => !output.includes(text)).join(', ')}`);
    console.error(output.trim());
  } else {
    console.log(`✓ ${label}`);
  }
}

run('valid chapter passes', ['scripts/check_content.js', '--fixture=tests/fixtures/valid-chapter.html'], 0);
run('invalid chapter rejects structural shortcuts', ['scripts/check_content.js', '--fixture=tests/fixtures/invalid-chapter.html'], 1,
  ['faq section 只有', '缺少 id="troubleshoot"', 'steps section 必須包含', '缺少 id="sources"']);
run('ordinary numbers and placeholders pass secret scan', ['scripts/check_sensitive.js', '--fixture=tests/fixtures/sensitive-negative.txt'], 0);
run('quoted, opaque, and commissioning secrets fail scan', ['scripts/check_sensitive.js', '--fixture=tests/fixtures/sensitive-positive.txt'], 1,
  ['HA_TOKEN 含實值', 'HAMH_HOME_ASSISTANT_ACCESS_TOKEN 含實值', 'Authorization header 含實值', 'setup PIN 欄位含數值', 'discriminator 欄位含數值']);
run('current feature manifest passes schema', ['scripts/check_feature_manifest.js'], 0);
run('canonical Testing term fails independently of manifest additions', ['scripts/check_feature_manifest.js', '--html-fixture=tests/fixtures/testing-blacklist.html'], 1,
  ['Callback-based Architecture']);
run('canonical callback behavior fails independently of manifest additions', ['scripts/check_feature_manifest.js', '--html-fixture=tests/fixtures/testing-callback-behavior.html'], 1,
  ['Endpoint updates behaviors via setStateOf()']);

const baseManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'v2.0.55-feature-manifest.json'), 'utf8'));
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'matter-hub-checks-'));
const arrayManifest = structuredClone(baseManifest);
arrayManifest.entries[0].controllerSupport = ['unknown'];
const arrayPath = path.join(tempDir, 'array-manifest.json');
fs.writeFileSync(arrayPath, `${JSON.stringify(arrayManifest, null, 2)}\n`);
run('controller support arrays fail schema', ['scripts/check_feature_manifest.js', `--manifest=${arrayPath}`], 1,
  ['controllerSupport 必須是 per-controller object']);

const invalidStatusManifest = structuredClone(baseManifest);
invalidStatusManifest.entries[0].controllerSupport = {
  apple: 'maybe', google: 'unknown', alexa: 'unknown', aqara: 'unknown', smartThings: 'unknown', homekit: 'yes',
};
const invalidStatusPath = path.join(tempDir, 'invalid-status-manifest.json');
fs.writeFileSync(invalidStatusPath, `${JSON.stringify(invalidStatusManifest, null, 2)}\n`);
run('controller support keys and values are allowlisted', ['scripts/check_feature_manifest.js', `--manifest=${invalidStatusPath}`], 1,
  ['controllerSupport 含未知 controller homekit', 'apple support 值無效']);
fs.rmSync(tempDir, { recursive: true, force: true });

if (failures) {
  console.error(`✗ test_checks：${failures} 個 regression case 失敗`);
  process.exit(1);
}
console.log('✓ test_checks：9 個 regression cases 全部通過');
