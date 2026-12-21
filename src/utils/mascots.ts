/**
 * @file src/utils/mascots.ts
 * Official Companion Startup Mascot Kit: **Nurif** (The Little Lantern Bot)
 * and **Rafi** (The Pocket Study Bot) — designed for Muslim kids' lessons,
 * quizzes, posts, and HTML5 games.
 *
 * Renders crisp, 100% offline animated vector SVGs across React UI, Markdown
 * callouts, DOM game widgets, and HTML5 <canvas> game loops (`window.CompanionMascots`).
 * Modularization rule: keep every source file strictly <= 700 lines.
 */

export type MascotId = 'nurif' | 'rafi';

export type MascotMood =
  | 'idle'
  | 'happy'
  | 'thinking'
  | 'celebrate'
  | 'encourage'
  | 'wave';

export interface MascotProfile {
  id: MascotId;
  name: string;
  role: string;
  tagline: string;
  primaryColor: string;
  accentColor: string;
  surfaceTint: string;
  borderTint: string;
  aliases: readonly string[];
}

export const MASCOT_PROFILES: Record<MascotId, MascotProfile> = {
  nurif: {
    id: 'nurif',
    name: 'Nurif',
    role: 'Lantern Guide Bot',
    tagline: 'Warm light for stories, Duas, Hijaiyah & gentle learning',
    primaryColor: '#0F9D8A',
    accentColor: '#F5B82E',
    surfaceTint: 'rgba(15, 157, 138, 0.08)',
    borderTint: 'rgba(15, 157, 138, 0.28)',
    aliases: ['nurif', 'nuri', 'noor', 'nur'],
  },
  rafi: {
    id: 'rafi',
    name: 'Rafi',
    role: 'Pocket Study Bot',
    tagline: 'Playful buddy for quizzes, games, puzzles & star streaks',
    primaryColor: '#10B981',
    accentColor: '#F59E0B',
    surfaceTint: 'rgba(245, 158, 11, 0.08)',
    borderTint: 'rgba(16, 185, 129, 0.30)',
    aliases: ['rafi', 'rafiq', 'rafee'],
  },
};

export const MASCOT_MOODS: readonly MascotMood[] = [
  'idle',
  'happy',
  'thinking',
  'celebrate',
  'encourage',
  'wave',
] as const;

/** Normalizes any character name or alias (`Nuri`, `Nurif`, `Rafiq`, `Rafi`) into a MascotId. */
export function resolveMascotId(raw: unknown): MascotId | null {
  if (typeof raw !== 'string') return null;
  const clean = raw.trim().toLowerCase();
  if (!clean) return null;
  for (const profile of Object.values(MASCOT_PROFILES)) {
    if (profile.aliases.includes(clean)) return profile.id;
  }
  return null;
}

/** Normalizes any mood string or friendly synonym into a valid MascotMood. */
export function resolveMascotMood(raw: unknown): MascotMood {
  if (typeof raw !== 'string') return 'idle';
  const clean = raw.trim().toLowerCase();
  if (
    clean === 'idle' ||
    clean === 'happy' ||
    clean === 'thinking' ||
    clean === 'celebrate' ||
    clean === 'encourage' ||
    clean === 'wave'
  ) {
    return clean;
  }
  if (clean === 'excited' || clean === 'win' || clean === 'cheer' || clean === 'correct') {
    return 'celebrate';
  }
  if (clean === 'sad' || clean === 'wrong' || clean === 'retry' || clean === 'try-again' || clean === 'support') {
    return 'encourage';
  }
  if (clean === 'think' || clean === 'curious' || clean === 'question' || clean === 'hmm') {
    return 'thinking';
  }
  if (clean === 'hello' || clean === 'hi' || clean === 'salam' || clean === 'greet') {
    return 'wave';
  }
  if (clean === 'smile' || clean === 'joy' || clean === 'proud') {
    return 'happy';
  }
  return 'idle';
}

function renderFaceExpression(mood: MascotMood, eyeColor: string, cheekColor: string): string {
  const cheeks = `<ellipse cx="42" cy="70" rx="5.5" ry="3" fill="${cheekColor}" opacity="0.45"/>
    <ellipse cx="78" cy="70" rx="5.5" ry="3" fill="${cheekColor}" opacity="0.45"/>`;

  if (mood === 'celebrate') {
    return `${cheeks}
      <path d="M42 62 Q48 53 54 62" fill="none" stroke="${eyeColor}" stroke-width="4" stroke-linecap="round"/>
      <path d="M66 62 Q72 53 78 62" fill="none" stroke="${eyeColor}" stroke-width="4" stroke-linecap="round"/>
      <path d="M51 70 Q60 80 69 70" fill="none" stroke="${eyeColor}" stroke-width="3.4" stroke-linecap="round"/>`;
  }

  if (mood === 'happy' || mood === 'wave') {
    return `${cheeks}
      <circle cx="48" cy="60" r="5.2" fill="${eyeColor}"/>
      <circle cx="49.8" cy="58.2" r="1.8" fill="#FFFFFF"/>
      <circle cx="72" cy="60" r="5.2" fill="${eyeColor}"/>
      <circle cx="73.8" cy="58.2" r="1.8" fill="#FFFFFF"/>
      <path d="M52 70 Q60 77 68 70" fill="none" stroke="${eyeColor}" stroke-width="3.2" stroke-linecap="round"/>`;
  }

  if (mood === 'thinking') {
    return `<circle cx="49" cy="58.5" r="4.8" fill="${eyeColor}"/>
      <circle cx="50.5" cy="56.8" r="1.6" fill="#FFFFFF"/>
      <circle cx="73" cy="58.5" r="4.8" fill="${eyeColor}"/>
      <circle cx="74.5" cy="56.8" r="1.6" fill="#FFFFFF"/>
      <path d="M55 71 Q60 69 65 71" fill="none" stroke="${eyeColor}" stroke-width="2.8" stroke-linecap="round"/>
      <circle cx="96" cy="36" r="2.6" fill="#F5B82E" opacity="0.9"/>
      <circle cx="103" cy="28" r="3.8" fill="#F5B82E" opacity="0.78"/>`;
  }

  if (mood === 'encourage') {
    return `${cheeks}
      <circle cx="48" cy="61" r="4.8" fill="${eyeColor}"/>
      <circle cx="49.5" cy="59.4" r="1.7" fill="#FFFFFF"/>
      <circle cx="72" cy="61" r="4.8" fill="${eyeColor}"/>
      <circle cx="73.5" cy="59.4" r="1.7" fill="#FFFFFF"/>
      <path d="M43 53 Q48 50 53 52" fill="none" stroke="${eyeColor}" stroke-width="2.2" stroke-linecap="round" opacity="0.8"/>
      <path d="M67 52 Q72 50 77 53" fill="none" stroke="${eyeColor}" stroke-width="2.2" stroke-linecap="round" opacity="0.8"/>
      <path d="M53 71 Q60 75 67 71" fill="none" stroke="${eyeColor}" stroke-width="2.8" stroke-linecap="round"/>`;
  }

  // idle
  return `${cheeks}
    <circle cx="48" cy="60" r="4.8" fill="${eyeColor}"/>
    <circle cx="49.6" cy="58.4" r="1.6" fill="#FFFFFF"/>
    <circle cx="72" cy="60" r="4.8" fill="${eyeColor}"/>
    <circle cx="73.6" cy="58.4" r="1.6" fill="#FFFFFF"/>
    <path d="M54 70 Q60 74.5 66 70" fill="none" stroke="${eyeColor}" stroke-width="2.8" stroke-linecap="round"/>`;
}

function renderCelebrateSparkles(): string {
  return `<g fill="#F5B82E">
    <path d="M18 24 L20.5 18 L23 24 L29 26.5 L23 29 L20.5 35 L18 29 L12 26.5 Z"/>
    <path d="M97 22 L99 17 L101 22 L106 24 L101 26 L99 31 L97 26 L92 24 Z" opacity="0.92"/>
    <circle cx="105" cy="48" r="2.6" fill="#34D399"/>
    <circle cx="15" cy="52" r="2.4" fill="#38BDF8"/>
  </g>`;
}

/**
 * Renders **Nurif** (The Little Lantern Bot) or **Rafi** (The Pocket Study Bot)
 * as a clean, self-contained SVG string with subtle CSS animations.
 */
export function renderMascotSvg(
  character: MascotId,
  mood: MascotMood = 'idle',
  options?: { size?: number; animated?: boolean }
): string {
  const size = Math.max(24, Math.min(320, Math.round(options?.size ?? 96)));
  const animated = options?.animated !== false;
  const animClass =
    !animated
      ? ''
      : mood === 'celebrate'
      ? 'cm-bounce'
      : mood === 'wave'
      ? 'cm-float'
      : 'cm-float';

  const inlineStyle = animated
    ? `<style>
      .cm-float{animation:cmFloat 3.2s ease-in-out infinite;transform-origin:60px 64px;}
      .cm-bounce{animation:cmBounce .75s ease-in-out infinite;transform-origin:60px 64px;}
      .cm-wave-hand{animation:cmWave .9s ease-in-out infinite;transform-origin:96px 76px;}
      @keyframes cmFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-3.5px)}}
      @keyframes cmBounce{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-6px) scale(1.03)}}
      @keyframes cmWave{0%,100%{transform:rotate(0deg)}50%{transform:rotate(-20deg)}}
    </style>`
    : '';

  if (character === 'nurif') {
    const glowOpacity = mood === 'celebrate' ? '0.45' : mood === 'happy' ? '0.28' : '0.18';
    const rightHand =
      mood === 'wave'
        ? `<g class="cm-wave-hand"><circle cx="99" cy="56" r="8" fill="#0F9D8A" stroke="#F5B82E" stroke-width="2.4"/></g>`
        : mood === 'celebrate'
        ? `<circle cx="99" cy="54" r="8" fill="#0F9D8A" stroke="#F5B82E" stroke-width="2.4"/>`
        : `<circle cx="97" cy="76" r="7.5" fill="#0F9D8A" stroke="#F5B82E" stroke-width="2.2"/>`;
    const leftHand =
      mood === 'celebrate'
        ? `<circle cx="21" cy="54" r="8" fill="#0F9D8A" stroke="#F5B82E" stroke-width="2.4"/>`
        : `<circle cx="23" cy="76" r="7.5" fill="#0F9D8A" stroke="#F5B82E" stroke-width="2.2"/>`;

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${size}" height="${size}" role="img" aria-label="Nurif the Lantern Bot (${mood})">
  ${inlineStyle}
  <defs>
    <radialGradient id="nurifGlow-${mood}" cx="50%" cy="46%" r="50%">
      <stop offset="0%" stop-color="#F5B82E" stop-opacity="${glowOpacity}"/>
      <stop offset="100%" stop-color="#F5B82E" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="nurifBody-${mood}" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#19B5A0"/>
      <stop offset="100%" stop-color="#0B7A6B"/>
    </linearGradient>
  </defs>
  <ellipse cx="60" cy="111" rx="24" ry="4.5" fill="#0F172A" opacity="0.16"/>
  <circle cx="60" cy="60" r="52" fill="url(#nurifGlow-${mood})"/>
  ${mood === 'celebrate' ? renderCelebrateSparkles() : ''}
  <g class="${animClass}">
    <!-- Lantern crown & golden crescent charm -->
    <rect x="50" y="25" width="20" height="7" rx="3.5" fill="#F5B82E"/>
    <path d="M60 11 A9 9 0 1 0 68 23 A6.8 6.8 0 1 1 60 11 Z" fill="#F5B82E"/>
    <!-- Floating mittens -->
    ${leftHand}
    ${rightHand}
    <!-- Lantern dome body -->
    <rect x="29" y="31" width="62" height="68" rx="28" fill="url(#nurifBody-${mood})" stroke="#F5B82E" stroke-width="3"/>
    <!-- Soft top sheen -->
    <path d="M40 38 Q60 32 80 38" fill="none" stroke="#FFF9EE" stroke-width="2.4" stroke-linecap="round" opacity="0.45"/>
    <!-- Smooth dark visor -->
    <rect x="36" y="45" width="48" height="36" rx="15" fill="#0F172A"/>
    ${renderFaceExpression(mood, '#FDE68A', '#FB7185')}
    <!-- Lantern lower golden base & tiny light core -->
    <rect x="44" y="88" width="32" height="6" rx="3" fill="#F5B82E"/>
    <circle cx="60" cy="100" r="4.5" fill="#FFF9EE" stroke="#F5B82E" stroke-width="2"/>
  </g>
</svg>`;
  }

  // Rafi — The Pocket Study Bot
  const rightArm =
    mood === 'wave'
      ? `<g class="cm-wave-hand"><rect x="92" y="47" width="11" height="20" rx="5.5" fill="#10B981" stroke="#F59E0B" stroke-width="2.2"/></g>`
      : mood === 'celebrate'
      ? `<rect x="93" y="48" width="11" height="20" rx="5.5" transform="rotate(-18 98 58)" fill="#10B981" stroke="#F59E0B" stroke-width="2.2"/>`
      : `<rect x="92" y="66" width="10" height="19" rx="5" fill="#10B981" stroke="#F59E0B" stroke-width="2.2"/>`;
  const leftArm =
    mood === 'celebrate'
      ? `<rect x="16" y="48" width="11" height="20" rx="5.5" transform="rotate(18 21 58)" fill="#10B981" stroke="#F59E0B" stroke-width="2.2"/>`
      : `<rect x="18" y="66" width="10" height="19" rx="5" fill="#10B981" stroke="#F59E0B" stroke-width="2.2"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${size}" height="${size}" role="img" aria-label="Rafi the Pocket Study Bot (${mood})">
  ${inlineStyle}
  <defs>
    <linearGradient id="rafiBody" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#34D399"/>
      <stop offset="100%" stop-color="#059669"/>
    </linearGradient>
  </defs>
  <ellipse cx="60" cy="112" rx="26" ry="4.5" fill="#0F172A" opacity="0.16"/>
  ${mood === 'celebrate' ? renderCelebrateSparkles() : ''}
  <g class="${animClass}">
    <!-- Crescent-sprout antenna -->
    <line x1="60" y1="30" x2="60" y2="20" stroke="#F59E0B" stroke-width="3.2" stroke-linecap="round"/>
    <circle cx="60" cy="16" r="5" fill="#F59E0B"/>
    <!-- Headphones / ear pods -->
    <rect x="22" y="48" width="8" height="20" rx="4" fill="#F59E0B"/>
    <rect x="90" y="48" width="8" height="20" rx="4" fill="#F59E0B"/>
    <!-- Arms -->
    ${leftArm}
    ${rightArm}
    <!-- Little bouncy feet -->
    <rect x="41" y="96" width="13" height="10" rx="5" fill="#047857"/>
    <rect x="66" y="96" width="13" height="10" rx="5" fill="#047857"/>
    <!-- Rounded-square squishy chassis -->
    <rect x="28" y="30" width="64" height="69" rx="20" fill="url(#rafiBody)" stroke="#047857" stroke-width="2.5"/>
    <!-- Visor face -->
    <rect x="35" y="42" width="50" height="35" rx="12" fill="#0F172A"/>
    ${renderFaceExpression(mood, '#6EE7B7', '#FBBF24')}
    <!-- Cream belly badge with 8-point geometric star -->
    <rect x="42" y="81" width="36" height="13" rx="6.5" fill="#FFFBEB"/>
    <path d="M60 83 L61.6 86 L65 87.5 L61.6 89 L60 92 L58.4 89 L55 87.5 L58.4 86 Z" fill="#F59E0B"/>
  </g>
</svg>`;
}

/**
 * Generates a compact, zero-dependency inline `<script>` injected into compiled
 * HTML5 Code Studio builds whenever a game/quiz references `CompanionMascots`.
 * Exposes:
 * - `CompanionMascots.svg(character, mood, size)`
 * - `CompanionMascots.mount(target, { character, mood, size, speech })`
 * - `CompanionMascots.drawToCanvas(ctx, character, mood, x, y, size)`
 * - `CompanionMascots.list()`
 */
export function buildMascotRuntimeScript(): string {
  const preRendered: Record<MascotId, Record<MascotMood, string>> = {
    nurif: {
      idle: renderMascotSvg('nurif', 'idle', { size: 120, animated: true }),
      happy: renderMascotSvg('nurif', 'happy', { size: 120, animated: true }),
      thinking: renderMascotSvg('nurif', 'thinking', { size: 120, animated: true }),
      celebrate: renderMascotSvg('nurif', 'celebrate', { size: 120, animated: true }),
      encourage: renderMascotSvg('nurif', 'encourage', { size: 120, animated: true }),
      wave: renderMascotSvg('nurif', 'wave', { size: 120, animated: true }),
    },
    rafi: {
      idle: renderMascotSvg('rafi', 'idle', { size: 120, animated: true }),
      happy: renderMascotSvg('rafi', 'happy', { size: 120, animated: true }),
      thinking: renderMascotSvg('rafi', 'thinking', { size: 120, animated: true }),
      celebrate: renderMascotSvg('rafi', 'celebrate', { size: 120, animated: true }),
      encourage: renderMascotSvg('rafi', 'encourage', { size: 120, animated: true }),
      wave: renderMascotSvg('rafi', 'wave', { size: 120, animated: true }),
    },
  };

  const payload = JSON.stringify(preRendered).replace(/<\/script>/gi, '<\\/script>');

  return `<script data-companion-runtime="1">(function(){
  var SVGS=${payload};
  var CACHE={};
  function normChar(c){
    var s=String(c||'nurif').trim().toLowerCase();
    if(s==='rafi'||s==='rafiq'||s==='rafee')return 'rafi';
    return 'nurif';
  }
  function normMood(m){
    var s=String(m||'idle').trim().toLowerCase();
    if(SVGS.nurif[s])return s;
    if(s==='excited'||s==='win'||s==='cheer'||s==='correct')return 'celebrate';
    if(s==='sad'||s==='wrong'||s==='retry'||s==='support')return 'encourage';
    if(s==='think'||s==='curious'||s==='question')return 'thinking';
    if(s==='hello'||s==='hi'||s==='salam'||s==='greet')return 'wave';
    if(s==='smile'||s==='joy'||s==='proud')return 'happy';
    return 'idle';
  }
  function getSvg(character,mood,size){
    var c=normChar(character),m=normMood(mood),raw=SVGS[c][m]||SVGS.nurif.idle;
    if(size){
      var n=Math.max(20,Math.round(Number(size)||96));
      return raw.replace(/width="\\d+" height="\\d+"/, 'width="'+n+'" height="'+n+'"');
    }
    return raw;
  }
  function drawToCanvas(ctx,character,mood,x,y,size){
    if(!ctx)return;
    var c=normChar(character),m=normMood(mood),sz=Math.max(20,Number(size)||72);
    var key=c+':'+m;
    var entry=CACHE[key];
    if(!entry){
      var img=new Image();
      entry={img:img,ready:false};
      img.onload=function(){entry.ready=true;};
      img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(SVGS[c][m]);
      CACHE[key]=entry;
    }
    if(entry.ready){
      ctx.drawImage(entry.img,x-sz/2,y-sz/2,sz,sz);
    }else{
      ctx.save();
      ctx.fillStyle=c==='rafi'?'#10B981':'#0F9D8A';
      ctx.beginPath();ctx.arc(x,y,sz*0.36,0,Math.PI*2);ctx.fill();
      ctx.restore();
    }
  }
  function mount(target,opts){
    var el=typeof target==='string'?document.getElementById(target)||document.querySelector(target):target;
    if(!el)return null;
    var state={
      character:normChar(opts&&opts.character),
      mood:normMood(opts&&opts.mood),
      size:(opts&&opts.size)||84,
      speech:(opts&&opts.speech)||''
    };
    el.innerHTML='';
    el.style.display='inline-flex';
    el.style.alignItems='center';
    el.style.gap='10px';
    var avatar=document.createElement('div');
    avatar.style.flexShrink='0';
    var bubble=document.createElement('div');
    bubble.style.cssText='padding:8px 12px;border-radius:12px;font-size:13px;line-height:1.45;font-weight:600;max-width:260px;background:rgba(255,255,255,0.92);color:#0f172a;border:1px solid rgba(15,157,138,0.28);box-shadow:0 4px 12px rgba(15,23,42,0.08);';
    el.appendChild(avatar);
    el.appendChild(bubble);
    function render(){
      avatar.innerHTML=getSvg(state.character,state.mood,state.size);
      if(state.speech){bubble.textContent=state.speech;bubble.style.display='block';}
      else{bubble.style.display='none';}
    }
    render();
    return {
      setMood:function(m){state.mood=normMood(m);render();},
      setCharacter:function(c){state.character=normChar(c);render();},
      say:function(text,m){state.speech=String(text||'');if(m)state.mood=normMood(m);render();}
    };
  }
  window.CompanionMascots={
    list:function(){return ['nurif','rafi'];},
    svg:getSvg,
    mount:mount,
    drawToCanvas:drawToCanvas
  };
})();</script>`;
}
