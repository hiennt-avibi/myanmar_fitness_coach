'use client';
import { useState, type ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Modal } from '@/shared/ui';
import { useApp } from '@/shared/app-context';
import { PROGRAMS, type ProgramKey } from '@/shared/plan';
import type { PersonalText } from '@/locales/personal-ui';

type Copy = { title: string; desc: string };
const COVERS: Record<ProgramKey, string> = {
  personal: '/images/poster/full-body.webp',
  four_day: '/images/banners/upper.webp',
  gym_beginner: '/images/onboarding/place-gym.webp',
  push_pull: '/images/banners/pull.webp',
};

// My programmes (design frame): one large Active card, then the other programmes. Use this stays on this screen. Build a workout opens the free workout builder.
export function ProgramsScreen({ active, gymOn, atHome, busy, titles, copy, backLabel, onBack, onUse, onViewWeek }: {
  active: ProgramKey; gymOn: boolean; atHome: boolean; busy: boolean; titles: Record<ProgramKey, Copy>; copy: PersonalText;
  backLabel: string; onBack: () => void; onUse: (program: ProgramKey) => void; onViewWeek: () => void;
}) {
  const { openTrain } = useApp();
  const [askGym, setAskGym] = useState(false);
  const choose = (x: ProgramKey) => { if (x === 'gym_beginner' && atHome) { setAskGym(true); return; } onUse(x); };
  const list = PROGRAMS.filter(x => {
    if (x === 'four_day' && x !== active) return false;
    if (x === 'gym_beginner' && !gymOn) return false;
    return true;
  });
  const rest = list.filter(x => x !== active);
  return <section className="mf-ps mf-ps-sub">
    <header className="mf-ps-bar"><button type="button" className="mf-ps-back" aria-label={backLabel} onClick={onBack}><ArrowLeft size={22}/></button><h1>{copy.myProgrammes}</h1></header>
    <p className="mf-ps-intro">{copy.programNote}</p>
    <h2 className="mf-ps-sec">{copy.activeProgramme}</h2>
    <ProgramCard program={active} copy={titles[active]} tall>
      <button type="button" className="mf-ps-pill" onClick={onViewWeek}>{copy.viewThisWeek}</button>
    </ProgramCard>
    {rest.length > 0 && <>
      <h2 className="mf-ps-sec">{copy.otherProgrammes}</h2>
      <ul className="mf-ps-prog-list">{rest.map(x => <li key={x}>
        <ProgramCard program={x} copy={titles[x]}>
          <button type="button" className="mf-ps-go" disabled={busy} onClick={() => choose(x)} aria-label={`${copy.useThis}: ${titles[x].title}`}><span>{copy.useThis}</span></button>
        </ProgramCard>
      </li>)}</ul>
    </>}
    <button type="button" className="mf-ps-build" onClick={() => openTrain({ mode: 'free', name: '', rows: [] })}>{copy.buildWorkout}</button>
    {askGym && <Modal title={titles.gym_beginner.title} close={() => setAskGym(false)}>
      <p>{copy.gymNotice}</p>
      <button type="button" className="mf-ps-go" onClick={() => { setAskGym(false); onUse('gym_beginner'); }}>{copy.gymSwitch}</button>
    </Modal>}
  </section>;
}

function ProgramCard({ program, copy, tall, children }: { program: ProgramKey; copy: Copy; tall?: boolean; children: ReactNode }) {
  return <article className={`mf-ps-prog${tall ? ' is-active' : ''}`} style={{ backgroundImage: `url(${COVERS[program]})` }}>
    <span className="mf-ps-prog-fade" aria-hidden="true"/>
    <div className="mf-ps-prog-tx"><h2>{copy.title}</h2><p>{copy.desc}</p>{children}</div>
  </article>;
}
