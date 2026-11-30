'use client';
import { ChartNoAxesCombined } from '@/shared/app-icons';
import { ChevronRight } from 'lucide-react';
import { useApp } from '@/shared/app-context';
import { useLanguage } from '@/shared/language';
import { useTrainingLanguage } from '@/shared/training-language';
import { bmiBand, bmiOf } from '@/shared/plan';
import { dsUi } from '@/locales/ds-ui';
import { GameView } from '../gamification/game-view';
import { useBilling, openPlans } from '../billing/use-billing';
import { PremiumTag } from '../billing/plans-sheet';
import { PrizeCard } from '../billing/prize-card';

// Progress tab (design-system/pages/progress-me.md): body numbers, streak / XP / achievements, then the charts.
export function JourneyView() {
  const { data, go } = useApp(); const { locale } = useLanguage(); const tt = useTrainingLanguage(); const u = tt.ux;
  const ds = dsUi[locale === 'my-MM' ? 'my' : 'en'];
  const chartsLocked = useBilling().locked('progress_charts'); // Premium flag (open while the CMS free mode is on)
  const w = data.measurements[0]?.weightKg ?? null; const h = (data.profile as { heightCm?: number | null } | null)?.heightCm ?? null;
  const bmi = bmiOf(w, h), band = bmiBand(bmi);
  return <section className="ds-journey">
    <h1 className="ds-screen-title">{ds.progressTitle}</h1>
    <div className="ds-stats three">
      <div className="ds-stat"><strong>{data.stats.completed}</strong><small>{u.workouts}</small></div>
      <div className="ds-stat"><strong>{w ? `${Number(w.toFixed(1))}` : '—'}</strong><small>{u.weightKg}</small></div>
      <div className={`ds-stat bmi-${band ?? 'none'}`}><strong>{bmi ?? '—'}</strong><small>BMI{band ? ` · ${tt.quiz.bmiBands[band]}` : ''}</small></div>
    </div>
    <div className="ds-list">
      <button type="button" onClick={() => chartsLocked ? openPlans('progress_charts') : go('progress')}><span className="ds-list-ico"><ChartNoAxesCombined size={20}/></span><span><strong>{ds.charts}</strong><small>{ds.chartsHint}</small>{chartsLocked && <PremiumTag/>}</span><ChevronRight size={18} aria-hidden="true"/></button>
    </div>
    <PrizeCard/>
    <GameView screen="home" embedded/>
  </section>;
}
