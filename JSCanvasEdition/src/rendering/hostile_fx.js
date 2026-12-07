/*
SPDX-License-Identifier: AGPL-3.0-or-later
Copyright (C) 2026 Javanshir Gurbanzade
This file is part of Nocturne. See the distribution's LICENSE and NOTICE files.
*/
/* Hostile combat VFX: read-only rendering and a separate finite cosmetic pool.
   Hit centers, radii, timers and projectile trajectories remain simulation-owned. */
(() => {
'use strict';
const N=window.Nocturne,TAU=Math.PI*2,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const styles=Object.freeze({
 hostile:{rim:'#ee9b89',core:'#fff0ca',dark:'#672f3e',trail:18,form:'orb'},
 cultist:{rim:'#d6a0e6',core:'#f7d9ff',dark:'#55305f',trail:22,form:'rune'},
 wraith:{rim:'#99dfe2',core:'#e8ffff',dark:'#315e73',trail:26,form:'shard'},
 salvo:{rim:'#ff9675',core:'#fff1c6',dark:'#75362f',trail:28,form:'ember'},
 soulring:{rim:'#e6a6d4',core:'#ffe1f5',dark:'#6b365d',trail:17,form:'soul'},
 crossfire:{rim:'#8ed4de',core:'#e8f9f9',dark:'#275965',trail:22,form:'gate'},
 overlord:{rim:'#e6a3b8',core:'#ffe5cb',dark:'#59293e',trail:26,form:'crown'}
});
const projectileStyle=(owner,module)=>['salvo','soulring','crossfire'].includes(module)?module:owner?.type==='cultist'?'cultist':owner?.type==='wraith'?'wraith':owner?.type==='overlord'?'overlord':'hostile';
const style=id=>styles[id]||styles.hostile;
function shape(c,points,fill,stroke,width=1){c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}}
function arc(c,x,y,r,a=0,b=TAU){c.beginPath();c.arc(x,y,Math.max(.1,r),a,b);c.stroke();}
function projectile(c,b,g,detail=true){
 const d=style(b.vfx),r=b.radius,still=g.reducedMotion,age=7-b.life,a=Math.atan2(b.vy,b.vx),pulse=still?1:.88+.12*Math.sin(age*19),full=detail&&g.quality!=='low';
 c.save();c.globalCompositeOperation='source-over';c.globalAlpha=1;c.translate(b.x,b.y);c.rotate(a);
 if(!still&&detail){const l=Math.min(d.trail,Math.hypot(b.vx,b.vy)*Math.max(0,age));shape(c,[[-r*.5,-r*.72],[-r-l,0],[-r*.5,r*.72]],d.rim+'38');if(full){c.strokeStyle=d.rim+'80';c.lineWidth=1.4;c.beginPath();c.moveTo(-r-l*.72,0);c.quadraticCurveTo(-r*2,-r*.32,-r*.45,0);c.stroke();}}
 // Every shot retains a high-contrast outline at the exact collision center.
 c.fillStyle=d.dark;c.beginPath();c.arc(0,0,r,0,TAU);c.fill();c.strokeStyle=d.rim;c.lineWidth=1.6;arc(c,0,0,r);
 if(d.form==='shard'||d.form==='gate')shape(c,[[r*.95,0],[-r*.5,-r*.65],[-r*.2,0],[-r*.5,r*.65]],d.core);
 else if(d.form==='rune'){c.save();c.rotate(still?0:age*4);shape(c,[[0,-r*.65],[r*.65,0],[0,r*.65],[-r*.65,0]],d.core+'55',d.core);c.restore();}
 else if(d.form==='soul'){c.fillStyle=d.core;c.beginPath();c.arc(r*.15,0,r*.47,0,TAU);c.fill();c.strokeStyle=d.rim;c.lineWidth=1.2;arc(c,-r*.24,0,r*.62,-1.3,1.3);}
 else {c.fillStyle=d.core;c.beginPath();c.arc(r*.12,0,r*.43*pulse,0,TAU);c.fill();if(full&&d.form==='crown'){c.strokeStyle=d.core;c.lineWidth=1;arc(c,0,0,r*.78,-.8,.8);}}
 c.restore();
}
function projectiles(c,g,shots){
 let details=0;const budget=g.quality==='low'?20:48;
 // No hostile projectile may be culled because of visual density.
 for(const b of shots){if(!g.visible(b.x,b.y,35))continue;const detail=details<budget&&(shots.length<budget||N.dist2(b,g.player)<260**2);if(detail)details++;projectile(c,b,g,detail);}
}
function impact(c,e,g){
 const t=clamp(1-e.life/e.total),r=e.radius,d=style(e.style),still=g.reducedMotion,low=g.quality==='low';
 c.save();c.globalCompositeOperation='source-over';c.globalAlpha=(1-t)*.85;c.translate(e.x,e.y);c.rotate(e.angle||0);
 c.strokeStyle=d.rim;c.lineWidth=1.5;arc(c,0,0,r*(still?.65:.3+.7*t));
 if(!still){c.strokeStyle=d.core;c.lineWidth=1.5;c.beginPath();for(let i=0;i<(low?2:5);i++){const a=(i-2)*.7,k=r*(.35+t*.6);c.moveTo(Math.cos(a)*k,Math.sin(a)*k);c.lineTo(Math.cos(a)*k*1.4,Math.sin(a)*k*1.4);}c.stroke();}
 c.restore();
}
const fieldStyles=Object.freeze({
 curse:{rim:'#ef9990',core:'#ffe1a3',dark:'#642f40'},
 meteor:{rim:'#ff9477',core:'#ffe2a5',dark:'#592e32'},
 reaper:{rim:'#e3a4d1',core:'#ffe0ec',dark:'#5d344e'},
 volatile:{rim:'#ffb16d',core:'#ffe7b0',dark:'#71392b'},
 seal:{rim:'#dc9ce8',core:'#f4cfff',dark:'#49305e'},
 ring:{rim:'#f4a47d',core:'#ffe8b5',dark:'#713b34'},
 rift:{rim:'#c5a3f4',core:'#eedcff',dark:'#44345f'},
 trial:{rim:'#f0b27b',core:'#ffebbb',dark:'#604033'}
});
const fieldStyle=h=>fieldStyles[h.kind==='ring'?'ring':h.kind==='seal'?'seal':h.meteor?'meteor':h.vfx]||fieldStyles.curse;
function boundary(c,h,r,inner=h.inner||0){
 c.beginPath();if(h.kind==='ring'){const a=(h.angle||0)+h.gap/2,b=(h.angle||0)+TAU-h.gap/2;c.arc(h.x,h.y,r,a,b);c.arc(h.x,h.y,Math.max(.1,inner),b,a,true);c.closePath();}else c.arc(h.x,h.y,r,0,TAU);
}
function field(c,g,h){
 const pre=h.age<h.delay,t=pre?clamp(h.age/Math.max(.001,h.delay)):clamp((h.age-h.delay)/Math.max(.001,h.duration)),still=g.reducedMotion,low=g.quality==='low',d=fieldStyle(h),r=h.radius,ring=h.kind==='ring',a=ring?(h.angle||0)+h.gap/2:0,b=ring?(h.angle||0)+TAU-h.gap/2:TAU;
 c.save();c.globalCompositeOperation='source-over';
 // Clip decorative energy to the real hostile shape, including the safe gap.
 boundary(c,h,r);c.clip();c.globalAlpha=pre?.35+.35*t:.75*(1-t*.5);
 if(ring){
  const mid=(h.inner+r)/2,half=(r-h.inner)/2,travel=still?.5:t;
  c.strokeStyle=d.rim;c.lineWidth=Math.max(1,half*.38);arc(c,h.x,h.y,h.inner+(r-h.inner)*travel,a,b);
  c.strokeStyle=d.core;c.lineWidth=1.4;arc(c,h.x,h.y,mid,a,b);
  if(!still){c.beginPath();for(let i=0;i<(low?6:12);i++){const q=a+(b-a)*(i+.5)/(low?6:12),rr=mid+Math.sin(t*TAU+i)*half*.35;c.moveTo(h.x+Math.cos(q)*rr,h.y+Math.sin(q)*rr);c.lineTo(h.x+Math.cos(q+.025)*(rr+half*.4),h.y+Math.sin(q+.025)*(rr+half*.4));}c.stroke();}
 }else if(h.kind==='seal'){
  c.strokeStyle=d.rim;c.lineWidth=1.5;arc(c,h.x,h.y,r*.66);arc(c,h.x,h.y,r*.43);
  for(let i=0;i<(low?6:10);i++){const q=i*TAU/(low?6:10)+(still?0:t*.55),x=h.x+Math.cos(q)*r*.67,y=h.y+Math.sin(q)*r*.67;c.save();c.translate(x,y);c.rotate(q);shape(c,[[-5,-4],[4,0],[-5,4],[-2,0]],null,d.core);c.restore();}
  c.strokeStyle=d.core;c.lineWidth=2;c.beginPath();c.moveTo(h.x-r*.2,h.y);c.quadraticCurveTo(h.x,h.y-r*.22,h.x+r*.2,h.y);c.quadraticCurveTo(h.x,h.y+r*.22,h.x-r*.2,h.y);c.stroke();
 }else if(h.vfx==='reaper'){
  for(let i=0;i<3;i++){const q=(still?.4:t)*.8+i*TAU/3;c.strokeStyle=i===0?d.core:d.rim;c.lineWidth=pre?1.5:3;arc(c,h.x,h.y,r*(.58+i*.12),q,q+1.1);}
 }else{
  c.strokeStyle=d.rim;c.lineWidth=1.4;arc(c,h.x,h.y,r*(pre?(still?.6:1-.65*t):.25+.7*t));
  c.strokeStyle=d.core;c.lineWidth=1.2;c.beginPath();for(let i=0;i<(low?4:8);i++){const q=i*TAU/(low?4:8),rr=r*(pre?.7:.2+.65*t);c.moveTo(h.x+Math.cos(q)*rr*.72,h.y+Math.sin(q)*rr*.72);c.lineTo(h.x+Math.cos(q)*rr,h.y+Math.sin(q)*rr);}c.stroke();
 }
 c.restore();
}
function falling(c,h,g){
 if(!h.meteor||h.age>=h.delay)return;const t=clamp(h.age/Math.max(.001,h.delay));if(t<.15)return;
 const q=clamp((t-.15)/.85),height=(1-q*q)*Math.min(260,150+h.radius*.55),x=h.x-height*.3,y=h.y-height,r=Math.min(23,10+h.radius*.11),d=fieldStyles.meteor;
 c.save();c.globalCompositeOperation='source-over';
 if(!g.reducedMotion){shape(c,[[x-r*.7,y],[x-height*.22-25,y-85],[x+r*.75,y-r*.3]],'#e66d4638');shape(c,[[x-r*.45,y-r*.4],[x-18,y-46],[x+r*.45,y-r*.3]],'#ffb66c66');}
 shape(c,[[x-r,y-r*.35],[x-r*.55,y-r],[x+r*.4,y-r*.8],[x+r,y],[x+r*.32,y+r],[x-r*.7,y+r*.65]],d.dark,d.rim,2);
 c.strokeStyle=d.core;c.lineWidth=1.5;c.beginPath();c.moveTo(x-r*.6,y-r*.55);c.lineTo(x,y);c.lineTo(x+r*.6,y-r*.4);c.moveTo(x,y);c.lineTo(x-r*.15,y+r*.7);c.stroke();c.restore();
}
function fieldImpact(c,e,g){
 const t=clamp(1-e.life/e.total),d=fieldStyle(e),r=e.radius,still=g.reducedMotion,after=e.total-e.life>=e.activeFor;
 c.save();c.globalCompositeOperation='source-over';c.globalAlpha=(1-t)*(after?.20:.55);boundary(c,e,r);c.clip();
 if(after){c.strokeStyle='#9c786e';c.lineWidth=1.2;for(let i=0;i<(g.quality==='low'?3:6);i++){const a=i*TAU/(g.quality==='low'?3:6);c.beginPath();c.moveTo(e.x+Math.cos(a)*r*.18,e.y+Math.sin(a)*r*.18);c.lineTo(e.x+Math.cos(a+.12)*r*.48,e.y+Math.sin(a+.12)*r*.48);c.lineTo(e.x+Math.cos(a)*r*.72,e.y+Math.sin(a)*r*.72);c.stroke();}c.restore();return;}
 if(e.kind==='ring'||e.fieldKind==='ring'){const h={...e,kind:'ring'},a=(h.angle||0)+h.gap/2,b=(h.angle||0)+TAU-h.gap/2;c.strokeStyle=d.rim;c.lineWidth=3;arc(c,e.x,e.y,h.inner+(r-h.inner)*(still?.5:t),a,b);}
 else {c.strokeStyle=d.rim;c.lineWidth=2.5;arc(c,e.x,e.y,r*(still?.8:.2+.8*t));c.strokeStyle=d.core;c.lineWidth=1;arc(c,e.x,e.y,r*(still?.5:.12+.65*t));
 if(!still){c.beginPath();for(let i=0;i<(g.quality==='low'?4:8);i++){const q=i*TAU/(g.quality==='low'?4:8),k=r*(.25+.55*t);c.moveTo(e.x+Math.cos(q)*k,e.y+Math.sin(q)*k);c.lineTo(e.x+Math.cos(q+.03)*k*1.2,e.y+Math.sin(q+.03)*k*1.2);}c.stroke();}}
 c.restore();
}
function slash(c,e,g){
 const t=clamp(1-e.life/e.total),a=e.angle-e.sweep/2,b=e.angle+e.sweep/2,r=e.radius,still=g.reducedMotion;
 c.save();c.globalCompositeOperation='source-over';c.globalAlpha=(1-t)*.85;
 const end=still?b:a+(b-a)*clamp(t*3+.25);
 // Initial flash spans the full real attack angle; the moving crescent is cosmetic.
 if(t<.25){c.fillStyle='#d65a6525';c.beginPath();c.moveTo(e.x,e.y);c.arc(e.x,e.y,r,a,b);c.closePath();c.fill();}
 c.fillStyle='#b3446235';c.beginPath();c.arc(e.x,e.y,r,a,end);c.arc(e.x,e.y,r*.72,end,a,true);c.closePath();c.fill();
 c.strokeStyle='#f3a4b2';c.lineWidth=5*(1-t)+1;arc(c,e.x,e.y,r,a,end);
 c.strokeStyle='#fff0cd';c.lineWidth=1.5;arc(c,e.x,e.y,r*.93,a,end);
 if(!still){c.strokeStyle='#f1b5a6';c.lineWidth=1.4;c.beginPath();for(let i=0;i<(g.quality==='low'?3:7);i++){const q=a+(end-a)*(i+.5)/(g.quality==='low'?3:7);c.moveTo(e.x+Math.cos(q)*r*.74,e.y+Math.sin(q)*r*.74);c.lineTo(e.x+Math.cos(q+.05)*r*.92,e.y+Math.sin(q+.05)*r*.92);}c.stroke();}
 c.restore();
}
function lance(c,e,g){
 const t=clamp(1-e.life/e.total),dx=e.x2-e.x,dy=e.y2-e.y,len=Math.hypot(dx,dy)||1,still=g.reducedMotion;
 c.save();c.globalCompositeOperation='source-over';c.globalAlpha=(1-t)*.9;c.translate(e.x,e.y);c.rotate(Math.atan2(dy,dx));
 c.fillStyle='#a543683f';c.fillRect(0,-e.radius,len,e.radius*2);
 c.fillStyle='#eaa5c5';c.fillRect(0,-Math.max(1,e.radius*.38*(1-t)),len,Math.max(2,e.radius*.76*(1-t)));
 c.strokeStyle='#fff0e5';c.lineWidth=1.7;c.beginPath();c.moveTo(0,0);c.lineTo(len,0);c.stroke();
 if(!still){const n=g.quality==='low'?4:9;c.strokeStyle='#f8c9d3';c.lineWidth=1.2;c.beginPath();for(let i=0;i<n;i++){const x=len*((i/n+t*.6)%1),w=Math.min(15,len*.03);c.moveTo(Math.max(0,x-w),-e.radius*.6);c.lineTo(x,0);c.lineTo(Math.max(0,x-w),e.radius*.6);}c.stroke();}
 c.restore();
}
function portal(c,e,g){
 const t=clamp(1-e.life/e.total),r=e.radius,d=e.style==='crossfire'?styles.crossfire:styles.soulring,still=g.reducedMotion;
 c.save();c.globalCompositeOperation='source-over';c.globalAlpha=(1-t)*.8;c.translate(e.x,e.y);
 c.strokeStyle=d.rim;c.lineWidth=2;arc(c,0,0,r*(still?.8:.4+.6*t));c.strokeStyle=d.core;c.lineWidth=1.2;
 for(let i=0;i<(g.quality==='low'?4:8);i++){const a=i*TAU/(g.quality==='low'?4:8)+(still?0:t*1.1),rr=r*(.45+.4*t);c.save();c.rotate(a);shape(c,[[rr-6,0],[rr,-4],[rr+6,0],[rr,4]],null,d.core);c.restore();}
 c.restore();
}
function charge(c,e){
 const g=e.game,still=g.reducedMotion;if(e.type!=='hound'||e.terrified||e.frozen>0)return;
 const angle=Math.atan2(e.chargeY,e.chargeX),r=e.radius,dist=(370+e.level*3)*.44;
 c.save();c.globalCompositeOperation='source-over';c.translate(e.x,e.y);c.rotate(angle);
 if(e.windup>0){const t=clamp(1-e.windup/.72);c.fillStyle='#ba604020';c.fillRect(0,-r,dist,r*2);c.strokeStyle='#edb08b';c.lineWidth=1.5;c.strokeRect(0,-r,dist,r*2);
 c.strokeStyle='#ffe0ac';c.lineWidth=2;c.beginPath();for(let i=0;i<4;i++){const x=dist*(i+.5)/4;c.moveTo(x-7,-r*.6);c.lineTo(x,0);c.lineTo(x-7,r*.6);}c.stroke();
 c.strokeStyle='#f1b18f';c.lineWidth=3;c.beginPath();c.moveTo(0,r);c.lineTo(dist*t,r);c.stroke();
 }else if(e.charge>0&&!still){const t=clamp(e.charge/.44),l=Math.min(70,dist*(1-t));c.strokeStyle='#e6b29699';c.lineWidth=2;c.beginPath();for(let i=-1;i<=1;i++){c.moveTo(-r-4,i*r*.65);c.lineTo(-r-l,i*r*.85);}c.stroke();}
 c.restore();
}
function castWarning(c,g,e){
 const q=e.guardian;if(!q||q.windup<=0)return;const t=clamp(1-q.windup/Math.max(.01,q.windupTotal||1)),still=g.reducedMotion;
 c.save();c.globalCompositeOperation='source-over';c.strokeStyle='#ffc1b7';c.lineWidth=1.8;
 if(q.action==='slash'){const a=q.angle-Math.PI*.475,b=q.angle+Math.PI*.475,r=245;
 c.globalAlpha=.7;c.strokeStyle='#ed9aa1';arc(c,e.x,e.y,r*.72,a,b);c.strokeStyle='#ffe1ba';arc(c,e.x,e.y,r,a,still?b:a+(b-a)*t);
 if(!still){const s=a+(b-a)*t;c.beginPath();c.moveTo(e.x+Math.cos(s)*r*.72,e.y+Math.sin(s)*r*.72);c.lineTo(e.x+Math.cos(s)*r,e.y+Math.sin(s)*r);c.stroke();}
 }else if(q.action==='lances'||q.action==='salvo'){
 const lanceAttack=q.action==='lances',o=N.Orbitals.origin(e,q.action),offsets=lanceAttack?[-.34,0,.34]:[0];
 for(const off of offsets){const a=q.angle+off,r=lanceAttack?q.range:680,x=e.x+Math.cos(a)*r,y=e.y+(lanceAttack?-16:-35)+Math.sin(a)*r,dx=x-o.x,dy=y-o.y,l=Math.hypot(dx,dy)||1;
 c.globalAlpha=.8;c.strokeStyle='#f8b8b7';c.beginPath();for(let i=0;i<4;i++){const k=still?(i+.5)/4:((i/4+t)%1),px=o.x+dx*k,py=o.y+dy*k;c.moveTo(px-dx/l*7-dy/l*5,py-dy/l*7+dx/l*5);c.lineTo(px,py);c.lineTo(px-dx/l*7+dy/l*5,py-dy/l*7-dx/l*5);}c.stroke();}
 }else if(q.action==='crossfire'){
 for(const side of [-1,1]){const a=q.angle+Math.PI/2,x=q.targetX+Math.cos(a)*260*side,y=q.targetY+Math.sin(a)*260*side;c.strokeStyle='#94dbe3';arc(c,x,y,36,still?0:t*TAU,(still?0:t*TAU)+Math.PI*1.6);c.strokeStyle='#ecb7b4';arc(c,x,y,45,-Math.PI/2,-Math.PI/2+t*TAU);}
 }else if(q.action==='soulring'||q.action==='aegis'){
 const r=q.action==='aegis'?82:100;const count=g.quality==='low'?4:8;for(let i=0;i<count;i++){const a=i*TAU/count+(still?0:t*.5),rr=r*(1-.35*t);c.save();c.translate(e.x+Math.cos(a)*rr,e.y-30+Math.sin(a)*rr*.75);c.rotate(a);shape(c,[[-5,-3],[5,0],[-5,3]],'#e2a5c755','#f3bfd5');c.restore();}
 }
 c.restore();
}
function ordinaryCast(c,e){
 const g=e.game;if(!['cultist','wraith'].includes(e.type)||e.terrified||e.frozen>0||e.windup<=0||N.dist2(e,g.player)>=600**2)return;
 const t=clamp(1-e.attackTimer/.65),o=N.Orbitals.origin(e,'hostile'),d=style(e.type),r=7+5*t;
 c.save();c.globalCompositeOperation='source-over';c.translate(o.x,o.y);c.strokeStyle=d.rim;c.lineWidth=1.5;arc(c,0,0,r,-Math.PI/2,-Math.PI/2+t*TAU);c.rotate(g.reducedMotion?0:t*1.4);shape(c,[[0,-r*.65],[r*.65,0],[0,r*.65],[-r*.65,0]],d.dark,d.core);c.restore();
}
function effect(c,e,g){if(e.kind==='enemySlash'){slash(c,e,g);return true;}if(e.kind==='enemyLance'){lance(c,e,g);return true;}if(e.kind==='enemyPortal'){portal(c,e,g);return true;}if(e.kind==='shotImpact'){impact(c,e,g);return true;}if(e.kind==='fieldImpact'){fieldImpact(c,{...e,kind:e.fieldKind},g);return true;}return false;}
N.HostileFX={styles,fieldStyles,projectileStyle,projectile,projectiles,field,falling,charge,castWarning,ordinaryCast,effect,clamp,arc,shape};
})();
