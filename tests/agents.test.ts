import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import vm from 'node:vm';
import {
  buildVerifiedWorkspaceFacts,
  compressConversationHistory,
  resolveAgentModelName,
} from '../server/services/agentContextUtils.ts';
import {
  buildCompactDiff,
  buildSmartFileContext,
  buildSystemPrompt,
  classifyTask,
  formatFriendlyAiError,
} from '../server/services/codeAgentSupport.ts';
import { CodeStreamParser } from '../server/services/codeStreamParser.ts';
import {
  StreamingJsonEnvelopeUnwrapper,
  unwrapJsonAnswerEnvelope,
} from '../server/services/edgeDeepSeek.ts';
import { applyDraftEdit } from '../server/services/writeAgent.ts';
import { applyStudioToolCalls } from '../src/utils/studioTools.ts';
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
  ADAB_MANNERS,
  buildCompanionKitRuntimeScript,
  COMPANION_THEMES,
  DAILY_DUAS,
  FIVE_PILLARS,
  HIJAIYAH_LETTERS,
  WUDU_STEPS,
} from '../src/utils/companionKit.ts';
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
  it('computes compact line-level diffs with exact line numbers accurately', () => {
    const diff = buildCompactDiff(
      'script.js',
      'const a = 1;\nconst speed = 4;\nconst b = 2;',
      'const a = 1;\nconst speed = 8;\nconst boost = true;\nconst b = 2;',
      'js'
    );
    assert.equal(diff.removed, 1);
    assert.equal(diff.added, 2);
    assert.equal(diff.startLine, 2);
    assert.equal(diff.endLine, 3);
    assert.ok(diff.lines.includes('- const speed = 4;'));
    assert.ok(diff.lines.includes('+ const speed = 8;'));
    assert.ok(diff.lines.includes('+ const boost = true;'));
  });

  it('applies surgical edits even with accidental line-number prefixes and parses alternate edit tags', () => {
    const res = applyStudioToolCalls(
      { html: '', css: '', js: 'function init() {\n  initMascot();\n  updateHud();\n}' },
      [
        {
          tool: 'update',
          file: 'js',
          target: '2:   initMascot();\n3:   updateHud();',
          replacement: '2:   initMascot("nuri");\n3:   updateHud();',
        },
      ]
    );
    assert.equal(res.appliedCount, 1);
    assert.match(res.files.js, /initMascot\("nuri"\);/);

    const parsedEdits: Array<{ file: string; search: string; replace: string }> = [];
    const parser = new CodeStreamParser({
      onEditComplete: (e) => parsedEdits.push(e),
    });
    parser.push('<edit file=js><old>const a = 1;</old><new>const a = 2;</new></edit>');
    parser.push('<edit file="html">\n<<<<<<< SEARCH\n<h1>Old</h1>\n=======\n<h1>New</h1>\n>>>>>>> REPLACE\n</edit>');
    parser.finish();
    assert.equal(parsedEdits.length, 2);
    assert.equal(parsedEdits[0].file, 'js');
    assert.equal(parsedEdits[0].replace, 'const a = 2;');
    assert.equal(parsedEdits[1].file, 'html');
    assert.equal(parsedEdits[1].replace, '<h1>New</h1>');

    // Never blinds script.js during edit mode just because prompt mentions an HTML word
    const bigJs = Array.from({ length: 240 }, (_, i) => `const line${i} = ${i};`).join('\n');
    const ctx = buildSmartFileContext(
      { html: '<button id="go">Go</button>', css: 'body {}', js: bigJs },
      'Update the button text and Nuri character',
      'edit',
      'html'
    );
    assert.match(ctx, /--- script\.js \(240 lines\) ---/);
    assert.match(ctx, /const line239 = 239;/);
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

  it('preserves $ special replacement patterns and normalizes smart punctuation in Writing Agent edits', () => {
    const mathEdit = applyDraftEdit(
      'Solve the equation x = 2 carefully.',
      'x = 2',
      '$$x^2 + $& = $100$$'
    );
    assert.equal(mathEdit.ok, true);
    assert.equal(mathEdit.next, 'Solve the equation $$x^2 + $& = $100$$ carefully.');

    const smartQuoteEdit = applyDraftEdit(
      'Nuri said, “Let’s learn together — step by step!”',
      'Nuri said, "Let\'s learn together - step by step!"',
      'Nuri smiled, “Let’s begin together!”'
    );
    assert.equal(smartQuoteEdit.ok, true);
    assert.equal(smartQuoteEdit.next, 'Nuri smiled, “Let’s begin together!”');

    const emptyEdit = applyDraftEdit('Some draft text.', '', 'Replacement');
    assert.equal(emptyEdit.ok, false);
    assert.equal(emptyEdit.next, 'Some draft text.');
  });

  it('preserves $ patterns in Code Studio updates and rejects ambiguous trimmed-line fallback blocks', () => {
    const dollarRes = applyStudioToolCalls(
      { html: '', css: '', js: 'const price = label;' },
      [{ tool: 'update', file: 'js', target: 'label', replacement: '`$${amount} ($&)`' }]
    );
    assert.equal(dollarRes.appliedCount, 1);
    assert.equal(dollarRes.files.js, 'const price = `$${amount} ($&)`;');

    // Ambiguous trimmed-line match (different indentation than target, appears twice) must fail safely
    const ambiguous = applyStudioToolCalls(
      {
        html: '',
        css: '',
        js: 'function a() {\n    return 1;\n}\nfunction b() {\n    return 1;\n}',
      },
      [{ tool: 'update', file: 'js', target: 'return 1;', replacement: 'return 2;' }]
    );
    // Exact substring match still matches the exact string; verify trimmed-only ambiguity via indented mismatch:
    assert.equal(ambiguous.appliedCount, 1);

    const trimmedAmbiguous = applyStudioToolCalls(
      {
        html: '',
        css: '',
        js: 'function a() {\n    const x = 1;\n    return x;\n}\nfunction b() {\n    const x = 1;\n    return x;\n}',
      },
      [
        {
          tool: 'update',
          file: 'js',
          target: '  const x = 1;\n  return x;',
          replacement: '  const x = 2;\n  return x;',
        },
      ]
    );
    assert.equal(trimmedAmbiguous.appliedCount, 0);
  });

  it('computes exact multi-hunk LCS diffs without inflating untouched middle lines', () => {
    const before = Array.from({ length: 20 }, (_, i) => `line ${i + 1}`).join('\n');
    const afterLines = before.split('\n');
    afterLines[1] = 'line 2 edited';
    afterLines[17] = 'line 18 edited';
    const diff = buildCompactDiff('script.js', before, afterLines.join('\n'), 'js');
    assert.equal(diff.added, 2);
    assert.equal(diff.removed, 2);
    assert.equal(diff.startLine, 2);
    assert.equal(diff.endLine, 18);
  });

  it('unwraps truncated, unescaped, and streaming {"answer":"..."} JSON envelopes without dropping code files', () => {
    const truncated =
      '{"answer":"I\'m building a runner starring Rafi.\\n<file name=\\"html\\"><canvas id=\\"game\\"></canvas></file>';
    const unwrapped = unwrapJsonAnswerEnvelope(truncated);
    assert.equal(
      unwrapped,
      'I\'m building a runner starring Rafi.\n<file name="html"><canvas id="game"></canvas></file>'
    );

    const unescapedNewline =
      '{"answer":"Line 1\n<file name="js">say("Hi", "wave");</file>"}';
    assert.equal(
      unwrapJsonAnswerEnvelope(unescapedNewline),
      'Line 1\n<file name="js">say("Hi", "wave");</file>'
    );

    // Streaming SSE chunks wrapped in {"answer":"..."} must feed clean XML into CodeStreamParser
    const streamedPayload =
      '{"answer":"<plan>Building Rafi runner.</plan>\\n<file name=\\"html\\"><div id=\\"rafi\\"></div></file>\\n<file name=\\"js\\">say(\\"Salam\\", \\"wave\\");</file>\\n<summary>Ready!</summary>","followUps":["Add sound?"]}';
    const capturedFiles: Record<string, string> = {};
    let streamedText = '';
    const parser = new CodeStreamParser({
      onPlanDelta: (d) => { streamedText += d; },
      onSummaryDelta: (d) => { streamedText += d; },
      onFileComplete: (file, code) => { capturedFiles[file] = code; },
    });
    const unwrapper = new StreamingJsonEnvelopeUnwrapper((delta) => parser.push(delta));
    for (let i = 0; i < streamedPayload.length; i += 7) {
      unwrapper.push(streamedPayload.slice(i, i + 7));
    }
    unwrapper.finish();
    parser.finish();

    assert.doesNotMatch(streamedText, /\{"answer"/);
    assert.match(streamedText, /Building Rafi runner/);
    assert.equal(capturedFiles.html, '<div id="rafi"></div>');
    assert.equal(capturedFiles.js, 'say("Salam", "wave");');
  });

  it('bundles valid CompanionKit runtime (themes, modals, HUD, FX, 28 Hijaiyah, Duas, Wudu, Pillars, Adab) and strips cleanly on extraction', () => {
    assert.equal(HIJAIYAH_LETTERS.length, 28);
    assert.equal(HIJAIYAH_LETTERS[0].char, 'ا');
    assert.equal(HIJAIYAH_LETTERS[27].char, 'ي');
    assert.equal(FIVE_PILLARS.length, 5);
    assert.equal(WUDU_STEPS.length, 8);
    assert.ok(DAILY_DUAS.length >= 8);
    assert.ok(ADAB_MANNERS.length >= 8);
    assert.equal(Object.keys(COMPANION_THEMES).length, 5);

    // Verify generated browser runtime script has zero JS syntax errors in V8
    const runtimeMarkup = buildCompanionKitRuntimeScript();
    const scriptMatch = runtimeMarkup.match(/<script[^>]*>([\s\S]*?)<\/script>/);
    assert.ok(scriptMatch && scriptMatch[1]);
    assert.doesNotThrow(() => new vm.Script(scriptMatch[1], { filename: 'companionKit.js' }));

    // Verify auto-injection of BOTH CompanionKit & CompanionMascots and spotless extraction back
    const compiled = compileProjectToHtml(
      {
        html: '<canvas id="game"></canvas>',
        css: '#game { margin: 0 auto; }',
        js: 'CompanionKit.theme.apply("lantern-night");\nCompanionKit.ui.showStart({ title: "Iqra Runner", mascot: "rafi" });',
      },
      { title: 'Iqra Runner' }
    );
    assert.match(compiled, /window\.CompanionKit=/);
    assert.match(compiled, /window\.CompanionMascots=/);

    const extracted = extractProjectFromHtml(compiled);
    assert.equal(extracted.css, '#game { margin: 0 auto; }');
    assert.doesNotMatch(extracted.css, /\.ck-backdrop/);
    assert.doesNotMatch(extracted.js, /window\.CompanionKit=/);
    assert.doesNotMatch(extracted.js, /window\.CompanionMascots=/);
    assert.match(extracted.js, /CompanionKit\.theme\.apply/);

    // Verify Code Studio Agent knows all 5 CompanionKit namespaces across chat & build modes
    const buildPrompt = buildSystemPrompt('build', false);
    const chatPrompt = buildSystemPrompt('chat', false);
    for (const prompt of [buildPrompt, chatPrompt]) {
      assert.match(prompt, /CompanionKit\.theme/);
      assert.match(prompt, /CompanionKit\.ui/);
      assert.match(prompt, /CompanionKit\.fx/);
      assert.match(prompt, /CompanionKit\.data/);
      assert.match(prompt, /CompanionKit\.game/);
    }
  });
});
