/**
 * @file src/utils/companionKitModules.ts
 * Extension modules for `window.CompanionKit`:
 * - `CompanionKit.assets`: crisp zero-dependency SVG icon library + Canvas backdrops & sprites
 * - `CompanionKit.deck`: delegates to studio-grade `companionDeckModule.ts`
 * - `CompanionKit.worksheet`: printable & auto-graded Cambridge-style worksheet / exam engine
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import { buildCompanionDeckJs, COMPANION_DECK_CSS } from './companionDeckModule.ts';

export const COMPANION_KIT_EXTRA_CSS = `
${COMPANION_DECK_CSS}
/* CompanionKit Worksheet (Printable & Auto-Graded Exam / Lesson Sheet) */
.ck-ws-wrap{min-height:100vh;padding:20px 16px 40px;background:var(--ck-bg);color:var(--ck-text);font-family:var(--ck-font);}
.ck-ws-bar{max-width:820px;margin:0 auto 14px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:9px 14px;background:var(--ck-surface);border:1px solid var(--ck-border);border-radius:var(--ck-radius,8px);}
.ck-ws-score{font-size:13px;font-weight:700;font-variant-numeric:tabular-nums;color:var(--ck-text);}
.ck-ws-paper{max-width:820px;margin:0 auto;background:var(--ck-surface);border:1px solid var(--ck-border);border-radius:calc(var(--ck-radius,8px) + 2px);padding:34px 38px;box-shadow:var(--ck-shadow);}
.ck-ws-meta{font-size:12px;font-weight:600;color:var(--ck-muted);margin-bottom:6px;}
.ck-ws-title{margin:0 0 8px;font-family:var(--ck-font-display,var(--ck-font));font-size:26px;font-weight:800;letter-spacing:-0.02em;line-height:1.2;text-wrap:balance;}
.ck-ws-inst{margin:0 0 18px;font-size:14px;line-height:1.55;color:var(--ck-muted);}
.ck-ws-student{display:grid;grid-template-columns:2fr 1fr 1fr;gap:14px;padding:12px 0;margin-bottom:22px;border-top:1px solid var(--ck-border);border-bottom:1px solid var(--ck-border);font-size:12.5px;color:var(--ck-muted);}
.ck-ws-sec{margin-bottom:24px;break-inside:avoid;}
.ck-ws-sec-h{margin:0 0 12px;font-family:var(--ck-font-display,var(--ck-font));font-size:16px;font-weight:700;color:var(--ck-text);}
.ck-ws-callout{border:1px solid var(--ck-border);background:var(--ck-surface-soft);border-radius:9px;padding:14px 16px;font-size:13.5px;line-height:1.55;}
.ck-ws-q{padding:12px 0;border-bottom:1px solid var(--ck-border);break-inside:avoid;}
.ck-ws-q:last-child{border-bottom:none;}
.ck-ws-q-txt{font-size:14.5px;font-weight:600;line-height:1.5;margin:0 0 9px;}
.ck-ws-opts{display:grid;grid-template-columns:1fr 1fr;gap:8px;}
.ck-ws-opt{display:flex;align-items:center;gap:8px;padding:8px 11px;border:1px solid var(--ck-border);border-radius:8px;cursor:pointer;font-size:13.5px;background:var(--ck-bg);}
.ck-ws-opt.ok{border-color:var(--ck-success);background:rgba(5,150,105,.1);}
.ck-ws-opt.no{border-color:var(--ck-danger);background:rgba(220,38,38,.08);}
.ck-ws-input{border:1px solid var(--ck-border);background:var(--ck-bg);color:var(--ck-text);border-radius:7px;padding:6px 10px;font-size:13.5px;font-family:var(--ck-font);min-width:160px;}
.ck-ws-input.ok{border-color:var(--ck-success);}
.ck-ws-input.no{border-color:var(--ck-danger);}
.ck-ws-textarea{width:100%;min-height:66px;border:1px solid var(--ck-border);background:var(--ck-bg);color:var(--ck-text);border-radius:8px;padding:9px 11px;font-size:13.5px;font-family:var(--ck-font);resize:vertical;}
.ck-ws-match-row{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:10px;padding:7px 0;}
.ck-ws-key{margin-top:7px;font-size:12.5px;color:var(--ck-success);font-weight:600;}
.ck-ws-fb{margin-top:6px;font-size:12px;font-weight:600;}
.ck-ws-fb.ok{color:var(--ck-success);}
.ck-ws-fb.no{color:var(--ck-danger);}
@media (max-width:640px){.ck-ws-opts,.ck-ws-student{grid-template-columns:1fr;}.ck-ws-paper{padding:20px 18px;}}
@media print{
  body{background:#fff !important;color:#0f172a !important;}
  .ck-ws-bar,.ck-hud,.ck-toast{display:none !important;}
  .ck-ws-wrap{padding:0 !important;background:#fff !important;}
  .ck-ws-paper{border:none !important;box-shadow:none !important;padding:0 !important;max-width:none !important;background:#fff !important;}
}
`.trim();

/**
 * Generates the JS source block appended inside the `CompanionKit` IIFE.
 * Relies on `esc`, `playSound`, `applyTheme`, `currentTheme`, `toast`, `mountScene` in scope,
 * and attaches `assets`, `deck`, and `worksheet` onto `window.CompanionKit`.
 */
export function buildCompanionKitExtraJs(): string {
  return `
  // 6. Crisp Vector Assets & Canvas Backdrops (CompanionKit.assets)
  var ASSET_PATHS={
    atom:'<circle cx="12" cy="12" r="2"/><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(30 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(-30 12 12)"/>',
    dna:'<path d="M7 3c0 5 10 5 10 10s-10 5-10 8"/><path d="M17 3c0 5-10 5-10 10s10 5 10 8"/><line x1="8" y1="6" x2="16" y2="6"/><line x1="8" y1="18" x2="16" y2="18"/>',
    microscope:'<path d="M6 18h12"/><path d="M9 18v-3a4 4 0 0 1 4-4h1"/><path d="M11 4l4 2-3 6-4-2z"/><path d="M14 11a5 5 0 0 1 2 7"/>',
    planet:'<circle cx="12" cy="12" r="5"/><path d="M2 15c3.5 1.8 16.5-3.2 20-6"/>',
    rocket:'<path d="M5 19c1-4 4-9 10-13 2-1.3 4-1.5 5-1.5 0 1-.2 3-1.5 5-4 6-9 9-13 10z"/><circle cx="14" cy="10" r="1.6"/><path d="M9 15l-3 3"/>',
    flask:'<path d="M9 3h6"/><path d="M10 3v5l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3"/><line x1="7.5" y1="14" x2="16.5" y2="14"/>',
    book:'<path d="M4 5a2 2 0 0 1 2-2h12v17H6a2 2 0 0 1-2-2z"/><line x1="8" y1="7" x2="15" y2="7"/><line x1="8" y1="11" x2="14" y2="11"/>',
    compass:'<circle cx="12" cy="12" r="9"/><polygon points="15.5,8.5 13.5,13.5 8.5,15.5 10.5,10.5"/>',
    globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><line x1="3" y1="12" x2="21" y2="12"/>',
    calculator:'<rect x="5" y="3" width="14" height="18" rx="2"/><rect x="8" y="6" width="8" height="3"/><line x1="8" y1="13" x2="10" y2="13"/><line x1="14" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="10" y2="17"/><line x1="14" y1="17" x2="16" y2="17"/>',
    trophy:'<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a2 2 0 0 0 0 4h3"/><path d="M16 6h3a2 2 0 0 1 0 4h-3"/><line x1="12" y1="13" x2="12" y2="18"/><line x1="8" y1="19" x2="16" y2="19"/>',
    star:'<polygon points="12,2.5 14.9,8.4 21.4,9.3 16.7,13.9 17.8,20.4 12,17.3 6.2,20.4 7.3,13.9 2.6,9.3 9.1,8.4"/>',
    heart:'<path d="M12 20s-7-4.5-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.5-9 9-9 9z"/>',
    shield:'<path d="M12 3l8 3v6c0 4.5-3.4 7.8-8 9-4.6-1.2-8-4.5-8-9V6z"/>',
    gem:'<polygon points="6,4 18,4 21,9 12,20 3,9"/><line x1="3" y1="9" x2="21" y2="9"/>',
    coin:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/>',
    lightning:'<polygon points="13,2 4,14 11,14 10,22 20,10 13,10"/>',
    flame:'<path d="M12 2c3 4 6 6.5 6 11a6 6 0 1 1-12 0c0-2.8 1.5-5 3-7 0 2 1 3 2 3 0-2.5.5-4.8 1-7z"/>',
    leaf:'<path d="M19 5c-7 0-13 4-14 14 10-1 14-7 14-14z"/><path d="M5 19c3-3 6-6 10-9"/>',
    sun:'<circle cx="12" cy="12" r="4"/><line x1="12" y1="2" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="2" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="22" y2="12"/>',
    moon:'<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/>',
    clock:'<circle cx="12" cy="12" r="9"/><polyline points="12,7 12,12 16,14"/>',
    crown:'<polygon points="3,18 5,7 10,12 12,5 14,12 19,7 21,18"/>',
    target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>'
  };

  function assetIcon(name,opts){
    opts=opts||{};
    var key=String(name||'star').toLowerCase();
    var body=ASSET_PATHS[key]||ASSET_PATHS.star;
    var size=Number(opts.size)||22;
    var color=esc(opts.color||'currentColor');
    var sw=Number(opts.strokeWidth)||1.9;
    return '<svg xmlns="http://www.w3.org/2000/svg" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="'+color+'" stroke-width="'+sw+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+body+'</svg>';
  }

  function drawBackdrop(ctx,w,h,preset){
    if(!ctx)return;
    var p=String(preset||'meadow').toLowerCase();
    var g=ctx.createLinearGradient(0,0,0,h);
    if(p==='space'){
      g.addColorStop(0,'#090e1f');g.addColorStop(1,'#172554');
      ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
      ctx.fillStyle='rgba(248,250,252,0.75)';
      for(var i=0;i<36;i++){
        var sx=((i*173)%997)/997*w;
        var sy=((i*257)%613)/613*(h*0.85);
        ctx.beginPath();ctx.arc(sx,sy,(i%3===0?1.8:1),0,Math.PI*2);ctx.fill();
      }
    }else if(p==='desert'){
      g.addColorStop(0,'#fef3c7');g.addColorStop(0.65,'#fde68a');g.addColorStop(1,'#f59e0b');
      ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#d97706';
      ctx.beginPath();ctx.moveTo(0,h*0.76);ctx.quadraticCurveTo(w*0.3,h*0.64,w*0.6,h*0.75);ctx.quadraticCurveTo(w*0.85,h*0.82,w,h*0.72);ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.closePath();ctx.fill();
    }else if(p==='lab'||p==='classroom'){
      g.addColorStop(0,'#f8fafc');g.addColorStop(1,'#e2e8f0');
      ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
      ctx.strokeStyle='rgba(148,163,184,0.22)';ctx.lineWidth=1;
      for(var gx=0;gx<w;gx+=32){ctx.beginPath();ctx.moveTo(gx,0);ctx.lineTo(gx,h);ctx.stroke();}
      for(var gy=0;gy<h;gy+=32){ctx.beginPath();ctx.moveTo(0,gy);ctx.lineTo(w,gy);ctx.stroke();}
    }else{
      g.addColorStop(0,'#bae6fd');g.addColorStop(0.72,'#e0f2fe');g.addColorStop(1,'#d1fae5');
      ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#34d399';
      ctx.beginPath();ctx.moveTo(0,h*0.8);ctx.quadraticCurveTo(w*0.28,h*0.7,w*0.55,h*0.8);ctx.quadraticCurveTo(w*0.82,h*0.88,w,h*0.76);ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.closePath();ctx.fill();
    }
  }

  function drawSprite(ctx,kind,x,y,size,opts){
    if(!ctx)return;
    opts=opts||{};
    var r=(Number(size)||24)*0.5;
    var fill=opts.color||'#f5b82e';
    ctx.save();ctx.translate(x,y);ctx.fillStyle=fill;ctx.strokeStyle=opts.stroke||'rgba(15,23,42,0.25)';ctx.lineWidth=1.5;
    if(kind==='gem'){
      ctx.beginPath();ctx.moveTo(0,-r);ctx.lineTo(r*0.85,-r*0.2);ctx.lineTo(0,r);ctx.lineTo(-r*0.85,-r*0.2);ctx.closePath();ctx.fill();ctx.stroke();
    }else if(kind==='heart'){
      ctx.beginPath();ctx.moveTo(0,r*0.85);ctx.bezierCurveTo(-r*1.2,r*0.1,-r*1.1,-r*0.95,0,-r*0.3);ctx.bezierCurveTo(r*1.1,-r*0.95,r*1.2,r*0.1,0,r*0.85);ctx.fill();
    }else if(kind==='coin'||kind==='planet'){
      ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();ctx.stroke();
      if(kind==='planet'){ctx.beginPath();ctx.ellipse(0,0,r*1.5,r*0.38,-0.3,0,Math.PI*2);ctx.stroke();}
      else{ctx.beginPath();ctx.arc(0,0,r*0.62,0,Math.PI*2);ctx.stroke();}
    }else{
      ctx.beginPath();
      for(var i=0;i<10;i++){
        var rad=i%2===0?r:r*0.44;
        var a=(i*Math.PI)/5-Math.PI/2;
        if(i===0)ctx.moveTo(Math.cos(a)*rad,Math.sin(a)*rad);
        else ctx.lineTo(Math.cos(a)*rad,Math.sin(a)*rad);
      }
      ctx.closePath();ctx.fill();ctx.stroke();
    }
    ctx.restore();
  }

  ${buildCompanionDeckJs()}

  // 8. Printable & Auto-Graded Worksheet / Exam Builder (CompanionKit.worksheet)
  function mountWorksheet(target,config){
    config=config||{};
    var host=typeof target==='string'?document.getElementById(target)||document.querySelector(target):target;
    if(!host){host=document.createElement('div');document.body.appendChild(host);}
    applyTheme(config.theme||'paper-study');
    var sections=Array.isArray(config.sections)?config.sections:[];
    var showKey=false;
    var lastScore={earned:0,total:0};

    host.innerHTML='';
    var wrap=document.createElement('div');wrap.className='ck-ws-wrap';
    var bar=document.createElement('div');bar.className='ck-ws-bar';
    var paper=document.createElement('article');paper.className='ck-ws-paper';
    wrap.appendChild(bar);wrap.appendChild(paper);host.appendChild(wrap);

    bar.innerHTML='<div class="ck-ws-score" data-ck-ws-score="1">Interactive &amp; Printable Worksheet</div>'
      +'<div class="ck-deck-actions">'
      +'<button type="button" class="ck-deck-btn primary" data-ck-ws-check="1">Check Answers</button>'
      +'<button type="button" class="ck-deck-btn" data-ck-ws-key="1">Answer Key</button>'
      +'<button type="button" class="ck-deck-btn" data-ck-ws-reset="1">Reset</button>'
      +'<button type="button" class="ck-deck-btn" data-ck-ws-print="1">Print / PDF</button>'
      +'</div>';

    var metaParts=[];
    if(config.subject)metaParts.push(esc(config.subject));
    if(config.stage||config.grade)metaParts.push(esc(config.stage||config.grade));
    if(config.duration)metaParts.push(esc(config.duration));

    var pHtml=(metaParts.length?'<div class="ck-ws-meta">'+metaParts.join(' · ')+'</div>':'')
      +'<h1 class="ck-ws-title">'+esc(config.title||'Practice Worksheet')+'</h1>'
      +(config.instructions?'<p class="ck-ws-inst">'+esc(config.instructions)+'</p>':'')
      +'<div class="ck-ws-student"><span>Name: ________________________</span><span>Date: ____________</span><span data-ck-ws-paper-score="1">Score: ____ / ____</span></div>';

    var qCounter=0;
    sections.forEach(function(sec,sIdx){
      pHtml+='<section class="ck-ws-sec">';
      if(sec.title)pHtml+='<h2 class="ck-ws-sec-h">'+esc(sec.title)+'</h2>';
      var kind=sec.type||'mcq';
      if(kind==='callout'){
        pHtml+='<div class="ck-ws-callout">'+esc(sec.body||sec.text||'')+'</div>';
      }else if(kind==='table'&&sec.table){
        pHtml+='<table class="ck-slide-table">';
        if(Array.isArray(sec.table.headers))pHtml+='<thead><tr>'+sec.table.headers.map(function(h){return '<th>'+esc(h)+'</th>';}).join('')+'</tr></thead>';
        if(Array.isArray(sec.table.rows))pHtml+='<tbody>'+sec.table.rows.map(function(r){return '<tr>'+r.map(function(c){return '<td>'+esc(c)+'</td>';}).join('')+'</tr>';}).join('')+'</tbody>';
        pHtml+='</table>';
      }else if(kind==='mcq'&&Array.isArray(sec.items)){
        sec.items.forEach(function(it,iIdx){
          qCounter++;
          var name='ck_mcq_'+sIdx+'_'+iIdx;
          pHtml+='<div class="ck-ws-q" data-ws-kind="mcq" data-ws-sec="'+sIdx+'" data-ws-idx="'+iIdx+'">'
            +'<div class="ck-ws-q-txt">'+qCounter+'. '+esc(it.prompt||it.q||'')+'</div>'
            +'<div class="ck-ws-opts">'+(it.options||[]).map(function(o,oi){
              return '<label class="ck-ws-opt"><input type="radio" name="'+name+'" value="'+oi+'"/><span>'+esc(o)+'</span></label>';
            }).join('')+'</div>'
            +'<div class="ck-ws-fb" data-ws-fb="1"></div>'
            +'<div class="ck-ws-key" data-ws-key="1" style="display:none;">Answer: '+esc((it.options||[])[it.answer]||it.answer||'')+(it.explanation?' — '+esc(it.explanation):'')+'</div>'
            +'</div>';
        });
      }else if(kind==='fill'&&Array.isArray(sec.items)){
        sec.items.forEach(function(it,iIdx){
          qCounter++;
          var keyDisp=Array.isArray(it.answer)?it.answer.join(' / '):String(it.answer||'');
          pHtml+='<div class="ck-ws-q" data-ws-kind="fill" data-ws-sec="'+sIdx+'" data-ws-idx="'+iIdx+'">'
            +'<div class="ck-ws-q-txt">'+qCounter+'. '+esc(it.prompt||it.q||'')+'</div>'
            +'<input type="text" class="ck-ws-input" placeholder="Type answer…" data-ws-input="1"/>'
            +'<div class="ck-ws-fb" data-ws-fb="1"></div>'
            +'<div class="ck-ws-key" data-ws-key="1" style="display:none;">Answer: '+esc(keyDisp)+'</div>'
            +'</div>';
        });
      }else if(kind==='matching'&&Array.isArray(sec.pairs)){
        var rightVals=sec.pairs.map(function(p){return p.right;});
        var shuffledRight=shuffle(rightVals);
        sec.pairs.forEach(function(pair,pIdx){
          qCounter++;
          pHtml+='<div class="ck-ws-match-row" data-ws-kind="match" data-ws-sec="'+sIdx+'" data-ws-idx="'+pIdx+'">'
            +'<div style="font-size:14px;font-weight:600;">'+qCounter+'. '+esc(pair.left)+'</div>'
            +'<span style="color:var(--ck-muted);">→</span>'
            +'<div><select class="ck-ws-input" data-ws-select="1"><option value="">Choose match…</option>'+shuffledRight.map(function(rv){return '<option value="'+esc(rv)+'">'+esc(rv)+'</option>';}).join('')+'</select>'
            +'<div class="ck-ws-fb" data-ws-fb="1"></div>'
            +'<div class="ck-ws-key" data-ws-key="1" style="display:none;">Answer: '+esc(pair.right)+'</div></div>'
            +'</div>';
        });
      }else if(kind==='short-answer'&&Array.isArray(sec.items)){
        sec.items.forEach(function(it){
          qCounter++;
          pHtml+='<div class="ck-ws-q">'
            +'<div class="ck-ws-q-txt">'+qCounter+'. '+esc(it.prompt||it.q||'')+'</div>'
            +'<textarea class="ck-ws-textarea" placeholder="Write your response here…"></textarea>'
            +(it.answer?'<div class="ck-ws-key" data-ws-key="1" style="display:none;">Model answer: '+esc(it.answer)+'</div>':'')
            +'</div>';
        });
      }
      pHtml+='</section>';
    });
    paper.innerHTML=pHtml;

    function updateKeys(){
      Array.prototype.forEach.call(paper.querySelectorAll('[data-ws-key]'),function(el){
        el.style.display=showKey?'block':'none';
      });
    }

    function check(){
      var earned=0,total=0;
      Array.prototype.forEach.call(paper.querySelectorAll('[data-ws-kind="mcq"]'),function(node){
        var s=sections[Number(node.getAttribute('data-ws-sec'))];
        var it=s&&s.items?s.items[Number(node.getAttribute('data-ws-idx'))]:null;
        if(!it)return;
        total++;
        var checked=node.querySelector('input[type="radio"]:checked');
        var opts=node.querySelectorAll('.ck-ws-opt');
        Array.prototype.forEach.call(opts,function(o){o.classList.remove('ok','no');});
        var fb=node.querySelector('[data-ws-fb]');
        var ansIdx=typeof it.answer==='number'?it.answer:(it.options||[]).indexOf(it.answer);
        if(checked&&Number(checked.value)===ansIdx){
          earned++;
          if(opts[ansIdx])opts[ansIdx].classList.add('ok');
          if(fb){fb.className='ck-ws-fb ok';fb.textContent='✓ Correct';}
        }else{
          if(checked&&opts[Number(checked.value)])opts[Number(checked.value)].classList.add('no');
          if(fb){fb.className='ck-ws-fb no';fb.textContent='✕ Try again or view Answer Key';}
        }
      });
      Array.prototype.forEach.call(paper.querySelectorAll('[data-ws-kind="fill"]'),function(node){
        var s=sections[Number(node.getAttribute('data-ws-sec'))];
        var it=s&&s.items?s.items[Number(node.getAttribute('data-ws-idx'))]:null;
        if(!it)return;
        total++;
        var inp=node.querySelector('[data-ws-input]');
        var fb=node.querySelector('[data-ws-fb]');
        var val=(inp?inp.value:'').replace(/\\s+/g,' ').trim().toLowerCase();
        var accepted=(Array.isArray(it.answer)?it.answer:String(it.answer||'').split('|')).map(function(a){return String(a).replace(/\\s+/g,' ').trim().toLowerCase();}).filter(Boolean);
        if(inp)inp.classList.remove('ok','no');
        if(val&&accepted.indexOf(val)!==-1){
          earned++;
          if(inp)inp.classList.add('ok');
          if(fb){fb.className='ck-ws-fb ok';fb.textContent='✓ Correct';}
        }else{
          if(inp)inp.classList.add('no');
          if(fb){fb.className='ck-ws-fb no';fb.textContent='✕ Check spelling or view Answer Key';}
        }
      });
      Array.prototype.forEach.call(paper.querySelectorAll('[data-ws-kind="match"]'),function(node){
        var s=sections[Number(node.getAttribute('data-ws-sec'))];
        var pair=s&&s.pairs?s.pairs[Number(node.getAttribute('data-ws-idx'))]:null;
        if(!pair)return;
        total++;
        var sel=node.querySelector('[data-ws-select]');
        var fb=node.querySelector('[data-ws-fb]');
        if(sel)sel.classList.remove('ok','no');
        if(sel&&sel.value===pair.right){
          earned++;sel.classList.add('ok');
          if(fb){fb.className='ck-ws-fb ok';fb.textContent='✓ Matched';}
        }else{
          if(sel)sel.classList.add('no');
          if(fb){fb.className='ck-ws-fb no';fb.textContent='✕ Try another match';}
        }
      });
      lastScore={earned:earned,total:total};
      var scEl=bar.querySelector('[data-ck-ws-score]');
      if(scEl)scEl.textContent=total>0?('Score: '+earned+' / '+total+' ('+Math.round((earned/total)*100)+'%)'):'Worksheet checked';
      var paperSc=paper.querySelector('[data-ck-ws-paper-score]');
      if(paperSc&&total>0)paperSc.textContent='Score: '+earned+' / '+total;
      playSound(total>0&&earned===total?'win':earned>0?'correct':'tryAgain');
      return lastScore;
    }

    function reset(){
      Array.prototype.forEach.call(paper.querySelectorAll('input[type="radio"]'),function(r){r.checked=false;});
      Array.prototype.forEach.call(paper.querySelectorAll('input[type="text"],textarea'),function(el){el.value='';el.classList.remove('ok','no');});
      Array.prototype.forEach.call(paper.querySelectorAll('select'),function(el){el.selectedIndex=0;el.classList.remove('ok','no');});
      Array.prototype.forEach.call(paper.querySelectorAll('.ck-ws-opt'),function(el){el.classList.remove('ok','no');});
      Array.prototype.forEach.call(paper.querySelectorAll('[data-ws-fb]'),function(el){el.textContent='';});
      var scEl=bar.querySelector('[data-ck-ws-score]');
      if(scEl)scEl.textContent='Interactive & Printable Worksheet';
      var paperSc=paper.querySelector('[data-ck-ws-paper-score]');
      if(paperSc)paperSc.textContent='Score: ____ / ____';
    }

    var fillInputs=Array.prototype.slice.call(paper.querySelectorAll('[data-ws-input]'));
    fillInputs.forEach(function(inp,fi){
      inp.addEventListener('keydown',function(e){
        if(e.key==='Enter'){
          e.preventDefault();
          if(fillInputs[fi+1])fillInputs[fi+1].focus();
          else check();
        }
      });
    });

    function printWs(){
      playSound('tap');
      try{if(window.parent&&window.parent!==window){window.parent.postMessage({type:'companion:export-print'},'*');return;}}catch(_){}
      try{window.print();}catch(_){}
    }

    bar.querySelector('[data-ck-ws-check]').addEventListener('click',check);
    bar.querySelector('[data-ck-ws-key]').addEventListener('click',function(){showKey=!showKey;updateKeys();});
    bar.querySelector('[data-ck-ws-reset]').addEventListener('click',reset);
    bar.querySelector('[data-ck-ws-print]').addEventListener('click',printWs);

    return {check:check,reset:reset,toggleKey:function(v){showKey=v===undefined?!showKey:Boolean(v);updateKeys();},print:printWs,getScore:function(){return lastScore;}};
  }
`;
}
