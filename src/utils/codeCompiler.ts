/**
 * @file src/utils/codeCompiler.ts
 * Game-engine ready HTML/CSS/JS compiler & sandbox runtime for Code Studio.
 * Merges 3 source files into a self-contained HTML5 bundle with:
 * - Accurate `script.js` line/column error & stack-trace mapping
 * - Error-safe serialization (`Error`, DOM nodes, circular refs)
 * - Game-loop `requestAnimationFrame` crash guard + Pause/Resume/Step controls
 * - Live FPS telemetry and interactive sandbox REPL (`companion:console-eval`)
 * - AudioContext auto-unlock & opaque-origin storage polyfill
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import type { StudioProjectFiles } from '../types/index.ts';
import { EMPTY_STUDIO_FILES } from './codeTemplates.ts';
import { buildCompanionKitRuntimeScript } from './companionKit.ts';
import { buildMascotRuntimeScript } from './mascots.ts';

export {
  DEFAULT_FREE_PREVIEW_SECONDS,
  EMPTY_STUDIO_FILES,
  STARTER_TEMPLATES,
  type StarterTemplateKey,
  type StudioFileKey,
} from './codeTemplates.ts';

/** Returns true when at least one of the 3 Code Studio source files has content. */
export function hasStudioCode(files: StudioProjectFiles): boolean {
  return Boolean(files.html.trim() || files.css.trim() || files.js.trim());
}

/**
 * Sandbox-safe runtime shim:
 * 1) Polyfills localStorage/sessionStorage inside opaque-origin sandboxed iframes
 * 2) Auto-unlocks Web AudioContext on first user interaction
 * 3) Auto-focuses canvas/window on pointerdown so keyboard game controls work immediately
 */
const SANDBOX_RUNTIME_SHIM = `<script data-companion-runtime="1">(function(){
  try{void window.localStorage;}catch(_){
    var m={};
    var s={
      getItem:function(k){return Object.prototype.hasOwnProperty.call(m,k)?m[k]:null;},
      setItem:function(k,v){m[k]=String(v);},
      removeItem:function(k){delete m[k];},
      clear:function(){m={};},
      key:function(i){return Object.keys(m)[i]||null;},
      get length(){return Object.keys(m).length;}
    };
    try{
      Object.defineProperty(window,'localStorage',{value:s});
      Object.defineProperty(window,'sessionStorage',{value:s});
    }catch(__){}
  }
  var NativeAC=window.AudioContext||window.webkitAudioContext;
  if(NativeAC){
    var ctxs=[];
    var WrappedAC=function(){var inst=arguments.length?new NativeAC(arguments[0]):new NativeAC();if(ctxs.length>=12)ctxs=ctxs.filter(function(c){return c&&c.state!=='closed';}).slice(-11);ctxs.push(inst);return inst;};
    WrappedAC.prototype=NativeAC.prototype;
    try{window.AudioContext=WrappedAC;window.webkitAudioContext=WrappedAC;}catch(__){}
    var unlockAudio=function(){
      for(var i=0;i<ctxs.length;i++){
        try{if(ctxs[i]&&ctxs[i].state==='suspended')ctxs[i].resume();}catch(__){}
      }
    };
    window.addEventListener('pointerdown',unlockAudio,{capture:true,passive:true});
    window.addEventListener('keydown',unlockAudio,{capture:true,passive:true});
  }
  window.addEventListener('pointerdown',function(){try{window.focus();}catch(_){}},{capture:true,passive:true});
})();</script>`;

/**
 * Full Game Engine Diagnostics, Console Bridge, Crash Guard & Interactive REPL.
 * Reads `window.__COMPANION_JS_OFFSET__` (injected immediately before user script.js)
 * so every runtime error and stack frame reports the exact 1-based line in `script.js`.
 */
const CONSOLE_BRIDGE_SCRIPT = `<script data-companion-runtime="1">(function(){
  var post=function(payload){try{window.parent.postMessage(payload,'*');}catch(_){}};

  function formatValue(val, depth){
    if(depth===undefined)depth=0;
    if(val===null)return 'null';
    if(val===undefined)return 'undefined';
    var t=typeof val;
    if(t==='string')return val;
    if(t==='number'||t==='boolean'||t==='bigint')return String(val);
    if(t==='symbol')return val.toString();
    if(t==='function')return '[Function'+(val.name?' '+val.name:'')+']';
    if(val instanceof Error){
      return (val.name||'Error')+': '+(val.message||'');
    }
    if(typeof Element!=='undefined'&&val instanceof Element){
      return '<'+val.tagName.toLowerCase()+(val.id?'#'+val.id:'')+(val.className&&typeof val.className==='string'?'.'+val.className.trim().split(/\\s+/).join('.'):'')+'>';
    }
    if(depth>2)return Array.isArray(val)?'[Array('+val.length+')]':'[Object]';
    try{
      var seen=[];
      return JSON.stringify(val,function(_k,v){
        if(v instanceof Error)return (v.name||'Error')+': '+v.message;
        if(typeof v==='object'&&v!==null){
          if(seen.indexOf(v)!==-1)return '[Circular]';
          seen.push(v);
        }
        return v;
      });
    }catch(_){
      try{return String(val);}catch(__){return '[Unserializable]';}
    }
  }

  function mapLine(rawLine){
    var n=Number(rawLine);
    if(!isFinite(n)||n<=0)return undefined;
    var off=Number(window.__COMPANION_JS_OFFSET__||0);
    if(off>0&&n>=off)return Math.max(1,n-off+1);
    return n;
  }

  function cleanStack(rawStack){
    if(!rawStack||typeof rawStack!=='string')return undefined;
    var lines=rawStack.split('\\n').slice(0,10).map(function(ln){
      return ln.replace(/(blob:[^\\s)]+|about:srcdoc|script\\.js):(\\d+):(\\d+)/g,function(_m,src,l,c){
        var mapped=src==='script.js'?Number(l):mapLine(Number(l));
        return 'script.js:'+(mapped||l)+':'+c;
      });
    });
    return lines.join('\\n');
  }

  function extractLocFromStack(stack){
    if(!stack||typeof stack!=='string')return {};
    var m=stack.match(/script\\.js:(\\d+):(\\d+)/);
    if(m)return {file:'js',line:Number(m[1]),column:Number(m[2])};
    var b=stack.match(/(?:blob:[^\\s)]+|about:srcdoc):(\\d+):(\\d+)/);
    if(b)return {file:'js',line:mapLine(Number(b[1])),column:Number(b[2])};
    return {};
  }

  function sendConsole(level, args, meta){
    var parts=[];
    var foundStack=meta&&meta.stack;
    for(var i=0;i<args.length;i++){
      if(!foundStack&&args[i] instanceof Error&&args[i].stack){
        foundStack=cleanStack(args[i].stack);
      }
      parts.push(formatValue(args[i],0));
    }
    var loc=(meta&&meta.line)?{file:meta.file||'js',line:meta.line,column:meta.column}:extractLocFromStack(foundStack);
    post({
      type:'companion:studio-console',
      level:level,
      message:parts.join(' '),
      file:loc.file,
      line:loc.line,
      column:loc.column,
      stack:foundStack,
      kind:(meta&&meta.kind)||undefined
    });
  }

  ['log','info','warn','error','debug'].forEach(function(lvl){
    var orig=console[lvl];
    console[lvl]=function(){
      var normalized=lvl==='error'?'error':lvl==='warn'?'warn':'log';
      sendConsole(normalized,arguments);
      if(orig)return orig.apply(console,arguments);
    };
  });
  var origClear=console.clear;
  console.clear=function(){
    post({type:'companion:studio-console-clear'});
    if(origClear)return origClear.apply(console,arguments);
  };

  window.addEventListener('error',function(e){
    // Resource load errors (img/audio/script) fire in capture phase with target !== window
    if(e&&e.target&&e.target!==window){
      var el=e.target;
      var tag=el.tagName?el.tagName.toLowerCase():'resource';
      var src=el.src||el.href||'';
      sendConsole('error',['Failed to load <'+tag+'>'+(src?': '+src:'')],{file:'html',kind:'resource'});
      return;
    }
    var errObj=e.error;
    var stack=errObj&&errObj.stack?cleanStack(errObj.stack):undefined;
    var mappedLine=e.filename==='script.js'?e.lineno:mapLine(e.lineno);
    if(!mappedLine&&stack){
      var loc=extractLocFromStack(stack);
      mappedLine=loc.line;
    }
    var msg=(errObj&&errObj.name&&errObj.message)?(errObj.name+': '+errObj.message):(e.message||'Uncaught script error');
    var kind=/SyntaxError/i.test(msg)?'syntax':'runtime';
    sendConsole('error',[msg],{file:'js',line:mappedLine,column:e.colno||undefined,stack:stack,kind:kind});
  },true);

  window.addEventListener('unhandledrejection',function(e){
    var r=e.reason;
    var stack=r&&r.stack?cleanStack(r.stack):undefined;
    var msg='Unhandled promise rejection: '+formatValue(r,0);
    sendConsole('error',[msg],{stack:stack,kind:'rejection'});
  });

  // Game-Loop Guard + Pause / Resume / Step + Live FPS Telemetry
  var nativeRAF=window.requestAnimationFrame.bind(window);
  var nativeCAF=window.cancelAnimationFrame.bind(window);
  var paused=false;
  var crashed=false;
  var consecutiveErrors=0;
  var pendingCallbacks=[];
  var rafIdSeq=1;
  var activeIds=Object.create(null);
  var nativeHandles=Object.create(null);
  var frameCount=0;
  var lastFpsTime=performance.now();
  var loopSeen=false;

  function emitTelemetry(){
    post({
      type:'companion:engine-telemetry',
      fps:Math.round(frameCount*1000/Math.max(1,performance.now()-lastFpsTime)),
      paused:paused,
      crashed:crashed,
      running:loopSeen&&!paused&&!crashed
    });
  }

  function runRafCallback(id, cb, ts){
    if(!activeIds[id]||crashed)return;
    delete activeIds[id];
    delete nativeHandles[id];
    frameCount++;
    var now=performance.now();
    if(now-lastFpsTime>=1000){
      emitTelemetry();
      frameCount=0;
      lastFpsTime=now;
    }
    try{
      cb(ts);
      consecutiveErrors=0;
    }catch(err){
      consecutiveErrors++;
      var stack=err&&err.stack?cleanStack(err.stack):undefined;
      var loc=extractLocFromStack(stack);
      var msg=(err&&err.name&&err.message)?(err.name+': '+err.message):formatValue(err,0);
      sendConsole('error',[msg],{file:loc.file||'js',line:loc.line,column:loc.column,stack:stack,kind:'runtime'});
      if(consecutiveErrors>=3){
        crashed=true;
        pendingCallbacks=[];
        sendConsole('error',['Game loop halted after 3 consecutive frame exceptions to prevent freeze. Fix the error above and restart.'],{file:loc.file||'js',line:loc.line,kind:'engine-crash'});
        post({type:'companion:engine-crashed',message:msg,file:loc.file||'js',line:loc.line,column:loc.column,stack:stack});
        emitTelemetry();
      }
    }
  }

  window.requestAnimationFrame=function(cb){
    loopSeen=true;
    var id=rafIdSeq++;
    activeIds[id]=true;
    if(crashed)return id;
    if(paused){
      pendingCallbacks.push({id:id,cb:cb});
      return id;
    }
    nativeHandles[id]=nativeRAF(function(ts){runRafCallback(id,cb,ts);});
    return id;
  };
  window.cancelAnimationFrame=function(id){
    delete activeIds[id];
    if(nativeHandles[id]!==undefined){
      nativeCAF(nativeHandles[id]);
      delete nativeHandles[id];
    }
    if(pendingCallbacks.length){
      pendingCallbacks=pendingCallbacks.filter(function(item){return item.id!==id;});
    }
  };

  window.addEventListener('message',function(e){
    if(e.source!==window.parent||!e.data||typeof e.data!=='object')return;
    if(e.data.type==='companion:engine-control'){
      var action=e.data.action;
      if(action==='pause'){
        paused=true;
        emitTelemetry();
      }else if(action==='resume'){
        if(crashed)return;
        paused=false;
        var batch=pendingCallbacks.splice(0,pendingCallbacks.length);
        batch.forEach(function(item){
          if(!activeIds[item.id])return;
          nativeHandles[item.id]=nativeRAF(function(ts){runRafCallback(item.id,item.cb,ts);});
        });
        emitTelemetry();
      }else if(action==='step'){
        if(crashed)return;
        var stepBatch=pendingCallbacks.splice(0,pendingCallbacks.length);
        var ts=performance.now();
        stepBatch.forEach(function(item){runRafCallback(item.id,item.cb,ts);});
        emitTelemetry();
      }
    }else if(e.data.type==='companion:console-eval'&&typeof e.data.code==='string'){
      var code=e.data.code.trim();
      if(!code)return;
      try{
        // Indirect eval runs in the sandboxed iframe global scope so developers can inspect live game state
        var result=(0,eval)(code);
        sendConsole('log',['← '+formatValue(result,0)]);
      }catch(err){
        var stack=err&&err.stack?cleanStack(err.stack):undefined;
        sendConsole('error',[formatValue(err,0)],{stack:stack});
      }
    }
  });
})();</script>`;

/**
 * Injected into local studio previews so the user can snapshot either an HTML5
 * <canvas> or DOM layout as the post's cover thumbnail.
 */
const CAPTURE_BRIDGE_SCRIPT = `<script data-companion-runtime="1">(function(){function drawFit(src,sw,sh){var ow=960,oh=540;var c=document.createElement('canvas');c.width=ow;c.height=oh;var ctx=c.getContext('2d');var bg=getComputedStyle(document.body).backgroundColor||'#0f172a';ctx.fillStyle=(bg==='rgba(0, 0, 0, 0)'||bg==='transparent')?'#0f172a':bg;ctx.fillRect(0,0,ow,oh);var scale=Math.min(ow/sw,oh/sh);var dw=Math.round(sw*scale),dh=Math.round(sh*scale);var dx=Math.round((ow-dw)/2),dy=Math.round((oh-dh)/2);ctx.drawImage(src,0,0,sw,sh,dx,dy,dw,dh);var url=c.toDataURL('image/webp',0.88);return(!url||url==='data:,')?c.toDataURL('image/png'):url;}function captureDom(onDone,onErr){try{var sw=Math.max(document.documentElement.scrollWidth||0,document.documentElement.clientWidth||0,800);var sh=Math.max(document.documentElement.scrollHeight||0,document.documentElement.clientHeight||0,450);sw=Math.min(sw,1600);sh=Math.min(sh,1600);var clone=document.documentElement.cloneNode(true);var scripts=clone.querySelectorAll('script');for(var i=0;i<scripts.length;i++)scripts[i].remove();var serialized=new XMLSerializer().serializeToString(clone);var svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+sw+'" height="'+sh+'"><foreignObject width="100%" height="100%">'+serialized+'</foreignObject></svg>';var img=new Image();img.onload=function(){try{onDone(drawFit(img,sw,sh));}catch(e){onErr(e);}};img.onerror=function(e){onErr(e);};img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);}catch(e){onErr(e);}}function snap(auto){var all=Array.prototype.slice.call(document.querySelectorAll('canvas')).filter(function(c){return c.width>0&&c.height>0;});var fg=all.filter(function(c){return !c.hasAttribute('data-ck-scene-bg');});var list=fg.length?fg:all;if(list.length){list.sort(function(a,b){return(b.width*b.height)-(a.width*a.height);});try{var c0=list[0];var url=drawFit(c0,c0.width,c0.height);if(url&&url.length>120){window.parent.postMessage({type:auto?'companion:canvas-auto':'companion:canvas-captured',dataUrl:url},'*');return;}}catch(_){}}captureDom(function(url){if(url&&url.length>120){window.parent.postMessage({type:auto?'companion:canvas-auto':'companion:canvas-captured',dataUrl:url},'*');}},function(err){if(!auto)window.parent.postMessage({type:'companion:canvas-error',message:String(err)},'*');});}window.addEventListener('message',function(e){if(e.source===window.parent&&e.data&&e.data.type==='companion:capture-canvas')snap(false);});window.addEventListener('load',function(){setTimeout(function(){snap(true);},1200);});})();</script>`;

/**
 * Lightweight offline visual element inspector for Studio Preview Edit Mode.
 * Dormant until parent sends `{ type: 'companion:inspect-mode', enabled: true }`.
 */
const INSPECT_BRIDGE_SCRIPT = `<script data-companion-runtime="1">(function(){
  var enabled=false;
  var swallowUntil=0;
  var prevCursor='';
  var box=null;
  var tagEl=null;

  function ensureOverlay(){
    if(!box){
      box=document.createElement('div');
      box.setAttribute('data-companion-inspect','1');
      box.style.cssText='position:fixed;pointer-events:none;z-index:2147483646;border:2px solid #3b82f6;background:rgba(59,130,246,0.12);border-radius:4px;box-sizing:border-box;display:none;transition:top 40ms ease,left 40ms ease,width 40ms ease,height 40ms ease;';
      document.documentElement.appendChild(box);
    }
    if(!tagEl){
      tagEl=document.createElement('div');
      tagEl.setAttribute('data-companion-inspect','1');
      tagEl.style.cssText='position:fixed;pointer-events:none;z-index:2147483647;background:#0f172a;color:#f8fafc;font:600 11px/1.2 ui-monospace,SFMono-Regular,Menlo,monospace;padding:3px 7px;border-radius:4px;box-shadow:0 4px 12px rgba(0,0,0,0.28);white-space:nowrap;max-width:280px;overflow:hidden;text-overflow:ellipsis;display:none;';
      document.documentElement.appendChild(tagEl);
    }
  }

  function removeOverlay(){
    if(box&&box.parentNode)box.parentNode.removeChild(box);
    if(tagEl&&tagEl.parentNode)tagEl.parentNode.removeChild(tagEl);
    box=null;
    tagEl=null;
  }

  function getClasses(el){
    if(!el||!el.className)return [];
    var raw=typeof el.className==='string'?el.className:(el.className.baseVal||'');
    return raw.trim().split(/\\s+/).filter(Boolean).slice(0,8);
  }

  function shortSelector(el){
    if(!el||!el.tagName)return 'body';
    var tag=el.tagName.toLowerCase();
    if(el.id)return '#'+el.id;
    var cls=getClasses(el).slice(0,2);
    return tag+(cls.length?'.'+cls.join('.'):'');
  }

  function buildFullSelector(el){
    if(!el||!el.tagName)return 'body';
    if(el.id)return '#'+el.id;
    var part=shortSelector(el);
    var p=el.parentElement;
    if(p&&p.tagName&&p.tagName.toLowerCase()!=='html'&&p.tagName.toLowerCase()!=='body'){
      return shortSelector(p)+' > '+part;
    }
    return part;
  }

  function extractInfo(el, cx, cy){
    var tag=el.tagName?el.tagName.toLowerCase():'div';
    var classes=getClasses(el);
    var text=(el.innerText||el.textContent||'').replace(/\\s+/g,' ').trim().slice(0,180);
    var outer='';
    try{
      outer=(el.outerHTML||'').replace(/\\s+/g,' ').trim();
      if(outer.length>420)outer=outer.slice(0,417)+'...';
    }catch(_){}
    var styles={};
    try{
      var cs=window.getComputedStyle(el);
      var keys=['color','backgroundColor','fontSize','fontWeight','padding','borderRadius','position','display'];
      for(var i=0;i<keys.length;i++){
        var val=cs[keys[i]];
        if(val&&val!=='none'&&val!=='normal'&&val!=='0px'&&val!=='rgba(0, 0, 0, 0)'&&val!=='static'){
          styles[keys[i]]=val;
        }
      }
    }catch(_){}
    var isCK=false;
    var isMascot=false;
    try{
      isCK=Boolean(el.closest&&el.closest('[class*="ck-"],[id^="ck-"],[data-ck]'));
      isMascot=Boolean(el.closest&&el.closest('[class*="cm-"],[data-mascot],[id*="mascot"]'));
    }catch(_){}
    var canvasCoords;
    if(tag==='canvas'){
      try{
        var r=el.getBoundingClientRect();
        if(r.width>0&&r.height>0){
          var cw=el.width||Math.round(r.width);
          var ch=el.height||Math.round(r.height);
          canvasCoords={
            x:Math.round(((cx-r.left)/r.width)*cw),
            y:Math.round(((cy-r.top)/r.height)*ch),
            width:cw,
            height:ch
          };
        }
      }catch(_){}
    }
    return {
      tag:tag,
      id:el.id||undefined,
      classes:classes.length?classes:undefined,
      selector:buildFullSelector(el),
      parentSelector:el.parentElement?shortSelector(el.parentElement):undefined,
      text:text||undefined,
      outerHtml:outer||undefined,
      styles:Object.keys(styles).length?styles:undefined,
      isCompanionKit:isCK||undefined,
      isMascot:isMascot||undefined,
      canvasCoords:canvasCoords
    };
  }

  function highlightTarget(el){
    if(!enabled||!el||el.nodeType!==1||el.getAttribute('data-companion-inspect'))return;
    ensureOverlay();
    var r=el.getBoundingClientRect();
    if(r.width<=0&&r.height<=0){box.style.display='none';tagEl.style.display='none';return;}
    box.style.display='block';
    box.style.top=r.top+'px';
    box.style.left=r.left+'px';
    box.style.width=r.width+'px';
    box.style.height=r.height+'px';
    tagEl.style.display='block';
    tagEl.textContent=shortSelector(el);
    var labelTop=r.top-24;
    if(labelTop<4)labelTop=Math.min(window.innerHeight-24,r.bottom+4);
    var labelLeft=Math.max(4,Math.min(window.innerWidth-160,r.left));
    tagEl.style.top=labelTop+'px';
    tagEl.style.left=labelLeft+'px';
  }

  function setEnabled(next){
    enabled=Boolean(next);
    if(enabled){
      prevCursor=document.documentElement.style.cursor||'';
      document.documentElement.style.cursor='crosshair';
      ensureOverlay();
    }else{
      document.documentElement.style.cursor=prevCursor;
      removeOverlay();
    }
  }

  document.addEventListener('mousemove',function(e){
    if(!enabled)return;
    var el=document.elementFromPoint(e.clientX,e.clientY);
    if(el)highlightTarget(el);
  },true);

  document.addEventListener('pointerdown',function(e){
    if(!enabled)return;
    if(typeof e.button==='number'&&e.button!==0)return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    var el=document.elementFromPoint(e.clientX,e.clientY)||e.target;
    if(el&&el.nodeType===1&&!el.getAttribute('data-companion-inspect')){
      var info=extractInfo(el,e.clientX,e.clientY);
      swallowUntil=Date.now()+280;
      setEnabled(false);
      try{window.parent.postMessage({type:'companion:element-selected',element:info},'*');}catch(_){}
    }
  },true);

  ['mousedown','mouseup','pointerup','click'].forEach(function(evt){
    document.addEventListener(evt,function(e){
      if(enabled||Date.now()<swallowUntil){
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
      }
    },true);
  });

  window.addEventListener('keydown',function(e){
    if(!enabled)return;
    if(e.key==='Escape'){
      e.preventDefault();
      e.stopPropagation();
      setEnabled(false);
      try{window.parent.postMessage({type:'companion:inspect-cancel'},'*');}catch(_){}
    }
  },true);

  window.addEventListener('message',function(e){
    if(e.source===window.parent&&e.data&&e.data.type==='companion:inspect-mode'){
      setEnabled(Boolean(e.data.enabled));
    }
  });
})();</script>`;

/** Computes exact 1-based line number of a marker string inside `doc`, replacing it with the JS line offset. */
function finalizeJsOffsetMarker(doc: string): string {
  const marker = '__COMPANION_JS_OFFSET_PLACEHOLDER__';
  const idx = doc.indexOf(marker);
  if (idx === -1) return doc;
  // User JS starts on the line right after `<script>\n` which follows the offset script line
  const before = doc.slice(0, idx);
  const markerLine = before.split('\n').length;
  // Offset script is on `markerLine`, `<script>` is on `markerLine + 1`, user JS line 1 is `markerLine + 2`
  const jsStartLine = markerLine + 2;
  return doc.replace(marker, String(jsStartLine));
}

/**
 * Compiles separate HTML, CSS, and JavaScript source files into a single
 * self-contained HTML5 document ready for sandboxed iframe execution or
 * publishing as an `interactive_html` asset.
 */
export function compileProjectToHtml(
  files: StudioProjectFiles,
  options: {
    title?: string;
    withConsoleBridge?: boolean;
    withCaptureScript?: boolean;
    withMascotKit?: boolean;
    withCompanionKit?: boolean;
  } = {}
): string {
  const html = files.html.trim();
  const css = files.css.trim();
  const js = files.js.trim();
  if (!html && !css && !js) return '';

  const safeTitle = (options.title || 'Companion Interactive')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const styleBlock = css ? `<style>\n${css}\n</style>` : '';
  // Escape closing script tags inside user JS so they never prematurely close the script block.
  const safeJs = js.replace(/<\/script>/gi, '<\\/script>');
  const offsetTag =
    safeJs && options.withConsoleBridge
      ? `<script data-companion-runtime="1">window.__COMPANION_JS_OFFSET__=__COMPANION_JS_OFFSET_PLACEHOLDER__;</script>\n`
      : '';
  const sourceUrlComment = options.withConsoleBridge ? '\n//# sourceURL=script.js' : '';
  const scriptBlock = safeJs ? `${offsetTag}<script>\n${safeJs}${sourceUrlComment}\n</script>` : '';
  const needsCompanionKit =
    options.withCompanionKit ||
    /\bCompanionKit\b/.test(html) ||
    /\bCompanionKit\b/.test(js);
  const needsMascotRuntime =
    options.withMascotKit ||
    needsCompanionKit ||
    /\bCompanionMascots\b/.test(html) ||
    /\bCompanionMascots\b/.test(js);
  const mascotScript = needsMascotRuntime ? buildMascotRuntimeScript() : '';
  const companionKitScript = needsCompanionKit ? buildCompanionKitRuntimeScript() : '';
  const headExtras = [
    SANDBOX_RUNTIME_SHIM,
    options.withConsoleBridge ? CONSOLE_BRIDGE_SCRIPT : '',
    mascotScript,
    companionKitScript,
    styleBlock,
  ]
    .filter(Boolean)
    .join('\n');
  const bodyExtras = [
    scriptBlock,
    options.withCaptureScript ? CAPTURE_BRIDGE_SCRIPT : '',
    options.withConsoleBridge ? INSPECT_BRIDGE_SCRIPT : '',
  ]
    .filter(Boolean)
    .join('\n');

  // If the user pasted a full <!DOCTYPE html> or <html> document, inject CSS/JS cleanly.
  if (/<html[\s>]/i.test(html) || /<!doctype\s+html/i.test(html)) {
    let doc = html;
    if (headExtras) {
      if (/<\/head>/i.test(doc)) {
        doc = doc.replace(/<\/head>/i, `${headExtras}\n</head>`);
      } else if (/<body[\s>]/i.test(doc)) {
        doc = doc.replace(/<body([^>]*)>/i, `<head>${headExtras}</head><body$1>`);
      } else {
        doc = `${headExtras}\n${doc}`;
      }
    }
    if (bodyExtras) {
      if (/<\/body>/i.test(doc)) {
        doc = doc.replace(/<\/body>/i, `${bodyExtras}\n</body>`);
      } else {
        doc = `${doc}\n${bodyExtras}`;
      }
    }
    return finalizeJsOffsetMarker(doc);
  }

  const assembled = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  ${headExtras}
</head>
<body>
${html}
${bodyExtras}
</body>
</html>`;
  return finalizeJsOffsetMarker(assembled);
}

/**
 * Splits an existing single-file HTML bundle back into separate HTML, CSS, and
 * JS tabs when editing legacy posts that didn't store `metadata.studioFiles`.
 */
export function extractProjectFromHtml(rawHtml: string): StudioProjectFiles {
  const trimmed = rawHtml.trim();
  if (!trimmed) return { ...EMPTY_STUDIO_FILES };

  const cssParts: string[] = [];
  const jsParts: string[] = [];

  let stripped = trimmed.replace(
    /<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/gi,
    (_m, attrs: string, inner: string) => {
      const clean = inner.trim();
      const isRuntime =
        /data-companion-runtime/i.test(attrs) ||
        clean.includes('__COMPANION_JS_OFFSET__') ||
        clean.includes('companion:studio-console') ||
        clean.includes('companion:capture-canvas') ||
        clean.includes('companion:inspect-mode') ||
        clean.includes('window.CompanionMascots=') ||
        clean.includes('window.CompanionKit=');
      if (clean && !isRuntime) {
        jsParts.push(clean.replace(/\n?\/\/#\s*sourceURL=script\.js\s*$/i, '').trim());
      }
      return '';
    }
  );

  stripped = stripped.replace(/<style([^>]*)>([\s\S]*?)<\/style>/gi, (_m, attrs: string, inner: string) => {
    const clean = inner.trim();
    const isRuntimeStyle = /data-companion-runtime/i.test(attrs) || clean.includes('.ck-backdrop{');
    if (clean && !isRuntimeStyle) cssParts.push(clean);
    return '';
  });

  const bodyMatch = stripped.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const htmlBody = bodyMatch ? bodyMatch[1].trim() : stripped.trim();

  return {
    html: htmlBody,
    css: cssParts.join('\n\n'),
    js: jsParts.join('\n\n'),
  };
}
