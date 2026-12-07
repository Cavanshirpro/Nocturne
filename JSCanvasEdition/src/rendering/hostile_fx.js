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
 const t=clamp(1-e.life/e.total),d=fieldStyle(e),r=e.radius,still=g.reducedMotion;
 c.save();c.globalCompositeOperation='source-over';c.globalAlpha=(1-t)*.55;boundary(c,e,r);c.clip();
 if(e.kind==='ring'||e.fieldKind==='ring'){const h={...e,kind:'ring'},a=(h.angle||0)+h.gap/2,b=(h.angle||0)+TAU-h.gap/2;c.strokeStyle=d.rim;c.lineWidth=3;arc(c,e.x,e.y,h.inner+(r-h.inner)*(still?.5:t),a,b);}
 else {c.strokeStyle=d.rim;c.lineWidth=2.5;arc(c,e.x,e.y,r*(still?.8:.2+.8*t));c.strokeStyle=d.core;c.lineWidth=1;arc(c,e.x,e.y,r*(still?.5:.12+.65*t));
 if(!still){c.beginPath();for(let i=0;i<(g.quality==='low'?4:8);i++){const q=i*TAU/(g.quality==='low'?4:8),k=r*(.25+.55*t);c.moveTo(e.x+Math.cos(q)*k,e.y+Math.sin(q)*k);c.lineTo(e.x+Math.cos(q+.03)*k*1.2,e.y+Math.sin(q+.03)*k*1.2);}c.stroke();}}
 c.restore();
}
function effect(c,e,g){if(e.kind==='shotImpact'){impact(c,e,g);return true;}if(e.kind==='fieldImpact'){fieldImpact(c,{...e,kind:e.fieldKind},g);return true;}return false;}
N.HostileFX={styles,fieldStyles,projectileStyle,projectile,projectiles,field,falling,effect,clamp,arc,shape};
})();
