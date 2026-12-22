/**
 * @file src/utils/companionSceneRuntime.ts
 * Generates the compact zero-dependency browser runtime JS for
 * `window.CompanionKit.scene` (`draw`, `mount`, `list`) so any generated game,
 * quiz, simulation, or template can run all 12 animated environments offline.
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
  }));

  return `
  // 9. Lightweight Procedural Animated Environments (CompanionKit.scene)
  var SCENE_CATALOG=${JSON.stringify(catalog)};
  function sceneHash(s){var x=Math.sin(s*127.1+311.7)*43758.5453123;return x-Math.floor(x);}
  function sceneCloud(ctx,cx,cy,sc,a){
    ctx.fillStyle='rgba(255,255,255,'+a+')';ctx.beginPath();
    ctx.arc(cx,cy,20*sc,0,6.2832);ctx.arc(cx+18*sc,cy-6*sc,24*sc,0,6.2832);
    ctx.arc(cx+40*sc,cy,18*sc,0,6.2832);ctx.arc(cx+20*sc,cy+5*sc,18*sc,0,6.2832);ctx.fill();
  }
  function drawScene(ctx,w,h,id,timeSec,opts){
    if(!ctx)return;
    opts=opts||{};
    var lite=Boolean(opts.lite);
    var t=(Number(timeSec)||0)*(opts.speed==null?1:Number(opts.speed));
    var key=String(id||'meadow-clouds').toLowerCase();
    ctx.save();
    if(key==='highway-rush'){
      var hy=h*0.52,sg=ctx.createLinearGradient(0,0,0,hy);
      sg.addColorStop(0,'#0f172a');sg.addColorStop(0.55,'#312e81');sg.addColorStop(0.88,'#c2410c');sg.addColorStop(1,'#fb923c');
      ctx.fillStyle=sg;ctx.fillRect(0,0,w,hy);
      var sr=Math.min(w,h)*0.13,sunG=ctx.createLinearGradient(w*0.5,hy-sr*1.4,w*0.5,hy);
      sunG.addColorStop(0,'#fde047');sunG.addColorStop(1,'#f97316');
      ctx.fillStyle=sunG;ctx.beginPath();ctx.arc(w*0.5,hy-sr*0.12,sr,Math.PI,0);ctx.fill();
      ctx.fillStyle='#1e1b4b';ctx.beginPath();ctx.moveTo(0,hy);ctx.lineTo(w*0.14,hy-h*0.12);ctx.lineTo(w*0.28,hy-h*0.04);ctx.lineTo(w*0.44,hy-h*0.15);ctx.lineTo(w*0.62,hy-h*0.05);ctx.lineTo(w*0.79,hy-h*0.14);ctx.lineTo(w,hy-h*0.06);ctx.lineTo(w,hy);ctx.closePath();ctx.fill();
      ctx.fillStyle='#111827';ctx.fillRect(0,hy,w,h-hy);
      var cv=Math.sin(t*0.65)*w*0.055,tw=w*0.09,bw=w*0.78,vx=w*0.5+cv;
      ctx.fillStyle='#1f2937';ctx.beginPath();ctx.moveTo(vx-tw*0.5,hy);ctx.lineTo(vx+tw*0.5,hy);ctx.lineTo(w*0.5+bw*0.5,h);ctx.lineTo(w*0.5-bw*0.5,h);ctx.closePath();ctx.fill();
      ctx.strokeStyle='#f59e0b';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(vx-tw*0.5,hy);ctx.lineTo(w*0.5-bw*0.5,h);ctx.moveTo(vx+tw*0.5,hy);ctx.lineTo(w*0.5+bw*0.5,h);ctx.stroke();
      var segs=lite?7:12;
      for(var i=0;i<segs;i++){
        var z=((i/segs)+(t*0.85))%1,p=z*z,y=hy+p*(h-hy),cx=vx+(w*0.5-vx)*p;
        ctx.fillStyle='#f8fafc';ctx.fillRect(cx-Math.max(1.5,p*8)*0.5,y,Math.max(1.5,p*8),Math.max(2,p*26));
        var rh=(tw+(bw-tw)*p)*0.5,ph=6+p*44,pw=Math.max(1.5,p*4);
        ctx.fillStyle='#475569';ctx.fillRect(cx-rh-10-p*28,y-ph,pw,ph);ctx.fillRect(cx+rh+8+p*28,y-ph,pw,ph);
        ctx.fillStyle='#fde68a';ctx.beginPath();ctx.arc(cx-rh-10-p*28+pw*0.5,y-ph,1.5+p*2.5,0,6.2832);ctx.arc(cx+rh+8+p*28+pw*0.5,y-ph,1.5+p*2.5,0,6.2832);ctx.fill();
      }
    }else if(key==='volcano-embers'){
      var pu=0.5+0.5*Math.sin(t*2.3),vg=ctx.createLinearGradient(0,0,0,h);
      vg.addColorStop(0,'#0f070c');vg.addColorStop(0.58,'#2b0f12');vg.addColorStop(0.88,'#9a3412');vg.addColorStop(1,'#f97316');
      ctx.fillStyle=vg;ctx.fillRect(0,0,w,h);
      var lg=ctx.createRadialGradient(w*0.5,h*0.92,12,w*0.5,h*0.92,w*(0.48+pu*0.06));
      lg.addColorStop(0,'rgba(251,146,60,0.68)');lg.addColorStop(0.5,'rgba(234,88,12,0.22)');lg.addColorStop(1,'rgba(234,88,12,0)');
      ctx.fillStyle=lg;ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#180d10';ctx.beginPath();ctx.moveTo(0,h);ctx.lineTo(0,h*0.72);ctx.lineTo(w*0.18,h*0.56);ctx.lineTo(w*0.34,h*0.68);ctx.lineTo(w*0.5,h*0.44);ctx.lineTo(w*0.66,h*0.66);ctx.lineTo(w*0.84,h*0.52);ctx.lineTo(w,h*0.7);ctx.lineTo(w,h);ctx.closePath();ctx.fill();
      var em=lite?24:48;
      for(var i=0;i<em;i++){
        var lf=(sceneHash(i+3)+t*(0.18+sceneHash(i+19)*0.24))%1;
        var ex=sceneHash(i+41)*w+Math.sin(t*2.4+i)*26,ey=h*(1.02-lf*1.05),r=(1-lf*0.65)*(1.4+sceneHash(i+7)*2.4);
        ctx.fillStyle=i%3===0?'rgba(254,240,138,'+((1-lf)*0.95)+')':'rgba(251,146,60,'+((1-lf)*0.88)+')';
        ctx.beginPath();ctx.arc(ex,ey,r,0,6.2832);ctx.fill();
      }
    }else if(key==='deep-space'){
      var dg=ctx.createLinearGradient(0,0,0,h);dg.addColorStop(0,'#040712');dg.addColorStop(0.6,'#0b132b');dg.addColorStop(1,'#111d3a');
      ctx.fillStyle=dg;ctx.fillRect(0,0,w,h);
      var nb=ctx.createRadialGradient(w*0.3,h*0.38,10,w*0.3,h*0.38,w*0.42);
      nb.addColorStop(0,'rgba(56,189,248,0.14)');nb.addColorStop(1,'rgba(14,116,144,0)');ctx.fillStyle=nb;ctx.fillRect(0,0,w,h);
      var st=lite?42:84;
      for(var i=0;i<st;i++){
        var dp=(i%3)+1,sx=((sceneHash(i+5)*w)-t*dp*12)%w,x=sx<0?sx+w:sx,y=sceneHash(i+59)*h;
        ctx.fillStyle='rgba(241,245,249,'+((0.55+0.45*Math.sin(t*2.5+i))*(0.4+dp*0.2))+')';
        ctx.fillRect(x,y,dp*0.85,dp*0.85);
      }
      var px=w*0.74+Math.sin(t*0.25)*14,py=h*0.32+Math.cos(t*0.2)*6,pr=Math.min(w,h)*0.085;
      var pg=ctx.createRadialGradient(px-pr*0.35,py-pr*0.35,pr*0.1,px,py,pr);pg.addColorStop(0,'#93c5fd');pg.addColorStop(0.6,'#2563eb');pg.addColorStop(1,'#1e3a8a');
      ctx.fillStyle=pg;ctx.beginPath();ctx.arc(px,py,pr,0,6.2832);ctx.fill();
      ctx.strokeStyle='rgba(224,242,254,0.55)';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(px,py,pr*1.8,pr*0.42,-0.25,0,6.2832);ctx.stroke();
    }else if(key==='ocean-waves'){
      var og=ctx.createLinearGradient(0,0,0,h*0.62);og.addColorStop(0,'#38bdf8');og.addColorStop(0.65,'#bae6fd');og.addColorStop(1,'#fef9c3');
      ctx.fillStyle=og;ctx.fillRect(0,0,w,h);
      ctx.fillStyle='rgba(254,240,138,0.85)';ctx.beginPath();ctx.arc(w*0.22,h*0.24,Math.min(w,h)*0.08,0,6.2832);ctx.fill();
      var wc=['#0284c7','#0369a1','#075985'],step=lite?18:10;
      for(var l=0;l<3;l++){
        var by=h*(0.56+l*0.11),amp=7+l*3.5,fr=0.012+l*0.004,sp=(1.1+l*0.55)*(l%2===0?1:-1);
        ctx.fillStyle=wc[l];ctx.beginPath();ctx.moveTo(0,h);
        for(var x=0;x<=w+step;x+=step)ctx.lineTo(x,by+Math.sin(x*fr+t*sp+l)*amp);
        ctx.lineTo(w,h);ctx.closePath();ctx.fill();
      }
    }else if(key==='desert-caravan'){
      var dg2=ctx.createLinearGradient(0,0,0,h);dg2.addColorStop(0,'#fef3c7');dg2.addColorStop(0.52,'#fde68a');dg2.addColorStop(0.82,'#f59e0b');dg2.addColorStop(1,'#b45309');
      ctx.fillStyle=dg2;ctx.fillRect(0,0,w,h);
      var dn=[[0.62,0.08,'#eab308',0.2],[0.73,0.09,'#d97706',1.4],[0.85,0.07,'#b45309',2.6]];
      for(var j=0;j<dn.length;j++){
        ctx.fillStyle=dn[j][2];ctx.beginPath();ctx.moveTo(0,h);
        for(var x=0;x<=w;x+=24)ctx.lineTo(x,h*dn[j][0]+Math.sin((x/w)*6.6+dn[j][3])*(h*dn[j][1]));
        ctx.lineTo(w,h);ctx.closePath();ctx.fill();
      }
      ctx.fillStyle='rgba(255,251,235,0.55)';
      var gr=lite?18:36;
      for(var i=0;i<gr;i++)ctx.fillRect((sceneHash(i+11)*w+t*(45+(i%4)*14))%w,h*(0.55+sceneHash(i+23)*0.42)+Math.sin(t*3+i)*4,3.5,1.2);
    }else if(key==='lantern-twilight'){
      var lg2=ctx.createLinearGradient(0,0,0,h);lg2.addColorStop(0,'#070d1f');lg2.addColorStop(0.62,'#162244');lg2.addColorStop(1,'#263861');
      ctx.fillStyle=lg2;ctx.fillRect(0,0,w,h);
      var ls=lite?24:46;
      for(var i=0;i<ls;i++){
        ctx.fillStyle='rgba(254,243,199,'+(0.35+0.65*Math.abs(Math.sin(t*1.8+i*1.3)))+')';
        ctx.beginPath();ctx.arc(sceneHash(i+4)*w,sceneHash(i+37)*h*0.68,i%4===0?1.7:1,0,6.2832);ctx.fill();
      }
      ctx.fillStyle='#fde68a';ctx.beginPath();ctx.arc(w*0.82,h*0.22,22,0,6.2832);ctx.fill();
      ctx.fillStyle='#0d1730';ctx.beginPath();ctx.arc(w*0.82+8,h*0.22-4,19,0,6.2832);ctx.fill();
      ctx.fillStyle='#0a1024';ctx.fillRect(0,h*0.84,w,h*0.16);
      var lxs=[0.16,0.36,0.64,0.86];
      for(var k=0;k<lxs.length;k++){
        var len=h*(0.18+(k%2)*0.09),ang=Math.sin(t*1.4+k*1.2)*0.08,ax=w*lxs[k],bx=ax+Math.sin(ang)*len,by=Math.cos(ang)*len;
        ctx.strokeStyle='rgba(253,230,138,0.45)';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(ax,0);ctx.lineTo(bx,by);ctx.stroke();
        var hl=ctx.createRadialGradient(bx,by+10,2,bx,by+10,42);hl.addColorStop(0,'rgba(251,191,36,0.55)');hl.addColorStop(1,'rgba(251,191,36,0)');
        ctx.fillStyle=hl;ctx.beginPath();ctx.arc(bx,by+10,42,0,6.2832);ctx.fill();
        ctx.fillStyle='#f59e0b';ctx.fillRect(bx-7,by,14,20);ctx.fillStyle='#fef3c7';ctx.fillRect(bx-3,by+4,6,12);
      }
    }else if(key==='snowfall-pine'){
      var sng=ctx.createLinearGradient(0,0,0,h);sng.addColorStop(0,'#cbd5e1');sng.addColorStop(0.55,'#e2e8f0');sng.addColorStop(1,'#f8fafc');
      ctx.fillStyle=sng;ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#94a3b8';ctx.beginPath();ctx.moveTo(0,h*0.78);ctx.lineTo(w*0.22,h*0.36);ctx.lineTo(w*0.45,h*0.72);ctx.lineTo(w*0.7,h*0.32);ctx.lineTo(w,h*0.76);ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.closePath();ctx.fill();
      ctx.fillStyle='#334155';
      var tr=lite?8:14;
      for(var i=0;i<tr;i++){var tx=(i/tr)*w+18,th=32+(i%3)*14;ctx.beginPath();ctx.moveTo(tx,h*0.86-th);ctx.lineTo(tx-15,h*0.9);ctx.lineTo(tx+15,h*0.9);ctx.closePath();ctx.fill();}
      ctx.fillStyle='#f1f5f9';ctx.fillRect(0,h*0.87,w,h*0.13);
      var fl=lite?30:60;
      for(var i=0;i<fl;i++){
        var ly=(i%2)+1,fy=(sceneHash(i+9)*h+t*(24+ly*16))%h,fx=(sceneHash(i+67)*w+Math.sin(t*1.3+i)*16+w)%w;
        ctx.fillStyle=ly===2?'rgba(255,255,255,0.95)':'rgba(255,255,255,0.6)';ctx.beginPath();ctx.arc(fx,fy,ly*1.4,0,6.2832);ctx.fill();
      }
    }else if(key==='forest-fireflies'){
      var fg=ctx.createLinearGradient(0,0,0,h);fg.addColorStop(0,'#022c22');fg.addColorStop(0.58,'#064e3b');fg.addColorStop(1,'#065f46');
      ctx.fillStyle=fg;ctx.fillRect(0,0,w,h);
      ctx.fillStyle='rgba(2,44,34,0.65)';for(var i=0;i<6;i++)ctx.fillRect(w*(0.06+i*0.18),0,14+(i%3)*8,h);
      var ff=lite?14:28;
      for(var i=0;i<ff;i++){
        var fx=sceneHash(i+2)*w+Math.sin(t*(0.7+(i%3)*0.2)+i)*28,fy=h*(0.2+sceneHash(i+21)*0.62)+Math.cos(t*(0.9+(i%2)*0.3)+i*1.4)*18;
        var ga=0.35+0.65*Math.abs(Math.sin(t*2+i)),gg=ctx.createRadialGradient(fx,fy,0.5,fx,fy,12);
        gg.addColorStop(0,'rgba(217,249,157,'+ga+')');gg.addColorStop(1,'rgba(217,249,157,0)');
        ctx.fillStyle=gg;ctx.beginPath();ctx.arc(fx,fy,12,0,6.2832);ctx.fill();
      }
    }else if(key==='rainy-city'){
      var rg=ctx.createLinearGradient(0,0,0,h);rg.addColorStop(0,'#070a12');rg.addColorStop(0.7,'#111827');rg.addColorStop(1,'#0b1120');
      ctx.fillStyle=rg;ctx.fillRect(0,0,w,h);
      var bc=11,bw2=w/bc;
      for(var i=0;i<bc;i++){var bh=h*(0.28+sceneHash(i+15)*0.42);ctx.fillStyle=i%2===0?'#0f172a':'#1e293b';ctx.fillRect(i*bw2+2,h*0.84-bh,bw2-4,bh);}
      ctx.fillStyle='#050811';ctx.fillRect(0,h*0.84,w,h*0.16);
      var dr=lite?34:72;ctx.strokeStyle='rgba(186,230,253,0.42)';ctx.lineWidth=1.1;ctx.beginPath();
      for(var i=0;i<dr;i++){var ry=(sceneHash(i+8)*h+t*(260+(i%4)*65))%h,rx=(sceneHash(i+44)*(w+80)-ry*0.16+w)%w;ctx.moveTo(rx,ry);ctx.lineTo(rx-3.5,ry+14);}
      ctx.stroke();
    }else if(key==='science-grid'){
      ctx.fillStyle='#f8fafc';ctx.fillRect(0,0,w,h);
      ctx.strokeStyle='rgba(148,163,184,0.22)';ctx.lineWidth=1;ctx.beginPath();
      for(var x=0;x<w;x+=28){ctx.moveTo(x,0);ctx.lineTo(x,h);}for(var y=0;y<h;y+=28){ctx.moveTo(0,y);ctx.lineTo(w,y);}ctx.stroke();
      ctx.strokeStyle='rgba(15,118,110,0.55)';ctx.lineWidth=2;ctx.beginPath();
      for(var x=0;x<=w;x+=6){var y=h*0.56+Math.sin(x*0.018-t*2.2)*(h*0.11);if(x===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();
    }else if(key==='tabletop-felt'){
      var tf=ctx.createRadialGradient(w*0.5+Math.sin(t*0.5)*14,h*0.44,16,w*0.5,h*0.5,Math.max(w,h)*0.65);
      tf.addColorStop(0,'#196f45');tf.addColorStop(0.55,'#0f5132');tf.addColorStop(1,'#082f1d');
      ctx.fillStyle=tf;ctx.fillRect(0,0,w,h);
      var rl=Math.max(12,Math.min(w,h)*0.045);ctx.strokeStyle='#3e2723';ctx.lineWidth=rl*2;ctx.strokeRect(0,0,w,h);
      ctx.strokeStyle='rgba(245,158,11,0.38)';ctx.lineWidth=1.5;ctx.strokeRect(rl+8,rl+8,w-(rl+8)*2,h-(rl+8)*2);
    }else{
      var mg=ctx.createLinearGradient(0,0,0,h);mg.addColorStop(0,'#38bdf8');mg.addColorStop(0.56,'#bae6fd');mg.addColorStop(0.82,'#e0f2fe');mg.addColorStop(1,'#bbf7d0');
      ctx.fillStyle=mg;ctx.fillRect(0,0,w,h);
      var cc=lite?4:7;
      for(var i=0;i<cc;i++){
        var ly=i%2===0?0.55:1,sp=ly===1?18:9,span=w+180;
        sceneCloud(ctx,((sceneHash(i+1)*span+t*sp)%span)-90,h*(0.14+sceneHash(i+13)*0.28),(0.65+sceneHash(i+29)*0.55)*ly,ly===1?0.92:0.6);
      }
      ctx.fillStyle='#34d399';ctx.beginPath();ctx.moveTo(0,h*0.72);ctx.quadraticCurveTo(w*0.28,h*0.58,w*0.56,h*0.71);ctx.quadraticCurveTo(w*0.82,h*0.82,w,h*0.67);ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.closePath();ctx.fill();
      ctx.fillStyle='#10b981';ctx.beginPath();ctx.moveTo(0,h*0.82);ctx.quadraticCurveTo(w*0.35,h*0.73,w*0.68,h*0.84);ctx.quadraticCurveTo(w*0.88,h*0.89,w,h*0.79);ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.closePath();ctx.fill();
    }
    ctx.restore();
  }
  function mountScene(target,id,opts){
    opts=opts||{};
    var host=typeof target==='string'?document.getElementById(target):target;
    if(!host)return null;
    var canvas=host.tagName==='CANVAS'?host:document.createElement('canvas');
    if(host!==canvas){
      canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:0;';
      if(getComputedStyle(host).position==='static')host.style.position='relative';
      host.insertBefore(canvas,host.firstChild);
    }
    var ctx=canvas.getContext('2d');
    var activeId=id||'meadow-clouds';
    var running=true,rafId=0,last=0,elapsed=0;
    function resize(){
      var r=canvas.getBoundingClientRect();
      var dpr=opts.lite?1:Math.min(window.devicePixelRatio||1,1.5);
      canvas.width=Math.max(1,Math.round((r.width||640)*dpr));
      canvas.height=Math.max(1,Math.round((r.height||360)*dpr));
      if(ctx)ctx.setTransform(dpr,0,0,dpr,0,0);
    }
    function tick(now){
      if(!running)return;
      if(!last)last=now;
      var dt=Math.min(0.05,(now-last)/1000);last=now;
      if(!document.hidden){
        elapsed+=dt;
        var r=canvas.getBoundingClientRect();
        drawScene(ctx,r.width||640,r.height||360,activeId,elapsed,opts);
      }
      rafId=requestAnimationFrame(tick);
    }
    resize();
    window.addEventListener('resize',resize);
    rafId=requestAnimationFrame(tick);
    return {
      setScene:function(nextId){activeId=nextId||activeId;},
      pause:function(){running=false;if(rafId)cancelAnimationFrame(rafId);},
      resume:function(){if(!running){running=true;last=0;rafId=requestAnimationFrame(tick);}},
      destroy:function(){running=false;if(rafId)cancelAnimationFrame(rafId);window.removeEventListener('resize',resize);if(host!==canvas&&canvas.parentNode)canvas.parentNode.removeChild(canvas);}
    };
  }
  `;
}
