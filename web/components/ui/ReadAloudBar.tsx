import React from 'react';
import { Pause, Play, SkipBack, SkipForward, Square } from 'lucide-react';

// The floating read-aloud control (previous · Pause/Resume · next · Stop).
// Callers position it: sticky at the bottom of a scroll pane on desktop,
// fixed above the footer at phone width.

interface ReadAloudBarProps {
  state: 'active' | 'paused';
  /** e.g. "1:4" (chapter:verse) or "3 / 42" (sentence of total) */
  position?: string;
  prevLabel: string;
  nextLabel: string;
  onToggle: () => void;
  onPrev: () => void;
  onNext: () => void;
  onStop: () => void;
  canPrev?: boolean;
  canNext?: boolean;
}

export const ReadAloudBar: React.FC<ReadAloudBarProps> = ({
  state, position, prevLabel, nextLabel, onToggle, onPrev, onNext, onStop,
  canPrev = true, canNext = true,
}) => {
  const iconBtn =
    'p-2.5 text-ink-mid hover:text-oxblood transition-colors disabled:opacity-30 disabled:hover:text-ink-mid';
  return (
    <div
      role="region"
      aria-label="Read-aloud controls"
      className="pointer-events-auto flex items-center gap-0.5 pl-4 pr-1.5 py-1.5 border border-rule shadow-lg"
      style={{ background: 'var(--cream)' }}
    >
      <span className="font-mono text-[10px] tracking-[0.08em] uppercase text-ink-soft mr-1.5 whitespace-nowrap">
        {state === 'paused' ? 'Paused' : 'Reading'}
        {position ? ` · ${position}` : ''}
      </span>
      <button onClick={onPrev} disabled={!canPrev} aria-label={prevLabel} title={prevLabel} className={iconBtn}>
        <SkipBack size={15} />
      </button>
      <button
        onClick={onToggle}
        aria-label={state === 'active' ? 'Pause' : 'Resume'}
        className="inline-flex items-center gap-1.5 px-3 py-2 bg-ink text-parchment font-mono text-[10px] tracking-[0.08em] uppercase hover:opacity-90 transition-opacity"
      >
        {state === 'active' ? <Pause size={13} /> : <Play size={13} />}
        {state === 'active' ? 'Pause' : 'Resume'}
      </button>
      <button onClick={onNext} disabled={!canNext} aria-label={nextLabel} title={nextLabel} className={iconBtn}>
        <SkipForward size={15} />
      </button>
      <button onClick={onStop} aria-label="Stop" title="Stop" className={iconBtn}>
        <Square size={13} />
      </button>
    </div>
  );
};
