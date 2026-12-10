/** OK stores the draft track. Cancel and Escape keep the saved id. Pure so tests do not load the player UI. */
export function musicChoiceAfter(saved: string, draft: string, action: 'ok' | 'cancel') {
  return action === 'ok' ? draft : saved;
}
