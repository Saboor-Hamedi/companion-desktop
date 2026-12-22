/**
 * @file src/components/posts/studio/useAgentPersistence.ts
 * DRY shared React hook for BOTH the Writing Agent and Code Studio Agent.
 * Provides:
 * - Persistent chat thread memory across modal close/reopen (localStorage)
 * - Named multi-step version checkpoints (`v1`, `v2`, …) with 1-click restore
 * - Cumulative thread token tracking
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AgentRailMessage } from './AgentRailPane.tsx';

export interface AgentCheckpoint<T> {
  id: string;
  label: string;
  timestamp: string;
  snapshot: T;
}

interface StoredAgentState<T> {
  messages: AgentRailMessage[];
  checkpoints: AgentCheckpoint<T>[];
}

const MAX_STORED_MESSAGES = 30;
const MAX_STORED_CHECKPOINTS = 10;

function makeStorageKey(scope: 'write' | 'code', postId?: string): string {
  return `companion_agent_v1:${scope}:${postId || 'draft'}`;
}

function readStoredState<T>(key: string): StoredAgentState<T> {
  if (typeof window === 'undefined') return { messages: [], checkpoints: [] };
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return { messages: [], checkpoints: [] };
    const parsed = JSON.parse(raw) as Partial<StoredAgentState<T>>;
    return {
      messages: Array.isArray(parsed.messages) ? parsed.messages.slice(-MAX_STORED_MESSAGES) : [],
      checkpoints: Array.isArray(parsed.checkpoints)
        ? parsed.checkpoints.slice(-MAX_STORED_CHECKPOINTS)
        : [],
    };
  } catch {
    return { messages: [], checkpoints: [] };
  }
}

function formatShortTime(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function useAgentPersistence<T>(scope: 'write' | 'code', postId?: string) {
  const storageKey = useMemo(() => makeStorageKey(scope, postId), [scope, postId]);

  const [messages, setMessages] = useState<AgentRailMessage[]>(() => readStoredState<T>(storageKey).messages);
  const [checkpoints, setCheckpoints] = useState<AgentCheckpoint<T>[]>(
    () => readStoredState<T>(storageKey).checkpoints
  );

  // Reload thread when switching posts
  useEffect(() => {
    const next = readStoredState<T>(storageKey);
    setMessages(next.messages);
    setCheckpoints(next.checkpoints);
  }, [storageKey]);

  // Persist thread & checkpoints safely with a 450ms debounce so streaming never blocks the main thread
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const flush = () => {
      try {
        const payload: StoredAgentState<T> = {
          messages: messages.slice(-MAX_STORED_MESSAGES),
          checkpoints: checkpoints.slice(-MAX_STORED_CHECKPOINTS),
        };
        window.localStorage.setItem(storageKey, JSON.stringify(payload));
      } catch {
        // If localStorage is full, retry keeping messages without heavy snapshots
        try {
          window.localStorage.setItem(
            storageKey,
            JSON.stringify({ messages: messages.slice(-MAX_STORED_MESSAGES), checkpoints: [] })
          );
        } catch {
          // Storage unavailable
        }
      }
    };
    const timer = window.setTimeout(flush, 450);
    return () => {
      window.clearTimeout(timer);
      flush();
    };
  }, [storageKey, messages, checkpoints]);

  const saveCheckpoint = useCallback((rawLabel: string, snapshot: T) => {
    const clean = rawLabel.trim().replace(/\s+/g, ' ').slice(0, 42) || 'Agent update';
    setCheckpoints((prev) => {
      const version = prev.length + 1;
      const entry: AgentCheckpoint<T> = {
        id: `cp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        label: `v${version}: ${clean}`,
        timestamp: formatShortTime(),
        snapshot,
      };
      return [...prev.slice(-(MAX_STORED_CHECKPOINTS - 1)), entry];
    });
  }, []);

  const clearThread = useCallback(() => {
    setMessages([]);
    setCheckpoints([]);
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // Ignore storage restrictions
    }
  }, [storageKey]);

  const sessionTokens = useMemo(
    () => messages.reduce((sum, m) => sum + (m.usage?.totalTokens || 0), 0),
    [messages]
  );

  return {
    messages,
    setMessages,
    checkpoints,
    saveCheckpoint,
    clearThread,
    sessionTokens,
  };
}
