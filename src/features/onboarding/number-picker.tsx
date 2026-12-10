'use client';
import { useRef, type KeyboardEvent, type PointerEvent, type WheelEvent } from 'react';

/** Native scroll snapping works with touch, trackpad and keyboard without opening a keyboard. */
export function NumberPicker({ label, value, min, max, step = 1, unit, vertical = false, onChange }: {
  label: string; value: number; min: number; max: number; step?: number; unit?: string;
  vertical?: boolean; onChange: (value: number) => void;
}) {
  const drag = useRef<{ x: number; y: number; v: number } | null>(null);
  const wheel = useRef(0);
  const places = step < 1 ? 1 : 0;
  function set(next: number) {
    const snapped = min + Math.round((next - min) / step) * step;
    onChange(Math.max(min, Math.min(max, Number(snapped.toFixed(places)))));
  }
  function keys(event: KeyboardEvent, upIncreases: boolean) {
    const page = event.key === 'PageDown' ? 10 * step : event.key === 'PageUp' ? -10 * step : 0;
    const arrow = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? (upIncreases ? -step : step)
      : event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? (upIncreases ? step : -step) : 0;
    if (page || arrow || event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      set(event.key === 'Home' ? min : event.key === 'End' ? max : value + (page || arrow));
    }
  }
  function slider(extra: Record<string, unknown> = {}) {
    return {
      role: 'slider' as const, tabIndex: 0, 'aria-label': label, 'aria-valuemin': min, 'aria-valuemax': max,
      'aria-valuenow': value, 'aria-valuetext': unit ? `${places ? value.toFixed(1) : value} ${unit}` : String(value),
      ...extra,
    };
  }

  if (vertical && !unit) {
    const rows = [value - 2, value - 1, value, value + 1, value + 2];
    return <div className="ob-wheel" {...slider({ 'aria-orientation': 'vertical' })}
      onWheel={(event: WheelEvent) => {
        event.preventDefault();
        wheel.current += event.deltaY + event.deltaX;
        if (Math.abs(wheel.current) >= 40) { const dir = wheel.current > 0 ? 1 : -1; wheel.current = 0; set(value + dir); }
      }}
      onPointerDown={(event: PointerEvent) => { drag.current = { x: event.clientX, y: event.clientY, v: value }; event.currentTarget.setPointerCapture?.(event.pointerId); }}
      onPointerMove={(event: PointerEvent) => { const start = drag.current; if (start && event.buttons === 1) set(start.v + Math.round((start.y - event.clientY) / 36)); }}
      onPointerUp={() => { drag.current = null; }}
      onKeyDown={event => keys(event, false)}>
      {rows.map(year => {
        const distance = Math.abs(year - value);
        const outside = year < min || year > max;
        return <button type="button" key={year} className={`ob-wheel-row${distance === 0 ? ' is-on' : distance === 1 ? ' n1' : ' n2'}`}
          style={outside ? { visibility: 'hidden' } : undefined} tabIndex={-1} aria-hidden={outside || undefined}
          onClick={() => { if (!outside) set(year); }}>{year}</button>;
      })}
    </div>;
  }

  if (vertical) {
    const ticks = [];
    for (let mark = max; mark >= min; mark -= step) {
      const top = 76 + (value - mark) * 7;
      if (top < -10 || top > 480) continue;
      const major = mark % 10 === 0, mid = mark % 5 === 0;
      ticks.push(<i key={mark} className={`ob-htick${major ? ' m10' : mid ? ' m5' : ''}`} style={{ top }}/>);
      if (major) ticks.push(<em key={`l${mark}`} className="ob-hlabel" style={{ top }}>{mark}</em>);
    }
    return <div className="ob-hruler" {...slider({ 'aria-orientation': 'vertical' })}
      onPointerDown={(event: PointerEvent) => { drag.current = { x: event.clientX, y: event.clientY, v: value }; event.currentTarget.setPointerCapture?.(event.pointerId); }}
      onPointerMove={(event: PointerEvent) => { const start = drag.current; if (start && event.buttons === 1) set(Math.round(start.v + (event.clientY - start.y) / 7)); }}
      onPointerUp={() => { drag.current = null; }}
      onKeyDown={event => keys(event, true)}>
      <span className="ob-hvalue">{value}<small> {unit}</small></span>
      <div className="ob-hline" aria-hidden="true"/>
      <div className="ob-hscale" aria-hidden="true">{ticks}</div>
    </div>;
  }

  const start = Math.round(value / step) - 24;
  const marks = [];
  for (let index = start; index <= start + 48; index++) {
    const mark = Number((index * step).toFixed(places));
    if (mark < min || mark > max) continue;
    const left = (mark - value) * (80 / (step * 10));
    const tenth = Math.round(mark * 10);
    const major = tenth % 10 === 0, mid = tenth % 5 === 0;
    marks.push(<i key={mark} className={`ob-wtick${major ? ' m10' : mid ? ' m5' : ''}`} style={{ left: `calc(50% + ${left}px)` }}/>);
    if (major) marks.push(<em key={`l${mark}`} className="ob-wlabel" style={{ left: `calc(50% + ${left}px)` }}>{mark}</em>);
  }
  return <div className="ob-wruler" {...slider({ 'aria-orientation': 'horizontal' })}
    onWheel={(event: WheelEvent) => {
      event.preventDefault();
      wheel.current += event.deltaY + event.deltaX;
      const jumps = Math.trunc(wheel.current / 10);
      if (jumps) { wheel.current -= jumps * 10; set(value + jumps * step); }
    }}
    onPointerDown={(event: PointerEvent) => { drag.current = { x: event.clientX, y: event.clientY, v: value }; event.currentTarget.setPointerCapture?.(event.pointerId); }}
    onPointerMove={(event: PointerEvent) => { const startAt = drag.current; if (startAt && event.buttons === 1) set(startAt.v - (event.clientX - startAt.x) / 80); }}
    onPointerUp={() => { drag.current = null; }}
    onKeyDown={event => keys(event, false)}>
    <span className="ob-wvalue">{value.toFixed(1)}<small> {unit}</small></span>
    <div className="ob-wscale" aria-hidden="true"><div className="ob-wband"/>{marks}</div>
    <div className="ob-wneedle" aria-hidden="true"/>
  </div>;
}
