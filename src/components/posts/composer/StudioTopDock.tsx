/**
 * @file src/components/posts/composer/StudioTopDock.tsx
 * Rigid 3-column flat top dock bar for Post Studio (`Write` · `Code Studio`)
 * with Back navigation, quiet auto-draft status/discard, and Save Draft / Publish controls.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import React from 'react';
import { ArrowLeft, Code2, PenLine } from 'lucide-react';

export type StudioTab = 'write' | 'code';

export interface StudioTopDockProps {
  activeTab: StudioTab;
  hasWriting: boolean;
  hasCode: boolean;
  bundleLabel: string;
  isPaid: boolean;
  price: string;
  isEditing: boolean;
  submitting: boolean;
  restoredFromLocal: boolean;
  autoSaveState: 'idle' | 'saved';
  onSelectTab: (tab: StudioTab) => void;
  onBack: () => void;
  onDiscardDraft: () => void;
  onSaveDraft: () => void;
  onOpenPublish: () => void;
}

export function StudioTopDock({
  activeTab,
  hasWriting,
  hasCode,
  bundleLabel,
  isPaid,
  price,
  isEditing,
  submitting,
  restoredFromLocal,
  autoSaveState,
  onSelectTab,
  onBack,
  onDiscardDraft,
  onSaveDraft,
  onOpenPublish,
}: StudioTopDockProps) {
  const dockTabs: Array<{
    id: StudioTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: boolean;
  }> = [
    { id: 'write', label: 'Write', icon: PenLine, badge: hasWriting },
    { id: 'code', label: 'Code Studio', icon: Code2, badge: hasCode },
  ];

  return (
    <header
      className="grid h-10 shrink-0 grid-cols-[1fr_auto_1fr] items-center border-b px-2.5"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      {/* Left: Back + quiet auto-draft status */}
      <div className="flex items-center justify-start gap-2">
        <button
          type="button"
          onClick={onBack}
          disabled={submitting}
          className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-[5px] px-2 text-[11px] font-medium transition-colors hover:bg-[var(--bg-muted)] disabled:opacity-50"
          style={{ color: 'var(--text-secondary)' }}
        >
          <ArrowLeft className="h-3 w-3" />
          <span>Back</span>
        </button>
        {restoredFromLocal ? (
          <div
            className="hidden items-center gap-1.5 text-[10.5px] sm:flex"
            style={{ color: 'var(--text-tertiary)' }}
          >
            <span>Draft restored</span>
            <button
              type="button"
              onClick={onDiscardDraft}
              className="cursor-pointer underline decoration-dotted underline-offset-2 transition-colors hover:text-[var(--text-primary)]"
            >
              Discard
            </button>
          </div>
        ) : autoSaveState === 'saved' ? (
          <span
            className="hidden text-[10.5px] sm:inline"
            style={{ color: 'var(--text-tertiary)' }}
          >
            Draft saved
          </span>
        ) : null}
      </div>

      {/* Center: 2 Flat Underline Tabs (always dead-center) */}
      <nav aria-label="Composer sections" className="flex h-full items-stretch gap-1">
        {dockTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className="relative inline-flex cursor-pointer items-center gap-1.5 px-2.5 text-[11px] font-medium transition-colors"
              style={{
                color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
              }}
            >
              <Icon className="h-3 w-3" />
              <span>{tab.label}</span>
              {tab.badge && (
                <span
                  className="h-1 w-1 rounded-full"
                  style={{ backgroundColor: 'var(--accent-brand)' }}
                />
              )}
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-1.5 bottom-0 h-[1.5px]"
                  style={{ backgroundColor: 'var(--text-primary)' }}
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Right: Bundle readiness + Save Draft + Unified Publish / Save */}
      <div className="flex items-center justify-end gap-1.5">
        {bundleLabel && (
          <button
            type="button"
            onClick={onOpenPublish}
            title="Review publish details"
            className="hidden h-6 cursor-pointer items-center rounded-[5px] border px-2 text-[10.5px] font-medium transition-colors hover:bg-[var(--bg-muted)] sm:inline-flex"
            style={{
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-secondary)',
            }}
          >
            {bundleLabel}
            {isPaid ? ` · $${(parseFloat(price) || 0).toFixed(2)}` : ''}
          </button>
        )}
        <button
          type="button"
          onClick={onSaveDraft}
          disabled={submitting || (!hasWriting && !hasCode)}
          title="Save current writing and Code Studio project privately as a draft"
          className="inline-flex h-6 cursor-pointer items-center rounded-[5px] border px-2 text-[11px] font-medium transition-colors hover:bg-[var(--bg-muted)] disabled:cursor-not-allowed disabled:opacity-45"
          style={{
            borderColor: 'var(--border-hairline)',
            color: 'var(--text-primary)',
          }}
        >
          Save Draft
        </button>
        <button
          type="button"
          onClick={onOpenPublish}
          disabled={submitting}
          className="inline-flex h-6 cursor-pointer items-center rounded-[5px] px-2.5 text-[11px] font-semibold transition-opacity hover:opacity-90 disabled:opacity-50"
          style={{
            backgroundColor: 'var(--accent-ink)',
            color: 'var(--text-inverse)',
          }}
        >
          <span>{submitting ? 'Saving…' : isEditing ? 'Save' : 'Publish'}</span>
        </button>
      </div>
    </header>
  );
}
