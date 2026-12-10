import { createElement } from 'react';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vitest';

const sample = [
  { id: 'u1', role: 'user', content: 'Hi coach' },
  { id: 'a1', role: 'assistant', content: 'Hello from your coach.' },
];

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>();
  return {
    ...actual,
    useState(init: unknown) {
      if (init === null) return [{ configured: true, messages: sample }, () => {}];
      return actual.useState(init);
    },
  };
});

vi.mock('@/shared/language', () => ({
  useLanguage: () => ({
    locale: 'en',
    setLocale: () => {},
    t: {
      loading: 'Loading',
      askCoach: 'Ask your coach',
      chatPlaceholder: 'What would you like to work on?',
      coach: 'Coach',
      you: 'You',
      send: 'Send',
      thinking: 'Thinking…',
      coachUnavailable: 'Unavailable',
      noMessages: 'No messages',
      coachChatLog: 'Conversation',
    },
  }),
  errorText: () => 'error',
}));

vi.mock('@/shared/training-language', () => ({
  useTrainingLanguage: () => ({
    stopVoice: 'Stop',
    listenMessage: 'Listen',
    sendFailed: 'Failed',
    voiceUnavailable: 'No voice',
    coachExerciseHint: 'Hint',
  }),
}));

vi.mock('@/shared/app-context', () => ({
  useApp: () => ({ go: () => {}, notify: () => {}, refresh: async () => {} }),
}));

vi.mock('@/shared/client', () => ({ api: vi.fn(), trainingApi: vi.fn() }));
vi.mock('@/shared/voice', () => ({ useEnglishServerVoice: () => false }));
vi.mock('@/features/billing/use-billing', () => ({ loadBilling: vi.fn(), openPlans: vi.fn() }));
vi.mock('@/features/billing/plans-sheet', () => ({ CreditCost: () => null }));
vi.mock('@/features/billing/billing-notice', () => ({ BillingCoachNotice: () => null }));
vi.mock('@/locales/coach-actions', () => ({
  coachActions: {
    en: { saved: 's', failed: 'f', done: 'd', swap: '{from}', minutes: '{n}', open: {} },
    my: { saved: 's', failed: 'f', done: 'd', swap: '{from}', minutes: '{n}', open: {} },
  },
}));

import { CoachChat } from '../src/features/ai-coach/coach-chat';

function html(layout?: 'default' | 'screen') {
  return renderToStaticMarkup(createElement(CoachChat, layout ? { layout } : {}));
}

test('screen layout renders an icon-only speak button with an aria-label', () => {
  const markup = html('screen');
  expect(markup).toContain('speak-button is-icon');
  expect(markup).toMatch(/aria-label="Listen"/);
  expect(markup).toMatch(/title="Listen"/);
  expect(markup).not.toMatch(/is-icon[^>]*>[^<]*Listen/);
  expect(markup).not.toContain('>Listen</button>');
});

test('default layout still renders the Listen label', () => {
  const markup = html();
  expect(markup).toContain('speak-button');
  expect(markup).not.toContain('is-icon');
  expect(markup).toContain('>Listen</button>');
  expect(markup).toMatch(/aria-label="Listen"/);
});

test('screen speak icon still calls speak', () => {
  const source = readFileSync(new URL('../src/features/ai-coach/coach-chat.tsx', import.meta.url), 'utf8');
  expect(source).toContain("className={`text-button speak-button${screen ? ' is-icon' : ''}`}");
  expect(source).toContain('onClick={() => speak(item)}');
  expect(source).toContain('title={speaking === item.id ? tt.stopVoice : tt.listenMessage}');
  expect(source).toContain('{!screen && (speaking === item.id ? tt.stopVoice : tt.listenMessage)}');
});

test('screen chat CSS clears the message row card and styles the icon speaker', () => {
  const css = readFileSync(new URL('../src/app/mf-coach-screen.css', import.meta.url), 'utf8');
  expect(css).toContain('.mf-ch .coach-chat.is-screen .message,');
  expect(css).toContain('[data-theme=dark] .mf-ch .coach-chat.is-screen .message,');
  expect(css).toContain('[data-theme=dark] .mf-ch .coach-chat.is-screen .message.user{background:none;border:0;border-radius:0;box-shadow:none;padding:0}');
  expect(css).toContain('.mf-ch .coach-chat.is-screen .message.user{margin-left:0;justify-content:flex-end}');
  expect(css).toContain('@media(max-width:760px)');
  expect(css).toMatch(/@media\(max-width:760px\)\{[^}]*\.mf-ch \.coach-chat\.is-screen \.message\.user\{margin-left:0\}/);
  expect(css).toContain('border-radius:20px 20px 6px 20px');
  expect(css).toContain('max-width:80%');
  expect(css).toContain('.speak-button.is-icon');
  expect(css).toContain('width:44px');
  expect(css).toContain('height:44px');
  expect(css).toContain('color:var(--ds-muted,var(--muted))');
  expect(css).toContain('.speak-button.is-icon:focus-visible{outline:2px solid var(--ds-primary,#ff8a3d);outline-offset:2px}');
});
