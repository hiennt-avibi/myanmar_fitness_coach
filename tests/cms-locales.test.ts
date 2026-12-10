import { expect, test } from 'vitest';
import copy from '../src/locales/admin-copy.json';
import { cmsText } from '../src/shared/cms-copy';

test('CMS English and Myanmar cover all copy and preserve placeholders and Unicode', () => {
  const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();
  for (const [source, translations] of Object.entries(copy)) {
    for (const locale of ['en', 'my-MM'] as const) {
      const value = translations[locale];
      expect(value.trim(), source).not.toBe('');
      expect(value, source).not.toContain('\uFFFD');
      expect(value.normalize('NFC'), source).toBe(value);
      expect(placeholders(value), source).toEqual(placeholders(source));
      expect(cmsText(source, locale), source).toBe(value);
    }
    expect(cmsText(source, 'vi-VN')).toBe(source);
  }
});
test('CMS dynamic UI translations preserve numbers and record values verbatim', () => {
  expect(cmsText('Sửa Tên', 'en')).toBe('Edit Tên');
  expect(cmsText('Báo đau: 2 / 8 phản hồi', 'en')).toBe('Pain reports: 2 / 8 responses');
  expect(cmsText(' · plan cơ bản 4 bài/ngày', 'en')).toBe(' · basic plan: 4 exercises/day');
  expect(cmsText('Kết nối được (3 model). Có model chính.', 'en')).toBe('Connected (3 models). Main model found.');
  expect(cmsText('custom-USER-123', 'my-MM')).toBe('custom-USER-123');
  expect(cmsText('Technical-name', 'en')).toBe('Technical-name');
  expect(cmsText('20 credit mỗi ngày', 'en')).toBe('20 credits per day');
});
