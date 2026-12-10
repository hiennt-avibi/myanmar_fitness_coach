import copy from '@/locales/admin-copy.json';
export type CmsLocale = 'vi-VN' | 'en' | 'my-MM';
const catalog: Record<string, { en: string; 'my-MM': string }> = copy;
const escape = (v: string) => Array.from(v, c => '.*+?^${}()|[]'.includes(c) || c.charCodeAt(0) === 92 ? String.fromCharCode(92) + c : c).join('');
const templates = Object.entries(catalog).filter(([key]) => /\{\w+\}/.test(key))
  .sort(([a], [b]) => b.replace(/\{\w+\}/g, '').length - a.replace(/\{\w+\}/g, '').length)
  .map(([key, values]) => {
  const keys = [...key.matchAll(/\{(\w+)\}/g)].map(m => m[1]);
  const pattern = key.split(/\{\w+\}/).map((part, i) => escape(part) + (i < keys.length ? keys[i] === 'n' ? '([0-9၀-၉.,]+)' : '(.*?)' : '')).join('');
  return { key, keys, values, pattern: new RegExp('^' + pattern + '$', 's') };
});

/** Source-key translations for CMS interface copy only; never apply to editable record values. */
export function cmsText(source: string, locale: CmsLocale, depth = 0): string {
  if (locale === 'vi-VN' || !source) return source;
  const exact = catalog[source];
  if (exact) return exact[locale] || exact.en || source;
  if (depth > 3) return source;
  for (const { key: sourceKey, pattern, values, keys } of templates) {
    const match = pattern.exec(source);
    if (!match) continue;
    return (values[locale] || values.en).replace(/\{(\w+)\}/g, (_, key: string) => {
      const value = match[keys.indexOf(key) + 1] ?? '';
      // Only these two messages interpolate interface fragments. All record values stay verbatim.
      const nestedUi = /^(Kết nối được|Đã thu hồi)/.test(sourceKey) && (key === '1' || key === '2');
      return nestedUi ? cmsText(value, locale, depth + 1) : value;
    });
  }
  return source;
}
