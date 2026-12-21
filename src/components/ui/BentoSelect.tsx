import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export interface BentoSelectOption<T extends string = string> {
  value: T;
  label: string;
  /** Compact label rendered in the closed trigger button (defaults to `label`). */
  shortLabel?: string;
  /** Subtle right-aligned metadata tag inside the option row (e.g. cost or tier). */
  badge?: string;
  description?: string;
  disabled?: boolean;
}

interface BentoSelectProps<T extends string = string> {
  value: T;
  options: Array<BentoSelectOption<T>>;
  onChange: (value: T) => void;
  id?: string;
  ariaLabel?: string;
  placeholder?: string;
  disabled?: boolean;
  size?: 'xs' | 'sm' | 'md';
  shape?: 'pill' | 'rounded' | 'studio';
  variant?: 'default' | 'ghost';
  align?: 'left' | 'right';
  menuMinWidth?: number;
  leadingIcon?: React.ReactNode;
  className?: string;
}

interface MenuPosition {
  top: number;
  left: number;
  minWidth: number;
  openUpward: boolean;
}

export function BentoSelect<T extends string = string>({
  value,
  options,
  onChange,
  id,
  ariaLabel,
  placeholder = 'Select…',
  disabled = false,
  size = 'md',
  shape = 'pill',
  variant = 'default',
  align = 'left',
  menuMinWidth,
  leadingIcon,
  className = '',
}: BentoSelectProps<T>) {
  const generatedId = useId();
  const listboxId = `${id || generatedId}-listbox`;
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [pos, setPos] = useState<MenuPosition | null>(null);

  const selectedOption = options.find((opt) => opt.value === value);
  const hasDescriptions = options.some((opt) => Boolean(opt.description));

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const rowHeight = hasDescriptions ? 48 : size === 'xs' ? 30 : size === 'sm' ? 32 : 36;
    const estimatedMenuHeight = Math.min(options.length * rowHeight + 12, 280);
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < estimatedMenuHeight + 16 && rect.top > spaceBelow;
    const floorWidth = menuMinWidth ?? (hasDescriptions ? 228 : 136);
    const minWidth = Math.min(Math.max(rect.width, floorWidth), window.innerWidth - 20);

    let left = align === 'right' ? rect.right - minWidth : rect.left;
    left = Math.max(10, Math.min(left, window.innerWidth - minWidth - 10));

    setPos({
      top: openUpward ? rect.top - 6 : rect.bottom + 6,
      left,
      minWidth,
      openUpward,
    });
  }, [align, hasDescriptions, menuMinWidth, options.length, size]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const idx = options.findIndex((o) => o.value === value && !o.disabled);
    setHighlightedIndex(idx >= 0 ? idx : options.findIndex((o) => !o.disabled));
  }, [open, options, updatePosition, value]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHighlightedIndex((prev) => {
          for (let step = 1; step <= options.length; step++) {
            const next = (prev + step + options.length) % options.length;
            if (!options[next]?.disabled) return next;
          }
          return prev;
        });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHighlightedIndex((prev) => {
          for (let step = 1; step <= options.length; step++) {
            const next = (prev - step + options.length) % options.length;
            if (!options[next]?.disabled) return next;
          }
          return prev;
        });
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const chosen = options[highlightedIndex];
        if (chosen && !chosen.disabled) {
          onChange(chosen.value);
          setOpen(false);
          triggerRef.current?.focus();
        }
      }
    };

    const handleWindowChange = () => updatePosition();

    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleWindowChange);
    window.addEventListener('scroll', handleWindowChange, true);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleWindowChange);
      window.removeEventListener('scroll', handleWindowChange, true);
    };
  }, [highlightedIndex, onChange, open, options, updatePosition]);

  const triggerSizing =
    size === 'xs'
      ? 'h-6.5 px-2 text-[11px] gap-1'
      : size === 'sm'
      ? 'h-8 px-3 text-xs gap-1.5'
      : 'h-9 px-3.5 text-sm gap-2';

  const optionSizing = hasDescriptions
    ? size === 'xs'
      ? 'px-2.5 py-1.5 text-[11.5px]'
      : 'px-3 py-2 text-xs'
    : size === 'xs'
    ? 'h-7 px-2.5 text-[11.5px]'
    : size === 'sm'
    ? 'h-8 px-2.5 text-xs'
    : 'h-9 px-3 text-sm';

  const triggerRadius =
    shape === 'pill' ? 'rounded-full' : shape === 'studio' ? 'rounded-[6px]' : 'rounded-xl';

  const optionRadius = shape === 'studio' ? 'rounded-[7px]' : 'rounded-xl';

  const isGhost = variant === 'ghost';

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        disabled={disabled}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev);
        }}
        className={`${
          isGhost
            ? 'inline-flex cursor-pointer items-center justify-between border border-transparent font-medium transition-colors hover:bg-[var(--bg-muted)]'
            : 'bento-input inline-flex cursor-pointer items-center justify-between font-medium transition-all'
        } disabled:cursor-not-allowed disabled:opacity-50 ${triggerSizing} ${triggerRadius} ${className}`}
        style={
          isGhost
            ? {
                backgroundColor: open ? 'var(--bg-muted)' : 'transparent',
                borderColor: open ? 'var(--border-hairline)' : 'transparent',
                color: 'var(--text-primary)',
              }
            : {
                backgroundColor: open ? 'var(--bg-surface)' : undefined,
                borderColor: open
                  ? 'color-mix(in srgb, var(--accent-brand) 55%, var(--border-strong))'
                  : undefined,
                boxShadow: open
                  ? '0 0 0 3px color-mix(in srgb, var(--accent-brand) 14%, transparent)'
                  : undefined,
              }
        }
      >
        <span className="inline-flex min-w-0 items-center gap-1.5 text-left" style={{ color: 'var(--text-primary)' }}>
          {leadingIcon && <span className="shrink-0 opacity-75">{leadingIcon}</span>}
          <span className="truncate">
            {selectedOption ? selectedOption.shortLabel ?? selectedOption.label : placeholder}
          </span>
        </span>
        <ChevronDown
          className={`${size === 'xs' ? 'h-3 w-3' : 'h-3.5 w-3.5'} shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
          style={{ color: 'var(--text-secondary)' }}
          aria-hidden="true"
        />
      </button>

      {open &&
        pos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            className={`bento-select-popover fixed z-[90] max-h-72 overflow-y-auto p-1 ${
              shape === 'studio' ? '!rounded-[10px]' : ''
            }`}
            style={{
              top: pos.openUpward ? undefined : pos.top,
              bottom: pos.openUpward ? window.innerHeight - pos.top : undefined,
              left: pos.left,
              width: pos.minWidth,
              minWidth: pos.minWidth,
              maxWidth: 'min(320px, calc(100vw - 20px))',
            }}
          >
            {options.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isHighlighted = idx === highlightedIndex;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  disabled={opt.disabled}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onClick={() => {
                    if (opt.disabled) return;
                    onChange(opt.value);
                    setOpen(false);
                    triggerRef.current?.focus();
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2.5 text-left font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${optionSizing} ${optionRadius}`}
                  style={{
                    backgroundColor: isSelected
                      ? 'var(--tint-accent-bg)'
                      : isHighlighted
                      ? 'var(--bg-muted)'
                      : 'transparent',
                    color: isSelected ? 'var(--accent-brand)' : 'var(--text-primary)',
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate font-semibold">{opt.label}</p>
                      {opt.badge && (
                        <span
                          className="shrink-0 font-mono text-[10px] font-medium tabular-nums"
                          style={{
                            color: isSelected ? 'var(--accent-brand)' : 'var(--text-tertiary)',
                          }}
                        >
                          {opt.badge}
                        </span>
                      )}
                    </div>
                    {opt.description && (
                      <p
                        className="mt-0.5 line-clamp-2 text-[10.5px] leading-snug font-normal"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {opt.description}
                      </p>
                    )}
                  </div>
                  {isSelected && (
                    <Check
                      className="h-3.5 w-3.5 shrink-0"
                      style={{ color: 'var(--accent-brand)' }}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
}
