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
function effect(c,e,g){if(e.kind==='shotImpact'){impact(c,e,g);return true;}return false;}
N.HostileFX={styles,projectileStyle,projectile,projectiles,effect,clamp,arc,shape};
})();
