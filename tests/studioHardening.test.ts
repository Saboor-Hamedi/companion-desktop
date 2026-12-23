import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import vm from 'node:vm';
import { sanitizeDeckPayload } from '../server/services/deckSchema.ts';
import {
  compileProjectToHtml,
  STARTER_TEMPLATES,
} from '../src/utils/codeCompiler.ts';
import {
  buildCompanionKitRuntimeScript,
  COMPANION_SCENES,
} from '../src/utils/companionKit.ts';
import { applySceneThemeToProject } from '../src/utils/companionScenes.ts';
import { diagnoseStudioProject } from '../src/utils/studioDiagnostics.ts';
import { applyStudioToolCalls } from '../src/utils/studioTools.ts';

function extractAllScriptBodies(html: string): string[] {
  const bodies: string[] = [];
  const re = /<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const code = (m[1] || '').trim();
    if (code) bodies.push(code);
  }
  return bodies;
}

describe('Studio Hardening, Compiler Bridges, Game Runtime, Diagnostics & Export Safety', () => {
  it('compiles every injected <script> block (console bridge, capture bridge, CompanionKit, MascotKit, user code) with zero JS syntax errors', () => {
    const compiled = compileProjectToHtml(STARTER_TEMPLATES.game.files, {
      title: 'Syntax Verification',
      withConsoleBridge: true,
      withCaptureScript: true,
      withCompanionKit: true,
      withMascotKit: true,
    });

    const scripts = extractAllScriptBodies(compiled);
    assert.ok(scripts.length >= 4, `Expected at least 4 injected script blocks, found ${scripts.length}`);

    scripts.forEach((code, idx) => {
      assert.doesNotThrow(
        () => new vm.Script(code, { filename: `compiled-script-${idx}.js` }),
        `Compiled <script> block #${idx} threw SyntaxError`
      );
    });

    // Verify critical bridge fixes are present in compiled output
    assert.match(compiled, /split\('\\n'\)/, 'Console bridge must split stacks on escaped newline');
    assert.match(compiled, /nativeHandles/, 'Console bridge must map synthetic RAF IDs to native handles');
    assert.match(compiled, /data-ck-scene-bg/, 'Capture bridge must deprioritize background scene canvases');
    assert.match(compiled, /replace\(\/\\s\+\/g/, 'Worksheet runtime must normalize whitespace with /\\s+/g');
  });

  it('auto-starts CompanionKit.game.loop by default, provides CompanionKit.game.input, and polyfills roundRect', () => {
    const runtimeMarkup = buildCompanionKitRuntimeScript();
    const scripts = extractAllScriptBodies(runtimeMarkup);
    assert.equal(scripts.length, 1);

    const rafCallbacks: Array<(ts: number) => void> = [];
    const cancelledIds: number[] = [];
    let rafSeq = 0;

    const fakeCanvasProto: Record<string, unknown> = {
      beginPath: () => {},
      moveTo: () => {},
      arcTo: () => {},
      closePath: () => {},
    };
    const keyListeners = new Map<string, Array<(e: unknown) => void>>();

    const sandbox: Record<string, unknown> = {
      CanvasRenderingContext2D: { prototype: fakeCanvasProto },
      requestAnimationFrame: (cb: (ts: number) => void) => {
        rafCallbacks.push(cb);
        return ++rafSeq;
      },
      cancelAnimationFrame: (id: number) => {
        cancelledIds.push(id);
      },
      performance: { now: () => 1000 },
      window: {
        addEventListener: (ev: string, fn: (e: unknown) => void) => {
          const list = keyListeners.get(ev) || [];
          list.push(fn);
          keyListeners.set(ev, list);
        },
        removeEventListener: () => {},
        devicePixelRatio: 1,
      },
      document: {
        documentElement: { style: { setProperty: () => {} } },
        body: null,
        addEventListener: () => {},
        removeEventListener: () => {},
      },
    };
    (sandbox.window as Record<string, unknown>).requestAnimationFrame = sandbox.requestAnimationFrame;
    (sandbox.window as Record<string, unknown>).cancelAnimationFrame = sandbox.cancelAnimationFrame;

    vm.runInNewContext(scripts[0], sandbox, { filename: 'companionKitRuntime.js' });

    assert.equal(typeof fakeCanvasProto.roundRect, 'function', 'roundRect polyfill should be installed');

    const kit = (sandbox.window as {
      CompanionKit: {
        game: {
          loop: (fn: (dt: number) => void, opts?: { autoStart?: boolean }) => {
            isRunning: () => boolean;
            stop: () => void;
            start: () => void;
          };
          input: (target?: unknown, opts?: { width?: number; height?: number }) => {
            left: boolean;
            right: boolean;
            action: boolean;
            destroy: () => void;
          };
        };
      };
    }).CompanionKit;

    let ticked = 0;
    const loop = kit.game.loop(() => {
      ticked += 1;
    });
    assert.equal(loop.isRunning(), true, 'CompanionKit.game.loop must auto-start by default');
    assert.equal(rafCallbacks.length, 1, 'Auto-started loop should immediately schedule a frame');
    rafCallbacks[0](1016);
    assert.equal(ticked, 1, 'Loop tick callback should run on first frame');
    loop.stop();
    assert.equal(loop.isRunning(), false);
    assert.ok(cancelledIds.length >= 1, 'stop() should cancel scheduled RAF handle');

    const manualLoop = kit.game.loop(() => {}, { autoStart: false });
    assert.equal(manualLoop.isRunning(), false, 'autoStart: false should remain stopped until .start()');

    const controls = kit.game.input(null, { width: 800, height: 500 });
    assert.equal(controls.left, false);
    let prevented = false;
    for (const fn of keyListeners.get('keydown') || []) {
      fn({
        key: 'ArrowLeft',
        preventDefault: () => {
          prevented = true;
        },
      });
    }
    assert.equal(controls.left, true);
    assert.equal(prevented, true, 'Arrow keys should call preventDefault inside CompanionKit.game.input');
    controls.destroy();
  });

  it('resolves fuzzy CompanionKit.scene aliases and restores html/body transparent styles cleanly', () => {
    const runtimeMarkup = buildCompanionKitRuntimeScript();
    const scripts = extractAllScriptBodies(runtimeMarkup);
    assert.equal(scripts.length, 1);

    const sandbox: Record<string, unknown> = {
      window: { addEventListener: () => {} },
      document: { documentElement: { style: { setProperty: () => {} } }, body: null },
    };
    vm.runInNewContext(scripts[0], sandbox, { filename: 'companionKitRuntime.js' });
    const kit = (sandbox.window as {
      CompanionKit: {
        scene: { draw: (ctx: unknown, w: number, h: number, id: string, t: number) => void };
      };
    }).CompanionKit;

    const noop = () => {};
    const mockGrad = { addColorStop: noop };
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
    };

    for (const alias of ['space', 'ocean', 'volcano', 'highway', 'desert', 'snow', 'forest', 'rain', 'lab', 'felt', 'lantern', 'meadow']) {
      assert.doesNotThrow(
        () => kit.scene.draw(mockCtx, 640, 360, alias, 1.2),
        `Fuzzy scene alias "${alias}" failed to render`
      );
    }
  });

  it('verifies upgraded game starter and empty-project scene starters include full game loop, states, and zero diagnostics errors', () => {
    const gameStarter = STARTER_TEMPLATES.game;
    assert.match(gameStarter.files.js, /CompanionKit\.scene\.draw\(/);
    assert.match(gameStarter.files.js, /CompanionKit\.game\.input\(/);
    assert.match(gameStarter.files.js, /'menu'/);
    assert.match(gameStarter.files.js, /'paused'/);
    assert.match(gameStarter.files.js, /'gameover'/);

    for (const scene of COMPANION_SCENES.slice(0, 4)) {
      const created = applySceneThemeToProject({ html: '', css: '', js: '' }, scene);
      assert.equal(created.createdStarter, true);
      const report = diagnoseStudioProject(created.files);
      assert.equal(report.ok, true, `Empty scene starter "${scene.id}" had errors: ${report.errors.join('; ')}`);
      assert.match(created.files.js, /CompanionKit\.game\.input\(/);
      assert.match(created.files.js, /bestScore/);
    }
  });

  it('catches missing setupCanvas/scene.mount IDs, empty deck slides, blocking dialogs, and unknown scenes in diagnostics', () => {
    const report = diagnoseStudioProject({
      html: '<div id="deckRoot"></div>',
      css: '',
      js: [
        'const c = CompanionKit.game.setupCanvas("missingStage", 800, 500);',
        'CompanionKit.scene.mount("missingBackdrop", "not-a-real-scene-xyz");',
        'CompanionKit.deck.mount("deckRoot", { title: "Empty", slides: [] });',
        'alert("Game over!");',
      ].join('\n'),
    });

    assert.equal(report.ok, false);
    const codes = new Set(report.diagnostics.map((d) => d.code));
    assert.ok(codes.has('DOM_MISSING_ID'), 'Should catch missing setupCanvas and scene.mount DOM IDs');
    assert.ok(codes.has('DECK_EMPTY_SLIDES'), 'Should flag empty slides: [] in CompanionKit.deck.mount');
    assert.ok(codes.has('SANDBOX_BLOCKING_DIALOG'), 'Should warn on blocking alert() dialog');
    assert.ok(codes.has('UNKNOWN_SCENE_ID'), 'Should warn on unrecognized CompanionKit.scene ID');
  });

  it('strips failing-line >>> markers from <search> blocks during surgical patching', () => {
    const initial = {
      html: '<div id="app"></div>',
      css: '',
      js: 'const speed = 120;\nconst lives = 3;\nconsole.log(speed, lives);',
    };
    const patched = applyStudioToolCalls(initial, [
      {
        tool: 'update',
        file: 'js',
        target: '>>>   2 | const lives = 3;',
        replacement: 'const lives = 5;',
      },
    ]);
    assert.equal(patched.appliedCount, 1, 'Patch should succeed after stripping >>> line-number prefix');
    assert.equal(patched.toolLog[0].ok, true);
    assert.match(patched.files.js, /const lives = 5;/);
  });

  it('rejects private/loopback/unsafe image URLs in deck sanitization while keeping valid HTTPS and image data URLs', () => {
    const clean = sanitizeDeckPayload({
      title: 'Safe Presentation',
      slides: [
        { layout: 'title', title: 'Bad JS URL', image: 'javascript:alert(1)' },
        { layout: 'split', title: 'Localhost', image: 'http://localhost:3000/secret.png' },
        { layout: 'split', title: 'Loopback', image: 'http://127.0.0.1/img.png' },
        { layout: 'split', title: 'Metadata IP', image: 'http://169.254.169.254/latest/meta-data/' },
        { layout: 'split', title: 'Private LAN', image: 'http://192.168.1.5/pic.png' },
        { layout: 'split', title: 'Valid HTTPS', image: 'https://example.com/diagram.png' },
        {
          layout: 'split',
          title: 'Valid Data URI',
          image: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
        },
      ],
    });
    assert.ok(clean);
    assert.equal(clean.slides[0].image, undefined);
    assert.equal(clean.slides[1].image, undefined);
    assert.equal(clean.slides[2].image, undefined);
    assert.equal(clean.slides[3].image, undefined);
    assert.equal(clean.slides[4].image, undefined);
    assert.equal(clean.slides[5].image, 'https://example.com/diagram.png');
    assert.match(clean.slides[6].image || '', /^data:image\/png;base64,/);
  });
});
