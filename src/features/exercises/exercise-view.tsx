'use client';
import { useEffect, useState } from 'react';
import { trainingApi } from '@/shared/client';
import { useApp } from '@/shared/app-context';
import { errorText, useLanguage } from '@/shared/language';
import type { Exercise } from '@/shared/types';
import { ExerciseLibrary } from './exercise-library';

// The exercise detail screen was removed (product decision): every exercise row opens the video box instead.
export function ExerciseView() {
  const { notify } = useApp(); const { t } = useLanguage();
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => { trainingApi<Exercise[]>('exercises').then(setExercises).catch(error => notify(errorText(error, t), true)).finally(() => setLoading(false)); }, []);
  return <ExerciseLibrary exercises={exercises} loading={loading}/>;
}
