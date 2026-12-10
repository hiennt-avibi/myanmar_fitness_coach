'use client';
import { useEffect, useState } from 'react';
import { ProfileBody } from '../me/profile-body';
import { SettingsScreen } from '../me/settings-screen';
import { clearMeScreen, peekMeScreen, type MeScreen } from '../me/me-screens';

// The 'profile' view hosts the Me sub-screens (design 2026-12-03): Profile & body (default) and Settings.
// Every field the old single profile form edited is still reachable:
//  - height, birth year, weight, target weight, health check, clearance, notes/limitations -> Profile & body
//  - goal, fitness level, focus, workout length, training days -> Personal plan / Training schedule (linked)
//  - body-shape goals and measurements, questionnaire review -> Profile & body
//  - units, equipment, low-data, usage statistics, language, theme, Google, sign out -> Settings
export function ProfileView() {
  const [screen] = useState<MeScreen>(() => typeof window === 'undefined' ? 'body' : peekMeScreen());
  useEffect(() => clearMeScreen(), []);
  return screen === 'settings' ? <SettingsScreen/> : <ProfileBody/>;
}
