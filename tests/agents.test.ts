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
import {
  findPromptMatchingLines,
  formatSelectedElementContext,
  sanitizeSelectedElement,
} from '../server/services/editContextHelper.ts';
import { applyDraftEdit } from '../server/services/writeAgent.ts';
import {
  generatePptxBuffer,
  sanitizeDeckPayload,
  toSafePptxFilename,
} from '../server/services/pptxExporter.ts';
import {
  applyStudioToolCalls,
  findClosestSnippetInFile,
} from '../src/utils/studioTools.ts';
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
  CAMBRIDGE_ENGLISH,
  CAMBRIDGE_MATH,
  CAMBRIDGE_SCIENCE,
  COMPANION_THEMES,
  DAILY_DUAS,
  FIVE_PILLARS,
  HIJAIYAH_LETTERS,
  WORLD_GEOGRAPHY,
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

  it('bundles valid CompanionKit runtime across Cambridge/general subjects, templates, and optional Arabic/Islamic packs', () => {
    assert.ok(CAMBRIDGE_ENGLISH.length >= 10);
    assert.ok(CAMBRIDGE_SCIENCE.length >= 10);
    assert.ok(CAMBRIDGE_MATH.length >= 8);
    assert.ok(WORLD_GEOGRAPHY.length >= 8);
    assert.equal(HIJAIYAH_LETTERS.length, 28);
    assert.equal(HIJAIYAH_LETTERS[0].char, 'ا');
    assert.equal(HIJAIYAH_LETTERS[27].char, 'ي');
    assert.equal(FIVE_PILLARS.length, 5);
    assert.equal(WUDU_STEPS.length, 8);
    assert.ok(DAILY_DUAS.length >= 8);
    assert.ok(ADAB_MANNERS.length >= 8);
    assert.equal(Object.keys(COMPANION_THEMES).length, 12);
    assert.ok(COMPANION_THEMES['slate-pro']);
    assert.ok(COMPANION_THEMES['solid-obsidian']);
    assert.ok(COMPANION_THEMES['arcade-midnight']);

    // Verify generated browser runtime script compiles cleanly & makeMathQuiz produces valid questions
    const runtimeMarkup = buildCompanionKitRuntimeScript();
    const scriptMatch = runtimeMarkup.match(/<script[^>]*>([\s\S]*?)<\/script>/);
    assert.ok(scriptMatch && scriptMatch[1]);
    const sandbox: Record<string, unknown> = {
      window: {} as Record<string, unknown>,
      document: {
        documentElement: { style: { setProperty: () => {} } },
        body: null,
      },
    };
    (sandbox.window as Record<string, unknown>).addEventListener = () => {};
    vm.runInNewContext(scriptMatch[1], sandbox, { filename: 'companionKit.js' });
    const kit = (sandbox.window as { CompanionKit?: { data: { makeMathQuiz: (o: Record<string, unknown>) => Array<{ prompt: string; answer: number; choices: number[] }>; science: () => unknown[]; english: () => unknown[] } } }).CompanionKit;
    assert.ok(kit);
    assert.ok(kit.data.science().length >= 10);
    assert.ok(kit.data.english().length >= 10);
    const quiz = kit.data.makeMathQuiz({ stage: 4, topic: 'multiply', count: 5 });
    assert.equal(quiz.length, 5);
    for (const q of quiz) {
      assert.equal(q.choices.length, 4);
      assert.ok(q.choices.includes(q.answer));
    }

    // Verify auto-injection of BOTH CompanionKit & CompanionMascots and spotless extraction back
    const compiled = compileProjectToHtml(
      {
        html: '<canvas id="game"></canvas>',
        css: '#game { margin: 0 auto; }',
        js: 'CompanionKit.theme.apply("slate-pro");\nCompanionKit.ui.showStart({ title: "Cambridge Science", mascot: false });',
      },
      { title: 'Cambridge Science' }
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
      assert.match(prompt, /slate-pro/);
      assert.match(prompt, /makeMathQuiz/);
    }
  });

  it('applies quote/semicolon/blank-line tolerant and anchor-bounded surgical updates plus closest-snippet hints', () => {
    const js = [
      'function jump() {',
      "  const label = 'New quest! Let\\'s go!';",
      '',
      '  player.vy = -12;',
      '  return label;',
      '}',
    ].join('\n');

    // Quote style + missing blank line + missing trailing semicolon drift
    const tolerant = applyStudioToolCalls(
      { html: '', css: '', js },
      [
        {
          tool: 'update',
          file: 'js',
          target: 'const label = "New quest! Let\\\'s go!"\nplayer.vy = -12',
          replacement: '  const label = "Ready to learn!";\n  player.vy = -16;',
        },
      ]
    );
    assert.equal(tolerant.appliedCount, 1);
    assert.match(tolerant.files.js, /Ready to learn!/);
    assert.match(tolerant.files.js, /player\.vy = -16;/);

    // Anchor-bounded block match (1 inner line slightly varied, unique first+last anchors)
    const anchored = applyStudioToolCalls(
      {
        html: '',
        css: '',
        js: [
          'function configureHud(score) {',
          '  const badge = document.getElementById("scoreBadge");',
          '  badge.textContent = "Score: " + score;',
          '  badge.style.color = "#ffffff";',
          '  return badge;',
          '}',
        ].join('\n'),
      },
      [
        {
          tool: 'update',
          file: 'js',
          target: [
            'function configureHud(score) {',
            '  const badge = document.getElementById("scoreBadge");',
            '  badge.textContent = "Score: " + score;',
            '  return badge;',
            '}',
          ].join('\n'),
          replacement: [
            'function configureHud(score) {',
            '  const badge = document.getElementById("scoreBadge");',
            '  badge.textContent = `Points: ${score}`;',
            '  return badge;',
            '}',
          ].join('\n'),
        },
      ]
    );
    assert.equal(anchored.appliedCount, 1);
    assert.match(anchored.files.js, /Points: \$\{score\}/);

    // Closest snippet helper returns exact surrounding lines for retry guidance
    const closest = findClosestSnippetInFile(js, 'player.vy = -999;\nreturn label;', 2);
    assert.ok(closest);
    assert.match(closest.snippet, /player\.vy = -12;/);
  });

  it('locates exact code lines for clicked preview elements & prompt quotes and compiles valid inspect bridge', () => {
    const files = {
      html: '<header id="topBar"><button id="startBtn" class="primary">Play Now</button></header>',
      css: '#startBtn { background: #2563eb; color: #fff; }\n.primary { border-radius: 8px; }',
      js: 'const startBtn = document.getElementById("startBtn");\nCompanionMascots.mount(el, "rafi", { greeting: "New quest! Let\'s go!" });',
    };

    const el = sanitizeSelectedElement({
      tag: 'button',
      id: 'startBtn',
      classes: ['primary'],
      selector: '#startBtn',
      text: 'Play Now',
      isMascot: false,
      isCompanionKit: false,
    });
    assert.ok(el);
    assert.equal(classifyTask({ prompt: 'what color is this?', selectedElement: el }, true, false), 'edit');

    const elContext = formatSelectedElementContext(el, files);
    assert.match(elContext, /SELECTED PREVIEW ELEMENT/);
    assert.match(elContext, /#startBtn \{ background: #2563eb/);
    assert.match(elContext, /getElementById\("startBtn"\)/);

    const promptHits = findPromptMatchingLines('Change "New quest! Let\'s go!" to "Welcome!"', files);
    assert.match(promptHits, /New quest! Let's go!/);
    assert.match(promptHits, /script\.js/);

    // Verify INSPECT_BRIDGE_SCRIPT compiles cleanly in V8 and strips cleanly on extractProjectFromHtml
    const studioHtml = compileProjectToHtml(files, {
      title: 'Inspect Test',
      withConsoleBridge: true,
    });
    assert.match(studioHtml, /companion:inspect-mode/);
    const runtimeScripts = Array.from(
      studioHtml.matchAll(/<script data-companion-runtime="1">([\s\S]*?)<\/script>/g),
      (m) => m[1]
    );
    const inspectCode = runtimeScripts.find((code) => code.includes('companion:inspect-mode'));
    assert.ok(inspectCode);
    assert.doesNotThrow(() => new vm.Script(inspectCode, { filename: 'inspectBridge.js' }));

    const extracted = extractProjectFromHtml(studioHtml);
    assert.doesNotMatch(extracted.js, /companion:inspect-mode/);
    assert.match(extracted.js, /getElementById\("startBtn"\)/);
  });

  it('validates deck payloads, generates real PPTX ZIP buffers, and runs CompanionKit deck/worksheet/assets modules', async () => {
    // Filename sanitization blocks path traversal and unsafe header chars
    assert.equal(toSafePptxFilename('../../../etc/passwd'), 'etc-passwd.pptx');
    assert.equal(toSafePptxFilename('Cambridge Stage 6: Forces & Motion!'), 'cambridge-stage-6-forces-motion.pptx');
    assert.equal(toSafePptxFilename('   '), 'presentation.pptx');

    // Payload sanitizer rejects empty decks and normalizes valid slides
    assert.equal(sanitizeDeckPayload({ title: 'Empty', slides: [] }), null);
    assert.equal(sanitizeDeckPayload(null), null);

    const validDeck = sanitizeDeckPayload({
      title: 'Cambridge Primary Science: States of Matter',
      subtitle: 'Stage 5 Interactive Classroom Deck',
      author: 'Dr. Amina',
      theme: 'slate-pro',
      slides: [
        { layout: 'title', kicker: 'UNIT 3', title: 'States of Matter', subtitle: 'Solids, Liquids & Gases' },
        { layout: 'bullets', title: 'Key Properties', bullets: ['Solids keep a fixed shape', 'Liquids flow to fit containers', 'Gases expand to fill space'], notes: 'Ask students for classroom examples.' },
        { layout: 'two-column', title: 'Heating vs Cooling', leftTitle: 'Heating', leftItems: ['Melting', 'Evaporation'], rightTitle: 'Cooling', rightItems: ['Freezing', 'Condensation'] },
        { layout: 'stats', title: 'Water Benchmarks', stats: [{ value: '0°C', label: 'Freezing Point' }, { value: '100°C', label: 'Boiling Point' }] },
        { layout: 'table', title: 'Comparison', headers: ['State', 'Shape', 'Volume'], rows: [['Solid', 'Fixed', 'Fixed'], ['Liquid', 'Variable', 'Fixed']] },
        { layout: 'quote', quote: 'Observation is the first step of every great experiment.', attribution: 'Science Lab Guide' },
        { layout: 'quiz', title: 'Quick Check', question: 'At what temperature does pure water boil at sea level?', choices: ['50°C', '80°C', '100°C', '120°C'], answerIndex: 2, explanation: 'Pure water boils at 100°C at standard atmospheric pressure.' },
        { layout: 'summary', title: 'Lesson Recap', bullets: ['Matter exists in three main states', 'Heat energy drives state changes'] },
      ],
    });
    assert.ok(validDeck);
    assert.equal(validDeck.slides.length, 8);
    assert.equal(validDeck.theme, 'slate-pro');

    const pptx = await generatePptxBuffer(validDeck);
    assert.equal(pptx.filename, 'cambridge-primary-science-states-of-matter.pptx');
    assert.ok(Buffer.isBuffer(pptx.buffer));
    assert.ok(pptx.buffer.length > 5000);
    // Valid OOXML .pptx is a ZIP archive starting with 'PK' (0x50, 0x4B)
    assert.equal(pptx.buffer[0], 0x50);
    assert.equal(pptx.buffer[1], 0x4b);

    // Verify CompanionKit.deck, CompanionKit.worksheet, and CompanionKit.assets compile & run in V8
    const runtimeMarkup = buildCompanionKitRuntimeScript();
    const scriptMatch = runtimeMarkup.match(/<script[^>]*>([\s\S]*?)<\/script>/);
    assert.ok(scriptMatch && scriptMatch[1]);
    const sandbox: Record<string, unknown> = {
      window: { addEventListener: () => {} } as Record<string, unknown>,
      document: {
        documentElement: { style: { setProperty: () => {} } },
        body: null,
      },
    };
    vm.runInNewContext(scriptMatch[1], sandbox, { filename: 'companionKitFull.js' });
    const kit = (sandbox.window as {
      CompanionKit?: {
        deck?: { mount: (...args: unknown[]) => unknown };
        worksheet?: { mount: (...args: unknown[]) => unknown };
        assets?: {
          icon: (name: string, opts?: Record<string, unknown>) => string;
          list: () => string[];
          drawBackdrop: (...args: unknown[]) => void;
          drawSprite: (...args: unknown[]) => void;
        };
      };
    }).CompanionKit;
    assert.ok(kit?.deck && typeof kit.deck.mount === 'function');
    assert.ok(kit?.worksheet && typeof kit.worksheet.mount === 'function');
    assert.ok(kit?.assets && typeof kit.assets.icon === 'function');
    assert.ok(kit.assets.list().length >= 20);
    const flaskSvg = kit.assets.icon('flask', { size: 28, color: '#2563eb' });
    assert.match(flaskSvg, /^<svg[^>]+viewBox="0 0 24 24"/);

    // Verify new Slide Deck and Printable Worksheet starter templates compile & extract cleanly
    for (const tpl of [STARTER_TEMPLATES.slideDeck, STARTER_TEMPLATES.worksheet]) {
      const compiled = compileProjectToHtml(tpl.files, { title: tpl.label });
      assert.match(compiled, /window\.CompanionKit=/);
      const extracted = extractProjectFromHtml(compiled);
      assert.doesNotMatch(extracted.js, /window\.CompanionKit=/);
      assert.ok(extracted.js.includes('CompanionKit.deck.mount') || extracted.js.includes('CompanionKit.worksheet.mount'));
    }

    // Verify system prompt teaches CompanionKit.deck, CompanionKit.worksheet, and CompanionKit.assets
    const buildPrompt = buildSystemPrompt('build', false);
    assert.match(buildPrompt, /CompanionKit\.deck\.mount/);
    assert.match(buildPrompt, /CompanionKit\.worksheet\.mount/);
    assert.match(buildPrompt, /CompanionKit\.assets/);
  });
});
