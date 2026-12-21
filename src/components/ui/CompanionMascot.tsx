/**
 * @file src/components/ui/CompanionMascot.tsx
 * Reusable React components for **Nurif** (Lantern Guide Bot) and **Rafi**
 * (Pocket Study Bot): standalone animated avatar (`CompanionMascot`) and
 * editorial kid-friendly callout block (`MascotCallout`) for lessons & posts.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import React, { useMemo } from 'react';
import {
  MASCOT_PROFILES,
  renderMascotSvg,
  resolveMascotMood,
  type MascotId,
  type MascotMood,
} from '../../utils/mascots.ts';

export interface CompanionMascotProps {
  character: MascotId;
  mood?: MascotMood | string;
  size?: number;
  animated?: boolean;
  className?: string;
}

/** Renders animated vector SVG for Nurif or Rafi at any size. */
export function CompanionMascot({
  character,
  mood = 'idle',
  size = 64,
  animated = true,
  className = '',
}: CompanionMascotProps) {
  const normalizedMood = resolveMascotMood(mood);
  const svgMarkup = useMemo(
    () => renderMascotSvg(character, normalizedMood, { size, animated }),
    [character, normalizedMood, size, animated]
  );

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center select-none ${className}`}
      style={{ width: size, height: size }}
      dangerouslySetInnerHTML={{ __html: svgMarkup }}
    />
  );
}

export interface MascotCalloutProps {
  character: MascotId;
  mood?: MascotMood | string;
  children: React.ReactNode;
}

/**
 * Editorial companion callout rendered inside Markdown lessons, stories, and
 * quizzes via `:::nurif[wave] ... :::` or `:::rafi[celebrate] ... :::`.
 */
export function MascotCallout({ character, mood = 'happy', children }: MascotCalloutProps) {
  const profile = MASCOT_PROFILES[character];
  return (
    <aside
      dir="auto"
      className="my-5 flex items-start gap-3.5 rounded-xl border px-4 py-3.5"
      style={{
        backgroundColor: profile.surfaceTint,
        borderColor: profile.borderTint,
      }}
    >
      <CompanionMascot character={character} mood={mood} size={56} className="mt-0.5" />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center gap-2">
          <span
            className="text-xs font-bold tracking-wide"
            style={{ color: profile.primaryColor }}
          >
            {profile.name}
          </span>
          <span
            className="text-[11px]"
            style={{ color: 'var(--text-tertiary)' }}
          >
            {profile.role}
          </span>
        </div>
        <div
          className="text-[14.5px] leading-relaxed"
          style={{ color: 'var(--text-primary)' }}
        >
          {children}
        </div>
      </div>
    </aside>
  );
}
