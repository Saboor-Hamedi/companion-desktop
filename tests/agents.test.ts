import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildVerifiedWorkspaceFacts,
  compressConversationHistory,
  resolveAgentModelName,
} from '../server/services/agentContextUtils.ts';
import {
  buildCompactDiff,
  buildSystemPrompt,
  classifyTask,
  formatFriendlyAiError,
} from '../server/services/codeAgentSupport.ts';
import {
  extractUrlsFromText,
  isSafePublicUrl,
} from '../server/services/webScraper.ts';
import {
  DEEPSEEK_MODELS,
  normalizeDeepSeekModelId,
  parseExplicitDeepSeekModel,
  resolveDeepSeekApiConfig,
} from '../src/utils/aiModels.ts';
import {
  compileProjectToHtml,
  extractProjectFromHtml,
  STARTER_TEMPLATES,
} from '../src/utils/codeCompiler.ts';
import {
  buildMascotAgentBrief,
  renderMascotSvg,
  resolveMascotId,
  resolveMascotMood,
} from '../src/utils/mascots.ts';
import { hasDraftContent } from '../src/utils/studioDrafts.ts';

describe('Web Scraper URL Extraction & SSRF Protection', () => {
  it('extracts up to 2 unique clean HTTP(S) URLs from text', () => {
    const urls = extractUrlsFromText(
      'Read https://example.com/a, also https://example.com/a. And https://docs.example.org/b! Plus https://third.example.net/'
    );
    assert.deepEqual(urls, ['https://example.com/a', 'https://docs.example.org/b']);
  });

  it('blocks private, loopback, local, and non-HTTP(S) URLs while allowing public ones', () => {
    assert.equal(isSafePublicUrl('https://example.com/article').ok, true);
    assert.equal(isSafePublicUrl('http://localhost:3000').ok, false);
    assert.equal(isSafePublicUrl('http://127.0.0.1/admin').ok, false);
    assert.equal(isSafePublicUrl('http://10.0.0.5').ok, false);
    assert.equal(isSafePublicUrl('http://192.168.1.1').ok, false);
    assert.equal(isSafePublicUrl('http://169.254.169.254/latest/meta-data').ok, false);
    assert.equal(isSafePublicUrl('file:///etc/passwd').ok, false);
    assert.equal(isSafePublicUrl('javascript:alert(1)').ok, false);
  });
});

describe('Agent Context Engineering Utilities', () => {
  it('compresses older conversation turns into a recap while preserving recent turns', () => {
    const history = Array.from({ length: 10 }, (_, i) => ({
      role: (i % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
      content: `Turn ${i + 1} message`,
    }));
    const compressed = compressConversationHistory(history, 4, 200);
    assert.equal(compressed.length, 5);
    assert.match(compressed[0].content, /\[EARLIER CONVERSATION SUMMARY\]/);
    assert.equal(compressed[4].content, 'Turn 10 message');
  });

  it('extracts verified HTML IDs, CSS variables, and flags missing DOM IDs', () => {
    const facts = buildVerifiedWorkspaceFacts({
      html: '<div id="app"></div><canvas id="game"></canvas>',
      css: ':root { --bg: #000; --accent: #f00; }',
      js: 'const g = document.getElementById("game"); const b = document.getElementById("autoBtn");',
    });
    assert.match(facts, /#app/);
    assert.match(facts, /#game/);
    assert.match(facts, /--bg/);
    assert.match(facts, /Missing in index\.html: #autoBtn/);
  });

  it('routes lightweight chat turns to DEEPSEEK_FAST_MODEL when configured unless explicitly overridden', () => {
    const prev = process.env.DEEPSEEK_FAST_MODEL;
    try {
      process.env.DEEPSEEK_FAST_MODEL = 'deepseek-fast';
      assert.equal(resolveAgentModelName('deepseek-chat', 'chat'), 'deepseek-fast');
      assert.equal(resolveAgentModelName('deepseek-chat', 'chat', 'auto'), 'deepseek-fast');
      assert.equal(resolveAgentModelName('deepseek-chat', 'chat', 'deepseek-reasoner'), 'deepseek-reasoner');
      assert.equal(resolveAgentModelName('deepseek-chat', 'build'), 'deepseek-chat');
    } finally {
      if (prev === undefined) delete process.env.DEEPSEEK_FAST_MODEL;
      else process.env.DEEPSEEK_FAST_MODEL = prev;
    }
  });

  it('validates official public DeepSeek V4 models, removes Server Default, and resolves API config', () => {
    assert.equal(DEEPSEEK_MODELS.some((m) => (m.id as string) === 'auto'), false);
    assert.equal(normalizeDeepSeekModelId('deepseek-flash'), 'deepseek-flash');
    assert.equal(normalizeDeepSeekModelId('deepseek-flash:thinking'), 'deepseek-flash:thinking');
    assert.equal(normalizeDeepSeekModelId('deepseek-v4-pro'), 'deepseek-v4-pro');
    assert.equal(normalizeDeepSeekModelId('deepseek-v4-pro:thinking'), 'deepseek-v4-pro:thinking');
    // Smooth migration of legacy saved preferences
    assert.equal(normalizeDeepSeekModelId('auto'), 'deepseek-flash');
    assert.equal(normalizeDeepSeekModelId('deepseek-chat'), 'deepseek-flash');
    assert.equal(normalizeDeepSeekModelId('deepseek-reasoner'), 'deepseek-v4-pro:thinking');
    assert.equal(normalizeDeepSeekModelId('unknown-model'), 'deepseek-flash');

    assert.equal(parseExplicitDeepSeekModel('deepseek-flash'), 'deepseek-flash');
    assert.equal(parseExplicitDeepSeekModel('deepseek-v4-pro:thinking'), 'deepseek-v4-pro:thinking');
    assert.equal(parseExplicitDeepSeekModel('auto'), undefined);
    assert.equal(parseExplicitDeepSeekModel('gpt-4o'), undefined);

    assert.deepEqual(resolveDeepSeekApiConfig('deepseek-flash'), {
      apiModel: 'deepseek-flash',
      thinking: 'disabled',
      reasoningEffort: 'none',
    });
    assert.deepEqual(resolveDeepSeekApiConfig('deepseek-flash:thinking'), {
      apiModel: 'deepseek-flash',
      thinking: 'enabled',
      reasoningEffort: 'high',
    });
    assert.deepEqual(resolveDeepSeekApiConfig('deepseek-v4-pro:thinking'), {
      apiModel: 'deepseek-v4-pro',
      thinking: 'enabled',
      reasoningEffort: 'max',
    });
  });
});

describe('Code Studio Diff & Intent Classification', () => {
  it('computes compact line-level diffs accurately', () => {
    const diff = buildCompactDiff(
      'script.js',
      'const a = 1;\nconst speed = 4;\nconst b = 2;',
      'const a = 1;\nconst speed = 8;\nconst boost = true;\nconst b = 2;',
      'js'
    );
    assert.equal(diff.removed, 1);
    assert.equal(diff.added, 2);
    assert.ok(diff.lines.includes('- const speed = 4;'));
    assert.ok(diff.lines.includes('+ const speed = 8;'));
    assert.ok(diff.lines.includes('+ const boost = true;'));
  });

  it('keeps pure questions in chat mode and does not hijack unrelated edits on stale errors', () => {
    assert.equal(classifyTask({ prompt: 'What does this game loop do?' }, true, true), 'chat');
    assert.equal(classifyTask({ prompt: 'Change the background color to navy' }, true, true), 'edit');
    assert.equal(classifyTask({ prompt: 'Fix the crash when clicking start' }, true, true), 'debug');
    assert.equal(classifyTask({ prompt: 'Build a Pong game', mode: 'build' }, true, true), 'build');
  });

  it('points AI auth/config errors to Supabase Edge Function instead of .env DEEPSEEK_API_KEY', () => {
    const msg = formatFriendlyAiError('401 unauthorized from edge function');
    assert.match(msg, /Supabase Edge Function/i);
    assert.doesNotMatch(msg, /\.env/);
  });

  it('detects meaningful Studio draft content across title, writing, and Code Studio files', () => {
    assert.equal(
      hasDraftContent({ title: '', content: '', studioFiles: { html: '', css: '', js: '' } }),
      false
    );
    assert.equal(
      hasDraftContent({ title: 'Draft Title', content: '', studioFiles: { html: '', css: '', js: '' } }),
      true
    );
    assert.equal(
      hasDraftContent({ title: '', content: '', studioFiles: { html: '<canvas></canvas>', css: '', js: '' } }),
      true
    );
  });

  it('resolves Nuri (with Nurif alias) & Rafi mascot IDs/moods, injects runtime, and teaches agents about both', () => {
    assert.equal(resolveMascotId('Nuri'), 'nuri');
    assert.equal(resolveMascotId('Nurif'), 'nuri');
    assert.equal(resolveMascotId('noor'), 'nuri');
    assert.equal(resolveMascotId('Rafi'), 'rafi');
    assert.equal(resolveMascotId('rafiq'), 'rafi');
    assert.equal(resolveMascotMood('salam'), 'wave');
    assert.equal(resolveMascotMood('correct'), 'celebrate');
    assert.equal(resolveMascotMood('wrong'), 'encourage');

    const nuriSvg = renderMascotSvg('nuri', 'celebrate', { size: 80 });
    const rafiSvg = renderMascotSvg('rafi', 'wave', { size: 80 });
    assert.match(nuriSvg, /Nuri the Lantern Bot/);
    assert.match(rafiSvg, /Rafi the Pocket Study Bot/);

    const compiled = compileProjectToHtml(STARTER_TEMPLATES.kidsQuiz.files, {
      title: 'Nuri & Rafi Quiz',
    });
    assert.match(compiled, /window\.CompanionMascots=/);
    const extracted = extractProjectFromHtml(compiled);
    assert.doesNotMatch(extracted.js, /window\.CompanionMascots=/);
    assert.match(extracted.js, /window\.CompanionMascots\.mount/);

    // Verify Code Studio Agent understands both Nuri and Rafi in ALL modes (including chat & build)
    const chatPrompt = buildSystemPrompt('chat', false);
    const buildPrompt = buildSystemPrompt('build', false);
    assert.match(chatPrompt, /Nuri/);
    assert.match(chatPrompt, /Rafi/);
    assert.match(buildPrompt, /window\.CompanionMascots/);
    assert.match(buildMascotAgentBrief('markdown'), /:::nuri\[wave\]/);
    assert.match(buildMascotAgentBrief('markdown'), /:::rafi\[celebrate\]/);
  });
});
