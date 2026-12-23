import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import vm from 'node:vm';
import {
  buildSystemPrompt,
  classifyTask,
  formatFriendlyAiError,
} from '../server/services/codeAgentSupport.ts';
import { CodeStreamParser } from '../server/services/codeStreamParser.ts';
import { generatePdfBuffer } from '../server/services/pdfExporter.ts';
import { generatePptxBuffer, sanitizeDeckPayload } from '../server/services/pptxExporter.ts';
import {
  compileProjectToHtml,
  extractProjectFromHtml,
  STARTER_TEMPLATES,
} from '../src/utils/codeCompiler.ts';
import {
  buildCompanionKitRuntimeScript,
  COMPANION_SCENES,
  COMPANION_THEMES,
} from '../src/utils/companionKit.ts';
import { applySceneThemeToProject } from '../src/utils/companionScenes.ts';
import { diagnoseStudioProject } from '../src/utils/studioDiagnostics.ts';
import { normalizeStudioFileKey } from '../src/utils/studioTools.ts';

function checkJsSyntaxWithVm(js: string): { message: string; line: number; column?: number } | null {
  try {
    new vm.Script(js, { filename: 'script.js' });
    return null;
  } catch (err) {
    const e = err as Error;
    const m = (e.stack || '').match(/script\.js:(\d+)/);
    return {
      message: e.message || 'SyntaxError',
      line: m ? Number(m[1]) : 1,
    };
  }
}

describe('Studio Agent, Diagnostics, Compiler, SDK & Template Reliability (10 Fixes)', () => {
  it('routes fresh deliverable creation requests to build mode even when an unrelated workspace is open', () => {
    assert.equal(
      classifyTask({ prompt: 'Create a Cambridge Stage 6 Science slide deck on Photosynthesis' }, true, false),
      'build'
    );
    assert.equal(
      classifyTask({ prompt: 'Make a printable fractions worksheet with answer key' }, true, false),
      'build'
    );
    assert.equal(
      classifyTask({ prompt: 'Build a space invaders arcade game from scratch' }, true, false),
      'build'
    );

    // References to the existing project stay in surgical edit mode
    assert.equal(
      classifyTask({ prompt: 'Update the worksheet title to Grade 5 Math' }, true, false),
      'edit'
    );
    assert.equal(
      classifyTask({ prompt: 'Make this game faster and add a pause button' }, true, false),
      'edit'
    );
    assert.equal(
      classifyTask({ prompt: 'Add a new slide to the existing presentation' }, true, false),
      'edit'
    );
  });

  it('recognizes html5/mjs fences and reports exact open-block hints for seamless continuation', () => {
    assert.equal(normalizeStudioFileKey('html5'), 'html');
    assert.equal(normalizeStudioFileKey('mjs'), 'js');

    const captured: Record<string, string> = {};
    const parser = new CodeStreamParser({
      onFileComplete: (file, code) => {
        captured[file] = code;
      },
    });
    parser.push('```html5\n<div id="root"></div>\n```\n');
    parser.push('<file name="js">\nfunction step() {\n  const x = 1;\n');
    assert.equal(parser.isInsideOpenBlock(), true);
    const hint = parser.getOpenBlockHint();
    assert.ok(hint);
    assert.match(hint, /<file name="js">/);
    assert.match(hint, /lines written so far/);

    parser.push('  return x + 1;\n}\n</file>');
    parser.finish();
    assert.equal(parser.isInsideOpenBlock(), false);
    assert.equal(captured.html, '<div id="root"></div>');
    assert.match(captured.js, /return x \+ 1;/);
  });

  it('skips commented-out and null-guarded DOM IDs while catching missing CompanionKit mount IDs', () => {
    const cleanReport = diagnoseStudioProject(
      {
        html: '<div id="app"></div><div id="deckRoot"></div>',
        css: '#app { color: #111; }',
        js: [
          '// const oldBtn = document.getElementById("ghostCommentBtn");',
          '/* document.getElementById("blockCommentBtn").click(); */',
          'document.getElementById("optionalEl")?.classList.add("on");',
          'if (document.getElementById("guardedEl")) { console.log("ok"); }',
          'const app = document.getElementById("app");',
          'CompanionKit.deck.mount("deckRoot", { title: "Demo", slides: [{ layout: "title", title: "Demo" }] });',
        ].join('\n'),
      },
      { checkJsSyntax: checkJsSyntaxWithVm }
    );
    assert.equal(cleanReport.ok, true);
    assert.equal(cleanReport.errors.length, 0);

    const brokenMountReport = diagnoseStudioProject(
      {
        html: '<div id="app"></div>',
        css: '',
        js: 'CompanionKit.deck.mount("missingDeckRoot", { title: "Demo", slides: [] });',
      },
      { checkJsSyntax: checkJsSyntaxWithVm }
    );
    assert.equal(brokenMountReport.ok, false);
    assert.ok(
      brokenMountReport.diagnostics.some(
        (d) => d.code === 'DOM_MISSING_ID' && d.message.includes('#missingDeckRoot')
      )
    );
  });

  it('formats model-not-found errors with current DeepSeek Flash and DeepSeek V4 Pro model names', () => {
    const msg = formatFriendlyAiError('model_not_found: invalid model', 'deepseek-unknown');
    assert.match(msg, /DeepSeek Flash/);
    assert.match(msg, /DeepSeek V4 Pro/);
    assert.doesNotMatch(msg, /V3\.2|DeepSeek R1/);
  });

  it('always injects SANDBOX_RUNTIME_SHIM in published bundles and strips it cleanly on extraction', () => {
    const project = {
      html: '<canvas id="stage"></canvas>',
      css: 'canvas { display: block; }',
      js: 'localStorage.setItem("best", "10");',
    };
    const published = compileProjectToHtml(project, {
      title: 'Published Game',
      withConsoleBridge: false,
    });
    assert.match(published, /AudioContext/);
    assert.match(published, /localStorage/);
    assert.doesNotMatch(published, /studio-error/);

    const extracted = extractProjectFromHtml(published);
    assert.equal(extracted.html, project.html);
    assert.equal(extracted.css, project.css);
    assert.equal(extracted.js, project.js);
  });

  it('verifies all 5 starter templates pass static diagnostics, JS syntax check, and clean compile/extract', () => {
    for (const [key, tpl] of Object.entries(STARTER_TEMPLATES)) {
      const report = diagnoseStudioProject(tpl.files, { checkJsSyntax: checkJsSyntaxWithVm });
      assert.equal(
        report.ok,
        true,
        `Starter template "${key}" failed diagnostics: ${report.errors.join('; ')}`
      );
      const compiled = compileProjectToHtml(tpl.files, { title: tpl.label, withConsoleBridge: true });
      const extracted = extractProjectFromHtml(compiled);
      assert.equal(extracted.html, tpl.files.html, `HTML roundtrip mismatch for ${key}`);
      assert.equal(extracted.css, tpl.files.css, `CSS roundtrip mismatch for ${key}`);
      assert.equal(extracted.js, tpl.files.js, `JS roundtrip mismatch for ${key}`);
    }
  });

  it('validates CompanionKit runtime includes 12 genre-matched themes, bestScore, and upgraded Deck/Worksheet helpers', () => {
    const themeKeys = Object.keys(COMPANION_THEMES);
    assert.equal(themeKeys.length, 12);
    for (const key of themeKeys) {
      const t = COMPANION_THEMES[key as keyof typeof COMPANION_THEMES];
      assert.ok(t.mode === 'light' || t.mode === 'dark');
      assert.ok(t.bestFor.length > 0);
      assert.ok(t.radius.endsWith('px'));
      assert.ok(t.fontDisplay.length > 0);
    }

    const runtimeMarkup = buildCompanionKitRuntimeScript();
    const scriptMatch = runtimeMarkup.match(/<script[^>]*>([\s\S]*?)<\/script>/);
    assert.ok(scriptMatch && scriptMatch[1]);
    const code = scriptMatch[1];

    assert.match(code, /data-ck-qfb/);
    assert.match(code, /e\.key==='Home'/);
    assert.match(code, /data-ck-ws-paper-score/);
    assert.match(code, /Array\.isArray\(it\.answer\)/);
    assert.doesNotThrow(() => new vm.Script(code, { filename: 'companionKitRuntime.js' }));

    const store = new Map<string, string>();
    const sandbox: Record<string, unknown> = {
      window: {
        addEventListener: () => {},
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => store.set(k, v),
        },
      },
      document: {
        documentElement: { style: { setProperty: () => {} } },
        body: null,
      },
    };
    vm.runInNewContext(code, sandbox, { filename: 'companionKitRuntime.js' });
    const kit = (sandbox.window as {
      CompanionKit: {
        theme: { forActivity: (k: string) => string; catalog: () => Array<{ id: string }> };
        game: { bestScore: (k: string) => { get: () => number; set: (v: number) => number } };
      };
    }).CompanionKit;
    assert.equal(kit.theme.catalog().length, 12);
    assert.equal(kit.theme.forActivity('arcade'), 'arcade-midnight');
    assert.equal(kit.theme.forActivity('card'), 'tabletop-felt');
    assert.equal(kit.theme.forActivity('science'), 'science-lab');
    assert.equal(kit.theme.forActivity('retro'), 'retro-pixel');
    assert.equal(kit.theme.forActivity('keynote'), 'solid-obsidian');
    assert.equal(kit.theme.forActivity('worksheet'), 'paper-study');

    const tracker = kit.game.bestScore('arcade-starter');
    assert.equal(tracker.get(), 0);
    assert.equal(tracker.set(42), 42);
    assert.equal(tracker.get(), 42);
  });

  it('routes post-writing prompts cleanly and parses cross-tab <post_title>, <post_category>, <post_content> XML tags', () => {
    assert.equal(
      classifyTask({ prompt: 'Write a companion post for this game' }, true, false),
      'post'
    );
    assert.equal(
      classifyTask({ prompt: 'Write an article introducing the activity I just created' }, true, false),
      'post'
    );
    assert.equal(
      classifyTask({ prompt: 'Build a space shooter game and also write a post for it' }, true, false),
      'build'
    );

    let postTitle = '';
    let postCategory = '';
    let postContent = '';
    let capturedHtml = '';
    const parser = new CodeStreamParser({
      onFileComplete: (file, code) => {
        if (file === 'html') capturedHtml = code;
      },
      onPostTitle: (t) => {
        postTitle = t;
      },
      onPostCategory: (c) => {
        postCategory = c;
      },
      onPostContentComplete: (md) => {
        postContent = md;
      },
    });
    parser.push(
      '<file name="html"><canvas id="game"></canvas></file>\n' +
        '<post_title>Orbital Catch — Play & Learn Guide</post_title>\n' +
        '<post_category>Games</post_category>\n' +
        '<post_content># Orbital Catch\n\nCatch falling stars and track your best score.\n</post_content>\n' +
        '<summary>Built the game and drafted your companion post.</summary>'
    );
    parser.finish();

    assert.equal(capturedHtml, '<canvas id="game"></canvas>');
    assert.equal(postTitle, 'Orbital Catch — Play & Learn Guide');
    assert.equal(postCategory, 'Games');
    assert.match(postContent, /^# Orbital Catch/);
  });

  it('enforces Anti-AI-Slop rules, 12-theme matrix in build prompts, and exports new PPTX themes cleanly', async () => {
    const buildPrompt = buildSystemPrompt('build', false);
    assert.match(buildPrompt, /ANTI-AI-SLOP CONSTITUTION/);
    assert.match(buildPrompt, /solid-obsidian/);
    assert.match(buildPrompt, /arcade-midnight/);
    assert.match(buildPrompt, /tabletop-felt/);
    assert.match(buildPrompt, /retro-pixel/);
    assert.match(buildPrompt, /nordic-studio/);
    assert.match(buildPrompt, /science-lab/);

    const postPrompt = buildSystemPrompt('post', false);
    assert.match(postPrompt, /<post_title>/);
    assert.match(postPrompt, /<post_category>/);
    assert.match(postPrompt, /<post_content>/);

    for (const theme of ['solid-obsidian', 'science-lab', 'nordic-studio', 'tabletop-felt', 'retro-pixel', 'arcade-midnight']) {
      const clean = sanitizeDeckPayload({
        title: `Deck ${theme}`,
        theme,
        slides: [{ layout: 'title', title: 'Cover', subtitle: 'Testing theme' }],
      });
      assert.ok(clean);
      assert.equal(clean.theme, theme);
    }
    const pptx = await generatePptxBuffer({
      title: 'Solid Obsidian Keynote',
      theme: 'solid-obsidian',
      slides: [{ layout: 'title', title: 'Keynote Cover', subtitle: 'Swiss precision deck' }],
    });
    assert.ok(pptx.buffer.length > 2000);
  });

  it('provides 12 lightweight animated environments in CompanionKit.scene and applies them cleanly to projects', () => {
    assert.equal(COMPANION_SCENES.length, 12);
    for (const s of COMPANION_SCENES) {
      assert.ok(COMPANION_THEMES[s.pairedTheme], `Missing pairedTheme for ${s.id}`);
    }

    const runtimeMarkup = buildCompanionKitRuntimeScript();
    const scriptMatch = runtimeMarkup.match(/<script[^>]*>([\s\S]*?)<\/script>/);
    assert.ok(scriptMatch && scriptMatch[1]);
    const sandbox: Record<string, unknown> = {
      window: { addEventListener: () => {} },
      document: { documentElement: { style: { setProperty: () => {} } }, body: null },
    };
    vm.runInNewContext(scriptMatch[1], sandbox, { filename: 'companionKitRuntime.js' });
    const kit = (sandbox.window as {
      CompanionKit: {
        scene: { list: () => Array<{ id: string }>; draw: (...a: unknown[]) => void; mount: (...a: unknown[]) => unknown };
      };
    }).CompanionKit;
    assert.equal(kit.scene.list().length, 12);
    assert.equal(typeof kit.scene.draw, 'function');
    assert.equal(typeof kit.scene.mount, 'function');

    const highway = COMPANION_SCENES.find((s) => s.id === 'highway-rush')!;
    const created = applySceneThemeToProject({ html: '', css: '', js: '' }, highway);
    assert.equal(created.createdStarter, true);
    assert.match(created.files.js, /CompanionKit\.scene\.draw\(ctx, W, H, 'highway-rush', elapsed\)/);
    const diag = diagnoseStudioProject(created.files, { checkJsSyntax: checkJsSyntaxWithVm });
    assert.equal(diag.ok, true, `Generated scene starter failed diagnostics: ${diag.errors.join('; ')}`);

    const volcano = COMPANION_SCENES.find((s) => s.id === 'volcano-embers')!;
    const swapped = applySceneThemeToProject(created.files, volcano);
    assert.equal(swapped.createdStarter, false);
    assert.match(swapped.files.js, /'volcano-embers'/);
    assert.match(swapped.files.js, /CompanionKit\.theme\.apply\('retro-pixel'\)/);

    const buildPrompt = buildSystemPrompt('build', false);
    assert.match(buildPrompt, /CompanionKit\.scene/);
    assert.match(buildPrompt, /highway-rush/);
    assert.match(buildPrompt, /volcano-embers/);
  });

  it('routes short-answer review and critique questions to direct chat without triggering a dead-stop edit plan', () => {
    assert.equal(
      classifyTask(
        { prompt: 'short answer: check the game, tell me how can you improve it?' },
        true,
        false
      ),
      'chat'
    );
    assert.equal(
      classifyTask(
        { prompt: 'Review my Harbor Waves code and give me feedback, no code changes' },
        true,
        false
      ),
      'chat'
    );
    assert.equal(
      classifyTask(
        { prompt: 'Quick question: what makes this game feel sluggish?' },
        true,
        false
      ),
      'chat'
    );

    // Explicit edit or fix commands still route to edit/debug
    assert.notEqual(
      classifyTask(
        { prompt: 'check the game and fix the collision bug right now' },
        true,
        false
      ),
      'chat'
    );
    assert.equal(
      classifyTask({ prompt: 'go apply them all' }, true, false),
      'edit'
    );

    const chatPrompt = buildSystemPrompt('chat', false);
    assert.match(chatPrompt, /NEVER write a promise/i);
  });

  it('renders all 12 living environment scenes cleanly in both TypeScript and CompanionKit.scene runtime without errors', async () => {
    const { drawCompanionScene } = await import('../src/utils/companionScenes.ts');
    const mockGrad = { addColorStop: () => {} };
    const noop = () => {};
    const mockCtx = {
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      lineCap: 'butt',
      font: '',
      save: noop,
      restore: noop,
      translate: noop,
      rotate: noop,
      beginPath: noop,
      closePath: noop,
      moveTo: noop,
      lineTo: noop,
      quadraticCurveTo: noop,
      arc: noop,
      ellipse: noop,
      rect: noop,
      roundRect: noop,
      fillRect: noop,
      strokeRect: noop,
      fill: noop,
      stroke: noop,
      fillText: noop,
      createLinearGradient: () => mockGrad,
      createRadialGradient: () => mockGrad,
    } as unknown as CanvasRenderingContext2D;

    for (const s of COMPANION_SCENES) {
      assert.doesNotThrow(
        () => drawCompanionScene(mockCtx, 640, 360, s.id, 2.5, { lite: false }),
        `drawCompanionScene standard failed for ${s.id}`
      );
      assert.doesNotThrow(
        () => drawCompanionScene(mockCtx, 640, 360, s.id, 2.5, { lite: true }),
        `drawCompanionScene lite failed for ${s.id}`
      );
    }

    // Also run all 12 scenes inside the offline VM runtime (both with and without ctx.roundRect)
    const runtimeMarkup = buildCompanionKitRuntimeScript();
    const scriptMatch = runtimeMarkup.match(/<script[^>]*>([\s\S]*?)<\/script>/);
    assert.ok(scriptMatch && scriptMatch[1]);
    const sandbox: Record<string, unknown> = {
      window: { addEventListener: () => {} },
      document: { documentElement: { style: { setProperty: () => {} } }, body: null },
    };
    vm.runInNewContext(scriptMatch[1], sandbox, { filename: 'companionKitRuntime.js' });
    const kit = (sandbox.window as {
      CompanionKit: {
        scene: { draw: (ctx: unknown, w: number, h: number, id: string, t: number, o?: unknown) => void };
      };
    }).CompanionKit;

    const legacyCtx = { ...mockCtx, roundRect: undefined };
    for (const s of COMPANION_SCENES) {
      assert.doesNotThrow(
        () => kit.scene.draw(mockCtx, 640, 360, s.id, 2.5, { lite: false }),
        `CompanionKit.scene.draw failed for ${s.id}`
      );
      assert.doesNotThrow(
        () => kit.scene.draw(legacyCtx, 640, 360, s.id, 2.5, { lite: true }),
        `CompanionKit.scene.draw legacy fallback failed for ${s.id}`
      );
    }
  });

  it('generates real 16:9 widescreen PDF and upgraded PPTX decks with charts, timelines, split visuals, and animated deck runtime', async () => {
    const richPayload = sanitizeDeckPayload({
      title: 'Photosynthesis & Solar Energy',
      subtitle: 'Stage 7 Science · Visual Presentation',
      author: 'Companion Studio',
      theme: 'mint-garden',
      transition: 'slide',
      slides: [
        { layout: 'title', kicker: 'Unit 1', title: 'Photosynthesis & Solar Energy', subtitle: 'How CO₂ + H₂O → Glucose + O₂ at 25°C', scene: 'meadow-clouds' },
        { layout: 'split', kicker: 'Process', title: 'Inside the Leaf', body: 'Chloroplasts capture light.', bullets: ['Chlorophyll absorbs light', 'Roots draw H₂O'], illustration: 'photosynthesis', imageCaption: 'Animated leaf diagram' },
        { layout: 'timeline', title: 'Four Stages', steps: [{ step: '01', title: 'Light Capture', detail: 'Photons hit chlorophyll' }, { step: '02', title: 'Water Split', detail: 'O₂ is released' }, { step: '03', title: 'Carbon Fix', detail: 'CO₂ forms sugar' }] },
        { layout: 'chart', title: 'Oxygen Rate', chart: { type: 'bar', title: 'Bubbles / min', unit: '', data: [{ label: 'Dim', value: 12 }, { label: 'Medium', value: 44 }, { label: 'Bright', value: 68 }] } },
        { layout: 'chart', title: 'Energy Share', chart: { type: 'donut', title: 'Allocation', unit: '%', data: [{ label: 'Growth', value: 55 }, { label: 'Storage', value: 45 }] } },
        { layout: 'chart', title: 'Trend', chart: { type: 'line', title: 'Output', data: [{ label: '8am', value: 15 }, { label: '12pm', value: 70 }, { label: '4pm', value: 40 }] } },
        { layout: 'chart', title: 'Progress', chart: { type: 'progress', title: 'Mastery', unit: '%', data: [{ label: 'Chloroplast', value: 92 }, { label: 'Stomata', value: 84 }] } },
        { layout: 'two-column', title: 'Inputs vs Outputs', leftTitle: 'Inputs', leftItems: ['CO₂', 'H₂O'], rightTitle: 'Outputs', rightItems: ['Glucose', 'O₂'] },
        { layout: 'stats', title: 'Key Numbers', stats: [{ value: '70%', label: 'Oxygen from plants' }, { value: '25°C', label: 'Optimum temp' }] },
        { layout: 'table', title: 'Comparison', table: { headers: ['Factor', 'Effect'], rows: [['Light', 'Increases rate'], ['CO₂', 'Boosts sugar']] } },
        { layout: 'quote', title: 'Reflection', quote: 'Plants are nature’s solar engineers.', attribution: 'Biology Notes' },
        { layout: 'quiz', title: 'Quick Check', question: 'Which pigment captures light?', options: ['Hemoglobin', 'Chlorophyll', 'Keratin', 'Starch'], answer: 1 },
        { layout: 'summary', title: 'Recap', bullets: ['Point A', 'Point B', 'Point C', 'Point D'] },
      ],
    });
    assert.ok(richPayload);
    assert.equal(richPayload.slides.length, 13);

    const pdf = await generatePdfBuffer(richPayload);
    assert.equal(pdf.filename, 'photosynthesis-solar-energy.pdf');
    assert.ok(pdf.buffer.length > 12000, 'PDF buffer should contain all 13 vector pages + embedded PNG artwork');
    assert.equal(pdf.buffer.subarray(0, 5).toString('ascii'), '%PDF-');
    assert.ok(
      pdf.buffer.toString('latin1').includes('/Subtype /Image'),
      'PDF should embed full-color PNG artwork on cover and visual slides'
    );

    const pptx = await generatePptxBuffer(richPayload);
    assert.equal(pptx.filename, 'photosynthesis-solar-energy.pptx');
    assert.ok(pptx.buffer.length > 20000, 'PPTX buffer should contain animated GIFs, native charts, timelines, and visual slides');
    assert.equal(pptx.buffer.subarray(0, 2).toString('ascii'), 'PK');

    // Inspect the actual PPTX zip archive for real looping GIF89a media + OOXML transitions & entrance animations
    const JSZip = (await import('jszip')).default;
    const zip = await JSZip.loadAsync(pptx.buffer);
    const gifFiles = Object.keys(zip.files).filter((p) => /^ppt\/media\/.+\.gif$/i.test(p));
    assert.ok(gifFiles.length >= 2, `Expected embedded animated GIFs on cover & visual slides, found ${gifFiles.length}`);
    const firstGif = await zip.file(gifFiles[0])!.async('nodebuffer');
    assert.equal(firstGif.subarray(0, 6).toString('ascii'), 'GIF89a');
    assert.ok(firstGif.includes(Buffer.from('NETSCAPE2.0', 'ascii')), 'Embedded GIF must loop infinitely (NETSCAPE2.0)');

    const slide1Xml = await zip.file('ppt/slides/slide1.xml')!.async('string');
    assert.match(slide1Xml, /<p:transition\b/, 'Downloaded PPTX slide must contain native OOXML <p:transition>');
    assert.match(slide1Xml, /<p:timing>/, 'Downloaded PPTX slide must contain native OOXML <p:timing> entrance animations');

    const runtimeMarkup = buildCompanionKitRuntimeScript();
    const scriptMatch = runtimeMarkup.match(/<script[^>]*>([\s\S]*?)<\/script>/);
    assert.ok(scriptMatch && scriptMatch[1]);
    assert.match(scriptMatch[1], /companion:export-pdf/);
    assert.match(scriptMatch[1], /renderDeckIllustration/);
    assert.match(scriptMatch[1], /renderDeckChart/);
    assert.doesNotThrow(() => new vm.Script(scriptMatch[1], { filename: 'companionKitRuntime.js' }));
  });

  it('applies living environment themes cleanly onto all 5 starter templates (quiz, game, website, slideDeck, worksheet) with zero errors', () => {
    const sampleScenes = [
      COMPANION_SCENES.find((s) => s.id === 'highway-rush')!,
      COMPANION_SCENES.find((s) => s.id === 'volcano-embers')!,
      COMPANION_SCENES.find((s) => s.id === 'ocean-waves')!,
      COMPANION_SCENES.find((s) => s.id === 'lantern-twilight')!,
    ];

    for (const scene of sampleScenes) {
      for (const [key, tpl] of Object.entries(STARTER_TEMPLATES)) {
        const res = applySceneThemeToProject(tpl.files, scene);
        assert.equal(res.createdStarter, false);
        assert.doesNotThrow(
          () => new vm.Script(res.files.js, { filename: `${key}-${scene.id}.js` }),
          `JS syntax error after applying ${scene.id} to ${key}`
        );
        const diag = diagnoseStudioProject(res.files);
        const errCount = diag.diagnostics.filter((d) => d.severity === 'error').length;
        assert.equal(
          errCount,
          0,
          `Unexpected diagnostics errors after applying ${scene.id} to ${key}: ${JSON.stringify(diag.diagnostics)}`
        );
        if (key === 'slideDeck') {
          assert.match(res.files.js, new RegExp(`backdropScene:\\s*'${scene.id}'`));
          assert.match(res.files.js, new RegExp(`theme:\\s*'${scene.pairedTheme}'`));
          assert.doesNotMatch(res.files.js, /CompanionKit\.scene\.mount\(\s*document\.body/);
        }
        if (key === 'worksheet') {
          assert.match(res.files.js, new RegExp(`theme:\\s*'${scene.pairedTheme}'`));
          assert.doesNotMatch(res.files.js, /CompanionKit\.scene\.mount\(\s*document\.body/);
        }
      }
    }
  });
});

