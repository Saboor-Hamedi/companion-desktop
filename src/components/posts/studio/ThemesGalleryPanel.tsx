/**
 * @file src/components/posts/studio/ThemesGalleryPanel.tsx
 * Dedicated Live Environment Themes panel for Companion Studio.
 * Displays all 12 animated game/activity environments (clouds, sunset road,
 * fire embers, starfield, ocean waves, dunes, lanterns, snow, fireflies,
 * rainy city, telemetry lab, tournament felt) with strictly ONE active
 * `<canvas>` loop at a time so CPU stays minimal.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Code2, Copy, Eye, EyeOff, Gauge, Pause, Play } from 'lucide-react';
import { COMPANION_THEMES } from '../../../utils/companionKitData.ts';
import {
  COMPANION_SCENES,
  COMPANION_SCENE_MAP,
  drawCompanionScene,
  type CompanionSceneId,
  type CompanionSceneSpec,
  type SceneCategory,
} from '../../../utils/companionScenes.ts';

export interface ThemesGalleryPanelProps {
  /** Only runs the single live animation loop while this tab is actively visible. */
  active: boolean;
  onApplyToStudio: (scene: CompanionSceneSpec) => void;
  onNotify: (title: string, message: string, variant?: 'success' | 'error' | 'info') => void;
}

const CATEGORY_TABS: Array<{ id: 'all' | SceneCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'outdoor', label: 'Outdoor' },
  { id: 'action', label: 'Action' },
  { id: 'calm', label: 'Calm' },
  { id: 'studio', label: 'Studio' },
];

const SPEED_OPTIONS = [0.5, 1, 1.5] as const;

export function ThemesGalleryPanel({
  active,
  onApplyToStudio,
  onNotify,
}: ThemesGalleryPanelProps) {
  const [filter, setFilter] = useState<'all' | SceneCategory>('all');
  const [selectedId, setSelectedId] = useState<CompanionSceneId>('meadow-clouds');
  const [playing, setPlaying] = useState(true);
  const [liteMode, setLiteMode] = useState(false);
  const [speed, setSpeed] = useState<(typeof SPEED_OPTIONS)[number]>(1);
  const [showSampleHud, setShowSampleHud] = useState(false);
  const [copied, setCopied] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const elapsedRef = useRef(0);

  const visibleScenes = useMemo(
    () => (filter === 'all' ? COMPANION_SCENES : COMPANION_SCENES.filter((s) => s.category === filter)),
    [filter]
  );

  const selected = COMPANION_SCENE_MAP[selectedId] || COMPANION_SCENES[0];
  const pairedTokens = COMPANION_THEMES[selected.pairedTheme];
  const usageSnippet = `CompanionKit.theme.apply('${selected.pairedTheme}');\nCompanionKit.scene.draw(ctx, width, height, '${selected.id}', timeSec${liteMode ? ', { lite: true }' : ''});`;

  // Strictly ONE single lightweight requestAnimationFrame loop for the selected scene only.
  // Stops completely whenever `active` is false, `playing` is false, or the browser tab is hidden.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = 0;
    let width = 640;
    let height = 360;

    const syncCanvasSize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(320, Math.round(rect.width || 640));
      height = Math.max(180, Math.round(rect.height || 360));
      const dpr = liteMode ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawCompanionScene(ctx, width, height, selectedId, elapsedRef.current, {
        lite: liteMode,
        speed,
      });
    };

    syncCanvasSize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncCanvasSize) : null;
    if (ro && stageRef.current) ro.observe(stageRef.current);

    if (!active || !playing) {
      return () => {
        if (ro) ro.disconnect();
      };
    }

    const tick = (now: number) => {
      if (!lastTs) lastTs = now;
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      if (!document.hidden) {
        elapsedRef.current += dt;
        drawCompanionScene(ctx, width, height, selectedId, elapsedRef.current, {
          lite: liteMode,
          speed,
        });
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
    };
  }, [active, playing, selectedId, liteMode, speed]);

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(usageSnippet);
      setCopied(true);
      onNotify('Snippet copied', `Copied "${selected.name}" environment code.`, 'success');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify('Copy failed', 'Select and copy the snippet below manually.', 'info');
    }
  };

  return (
    <div
      className="flex h-full min-h-0 flex-1 overflow-hidden"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      {/* Left Rail: Lightweight Theme Directory (static swatches — zero background canvases) */}
      <aside
        className="flex w-[280px] shrink-0 flex-col border-r sm:w-[300px]"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div
          className="border-b px-4 py-3"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-[13px] font-semibold tracking-tight">Environment Themes</h2>
            <span
              className="font-mono text-[11px] tabular-nums"
              style={{ color: 'var(--text-tertiary)' }}
            >
              {visibleScenes.length} / {COMPANION_SCENES.length}
            </span>
          </div>
          <p className="mt-0.5 text-[11.5px]" style={{ color: 'var(--text-tertiary)' }}>
            Click any scene to preview its live animation one at a time.
          </p>

          {/* Segmented category filter */}
          <div
            className="mt-2.5 flex items-center gap-1 rounded-md p-0.5"
            style={{ backgroundColor: 'var(--bg-muted)' }}
            role="tablist"
            aria-label="Filter environment themes"
          >
            {CATEGORY_TABS.map((tab) => {
              const isSelected = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setFilter(tab.id)}
                  className="flex-1 cursor-pointer rounded-[5px] px-1.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors"
                  style={{
                    backgroundColor: isSelected ? 'var(--bg-surface)' : 'transparent',
                    color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)',
                    boxShadow: isSelected ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          <div className="flex flex-col gap-1">
            {visibleScenes.map((scene) => {
              const isSelected = scene.id === selected.id;
              return (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => {
                    elapsedRef.current = 1.6;
                    setSelectedId(scene.id);
                    setPlaying(true);
                  }}
                  className="group flex w-full cursor-pointer items-center gap-3 rounded-lg border px-2.5 py-2 text-left transition-colors"
                  style={{
                    backgroundColor: isSelected ? 'var(--bg-muted)' : 'transparent',
                    borderColor: isSelected ? 'var(--border-strong)' : 'transparent',
                  }}
                >
                  {/* Lightweight CSS gradient preview swatch — zero canvas overhead */}
                  <span
                    aria-hidden="true"
                    className="relative h-10 w-14 shrink-0 overflow-hidden rounded-[6px] border"
                    style={{
                      background: scene.swatchGradient,
                      borderColor: 'rgba(15,23,42,0.14)',
                    }}
                  >
                    <span
                      className="absolute right-1 bottom-1 h-1.5 w-4 rounded-sm"
                      style={{ backgroundColor: scene.swatchAccent }}
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className="block truncate text-[12.5px] font-semibold"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {scene.name}
                    </span>
                    <span
                      className="mt-0.5 block truncate text-[11px]"
                      style={{ color: 'var(--text-tertiary)' }}
                    >
                      {scene.elements.split(' · ').slice(0, 2).join(' · ')}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Right Stage: Single Live Animated Environment Preview */}
      <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto px-6 py-5">
        <div className="mx-auto flex w-full max-w-[960px] flex-1 flex-col gap-4">
          {/* Header Row: Selected Scene Info + Primary Actions */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div
                className="flex flex-wrap items-center gap-2 text-[11.5px]"
                style={{ color: 'var(--text-tertiary)' }}
              >
                <span className="capitalize">{selected.category}</span>
                <span aria-hidden="true">·</span>
                <span>{selected.weightLabel}</span>
                <span aria-hidden="true">·</span>
                <span>Palette: {pairedTokens.label}</span>
              </div>
              <h1 className="mt-1 text-[22px] font-semibold tracking-tight">{selected.name}</h1>
              <p className="mt-0.5 text-[13px]" style={{ color: 'var(--text-secondary)' }}>
                {selected.bestFor}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopySnippet()}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border px-3 text-[12px] font-medium whitespace-nowrap transition-colors hover:bg-[var(--bg-muted)]"
                style={{
                  borderColor: 'var(--border-hairline)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                }}
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy Code'}</span>
              </button>
              <button
                type="button"
                onClick={() => onApplyToStudio(selected)}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-3.5 text-[12px] font-semibold whitespace-nowrap transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: 'var(--accent-ink)',
                  color: 'var(--text-inverse)',
                }}
              >
                <Code2 className="h-3.5 w-3.5" />
                <span>Use in Code Studio</span>
              </button>
            </div>
          </div>

          {/* Single Live Canvas Stage */}
          <div
            ref={stageRef}
            className="relative w-full overflow-hidden rounded-xl border"
            style={{
              aspectRatio: '16 / 9',
              borderColor: 'var(--border-hairline)',
              backgroundColor: pairedTokens.bg,
            }}
          >
            <canvas
              ref={canvasRef}
              aria-label={`Live animated preview of ${selected.name}`}
              className="block h-full w-full"
            />

            {/* Optional unobtrusive sample game HUD preview so creators see contrast in context */}
            {showSampleHud && (
              <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-4">
                <div
                  className="flex items-center justify-between rounded-lg border px-3.5 py-2 text-[12px] font-semibold backdrop-blur-sm"
                  style={{
                    backgroundColor: pairedTokens.mode === 'dark' ? 'rgba(9,13,24,0.68)' : 'rgba(255,255,255,0.82)',
                    borderColor: pairedTokens.border,
                    color: pairedTokens.text,
                  }}
                >
                  <span>{selected.name}</span>
                  <span className="font-mono tabular-nums">Score 240 · Level 3 · 01:15</span>
                </div>
                <div className="flex justify-center">
                  <div
                    className="rounded-lg border px-4 py-2 text-[12px] font-medium backdrop-blur-sm"
                    style={{
                      backgroundColor: pairedTokens.mode === 'dark' ? 'rgba(9,13,24,0.72)' : 'rgba(255,255,255,0.86)',
                      borderColor: pairedTokens.border,
                      color: pairedTokens.text,
                    }}
                  >
                    Move with Arrow keys or drag · Press Space to jump
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Playback & Lightweight Controls Bar */}
          <div
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-[11.5px] font-medium whitespace-nowrap transition-colors hover:bg-[var(--bg-muted)]"
                style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
              >
                {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                <span>{playing ? 'Pause' : 'Play'}</span>
              </button>

              <div
                className="flex items-center gap-0.5 rounded-md p-0.5"
                style={{ backgroundColor: 'var(--bg-muted)' }}
                aria-label="Animation speed"
              >
                {SPEED_OPTIONS.map((sp) => {
                  const isAct = speed === sp;
                  return (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setSpeed(sp)}
                      className="cursor-pointer rounded-[4px] px-2 py-0.5 font-mono text-[11px] tabular-nums transition-colors"
                      style={{
                        backgroundColor: isAct ? 'var(--bg-surface)' : 'transparent',
                        color: isAct ? 'var(--text-primary)' : 'var(--text-secondary)',
                      }}
                    >
                      {sp}×
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setLiteMode((v) => !v)}
                title="Halves particle count and locks resolution to 1x for ultra-low CPU usage"
                className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-[11.5px] font-medium whitespace-nowrap transition-colors"
                style={{
                  borderColor: liteMode ? 'var(--accent-ink)' : 'var(--border-hairline)',
                  backgroundColor: liteMode ? 'var(--bg-muted)' : 'transparent',
                  color: 'var(--text-primary)',
                }}
              >
                <Gauge className="h-3 w-3" />
                <span>{liteMode ? 'Lite Mode: On' : 'Quality: Standard'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowSampleHud((v) => !v)}
                className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-[11.5px] font-medium whitespace-nowrap transition-colors hover:bg-[var(--bg-muted)]"
                style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
              >
                {showSampleHud ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                <span>{showSampleHud ? 'Hide Sample HUD' : 'Preview with HUD'}</span>
              </button>
            </div>

            <span className="text-[11.5px]" style={{ color: 'var(--text-tertiary)' }}>
              {selected.elements}
            </span>
          </div>

          {/* Bottom Technical Strip: Paired Palette + 1-line SDK Usage */}
          <div className="grid gap-3 md:grid-cols-[1fr_1.4fr]">
            <div
              className="rounded-lg border px-3.5 py-3"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="text-[11.5px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                Paired Palette · {pairedTokens.label}
              </div>
              <div className="mt-2.5 grid grid-cols-4 gap-2">
                {[
                  { label: 'Canvas', hex: pairedTokens.bg },
                  { label: 'Surface', hex: pairedTokens.surface },
                  { label: 'Accent', hex: pairedTokens.accent },
                  { label: 'Accent 2', hex: pairedTokens.accent2 },
                ].map((sw) => (
                  <div key={sw.label} className="min-w-0">
                    <div
                      className="h-6 w-full rounded-[5px] border"
                      style={{ backgroundColor: sw.hex, borderColor: 'var(--border-hairline)' }}
                    />
                    <div className="mt-1 truncate text-[10.5px] font-medium">{sw.label}</div>
                    <div
                      className="truncate font-mono text-[10px]"
                      style={{ color: 'var(--text-tertiary)' }}
                    >
                      {sw.hex}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div
              className="flex flex-col justify-between rounded-lg border px-3.5 py-3"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                  SDK Usage (Offline · Zero Assets)
                </span>
                <span className="font-mono text-[10.5px]" style={{ color: 'var(--text-tertiary)' }}>
                  id: {selected.id}
                </span>
              </div>
              <pre
                className="mt-2 overflow-x-auto rounded-md border px-2.5 py-2 font-mono text-[11px] leading-relaxed"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                {usageSnippet}
              </pre>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
