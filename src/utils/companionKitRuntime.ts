/**
 * @file src/utils/companionKitRuntime.ts
 * Generates the zero-dependency, offline-safe `window.CompanionKit` runtime
 * injected into compiled HTML5 Code Studio builds. Gives games and lessons
 * ready-made Themes, Modals & HUD, Web Audio FX + Confetti, Verified Islamic
 * Datasets, and HiDPI Canvas / Touch / Best-Score helpers in 1-line calls.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import {
  ADAB_MANNERS,
  CAMBRIDGE_ENGLISH,
  CAMBRIDGE_MATH,
  CAMBRIDGE_SCIENCE,
  COMPANION_THEMES,
  DAILY_DUAS,
  FIVE_PILLARS,
  HIJAIYAH_LETTERS,
  WORLD_GEOGRAPHY,
  WUDU_STEPS,
} from './companionKitData.ts';
import {
  buildCompanionKitExtraJs,
  COMPANION_KIT_EXTRA_CSS,
} from './companionKitModules.ts';
import { buildCompanionSceneRuntimeJs } from './companionSceneRuntime.ts';

const COMPANION_KIT_CSS = `
:root{--ck-bg:#f8fafc;--ck-bg-grad:#f8fafc;--ck-surface:#ffffff;--ck-surface-soft:#f1f5f9;--ck-border:#e2e8f0;--ck-text:#0f172a;--ck-muted:#475569;--ck-accent:#1d4ed8;--ck-accent-2:#0f766e;--ck-accent-ink:#ffffff;--ck-success:#047857;--ck-warn:#b45309;--ck-danger:#b91c1c;--ck-radius:8px;--ck-shadow:0 1px 2px rgba(15,23,42,0.06),0 8px 24px rgba(15,23,42,0.05);--ck-font-display:'Plus Jakarta Sans','DM Sans',system-ui,-apple-system,'Segoe UI',Tahoma,'Noto Naskh Arabic',sans-serif;--ck-font:'Plus Jakarta Sans','DM Sans',system-ui,-apple-system,'Segoe UI',Tahoma,'Noto Naskh Arabic',sans-serif;}
.ck-themed,body.ck-themed{margin:0;min-height:100%;background:var(--ck-bg-grad);color:var(--ck-text);font-family:var(--ck-font);-webkit-font-smoothing:antialiased;}
.ck-hud{position:fixed;top:10px;left:10px;right:10px;z-index:900;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:7px 12px;border-radius:var(--ck-radius);background:var(--ck-surface);border:1px solid var(--ck-border);box-shadow:var(--ck-shadow);font-family:var(--ck-font);color:var(--ck-text);}
.ck-hud-group{display:flex;align-items:center;gap:12px;flex-wrap:wrap;min-width:0;}
.ck-hud-stat{display:inline-flex;align-items:center;gap:5px;font-size:13px;font-weight:700;font-variant-numeric:tabular-nums;}
.ck-hud-label{font-size:11.5px;font-weight:600;color:var(--ck-muted);}
.ck-hud-prog{width:92px;height:6px;border-radius:99px;background:var(--ck-surface-soft);overflow:hidden;}
.ck-hud-prog-fill{height:100%;border-radius:99px;background:var(--ck-accent);transition:width .2s ease;}
.ck-hud-btn{border:1px solid var(--ck-border);background:var(--ck-surface-soft);color:var(--ck-text);border-radius:calc(var(--ck-radius) - 2px);height:30px;min-width:30px;padding:0 9px;font-size:12px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:4px;transition:transform .12s ease,opacity .14s ease;}
.ck-hud-btn:hover{opacity:.88;}
.ck-hud-btn:active{transform:scale(.96);}
.ck-backdrop{position:fixed;inset:0;z-index:950;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(10,16,28,0.56);backdrop-filter:blur(4px);font-family:var(--ck-font);animation:ckFadeIn .16s ease;}
.ck-modal{width:100%;max-width:420px;border-radius:calc(var(--ck-radius) + 4px);padding:24px 24px 22px;text-align:center;background:var(--ck-surface);color:var(--ck-text);border:1px solid var(--ck-border);box-shadow:var(--ck-shadow);animation:ckPopIn .18s cubic-bezier(.16,1,.3,1);}
.ck-modal-mascot{display:flex;justify-content:center;margin-bottom:8px;}
.ck-modal-badge{display:block;font-size:12px;font-weight:600;color:var(--ck-accent);margin-bottom:6px;letter-spacing:.01em;}
.ck-modal-title{margin:0 0 6px;font-family:var(--ck-font-display);font-size:22px;line-height:1.2;font-weight:800;letter-spacing:-0.02em;text-wrap:balance;}
.ck-modal-sub{margin:0 0 14px;font-size:13.5px;line-height:1.55;color:var(--ck-muted);}
.ck-modal-stars{display:flex;justify-content:center;gap:8px;margin:6px 0 12px;font-size:28px;line-height:1;}
.ck-modal-star{transition:transform .2s ease;}
.ck-modal-star.off{opacity:.22;}
.ck-modal-score{display:inline-flex;align-items:center;gap:14px;padding:8px 16px;border-radius:var(--ck-radius);background:var(--ck-surface-soft);border:1px solid var(--ck-border);margin-bottom:16px;font-size:13px;font-weight:700;font-variant-numeric:tabular-nums;}
.ck-modal-hint{font-size:12px;color:var(--ck-muted);margin:0 0 14px;}
.ck-modal-actions{display:flex;justify-content:center;gap:8px;flex-wrap:wrap;}
.ck-btn{border:1px solid transparent;border-radius:var(--ck-radius);padding:10px 20px;font-size:13.5px;font-weight:700;cursor:pointer;background:var(--ck-accent);color:var(--ck-accent-ink);font-family:var(--ck-font);transition:transform .12s ease,opacity .14s ease;}
.ck-btn:hover{opacity:.92;}
.ck-btn:active{transform:scale(.97);}
.ck-btn-secondary{border:1px solid var(--ck-border);background:var(--ck-surface-soft);color:var(--ck-text);}
.ck-toast{position:fixed;left:50%;bottom:20px;z-index:980;transform:translateX(-50%);padding:8px 14px;border-radius:var(--ck-radius);font-size:13px;font-weight:600;background:var(--ck-surface);color:var(--ck-text);border:1px solid var(--ck-border);box-shadow:var(--ck-shadow);font-family:var(--ck-font);pointer-events:none;animation:ckPopIn .16s ease;}
.ck-float{
  position:fixed;z-index:985;pointer-events:none;font-family:var(--ck-font);
  font-size:16px;font-weight:800;text-shadow:0 2px 8px rgba(0,0,0,.18);
  transform:translate(-50%,-50%);animation:ckFloatUp .85s ease-out forwards;
}
.ck-particle{
  position:fixed;z-index:984;pointer-events:none;border-radius:3px;
  animation:ckBurst var(--ck-dur,900ms) cubic-bezier(.16,.8,.3,1) forwards;
}
.ck-touch{
  position:fixed;left:0;right:0;bottom:12px;z-index:910;pointer-events:none;
  display:flex;align-items:flex-end;justify-content:space-between;padding:0 14px;gap:12px;
}
.ck-touch-pad{display:flex;gap:10px;pointer-events:auto;}
.ck-touch-btn{
  width:56px;height:56px;border-radius:16px;border:1px solid var(--ck-border);
  background:var(--ck-surface);color:var(--ck-text);font-size:20px;font-weight:800;
  box-shadow:var(--ck-shadow);cursor:pointer;user-select:none;-webkit-user-select:none;
  touch-action:none;display:flex;align-items:center;justify-content:center;
}
.ck-touch-btn.wide{width:auto;min-width:86px;padding:0 18px;font-size:14px;background:var(--ck-accent);color:var(--ck-accent-ink);border:none;}
.ck-touch-btn:active{transform:scale(.92);}
@keyframes ckFadeIn{from{opacity:0}to{opacity:1}}
@keyframes ckPopIn{from{opacity:0;transform:scale(.92) translateY(8px)}to{opacity:1;transform:scale(1) translateY(0)}}
@keyframes ckFloatUp{0%{opacity:1;transform:translate(-50%,-50%) scale(.95)}100%{opacity:0;transform:translate(-50%,-115%) scale(1.08)}}
@keyframes ckBurst{0%{opacity:1;transform:translate(0,0) rotate(0deg)}100%{opacity:0;transform:translate(var(--ck-dx,0px),var(--ck-dy,120px)) rotate(var(--ck-rot,260deg))}}
`.trim();

/**
 * Generates the compact offline `<style>` + `<script>` runtime for `window.CompanionKit`.
 * Safe inside sandboxed Blob/srcdoc iframes with zero external requests.
 */
export function buildCompanionKitRuntimeScript(): string {
  const payload = JSON.stringify({
    themes: COMPANION_THEMES,
    data: {
      english: CAMBRIDGE_ENGLISH,
      science: CAMBRIDGE_SCIENCE,
      math: CAMBRIDGE_MATH,
      geography: WORLD_GEOGRAPHY,
      hijaiyah: HIJAIYAH_LETTERS,
      duas: DAILY_DUAS,
      wudu: WUDU_STEPS,
      pillars: FIVE_PILLARS,
      adab: ADAB_MANNERS,
    },
  }).replace(/<\/script>/gi, '<\\/script>');

  const safeCss = `${COMPANION_KIT_CSS}\n${COMPANION_KIT_EXTRA_CSS}`.replace(
    /<\/style>/gi,
    '<\\/style>'
  );
  const extraJs = buildCompanionKitExtraJs().replace(/<\/script>/gi, '<\\/script>');
  const sceneJs = buildCompanionSceneRuntimeJs().replace(/<\/script>/gi, '<\\/script>');

  return `<style data-companion-runtime="1">${safeCss}</style>
<script data-companion-runtime="1">(function(){
  var KIT=${payload};
  var currentTheme='mint-garden';
  var muted=false;
  var audioCtx=null;
  var activeModal=null;
  var activeHud=null;
  var activeTouch=null;
  var toastTimer=null;
  var activeToast=null;

  function clone(v){return JSON.parse(JSON.stringify(v));}
  function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}

  // 1. Theme Engine (12 genre-matched studio themes)
  function normTheme(name){
    var s=String(name||'slate-pro').trim().toLowerCase();
    if(KIT.themes[s])return s;
    if(s.indexOf('obsidian')!==-1||s.indexOf('keynote')!==-1||s.indexOf('pitch')!==-1||s.indexOf('solid')!==-1)return 'solid-obsidian';
    if(s.indexOf('nordic')!==-1||s.indexOf('minimal')!==-1||s.indexOf('studio')!==-1||s.indexOf('website')!==-1||s.indexOf('timer')!==-1)return 'nordic-studio';
    if(s.indexOf('science')!==-1||s.indexOf('lab')!==-1||s.indexOf('physics')!==-1||s.indexOf('chem')!==-1||s.indexOf('sim')!==-1)return 'science-lab';
    if(s.indexOf('arcade')!==-1||s.indexOf('space')!==-1||s.indexOf('shooter')!==-1||s.indexOf('action')!==-1)return 'arcade-midnight';
    if(s.indexOf('felt')!==-1||s.indexOf('table')!==-1||s.indexOf('card')!==-1||s.indexOf('chess')!==-1||s.indexOf('board')!==-1)return 'tabletop-felt';
    if(s.indexOf('retro')!==-1||s.indexOf('pixel')!==-1||s.indexOf('8bit')!==-1||s.indexOf('maze')!==-1||s.indexOf('snake')!==-1)return 'retro-pixel';
    if(s.indexOf('slate')!==-1||s.indexOf('pro')!==-1||s.indexOf('cambridge')!==-1||s.indexOf('academic')!==-1||s.indexOf('exam')!==-1||s.indexOf('deck')!==-1)return 'slate-pro';
    if(s.indexOf('night')!==-1||s.indexOf('dark')!==-1||s.indexOf('lantern')!==-1||s.indexOf('astro')!==-1)return 'lantern-night';
    if(s.indexOf('gold')!==-1||s.indexOf('desert')!==-1||s.indexOf('history')!==-1||s.indexOf('story')!==-1||s.indexOf('islamic')!==-1||s.indexOf('arabic')!==-1)return 'desert-gold';
    if(s.indexOf('sky')!==-1||s.indexOf('blue')!==-1||s.indexOf('meadow')!==-1||s.indexOf('geo')!==-1||s.indexOf('math')!==-1)return 'sky-meadow';
    if(s.indexOf('paper')!==-1||s.indexOf('study')!==-1||s.indexOf('worksheet')!==-1||s.indexOf('print')!==-1||s.indexOf('book')!==-1)return 'paper-study';
    if(s.indexOf('mint')!==-1||s.indexOf('garden')!==-1||s.indexOf('quiz')!==-1||s.indexOf('kid')!==-1)return 'mint-garden';
    return 'slate-pro';
  }
  function applyTheme(name){
    var id=normTheme(name);
    var t=KIT.themes[id];
    currentTheme=id;
    var root=document.documentElement;
    root.style.setProperty('--ck-bg',t.bg);
    root.style.setProperty('--ck-bg-grad',t.bgGrad);
    root.style.setProperty('--ck-surface',t.surface);
    root.style.setProperty('--ck-surface-soft',t.surfaceSoft);
    root.style.setProperty('--ck-border',t.border);
    root.style.setProperty('--ck-text',t.text);
    root.style.setProperty('--ck-muted',t.muted);
    root.style.setProperty('--ck-accent',t.accent);
    root.style.setProperty('--ck-accent-2',t.accent2);
    root.style.setProperty('--ck-accent-ink',t.accentInk);
    root.style.setProperty('--ck-success',t.success);
    root.style.setProperty('--ck-warn',t.warn);
    root.style.setProperty('--ck-danger',t.danger);
    root.style.setProperty('--ck-radius',t.radius||'8px');
    root.style.setProperty('--ck-font-display',t.fontDisplay||t.fontBody);
    root.style.setProperty('--ck-font',t.fontBody);
    root.style.setProperty('--ck-shadow',t.shadow);
    root.setAttribute('data-ck-theme',id);
    if(document.body){document.body.classList.add('ck-themed');}
    else{window.addEventListener('DOMContentLoaded',function(){if(document.body)document.body.classList.add('ck-themed');},{once:true});}
    return id;
  }

  // 2. Web Audio FX & Visual Celebrations
  function ensureAudio(){
    if(muted)return null;
    try{
      var AC=window.AudioContext||window.webkitAudioContext;
      if(!AC)return null;
      if(!audioCtx)audioCtx=new AC();
      if(audioCtx.state==='suspended')audioCtx.resume();
      return audioCtx;
    }catch(_){return null;}
  }
  function tone(freq,dur,type,vol,delay,slideTo){
    var ctx=ensureAudio();
    if(!ctx)return;
    try{
      var now=ctx.currentTime+(delay||0);
      var osc=ctx.createOscillator();
      var gain=ctx.createGain();
      osc.type=type||'sine';
      osc.frequency.setValueAtTime(freq,now);
      if(slideTo)osc.frequency.exponentialRampToValueAtTime(slideTo,now+dur);
      gain.gain.setValueAtTime(0.0001,now);
      gain.gain.linearRampToValueAtTime(vol||0.12,now+0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001,now+dur);
      osc.connect(gain);gain.connect(ctx.destination);
      osc.start(now);osc.stop(now+dur+0.02);
    }catch(_){}
  }
  function playSound(kind){
    if(muted)return;
    var k=String(kind||'tap').toLowerCase();
    if(k==='correct'||k==='good'){
      tone(523.25,0.12,'triangle',0.13,0);
      tone(659.25,0.14,'triangle',0.13,0.08);
      tone(783.99,0.2,'triangle',0.14,0.16);
    }else if(k==='wrong'||k==='tryagain'||k==='miss'){
      tone(290,0.14,'sine',0.1,0,220);
      tone(210,0.18,'sine',0.09,0.11,175);
    }else if(k==='jump'||k==='hop'){
      tone(310,0.16,'sine',0.11,0,620);
    }else if(k==='star'||k==='coin'||k==='pickup'){
      tone(880,0.09,'sine',0.11,0);
      tone(1174.66,0.16,'triangle',0.12,0.07);
    }else if(k==='win'||k==='levelup'||k==='celebrate'){
      tone(523.25,0.12,'triangle',0.13,0);
      tone(659.25,0.12,'triangle',0.13,0.1);
      tone(783.99,0.14,'triangle',0.13,0.2);
      tone(1046.5,0.3,'triangle',0.15,0.3);
    }else{
      tone(520,0.06,'sine',0.07,0,460);
    }
  }
  function syncHudMute(){
    if(activeHud&&activeHud._muteBtn){
      activeHud._muteBtn.textContent=muted?'🔇':'🔊';
      activeHud._muteBtn.title=muted?'Unmute sound':'Mute sound';
    }
  }
  function spawnParticles(x,y,count,colors,spreadY){
    if(!document.body)return;
    var n=Math.min(48,Math.max(4,Number(count)||20));
    var frag=document.createDocumentFragment();
    var nodes=[];
    for(var i=0;i<n;i++){
      var p=document.createElement('div');
      p.className='ck-particle';
      var size=6+Math.random()*6;
      var angle=Math.random()*Math.PI*2;
      var speed=45+Math.random()*130;
      var dx=Math.cos(angle)*speed;
      var dy=Math.sin(angle)*speed+(spreadY||80);
      var dur=650+Math.round(Math.random()*650);
      p.style.cssText='left:'+x+'px;top:'+y+'px;width:'+size+'px;height:'+(size*0.7)+'px;background:'+colors[i%colors.length]+';--ck-dx:'+dx.toFixed(1)+'px;--ck-dy:'+dy.toFixed(1)+'px;--ck-rot:'+(Math.round(Math.random()*540-270))+'deg;--ck-dur:'+dur+'ms;';
      frag.appendChild(p);nodes.push(p);
    }
    document.body.appendChild(frag);
    setTimeout(function(){for(var j=0;j<nodes.length;j++){if(nodes[j].parentNode)nodes[j].parentNode.removeChild(nodes[j]);}},1450);
  }
  function confetti(count){
    var w=window.innerWidth||640;
    spawnParticles(w*0.5,Math.min(180,(window.innerHeight||480)*0.28),count||32,['#0f9d8a','#f5b82e','#10b981','#38bdf8','#f472b6','#fb923c'],180);
  }
  function starBurst(x,y,count){
    var cx=typeof x==='number'?x:(window.innerWidth||640)*0.5;
    var cy=typeof y==='number'?y:(window.innerHeight||480)*0.45;
    spawnParticles(cx,cy,count||14,['#f5b82e','#fde047','#10b981','#38bdf8'],10);
  }
  function floatText(text,x,y,color){
    if(!document.body)return;
    var el=document.createElement('div');
    el.className='ck-float';
    el.textContent=String(text||'');
    el.style.left=(typeof x==='number'?x:(window.innerWidth||640)*0.5)+'px';
    el.style.top=(typeof y==='number'?y:(window.innerHeight||480)*0.45)+'px';
    el.style.color=color||'var(--ck-accent)';
    document.body.appendChild(el);
    setTimeout(function(){if(el.parentNode)el.parentNode.removeChild(el);},900);
  }
  function speak(text,lang){
    if(muted||!text)return;
    try{
      if(!window.speechSynthesis||typeof SpeechSynthesisUtterance==='undefined')return;
      window.speechSynthesis.cancel();
      var u=new SpeechSynthesisUtterance(String(text));
      var isAr=/[\\u0600-\\u06FF]/.test(String(text));
      u.lang=lang||(isAr?'ar-SA':'en-US');
      u.rate=isAr?0.85:0.95;
      window.speechSynthesis.speak(u);
    }catch(_){}
  }

  // 3. Built-In Modals, HUD & Toast UI
  function hideModal(){
    if(activeModal&&activeModal.parentNode)activeModal.parentNode.removeChild(activeModal);
    activeModal=null;
  }
  function mascotHtml(character,mood,size){
    if(!character)return '';
    if(window.CompanionMascots&&typeof window.CompanionMascots.svg==='function'){
      return '<div class="ck-modal-mascot">'+window.CompanionMascots.svg(character,mood||'wave',size||82)+'</div>';
    }
    return '';
  }
  function openModal(html,handlers){
    hideModal();
    var backdrop=document.createElement('div');
    backdrop.className='ck-backdrop';
    backdrop.innerHTML='<div class="ck-modal" role="dialog" aria-modal="true">'+html+'</div>';
    backdrop.addEventListener('click',function(e){
      if(e.target===backdrop&&handlers&&handlers.dismissable){hideModal();if(handlers.onClose)handlers.onClose();}
    });
    if(handlers&&handlers.onPrimary){
      var pBtn=backdrop.querySelector('[data-ck-primary]');
      if(pBtn)pBtn.addEventListener('click',function(){playSound('tap');hideModal();handlers.onPrimary();});
    }
    if(handlers&&handlers.onSecondary){
      var sBtn=backdrop.querySelector('[data-ck-secondary]');
      if(sBtn)sBtn.addEventListener('click',function(){playSound('tap');hideModal();handlers.onSecondary();});
    }
    document.body.appendChild(backdrop);
    activeModal=backdrop;
    var focusEl=backdrop.querySelector('[data-ck-primary]');
    if(focusEl)setTimeout(function(){try{focusEl.focus();}catch(_){}},20);
  }
  function showStart(opts){
    opts=opts||{};
    if(opts.theme)applyTheme(opts.theme);
    var html=''
      +(opts.mascot===false?'':mascotHtml(opts.mascot||'nuri',opts.mood||'wave',86))
      +(opts.badge?'<div class="ck-modal-badge">'+esc(opts.badge)+'</div>':'')
      +'<h2 class="ck-modal-title">'+esc(opts.title||'Ready to Play?')+'</h2>'
      +(opts.subtitle?'<p class="ck-modal-sub">'+esc(opts.subtitle)+'</p>':'')
      +(opts.controlsHint?'<p class="ck-modal-hint">'+esc(opts.controlsHint)+'</p>':'')
      +'<div class="ck-modal-actions"><button type="button" class="ck-btn" data-ck-primary="1">'+esc(opts.buttonText||'Start Playing')+'</button></div>';
    openModal(html,{onPrimary:opts.onStart||function(){},dismissable:false});
  }
  function showEnd(opts){
    opts=opts||{};
    var stars=Math.max(0,Math.min(3,Math.round(Number(opts.stars!=null?opts.stars:(opts.won===false?1:3)))));
    var won=opts.won!==undefined?Boolean(opts.won):stars>=2;
    if(won){playSound('win');confetti(28);}else{playSound('tryAgain');}
    var starRow='<div class="ck-modal-stars" aria-label="'+stars+' out of 3 stars">';
    for(var i=1;i<=3;i++){
      starRow+='<span class="ck-modal-star'+(i<=stars?'':' off')+'">★</span>';
    }
    starRow+='</div>';
    var scoreParts=[];
    if(opts.score!=null)scoreParts.push('<span>Score: '+esc(opts.score)+'</span>');
    if(opts.bestScore!=null)scoreParts.push('<span>Best: '+esc(opts.bestScore)+'</span>');
    var scoreBar=scoreParts.length?'<div class="ck-modal-score">'+scoreParts.join('<span>·</span>')+'</div>':'';
    var html=''
      +(opts.mascot===false?'':mascotHtml(opts.mascot||'rafi',won?'celebrate':'encourage',86))
      +'<h2 class="ck-modal-title">'+esc(opts.title||(won?'Great Job!':'Good Try!'))+'</h2>'
      +starRow
      +(opts.subtitle?'<p class="ck-modal-sub">'+esc(opts.subtitle)+'</p>':'')
      +scoreBar
      +'<div class="ck-modal-actions">'
      +'<button type="button" class="ck-btn" data-ck-primary="1">'+esc(opts.buttonText||'Play Again')+'</button>'
      +(opts.secondaryText?'<button type="button" class="ck-btn ck-btn-secondary" data-ck-secondary="1">'+esc(opts.secondaryText)+'</button>':'')
      +'</div>';
    openModal(html,{onPrimary:opts.onReplay||function(){},onSecondary:opts.onSecondary,dismissable:false});
  }
  function showModal(opts){
    opts=opts||{};
    var html=''
      +mascotHtml(opts.mascot,opts.mood||'thinking',72)
      +'<h2 class="ck-modal-title">'+esc(opts.title||'Notice')+'</h2>'
      +(opts.body?'<p class="ck-modal-sub">'+esc(opts.body)+'</p>':'')
      +'<div class="ck-modal-actions"><button type="button" class="ck-btn" data-ck-primary="1">'+esc(opts.buttonText||'Continue')+'</button></div>';
    openModal(html,{onPrimary:opts.onClose||function(){},onClose:opts.onClose,dismissable:true});
  }
  function toast(text,tone){
    if(!document.body)return;
    if(activeToast&&activeToast.parentNode)activeToast.parentNode.removeChild(activeToast);
    if(toastTimer)clearTimeout(toastTimer);
    var el=document.createElement('div');
    el.className='ck-toast';
    el.textContent=String(text||'');
    if(tone==='success')el.style.borderColor='var(--ck-success)';
    else if(tone==='warn')el.style.borderColor='var(--ck-warn)';
    document.body.appendChild(el);
    activeToast=el;
    toastTimer=setTimeout(function(){if(activeToast&&activeToast.parentNode)activeToast.parentNode.removeChild(activeToast);activeToast=null;},2200);
  }
  function mountHud(opts){
    if(activeHud&&activeHud.el&&activeHud.el.parentNode)activeHud.el.parentNode.removeChild(activeHud.el);
    var state=Object.assign({score:null,stars:null,lives:null,maxLives:3,streak:null,progress:null,label:'',showMute:true},opts||{});
    var el=document.createElement('div');
    el.className='ck-hud';
    var left=document.createElement('div');left.className='ck-hud-group';
    var right=document.createElement('div');right.className='ck-hud-group';
    el.appendChild(left);el.appendChild(right);
    var muteBtn=null;
    function render(){
      left.innerHTML='';right.innerHTML='';
      if(state.label){
        var lb=document.createElement('span');lb.className='ck-hud-stat';lb.textContent=String(state.label);left.appendChild(lb);
      }
      if(state.score!=null){
        var sc=document.createElement('span');sc.className='ck-hud-stat';sc.innerHTML='<span class="ck-hud-label">Score</span> '+esc(state.score);left.appendChild(sc);
      }
      if(state.stars!=null){
        var st=document.createElement('span');st.className='ck-hud-stat';st.textContent='⭐ '+state.stars;left.appendChild(st);
      }
      if(state.streak!=null&&Number(state.streak)>1){
        var sk=document.createElement('span');sk.className='ck-hud-stat';sk.textContent='🔥 '+state.streak;left.appendChild(sk);
      }
      if(state.lives!=null){
        var maxL=Math.max(Number(state.maxLives)||3,Number(state.lives)||0);
        var hearts='';
        for(var i=0;i<maxL;i++)hearts+=(i<Number(state.lives)?'❤️':'🤍');
        var lv=document.createElement('span');lv.className='ck-hud-stat';lv.textContent=hearts;left.appendChild(lv);
      }
      if(state.progress!=null){
        var pct=Math.max(0,Math.min(100,Number(state.progress)||0));
        var pr=document.createElement('div');pr.className='ck-hud-prog';
        pr.innerHTML='<div class="ck-hud-prog-fill" style="width:'+pct+'%"></div>';
        right.appendChild(pr);
      }
      if(state.showMute!==false){
        muteBtn=document.createElement('button');muteBtn.type='button';muteBtn.className='ck-hud-btn';
        muteBtn.textContent=muted?'🔇':'🔊';muteBtn.title=muted?'Unmute sound':'Mute sound';
        muteBtn.addEventListener('click',function(){muted=!muted;syncHudMute();});
        right.appendChild(muteBtn);
      }
      if(typeof state.onPause==='function'){
        var pb=document.createElement('button');pb.type='button';pb.className='ck-hud-btn';
        pb.textContent='⏸';pb.title='Pause';pb.addEventListener('click',function(){playSound('tap');state.onPause();});
        right.appendChild(pb);
      }
      if(typeof state.onReset==='function'){
        var rb=document.createElement('button');rb.type='button';rb.className='ck-hud-btn';
        rb.textContent='↻';rb.title='Restart';rb.addEventListener('click',function(){playSound('tap');state.onReset();});
        right.appendChild(rb);
      }
      if(activeHud)activeHud._muteBtn=muteBtn;
    }
    var handle={
      el:el,
      _muteBtn:null,
      set:function(patch){Object.assign(state,patch||{});render();},
      destroy:function(){if(el.parentNode)el.parentNode.removeChild(el);if(activeHud===handle)activeHud=null;}
    };
    activeHud=handle;
    render();
    document.body.appendChild(el);
    return handle;
  }

  // 4. Data Helpers & Verified Math Quiz Generator
  function shuffle(arr){
    var copy=Array.isArray(arr)?arr.slice():[];
    for(var i=copy.length-1;i>0;i--){
      var j=Math.floor(Math.random()*(i+1));
      var tmp=copy[i];copy[i]=copy[j];copy[j]=tmp;
    }
    return copy;
  }
  function pickRandom(arr,count){
    var s=shuffle(arr);
    return count==null?s[0]:s.slice(0,Math.max(0,count));
  }
  function makeMathQuiz(opts){
    opts=opts||{};
    var count=Math.min(30,Math.max(1,Number(opts.count)||8));
    var stage=Math.min(8,Math.max(1,Number(opts.stage)||3));
    var topic=String(opts.topic||'mixed').toLowerCase();
    var out=[];
    var ops=topic==='add'?['+']:topic==='sub'?['-']:topic==='multiply'||topic==='mul'?['x']:topic==='divide'||topic==='div'?['/']:stage<=2?['+','-']:['+','-','x','/'];
    for(var i=0;i<count;i++){
      var op=ops[i%ops.length];
      var a=0,b=0,ans=0,prompt='',hint='';
      if(op==='+'){
        var maxA=stage<=2?15:stage<=4?50:120;
        a=2+Math.floor(Math.random()*maxA);b=2+Math.floor(Math.random()*maxA);ans=a+b;
        prompt=a+' + '+b+' = ?';hint='Add the tens and ones carefully.';
      }else if(op==='-'){
        var maxS=stage<=2?20:stage<=4?60:140;
        a=5+Math.floor(Math.random()*maxS);b=1+Math.floor(Math.random()*a);ans=a-b;
        prompt=a+' − '+b+' = ?';hint='Count back or subtract step by step.';
      }else if(op==='x'){
        var maxM=stage<=3?9:12;
        a=2+Math.floor(Math.random()*(maxM-1));b=2+Math.floor(Math.random()*(maxM-1));ans=a*b;
        prompt=a+' × '+b+' = ?';hint='Think of '+a+' groups of '+b+'.';
      }else{
        var maxD=stage<=4?10:12;
        b=2+Math.floor(Math.random()*(maxD-1));ans=2+Math.floor(Math.random()*(maxD-1));a=b*ans;
        prompt=a+' ÷ '+b+' = ?';hint='Ask: '+b+' times what equals '+a+'?';
      }
      var set=[ans];
      var guard=0;
      while(set.length<4&&guard++<30){
        var delta=(Math.floor(Math.random()*7)-3)||1;
        var cand=Math.max(0,ans+delta*(op==='x'&&Math.random()<0.4?b:1));
        if(set.indexOf(cand)===-1)set.push(cand);
      }
      out.push({prompt:prompt,answer:ans,choices:shuffle(set),hint:hint,stage:stage});
    }
    return out;
  }

  // 5. Canvas, Fixed Loop, Input, Touch Controls & Progress Persistence
  if(typeof CanvasRenderingContext2D!=='undefined'&&!CanvasRenderingContext2D.prototype.roundRect){
    CanvasRenderingContext2D.prototype.roundRect=function(x,y,w,h,r){var rad=Math.min(Array.isArray(r)?r[0]:(Number(r)||0),w*0.5,h*0.5);this.moveTo(x+rad,y);this.lineTo(x+w-rad,y);this.quadraticCurveTo(x+w,y,x+w,y+rad);this.lineTo(x+w,y+h-rad);this.quadraticCurveTo(x+w,y+h,x+w-rad,y+h);this.lineTo(x+rad,y+h);this.quadraticCurveTo(x,y+h,x,y+h-rad);this.lineTo(x,y+rad);this.quadraticCurveTo(x,y,x+rad,y);this.closePath();return this;};
  }
  function setupCanvas(target,opts){
    opts=opts||{};
    var canvas=typeof target==='string'?document.getElementById(target)||document.querySelector(target):target;
    if(!canvas)return null;
    var w=Number(opts.width)||800;
    var h=Number(opts.height)||450;
    var ctx=canvas.getContext('2d');
    canvas.tabIndex=0;
    canvas.style.display='block';
    canvas.style.touchAction='none';
    function resize(){
      var dpr=Math.min(2,window.devicePixelRatio||1);
      canvas.width=Math.round(w*dpr);
      canvas.height=Math.round(h*dpr);
      if(opts.fit!==false){
        var pRect=canvas.parentElement?canvas.parentElement.getBoundingClientRect():null;
        var maxW=(pRect&&pRect.width>120)?Math.min(pRect.width,(window.innerWidth||w)-16):Math.max(240,(window.innerWidth||w)-16);
        var availH=Math.max(180,(window.innerHeight||h)-(activeHud?74:24));
        var scale=Math.min(maxW/w,availH/h);
        canvas.style.width=Math.round(w*scale)+'px';
        canvas.style.height=Math.round(h*scale)+'px';
      }else{
        canvas.style.width=w+'px';
        canvas.style.height=h+'px';
      }
      if(ctx)ctx.setTransform(dpr,0,0,dpr,0,0);
    }
    resize();
    window.addEventListener('resize',resize);
    return {canvas:canvas,ctx:ctx,width:w,height:h,resize:resize};
  }
  function createLoop(onTick,opts){
    opts=opts||{};
    var raf=0,running=false,paused=false,last=0;
    function frame(ts){
      if(!running)return;
      if(!last)last=ts;
      var dt=Math.min(0.05,Math.max(0,(ts-last)/1000));
      last=ts;
      if(!paused&&!document.hidden&&typeof onTick==='function')onTick(dt,ts);
      raf=window.requestAnimationFrame(frame);
    }
    var onVis=function(){if(!document.hidden)last=0;};
    document.addEventListener('visibilitychange',onVis);
    var api={
      start:function(){if(running)return;running=true;paused=false;last=0;raf=window.requestAnimationFrame(frame);},
      stop:function(){running=false;if(raf)window.cancelAnimationFrame(raf);raf=0;document.removeEventListener('visibilitychange',onVis);},
      pause:function(){paused=true;},
      resume:function(){paused=false;last=0;},
      isPaused:function(){return paused;},
      isRunning:function(){return running;}
    };
    if(opts.autoStart!==false)api.start();
    return api;
  }
  function createInput(target,opts){
    opts=opts||{};
    var canvas=typeof target==='string'?document.getElementById(target)||document.querySelector(target):target;
    var w=Number(opts.width)||800,h=Number(opts.height)||450;
    var st={left:false,right:false,up:false,down:false,action:false,pointerDown:false,x:w*0.5,y:h*0.5};
    var setKey=function(k,v,e){
      if(k==='ArrowLeft'||k==='a'||k==='A'){st.left=v;if(e)e.preventDefault();}
      else if(k==='ArrowRight'||k==='d'||k==='D'){st.right=v;if(e)e.preventDefault();}
      else if(k==='ArrowUp'||k==='w'||k==='W'){st.up=v;if(e)e.preventDefault();}
      else if(k==='ArrowDown'||k==='s'||k==='S'){st.down=v;if(e)e.preventDefault();}
      else if(k===' '||k==='Enter'){st.action=v;if(e&&k===' ')e.preventDefault();}
    };
    var onKd=function(e){setKey(e.key,true,e);};
    var onKu=function(e){setKey(e.key,false);};
    window.addEventListener('keydown',onKd);window.addEventListener('keyup',onKu);
    var mapPt=function(e){if(!canvas)return;var r=canvas.getBoundingClientRect();if(r.width>0&&r.height>0){st.x=((e.clientX-r.left)/r.width)*w;st.y=((e.clientY-r.top)/r.height)*h;}};
    var onPd=function(e){st.pointerDown=true;mapPt(e);};
    var onPm=function(e){mapPt(e);};
    var onPu=function(){st.pointerDown=false;};
    if(canvas){canvas.addEventListener('pointerdown',onPd);canvas.addEventListener('pointermove',onPm);window.addEventListener('pointerup',onPu);}
    st.destroy=function(){window.removeEventListener('keydown',onKd);window.removeEventListener('keyup',onKu);if(canvas){canvas.removeEventListener('pointerdown',onPd);canvas.removeEventListener('pointermove',onPm);window.removeEventListener('pointerup',onPu);}};
    return st;
  }
  function bindTouchBtn(btn,onDown,onUp){
    var down=function(e){e.preventDefault();if(onDown)onDown();};
    var up=function(e){e.preventDefault();if(onUp)onUp();};
    btn.addEventListener('pointerdown',down);
    btn.addEventListener('pointerup',up);
    btn.addEventListener('pointercancel',up);
    btn.addEventListener('pointerleave',up);
  }
  function mountTouchControls(opts){
    if(activeTouch&&activeTouch.parentNode)activeTouch.parentNode.removeChild(activeTouch);
    opts=opts||{};
    var mode=opts.mode||'jump';
    var wrap=document.createElement('div');
    wrap.className='ck-touch';
    var leftPad=document.createElement('div');leftPad.className='ck-touch-pad';
    var rightPad=document.createElement('div');rightPad.className='ck-touch-pad';
    if(mode==='lr'||mode==='lr-jump'||mode==='dpad'){
      var lb=document.createElement('button');lb.type='button';lb.className='ck-touch-btn';lb.textContent='◀';lb.setAttribute('aria-label','Left');
      var rb=document.createElement('button');rb.type='button';rb.className='ck-touch-btn';rb.textContent='▶';rb.setAttribute('aria-label','Right');
      bindTouchBtn(lb,function(){if(opts.onLeft)opts.onLeft(true);},function(){if(opts.onLeft)opts.onLeft(false);});
      bindTouchBtn(rb,function(){if(opts.onRight)opts.onRight(true);},function(){if(opts.onRight)opts.onRight(false);});
      leftPad.appendChild(lb);leftPad.appendChild(rb);
    }
    if(mode==='jump'||mode==='lr-jump'||mode==='dpad'){
      var ab=document.createElement('button');ab.type='button';ab.className='ck-touch-btn wide';
      ab.textContent=opts.actionLabel||'JUMP';
      bindTouchBtn(ab,function(){if(opts.onAction)opts.onAction(true);},function(){if(opts.onAction)opts.onAction(false);});
      rightPad.appendChild(ab);
    }
    wrap.appendChild(leftPad);wrap.appendChild(rightPad);
    document.body.appendChild(wrap);
    activeTouch=wrap;
    return {destroy:function(){if(wrap.parentNode)wrap.parentNode.removeChild(wrap);if(activeTouch===wrap)activeTouch=null;}};
  }
  function saveBest(key,score,stars){
    var k='companion:best:'+String(key||'default');
    var prev=loadBest(key);
    var next={
      score:Math.max(prev.score,Number(score)||0),
      stars:Math.max(prev.stars,Math.min(3,Math.max(0,Number(stars)||0)))
    };
    try{window.localStorage.setItem(k,JSON.stringify(next));}catch(_){}
    return next;
  }
  function loadBest(key){
    var k='companion:best:'+String(key||'default');
    try{
      var raw=window.localStorage.getItem(k);
      if(raw){var p=JSON.parse(raw);return {score:Number(p.score)||0,stars:Number(p.stars)||0};}
    }catch(_){}
    return {score:0,stars:0};
  }

  ${extraJs}
  ${sceneJs}

  window.CompanionKit={
    theme:{
      apply:applyTheme,
      forActivity:normTheme,
      list:function(){return Object.keys(KIT.themes);},
      catalog:function(){return Object.keys(KIT.themes).map(function(k){var t=KIT.themes[k];return {id:t.id,label:t.label,mode:t.mode,bestFor:t.bestFor};});},
      current:function(){return currentTheme;},
      tokens:function(name){return clone(KIT.themes[normTheme(name||currentTheme)]);}
    },
    ui:{
      hud:mountHud,
      showStart:showStart,
      showEnd:showEnd,
      showModal:showModal,
      hideModal:hideModal,
      toast:toast
    },
    fx:{
      play:playSound,
      confetti:confetti,
      starBurst:starBurst,
      floatText:floatText,
      speak:speak,
      isMuted:function(){return muted;},
      setMuted:function(v){muted=Boolean(v);syncHudMute();},
      toggleMute:function(){muted=!muted;syncHudMute();return muted;}
    },
    data:{
      english:function(){return clone(KIT.data.english);},
      science:function(){return clone(KIT.data.science);},
      math:function(){return clone(KIT.data.math);},
      geography:function(){return clone(KIT.data.geography);},
      makeMathQuiz:makeMathQuiz,
      hijaiyah:function(){return clone(KIT.data.hijaiyah);},
      duas:function(){return clone(KIT.data.duas);},
      wudu:function(){return clone(KIT.data.wudu);},
      pillars:function(){return clone(KIT.data.pillars);},
      adab:function(){return clone(KIT.data.adab);},
      shuffle:shuffle,
      pickRandom:pickRandom
    },
    game:{
      setupCanvas:setupCanvas,
      loop:createLoop,
      input:createInput,
      touchControls:mountTouchControls,
      saveBest:saveBest,
      loadBest:loadBest,
      bestScore:function(key){return {get:function(){return loadBest(key).score;},set:function(v,stars){return saveBest(key,v,stars).score;}};}
    },
    assets:{
      icon:assetIcon,
      list:function(){return Object.keys(ASSET_PATHS);},
      drawBackdrop:drawBackdrop,
      drawSprite:drawSprite
    },
    deck:{
      mount:mountDeck
    },
    worksheet:{
      mount:mountWorksheet
    },
    scene:{
      draw:drawScene,
      mount:mountScene,
      list:function(){return clone(SCENE_CATALOG);}
    }
  };
})();</script>`;
}
