import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { dsUi } from '../src/locales/ds-ui';
import en from '../src/locales/en';
import my from '../src/locales/my-MM';

const ui = readFileSync(new URL('../src/shared/ui.tsx', import.meta.url), 'utf8');
const auth = readFileSync(new URL('../src/features/authentication/auth-view.tsx', import.meta.url), 'utf8');
const mark = readFileSync(new URL('../public/brand/my-fitness-mark.svg', import.meta.url), 'utf8');
const word = readFileSync(new URL('../public/brand/my-fitness-wordmark.svg', import.meta.url), 'utf8');

test('Logo lockup uses the My Fitness mark, subtitle and aria-label', () => {
  expect(ui).toContain('aria-label="My Fitness"');
  expect(ui).toContain('/brand/my-fitness-mark.svg');
  expect(ui).toContain('MYANMAR FITNESS COACH');
  expect(ui).toContain('BrandWordmark');
  expect(ui).not.toContain('MingalarFit');
  expect(ui).not.toContain('Mingalar<span');
  expect(ui).not.toContain('className="brand-mark"');
});

test('auth logo uses the same mark and never MingalarFit', () => {
  expect(auth).toContain('aria-label="My Fitness"');
  expect(auth).toContain('/brand/my-fitness-mark.svg');
  expect(auth).toContain('MYANMAR FITNESS COACH');
  expect(auth).toContain('BrandWordmark');
  expect(auth).not.toContain('MingalarFit');
  expect(auth).not.toContain('mg-logo-m');
});

test('brand SVGs are vector, tight, and under 20 KB', () => {
  expect(mark).toContain('fill="#F68426"');
  expect(mark).not.toContain('<image');
  expect(word).toContain('fill="#F68426"');
  expect(word).toContain('fill="currentColor"');
  expect(word).not.toContain('<image');
  expect(Buffer.byteLength(mark, 'utf8')).toBeLessThan(20 * 1024);
  expect(Buffer.byteLength(word, 'utf8')).toBeLessThan(20 * 1024);
});

test('display brand and sign-out copy use My Fitness', () => {
  expect(en.brand).toBe('My Fitness');
  expect(my.brand).toBe('My Fitness');
  expect(dsUi.en.signOutTitle).toBe('Sign out of My Fitness?');
  expect(dsUi.my.signOutTitle).toBe('My Fitness မှ အကောင့်ထွက်မလား?');
});
