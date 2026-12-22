/**
 * @file src/utils/companionDeckVisuals.ts
 * Generates lightweight animated SVG motion illustrations (10 domain topics)
 * and animated data charts (bar, progress, donut, line) for `CompanionKit.deck`
 * so presentations feature living visuals instead of flat markdown text.
 * Modularization rule: keep every source file strictly <= 700 lines.
 */

export const COMPANION_DECK_VISUALS_CSS = `
@keyframes ckFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}
@keyframes ckSpinSlow{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
@keyframes ckPulseSoft{0%,100%{opacity:.55;transform:scale(.96)}50%{opacity:1;transform:scale(1.06)}}
@keyframes ckRise{0%{transform:translateY(14px);opacity:0}35%{opacity:.95}100%{transform:translateY(-24px);opacity:0}}
@keyframes ckDashFlow{to{stroke-dashoffset:-36}}
@keyframes ckBarGrow{from{transform:scaleY(0)}to{transform:scaleY(1)}}
@keyframes ckWidthGrow{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes ckDrawLine{from{stroke-dashoffset:520}to{stroke-dashoffset:0}}
.ck-anim-float{animation:ckFloat 3.4s ease-in-out infinite;transform-origin:center;}
.ck-anim-spin{animation:ckSpinSlow 16s linear infinite;transform-origin:160px 110px;}
.ck-anim-spin-fast{animation:ckSpinSlow 9s linear infinite;transform-origin:160px 110px;}
.ck-anim-pulse{animation:ckPulseSoft 2.6s ease-in-out infinite;transform-origin:center;}
.ck-anim-rise{animation:ckRise 2.8s ease-in-out infinite;}
.ck-anim-rise-d1{animation:ckRise 2.8s ease-in-out .9s infinite;}
.ck-anim-rise-d2{animation:ckRise 2.8s ease-in-out 1.7s infinite;}
.ck-anim-flow{stroke-dasharray:8 6;animation:ckDashFlow 1.8s linear infinite;}
.ck-bar-rect{transform-box:fill-box;transform-origin:bottom;animation:ckBarGrow .58s cubic-bezier(.16,1,.3,1) both;}
.ck-prog-rect{transform-box:fill-box;transform-origin:left;animation:ckWidthGrow .62s cubic-bezier(.16,1,.3,1) both;}
.ck-line-path{stroke-dasharray:520;animation:ckDrawLine .9s cubic-bezier(.16,1,.3,1) both;}
@media (prefers-reduced-motion:reduce){.ck-anim-float,.ck-anim-spin,.ck-anim-spin-fast,.ck-anim-pulse,.ck-anim-rise,.ck-anim-rise-d1,.ck-anim-rise-d2,.ck-anim-flow,.ck-bar-rect,.ck-prog-rect,.ck-line-path{animation:none !important;}}
`.trim();

/**
 * Generates JS helpers (`renderDeckIllustration`, `renderDeckChart`) embedded
 * inside the `CompanionKit` IIFE. Relies on `esc` in closure scope.
 */
export function buildCompanionDeckVisualsJs(): string {
  return `
  function renderDeckIllustration(name){
    var k=String(name||'').toLowerCase().trim();
    var svg='';
    if(k==='photosynthesis'){
      svg='<circle cx="62" cy="48" r="24" fill="#f59e0b" opacity=".2" class="ck-anim-pulse"/>'
        +'<circle cx="62" cy="48" r="14" fill="#f59e0b"/>'
        +'<path d="M84 62 L134 94" stroke="#f59e0b" stroke-width="2.5" class="ck-anim-flow"/>'
        +'<path d="M164 196 L164 128" stroke="#0284c7" stroke-width="3.5" stroke-linecap="round"/>'
        +'<path d="M164 134 C112 134 96 76 164 56 C232 76 216 134 164 134 Z" fill="#10b981" opacity=".9" class="ck-anim-float"/>'
        +'<path d="M164 62 L164 132 M164 90 L138 78 M164 106 L190 94" stroke="#ecfdf5" stroke-width="2.2" stroke-linecap="round"/>'
        +'<circle cx="152" cy="176" r="4" fill="#38bdf8" class="ck-anim-rise"/><circle cx="174" cy="182" r="3.5" fill="#38bdf8" class="ck-anim-rise-d1"/>'
        +'<g class="ck-anim-rise-d2"><circle cx="242" cy="84" r="13" fill="var(--ck-accent)" opacity=".18"/><text x="242" y="88" text-anchor="middle" font-size="10" font-weight="700" fill="var(--ck-accent)">O2</text></g>'
        +'<g class="ck-anim-float"><circle cx="94" cy="144" r="14" fill="var(--ck-surface)" stroke="var(--ck-border)"/><text x="94" y="148" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--ck-text)">CO2</text></g>';
    }else if(k==='solar-system'){
      svg='<circle cx="160" cy="110" r="26" fill="#f59e0b" opacity=".22" class="ck-anim-pulse"/>'
        +'<circle cx="160" cy="110" r="17" fill="#f59e0b"/>'
        +'<circle cx="160" cy="110" r="44" fill="none" stroke="var(--ck-border)" stroke-dasharray="4 4"/>'
        +'<circle cx="160" cy="110" r="74" fill="none" stroke="var(--ck-border)" stroke-dasharray="4 4"/>'
        +'<circle cx="160" cy="110" r="98" fill="none" stroke="var(--ck-border)" stroke-dasharray="4 4"/>'
        +'<g class="ck-anim-spin-fast"><circle cx="204" cy="110" r="6.5" fill="#38bdf8"/></g>'
        +'<g class="ck-anim-spin"><circle cx="160" cy="36" r="9.5" fill="#0ea5e9"/><ellipse cx="160" cy="36" rx="16" ry="4" fill="none" stroke="#bae6fd" stroke-width="1.8"/><circle cx="62" cy="110" r="7.5" fill="#f97316"/></g>';
    }else if(k==='dna-helix'){
      var rungs='';
      for(var i=0;i<9;i++){
        var x=46+i*28,dy=Math.sin(i*0.85)*36;
        rungs+='<line x1="'+x+'" y1="'+(110-dy)+'" x2="'+x+'" y2="'+(110+dy)+'" stroke="var(--ck-border)" stroke-width="2"/>'
          +'<circle cx="'+x+'" cy="'+(110-dy)+'" r="6" fill="var(--ck-accent)" class="ck-anim-pulse"/>'
          +'<circle cx="'+x+'" cy="'+(110+dy)+'" r="6" fill="var(--ck-accent-2,#f59e0b)" class="ck-anim-float"/>';
      }
      svg='<path d="M46 110 Q102 42 158 110 T270 110" fill="none" stroke="var(--ck-accent)" stroke-width="3" opacity=".7"/>'
        +'<path d="M46 110 Q102 178 158 110 T270 110" fill="none" stroke="var(--ck-accent-2,#f59e0b)" stroke-width="3" opacity=".7"/>'+rungs;
    }else if(k==='growth-rocket'){
      svg='<path d="M36 176 L104 148 L166 122 L256 54" fill="none" stroke="var(--ck-accent)" stroke-width="3" class="ck-line-path"/>'
        +'<g class="ck-anim-float"><path d="M204 58 C222 42 246 38 262 40 C260 56 254 78 236 94 L204 58 Z" fill="var(--ck-accent)"/>'
        +'<circle cx="236" cy="64" r="6" fill="#ffffff"/>'
        +'<path d="M206 78 L188 94 L196 102 L214 86 Z" fill="#f59e0b" class="ck-anim-pulse"/></g>'
        +'<circle cx="68" cy="54" r="3" fill="var(--ck-accent)" class="ck-anim-pulse"/><circle cx="132" cy="40" r="2.5" fill="#f59e0b" class="ck-anim-pulse"/>'
        +'<circle cx="272" cy="134" r="3" fill="var(--ck-accent)" class="ck-anim-pulse"/>';
    }else if(k==='circuit-ai'){
      svg='<path d="M56 56 L124 96 M56 164 L124 124 M264 56 L196 96 M264 164 L196 124 M160 32 L160 76 M160 188 L160 144" stroke="var(--ck-accent)" stroke-width="2.4" class="ck-anim-flow"/>'
        +'<rect x="122" y="74" width="76" height="72" rx="14" fill="var(--ck-surface)" stroke="var(--ck-accent)" stroke-width="2.6"/>'
        +'<rect x="138" y="90" width="44" height="40" rx="8" fill="var(--ck-accent)" opacity=".18" class="ck-anim-pulse"/>'
        +'<text x="160" y="115" text-anchor="middle" font-size="14" font-weight="800" fill="var(--ck-accent)">AI</text>'
        +'<circle cx="56" cy="56" r="8" fill="var(--ck-accent)"/><circle cx="56" cy="164" r="8" fill="var(--ck-accent-2,#f59e0b)"/>'
        +'<circle cx="264" cy="56" r="8" fill="var(--ck-accent-2,#f59e0b)"/><circle cx="264" cy="164" r="8" fill="var(--ck-accent)"/>'
        +'<circle cx="160" cy="32" r="7" fill="var(--ck-accent)"/><circle cx="160" cy="188" r="7" fill="var(--ck-accent)"/>';
    }else if(k==='water-cycle'){
      svg='<rect x="28" y="156" width="264" height="36" rx="10" fill="#0284c7" opacity=".82"/>'
        +'<g class="ck-anim-float"><circle cx="122" cy="64" r="22" fill="#e2e8f0"/><circle cx="148" cy="56" r="26" fill="#f8fafc"/><circle cx="178" cy="64" r="21" fill="#e2e8f0"/></g>'
        +'<path d="M74 148 Q66 126 76 106 M98 148 Q90 126 100 106" fill="none" stroke="#38bdf8" stroke-width="2.4" class="ck-anim-rise"/>'
        +'<path d="M138 92 L134 114 M156 94 L152 118 M174 92 L170 114" stroke="#0ea5e9" stroke-width="2.6" stroke-linecap="round" class="ck-anim-flow"/>'
        +'<circle cx="250" cy="48" r="16" fill="#f59e0b" class="ck-anim-pulse"/>';
    }else if(k==='world-map'){
      svg='<circle cx="160" cy="110" r="72" fill="var(--ck-accent)" opacity=".1" stroke="var(--ck-accent)" stroke-width="2"/>'
        +'<ellipse cx="160" cy="110" rx="34" ry="72" fill="none" stroke="var(--ck-border)" stroke-width="1.5"/>'
        +'<line x1="88" y1="110" x2="232" y2="110" stroke="var(--ck-border)" stroke-width="1.5"/>'
        +'<path d="M104 94 Q160 44 218 88" fill="none" stroke="var(--ck-accent)" stroke-width="2.6" class="ck-anim-flow"/>'
        +'<path d="M118 142 Q168 104 212 130" fill="none" stroke="var(--ck-accent-2,#f59e0b)" stroke-width="2.4" class="ck-anim-flow"/>'
        +'<circle cx="104" cy="94" r="5.5" fill="var(--ck-accent)" class="ck-anim-pulse"/>'
        +'<circle cx="218" cy="88" r="5.5" fill="var(--ck-accent)" class="ck-anim-pulse"/>'
        +'<circle cx="118" cy="142" r="5" fill="var(--ck-accent-2,#f59e0b)"/>';
    }else if(k==='geometry-prism'){
      svg='<line x1="26" y1="120" x2="128" y2="104" stroke="var(--ck-text)" stroke-width="3" opacity=".75"/>'
        +'<line x1="184" y1="96" x2="292" y2="62" stroke="#ef4444" stroke-width="3" class="ck-anim-flow"/>'
        +'<line x1="188" y1="108" x2="294" y2="108" stroke="#f59e0b" stroke-width="3" class="ck-anim-flow"/>'
        +'<line x1="184" y1="120" x2="292" y2="152" stroke="#0ea5e9" stroke-width="3" class="ck-anim-flow"/>'
        +'<polygon points="158,36 102,164 214,164" fill="var(--ck-accent)" opacity=".18" stroke="var(--ck-accent)" stroke-width="2.8" class="ck-anim-float"/>';
    }else if(k==='team-collaboration'){
      svg='<circle cx="160" cy="110" r="54" fill="none" stroke="var(--ck-border)" stroke-width="2" stroke-dasharray="5 5"/>'
        +'<g class="ck-anim-spin"><circle cx="160" cy="56" r="14" fill="var(--ck-accent)"/><circle cx="207" cy="137" r="14" fill="var(--ck-accent-2,#f59e0b)"/><circle cx="113" cy="137" r="14" fill="#10b981"/></g>'
        +'<circle cx="160" cy="110" r="18" fill="var(--ck-surface)" stroke="var(--ck-accent)" stroke-width="2.5" class="ck-anim-pulse"/>'
        +'<circle cx="160" cy="110" r="6" fill="var(--ck-accent)"/>';
    }else{
      // financial-growth & smart geometric showcase fallback
      svg='<rect x="52" y="132" width="32" height="52" rx="6" fill="var(--ck-accent)" opacity=".45" class="ck-bar-rect"/>'
        +'<rect x="104" y="106" width="32" height="78" rx="6" fill="var(--ck-accent)" opacity=".68" class="ck-bar-rect"/>'
        +'<rect x="156" y="82" width="32" height="102" rx="6" fill="var(--ck-accent)" opacity=".86" class="ck-bar-rect"/>'
        +'<rect x="208" y="54" width="32" height="130" rx="6" fill="var(--ck-accent-2,#f59e0b)" class="ck-bar-rect"/>'
        +'<path d="M56 116 L120 88 L172 64 L236 34" fill="none" stroke="var(--ck-text)" stroke-width="2.8" stroke-linecap="round" class="ck-line-path"/>'
        +'<circle cx="236" cy="34" r="6" fill="var(--ck-accent-2,#f59e0b)" class="ck-anim-pulse"/>';
    }
    return '<svg viewBox="0 0 320 220" width="100%" height="100%" style="display:block;max-height:100%;" aria-hidden="true">'+svg+'</svg>';
  }

  function renderDeckChart(chart){
    if(!chart||!Array.isArray(chart.data)||!chart.data.length)return '';
    var type=String(chart.type||'bar').toLowerCase();
    var data=chart.data.slice(0,8);
    var unit=esc(chart.unit||'');
    var maxVal=1;
    var sumVal=0;
    data.forEach(function(d){var v=Number(d.value)||0;if(v>maxVal)maxVal=v;sumVal+=Math.max(0,v);});
    var palette=['var(--ck-accent)','var(--ck-accent-2,#0f766e)','#0ea5e9','#10b981','#f59e0b','#e11d48'];
    var head=chart.title?'<div style="font-size:13.5px;font-weight:700;color:var(--ck-text);margin-bottom:10px;">'+esc(chart.title)+'</div>':'';

    if(type==='progress'){
      return '<div class="ck-chart-box">'+head+'<div style="display:flex;flex-direction:column;gap:11px;">'
        +data.map(function(d,i){
          var pct=Math.max(4,Math.round(((Number(d.value)||0)/maxVal)*100));
          var col=d.color?('#'+String(d.color).replace(/^#/,'')):palette[i%palette.length];
          return '<div><div style="display:flex;justify-content:space-between;font-size:12.5px;font-weight:600;margin-bottom:4px;"><span>'+esc(d.label)+'</span><span style="font-variant-numeric:tabular-nums;color:'+col+';">'+esc(d.value)+unit+'</span></div>'
            +'<div style="height:10px;border-radius:99px;background:var(--ck-surface-soft);overflow:hidden;"><div class="ck-prog-rect" style="height:100%;width:'+pct+'%;border-radius:99px;background:'+col+';animation-delay:'+(i*75)+'ms;"></div></div></div>';
        }).join('')+'</div></div>';
    }

    if(type==='donut'){
      var r=56,c=2*Math.PI*r,off=0;
      var segs=data.map(function(d,i){
        var frac=sumVal>0?(Math.max(0,Number(d.value)||0)/sumVal):0;
        var len=frac*c;
        var col=d.color?('#'+String(d.color).replace(/^#/,'')):palette[i%palette.length];
        var seg='<circle cx="80" cy="80" r="'+r+'" fill="none" stroke="'+col+'" stroke-width="20" stroke-dasharray="'+len.toFixed(1)+' '+(c-len).toFixed(1)+'" stroke-dashoffset="'+(-off).toFixed(1)+'" transform="rotate(-90 80 80)"/>';
        off+=len;
        return seg;
      }).join('');
      var leg=data.map(function(d,i){
        var col=d.color?('#'+String(d.color).replace(/^#/,'')):palette[i%palette.length];
        return '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:13px;"><span style="display:flex;align-items:center;gap:8px;"><span style="width:10px;height:10px;border-radius:3px;background:'+col+';flex-shrink:0;"></span><span>'+esc(d.label)+'</span></span><strong style="font-variant-numeric:tabular-nums;">'+esc(d.value)+unit+'</strong></div>';
      }).join('');
      return '<div class="ck-chart-box">'+head+'<div style="display:grid;grid-template-columns:170px 1fr;gap:20px;align-items:center;">'
        +'<svg viewBox="0 0 160 160" width="160" height="160"><circle cx="80" cy="80" r="'+r+'" fill="none" stroke="var(--ck-surface-soft)" stroke-width="20"/>'+segs+'<text x="80" y="85" text-anchor="middle" font-size="16" font-weight="800" fill="var(--ck-text)">'+Math.round(sumVal)+unit+'</text></svg>'
        +'<div style="display:flex;flex-direction:column;gap:9px;">'+leg+'</div></div></div>';
    }

    // Bar or Line SVG chart
    var W=520,H=200,padL=24,padR=24,padT=26,padB=34,plotW=W-padL-padR,plotH=H-padT-padB;
    var slot=plotW/data.length;
    var grid='<line x1="'+padL+'" y1="'+(H-padB)+'" x2="'+(W-padR)+'" y2="'+(H-padB)+'" stroke="var(--ck-border)" stroke-width="1.2"/>'
      +'<line x1="'+padL+'" y1="'+(padT+plotH*0.5)+'" x2="'+(W-padR)+'" y2="'+(padT+plotH*0.5)+'" stroke="var(--ck-border)" stroke-dasharray="4 4" opacity=".6"/>';
    var shapes='',pts=[];
    data.forEach(function(d,i){
      var v=Number(d.value)||0,bh=Math.max(6,(v/maxVal)*plotH);
      var cx=padL+i*slot+slot*0.5,by=H-padB-bh;
      var col=d.color?('#'+String(d.color).replace(/^#/,'')):palette[i%palette.length];
      pts.push(cx.toFixed(1)+','+by.toFixed(1));
      if(type==='bar'){
        var bw=Math.min(54,slot*0.58);
        shapes+='<rect class="ck-bar-rect" style="animation-delay:'+(i*70)+'ms;" x="'+(cx-bw/2).toFixed(1)+'" y="'+by.toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+bh.toFixed(1)+'" rx="6" fill="'+col+'"/>';
      }
      shapes+='<text x="'+cx.toFixed(1)+'" y="'+(by-7).toFixed(1)+'" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--ck-text)">'+esc(v)+unit+'</text>';
      shapes+='<text x="'+cx.toFixed(1)+'" y="'+(H-12).toFixed(1)+'" text-anchor="middle" font-size="11" fill="var(--ck-muted)">'+esc(String(d.label).slice(0,14))+'</text>';
    });
    if(type==='line'&&pts.length>1){
      shapes='<polyline class="ck-line-path" fill="none" stroke="var(--ck-accent)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="'+pts.join(' ')+'"/>'
        +pts.map(function(pt){var xy=pt.split(',');return '<circle cx="'+xy[0]+'" cy="'+xy[1]+'" r="5" fill="var(--ck-accent)" stroke="var(--ck-surface)" stroke-width="2"/>';}).join('')
        +shapes;
    }
    return '<div class="ck-chart-box">'+head+'<svg viewBox="0 0 '+W+' '+H+'" width="100%" style="display:block;max-height:220px;">'+grid+shapes+'</svg></div>';
  }
  `;
}
