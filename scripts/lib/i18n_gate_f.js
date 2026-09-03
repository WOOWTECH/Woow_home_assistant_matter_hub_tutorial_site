'use strict';

/**
 * Validate one locale page's indexing and reciprocal alternate-link contract.
 * Kept side-effect free so published and unpublished paths have deterministic tests.
 */
function checkGateF({
  code,
  file,
  published,
  status,
  en,
  zh,
  sitemap,
  pageUrl,
  primaryBase,
  localeDir,
  localeHreflang,
  zhRel,
  expectedXDefaultUrl,
}) {
  const errors = [];
  const inMap = sitemap.includes(`<loc>${pageUrl}</loc>`);
  const noindex = /<meta name="robots" content="noindex/.test(en);
  const live = Boolean(published) && status !== 'pending';
  const localeUrl = `${primaryBase}/${localeDir}/${zhRel}`;

  if (!live) {
    if (!noindex) errors.push(`${code}/${file}: [F] 未上線的頁必須 noindex（${published ? 'pending 未翻完' : `語系 ${code} published=false`}；重跑 SITE_ROOT=${code} build_nav.js）`);
    if (inMap) errors.push(`${code}/${file}: [F] 未上線的頁不得進 sitemap`);
    if (en.includes('<link rel="alternate" hreflang=')) errors.push(`${code}/${file}: [F] 未上線卻發了 hreflang（單向 hreflang 會讓整組被忽略）`);
    if (zh.includes(`href="${localeUrl}"`)) errors.push(`${file}: [F] zh 頁指向未上線的 ${code}`);
    return errors;
  }

  if (noindex) errors.push(`${code}/${file}: [F] 已上線頁卻 noindex`);
  if (!inMap) errors.push(`${code}/${file}: [F] 已上線頁不在 sitemap`);

  const zhHas = zh.includes(`hreflang="${localeHreflang}" href="${localeUrl}"`);
  const enHas = en.includes(`hreflang="zh-Hant" href="${primaryBase}/${zhRel}"`);
  if (!zhHas) errors.push(`${file}: [F] zh 頁缺少指向 ${code} 的 hreflang（重跑 node scripts/build_nav.js）`);
  if (!enHas) errors.push(`${code}/${file}: [F] 缺少指回 zh 的 hreflang`);

  if (expectedXDefaultUrl) {
    const expected = `hreflang="x-default" href="${expectedXDefaultUrl}"`;
    if (!zh.includes(expected)) errors.push(`${file}: [F] zh 頁缺少指向 ${expectedXDefaultUrl} 的 x-default`);
    if (!en.includes(expected)) errors.push(`${code}/${file}: [F] 缺少指向 ${expectedXDefaultUrl} 的 x-default`);
  }
  return errors;
}

module.exports = { checkGateF };
