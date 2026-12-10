'use client';
import { effectivePlace, enabledPlaces } from '@/shared/training-modes';
import { isHomeExercise } from '@/shared/exercise-place';
import { useEffect, useState } from 'react';
import { Building2, House } from 'lucide-react';
import type { Exercise } from '@/shared/types';
import { useApp } from '@/shared/app-context';
import { localExercise } from '@/shared/client';
import { useLanguage } from '@/shared/language';
import { fill, useTrainingLanguage } from '@/shared/training-language';
import { doseFor, type Level } from '@/shared/dose';

type Cue = { en: string; my: string | null };
export type Guidance = { perSide?: boolean; home?: Cue[]; gym?: Cue[] };
export function homeAvailable(e: Exercise) { return isHomeExercise(e); }
export function useLocationPref(): ['home' | 'gym', (v: 'home' | 'gym') => void] {
  const {data} = useApp();
  const [location, set] = useState<'home' | 'gym'>(data.profile?.trainingLocation ?? 'home');
  useEffect(() => { try { const v = localStorage.getItem('mingalar-location'); if (v === 'home' || v === 'gym') set(v); } catch { /* optional */ } }, []);
  return [effectivePlace(location, data.trainingModes), (v) => { set(v); try { localStorage.setItem('mingalar-location', v); } catch { /* optional */ } }];
}

