import { createElement } from 'react';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vitest';

vi.mock('@/shared/language', () => ({
  useLanguage: () => ({ locale: 'en', setLocale: () => {}, t: { close: 'Close' } }),
}));

import { MusicPicker } from '../src/features/plan/workout-music';

function html(iconOnly = false) {
  return renderToStaticMarkup(createElement(MusicPicker, { iconOnly }));
}

test('Personal icon-only music control has an aria-label with the track name and no visible title', () => {
  const markup = html(true);
  expect(markup).toContain('class="mf-ps-music"');
  expect(markup).toContain('aria-haspopup="dialog"');
  expect(markup).toContain('aria-label="Music: Pump"');
  expect(markup).toContain('class="sr-only">Pump</span>');
  expect(markup).not.toContain('has-title');
  expect(markup).not.toContain('<span>Pump</span>');
});

test('Personal Today music button is a 44px frosted icon at every width', () => {
  const css = readFileSync(new URL('../src/app/mf-personal.css', import.meta.url), 'utf8');
  expect(css).toContain('.mf-ps-now .mf-ps-music{');
  expect(css).toContain('width:44px');
  expect(css).toContain('height:44px');
  expect(css).toContain('background:color-mix(in srgb,#fff 18%,transparent)');
  expect(css).toContain('border:1px solid color-mix(in srgb,#fff 30%,transparent)');
  expect(css).toContain('backdrop-filter:blur(12px) saturate(1.4)');
  expect(css).toContain('.mf-ps-now .mf-ps-music:hover{background:color-mix(in srgb,#fff 26%,transparent)}');
  expect(css).toContain('.mf-ps-now .mf-ps-day-act{padding:8px 16px 16px;gap:8px}');
  expect(css).not.toContain('@container (max-width:360px)');
  expect(css).not.toContain('container-type:inline-size');
});
