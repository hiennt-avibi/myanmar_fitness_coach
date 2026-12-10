import { createElement } from 'react';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, test, vi } from 'vitest';

vi.mock('@/shared/language', () => ({
  useLanguage: () => ({ locale: 'en', setLocale: () => {}, t: { close: 'Close' } }),
}));

const store: Record<string, string> = {};
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store[k] ?? null,
  setItem: (k: string, v: string) => { store[k] = v; },
  removeItem: (k: string) => { delete store[k]; },
});

import { MusicPicker } from '../src/features/plan/workout-music';

afterEach(() => { for (const k of Object.keys(store)) delete store[k]; });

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

test('Workouts music chip shows the track name', () => {
  const markup = html();
  expect(markup).toContain('class="music-chip"');
  expect(markup).toContain('aria-label="Music: Pump"');
  expect(markup).toContain('<strong>Pump</strong>');
});

test('Workouts music chip shows Music when no track is chosen', () => {
  store['mingalar-music'] = 'none';
  const markup = html();
  expect(markup).toContain('class="music-chip"');
  expect(markup).toContain('<strong>Music</strong>');
  expect(markup).not.toContain('<strong>No music</strong>');
});

test('music controls share the Music4 notes glyph', () => {
  const source = readFileSync(new URL('../src/features/plan/workout-music.tsx', import.meta.url), 'utf8');
  expect(source).toContain('Music4');
  expect(source).not.toContain('Music2');
  expect(source).toContain('<Music4 size={iconOnly ? 20 : 18}/>');
  expect(source).toContain('<Music4 size={22}/>');
});

test('Workouts music chip is an 8px outline control', () => {
  const css = readFileSync(new URL('../src/app/mf-workouts.css', import.meta.url), 'utf8');
  const block = css.slice(css.indexOf('.mf-qw .start-bar .music-chip{'));
  expect(block).toContain('min-height:44px');
  expect(block).toContain('border-radius:8px');
  expect(block).toContain('padding:0 16px');
  expect(block).toContain('gap:8px');
  expect(block).toContain('border:1px solid var(--ds-muted)!important');
  expect(block).toContain('max-width:40%');
  expect(css).toContain(':root:not([data-theme=dark]) .mf-qw .start-bar .music-chip{border-color:var(--ds-muted)!important');
  expect(css).toContain('border-color:var(--ds-ink)!important');
  expect(css).toContain('.mf-qw .music-chip strong{font:500 15px/1.4 var(--ds-font)}');
});
