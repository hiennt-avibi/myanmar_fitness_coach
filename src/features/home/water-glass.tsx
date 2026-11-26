// Glass icon whose water rises when its card plays `fx-on` (see luxe.css .fx-glass).
export function WaterGlass({ pct }: { pct: number }) {
  const level = 21 - Math.max(0.12, Math.min(1, pct / 100)) * 15; // y of the water surface inside the glass (6..21)
  return <svg className="fx-glass" viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true">
    <defs><clipPath id="fx-glass-clip"><path d="M6 3h12l-1.6 17.2A2 2 0 0 1 14.4 22H9.6a2 2 0 0 1-2-1.8z"/></clipPath></defs>
    <g clipPath="url(#fx-glass-clip)"><rect className="fx-water" x="0" y={level} width="24" height={24 - level} fill="currentColor" opacity=".55"/></g>
    <path d="M6 3h12l-1.6 17.2A2 2 0 0 1 14.4 22H9.6a2 2 0 0 1-2-1.8z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/>
  </svg>;
}
