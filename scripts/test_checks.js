#!/usr/bin/env node
/** Deterministic regression tests for custom release checkers. */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { validateHtmlLinks } = require('./lib/html_links');
const { alternates } = require('./lib/i18n');
const { checkGateF } = require('./lib/i18n_gate_f');
const ROOT = path.resolve(__dirname, '..');
let failures = 0;
let cases = 0;

function record(label, passed, detail = '') {
  cases += 1;
  if (!passed) {
    failures += 1;
    console.error(`✗ ${label}${detail ? `: ${detail}` : ''}`);
  } else console.log(`✓ ${label}`);
}
function run(label, args, expectedStatus, expectedText = []) {
  cases += 1;
  const result = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8' });
  const output = `${result.stdout || ''}${result.stderr || ''}`;
  const statusOk = result.status === expectedStatus;
  const textOk = expectedText.every((text) => output.includes(text));
  if (!statusOk || !textOk) {
    failures += 1;
    console.error(`✗ ${label}: expected status ${expectedStatus}, got ${result.status}`);
    if (!textOk) console.error(`  missing output: ${expectedText.filter((text) => !output.includes(text)).join(', ')}`);
    console.error(output.trim());
  } else console.log(`✓ ${label}`);
  return { result, output };
}
function cssRuleProperty(css, selector, property) {
  const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rule = css.match(new RegExp(`^\\s*${escapeRegex(selector)}\\s*\\{([^}]*)\\}`, 'm'));
  if (!rule) return null;
  const declaration = rule[1].match(new RegExp(`(?:^|;)\\s*${escapeRegex(property)}\\s*:\\s*([^;]+)`));
  return declaration ? declaration[1].trim() : null;
}
function cssVariables(css) {
  return Object.fromEntries([...css.matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-f]{6}|var\(--[\w-]+\))/gi)]
    .map((match) => [match[1], match[2]]));
}
function resolveCssColor(value, variables, seen = new Set()) {
  const variable = value && value.match(/^var\((--[\w-]+)\)$/);
  if (!variable) return /^#[0-9a-f]{6}$/i.test(value || '') ? value : null;
  if (seen.has(variable[1]) || !variables[variable[1]]) return null;
  seen.add(variable[1]);
  return resolveCssColor(variables[variable[1]], variables, seen);
}
function relativeLuminance(hex) {
  const channel = (offset) => {
    const normalized = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}
function contrastRatio(foreground, background) {
  const foregroundLuminance = relativeLuminance(foreground);
  const backgroundLuminance = relativeLuminance(background);
  return (Math.max(foregroundLuminance, backgroundLuminance) + 0.05)
    / (Math.min(foregroundLuminance, backgroundLuminance) + 0.05);
}

const sharedCss = fs.readFileSync(path.join(ROOT, 'assets', 'css', 'style.css'), 'utf8');
const sharedCssVariables = cssVariables(sharedCss);
const globalLinkColor = cssRuleProperty(sharedCss, 'a', 'color');
const sidebarPartLabelColor = cssRuleProperty(sharedCss, '.sidebar ol li.part-label', 'color');
const globalLinkContrast = contrastRatio(
  resolveCssColor(globalLinkColor, sharedCssVariables),
  resolveCssColor('var(--paper)', sharedCssVariables),
);
const sidebarPartLabelContrast = contrastRatio(
  resolveCssColor(sidebarPartLabelColor, sharedCssVariables),
  resolveCssColor('var(--surface)', sharedCssVariables),
);
record('global link selector uses the darker brand blue token', globalLinkColor === 'var(--ww-blue-700)', globalLinkColor || 'missing');
record('global links meet 4.5:1 contrast on paper', globalLinkContrast >= 4.5, globalLinkContrast.toFixed(3));
record('sidebar part labels use the accessible dark neutral token', sidebarPartLabelColor === 'var(--ink-500)', sidebarPartLabelColor || 'missing');
record('11px sidebar part labels meet 4.5:1 contrast on white', sidebarPartLabelContrast >= 4.5, sidebarPartLabelContrast.toFixed(3));
record('brand spot token remains #6183FC', sharedCssVariables['--ww-blue'] === '#6183FC', sharedCssVariables['--ww-blue']);
const chapterPreRule = sharedCss.match(/\.content pre,\s*pre\.code-block\s*\{([^}]*)\}/);
record('chapter pre blocks own horizontal scrolling',
  Boolean(chapterPreRule && /overflow-x\s*:\s*auto/.test(chapterPreRule[1]) && /max-width\s*:\s*100%/.test(chapterPreRule[1])),
  chapterPreRule ? chapterPreRule[1].replace(/\s+/g, ' ').trim() : 'missing rule');
const tableScrollRule = sharedCss.match(/^\.table-scroll\s*\{([^}]*)\}/m);
record('table wrapper contains wide tables without document overflow',
  Boolean(tableScrollRule && /overflow-x\s*:\s*auto/.test(tableScrollRule[1]) && /max-width\s*:\s*100%/.test(tableScrollRule[1])),
  tableScrollRule ? tableScrollRule[1].replace(/\s+/g, ' ').trim() : 'missing rule');
record('mobile resource navigation uses a wrapped two-column grid',
  /@media\s*\(max-width\s*:\s*720px\)[\s\S]*?\.topnav\s*\{[^}]*display\s*:\s*grid[^}]*grid-template-columns\s*:\s*repeat\(2,minmax\(0,1fr\)\)/.test(sharedCss));
record('long translated section headings can wrap without widening the viewport',
  /\.chapter-header h1,\s*\.content h2\s*\{[^}]*overflow-wrap\s*:\s*anywhere/.test(sharedCss)
  && /\.resource-page h1,\s*\.resource-page h2,\s*\.prompt-card p\s*\{[^}]*overflow-wrap\s*:\s*anywhere/.test(sharedCss));
record('long prompt placeholders cannot widen their grid cards',
  /\.prompt-card\s*\{[^}]*min-width\s*:\s*0/.test(sharedCss));
for (const file of ['ch1_overview.html', 'ch2_install.html', 'ch13_commissioning_multifabric.html', 'ch18_bridge_operations.html']) {
  const html = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const tables = (html.match(/<table class="data-table"/g) || []).length;
  const wrappedTables = (html.match(/<div class="table-scroll"><table class="data-table"/g) || []).length;
  record(`${file} keeps every responsive data table semantic inside a scroll wrapper`, tables > 0 && wrappedTables === tables,
    `${wrappedTables}/${tables}`);
}

run('valid chapter fixture passes', ['scripts/check_content.js', '--fixture=tests/fixtures/valid-chapter.html'], 0);
run('listed positional chapter passes', ['scripts/check_content.js', 'ch1_overview.html'], 0);
run('non-chapter positional path is rejected', ['scripts/check_content.js', 'tests/fixtures/valid-chapter.html'], 1,
  ['positional 模式只接受 chapters.json 列出的精確章節路徑']);
const externalFixture = path.join(os.tmpdir(), `matter-hub-external-${process.pid}.html`);
fs.writeFileSync(externalFixture, fs.readFileSync(path.join(ROOT, 'tests/fixtures/valid-chapter.html')));
run('external positional path is rejected', ['scripts/check_content.js', externalFixture], 1, ['路徑不可離開 repository root']);
fs.rmSync(externalFixture, { force: true });
run('invalid chapter rejects structural shortcuts', ['scripts/check_content.js', '--fixture=tests/fixtures/invalid-chapter.html'], 1,
  ['faq section 只有', '缺少 id="troubleshoot"', 'steps section 必須包含', '缺少 id="sources"']);
run('nested list items cannot inflate direct counts', ['scripts/check_content.js', '--fixture=tests/fixtures/nested-list-chapter.html'], 1,
  ['steps 只有 1 個頂層步驟', 'troubleshoot 只有 1 個頂層清單項目']);

run('ordinary numbers and placeholders pass secret scan', ['scripts/check_sensitive.js', '--fixture=tests/fixtures/sensitive-negative.txt'], 0);
run('grouped commissioning, fabric/node, IPv4/IPv6 secrets fail scan', ['scripts/check_sensitive.js', '--fixture=tests/fixtures/sensitive-positive.txt'], 1,
  ['HA_TOKEN 含實值', 'setup PIN 欄位含數值', 'manual pairing code 欄位含數值', 'fabricId 欄位含識別值', 'node_id 欄位含識別值', 'IPv6 ULA', 'IPv6 link-local', '未核准的私有 IP']);

const linkDir = fs.mkdtempSync(path.join(os.tmpdir(), 'matter-hub-links-'));
fs.mkdirSync(path.join(linkDir, 'assets'));
fs.writeFileSync(path.join(linkDir, 'assets/site.css'), 'body{}');
fs.writeFileSync(path.join(linkDir, 'b.html'), '<div id="target"></div>');
fs.writeFileSync(path.join(linkDir, 'a.html'), [
  '<div id="local"></div>',
  "<a href='b.html?mode=print#target'>single quote and query</a>",
  '<a href="/guide/b.html#target">base-prefixed root relative</a>',
  '<link href="/assets/site.css?v=1" />',
  '<a href="#local">same page</a>',
  '<a href="mailto:test@example.invalid">mail</a><a href="tel:+886000000000">tel</a>',
  '<img src="data:image/gif;base64,AAAA" />',
].join('\n'));
let linkErrors = validateHtmlLinks({ root: linkDir, files: ['a.html', 'b.html'], basePrefix: '/guide/' });
record('shared resolver accepts query, root-relative, same/cross-page fragments and single quotes', linkErrors.length === 0, linkErrors.join('; '));
fs.writeFileSync(path.join(linkDir, 'bad.html'), '<a href="b.html#missing">bad fragment</a><a href="../escape.html">escape</a>');
linkErrors = validateHtmlLinks({ root: linkDir, files: ['bad.html'], basePrefix: '/guide/' });
record('shared resolver rejects missing cross-page fragment and traversal',
  linkErrors.some((error) => error.includes('沒有對應 id')) && linkErrors.some((error) => error.includes('穿越網站根目錄')), linkErrors.join('; '));
fs.rmSync(linkDir, { recursive: true, force: true });

const chapterPath = path.join(ROOT, 'ch1_overview.html');
const chapterOriginal = fs.readFileSync(chapterPath, 'utf8');
try {
  fs.writeFileSync(chapterPath, chapterOriginal.replace('</main>', '<a href="missing-regression.html#none">bad</a></main>'));
  run('check_links integration rejects invalid file/fragment', ['scripts/check_links.js'], 1, ['missing-regression.html#none']);
  // 共用解析器自 kit 化後住在 check_site_rules.js（build_nav.js 是 13 站共用的 kit 檔，不再掛本站的解析器）
  run('check_site_rules shared resolver rejects invalid file/fragment', ['scripts/check_site_rules.js'], 1, ['missing-regression.html#none']);
} finally {
  fs.writeFileSync(chapterPath, chapterOriginal);
}
run('check_links returns to green after negative fixture restore', ['scripts/check_links.js'], 0);

const chaptersPath = path.join(ROOT, 'chapters.json');
const chapterStat = fs.statSync(chaptersPath);
try {
  const future = new Date(chapterStat.mtimeMs + 86_400_000);
  fs.utimesSync(chaptersPath, chapterStat.atime, future);
  run('chapters.json mtime cannot cause build_nav drift', ['scripts/build_nav.js', '--check'], 0);
} finally {
  fs.utimesSync(chaptersPath, chapterStat.atime, chapterStat.mtime);
}

const gateFLedger = { units: { 'en:index.html#main': { status: 'complete' } } };
const publishedLocales = { en: { dir: 'en', hreflang: 'en', published: true } };
const alternateArgs = {
  page: 'index.html',
  primaryBase: 'https://example.test',
  primaryLangs: ['zh-Hant', 'zh'],
  localeBase: 'https://example.test/en',
  ledger: gateFLedger,
  locales: publishedLocales,
  xDefault: 'en',
};
const primaryAlternates = alternates({ ...alternateArgs, isPrimary: true });
const englishAlternates = alternates({ ...alternateArgs, isPrimary: false, locale: 'en' });
const expectedDefault = 'https://example.test/en/';
record('published primary alternates include x-default to English',
  primaryAlternates.some((link) => link.hreflang === 'x-default' && link.href === expectedDefault));
record('published English alternates include the same x-default',
  englishAlternates.some((link) => link.hreflang === 'x-default' && link.href === expectedDefault));
const renderAlternates = (links) => links.map((link) => `<link rel="alternate" hreflang="${link.hreflang}" href="${link.href}">`).join('');
const publishedGateArgs = {
  code: 'en',
  file: 'index.html',
  published: true,
  status: 'complete',
  en: renderAlternates(englishAlternates),
  zh: renderAlternates(primaryAlternates),
  sitemap: '<loc>https://example.test/en/</loc>',
  pageUrl: 'https://example.test/en/',
  primaryBase: 'https://example.test',
  localeDir: 'en',
  localeHreflang: 'en',
  zhRel: '',
  expectedXDefaultUrl: expectedDefault,
};
record('Gate F accepts complete published reciprocal and x-default metadata', checkGateF(publishedGateArgs).length === 0,
  checkGateF(publishedGateArgs).join('; '));
const missingDefaultErrors = checkGateF({
  ...publishedGateArgs,
  en: publishedGateArgs.en.replace(/<link rel="alternate" hreflang="x-default"[^>]*>/, ''),
  zh: publishedGateArgs.zh.replace(/<link rel="alternate" hreflang="x-default"[^>]*>/, ''),
});
record('Gate F rejects missing published x-default on both roots',
  missingDefaultErrors.length === 2 && missingDefaultErrors.every((error) => error.includes('x-default')),
  missingDefaultErrors.join('; '));
const unpublishedLocales = { en: { dir: 'en', hreflang: 'en', published: false } };
const unpublishedPrimary = alternates({ ...alternateArgs, locales: unpublishedLocales, isPrimary: true });
const unpublishedEnglish = alternates({ ...alternateArgs, locales: unpublishedLocales, isPrimary: false, locale: 'en' });
record('unpublished mode deterministically suppresses all alternates', unpublishedPrimary.length === 0 && unpublishedEnglish.length === 0);
record('Gate F accepts unpublished noindex/no-sitemap output', checkGateF({
  ...publishedGateArgs,
  published: false,
  en: '<meta name="robots" content="noindex,follow">',
  zh: '',
  sitemap: '',
  expectedXDefaultUrl: null,
}).length === 0);

run('current Docker public copy contract passes', ['scripts/check_dockerfile.js'], 0);
const tempDir = fs.mkdtempSync(path.join(ROOT, 'tests', '.tmp-checks-'));
const badDockerPath = path.join(tempDir, 'Dockerfile.bad');
fs.writeFileSync(badDockerPath, fs.readFileSync(path.join(ROOT, 'Dockerfile'), 'utf8').replace('COPY *.html ./', 'COPY . ./'));
run('broad Docker COPY context is rejected', ['scripts/check_dockerfile.js', `--dockerfile=${badDockerPath}`], 1,
  ['COPY source 不可擴大或逃逸 context', '缺少 public COPY source：*.html']);
const broadEnglishDockerPath = path.join(tempDir, 'Dockerfile.broad-english');
fs.writeFileSync(broadEnglishDockerPath, fs.readFileSync(path.join(ROOT, 'Dockerfile'), 'utf8').replace('COPY en/*.html ./en/', 'COPY en ./en/'));
run('broad English authoring directory COPY is rejected', ['scripts/check_dockerfile.js', `--dockerfile=${broadEnglishDockerPath}`], 1,
  ['COPY source 不在 public allowlist：en', '缺少 public COPY source：en/*.html']);
const missingEnglishSitemapPath = path.join(tempDir, 'Dockerfile.missing-en-sitemap');
fs.writeFileSync(missingEnglishSitemapPath, fs.readFileSync(path.join(ROOT, 'Dockerfile'), 'utf8').replace('COPY en/sitemap.xml ./en/sitemap.xml\n', ''));
run('missing English sitemap COPY is rejected', ['scripts/check_dockerfile.js', `--dockerfile=${missingEnglishSitemapPath}`], 1,
  ['缺少 public COPY source：en/sitemap.xml', '必須把 en/sitemap.xml 複製到 ./en/sitemap.xml']);
const englishMetadataDockerPath = path.join(tempDir, 'Dockerfile.en-metadata');
fs.writeFileSync(englishMetadataDockerPath, `${fs.readFileSync(path.join(ROOT, 'Dockerfile'), 'utf8')}\nCOPY en/chapters.json ./en/chapters.json\n`);
run('English authoring metadata COPY is rejected', ['scripts/check_dockerfile.js', `--dockerfile=${englishMetadataDockerPath}`], 1,
  ['COPY source 不在 public allowlist：en/chapters.json']);
const dockerignoreText = fs.readFileSync(path.join(ROOT, '.dockerignore'), 'utf8');
const missingDefaultDenyPath = path.join(tempDir, '.dockerignore.missing-default');
fs.writeFileSync(missingDefaultDenyPath, dockerignoreText.split(/\r?\n/).filter((line) => line.trim() !== '*').join('\n'));
run('missing Docker default-deny rule is rejected', ['scripts/check_dockerfile.js', `--dockerignore=${missingDefaultDenyPath}`], 1,
  ['必須以 * default-deny 規則開始']);
const addDockerPath = path.join(tempDir, 'Dockerfile.add');
fs.writeFileSync(addDockerPath, `${fs.readFileSync(path.join(ROOT, 'Dockerfile'), 'utf8')}\nADD .env /run/secret\n`);
run('malicious Docker ADD is rejected', ['scripts/check_dockerfile.js', `--dockerfile=${addDockerPath}`], 1,
  ['禁止 ADD instruction']);
const extraNegationPath = path.join(tempDir, '.dockerignore.extra-negation');
fs.writeFileSync(extraNegationPath, `${dockerignoreText}!/.env\n`);
run('extra root secret allowlist is rejected', ['scripts/check_dockerfile.js', `--dockerignore=${extraNegationPath}`], 1,
  ['含未核准規則：!/.env']);
const englishMetadataIgnorePath = path.join(tempDir, '.dockerignore.en-metadata');
fs.writeFileSync(englishMetadataIgnorePath, `${dockerignoreText}!en/chapters.json\n`);
run('English authoring metadata re-inclusion is rejected', ['scripts/check_dockerfile.js', `--dockerignore=${englishMetadataIgnorePath}`], 1,
  ['含未核准規則：!en/chapters.json']);
const rawReincludePath = path.join(tempDir, '.dockerignore.raw-reinclude');
fs.writeFileSync(rawReincludePath, `${dockerignoreText}!assets/screenshots/ch1/secret.raw.png\n`);
run('raw screenshot re-inclusion is rejected', ['scripts/check_dockerfile.js', `--dockerignore=${rawReincludePath}`], 1,
  ['不得重新納入 raw screenshot']);
const duplicateAssetsAfterRawPath = path.join(tempDir, '.dockerignore.duplicate-assets-after-raw');
fs.writeFileSync(duplicateAssetsAfterRawPath,
  dockerignoreText.replace('assets/**/*.raw.png\n', 'assets/**/*.raw.png\n!assets/**\n'));
run('duplicate assets allowlist after raw exclusion is rejected',
  ['scripts/check_dockerfile.js', `--dockerignore=${duplicateAssetsAfterRawPath}`], 1,
  ['必須與核准規則逐行、等長且同順序完全相符']);

run('current feature manifest passes canonical catalog', ['scripts/check_feature_manifest.js'], 0);
run('canonical Testing term fails independently of manifest additions', ['scripts/check_feature_manifest.js', '--html-fixture=tests/fixtures/testing-blacklist.html'], 1,
  ['Callback-based Architecture']);
run('canonical callback behavior fails independently of manifest additions', ['scripts/check_feature_manifest.js', '--html-fixture=tests/fixtures/testing-callback-behavior.html'], 1,
  ['Endpoint updates behaviors via setStateOf()']);

const baseManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'v2.0.55-feature-manifest.json'), 'utf8'));
function mutatedManifest(label, mutate, expected) {
  const copy = structuredClone(baseManifest);
  mutate(copy);
  const file = path.join(tempDir, `${label.replace(/[^a-z0-9]+/gi, '-')}.json`);
  fs.writeFileSync(file, `${JSON.stringify(copy, null, 2)}\n`);
  run(label, ['scripts/check_feature_manifest.js', `--manifest=${file}`], 1, expected);
}
mutatedManifest('manifest deletion is rejected', (copy) => copy.entries.shift(), ['immutable catalog 項目被刪除']);
mutatedManifest('duplicate category/name is rejected', (copy) => {
  copy.entries[1].category = copy.entries[0].category;
  copy.entries[1].name = copy.entries[0].name;
}, ['category/name 重複']);
mutatedManifest('mismatched id is rejected', (copy) => { copy.entries[0].id = 'route:forged'; }, ['id 必須等於 category:name']);
mutatedManifest('wrong chapter is rejected', (copy) => { copy.entries[0].chapter = 22; }, ['chapter 與 immutable catalog 不符']);
mutatedManifest('unknown category is rejected', (copy) => { copy.entries[0].category = 'futureFeature'; }, ['未知 category futureFeature']);
mutatedManifest('forged source URL is rejected', (copy) => {
  copy.entries[0].source = `https://evil.invalid/RiDDiX/home-assistant-matter-hub/blob/${copy.sourceCommit}/routes.tsx`;
}, ['source 不是 allowlisted repository']);
mutatedManifest('unrelated pinned source path is rejected', (copy) => {
  copy.entries[0].source = `https://github.com/RiDDiX/home-assistant-matter-hub/blob/${copy.sourceCommit}/LICENSE`;
}, ['source 與 immutable catalog 不符']);
mutatedManifest('controller support array is rejected', (copy) => { copy.entries[0].controllerSupport = ['unknown']; },
  ['controllerSupport 必須是 per-controller object']);
mutatedManifest('controller support keys and values are allowlisted', (copy) => {
  copy.entries[0].controllerSupport = { apple: 'maybe', google: 'unknown', alexa: 'unknown', aqara: 'unknown', smartThings: 'unknown', homekit: 'yes' };
}, ['controllerSupport 含未知 controller homekit', 'apple support 值無效']);

fs.rmSync(tempDir, { recursive: true, force: true });

if (failures) {
  console.error(`✗ test_checks：${failures}/${cases} 個 regression case 失敗`);
  process.exit(1);
}
console.log(`✓ test_checks：${cases} 個 regression cases 全部通過`);
