/**
 * @file src/components/posts/studio/LivePreviewPane.tsx
 * Live sandboxed preview & game engine viewport for Companion Code Studio.
 * Uses Blob URLs for cross-platform macOS/Linux/Windows Tauri compatibility,
 * exposes real Pause/Resume/Step/Restart engine controls, live FPS readout,
 * and a crash recovery banner tied directly to the Terminal & AI Debugger.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import React from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  Code2,
  Maximize2,
  Monitor,
  MousePointerClick,
  PanelRightOpen,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Smartphone,
  Terminal,
  Wrench,
  X,
} from 'lucide-react';

export interface EngineTelemetryState {
  fps: number;
  running: boolean;
  paused: boolean;
  crashed: boolean;
  crashMessage?: string;
}

export interface LivePreviewPaneProps {
  title: string;
  hasCode: boolean;
  previewUrl: string;
  runNonce: number;
  dirtySinceRun: boolean;
  viewport: 'desktop' | 'mobile';
  fullscreenPlay: boolean;
  terminalOpen: boolean;
  errorCount: number;
  logCount: number;
  canUseAi: boolean;
  aiGenerating: boolean;
  telemetry: EngineTelemetryState;
  frameRef: React.RefObject<HTMLIFrameElement | null>;
  fullscreenFrameRef: React.RefObject<HTMLIFrameElement | null>;
  onRunPreview: () => void;
  onRestart: () => void;
  onPauseToggle: () => void;
  onStepFrame: () => void;
  onChangeViewport: (next: 'desktop' | 'mobile') => void;
  onToggleFullscreen: (open: boolean) => void;
  onToggleTerminal: () => void;
  onFixErrors: () => void;
  onCaptureCover: () => void;
  onClose?: () => void;
  onReopenCode?: () => void;
  onReopenAgent?: () => void;
  isResizing?: boolean;
  inspectMode?: boolean;
  onToggleInspectMode?: () => void;
  onFrameLoad?: () => void;
}

/**
 * Renders the live game preview viewport, engine playback controls,
 * runtime crash banner, and fullscreen theater portal.
 */
export function LivePreviewPane({
  title,
  hasCode,
  previewUrl,
  runNonce,
  dirtySinceRun,
  viewport,
  fullscreenPlay,
  terminalOpen,
  errorCount,
  logCount,
  canUseAi,
  aiGenerating,
  telemetry,
  frameRef,
  fullscreenFrameRef,
  onRunPreview,
  onRestart,
  onPauseToggle,
  onStepFrame,
  onChangeViewport,
  onToggleFullscreen,
  onToggleTerminal,
  onFixErrors,
  onCaptureCover,
  onClose,
  onReopenCode,
  onReopenAgent,
  isResizing = false,
  inspectMode = false,
  onToggleInspectMode,
  onFrameLoad,
}: LivePreviewPaneProps) {
  return (
    <div
      className="flex min-h-0 flex-1 flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--bg-canvas)' }}
    >
      {/* Game Engine Preview Toolbar */}
      <div
        className="flex h-9 shrink-0 items-center justify-between gap-2 border-b px-2.5"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex items-center gap-1.5 overflow-hidden">
          {onReopenCode && (
            <button
              type="button"
              onClick={onReopenCode}
              className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-[5px] px-2 text-[11px] font-medium whitespace-nowrap transition-colors hover:bg-[var(--bg-muted)]"
              style={{ color: 'var(--text-secondary)' }}
              title="Show code editor"
            >
              <Code2 className="h-3 w-3 shrink-0" />
              <span>Code</span>
            </button>
          )}
          <button
            type="button"
            disabled={!hasCode}
            onClick={onRunPreview}
            className="inline-flex h-6 cursor-pointer items-center gap-1.5 rounded-[5px] px-2.5 text-[11px] font-semibold whitespace-nowrap transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35"
            style={{
              backgroundColor: 'var(--accent-ink)',
              color: 'var(--text-inverse)',
            }}
            title="Compile and run live preview (Ctrl/Cmd+Enter)"
          >
            <Play className="h-3 w-3 shrink-0 fill-current" />
            <span>{previewUrl && dirtySinceRun ? 'Recompile' : 'Run'}</span>
          </button>

          {previewUrl && (
            <>
              <button
                type="button"
                onClick={onPauseToggle}
                disabled={telemetry.crashed}
                className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-[5px] transition-colors hover:bg-[var(--bg-muted)] disabled:opacity-35"
                style={{
                  color: telemetry.paused ? 'var(--accent-brand)' : 'var(--text-secondary)',
                }}
                title={telemetry.paused ? 'Resume game loop' : 'Pause game loop'}
                aria-label={telemetry.paused ? 'Resume game loop' : 'Pause game loop'}
              >
                {telemetry.paused ? <Play className="h-3 w-3 fill-current" /> : <Pause className="h-3 w-3" />}
              </button>

              {telemetry.paused && !telemetry.crashed && (
                <button
                  type="button"
                  onClick={onStepFrame}
                  className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-[5px] transition-colors hover:bg-[var(--bg-muted)]"
                  style={{ color: 'var(--text-secondary)' }}
                  title="Step 1 animation frame"
                  aria-label="Step 1 frame"
                >
                  <SkipForward className="h-3 w-3" />
                </button>
              )}

              <button
                type="button"
                onClick={onRestart}
                className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-[5px] transition-colors hover:bg-[var(--bg-muted)]"
                style={{ color: 'var(--text-secondary)' }}
                title="Restart preview"
                aria-label="Restart preview"
              >
                <RotateCcw className="h-3 w-3" />
              </button>

              {canUseAi && onToggleInspectMode && (
                <button
                  type="button"
                  onClick={onToggleInspectMode}
                  aria-pressed={inspectMode}
                  className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-[5px] px-2 text-[11px] font-medium whitespace-nowrap transition-colors hover:opacity-90"
                  style={{
                    backgroundColor: inspectMode ? 'var(--accent-brand)' : 'transparent',
                    color: inspectMode ? '#ffffff' : 'var(--text-secondary)',
                  }}
                  title={
                    inspectMode
                      ? 'Exit visual Edit mode (Esc)'
                      : 'Click any part of the preview to edit it with the Agent'
                  }
                >
                  <MousePointerClick className="h-3 w-3 shrink-0" />
                  <span>Edit</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onToggleFullscreen(true)}
                className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-[5px] px-2 text-[11px] font-medium whitespace-nowrap transition-colors hover:bg-[var(--bg-muted)]"
                style={{ color: 'var(--text-secondary)' }}
                title="Play fullscreen"
              >
                <Maximize2 className="h-3 w-3 shrink-0" />
                <span className="hidden lg:inline">Fullscreen</span>
              </button>

              {telemetry.fps > 0 && !telemetry.crashed && (
                <span
                  className="hidden font-mono text-[10.5px] tabular-nums whitespace-nowrap xl:inline"
                  style={{ color: 'var(--text-secondary)' }}
                  title="Measured requestAnimationFrame rate"
                >
                  {telemetry.paused ? 'Paused' : `${telemetry.fps} fps`}
                </span>
              )}
            </>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onChangeViewport(viewport === 'desktop' ? 'mobile' : 'desktop')}
            aria-label="Toggle desktop or mobile viewport"
            title={viewport === 'desktop' ? 'Switch to mobile preview' : 'Switch to desktop preview'}
            className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-[5px] transition-colors hover:bg-[var(--bg-muted)]"
            style={{ color: 'var(--text-secondary)' }}
          >
            {viewport === 'desktop' ? (
              <Monitor className="h-3.5 w-3.5" />
            ) : (
              <Smartphone className="h-3.5 w-3.5" />
            )}
          </button>

          {previewUrl && (
            <button
              type="button"
              onClick={onCaptureCover}
              className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-[5px] transition-colors hover:bg-[var(--bg-muted)]"
              style={{ color: 'var(--text-secondary)' }}
              title="Capture running frame as post cover"
              aria-label="Capture cover snapshot"
            >
              <Camera className="h-3.5 w-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleTerminal}
            className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-[5px] px-1.5 font-mono text-[10px] font-medium tabular-nums transition-colors hover:bg-[var(--bg-muted)]"
            style={{
              backgroundColor: terminalOpen ? 'var(--bg-muted)' : 'transparent',
              color: errorCount > 0 ? 'var(--status-error)' : 'var(--text-secondary)',
            }}
            title="Toggle terminal & problems panel"
          >
            <Terminal className="h-3 w-3 shrink-0" />
            <span>{errorCount > 0 ? `${errorCount} err` : logCount}</span>
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-[5px] transition-colors hover:bg-[var(--bg-muted)]"
              style={{ color: 'var(--text-secondary)' }}
              title="Close live preview"
              aria-label="Close live preview"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}

          {onReopenAgent && (
            <button
              type="button"
              onClick={onReopenAgent}
              className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-[5px] px-2 text-[11px] font-medium whitespace-nowrap transition-colors hover:bg-[var(--bg-muted)]"
              style={{ color: 'var(--text-secondary)' }}
              title="Show AI Agent"
            >
              <PanelRightOpen className="h-3.5 w-3.5 shrink-0" />
              <span>Agent</span>
            </button>
          )}
        </div>
      </div>

      {/* Sandboxed Blob Preview Canvas */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-2.5">
        {previewUrl ? (
          <>
            <iframe
              key={runNonce}
              ref={frameRef}
              onLoad={onFrameLoad}
              title="Live Code Studio Preview"
              sandbox="allow-scripts allow-pointer-lock allow-forms allow-modals"
              src={previewUrl}
              className={`h-full rounded-[6px] border bg-[#07090D] transition-all ${
                isResizing ? 'pointer-events-none' : ''
              }`}
              style={{
                width: viewport === 'mobile' ? '390px' : '100%',
                maxWidth: '100%',
                borderColor: inspectMode
                  ? 'var(--accent-brand)'
                  : telemetry.crashed || errorCount > 0
                  ? 'rgba(220, 38, 38, 0.45)'
                  : 'var(--border-hairline)',
                boxShadow: inspectMode ? '0 0 0 1px var(--accent-brand)' : undefined,
              }}
            />
            {inspectMode && onToggleInspectMode && (
              <div
                className="pointer-events-auto absolute top-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-md border px-2.5 py-1 text-[11px] font-medium shadow-sm backdrop-blur-md"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--bg-surface) 92%, transparent)',
                  borderColor: 'var(--accent-brand)',
                  color: 'var(--text-primary)',
                }}
              >
                <MousePointerClick className="h-3 w-3 shrink-0" style={{ color: 'var(--accent-brand)' }} />
                <span className="whitespace-nowrap">Click any part to edit · Esc</span>
                <button
                  type="button"
                  onClick={onToggleInspectMode}
                  aria-label="Exit edit mode"
                  className="ml-0.5 inline-flex h-4 w-4 cursor-pointer items-center justify-center rounded hover:bg-[var(--bg-muted)]"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="max-w-xs select-none text-center">
            <p className="text-xs font-medium tracking-tight" style={{ color: 'var(--text-secondary)' }}>
              Live Preview
            </p>
            <p className="mt-1 text-[11px] leading-relaxed" style={{ color: 'var(--text-tertiary)' }}>
              {hasCode
                ? 'Press Run in the toolbar above or Ctrl/Cmd+Enter to launch.'
                : 'Ask the Agent to build something, or write code in the editor.'}
            </p>
          </div>
        )}

        {/* Inline Runtime Crash / Error Recovery Overlay */}
        {previewUrl && (telemetry.crashed || errorCount > 0) && (
          <div
            className="absolute right-4 bottom-4 left-4 z-10 flex flex-wrap items-center justify-between gap-2 rounded-[6px] border px-3 py-2 text-[11px] shadow-md backdrop-blur-md"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--bg-surface) 94%, transparent)',
              borderColor: 'rgba(220, 38, 38, 0.4)',
            }}
          >
            <div className="flex min-w-0 items-center gap-2">
              <AlertTriangle
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: 'var(--status-error)' }}
              />
              <span
                className="truncate font-medium"
                style={{ color: 'var(--text-primary)' }}
              >
                {telemetry.crashed
                  ? `Game loop halted: ${telemetry.crashMessage || 'repeated runtime exception'}`
                  : `${errorCount} runtime error${errorCount > 1 ? 's' : ''} detected in preview`}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {!terminalOpen && (
                <button
                  type="button"
                  onClick={onToggleTerminal}
                  className="inline-flex h-6 cursor-pointer items-center rounded-[5px] border px-2 text-[10.5px] font-medium whitespace-nowrap transition-colors hover:bg-[var(--bg-muted)]"
                  style={{
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                >
                  Inspect Terminal
                </button>
              )}
              {canUseAi && (
                <button
                  type="button"
                  disabled={aiGenerating}
                  onClick={onFixErrors}
                  className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-[5px] px-2.5 text-[10.5px] font-semibold whitespace-nowrap transition-opacity hover:opacity-90 disabled:opacity-45"
                  style={{
                    backgroundColor: 'var(--status-error)',
                    color: '#ffffff',
                  }}
                >
                  <Wrench className="h-3 w-3 shrink-0" />
                  <span>{aiGenerating ? 'Fixing…' : 'Fix with Agent'}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* True Edge-to-Edge Fullscreen Play Portal (escapes parent transform) */}
      {fullscreenPlay &&
        previewUrl &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${title || 'Live Preview'} — Fullscreen`}
            className="bento-cinema-enter fixed inset-0 z-[95] h-dvh w-screen overflow-hidden bg-[#07090D]"
          >
            <div className="absolute top-3 left-3 z-20 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onToggleFullscreen(false)}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-black/55 px-3 text-xs font-semibold text-white/95 backdrop-blur-md transition-colors hover:bg-black/80"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Exit</span>
                <kbd className="ml-0.5 hidden rounded bg-white/15 px-1.5 py-0.5 font-mono text-[9px] text-white/80 sm:inline">
                  Esc
                </kbd>
              </button>
              <button
                type="button"
                onClick={onRestart}
                title="Restart"
                aria-label="Restart"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-black/55 text-white/90 backdrop-blur-md transition-colors hover:bg-black/80"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onCaptureCover}
                title="Capture cover snapshot"
                aria-label="Capture cover snapshot"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-black/55 text-white/90 backdrop-blur-md transition-colors hover:bg-black/80"
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
            </div>
            <iframe
              key={`fs-${runNonce}`}
              ref={fullscreenFrameRef}
              title="Fullscreen Live Game Preview"
              sandbox="allow-scripts allow-pointer-lock allow-forms allow-modals"
              src={previewUrl}
              className="h-full w-full border-0 bg-[#07090D]"
            />
          </div>,
          document.body
        )}
    </div>
  );
}
