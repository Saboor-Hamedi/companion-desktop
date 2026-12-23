/**
 * @file src/utils/companionDeckModule.ts
 * Studio-grade interactive 16:9 PowerPoint / Keynote presentation player
 * (`CompanionKit.deck`) with left mini-slide filmstrip, animated transitions
 * (Slide / Fade / Zoom), staggered reveal choreography, live animated scene
 * canvases, animated vector illustrations, SVG charts, timelines, image/GIF
 * support, fullscreen Present mode, Auto-Play, and real `.pptx` & `.pdf` export.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import { buildCompanionDeckVisualsJs, COMPANION_DECK_VISUALS_CSS } from './companionDeckVisuals.ts';

export const COMPANION_DECK_CSS = `
${COMPANION_DECK_VISUALS_CSS}
/* CompanionKit Studio PowerPoint Player */
.ck-deck-shell{display:flex;flex-direction:column;height:100vh;width:100%;background:var(--ck-bg);color:var(--ck-text);font-family:var(--ck-font);overflow:hidden;}
.ck-deck-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 14px;border-bottom:1px solid var(--ck-border);background:var(--ck-surface);flex-shrink:0;z-index:5;}
.ck-deck-title{font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;letter-spacing:-0.01em;}
.ck-deck-actions{display:flex;align-items:center;gap:6px;flex-shrink:0;overflow-x:auto;}
.ck-deck-btn{border:1px solid var(--ck-border);background:transparent;color:var(--ck-text);border-radius:var(--ck-radius,8px);height:30px;padding:0 10px;font-size:11.5px;font-weight:600;font-family:var(--ck-font);cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;gap:5px;transition:background .14s ease,border-color .14s ease,opacity .14s ease;}
.ck-deck-btn:hover{background:var(--ck-surface-soft);}
.ck-deck-btn.active{border-color:var(--ck-accent);background:var(--ck-surface-soft);color:var(--ck-accent);}
.ck-deck-btn.primary{background:var(--ck-accent);color:var(--ck-accent-ink);border-color:var(--ck-accent);}
.ck-deck-btn.primary:hover{opacity:.92;}
.ck-deck-select{border:1px solid var(--ck-border);background:var(--ck-bg);color:var(--ck-text);border-radius:var(--ck-radius,8px);height:30px;padding:0 8px;font-size:11.5px;font-weight:600;font-family:var(--ck-font);cursor:pointer;}
.ck-deck-workspace{flex:1;min-height:0;display:flex;overflow:hidden;}
.ck-deck-rail{width:196px;flex-shrink:0;border-right:1px solid var(--ck-border);background:var(--ck-surface);overflow-y:auto;padding:10px 8px;display:flex;flex-direction:column;gap:8px;}
.ck-deck-rail.hidden{display:none;}
.ck-rail-item{width:100%;border:1px solid var(--ck-border);background:var(--ck-bg);border-radius:8px;padding:7px 8px;text-align:left;cursor:pointer;color:var(--ck-text);font-family:var(--ck-font);transition:border-color .14s ease,transform .14s ease;position:relative;overflow:hidden;}
.ck-rail-item:hover{border-color:var(--ck-accent);}
.ck-rail-item.active{border-color:var(--ck-accent);box-shadow:0 0 0 1px var(--ck-accent);}
.ck-rail-top{height:3px;position:absolute;top:0;left:0;right:0;background:var(--ck-border);}
.ck-rail-item.active .ck-rail-top{background:var(--ck-accent);}
.ck-rail-num{font-size:10px;font-weight:700;color:var(--ck-accent);font-variant-numeric:tabular-nums;display:flex;justify-content:space-between;margin-bottom:3px;}
.ck-rail-name{font-size:11.5px;font-weight:700;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}
.ck-deck-stage{flex:1;min-height:0;min-width:0;display:flex;align-items:center;justify-content:center;padding:18px 22px;overflow:hidden;position:relative;isolation:isolate;background:radial-gradient(circle at 50% 0%,rgba(148,163,184,.12),transparent 68%),var(--ck-bg);}
.ck-slide{width:min(100%,1020px);max-height:100%;aspect-ratio:16/9;background:var(--ck-surface);border:1px solid var(--ck-border);border-radius:calc(var(--ck-radius,8px) + 6px);box-shadow:0 18px 46px -16px rgba(15,23,42,.26);padding:34px 42px 26px;display:flex;flex-direction:column;justify-content:space-between;position:relative;z-index:2;overflow:hidden;}
.ck-slide.tr-slide-next{animation:ckTrNext .32s cubic-bezier(.16,1,.3,1);}
.ck-slide.tr-slide-prev{animation:ckTrPrev .32s cubic-bezier(.16,1,.3,1);}
.ck-slide.tr-fade{animation:ckTrFade .28s ease-out;}
.ck-slide.tr-zoom{animation:ckTrZoom .32s cubic-bezier(.16,1,.3,1);}
.ck-slide-accent-bar{position:absolute;top:0;left:0;right:0;height:4px;background:var(--ck-accent);z-index:3;}
.ck-slide-kicker{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--ck-accent);margin:0 0 6px;}
.ck-slide-h1{font-family:var(--ck-font-display,var(--ck-font));font-size:clamp(24px,3.2vw,42px);line-height:1.12;font-weight:800;letter-spacing:-0.028em;margin:0 0 12px;text-wrap:balance;}
.ck-slide-h2{font-family:var(--ck-font-display,var(--ck-font));font-size:clamp(19px,2.2vw,28px);line-height:1.18;font-weight:800;letter-spacing:-0.02em;margin:0 0 6px;text-wrap:balance;}
.ck-slide-sub{font-size:clamp(13px,1.3vw,16px);line-height:1.5;color:var(--ck-muted);margin:0;max-width:66ch;}
.ck-slide-body{flex:1;min-height:0;display:flex;flex-direction:column;justify-content:center;gap:12px;overflow:hidden;position:relative;z-index:2;}
.ck-cover-grid{display:grid;grid-template-columns:1.18fr .82fr;gap:26px;align-items:center;height:100%;}
.ck-cover-art{height:100%;min-height:220px;border-radius:12px;border:1px solid var(--ck-border);background:var(--ck-bg);position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;padding:14px;}
.ck-split-grid{display:grid;grid-template-columns:1.08fr .92fr;gap:22px;align-items:stretch;height:100%;min-height:0;}
.ck-visual-frame{border-radius:12px;border:1px solid var(--ck-border);background:var(--ck-bg);position:relative;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:12px;min-height:180px;}
.ck-visual-img{width:100%;height:100%;object-fit:cover;border-radius:8px;display:block;}
.ck-visual-cap{position:absolute;left:10px;right:10px;bottom:10px;padding:6px 10px;border-radius:7px;background:rgba(15,23,42,.72);color:#f8fafc;font-size:11.5px;font-weight:600;backdrop-filter:blur(4px);}
.ck-card-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;}
.ck-bcard{border:1px solid var(--ck-border);background:var(--ck-bg);border-radius:10px;padding:14px 16px;position:relative;overflow:hidden;animation:ckReveal .42s cubic-bezier(.16,1,.3,1) both;}
.ck-bcard-bar{position:absolute;top:0;left:0;right:0;height:3px;background:var(--ck-accent);}
.ck-bcard:nth-child(even) .ck-bcard-bar{background:var(--ck-accent-2,var(--ck-accent));}
.ck-bcard-idx{font-size:11px;font-weight:800;color:var(--ck-accent);font-variant-numeric:tabular-nums;margin-bottom:5px;}
.ck-bcard-txt{font-size:clamp(12.5px,1.25vw,15px);line-height:1.45;color:var(--ck-text);}
.ck-blist-stack{display:flex;flex-direction:column;gap:8px;}
.ck-brow{display:flex;align-items:flex-start;gap:10px;padding:10px 13px;border-radius:9px;border:1px solid var(--ck-border);background:var(--ck-bg);font-size:clamp(12.5px,1.25vw,14.5px);line-height:1.42;animation:ckReveal .38s cubic-bezier(.16,1,.3,1) both;}
.ck-brow-n{font-size:11px;font-weight:800;color:var(--ck-accent);font-variant-numeric:tabular-nums;padding-top:2px;flex-shrink:0;}
.ck-timeline{display:grid;gap:14px;position:relative;padding-top:6px;}
.ck-tl-line{position:absolute;top:24px;left:8%;right:8%;height:2px;background:var(--ck-border);z-index:0;}
.ck-tl-step{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;text-align:center;animation:ckReveal .42s cubic-bezier(.16,1,.3,1) both;}
.ck-tl-dot{width:36px;height:36px;border-radius:50%;background:var(--ck-accent);color:var(--ck-accent-ink);font-size:12px;font-weight:800;display:flex;align-items:center;justify-content:center;font-variant-numeric:tabular-nums;margin-bottom:12px;box-shadow:0 4px 12px rgba(15,23,42,.16);}
.ck-tl-card{width:100%;flex:1;border:1px solid var(--ck-border);background:var(--ck-bg);border-radius:10px;padding:13px 12px;}
.ck-tl-title{font-size:13.5px;font-weight:700;margin:0 0 6px;color:var(--ck-text);}
.ck-tl-detail{font-size:12px;line-height:1.45;color:var(--ck-muted);margin:0;}
.ck-chart-box{border:1px solid var(--ck-border);background:var(--ck-bg);border-radius:11px;padding:16px 18px;width:100%;}
.ck-slide-cols{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:stretch;}
.ck-slide-col{border:1px solid var(--ck-border);background:var(--ck-bg);border-radius:10px;padding:16px 18px;position:relative;overflow:hidden;animation:ckReveal .42s cubic-bezier(.16,1,.3,1) both;}
.ck-slide-col h3{margin:0 0 10px;font-size:14.5px;font-weight:700;color:var(--ck-accent);}
.ck-slide-list{margin:0;padding-left:18px;display:flex;flex-direction:column;gap:8px;font-size:clamp(12.5px,1.25vw,14.5px);line-height:1.45;}
.ck-slide-list li::marker{color:var(--ck-accent);}
.ck-slide-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:14px;}
.ck-stat-card{border:1px solid var(--ck-border);background:var(--ck-bg);border-radius:10px;padding:20px 14px;text-align:center;position:relative;overflow:hidden;animation:ckReveal .42s cubic-bezier(.16,1,.3,1) both;}
.ck-stat-val{font-family:var(--ck-font-display,var(--ck-font));font-size:clamp(24px,2.8vw,36px);font-weight:800;color:var(--ck-accent);font-variant-numeric:tabular-nums;line-height:1.12;}
.ck-stat-lbl{font-size:12.5px;color:var(--ck-muted);margin-top:6px;line-height:1.4;}
.ck-slide-table{width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums;border-radius:8px;overflow:hidden;}
.ck-slide-table th{background:var(--ck-accent);color:var(--ck-accent-ink);text-align:left;padding:9px 12px;font-weight:700;}
.ck-slide-table td{padding:8px 12px;border-bottom:1px solid var(--ck-border);background:var(--ck-bg);}
.ck-slide-quote{border:1px solid var(--ck-border);background:var(--ck-bg);border-radius:12px;padding:26px 32px;font-family:var(--ck-font-display,var(--ck-font));font-size:clamp(17px,1.9vw,23px);line-height:1.45;font-style:italic;position:relative;}
.ck-slide-attr{margin-top:12px;font-family:var(--ck-font);font-style:normal;font-size:13.5px;font-weight:700;color:var(--ck-accent);}
.ck-quiz-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;}
.ck-quiz-opt{border:1px solid var(--ck-border);background:var(--ck-bg);color:var(--ck-text);border-radius:9px;padding:12px 14px;text-align:left;font-size:13.5px;font-weight:600;font-family:var(--ck-font);cursor:pointer;transition:border-color .14s ease,background .14s ease,transform .12s ease;}
.ck-quiz-opt:hover:not(:disabled){border-color:var(--ck-accent);background:var(--ck-surface-soft);transform:translateY(-1px);}
.ck-quiz-opt.ok{border-color:var(--ck-success);background:rgba(5,150,105,.12);color:var(--ck-success);}
.ck-quiz-opt.no{border-color:var(--ck-danger);background:rgba(220,38,38,.1);color:var(--ck-danger);}
.ck-slide-foot{display:flex;align-items:center;justify-content:space-between;padding-top:10px;border-top:1px solid var(--ck-border);font-size:11px;color:var(--ck-muted);font-variant-numeric:tabular-nums;margin-top:10px;position:relative;z-index:2;}
.ck-deck-nav{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:8px 16px;border-top:1px solid var(--ck-border);background:var(--ck-surface);flex-shrink:0;}
.ck-deck-prog{flex:1;max-width:360px;height:5px;border-radius:99px;background:var(--ck-surface-soft);overflow:hidden;}
.ck-deck-prog-fill{height:100%;background:var(--ck-accent);transition:width .24s ease;}
.ck-deck-notes{padding:10px 18px;border-top:1px solid var(--ck-border);background:var(--ck-surface-soft);font-size:12.5px;line-height:1.5;color:var(--ck-text);max-height:96px;overflow:auto;}
@keyframes ckTrNext{from{opacity:0;transform:translateX(26px)}to{opacity:1;transform:translateX(0)}}
@keyframes ckTrPrev{from{opacity:0;transform:translateX(-26px)}to{opacity:1;transform:translateX(0)}}
@keyframes ckTrFade{from{opacity:0}to{opacity:1}}
@keyframes ckTrZoom{from{opacity:0;transform:scale(.95)}to{opacity:1;transform:scale(1)}}
@keyframes ckReveal{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
@media (max-width:860px){.ck-deck-rail{display:none;}.ck-cover-grid,.ck-split-grid{grid-template-columns:1fr;}.ck-cover-art{min-height:140px;}}
@media (max-width:640px){.ck-slide{padding:20px 18px;aspect-ratio:auto;min-height:360px;}.ck-card-grid,.ck-slide-cols,.ck-quiz-grid{grid-template-columns:1fr;}}
@media (prefers-reduced-motion:reduce){.ck-slide,.ck-bcard,.ck-brow,.ck-tl-step,.ck-slide-col,.ck-stat-card{animation:none !important;}}
`.trim();

/**
 * Generates the JS source for `CompanionKit.deck.mount(...)`.
 * Relies on `esc`, `clone`, `playSound`, `applyTheme`, `toast`, `assetIcon`,
 * and `mountScene` in the `CompanionKit` closure.
 */
export function buildCompanionDeckJs(): string {
  return `
  ${buildCompanionDeckVisualsJs()}

  // 7. Studio-Grade Interactive PowerPoint Player + Real .pptx & .pdf Export (CompanionKit.deck)
  function safeDeckMediaUrl(raw){
    if(typeof raw!=='string')return '';
    var s=raw.trim();
    if(!s||s.length>2000000)return '';
    if(/^data:image\\/(?:png|jpeg|jpg|gif|webp);base64,[a-z0-9+/=]+$/i.test(s))return s;
    if(/^https?:\\/\\/[^\\s"'<>]{4,500}$/i.test(s))return s;
    return '';
  }

  function renderVisualPanelHtml(slide,idx){
    var imgUrl=safeDeckMediaUrl(slide.image||slide.gif);
    var cap=slide.imageCaption||slide.caption||'';
    if(slide.scene){
      return '<div class="ck-visual-frame" style="padding:0;" data-ck-scene-host="'+esc(slide.scene)+'" data-ck-scene-idx="'+idx+'">'
        +(cap?'<div class="ck-visual-cap">'+esc(cap)+'</div>':'')+'</div>';
    }
    if(imgUrl){
      return '<div class="ck-visual-frame" style="padding:0;">'
        +'<img class="ck-visual-img" src="'+esc(imgUrl)+'" alt="'+esc(cap||slide.title||'Slide visual')+'" referrerpolicy="no-referrer" onerror="this.hidden=true"/>'
        +(cap?'<div class="ck-visual-cap">'+esc(cap)+'</div>':'')+'</div>';
    }
    if(slide.chart){
      return '<div style="display:flex;align-items:center;height:100%;">'+renderDeckChart(slide.chart)+'</div>';
    }
    return '<div class="ck-visual-frame">'+renderDeckIllustration(slide.illustration||'financial-growth')
      +(cap?'<div class="ck-visual-cap">'+esc(cap)+'</div>':'')+'</div>';
  }

  function renderBulletsVisual(bullets){
    if(!Array.isArray(bullets)||!bullets.length)return '';
    if(bullets.length<=4){
      return '<div class="ck-card-grid">'+bullets.map(function(b,bi){
        return '<div class="ck-bcard" style="animation-delay:'+(90+bi*70)+'ms;"><div class="ck-bcard-bar"></div><div class="ck-bcard-idx">0'+(bi+1)+'</div><div class="ck-bcard-txt">'+esc(b)+'</div></div>';
      }).join('')+'</div>';
    }
    return '<div class="ck-blist-stack">'+bullets.slice(0,7).map(function(b,bi){
      return '<div class="ck-brow" style="animation-delay:'+(70+bi*55)+'ms;"><span class="ck-brow-n">0'+(bi+1)+'</span><span>'+esc(b)+'</span></div>';
    }).join('')+'</div>';
  }

  function renderSlideInner(slide,deck,idx,total,interactive){
    var layout=slide.layout||(idx===0?'title':'bullets');
    var html='<div class="ck-slide-accent-bar"></div>';

    if(layout==='title'){
      var coverImg=safeDeckMediaUrl(slide.image||slide.gif);
      var coverVisual=slide.scene
        ? '<div class="ck-cover-art" style="padding:0;" data-ck-scene-host="'+esc(slide.scene)+'" data-ck-scene-idx="'+idx+'"></div>'
        : coverImg
        ? '<div class="ck-cover-art" style="padding:0;"><img class="ck-visual-img" src="'+esc(coverImg)+'" alt="'+esc(slide.title||deck.title)+'" referrerpolicy="no-referrer" onerror="this.hidden=true"/></div>'
        : '<div class="ck-cover-art">'+renderDeckIllustration(slide.illustration||'growth-rocket')+'</div>';
      html+='<div class="ck-slide-body"><div class="ck-cover-grid">'
        +'<div style="display:flex;flex-direction:column;justify-content:center;">'
        +(slide.kicker?'<div class="ck-slide-kicker">'+esc(slide.kicker)+'</div>':'')
        +'<h1 class="ck-slide-h1">'+esc(slide.title||deck.title||'Presentation')+'</h1>'
        +(slide.subtitle||slide.body||deck.subtitle?'<p class="ck-slide-sub">'+esc(slide.subtitle||slide.body||deck.subtitle)+'</p>':'')
        +'</div>'+coverVisual+'</div></div>';
      html+='<div class="ck-slide-foot"><span>'+esc(deck.author||'Companion Studio')+'</span><span>1 / '+total+'</span></div>';
      return html;
    }

    html+='<div style="position:relative;z-index:2;">';
    if(slide.kicker)html+='<div class="ck-slide-kicker">'+esc(slide.kicker)+'</div>';
    if(slide.title){
      var iconPrefix=slide.icon?'<span style="display:inline-flex;vertical-align:-3px;margin-right:8px;color:var(--ck-accent);">'+assetIcon(slide.icon,{size:22})+'</span>':'';
      html+='<h2 class="ck-slide-h2">'+iconPrefix+esc(slide.title)+'</h2>';
    }
    if(slide.subtitle)html+='<p class="ck-slide-sub">'+esc(slide.subtitle)+'</p>';
    html+='</div>';

    html+='<div class="ck-slide-body">';
    if(layout==='chart'&&slide.chart){
      html+=renderDeckChart(slide.chart);
      if(slide.body)html+='<p class="ck-slide-sub" style="margin-top:4px;">'+esc(slide.body)+'</p>';
    }else if(layout==='timeline'&&Array.isArray(slide.steps)&&slide.steps.length){
      var cols=Math.min(5,slide.steps.length);
      html+='<div class="ck-timeline" style="grid-template-columns:repeat('+cols+',1fr);"><div class="ck-tl-line"></div>'
        +slide.steps.slice(0,5).map(function(st,si){
          return '<div class="ck-tl-step" style="animation-delay:'+(80+si*85)+'ms;"><div class="ck-tl-dot">'+esc(st.step||('0'+(si+1)))+'</div>'
            +'<div class="ck-tl-card"><h4 class="ck-tl-title">'+esc(st.title)+'</h4>'
            +(st.detail||st.description?'<p class="ck-tl-detail">'+esc(st.detail||st.description)+'</p>':'')
            +'</div></div>';
        }).join('')+'</div>';
    }else if(layout==='split'||layout==='visual'||slide.illustration||slide.image||slide.gif||slide.scene){
      html+='<div class="ck-split-grid"><div style="display:flex;flex-direction:column;justify-content:center;gap:10px;min-height:0;">';
      if(slide.body)html+='<p style="font-size:14.5px;line-height:1.55;margin:0;color:var(--ck-text);">'+esc(slide.body)+'</p>';
      if(Array.isArray(slide.bullets)&&slide.bullets.length){
        html+='<div class="ck-blist-stack">'+slide.bullets.slice(0,5).map(function(b,bi){
          return '<div class="ck-brow" style="animation-delay:'+(80+bi*65)+'ms;"><span class="ck-brow-n">0'+(bi+1)+'</span><span>'+esc(b)+'</span></div>';
        }).join('')+'</div>';
      }
      html+='</div>'+renderVisualPanelHtml(slide,idx)+'</div>';
    }else if((layout==='two-column'||layout==='comparison')&&(slide.leftItems||slide.rightItems)){
      html+='<div class="ck-slide-cols">';
      html+='<div class="ck-slide-col" style="animation-delay:80ms;"><div class="ck-bcard-bar"></div><h3>'+esc(slide.leftTitle||'Key Points')+'</h3><ul class="ck-slide-list">'+(slide.leftItems||[]).map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul></div>';
      html+='<div class="ck-slide-col" style="animation-delay:160ms;"><div class="ck-bcard-bar" style="background:var(--ck-accent-2,var(--ck-accent));"></div><h3 style="color:var(--ck-accent-2,var(--ck-accent));">'+esc(slide.rightTitle||'Details')+'</h3><ul class="ck-slide-list">'+(slide.rightItems||[]).map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul></div>';
      html+='</div>';
    }else if(layout==='stats'&&Array.isArray(slide.stats)&&slide.stats.length){
      html+='<div class="ck-slide-stats">'+slide.stats.map(function(st,si){
        return '<div class="ck-stat-card" style="animation-delay:'+(80+si*75)+'ms;"><div class="ck-bcard-bar" style="background:'+(si%2===0?'var(--ck-accent)':'var(--ck-accent-2,var(--ck-accent))')+';"></div><div class="ck-stat-val">'+esc(st.value)+'</div><div class="ck-stat-lbl">'+esc(st.label)+'</div></div>';
      }).join('')+'</div>';
      if(slide.body)html+='<p class="ck-slide-sub" style="margin-top:4px;">'+esc(slide.body)+'</p>';
    }else if(layout==='table'&&(slide.table||Array.isArray(slide.headers)||Array.isArray(slide.rows))){
      var tbl=slide.table||{headers:slide.headers||[],rows:slide.rows||[]};
      html+='<table class="ck-slide-table">';
      if(Array.isArray(tbl.headers)&&tbl.headers.length)html+='<thead><tr>'+tbl.headers.map(function(h){return '<th>'+esc(h)+'</th>';}).join('')+'</tr></thead>';
      if(Array.isArray(tbl.rows))html+='<tbody>'+tbl.rows.map(function(r){return '<tr>'+r.map(function(c){return '<td>'+esc(c)+'</td>';}).join('')+'</tr>';}).join('')+'</tbody>';
      html+='</table>';
    }else if(layout==='quote'){
      html+='<div class="ck-slide-quote">“'+esc(slide.quote||slide.body||'')+'”'+(slide.attribution?'<div class="ck-slide-attr">— '+esc(slide.attribution)+'</div>':'')+'</div>';
    }else if(layout==='quiz'&&Array.isArray(slide.options||slide.choices)){
      var qOpts=slide.options||slide.choices||[];
      var letters=['A','B','C','D','E','F'];
      if(slide.question||slide.body)html+='<p style="font-size:17px;font-weight:700;margin:0 0 6px;">'+esc(slide.question||slide.body)+'</p>';
      html+='<div class="ck-quiz-grid">'+qOpts.map(function(opt,oi){
        return '<button type="button" class="ck-quiz-opt" data-ck-qopt="'+oi+'"'+(interactive?'':' disabled')+'>'+letters[oi]+'. '+esc(opt)+'</button>';
      }).join('')+'</div>';
      html+='<div class="ck-ws-fb" data-ck-qfb="1" style="min-height:18px;font-size:13px;"></div>';
    }else{
      if(slide.body)html+='<p style="font-size:15px;line-height:1.55;margin:0;color:var(--ck-text);">'+esc(slide.body)+'</p>';
      html+=renderBulletsVisual(slide.bullets);
    }
    html+='</div>';
    html+='<div class="ck-slide-foot"><span>'+esc(deck.title||'Presentation')+'</span><span>'+(idx+1)+' / '+total+'</span></div>';
    return html;
  }

  function mountDeck(target,config){
    config=config||{};
    var host=typeof target==='string'?document.getElementById(target)||document.querySelector(target):target;
    if(!host){host=document.createElement('div');document.body.appendChild(host);}
    var themeId=applyTheme(config.theme||'slate-pro');
    var slides=Array.isArray(config.slides)&&config.slides.length?config.slides:[{layout:'title',title:config.title||'Presentation',subtitle:config.subtitle||''}];
    var deckData={title:config.title||'Presentation',subtitle:config.subtitle||'',author:config.author||'',theme:themeId,transition:config.transition||'slide',slides:slides};
    var idx=0,lastDir=1,showNotes=false,showRail=true,autoPlay=false,autoTimer=0;
    var transition=String(config.transition||'slide');
    if(typeof host._ckDeckCleanup==='function'){try{host._ckDeckCleanup();}catch(_){}}
    var activeScene=null;
    var backdropHandle=null;

    host.innerHTML='';
    var shell=document.createElement('div');shell.className='ck-deck-shell';
    var bar=document.createElement('header');bar.className='ck-deck-bar';
    var work=document.createElement('div');work.className='ck-deck-workspace';
    var rail=document.createElement('aside');rail.className='ck-deck-rail';
    var stage=document.createElement('main');stage.className='ck-deck-stage';
    var stageSlideHost=document.createElement('div');stageSlideHost.style.cssText='position:relative;z-index:2;width:100%;height:100%;display:flex;align-items:center;justify-content:center;';
    stage.appendChild(stageSlideHost);
    if(config.backdropScene&&typeof mountScene==='function'){
      backdropHandle=mountScene(stage,config.backdropScene,{lite:true});
    }
    var notesEl=document.createElement('aside');notesEl.className='ck-deck-notes';notesEl.style.display='none';
    var nav=document.createElement('footer');nav.className='ck-deck-nav';
    work.appendChild(rail);work.appendChild(stage);
    shell.appendChild(bar);shell.appendChild(work);shell.appendChild(notesEl);shell.appendChild(nav);
    host.appendChild(shell);

    var hasAnyNotes=slides.some(function(s){return Boolean(s&&s.notes);});
    bar.innerHTML='<div class="ck-deck-title">'+esc(deckData.title)+'</div>'
      +'<div class="ck-deck-actions">'
      +'<button type="button" class="ck-deck-btn active" data-ck-rail="1">Slides</button>'
      +'<select class="ck-deck-select" data-ck-tr="1" aria-label="Slide transition">'
      +'<option value="slide"'+(transition==='slide'?' selected':'')+'>Slide</option>'
      +'<option value="fade"'+(transition==='fade'?' selected':'')+'>Fade</option>'
      +'<option value="zoom"'+(transition==='zoom'?' selected':'')+'>Zoom</option>'
      +'</select>'
      +'<button type="button" class="ck-deck-btn" data-ck-auto="1">Auto-Play</button>'
      +'<button type="button" class="ck-deck-btn" data-ck-fs="1">Present</button>'
      +(hasAnyNotes?'<button type="button" class="ck-deck-btn" data-ck-notes="1">Notes</button>':'')
      +'<button type="button" class="ck-deck-btn" data-ck-pdf="1">Download PDF</button>'
      +'<button type="button" class="ck-deck-btn primary" data-ck-pptx="1">Download .pptx</button>'
      +'</div>';

    nav.innerHTML='<div style="display:flex;gap:6px;"><button type="button" class="ck-deck-btn" data-ck-prev="1">Previous</button><button type="button" class="ck-deck-btn" data-ck-next="1">Next</button></div>'
      +'<div class="ck-deck-prog"><div class="ck-deck-prog-fill" data-ck-fill="1"></div></div>'
      +'<div style="font-size:12px;font-weight:700;font-variant-numeric:tabular-nums;color:var(--ck-muted);" data-ck-counter="1">1 / '+slides.length+'</div>';

    function renderRail(){
      rail.classList.toggle('hidden',!showRail);
      rail.innerHTML=slides.map(function(s,i){
        var tag=(s.layout||(i===0?'title':'bullets')).replace(/-/g,' ');
        return '<button type="button" class="ck-rail-item'+(i===idx?' active':'')+'" data-ck-go="'+i+'">'
          +'<div class="ck-rail-top"></div>'
          +'<div class="ck-rail-num"><span>'+(i<9?'0':'')+(i+1)+'</span><span style="color:var(--ck-muted);font-weight:600;text-transform:capitalize;">'+esc(tag)+'</span></div>'
          +'<div class="ck-rail-name">'+esc(s.title||s.question||s.kicker||'Slide '+(i+1))+'</div></button>';
      }).join('');
      Array.prototype.forEach.call(rail.querySelectorAll('[data-ck-go]'),function(btn){
        btn.addEventListener('click',function(){goTo(Number(btn.getAttribute('data-ck-go'))||0);});
      });
    }

    function destroyScene(){
      if(activeScene&&typeof activeScene.destroy==='function'){try{activeScene.destroy();}catch(_){}}
      activeScene=null;
    }

    function renderSlide(){
      destroyScene();
      var s=slides[idx]||slides[0];
      var trCls=transition==='fade'?'tr-fade':transition==='zoom'?'tr-zoom':(lastDir>=0?'tr-slide-next':'tr-slide-prev');
      stageSlideHost.innerHTML='<section class="ck-slide '+trCls+'" aria-live="polite">'+renderSlideInner(s,deckData,idx,slides.length,true)+'</section>';

      var sceneHost=stageSlideHost.querySelector('[data-ck-scene-host]');
      if(sceneHost&&typeof mountScene==='function'){
        activeScene=mountScene(sceneHost,sceneHost.getAttribute('data-ck-scene-host')||'meadow-clouds',{lite:false});
      }

      var fill=nav.querySelector('[data-ck-fill]');
      var ctr=nav.querySelector('[data-ck-counter]');
      if(fill)fill.style.width=Math.round(((idx+1)/slides.length)*100)+'%';
      if(ctr)ctr.textContent=(idx+1)+' / '+slides.length;
      if(showNotes&&s.notes){notesEl.style.display='block';notesEl.textContent='Speaker Notes: '+s.notes;}
      else{notesEl.style.display='none';}
      renderRail();

      var quizOpts=s.options||s.choices;
      if(s.layout==='quiz'&&Array.isArray(quizOpts)){
        var rawAns=s.answer!==undefined?s.answer:s.answerIndex;
        var btns=stageSlideHost.querySelectorAll('[data-ck-qopt]');
        Array.prototype.forEach.call(btns,function(btn){
          btn.addEventListener('click',function(){
            var pick=Number(btn.getAttribute('data-ck-qopt'));
            var ansIdx=typeof rawAns==='number'?rawAns:quizOpts.indexOf(rawAns);
            Array.prototype.forEach.call(btns,function(b){
              b.disabled=true;
              if(Number(b.getAttribute('data-ck-qopt'))===ansIdx)b.classList.add('ok');
            });
            var qfb=stageSlideHost.querySelector('[data-ck-qfb]');
            var expl=s.explanation?(' — '+s.explanation):'';
            if(pick===ansIdx){
              playSound('correct');toast('Correct!','success');
              if(qfb){qfb.className='ck-ws-fb ok';qfb.textContent='✓ Correct'+expl;}
            }else{
              btn.classList.add('no');playSound('tryAgain');toast('Not quite — see the highlighted answer.','warn');
              if(qfb){qfb.className='ck-ws-fb no';qfb.textContent='✕ Highlighted answer is correct'+expl;}
            }
          });
        });
      }
    }

    function goTo(n){
      var nextIdx=Math.max(0,Math.min(slides.length-1,Number(n)||0));
      lastDir=nextIdx>=idx?1:-1;
      idx=nextIdx;
      renderSlide();
    }
    function next(){if(idx<slides.length-1){lastDir=1;idx++;playSound('tap');renderSlide();}else if(autoPlay){lastDir=1;idx=0;renderSlide();}}
    function prev(){if(idx>0){lastDir=-1;idx--;playSound('tap');renderSlide();}}
    function toggleAuto(){
      autoPlay=!autoPlay;
      var ab=bar.querySelector('[data-ck-auto]');
      if(ab){ab.classList.toggle('active',autoPlay);ab.textContent=autoPlay?'Stop Play':'Auto-Play';}
      if(autoTimer){clearInterval(autoTimer);autoTimer=0;}
      if(autoPlay)autoTimer=setInterval(next,4800);
    }
    function toggleFullscreen(){
      playSound('tap');
      try{
        if(!document.fullscreenElement&&shell.requestFullscreen)shell.requestFullscreen();
        else if(document.fullscreenElement&&document.exitFullscreen)document.exitFullscreen();
      }catch(_){
        showRail=!showRail;renderRail();
      }
    }
    function exportPptx(){
      playSound('tap');
      toast('Generating PowerPoint (.pptx)…','success');
      try{if(window.parent&&window.parent!==window){window.parent.postMessage({type:'companion:export-pptx',deck:deckData},'*');return;}}catch(_){}
      toast('Open inside Companion Studio to download .pptx files.','warn');
    }
    function exportPdf(){
      playSound('tap');
      toast('Generating Widescreen PDF (.pdf)…','success');
      try{if(window.parent&&window.parent!==window){window.parent.postMessage({type:'companion:export-pdf',deck:deckData},'*');return;}}catch(_){}
      try{window.print();}catch(_){}
    }

    var rb=bar.querySelector('[data-ck-rail]');
    if(rb)rb.addEventListener('click',function(){showRail=!showRail;rb.classList.toggle('active',showRail);renderRail();});
    var ts=bar.querySelector('[data-ck-tr]');
    if(ts)ts.addEventListener('change',function(){transition=ts.value;renderSlide();});
    var ab=bar.querySelector('[data-ck-auto]');if(ab)ab.addEventListener('click',toggleAuto);
    var fs=bar.querySelector('[data-ck-fs]');if(fs)fs.addEventListener('click',toggleFullscreen);
    var nb=bar.querySelector('[data-ck-notes]');if(nb)nb.addEventListener('click',function(){showNotes=!showNotes;nb.classList.toggle('active',showNotes);renderSlide();});
    bar.querySelector('[data-ck-pdf]').addEventListener('click',exportPdf);
    bar.querySelector('[data-ck-pptx]').addEventListener('click',exportPptx);
    nav.querySelector('[data-ck-prev]').addEventListener('click',prev);
    nav.querySelector('[data-ck-next]').addEventListener('click',next);

    function onKey(e){
      if(e.target&&/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
      if(e.key==='ArrowRight'||e.key===' '){e.preventDefault();next();}
      else if(e.key==='ArrowLeft'){e.preventDefault();prev();}
      else if(e.key==='Home'){e.preventDefault();goTo(0);}
      else if(e.key==='End'){e.preventDefault();goTo(slides.length-1);}
      else if((e.key==='n'||e.key==='N')&&hasAnyNotes){showNotes=!showNotes;renderSlide();}
    }
    window.addEventListener('keydown',onKey);
    function destroyDeck(){
      if(autoTimer){clearInterval(autoTimer);autoTimer=0;}
      destroyScene();
      if(backdropHandle&&typeof backdropHandle.destroy==='function'){try{backdropHandle.destroy();}catch(_){}}
      backdropHandle=null;
      window.removeEventListener('keydown',onKey);
    }
    host._ckDeckCleanup=destroyDeck;

    renderSlide();
    return {goTo:goTo,next:next,prev:prev,current:function(){return idx;},getDeck:function(){return clone(deckData);},exportPptx:exportPptx,exportPdf:exportPdf,print:exportPdf,destroy:destroyDeck};
  }
  `;
}
