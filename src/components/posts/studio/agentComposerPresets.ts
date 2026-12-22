/**
 * @file src/components/posts/studio/agentComposerPresets.ts
 * Shared secondary dropdown options and slash quick-commands for the unified
 * `AgentComposer` across both the Post (Write) tab and Code Studio.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import type { BentoSelectOption } from '../../ui/BentoSelect.tsx';
import type { AgentQuickCommand } from './AgentComposer.tsx';

export const WRITE_TONE_OPTIONS: Array<BentoSelectOption<string>> = [
  {
    value: 'Professional',
    label: 'Professional',
    shortLabel: 'Pro',
    description: 'Crisp editorial voice with clear structure',
  },
  {
    value: 'Casual',
    label: 'Casual',
    shortLabel: 'Casual',
    description: 'Warm, conversational, easy to scan',
  },
  {
    value: 'Academic',
    label: 'Academic',
    shortLabel: 'Academic',
    description: 'Rigorous explanations, citations & depth',
  },
  {
    value: 'Summary',
    label: 'Summary',
    shortLabel: 'Summary',
    description: 'Executive thesis & tight bullet takeaways',
  },
];

export const WRITE_QUICK_COMMANDS: AgentQuickCommand[] = [
  {
    id: 'draft',
    command: '/draft',
    label: 'Draft full post',
    description: 'Write a structured Markdown article from a topic',
    prompt: 'Write a structured, engaging post about ',
  },
  {
    id: 'polish',
    command: '/polish',
    label: 'Polish & tighten',
    description: 'Sharpen clarity and pacing while keeping your voice',
    prompt: 'Polish and tighten my current draft without changing my voice.',
    autoSend: true,
  },
  {
    id: 'launch',
    command: '/launch',
    label: 'Game launch post',
    description: 'Describe your linked Code Studio build & how to play',
    prompt:
      'Draft an engaging launch post explaining the mechanics and how to play my linked Code Studio game.',
    autoSend: true,
  },
  {
    id: 'translate',
    command: '/translate',
    label: 'Translate draft',
    description: 'Translate your current draft into another language',
    prompt: 'Translate my current draft cleanly into ',
  },
  {
    id: 'clear',
    command: '/clear',
    label: 'Clear draft',
    description: 'Reset post title and Markdown body',
    prompt: 'clear',
    autoSend: true,
  },
];

export const CODE_MODE_OPTIONS: Array<BentoSelectOption<string>> = [
  {
    value: 'auto',
    label: 'Auto Route',
    shortLabel: 'Auto',
    description: 'Detects chat, edit, build, or debug automatically',
  },
  {
    value: 'build',
    label: 'Build New',
    shortLabel: 'Build',
    description: 'Architects a complete HTML, CSS & JS experience',
  },
  {
    value: 'edit',
    label: 'Surgical Edit',
    shortLabel: 'Edit',
    description: 'Minimal targeted patches without full rewrites',
  },
  {
    value: 'debug',
    label: 'Deep Debug',
    shortLabel: 'Debug',
    description: 'Root-cause analysis of terminal & static errors',
  },
];

export const CODE_QUICK_COMMANDS: AgentQuickCommand[] = [
  {
    id: 'fix',
    command: '/fix',
    label: 'Analyze & fix errors',
    description: 'Inspect terminal stack traces & static diagnostics',
    prompt:
      'Analyze all runtime terminal errors and static diagnostics, explain the root cause, and apply a clean fix.',
    autoSend: true,
  },
  {
    id: 'build',
    command: '/build',
    label: 'Build game or app',
    description: 'Create a complete playable interactive project',
    prompt: 'Build a polished, playable ',
  },
  {
    id: 'polish',
    command: '/polish',
    label: 'Polish visuals & feel',
    description: 'Upgrade typography, motion, feedback & juice',
    prompt:
      'Polish the visual design, typography, responsive layout, and smooth animations without breaking existing mechanics.',
    autoSend: true,
  },
  {
    id: 'mobile',
    command: '/mobile',
    label: 'Mobile touch controls',
    description: 'Add touch/pointer controls & compact viewport support',
    prompt:
      'Add responsive mobile touch controls and ensure the viewport scales cleanly on phones.',
    autoSend: true,
  },
  {
    id: 'post',
    command: '/post',
    label: 'Write companion post',
    description: 'Draft a full Write-tab article & guide for this activity',
    prompt:
      'Write a clean, engaging companion post in the Write tab introducing this activity, its controls, and what learners will gain from it.',
    autoSend: true,
  },
  {
    id: 'sound',
    command: '/sound',
    label: 'Web Audio SFX',
    description: 'Synthesize crisp zero-dependency game sound effects',
    prompt: 'Add crisp procedural Web Audio sound effects with a mute toggle button.',
    autoSend: true,
  },
];
