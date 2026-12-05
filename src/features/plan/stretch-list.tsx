'use client';
// "Stretch to finish" list shown under a workout's moves (quick workout preview, plan day). The stretches are played last.
import { localExercise } from '@/shared/client';
import { useLanguage } from '@/shared/language';
import type { Exercise } from '@/shared/types';
import type { PlanItem } from '@/shared/plan';
import { stretchUi } from '@/locales/stretch';
import { stretchItemSeconds } from '@/shared/stretch';

export function StretchList({ items, library }: { items?: PlanItem[]; library: Exercise[] }) {
  const { locale } = useLanguage(), s = stretchUi[locale === 'my-MM' ? 'my' : 'en'];
  const rows = (items ?? []).map(i => ({ i, e: library.find(x => x.id === i.id) })).filter((r): r is { i: PlanItem; e: Exercise } => !!r.e);
  if (!rows.length) return null;
  const total = Math.max(1, Math.round(rows.reduce((n, r) => n + stretchItemSeconds(r.i), 0) / 60));
  return <section className="mf-stretch" aria-labelledby="mf-stretch-t">
    <h3 id="mf-stretch-t">{s.finish} <span className="mf-stretch-total">· {s.total.replace('{m}', String(total))}</span></h3>
    <p>{s.finishHint}</p>
    <ol>{rows.map(({ i, e }) => <li key={i.id}>
      <span className="mf-stretch-th" aria-hidden="true">{e.thumbnailUrl ? <img src={e.thumbnailUrl} alt=""/> : null}</span>
      <span className="mf-stretch-tx"><strong>{localExercise(e, locale).name.split('—')[0].trim()}</strong>
        <small>{i.sets > 1 ? `${i.sets} × ` : ''}{s.each.replace('{s}', String(i.target))}{i.perSide ? ` · ${s.perSide}` : ''}</small></span>
    </li>)}</ol>
  </section>;
}
