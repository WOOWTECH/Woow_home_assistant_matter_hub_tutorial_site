#!/usr/bin/env node
/** Validate the pinned v2.0.55 feature-to-chapter coverage manifest. */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..');
const EXPECTED_COMMIT = '6c8e8403d488fb06d2ac02d9199b92a0b8e8dccf';
const EXPECTED_ADDON = 'a68dc435da8eb206e9efd51388d5d1ce798aefe0';
const CATALOG_PATH = path.join(ROOT, 'data', 'v2.0.55-feature-catalog.json');
const CATALOG_SHA256 = '55728f85d169f2a6acc0ac5dad8138ea8f4a100331e191d4de5d6f6d05c86ae6';
const CONTROLLERS = ['apple', 'google', 'alexa', 'aqara', 'smartThings'];
const SUPPORT_VALUES = new Set(['yes', 'partial', 'no', 'unknown']);
const CANONICAL_TESTING_TERMS = [
  'Callback-based Architecture',
  'Behaviors update themselves',
  'Endpoint updates behaviors via setStateOf()',
  'Behaviors call HA actions directly',
  'Behaviors notify via notifyEndpoint()',
  'New Callback-Behaviors: OnOff, LevelControl, Lock, Cover, Fan, ColorControl, VacuumRunMode, VacuumOperationalState',
];
const errors = [];
const argv = process.argv.slice(2);
const manifestArg = argv.find((arg) => arg.startsWith('--manifest='));
const htmlFixtureArg = argv.find((arg) => arg.startsWith('--html-fixture='));
const MANIFEST_PATH = manifestArg
  ? path.resolve(ROOT, manifestArg.slice('--manifest='.length))
  : path.join(ROOT, 'data', 'v2.0.55-feature-manifest.json');

const expected = {
  route: ['/', '/bridges', '/bridges/create', '/bridges/area-setup', '/bridges/:bridgeId', '/bridges/:bridgeId/edit', '/devices', '/standalone-devices', '/network-map', '/health', '/labels', '/lock-credentials', '/plugins', '/settings', '/startup', '*'],
  startOption: ['config', 'log-level', 'protocol-log-level', 'disable-log-colors', 'json-logs', 'storage-location', 'http-port', 'http-ip-whitelist', 'mdns-disable-ipv4', 'mdns-network-interface', 'mdns-strip-global-ipv6', 'home-assistant-url', 'home-assistant-access-token', 'home-assistant-refresh-interval', 'ha-message-timeout', 'http-auth-username', 'http-auth-password', 'http-base-path'],
  filterMatcher: ['pattern', 'regex', 'domain', 'platform', 'label', 'entity_label', 'device_label', 'entity_label_regex', 'device_label_regex', 'any_field_regex', 'area', 'entity_category', 'device_name', 'product_name', 'manufacturer', 'device_class'],
  featureFlag: ['coverDoNotInvertPercentage', 'coverUseHomeAssistantPercentage', 'coverSwapOpenClose', 'includeHiddenEntities', 'vacuumIncludeUnnamedRooms', 'serverMode', 'autoBatteryMapping', 'autoHumidityMapping', 'autoPressureMapping', 'autoComposedDevices', 'autoForceSync', 'productNameFromNodeLabel', 'preferEntityRegistryName', 'vacuumOnOff', 'alexaPreserveBrightnessOnTurnOn', 'useHaRegistrySerial', 'coverSliderDebounceMs', 'fanSliderDebounceMs', 'fastSessionRecovery', 'stableIdentity', 'wedgeWatchdog'],
  homeAssistantDomain: ['alarm_control_panel', 'automation', 'button', 'binary_sensor', 'climate', 'cover', 'event', 'fan', 'humidifier', 'input_boolean', 'input_button', 'input_select', 'lawn_mower', 'light', 'lock', 'media_player', 'remote', 'scene', 'select', 'script', 'sensor', 'siren', 'switch', 'vacuum', 'valve', 'water_heater', 'weather'],
  matterOverride: ['air_purifier', 'air_quality_sensor', 'dishwasher', 'basic_video_player', 'battery_storage', 'carbon_monoxide_sensor', 'color_temperature_light', 'contact_sensor', 'dimmable_light', 'dimmable_plugin_unit', 'door_lock', 'doorbell', 'electrical_meter', 'electrical_sensor', 'electrical_utility_meter', 'evse', 'extended_color_light', 'fan', 'flow_sensor', 'formaldehyde_sensor', 'generic_switch', 'humidifier_dehumidifier', 'humidity_sensor', 'light_sensor', 'mode_select', 'motion_sensor', 'nitrogen_dioxide_sensor', 'occupancy_sensor', 'on_off_light', 'on_off_plugin_unit', 'on_off_switch', 'mounted_on_off_control', 'ozone_sensor', 'pm1_sensor', 'pressure_sensor', 'pump', 'rain_sensor', 'radon_sensor', 'robot_vacuum_cleaner', 'robotic_lawn_mower', 'smoke_co_alarm', 'solar_power', 'speaker', 'temperature_sensor', 'thermostat', 'tvoc_sensor', 'water_heater', 'water_heater_management', 'water_freeze_detector', 'water_leak_detector', 'water_valve', 'window_covering'],
};

if (!fs.existsSync(CATALOG_PATH)) {
  console.error('✗ 缺少 immutable feature catalog');
  process.exit(1);
}
const catalogText = fs.readFileSync(CATALOG_PATH, 'utf8');
const catalogDigest = crypto.createHash('sha256').update(catalogText).digest('hex');
if (catalogDigest !== CATALOG_SHA256) errors.push('immutable feature catalog digest 不符；不可在未審核下改寫 Stable baseline');
let catalog;
try { catalog = JSON.parse(catalogText); } catch (error) { errors.push(`feature catalog 不是有效 JSON：${error.message}`); catalog = { entries: [] }; }
const canonicalEntries = Array.isArray(catalog.entries) ? catalog.entries : [];
const canonicalById = new Map(canonicalEntries.map((entry) => [entry.id, entry]));
const allowedCategories = new Set(canonicalEntries.map((entry) => entry.category));

function sourceIsPinnedGithubUrl(value) {
  if (typeof value !== 'string') return false;
  let parsed;
  try { parsed = new URL(value); } catch { return false; }
  if (parsed.protocol !== 'https:' || parsed.hostname !== 'github.com' || parsed.username || parsed.password || parsed.search || parsed.hash) return false;
  const rid = new RegExp(`^/RiDDiX/home-assistant-matter-hub/(?:blob|tree)/${EXPECTED_COMMIT}(?:/.*)?$`);
  const addon = new RegExp(`^/WOOWTECH/Woow_ha_matter_hub_add_on/(?:blob|tree)/${EXPECTED_ADDON}(?:/.*)?$`);
  return rid.test(parsed.pathname) || addon.test(parsed.pathname);
}

if (!fs.existsSync(MANIFEST_PATH)) {
  console.error(`✗ 缺少 ${path.relative(ROOT, MANIFEST_PATH)}`);
  process.exit(1);
}
let manifest;
try {
  manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
} catch (error) {
  console.error(`✗ manifest 不是有效 JSON：${error.message}`);
  process.exit(1);
}
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'chapters.json'), 'utf8'));
const chapterNumbers = new Set((cfg.chapters || []).map((chapter) => Number(chapter.num)));
const laneArg = argv.find((arg) => arg.startsWith('--chapters='));
let lane = null;
if (laneArg) {
  const match = laneArg.match(/^--chapters=(\d+)-(\d+)$/);
  if (!match) errors.push(`${laneArg}: 格式必須是 --chapters=N-M`);
  else lane = [Number(match[1]), Number(match[2])];
}

if (manifest.version !== '2.0.55') errors.push('manifest.version 必須是 2.0.55');
if (manifest.sourceCommit !== EXPECTED_COMMIT) errors.push('sourceCommit 未固定到 v2.0.55 exact commit');
if (manifest.addOnMirrorCommit !== EXPECTED_ADDON) errors.push('addOnMirrorCommit 不符合 pinned mirror');
if (!Array.isArray(manifest.entries)) errors.push('entries 必須是陣列');

const entries = Array.isArray(manifest.entries) ? manifest.entries : [];
const ids = new Set();
const categoryNames = new Set();
const allowedMaturity = new Set(['stable', 'experimental', 'deprecated']);
for (const entry of entries) {
  const prefix = entry && entry.id ? entry.id : '(無 id)';
  for (const field of ['id', 'category', 'name', 'source', 'chapter', 'releaseChannel', 'maturity', 'controllerSupport']) {
    if (entry[field] === undefined || entry[field] === null || entry[field] === '') errors.push(`${prefix}: 缺少 ${field}`);
  }
  if (ids.has(entry.id)) errors.push(`${prefix}: id 重複`);
  ids.add(entry.id);
  const categoryName = `${entry.category}\u0000${entry.name}`;
  if (categoryNames.has(categoryName)) errors.push(`${prefix}: category/name 重複`);
  categoryNames.add(categoryName);
  if (!allowedCategories.has(entry.category)) errors.push(`${prefix}: 未知 category ${entry.category}`);
  if (entry.id !== `${entry.category}:${entry.name}`) errors.push(`${prefix}: id 必須等於 category:name`);
  if (!chapterNumbers.has(Number(entry.chapter))) errors.push(`${prefix}: chapter ${entry.chapter} 不存在`);
  if (entry.releaseChannel !== 'stable') errors.push(`${prefix}: Stable manifest 不可標成 ${entry.releaseChannel}`);
  if (!allowedMaturity.has(entry.maturity)) errors.push(`${prefix}: maturity 值無效`);

  const support = entry.controllerSupport;
  if (!support || typeof support !== 'object' || Array.isArray(support)) {
    errors.push(`${prefix}: controllerSupport 必須是 per-controller object`);
  } else {
    const keys = Object.keys(support);
    CONTROLLERS.filter((controller) => !keys.includes(controller)).forEach((controller) => errors.push(`${prefix}: controllerSupport 缺少 ${controller}`));
    keys.filter((controller) => !CONTROLLERS.includes(controller)).forEach((controller) => errors.push(`${prefix}: controllerSupport 含未知 controller ${controller}`));
    for (const controller of CONTROLLERS) {
      if (controller in support && !SUPPORT_VALUES.has(support[controller])) errors.push(`${prefix}: ${controller} support 值無效`);
    }
  }
  if (!sourceIsPinnedGithubUrl(entry.source)) errors.push(`${prefix}: source 不是 allowlisted repository 的 pinned blob/tree URL`);

  const canonical = canonicalById.get(entry.id);
  if (!canonical) errors.push(`${prefix}: 不在 immutable Stable catalog`);
  else {
    for (const field of ['category', 'name', 'chapter', 'source']) {
      if (entry[field] !== canonical[field]) errors.push(`${prefix}: ${field} 與 immutable catalog 不符`);
    }
  }
}
for (const canonical of canonicalEntries) if (!ids.has(canonical.id)) errors.push(`${canonical.id}: immutable catalog 項目被刪除`);
if (entries.length !== canonicalEntries.length) errors.push(`manifest 應有 ${canonicalEntries.length} 項，目前為 ${entries.length}`);

for (const [category, names] of Object.entries(expected)) {
  const actual = new Set(entries.filter((entry) => entry.category === category).map((entry) => entry.name));
  names.forEach((name) => { if (!actual.has(name)) errors.push(`${category}: 缺少 ${name}`); });
  for (const name of actual) if (!names.includes(name)) errors.push(`${category}: 未知或跨版本項目 ${name}`);
}
for (const category of ['embeddedWorkflow', 'plugin', 'apiCapability']) {
  if (!entries.some((entry) => entry.category === category)) errors.push(`${category}: 不可為空`);
}

const serverMode = entries.find((entry) => entry.id === 'featureFlag:serverMode');
if (!serverMode || serverMode.maturity !== 'experimental') errors.push('Server Mode 必須標示 experimental maturity');
for (const plugin of ['plugin:camera', 'plugin:security']) {
  const entry = entries.find((candidate) => candidate.id === plugin);
  if (!entry || entry.maturity !== 'experimental') errors.push(`${plugin} 必須標示 experimental maturity`);
}
const deprecatedLabel = entries.find((entry) => entry.id === 'filterMatcher:label');
if (!deprecatedLabel || deprecatedLabel.maturity !== 'deprecated') errors.push('filterMatcher:label 必須標示 deprecated');
const airPurifier = entries.find((entry) => entry.id === 'matterOverride:air_purifier');
if (!airPurifier || airPurifier.controllerSupport?.apple !== 'no') errors.push('air_purifier 的 Apple controllerSupport 必須是 no');
const alexaFlag = entries.find((entry) => entry.id === 'featureFlag:alexaPreserveBrightnessOnTurnOn');
if (!alexaFlag || alexaFlag.controllerSupport?.alexa !== 'yes' || alexaFlag.controllerSupport?.apple !== 'no') {
  errors.push('alexaPreserveBrightnessOnTurnOn 必須標為 Alexa yes、Apple no');
}

const manifestTerms = Array.isArray(manifest.forbiddenTestingTerms) ? manifest.forbiddenTestingTerms : [];
if (!manifestTerms.length) errors.push('forbiddenTestingTerms 不可為空');
const forbidden = [...new Set([...CANONICAL_TESTING_TERMS, ...manifestTerms].map(String))];
let htmlFiles;
if (htmlFixtureArg) {
  htmlFiles = [path.resolve(ROOT, htmlFixtureArg.slice('--html-fixture='.length))];
} else {
  htmlFiles = fs.readdirSync(ROOT).filter((name) => name.endsWith('.html')).map((name) => path.join(ROOT, name));
}
for (const file of htmlFiles) {
  if (!fs.existsSync(file)) { errors.push(`${path.relative(ROOT, file)}: HTML fixture 不存在`); continue; }
  const html = fs.readFileSync(file, 'utf8');
  for (const term of forbidden) {
    if (html.toLowerCase().includes(term.toLowerCase())) errors.push(`${path.relative(ROOT, file)}: 含 Testing-only 黑名單詞「${term}」`);
  }
}

if (lane) {
  const selected = entries.filter((entry) => entry.chapter >= lane[0] && entry.chapter <= lane[1]);
  if (!selected.length) errors.push(`chapter lane ${lane[0]}-${lane[1]} 沒有 manifest 項目`);
  if (lane[0] <= 9 && lane[1] >= 11) {
    const selectedDomains = new Set(selected.filter((entry) => entry.category === 'homeAssistantDomain').map((entry) => entry.name));
    expected.homeAssistantDomain.forEach((domain) => { if (!selectedDomains.has(domain)) errors.push(`lane ${lane[0]}-${lane[1]} 缺少 HomeAssistantDomain ${domain}`); });
  }
}

if (errors.length) {
  console.error(`✗ check_feature_manifest 發現 ${errors.length} 個問題`);
  errors.forEach((error) => console.error(`  · ${error}`));
  process.exit(1);
}
console.log(`✓ check_feature_manifest：${entries.length} 項 Stable 2.0.55 功能均有版本、成熟度、來源、per-controller 狀態與章節落點${lane ? `；lane ${lane[0]}-${lane[1]} 已驗證` : ''}`);
