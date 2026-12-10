// Lets another screen (Today's flame) open the Progress tab directly on "Streak & badges" (DEV-HOM-02, PO decision OQ 14).
// The intent is read once, when the Progress tab mounts, so a later visit through the bottom tab opens the normal list.
export type JourneyIntent = 'streak';
let pending: JourneyIntent | null = null;
export function setJourneyIntent(intent: JourneyIntent | null) { pending = intent; }
export function takeJourneyIntent(): JourneyIntent | null { const intent = pending; pending = null; return intent; }
