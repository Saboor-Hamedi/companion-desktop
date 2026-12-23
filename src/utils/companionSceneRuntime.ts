/**
 * @file src/utils/companionSceneRuntime.ts
 * Generates the compact zero-dependency browser runtime JS for
 * `window.CompanionKit.scene` (`draw`, `mount`, `list`) so any generated game,
 * quiz, simulation, or template can run all 12 rich living environments offline
 * (complete with characters, vehicles, landmarks, wildlife & atmospheric FX).
 * Modularization rule: keep every source file strictly <= 700 lines.
 */
import { COMPANION_SCENES } from './companionScenes.ts';

export function buildCompanionSceneRuntimeJs(): string {
  const catalog = COMPANION_SCENES.map((s) => ({
    id: s.id,
    name: s.name,
    category: s.category,
    pairedTheme: s.pairedTheme,
    bestFor: s.bestFor,
    elements: s.elements,
  }));

  return `
  // 9. Lightweight Procedural Living Environments (CompanionKit.scene)
  var SCENE_CATALOG=${JSON.stringify(catalog)};
  function sceneHash(s){var x=Math.sin(s*127.1+311.7)*43758.5453123;return x-Math.floor(x);}
  function sceneRRect(ctx,x,y,w,h,r){
    if(ctx.roundRect){ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();return;}
    r=Math.min(r,w*0.5,h*0.5);ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);
    ctx.quadraticCurveTo(x+w,y,x+w,y+r);ctx.lineTo(x+w,y+h-r);ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
    ctx.lineTo(x+r,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-r);ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath();ctx.fill();
  }
  function sceneCloud(ctx,cx,cy,sc,a){
    ctx.fillStyle='rgba(186,230,253,'+(a*0.72)+')';ctx.beginPath();
    ctx.arc(cx+2*sc,cy+5*sc,19*sc,0,6.2832);ctx.arc(cx+21*sc,cy+6*sc,21*sc,0,6.2832);ctx.arc(cx+41*sc,cy+5*sc,16*sc,0,6.2832);ctx.fill();
    ctx.fillStyle='rgba(255,255,255,'+a+')';ctx.beginPath();
    ctx.arc(cx,cy,18*sc,0,6.2832);ctx.arc(cx+18*sc,cy-7*sc,23*sc,0,6.2832);ctx.arc(cx+40*sc,cy,17*sc,0,6.2832);ctx.arc(cx+20*sc,cy+3*sc,17*sc,0,6.2832);ctx.fill();
  }
  function normSceneId(id){
    var s=String(id||'meadow-clouds').trim().toLowerCase();
    for(var i=0;i<SCENE_CATALOG.length;i++){if(SCENE_CATALOG[i].id===s)return s;}
    if(s.indexOf('highway')!==-1||s.indexOf('road')!==-1||s.indexOf('race')!==-1||s.indexOf('car')!==-1)return 'highway-rush';
    if(s.indexOf('volcano')!==-1||s.indexOf('ember')!==-1||s.indexOf('lava')!==-1||s.indexOf('fire')!==-1)return 'volcano-embers';
    if(s.indexOf('space')!==-1||s.indexOf('star')!==-1||s.indexOf('orbit')!==-1||s.indexOf('galaxy')!==-1)return 'deep-space';
    if(s.indexOf('ocean')!==-1||s.indexOf('wave')!==-1||s.indexOf('sea')!==-1||s.indexOf('harbor')!==-1)return 'ocean-waves';
    if(s.indexOf('desert')!==-1||s.indexOf('dune')!==-1||s.indexOf('camel')!==-1||s.indexOf('sand')!==-1)return 'desert-caravan';
    if(s.indexOf('lantern')!==-1||s.indexOf('ramadan')!==-1||s.indexOf('twilight')!==-1||s.indexOf('mosque')!==-1)return 'lantern-twilight';
    if(s.indexOf('snow')!==-1||s.indexOf('winter')!==-1||s.indexOf('alpine')!==-1||s.indexOf('pine')!==-1)return 'snowfall-pine';
    if(s.indexOf('forest')!==-1||s.indexOf('firefl')!==-1||s.indexOf('glade')!==-1||s.indexOf('wood')!==-1)return 'forest-fireflies';
    if(s.indexOf('rain')!==-1||s.indexOf('city')!==-1||s.indexOf('street')!==-1||s.indexOf('neon')!==-1)return 'rainy-city';
    if(s.indexOf('science')!==-1||s.indexOf('lab')!==-1||s.indexOf('grid')!==-1||s.indexOf('chem')!==-1||s.indexOf('phys')!==-1)return 'science-grid';
    if(s.indexOf('table')!==-1||s.indexOf('felt')!==-1||s.indexOf('card')!==-1||s.indexOf('chess')!==-1||s.indexOf('board')!==-1)return 'tabletop-felt';
    return 'meadow-clouds';
  }
  function drawScene(ctx,w,h,id,timeSec,opts){
    if(!ctx)return;
    opts=opts||{};
    var lite=Boolean(opts.lite);
    var t=(Number(timeSec)||0)*(opts.speed==null?1:Number(opts.speed));
    var key=normSceneId(id);
    ctx.save();
    if(key==='highway-rush'){
      var hy=h*0.5,sg=ctx.createLinearGradient(0,0,0,hy);
      sg.addColorStop(0,'#0b1026');sg.addColorStop(0.46,'#312e81');sg.addColorStop(0.78,'#9a3412');sg.addColorStop(1,'#fb923c');
      ctx.fillStyle=sg;ctx.fillRect(0,0,w,hy);
      var sr=Math.min(w,h)*0.145,sunG=ctx.createLinearGradient(w*0.5,hy-sr*1.3,w*0.5,hy);
      sunG.addColorStop(0,'#fef08a');sunG.addColorStop(0.55,'#fb923c');sunG.addColorStop(1,'#ea580c');
      ctx.fillStyle=sunG;ctx.beginPath();ctx.arc(w*0.5,hy-sr*0.08,sr,Math.PI,0);ctx.fill();
      ctx.fillStyle='#1e1b4b';ctx.beginPath();ctx.moveTo(0,hy);ctx.lineTo(w*0.14,hy-h*0.13);ctx.lineTo(w*0.28,hy-h*0.04);ctx.lineTo(w*0.43,hy-h*0.16);ctx.lineTo(w*0.62,hy-h*0.05);ctx.lineTo(w*0.79,hy-h*0.14);ctx.lineTo(w,hy-h*0.05);ctx.lineTo(w,hy);ctx.closePath();ctx.fill();
      var gg=ctx.createLinearGradient(0,hy,0,h);gg.addColorStop(0,'#1e1b4b');gg.addColorStop(1,'#0b1120');
      ctx.fillStyle=gg;ctx.fillRect(0,hy,w,h-hy);
      var cv=Math.sin(t*0.6)*w*0.05,tw=w*0.085,bw=w*0.82,vx=w*0.5+cv;
      ctx.fillStyle='#1f2937';ctx.beginPath();ctx.moveTo(vx-tw*0.5,hy);ctx.lineTo(vx+tw*0.5,hy);ctx.lineTo(w*0.5+bw*0.5,h);ctx.lineTo(w*0.5-bw*0.5,h);ctx.closePath();ctx.fill();
      ctx.strokeStyle='#f59e0b';ctx.lineWidth=2.6;ctx.beginPath();ctx.moveTo(vx-tw*0.5,hy);ctx.lineTo(w*0.5-bw*0.5,h);ctx.moveTo(vx+tw*0.5,hy);ctx.lineTo(w*0.5+bw*0.5,h);ctx.stroke();
      var segs=lite?7:12;
      for(var i=0;i<segs;i++){
        var z=((i/segs)+(t*0.9))%1,p=z*z,y=hy+p*(h-hy),cx=vx+(w*0.5-vx)*p;
        ctx.fillStyle='#f8fafc';ctx.fillRect(cx-Math.max(1.5,p*8)*0.5,y,Math.max(1.5,p*8),Math.max(2,p*26));
        var rh=(tw+(bw-tw)*p)*0.5,ph=8+p*54,pw=Math.max(1.5,p*4),lx=cx-rh-10-p*34,rx=cx+rh+8+p*34;
        ctx.fillStyle='#334155';ctx.fillRect(lx,y-ph,pw,ph);ctx.fillRect(rx,y-ph,pw,ph);
        ctx.fillStyle='#fde68a';ctx.beginPath();ctx.arc(lx+pw*0.5,y-ph,1.5+p*2.8,0,6.2832);ctx.arc(rx+pw*0.5,y-ph,1.5+p*2.8,0,6.2832);ctx.fill();
        if(i%2===0){var th=10+p*64,tw2=4+p*22;ctx.fillStyle='#0f172a';ctx.beginPath();ctx.moveTo(lx-14-p*26,y-th);ctx.lineTo(lx-14-p*26-tw2,y);ctx.lineTo(lx-14-p*26+tw2,y);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(rx+14+p*26,y-th);ctx.lineTo(rx+14+p*26-tw2,y);ctx.lineTo(rx+14+p*26+tw2,y);ctx.closePath();ctx.fill();}
      }
      var carX=w*0.5+cv*0.45+Math.sin(t*1.4)*14,carY=h*0.86+Math.sin(t*18)*1.1;
      ctx.save();ctx.translate(carX,carY);
      ctx.fillStyle='rgba(0,0,0,0.48)';ctx.beginPath();ctx.ellipse(0,14,52,10,0,0,6.2832);ctx.fill();
      ctx.fillStyle='#090d16';sceneRRect(ctx,-42,0,14,16,3);sceneRRect(ctx,28,0,14,16,3);
      ctx.fillStyle='#e11d48';sceneRRect(ctx,-44,-14,88,22,7);
      ctx.fillStyle='#be123c';ctx.beginPath();ctx.moveTo(-30,-14);ctx.lineTo(-20,-29);ctx.lineTo(20,-29);ctx.lineTo(30,-14);ctx.closePath();ctx.fill();
      ctx.fillStyle='#0f172a';ctx.beginPath();ctx.moveTo(-24,-15);ctx.lineTo(-17,-26);ctx.lineTo(17,-26);ctx.lineTo(24,-15);ctx.closePath();ctx.fill();
      ctx.fillStyle='#9f1239';ctx.fillRect(-38,-17,76,3);ctx.fillStyle='#fef08a';ctx.fillRect(-10,-5,20,6);
      ctx.fillStyle='rgba(239,68,68,0.45)';ctx.beginPath();ctx.arc(-32,-4,14,0,6.2832);ctx.arc(32,-4,14,0,6.2832);ctx.fill();
      ctx.fillStyle='#fca5a5';ctx.fillRect(-38,-7,14,5);ctx.fillRect(24,-7,14,5);
      ctx.restore();
    }else if(key==='volcano-embers'){
      var pu=0.5+0.5*Math.sin(t*2.4),vg=ctx.createLinearGradient(0,0,0,h);
      vg.addColorStop(0,'#0d060a');vg.addColorStop(0.5,'#2b0f12');vg.addColorStop(0.85,'#9a3412');vg.addColorStop(1,'#f97316');
      ctx.fillStyle=vg;ctx.fillRect(0,0,w,h);
      for(var i=0;i<(lite?4:7);i++){var slf=(sceneHash(i+2)+t*0.09)%1;ctx.fillStyle='rgba(45,25,30,'+((1-slf)*0.36)+')';ctx.beginPath();ctx.arc(w*0.5+Math.sin(t*0.8+i)*(20+slf*36),h*(0.45-slf*0.45),18+slf*46,0,6.2832);ctx.fill();}
      var lg=ctx.createRadialGradient(w*0.5,h*0.48,8,w*0.5,h*0.48,w*(0.34+pu*0.05));
      lg.addColorStop(0,'rgba(253,224,71,0.55)');lg.addColorStop(0.45,'rgba(249,115,22,0.28)');lg.addColorStop(1,'rgba(249,115,22,0)');
      ctx.fillStyle=lg;ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#1c0f13';ctx.beginPath();ctx.moveTo(0,h);ctx.lineTo(0,h*0.74);ctx.lineTo(w*0.22,h*0.58);ctx.lineTo(w*0.38,h*0.65);ctx.lineTo(w*0.46,h*0.42);ctx.lineTo(w*0.54,h*0.42);ctx.lineTo(w*0.66,h*0.66);ctx.lineTo(w*0.84,h*0.54);ctx.lineTo(w,h*0.72);ctx.lineTo(w,h);ctx.closePath();ctx.fill();
      ctx.strokeStyle='rgba(251,146,60,'+(0.75+pu*0.25)+')';ctx.lineWidth=6;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(w*0.5,h*0.43);ctx.quadraticCurveTo(w*0.48+Math.sin(t*2)*3,h*0.6,w*0.55,h*0.76);ctx.quadraticCurveTo(w*0.59,h*0.86,w*0.52,h);ctx.stroke();
      ctx.strokeStyle='#fef08a';ctx.lineWidth=2.2;ctx.stroke();
      ctx.fillStyle='#12080b';ctx.beginPath();ctx.moveTo(0,h);ctx.lineTo(0,h*0.78);ctx.lineTo(w*0.26,h*0.8);ctx.lineTo(w*0.34,h);ctx.closePath();ctx.fill();
      var fx=w*0.21,fy=h*0.79,cw=Math.sin(t*4.5)*4;
      ctx.fillStyle='#090407';ctx.beginPath();ctx.moveTo(fx-2,fy-24);ctx.lineTo(fx-14-cw,fy);ctx.lineTo(fx+5,fy);ctx.closePath();ctx.fill();
      ctx.beginPath();ctx.arc(fx,fy-28,4.5,0,6.2832);ctx.fill();
      ctx.strokeStyle='#451a03';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(fx+3,fy-18);ctx.lineTo(fx+14,fy-28);ctx.stroke();
      var tg=ctx.createRadialGradient(fx+14,fy-30,1,fx+14,fy-30,20+pu*5);tg.addColorStop(0,'rgba(254,240,138,0.95)');tg.addColorStop(0.45,'rgba(249,115,22,0.45)');tg.addColorStop(1,'rgba(249,115,22,0)');
      ctx.fillStyle=tg;ctx.beginPath();ctx.arc(fx+14,fy-30,24,0,6.2832);ctx.fill();
      for(var i=0;i<(lite?24:50);i++){
        var lf=(sceneHash(i+3)+t*(0.18+sceneHash(i+19)*0.26))%1,ex=sceneHash(i+41)*w+Math.sin(t*2.5+i)*28,ey=h*(1.02-lf*1.06),r=(1-lf*0.6)*(1.4+sceneHash(i+7)*2.4);
        ctx.fillStyle=i%3===0?'rgba(254,240,138,'+((1-lf)*0.95)+')':'rgba(251,146,60,'+((1-lf)*0.88)+')';
        ctx.beginPath();ctx.arc(ex,ey,r,0,6.2832);ctx.fill();
      }
    }else if(key==='deep-space'){
      var dg=ctx.createLinearGradient(0,0,0,h);dg.addColorStop(0,'#030612');dg.addColorStop(0.55,'#0b132b');dg.addColorStop(1,'#101d3b');
      ctx.fillStyle=dg;ctx.fillRect(0,0,w,h);
      var nb=ctx.createRadialGradient(w*0.26,h*0.36,10,w*0.26,h*0.36,w*0.42);nb.addColorStop(0,'rgba(56,189,248,0.16)');nb.addColorStop(1,'rgba(14,116,144,0)');ctx.fillStyle=nb;ctx.fillRect(0,0,w,h);
      var nb2=ctx.createRadialGradient(w*0.78,h*0.7,10,w*0.78,h*0.7,w*0.35);nb2.addColorStop(0,'rgba(245,158,11,0.1)');nb2.addColorStop(1,'rgba(245,158,11,0)');ctx.fillStyle=nb2;ctx.fillRect(0,0,w,h);
      for(var i=0;i<(lite?42:84);i++){
        var dp=(i%3)+1,sx=((sceneHash(i+5)*w)-t*dp*14)%w,x=sx<0?sx+w:sx,y=sceneHash(i+59)*h;
        ctx.fillStyle='rgba(241,245,249,'+((0.55+0.45*Math.sin(t*2.6+i))*(0.4+dp*0.2))+')';ctx.fillRect(x,y,dp*0.85,dp*0.85);
      }
      var px=w*0.76+Math.sin(t*0.2)*10,py=h*0.3+Math.cos(t*0.18)*5,pr=Math.min(w,h)*0.1;
      var pg=ctx.createRadialGradient(px-pr*0.35,py-pr*0.35,pr*0.1,px,py,pr);pg.addColorStop(0,'#bae6fd');pg.addColorStop(0.55,'#2563eb');pg.addColorStop(1,'#172554');
      ctx.fillStyle=pg;ctx.beginPath();ctx.arc(px,py,pr,0,6.2832);ctx.fill();
      ctx.strokeStyle='rgba(224,242,254,0.58)';ctx.lineWidth=3.2;ctx.beginPath();ctx.ellipse(px,py,pr*1.85,pr*0.4,-0.25,0,6.2832);ctx.stroke();
      ctx.save();ctx.translate(w*0.22+Math.cos(t*0.55)*28,h*0.24+Math.sin(t*0.55)*10);ctx.rotate(0.2+Math.sin(t*0.4)*0.08);
      ctx.fillStyle='#0284c7';ctx.fillRect(-20,-4,14,8);ctx.fillRect(6,-4,14,8);ctx.fillStyle='#e2e8f0';ctx.fillRect(-5,-5,10,10);ctx.restore();
      for(var a=0;a<(lite?2:4);a++){
        var rx=((sceneHash(a+81)*(w+90)-t*(28+a*9))%(w+90)),ax=rx<-45?rx+w+90:rx,ay=h*(0.2+sceneHash(a+93)*0.64),ar=8+(a%3)*4;
        ctx.save();ctx.translate(ax,ay);ctx.rotate(t*(0.5+a*0.2));ctx.fillStyle='#475569';ctx.beginPath();
        for(var k=0;k<7;k++){var ang=(k/7)*6.2832,rad=ar*(0.78+sceneHash(a*11+k)*0.35);if(k===0)ctx.moveTo(Math.cos(ang)*rad,Math.sin(ang)*rad);else ctx.lineTo(Math.cos(ang)*rad,Math.sin(ang)*rad);}
        ctx.closePath();ctx.fill();ctx.fillStyle='#334155';ctx.beginPath();ctx.arc(ar*0.2,-ar*0.15,ar*0.25,0,6.2832);ctx.fill();ctx.restore();
      }
      ctx.save();ctx.translate(w*0.42+Math.sin(t*0.7)*32,h*0.58+Math.sin(t*1.6)*14);ctx.rotate(Math.cos(t*1.6)*0.08);
      var fl=20+Math.sin(t*28)*6,fg=ctx.createLinearGradient(-22,0,-22-fl,0);fg.addColorStop(0,'rgba(224,242,254,0.95)');fg.addColorStop(0.5,'rgba(56,189,248,0.7)');fg.addColorStop(1,'rgba(56,189,248,0)');
      ctx.fillStyle=fg;ctx.beginPath();ctx.moveTo(-18,-5);ctx.lineTo(-18-fl,0);ctx.lineTo(-18,5);ctx.closePath();ctx.fill();
      ctx.fillStyle='#0284c7';ctx.beginPath();ctx.moveTo(-12,-5);ctx.lineTo(-22,-16);ctx.lineTo(2,-6);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(-12,5);ctx.lineTo(-22,16);ctx.lineTo(2,6);ctx.closePath();ctx.fill();
      ctx.fillStyle='#f8fafc';ctx.beginPath();ctx.moveTo(26,0);ctx.quadraticCurveTo(10,-10,-18,-8);ctx.lineTo(-18,8);ctx.quadraticCurveTo(10,10,26,0);ctx.fill();
      ctx.fillStyle='#38bdf8';ctx.beginPath();ctx.ellipse(5,0,7,3.5,0,0,6.2832);ctx.fill();ctx.restore();
      var sp=(t*0.3)%1;if(sp<0.2){var up=sp/0.2,ssx=w*(0.86-up*0.56),ssy=h*(0.1+up*0.28);ctx.strokeStyle='rgba(248,250,252,'+(1-up)+')';ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(ssx,ssy);ctx.lineTo(ssx+52,ssy-22);ctx.stroke();}
    }else if(key==='ocean-waves'){
      var og=ctx.createLinearGradient(0,0,0,h);og.addColorStop(0,'#0284c7');og.addColorStop(0.44,'#7dd3fc');og.addColorStop(0.64,'#fef3c7');og.addColorStop(1,'#075985');
      ctx.fillStyle=og;ctx.fillRect(0,0,w,h);
      var osg=ctx.createRadialGradient(w*0.2,h*0.22,6,w*0.2,h*0.22,Math.min(w,h)*0.16);osg.addColorStop(0,'rgba(255,251,235,0.98)');osg.addColorStop(0.45,'rgba(254,240,138,0.45)');osg.addColorStop(1,'rgba(254,240,138,0)');
      ctx.fillStyle=osg;ctx.beginPath();ctx.arc(w*0.2,h*0.22,Math.min(w,h)*0.16,0,6.2832);ctx.fill();
      var lhx=w*0.14,lhy=h*0.56;
      ctx.save();ctx.translate(lhx,lhy-48);ctx.rotate(Math.sin(t*1.1)*0.35);
      var bm=ctx.createLinearGradient(0,0,w*0.45,0);bm.addColorStop(0,'rgba(254,240,138,0.42)');bm.addColorStop(1,'rgba(254,240,138,0)');
      ctx.fillStyle=bm;ctx.beginPath();ctx.moveTo(0,-3);ctx.lineTo(w*0.45,-24);ctx.lineTo(w*0.45,24);ctx.lineTo(0,3);ctx.closePath();ctx.fill();ctx.restore();
      ctx.fillStyle='#334155';ctx.beginPath();ctx.moveTo(0,h*0.62);ctx.lineTo(w*0.24,h*0.62);ctx.lineTo(w*0.18,h*0.54);ctx.lineTo(0,h*0.55);ctx.closePath();ctx.fill();
      ctx.fillStyle='#f8fafc';ctx.beginPath();ctx.moveTo(lhx-8,lhy);ctx.lineTo(lhx-5,lhy-44);ctx.lineTo(lhx+5,lhy-44);ctx.lineTo(lhx+8,lhy);ctx.closePath();ctx.fill();
      ctx.fillStyle='#dc2626';ctx.fillRect(lhx-7,lhy-15,14,7);ctx.fillRect(lhx-6,lhy-32,12,7);ctx.fillStyle='#fde047';ctx.fillRect(lhx-4,lhy-50,8,6);
      ctx.fillStyle='#991b1b';ctx.beginPath();ctx.moveTo(lhx-6,lhy-50);ctx.lineTo(lhx,lhy-57);ctx.lineTo(lhx+6,lhy-50);ctx.closePath();ctx.fill();
      ctx.strokeStyle='rgba(15,23,42,0.55)';ctx.lineWidth=1.6;
      for(var b=0;b<4;b++){var bx=((w*(0.28+b*0.18)+t*22)%(w+60))-30,by=h*(0.16+b*0.055)+Math.sin(t*3+b)*4,wg=Math.sin(t*6.5+b)*4;ctx.beginPath();ctx.moveTo(bx-8,by+wg);ctx.quadraticCurveTo(bx-3,by-4,bx,by);ctx.quadraticCurveTo(bx+3,by-4,bx+8,by+wg);ctx.stroke();}
      var wc=['#0284c7','#0369a1','#075985'],step=lite?16:10;
      for(var l=0;l<3;l++){
        var by2=h*(0.57+l*0.115),amp=7+l*3.5,fr=0.012+l*0.004,sp2=(1.1+l*0.5)*(l%2===0?1:-1);
        if(l===1){
          var sbx=w*0.68+Math.sin(t*0.35)*18,sbwY=h*0.57+Math.sin(sbx*0.012+t*1.1)*7-2;
          ctx.save();ctx.translate(sbx,sbwY);ctx.rotate(Math.cos(sbx*0.012+t*1.1)*0.09);
          ctx.strokeStyle='#78350f';ctx.lineWidth=2.2;ctx.beginPath();ctx.moveTo(0,-44);ctx.lineTo(0,-4);ctx.stroke();
          ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(2,-41);ctx.quadraticCurveTo(24,-22,20,-7);ctx.lineTo(2,-7);ctx.closePath();ctx.fill();
          ctx.fillStyle='#e0f2fe';ctx.beginPath();ctx.moveTo(-2,-36);ctx.quadraticCurveTo(-18,-20,-15,-7);ctx.lineTo(-2,-7);ctx.closePath();ctx.fill();
          ctx.fillStyle='#ef4444';ctx.beginPath();ctx.moveTo(0,-44);ctx.lineTo(-10,-41+Math.sin(t*8)*2);ctx.lineTo(0,-38);ctx.closePath();ctx.fill();
          ctx.fillStyle='#0f172a';ctx.beginPath();ctx.arc(-6,-11,2.8,0,6.2832);ctx.fill();
          ctx.fillStyle='#7c2d12';ctx.beginPath();ctx.moveTo(-22,-5);ctx.lineTo(26,-5);ctx.lineTo(18,6);ctx.lineTo(-15,6);ctx.closePath();ctx.fill();
          ctx.fillStyle='#f8fafc';ctx.fillRect(-19,-4,42,2);ctx.restore();
        }
        if(l===2){
          var dpr=(t*0.38)%1;if(dpr<0.55){var u=dpr/0.55,dx=w*(0.34+u*0.16),dy=h*0.72-Math.sin(u*Math.PI)*(h*0.16);ctx.save();ctx.translate(dx,dy);ctx.rotate(Math.atan2(-Math.cos(u*Math.PI)*0.6,0.5));ctx.fillStyle='#334155';ctx.beginPath();ctx.ellipse(0,0,18,6.5,0,0,6.2832);ctx.fill();ctx.beginPath();ctx.moveTo(-2,-5);ctx.lineTo(-8,-12);ctx.lineTo(4,-5);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(-16,0);ctx.lineTo(-24,-6);ctx.lineTo(-22,0);ctx.lineTo(-24,6);ctx.closePath();ctx.fill();ctx.fillStyle='#cbd5e1';ctx.beginPath();ctx.ellipse(2,2.5,11,2.5,0,0,6.2832);ctx.fill();ctx.restore();}
        }
        ctx.fillStyle=wc[l];ctx.beginPath();ctx.moveTo(0,h);for(var x=0;x<=w+step;x+=step)ctx.lineTo(x,by2+Math.sin(x*fr+t*sp2+l)*amp);ctx.lineTo(w,h);ctx.closePath();ctx.fill();
      }
    }else if(key==='desert-caravan'){
      var dg2=ctx.createLinearGradient(0,0,0,h);dg2.addColorStop(0,'#fef3c7');dg2.addColorStop(0.46,'#fde68a');dg2.addColorStop(0.76,'#f59e0b');dg2.addColorStop(1,'#92400e');
      ctx.fillStyle=dg2;ctx.fillRect(0,0,w,h);
      ctx.fillStyle='rgba(180,83,9,0.42)';ctx.beginPath();ctx.moveTo(w*0.14,h*0.62);ctx.lineTo(w*0.24,h*0.44);ctx.lineTo(w*0.34,h*0.62);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(w*0.28,h*0.62);ctx.lineTo(w*0.35,h*0.5);ctx.lineTo(w*0.42,h*0.62);ctx.closePath();ctx.fill();
      ctx.fillStyle='#eab308';ctx.beginPath();ctx.moveTo(0,h);for(var x=0;x<=w;x+=24)ctx.lineTo(x,h*0.62+Math.sin((x/w)*6.2832+0.3)*(h*0.065));ctx.lineTo(w,h);ctx.closePath();ctx.fill();
      var bf=(t*0.032)%1.25-0.15;
      for(var c=0;c<3;c++){
        var ccx=(bf-c*0.075)*w;if(ccx<-30||ccx>w+30)continue;
        var ccy=h*0.72+Math.sin((ccx/w)*6.2832+1.5)*(h*0.07)-3,cst=Math.sin(t*5.2+c*1.4);
        ctx.save();ctx.translate(ccx,ccy);ctx.fillStyle='#451a03';ctx.beginPath();ctx.ellipse(0,-10,12,6,0,0,6.2832);ctx.fill();ctx.beginPath();ctx.arc(0,-15,5.5,0,6.2832);ctx.fill();
        ctx.strokeStyle='#451a03';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(9,-11);ctx.quadraticCurveTo(15,-18,16,-21);ctx.stroke();ctx.beginPath();ctx.ellipse(18,-21,3.5,2.2,0,0,6.2832);ctx.fill();
        ctx.beginPath();ctx.arc(0,-24,3,0,6.2832);ctx.fill();ctx.beginPath();ctx.moveTo(-4,-14);ctx.lineTo(0,-22);ctx.lineTo(4,-14);ctx.closePath();ctx.fill();
        ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-7,-6);ctx.lineTo(-7+cst*3.5,3);ctx.moveTo(-3,-6);ctx.lineTo(-3-cst*3.5,3);ctx.moveTo(5,-6);ctx.lineTo(5+cst*3.5,3);ctx.moveTo(9,-6);ctx.lineTo(9-cst*3.5,3);ctx.stroke();ctx.restore();
      }
      ctx.fillStyle='#d97706';ctx.beginPath();ctx.moveTo(0,h);for(var x=0;x<=w;x+=24)ctx.lineTo(x,h*0.72+Math.sin((x/w)*6.2832+1.5)*(h*0.07));ctx.lineTo(w,h);ctx.closePath();ctx.fill();
      ctx.fillStyle='#b45309';ctx.beginPath();ctx.moveTo(0,h);for(var x=0;x<=w;x+=24)ctx.lineTo(x,h*0.85+Math.sin((x/w)*6.2832+2.8)*(h*0.055));ctx.lineTo(w,h);ctx.closePath();ctx.fill();
      var ox=w*0.82,oy=h*0.88;ctx.fillStyle='#0284c7';ctx.beginPath();ctx.ellipse(ox-12,oy+6,44,9,0,0,6.2832);ctx.fill();
      for(var pm=0;pm<2;pm++){var pmx=ox+22+pm*20,pmy=oy+2,sw=Math.sin(t*1.8+pm)*5;ctx.strokeStyle='#78350f';ctx.lineWidth=4.5;ctx.beginPath();ctx.moveTo(pmx,pmy);ctx.quadraticCurveTo(pmx-6,pmy-24,pmx-10+sw,pmy-46+pm*8);ctx.stroke();var ttx=pmx-10+sw,tty=pmy-46+pm*8;ctx.strokeStyle='#15803d';ctx.lineWidth=2.6;for(var f=0;f<5;f++){var fa=-2.82+f*0.52;ctx.beginPath();ctx.moveTo(ttx,tty);ctx.quadraticCurveTo(ttx+Math.cos(fa)*14,tty+Math.sin(fa)*8-4,ttx+Math.cos(fa)*24,tty+Math.sin(fa)*14+6);ctx.stroke();}}
      ctx.fillStyle='rgba(255,251,235,0.52)';for(var i=0;i<(lite?18:36);i++)ctx.fillRect((sceneHash(i+11)*w+t*(48+(i%4)*14))%w,h*(0.55+sceneHash(i+23)*0.42)+Math.sin(t*3+i)*4,3.8,1.2);
    }else if(key==='lantern-twilight'){
      var lg2=ctx.createLinearGradient(0,0,0,h);lg2.addColorStop(0,'#050a1a');lg2.addColorStop(0.58,'#132043');lg2.addColorStop(1,'#263861');
      ctx.fillStyle=lg2;ctx.fillRect(0,0,w,h);
      for(var i=0;i<(lite?24:48);i++){ctx.fillStyle='rgba(254,243,199,'+(0.32+0.68*Math.abs(Math.sin(t*1.8+i*1.3)))+')';ctx.beginPath();ctx.arc(sceneHash(i+4)*w,sceneHash(i+37)*h*0.65,i%4===0?1.8:1,0,6.2832);ctx.fill();}
      ctx.fillStyle='#fde68a';ctx.beginPath();ctx.arc(w*0.82,h*0.2,21,0,6.2832);ctx.fill();ctx.fillStyle='#0d1730';ctx.beginPath();ctx.arc(w*0.82+8,h*0.2-4,18,0,6.2832);ctx.fill();
      for(var s=0;s<(lite?3:6);s++){var lf=(sceneHash(s+17)+t*0.06)%1;ctx.fillStyle='rgba(251,191,36,'+((1-lf)*0.8)+')';sceneRRect(ctx,w*(0.14+sceneHash(s+29)*0.72)+Math.sin(t*1.2+s)*14-3.5,h*(0.86-lf*0.72)-5,7,9,2);}
      ctx.fillStyle='#0a1024';ctx.fillRect(0,h*0.78,w,h*0.22);
      ctx.beginPath();ctx.arc(w*0.5,h*0.78,w*0.095,Math.PI,0);ctx.arc(w*0.34,h*0.78,w*0.05,Math.PI,0);ctx.arc(w*0.66,h*0.78,w*0.05,Math.PI,0);ctx.fill();
      var mfs=[0.22,0.78];for(var m=0;m<2;m++){var mx=w*mfs[m];ctx.fillRect(mx-5,h*0.52,10,h*0.28);ctx.beginPath();ctx.moveTo(mx-6,h*0.52);ctx.lineTo(mx,h*0.45);ctx.lineTo(mx+6,h*0.52);ctx.closePath();ctx.fill();}
      ctx.fillStyle='rgba(251,191,36,0.72)';for(var wn=0;wn<7;wn++){var wwx=w*(0.31+wn*0.062),wwy=h*0.85;ctx.beginPath();ctx.arc(wwx,wwy,4.5,Math.PI,0);ctx.lineTo(wwx+4.5,wwy+10);ctx.lineTo(wwx-4.5,wwy+10);ctx.closePath();ctx.fill();}
      var catx=w*0.12,caty=h*0.78;ctx.fillStyle='#050814';ctx.beginPath();ctx.ellipse(catx,caty-6,7,5,0,0,6.2832);ctx.fill();ctx.beginPath();ctx.arc(catx+5,caty-13,4.5,0,6.2832);ctx.fill();
      ctx.strokeStyle='#050814';ctx.lineWidth=2.4;ctx.beginPath();ctx.moveTo(catx-6,caty-5);ctx.quadraticCurveTo(catx-14,caty-12+Math.sin(t*2.4)*5,catx-12,caty-20);ctx.stroke();
      var lxs=[0.15,0.35,0.65,0.85];
      for(var k=0;k<4;k++){var len=h*(0.17+(k%2)*0.09),ang=Math.sin(t*1.4+k*1.2)*0.075,ax=w*lxs[k],bx=ax+Math.sin(ang)*len,by=Math.cos(ang)*len;ctx.strokeStyle='rgba(253,230,138,0.45)';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(ax,0);ctx.lineTo(bx,by);ctx.stroke();var hl=ctx.createRadialGradient(bx,by+12,2,bx,by+12,44);hl.addColorStop(0,'rgba(251,191,36,0.58)');hl.addColorStop(1,'rgba(251,191,36,0)');ctx.fillStyle=hl;ctx.beginPath();ctx.arc(bx,by+12,44,0,6.2832);ctx.fill();ctx.fillStyle='#f59e0b';sceneRRect(ctx,bx-8,by+2,16,22,4);ctx.fillStyle='#fef3c7';ctx.fillRect(bx-3.5,by+6,7,13);}
    }else if(key==='snowfall-pine'){
      var sng=ctx.createLinearGradient(0,0,0,h);sng.addColorStop(0,'#94a3b8');sng.addColorStop(0.45,'#cbd5e1');sng.addColorStop(0.8,'#e2e8f0');sng.addColorStop(1,'#f8fafc');
      ctx.fillStyle=sng;ctx.fillRect(0,0,w,h);
      var pks=[[0.2,0.34,0.24],[0.56,0.28,0.28],[0.86,0.4,0.22]];
      for(var pk=0;pk<3;pk++){var pkx=w*pks[pk][0],pky=h*pks[pk][1],hw=w*pks[pk][2];ctx.fillStyle='#64748b';ctx.beginPath();ctx.moveTo(pkx-hw,h*0.82);ctx.lineTo(pkx,pky);ctx.lineTo(pkx,h*0.82);ctx.closePath();ctx.fill();ctx.fillStyle='#94a3b8';ctx.beginPath();ctx.moveTo(pkx,pky);ctx.lineTo(pkx+hw,h*0.82);ctx.lineTo(pkx,h*0.82);ctx.closePath();ctx.fill();ctx.fillStyle='#f8fafc';ctx.beginPath();ctx.moveTo(pkx,pky);ctx.lineTo(pkx-hw*0.32,pky+(h*0.82-pky)*0.32);ctx.lineTo(pkx+hw*0.32,pky+(h*0.82-pky)*0.32);ctx.closePath();ctx.fill();}
      ctx.fillStyle='#e2e8f0';ctx.beginPath();ctx.moveTo(0,h*0.78);ctx.quadraticCurveTo(w*0.5,h*0.7,w,h*0.8);ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.closePath();ctx.fill();
      var cbx=w*0.68,cby=h*0.81;
      for(var s=0;s<(lite?3:6);s++){var lf=(sceneHash(s+12)+t*0.16)%1;ctx.fillStyle='rgba(255,255,255,'+((1-lf)*0.55)+')';ctx.beginPath();ctx.arc(cbx+18+Math.sin(t*1.4+s)*8+lf*16,cby-42-lf*46,4+lf*10,0,6.2832);ctx.fill();}
      ctx.fillStyle='#475569';ctx.fillRect(cbx+14,cby-40,7,16);ctx.fillStyle='#78350f';ctx.fillRect(cbx-26,cby-26,52,28);
      ctx.fillStyle='#451a03';ctx.beginPath();ctx.moveTo(cbx-32,cby-24);ctx.lineTo(cbx,cby-46);ctx.lineTo(cbx+32,cby-24);ctx.closePath();ctx.fill();
      ctx.fillStyle='#fde047';ctx.fillRect(cbx-16,cby-18,12,10);ctx.fillRect(cbx+6,cby-18,12,10);
      var tr=lite?8:13;for(var i=0;i<tr;i++){var tx=(i/tr)*w+16;if(Math.abs(tx-cbx)<42)continue;var th=36+(i%3)*14;ctx.fillStyle='#1e293b';ctx.beginPath();ctx.moveTo(tx,h*0.87-th);ctx.lineTo(tx-16,h*0.87);ctx.lineTo(tx+16,h*0.87);ctx.closePath();ctx.fill();ctx.fillStyle='#f8fafc';ctx.beginPath();ctx.moveTo(tx,h*0.87-th);ctx.lineTo(tx-7,h*0.87-th*0.58);ctx.lineTo(tx+7,h*0.87-th*0.58);ctx.closePath();ctx.fill();}
      ctx.fillStyle='#f8fafc';ctx.fillRect(0,h*0.86,w,h*0.14);
      var wkx=((t*22)%(w+60))-30,wky=h*0.88,wst=Math.sin(t*6.5);ctx.save();ctx.translate(wkx,wky);ctx.strokeStyle='#0f172a';ctx.lineWidth=2.4;ctx.beginPath();ctx.moveTo(-2,-6);ctx.lineTo(-2-wst*4,2);ctx.moveTo(2,-6);ctx.lineTo(2+wst*4,2);ctx.stroke();ctx.fillStyle='#be123c';sceneRRect(ctx,-5,-20,10,14,3);ctx.fillStyle='#fed7aa';ctx.beginPath();ctx.arc(0,-24,4.2,0,6.2832);ctx.fill();ctx.fillStyle='rgba(253,224,71,0.75)';ctx.beginPath();ctx.arc(10,-12,8,0,6.2832);ctx.fill();ctx.restore();
      for(var i=0;i<(lite?30:64);i++){var ly=(i%3)+1,fy=(sceneHash(i+9)*h+t*(22+ly*14))%h,fx=(sceneHash(i+67)*w+Math.sin(t*1.4+i)*18+w)%w;ctx.fillStyle=ly===3?'rgba(255,255,255,0.95)':'rgba(255,255,255,0.62)';ctx.beginPath();ctx.arc(fx,fy,ly*1.15,0,6.2832);ctx.fill();}
    }else if(key==='forest-fireflies'){
      var fg=ctx.createLinearGradient(0,0,0,h);fg.addColorStop(0,'#022c22');fg.addColorStop(0.55,'#064e3b');fg.addColorStop(1,'#065f46');
      ctx.fillStyle=fg;ctx.fillRect(0,0,w,h);
      ctx.fillStyle='rgba(217,249,157,0.065)';for(var r=0;r<4;r++){var rx=w*(0.14+r*0.24)+Math.sin(t*0.4+r)*12;ctx.beginPath();ctx.moveTo(rx,0);ctx.lineTo(rx+56,0);ctx.lineTo(rx-44,h);ctx.lineTo(rx-102,h);ctx.closePath();ctx.fill();}
      ctx.fillStyle='rgba(2,44,34,0.62)';for(var i=0;i<7;i++)ctx.fillRect(w*(0.04+i*0.155),0,14+(i%3)*9,h);
      ctx.fillStyle='#0369a1';ctx.fillRect(0,h*0.85,w,h*0.15);
      ctx.fillStyle='#022c22';ctx.beginPath();ctx.moveTo(0,h*0.78);ctx.quadraticCurveTo(w*0.25,h*0.74,w*0.42,h*0.86);ctx.lineTo(0,h*0.9);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(w,h*0.78);ctx.quadraticCurveTo(w*0.76,h*0.74,w*0.58,h*0.86);ctx.lineTo(w,h*0.9);ctx.closePath();ctx.fill();
      ctx.strokeStyle='#78350f';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(w*0.34,h*0.85);ctx.quadraticCurveTo(w*0.5,h*0.72,w*0.66,h*0.85);ctx.stroke();ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(w*0.35,h*0.78);ctx.quadraticCurveTo(w*0.5,h*0.65,w*0.65,h*0.78);ctx.stroke();
      var ddx=w*0.22,ddy=h*0.77,hn=Math.sin(t*1.1)*2.5;ctx.fillStyle='#052e16';ctx.beginPath();ctx.ellipse(ddx,ddy-16,13,6.5,0,0,6.2832);ctx.fill();ctx.fillRect(ddx-9,ddy-12,2.5,14);ctx.fillRect(ddx+6,ddy-12,2.5,14);ctx.beginPath();ctx.moveTo(ddx+8,ddy-18);ctx.lineTo(ddx+14,ddy-29+hn);ctx.lineTo(ddx+19,ddy-26+hn);ctx.lineTo(ddx+12,ddy-16);ctx.closePath();ctx.fill();
      ctx.fillStyle='#fef3c7';ctx.fillRect(w*0.78-2.5,h*0.82-9,5,10);ctx.fillStyle='#ef4444';ctx.beginPath();ctx.arc(w*0.78,h*0.82-9,9,Math.PI,0);ctx.fill();
      for(var i=0;i<(lite?15:30);i++){var ffx=sceneHash(i+2)*w+Math.sin(t*(0.7+(i%3)*0.2)+i)*30,ffy=h*(0.18+sceneHash(i+21)*0.62)+Math.cos(t*(0.9+(i%2)*0.3)+i*1.4)*18,ga=0.35+0.65*Math.abs(Math.sin(t*2.2+i)),gg2=ctx.createRadialGradient(ffx,ffy,0.5,ffx,ffy,13);gg2.addColorStop(0,'rgba(217,249,157,'+ga+')');gg2.addColorStop(1,'rgba(217,249,157,0)');ctx.fillStyle=gg2;ctx.beginPath();ctx.arc(ffx,ffy,13,0,6.2832);ctx.fill();}
    }else if(key==='rainy-city'){
      var rg=ctx.createLinearGradient(0,0,0,h);rg.addColorStop(0,'#050811');rg.addColorStop(0.68,'#0f172a');rg.addColorStop(1,'#090e1c');
      ctx.fillStyle=rg;ctx.fillRect(0,0,w,h);
      var bc=11,bw2=w/bc;
      for(var i=0;i<bc;i++){var bh=h*(0.3+sceneHash(i+15)*0.42),bx=i*bw2,by=h*0.82-bh;ctx.fillStyle=i%2===0?'#0f172a':'#1e293b';ctx.fillRect(bx+2,by,bw2-4,bh);var rows=Math.floor(bh/20);for(var r=0;r<rows;r++){for(var c=0;c<3;c++){if(sceneHash(i*31+r*7+c)>0.56){ctx.fillStyle=(i+r)%4===0?'rgba(56,189,248,0.48)':'rgba(253,224,71,0.42)';ctx.fillRect(bx+8+c*((bw2-18)/3),by+8+r*18,6,8);}}}}
      var vy=h*0.65;ctx.fillStyle='#090d18';ctx.fillRect(0,vy,w,9);for(var p=0;p<6;p++)ctx.fillRect(w*(0.08+p*0.17),vy+9,8,h*0.18);
      var trx=((t*95)%(w+260))-220;ctx.fillStyle='#334155';sceneRRect(ctx,trx,vy-18,190,17,4);ctx.fillStyle='#fef08a';for(var tw=0;tw<8;tw++)ctx.fillRect(trx+10+tw*22,vy-14,15,7);
      ctx.fillStyle='#050811';ctx.fillRect(0,h*0.82,w,h*0.18);
      for(var i=0;i<9;i++){ctx.fillStyle=i%2===0?'rgba(56,189,248,0.16)':'rgba(253,224,71,0.16)';ctx.fillRect(w*(0.06+i*0.11),h*0.84,18,h*0.13);}
      var px2=((w*0.25+t*28)%(w+60))-30,py2=h*0.86,pst=Math.sin(t*6.5);ctx.save();ctx.translate(px2,py2);ctx.fillStyle='#0f172a';ctx.fillRect(-4,-22,8,14);ctx.strokeStyle='#0f172a';ctx.lineWidth=2.2;ctx.beginPath();ctx.moveTo(-2,-8);ctx.lineTo(-2-pst*4,2);ctx.moveTo(2,-8);ctx.lineTo(2+pst*4,2);ctx.stroke();ctx.fillStyle='#e11d48';ctx.beginPath();ctx.arc(2,-28,15,Math.PI,0);ctx.fill();ctx.restore();
      ctx.strokeStyle='rgba(186,230,253,0.42)';ctx.lineWidth=1.1;ctx.beginPath();
      for(var i=0;i<(lite?34:72);i++){var ry=(sceneHash(i+8)*h+t*(280+(i%4)*65))%h,rx=(sceneHash(i+44)*(w+80)-ry*0.16+w)%w;ctx.moveTo(rx,ry);ctx.lineTo(rx-3.5,ry+14);}
      ctx.stroke();
      for(var p=0;p<(lite?4:8);p++){var rp=(sceneHash(p+3)+t*1.4)%1;ctx.strokeStyle='rgba(186,230,253,'+((1-rp)*0.5)+')';ctx.beginPath();ctx.ellipse(sceneHash(p+19)*w,h*(0.86+sceneHash(p+27)*0.1),2+rp*12,1+rp*3,0,0,6.2832);ctx.stroke();}
    }else if(key==='science-grid'){
      ctx.fillStyle='#f8fafc';ctx.fillRect(0,0,w,h);
      ctx.strokeStyle='rgba(148,163,184,0.18)';ctx.lineWidth=1;ctx.beginPath();
      for(var x=0;x<w;x+=28){ctx.moveTo(x,0);ctx.lineTo(x,h);}for(var y=0;y<h;y+=28){ctx.moveTo(0,y);ctx.lineTo(w,y);}ctx.stroke();
      ctx.strokeStyle='rgba(15,118,110,0.6)';ctx.lineWidth=2.2;ctx.beginPath();for(var x=0;x<=w;x+=6){var y=h*0.62+Math.sin(x*0.018-t*2.4)*(h*0.1);if(x===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();
      ctx.strokeStyle='rgba(217,119,6,0.46)';ctx.lineWidth=1.6;ctx.beginPath();for(var x=0;x<=w;x+=8){var y=h*0.62+Math.cos(x*0.014+t*1.6)*(h*0.07);if(x===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();
      var flx=w*0.16,fly=h*0.78;ctx.fillStyle='rgba(15,118,110,0.22)';ctx.beginPath();ctx.moveTo(flx-26,fly);ctx.lineTo(flx-15,fly-24);ctx.lineTo(flx+15,fly-24);ctx.lineTo(flx+26,fly);ctx.closePath();ctx.fill();
      for(var b=0;b<(lite?3:6);b++){var blf=(sceneHash(b+5)+t*0.6)%1;ctx.fillStyle='rgba(15,118,110,'+((1-blf)*0.7)+')';ctx.beginPath();ctx.arc(flx-8+sceneHash(b+17)*16,fly-4-blf*22,2.2,0,6.2832);ctx.fill();}
      ctx.strokeStyle='#334155';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(flx-7,fly-58);ctx.lineTo(flx-7,fly-38);ctx.lineTo(flx-28,fly);ctx.lineTo(flx+28,fly);ctx.lineTo(flx+7,fly-38);ctx.lineTo(flx+7,fly-58);ctx.stroke();
      for(var i=0;i<(lite?8:14);i++){var dx=w*0.44+i*13,ph=t*2.2+i*0.5,y1=h*0.24+Math.sin(ph)*22,y2=h*0.24-Math.sin(ph)*22;ctx.strokeStyle='rgba(100,116,139,0.35)';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(dx,y1);ctx.lineTo(dx,y2);ctx.stroke();ctx.fillStyle='#0f766e';ctx.beginPath();ctx.arc(dx,y1,3,0,6.2832);ctx.fill();ctx.fillStyle='#d97706';ctx.beginPath();ctx.arc(dx,y2,3,0,6.2832);ctx.fill();}
      var aox=w*0.82,aoy=h*0.3,aor=Math.min(w,h)*0.14;ctx.strokeStyle='rgba(15,118,110,0.34)';ctx.lineWidth=1.4;
      for(var r=0;r<3;r++){ctx.save();ctx.translate(aox,aoy);ctx.rotate((r*Math.PI)/3+t*0.25);ctx.beginPath();ctx.ellipse(0,0,aor,aor*0.36,0,0,6.2832);ctx.stroke();ctx.fillStyle='#0f766e';ctx.beginPath();ctx.arc(Math.cos(t*2.2+r*2)*aor,Math.sin(t*2.2+r*2)*aor*0.36,3.2,0,6.2832);ctx.fill();ctx.restore();}
      ctx.fillStyle='#0f172a';ctx.beginPath();ctx.arc(aox,aoy,4.5,0,6.2832);ctx.fill();
    }else if(key==='tabletop-felt'){
      var tf=ctx.createRadialGradient(w*0.5+Math.sin(t*0.5)*16,h*0.44,16,w*0.5,h*0.5,Math.max(w,h)*0.65);
      tf.addColorStop(0,'#1b7a4c');tf.addColorStop(0.55,'#0f5132');tf.addColorStop(1,'#072a1a');
      ctx.fillStyle=tf;ctx.fillRect(0,0,w,h);
      var rl=Math.max(14,Math.min(w,h)*0.048);ctx.strokeStyle='#3e2723';ctx.lineWidth=rl*2;ctx.strokeRect(0,0,w,h);
      ctx.strokeStyle='rgba(245,158,11,0.45)';ctx.lineWidth=1.5;ctx.strokeRect(rl+8,rl+8,w-(rl+8)*2,h-(rl+8)*2);
      var cds=[[-0.22,'A','#0f172a'],[0,'K','#dc2626'],[0.22,'Q','#dc2626']];
      for(var c=0;c<3;c++){ctx.save();ctx.translate(w*0.36+c*10,h*0.56+Math.sin(t*1.4+c)*1.5);ctx.rotate(cds[c][0]);ctx.fillStyle='rgba(0,0,0,0.28)';sceneRRect(ctx,-20,-30,44,62,5);ctx.fillStyle='#fff';sceneRRect(ctx,-22,-32,44,62,5);ctx.fillStyle=cds[c][2];ctx.font='bold 13px system-ui,sans-serif';ctx.fillText(cds[c][1],-16,-16);ctx.restore();}
      var ccs=['#dc2626','#f59e0b','#0284c7'];for(var s=0;s<3;s++){for(var k=0;k<4-(s%2);k++){ctx.fillStyle=ccs[s];ctx.beginPath();ctx.ellipse(w*0.68+s*22,h*0.62+(s%2)*12-k*4.5,13,6,0,0,6.2832);ctx.fill();ctx.strokeStyle='#fef3c7';ctx.lineWidth=1.2;ctx.stroke();}}
      var rkx=w*0.72,rky=h*0.36;ctx.fillStyle='#d97706';ctx.fillRect(rkx-10,rky+8,20,6);ctx.fillRect(rkx-7,rky-12,14,20);ctx.fillRect(rkx-10,rky-18,5,6);ctx.fillRect(rkx-2.5,rky-18,5,6);ctx.fillRect(rkx+5,rky-18,5,6);
      for(var i=0;i<(lite?12:24);i++){ctx.fillStyle='rgba(254,243,199,'+(0.14+0.18*Math.abs(Math.sin(t+i)))+')';ctx.beginPath();ctx.arc(w*(0.2+sceneHash(i+5)*0.6)+Math.sin(t*0.6+i)*16,h*(0.2+sceneHash(i+31)*0.6)+Math.cos(t*0.45+i)*12,1.6,0,6.2832);ctx.fill();}
    }else{
      var mg=ctx.createLinearGradient(0,0,0,h);mg.addColorStop(0,'#0ea5e9');mg.addColorStop(0.42,'#7dd3fc');mg.addColorStop(0.76,'#e0f2fe');mg.addColorStop(1,'#fef9c3');
      ctx.fillStyle=mg;ctx.fillRect(0,0,w,h);
      var msu=ctx.createRadialGradient(w*0.82,h*0.19,6,w*0.82,h*0.19,Math.min(w,h)*0.24);msu.addColorStop(0,'rgba(255,251,235,0.98)');msu.addColorStop(0.28,'rgba(254,240,138,0.55)');msu.addColorStop(1,'rgba(254,240,138,0)');
      ctx.fillStyle=msu;ctx.beginPath();ctx.arc(w*0.82,h*0.19,Math.min(w,h)*0.24,0,6.2832);ctx.fill();
      for(var i=0;i<(lite?4:7);i++){var ly=i%2===0?0.55:1,span=w+180;sceneCloud(ctx,((sceneHash(i+1)*span+t*(ly===1?16:8))%span)-90,h*(0.12+sceneHash(i+13)*0.24),(0.62+sceneHash(i+29)*0.48)*ly,ly===1?0.94:0.65);}
      ctx.fillStyle='#34d399';ctx.beginPath();ctx.moveTo(0,h*0.68);ctx.quadraticCurveTo(w*0.25,h*0.54,w*0.54,h*0.67);ctx.quadraticCurveTo(w*0.82,h*0.78,w,h*0.63);ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.closePath();ctx.fill();
      var wx=w*0.26,wy=h*0.6;ctx.fillStyle='#fef3c7';ctx.beginPath();ctx.moveTo(wx-11,wy+2);ctx.lineTo(wx-6,wy-36);ctx.lineTo(wx+6,wy-36);ctx.lineTo(wx+11,wy+2);ctx.closePath();ctx.fill();
      ctx.fillStyle='#b45309';ctx.beginPath();ctx.moveTo(wx-9,wy-35);ctx.lineTo(wx,wy-48);ctx.lineTo(wx+9,wy-35);ctx.closePath();ctx.fill();
      ctx.save();ctx.translate(wx,wy-35);ctx.rotate(t*0.95);for(var b=0;b<4;b++){ctx.rotate(1.5708);ctx.strokeStyle='#78350f';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-28);ctx.stroke();ctx.fillStyle='rgba(255,251,235,0.88)';ctx.fillRect(1,-27,7,20);}ctx.restore();
      ctx.fillStyle='#10b981';ctx.beginPath();ctx.moveTo(0,h*0.78);ctx.quadraticCurveTo(w*0.36,h*0.68,w*0.7,h*0.8);ctx.quadraticCurveTo(w*0.9,h*0.86,w,h*0.75);ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.closePath();ctx.fill();
      ctx.strokeStyle='#d9b98b';ctx.lineWidth=14;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(0,h*0.89);ctx.quadraticCurveTo(w*0.45,h*0.78,w,h*0.9);ctx.stroke();
      var pf=(t*0.075)%1.12-0.06,hx=pf*w,hy2=h*0.89-Math.sin(Math.max(0,Math.min(1,pf))*Math.PI)*(h*0.055),hs=Math.sin(t*7.5),bb=Math.abs(hs)*2.4;
      ctx.save();ctx.translate(hx,hy2-bb);ctx.strokeStyle='#1e293b';ctx.lineWidth=2.6;ctx.beginPath();ctx.moveTo(-2,-8);ctx.lineTo(-2-hs*5,2);ctx.moveTo(2,-8);ctx.lineTo(2+hs*5,2);ctx.stroke();ctx.fillStyle='#b45309';sceneRRect(ctx,-10,-21,7,11,2);ctx.fillStyle='#0284c7';sceneRRect(ctx,-5,-22,10,14,3);ctx.fillStyle='#fed7aa';ctx.beginPath();ctx.arc(1,-27,5.2,0,6.2832);ctx.fill();ctx.fillStyle='#f59e0b';ctx.beginPath();ctx.arc(1,-29,5.4,Math.PI,0);ctx.fill();ctx.restore();
      for(var i=0;i<(lite?2:4);i++){var btx=(sceneHash(i+41)*w+t*(26+i*7))%w,bty=h*(0.52+sceneHash(i+53)*0.24)+Math.sin(t*4.5+i*2)*12,flp=Math.abs(Math.sin(t*14+i));ctx.fillStyle=i%2===0?'#fde047':'#fb7185';ctx.beginPath();ctx.ellipse(btx-3,bty,4.5*flp,3,-0.4,0,6.2832);ctx.ellipse(btx+3,bty,4.5*flp,3,0.4,0,6.2832);ctx.fill();}
    }
    ctx.restore();
  }
  function mountScene(target,id,opts){
    opts=opts||{};
    var host=typeof target==='string'?document.getElementById(target):target;
    if(!host)return null;
    var isBody=host===document.body||host===document.documentElement;
    var canvas=host.tagName==='CANVAS'?host:null;
    var prevHtmlBg='',prevBodyBg='';
    if(!canvas){
      var prev=host.querySelector(':scope > canvas[data-ck-scene-bg="1"]');
      if(prev&&prev.parentNode)prev.parentNode.removeChild(prev);
      canvas=document.createElement('canvas');
      canvas.setAttribute('data-ck-scene-bg','1');
      if(isBody){
        canvas.style.cssText='position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:-1;';
        prevHtmlBg=document.documentElement.style.background;
        prevBodyBg=document.body.style.background;
        document.documentElement.style.setProperty('background','transparent','important');
        document.body.style.setProperty('background','transparent','important');
        document.body.appendChild(canvas);
      }else{
        canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:0;';
        if(getComputedStyle(host).position==='static')host.style.position='relative';
        host.style.isolation='isolate';
        host.insertBefore(canvas,host.firstChild);
      }
    }
    var ctx=canvas.getContext('2d');
    var activeId=normSceneId(id);
    var running=true,rafId=0,last=0,elapsed=0;
    function getDims(){
      if(isBody)return {w:Math.max(320,window.innerWidth||640),h:Math.max(200,window.innerHeight||360)};
      var r=canvas.getBoundingClientRect();
      return {w:Math.max(1,Math.round(r.width||host.clientWidth||640)),h:Math.max(1,Math.round(r.height||host.clientHeight||360))};
    }
    function resize(){
      var d=getDims();
      var dpr=opts.lite?1:Math.min(window.devicePixelRatio||1,1.5);
      canvas.width=Math.max(1,Math.round(d.w*dpr));
      canvas.height=Math.max(1,Math.round(d.h*dpr));
      if(ctx)ctx.setTransform(dpr,0,0,dpr,0,0);
      if(ctx)drawScene(ctx,d.w,d.h,activeId,elapsed,opts);
    }
    function tick(now){
      if(!running)return;
      if(!last)last=now;
      var dt=Math.min(0.05,(now-last)/1000);last=now;
      if(ctx&&!document.hidden){
        elapsed+=dt;
        var d=getDims();
        var dpr=opts.lite?1:Math.min(window.devicePixelRatio||1,1.5);
        if(Math.abs(canvas.width-Math.round(d.w*dpr))>2||Math.abs(canvas.height-Math.round(d.h*dpr))>2){resize();}
        drawScene(ctx,d.w,d.h,activeId,elapsed,opts);
      }
      rafId=requestAnimationFrame(tick);
    }
    resize();
    window.addEventListener('resize',resize);
    var ro=(!isBody&&typeof ResizeObserver!=='undefined')?new ResizeObserver(resize):null;
    if(ro)ro.observe(host);
    rafId=requestAnimationFrame(tick);
    return {
      setScene:function(nextId){activeId=normSceneId(nextId||activeId);},
      pause:function(){running=false;if(rafId)cancelAnimationFrame(rafId);},
      resume:function(){if(!running){running=true;last=0;rafId=requestAnimationFrame(tick);}},
      destroy:function(){running=false;if(rafId)cancelAnimationFrame(rafId);window.removeEventListener('resize',resize);if(ro)ro.disconnect();if(isBody){document.documentElement.style.background=prevHtmlBg;document.body.style.background=prevBodyBg;}if(host!==canvas&&canvas.parentNode)canvas.parentNode.removeChild(canvas);}
    };
  }
  `;
}
