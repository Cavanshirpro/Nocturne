/*
SPDX-License-Identifier: AGPL-3.0-or-later
Copyright (C) 2026 Javanshir Gurbanzade
This file is part of Nocturne. See the distribution's LICENSE and NOTICE files.
*/
/* Read-only combat art: fixed small paths, no particles or gameplay randomness. */
(() => {
'use strict';const N=window.Nocturne,TAU=Math.PI*2,forms=new WeakMap();
function polygon(c,pts,fill,stroke){c.beginPath();pts.forEach(([x,y],i)=>c[i?'lineTo':'moveTo'](x,y));c.closePath();c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.stroke();}}
function projectile(c,b,g,hostile=false){
 const id=hostile?'hostile':b.source||'bolt',color=hostile?'#fba78e':N.Orbitals.color(id,2),low=g.quality==='low';c.save();c.translate(b.x,b.y);c.rotate(Math.atan2(b.vy,b.vx));c.lineWidth=1;
 if(id==='rapid'){polygon(c,[[4.5,0],[-2.5,-1.3],[-2.5,1.3]],b.crit?'#ffe4b5':'#e4c9a0');}
 else if(id==='cannon'){c.fillStyle='#453b42';c.beginPath();c.arc(0,0,7,0,TAU);c.fill();c.strokeStyle='#dca183';c.lineWidth=1.6;c.stroke();c.fillStyle='#f3d1a1';c.fillRect(1,-2,3,4);if(!low)for(const side of [-1,1]){c.strokeStyle='#bf775777';c.beginPath();c.moveTo(-3,side*4);c.lineTo(-9,side*3);c.stroke();}}
 else if(['glacier','frostfall'].includes(id)){polygon(c,[[8,0],[-1,-5],[-6,-2],[-6,2],[-1,5]],'#91c9de','#d9f4f4');polygon(c,[[8,0],[-3,0],[-1,-4]],'#dceff4');}
 else if(id==='burst'){polygon(c,[[8,0],[-2,-4],[-7,0],[-2,4]],'#98677f',color);c.strokeStyle='#ffe5df';c.beginPath();c.moveTo(-3,-1);c.lineTo(4,0);c.lineTo(-3,1);c.stroke();}
 else if(hostile){polygon(c,[[8,0],[-1,-4],[-6,-2],[-3,0],[-6,2],[-1,4]],'#713f4b','#f3a29a');c.fillStyle='#ffe0bc';c.fillRect(0,-1,3,2);}
 else{polygon(c,[[8,0],[0,-4],[-7,0],[0,4]],color);polygon(c,[[7,0],[-2,-.8],[-1,-3]],'#f0e6fc');if(b.evolved&&!low){c.strokeStyle='#e7c799';c.beginPath();c.moveTo(-5,-5);c.lineTo(-9,0);c.lineTo(-5,5);c.stroke();}}
 if(b.crit&&!low&&id!=='rapid'){c.strokeStyle='#ffe3ae99';c.beginPath();c.moveTo(-1,-6);c.lineTo(2,-8);c.stroke();}
 c.restore();
}
function crescent(c,r,color){
 c.fillStyle=color;c.beginPath();c.arc(0,0,r,-1.15,1.15);c.quadraticCurveTo(-r*.72,0,r*Math.cos(-1.15),r*Math.sin(-1.15));c.closePath();c.fill();
}
function phaseGlyph(c,phase,r,color){
 c.strokeStyle=color;c.fillStyle=color;c.lineWidth=1.7;
 if(phase.id==='full'){c.beginPath();c.arc(0,0,r,0,TAU);c.stroke();c.beginPath();c.arc(0,0,r*.38,0,TAU);c.fill();}
 else if(phase.id==='new'){c.beginPath();c.arc(0,0,r,0,TAU);c.stroke();c.fillRect(-1,-r-3,2,3);c.fillRect(-1,r,2,3);}
 else {c.save();if(phase.id==='waning')c.rotate(Math.PI);crescent(c,r,color);c.restore();}
}
function lunarOrbit(c,p,r,combat){
 const active=combat.canUseWisps()&&!p.game.abilities.focusing(),ward=active&&!p.ascension.pendingTrial&&!(p.progress.aegisTime>0&&p.progress.aegis>0);
 const phase=N.moonPhase(p),evolved=p.evolved('orbit'),charge=1-N.clamp(combat.spellTimers.wispWard/(N.wispWardInterval(p.weapons.orbit)*phase.ward),0,1),strike=1-N.clamp(combat.spellTimers.wispStrike/N.wispInterval(p),0,1);
 c.save();c.globalCompositeOperation='source-over';c.translate(p.x,p.y-12);
 c.strokeStyle=active?(evolved?'#d78a5366':phase.color+'77'):'#877d8e44';c.lineWidth=1.2;c.beginPath();c.ellipse(0,0,r,r*.78,0,0,TAU);c.stroke();
 if(active&&strike>0){c.strokeStyle=phase.color+'bb';c.lineWidth=2;c.beginPath();c.ellipse(0,0,r,r*.78,0,-Math.PI/2,-Math.PI/2+strike*TAU);c.stroke();}
 if(active&&evolved){const ready=1-N.clamp(combat.spellTimers.halo/N.haloInterval(p),0,1);c.strokeStyle='#eeb078aa';c.lineWidth=2;for(let i=0;i<6;i++){const a=i*TAU/6;c.beginPath();c.ellipse(0,0,r+10,(r+10)*.78,0,a-.2,a-.2+.4*ready);c.stroke();}}
 if(active&&N.moonPhasesUnlocked(p)){c.save();c.translate(0,-r*.78-9);phaseGlyph(c,phase,5,phase.color);c.restore();}
 if(ward&&charge>0){c.strokeStyle=charge>=1?'#b9edee':'#77acb388';c.lineWidth=charge>=1?2:1.3;
  for(let i=0;i<4;i++){const start=i*TAU/4-.32;c.beginPath();c.arc(0,0,24,start,start+.64*charge);c.stroke();}
 }
 c.restore();
}
function lunarFocus(c,g){
 const p=g.player,a=g.abilities;if(!a.focusing())return;
 const e=a.focusTarget,t=N.clamp(a.charge/1.2,0,1),time=g.reducedMotion?0:g.time;
 c.save();c.globalCompositeOperation='source-over';
 if(!e){c.strokeStyle='#c9b8f5aa';c.lineWidth=1.5;c.beginPath();c.arc(p.x,p.y,N.lunarFocusRange(p),0,TAU);c.stroke();c.restore();return;}
 const phase=N.moonPhase(p),evolved=p.evolved('orbit'),color=evolved?'#ffce95':phase.color,x=e.x,y=e.trialCore?e.y:e.y-30*Math.min(2,e.scale||1),r=Math.max(26,e.radius+17)+(1-t)*10;
 // A stable, high-contrast lock reticle survives crowded scenes and camera shake.
 c.translate(x,y);c.strokeStyle='#151521';c.lineWidth=6;c.beginPath();c.arc(0,0,r,0,TAU);c.stroke();
 c.strokeStyle=color;c.lineWidth=2;c.beginPath();c.arc(0,0,r,0,TAU);c.stroke();
 c.lineWidth=3;for(let i=0;i<4;i++){const q=i*TAU/4+time*.4;c.beginPath();c.arc(0,0,r+7,q-.28,q+.28);c.stroke();}
 if(evolved){c.strokeStyle='#d78b50';c.lineWidth=1.8;for(let i=0;i<6;i++){const a=i*TAU/6;c.beginPath();c.moveTo(Math.cos(a)*(r+14),Math.sin(a)*(r+14));c.lineTo(Math.cos(a)*(r+20),Math.sin(a)*(r+20));c.stroke();}}
 c.strokeStyle='#f3eeff';c.lineWidth=3;c.beginPath();c.arc(0,0,r+12,-Math.PI/2,-Math.PI/2+TAU*t);c.stroke();
 c.textAlign='center';c.font='bold 11px Arial';c.fillStyle=color;c.strokeStyle='#11131c';c.lineWidth=4;
 const trial=e.trialCore,required=trial?N.AscensionTrials.requiredSpell(g):null,ready=trial&&e.counterReady&&required==='lunarFocus'&&t+1e-9>=N.AscensionTrials.stage(g).charge;
 const label=trial?(ready?'Lunar Focus · RELEASE':!e.counterReady?'Lunar Focus · WAIT FOR EXPOSED':required!=='lunarFocus'?'REQUIRED: '+N.SPECIALS[required].name:'Lunar Focus · '+Math.floor(t*100)+'%'):t>=1?(evolved?'CINDER FOCUS · RELEASE':(N.moonPhasesUnlocked(p)?phase.role.toUpperCase():'LUNAR FOCUS')+' · RELEASE'):(evolved?'CINDER FOCUS':(N.moonPhasesUnlocked(p)?phase.role.toUpperCase():'LUNAR')+' LOCK')+' · '+Math.floor(t*100)+'%';
 c.strokeText(label,0,-r-19);c.fillText(label,0,-r-19);
 c.translate(0,r+24);c.fillStyle='#191822';c.fillRect(-45,-3,90,5);c.fillStyle=color;c.fillRect(-45,-3,90*t,5);c.restore();
}
function lunarFocusShot(c,b,g){
 c.save();c.globalCompositeOperation='source-over';c.translate(b.x,b.y);
 const dx=b.x-b.x2,dy=b.y-b.y2,angle=Math.atan2(dy,dx),phase=N.moonPhaseById(b.phase),col=b.evolved?'#ffbe80':phase.color;
 c.rotate(angle);if(b.delay>0){crescent(c,6,col);c.restore();return;}
 const tail=Math.min(31,Math.max(13,Math.hypot(dx,dy)*2));
 c.fillStyle=b.evolved?'#e79a6466':'#9b79ea66';c.beginPath();c.moveTo(8,0);c.quadraticCurveTo(-8,-7,-tail,0);c.quadraticCurveTo(-8,7,8,0);c.fill();
 if(b.evolved){c.fillStyle='#e88850';c.beginPath();c.moveTo(11,0);c.lineTo(-4,-7);c.lineTo(-11,0);c.lineTo(-4,7);c.closePath();c.fill();c.fillStyle='#fff1cc';c.beginPath();c.arc(2,0,4,0,TAU);c.fill();}else {if(!b.phase||b.phase==='base')crescent(c,9,col);else phaseGlyph(c,phase,9,col);crescent(c,4,'#fff5ff');}c.restore();
}
function lunarMark(c,e){
 if(e.cinderBrand>0&&e.cinderBrandTime>0){c.save();c.globalCompositeOperation='source-over';c.translate(e.x,e.y-12);const r=Math.min(38,e.radius+10);c.strokeStyle='#efac6b';c.lineWidth=2;for(let i=0;i<e.cinderBrand;i++){const a=-Math.PI/2+(i-1)*.8;c.beginPath();c.arc(0,0,r,a-.26,a+.26);c.stroke();c.fillStyle='#ffcb8b';c.fillRect(Math.cos(a)*(r+4)-2,Math.sin(a)*(r+4)-2,4,4);}c.restore();}
 if(!(e.lunarMark>0))return;
 c.save();c.globalCompositeOperation='source-over';c.translate(e.x,e.y-10);c.strokeStyle='#c9b8f5';c.lineWidth=1.6;
 const r=Math.min(38,e.radius+5);c.beginPath();c.ellipse(0,0,r,r*.57,0,.15,Math.PI-.15);c.stroke();
 c.translate(0,-r*.65);c.rotate(-Math.PI/2);crescent(c,5,'#d7c9ff');c.restore();
}
function spellMarks(c,e){
 const g=e.game;if(!e.boss&&N.dist2(e,g.player)>360**2)return;
 const marks=[[e.arcaneStacks,'#e4c8ff'],[e.conductiveStacks,'#a6e8f2'],[e.lunarStacks,'#b9a7ff'],[e.soulScar>0?1:0,'#e6afd9'],[e.armorFracture>0?1:0,'#dfaa7e'],[Math.max(e.iceStacks||0,e.crystal>0||e.brittle>0?1:0),'#bdeaff'],[e.rooted>0?1:0,'#b3d99f']].filter(([n])=>n>0).slice(0,4);
 if(e.rooted>0){c.save();c.strokeStyle='#a4c990';c.lineWidth=1.4;for(let i=-1;i<=1;i++){c.beginPath();c.moveTo(e.x+i*8,e.y+5);c.quadraticCurveTo(e.x+i*12,e.y-5,e.x+i*4,e.y-14);c.stroke();}c.restore();}
 if(!marks.length)return;c.save();c.globalCompositeOperation='source-over';const y=e.y-96*e.scale;
 marks.forEach(([n,color],i)=>{c.fillStyle=color;for(let j=0;j<n;j++)c.fillRect(e.x+(i-(marks.length-1)/2)*10-3+j*3,y,2,3);});c.restore();
}
function effect(c,e,g){
 const t=1-e.life/e.total,low=g.quality==='low',still=g.reducedMotion;
 if(e.kind==='frostNova'){c.save();c.globalCompositeOperation='source-over';const r=Math.max(1,e.radius*(still?1:.65+.35*t));c.globalAlpha=(1-t)*.8;c.strokeStyle='#c0e8f5';c.lineWidth=2;c.beginPath();c.arc(e.x,e.y,r,0,TAU);c.stroke();c.strokeStyle='#9cc9db';for(let i=0;i<8;i++){const a=i*TAU/8;c.beginPath();c.moveTo(e.x+Math.cos(a)*(r-8),e.y+Math.sin(a)*(r-8));c.lineTo(e.x+Math.cos(a)*r,e.y+Math.sin(a)*r);c.stroke();}c.restore();return true;}
 if(e.kind==='spellReaction'){
  c.save();c.globalCompositeOperation='source-over';c.strokeStyle=e.color;c.lineWidth=1.5;c.globalAlpha=(1-t)*.75;const r=e.radius*(still?.7:.3+.7*t);c.beginPath();c.arc(e.x,e.y,r,0,TAU);c.stroke();
  c.translate(e.x,e.y);c.beginPath();if(e.reaction==='Cryo-Conduction'||e.reaction==='Overload'){c.moveTo(-r*.5,-r*.45);c.lineTo(r*.12,-r*.12);c.lineTo(-r*.16,r*.12);c.lineTo(r*.5,r*.45);}else if(e.reaction==='Moonburst'||e.reaction==='Searing Moon'){c.arc(0,0,r*.45,-1.3,1.3);c.quadraticCurveTo(-r*.32,0,r*.45*Math.cos(-1.3),r*.45*Math.sin(-1.3));}else if(e.reaction==='Singularity Impact'){c.arc(0,0,r*.48,0,Math.PI*1.65);c.moveTo(r*.22,0);c.arc(0,0,r*.22,0,Math.PI*1.5);}else{for(let i=0;i<4;i++){const a=i*TAU/4;c.moveTo(Math.cos(a)*r*.22,Math.sin(a)*r*.22);c.lineTo(Math.cos(a)*r*.63,Math.sin(a)*r*.63);}}c.stroke();c.restore();return true;
 }
 if(e.kind==='trialFocusBolt'){
  const dx=e.x2-e.x,dy=e.y2-e.y,len=Math.hypot(dx,dy)||1,q=N.clamp(t,0,1),bend=still?0:Math.min(24,len*.12)*Math.sin(q*Math.PI),x=e.x+dx*q-dy/len*bend,y=e.y+dy*q+dx/len*bend;
  c.save();c.globalCompositeOperation='source-over';c.translate(x,y);c.rotate(Math.atan2(dy,dx));c.globalAlpha=Math.min(1,(1-q)*4);if(!still){c.fillStyle=e.color+'66';c.beginPath();c.moveTo(5,0);c.lineTo(-18,-4);c.lineTo(-18,4);c.closePath();c.fill();}crescent(c,8,e.color);crescent(c,4,'#fff5ff');c.restore();return true;
 }
 if(e.kind==='phaseChain'){
  c.save();c.globalCompositeOperation='source-over';c.globalAlpha=Math.min(1,(1-t)*2);
  const dx=e.x2-e.x,dy=e.y2-e.y,len=Math.hypot(dx,dy)||1;
  c.strokeStyle='#72c6df99';c.lineWidth=5;c.beginPath();c.moveTo(e.x,e.y);c.quadraticCurveTo((e.x+e.x2)/2-dy/len*20,(e.y+e.y2)/2+dx/len*20,e.x2,e.y2);c.stroke();c.strokeStyle='#dcfaff';c.lineWidth=1.7;c.stroke();
  c.translate(e.x2,e.y2);c.rotate(Math.atan2(dy,dx));crescent(c,9,'#b5eaff');c.restore();return true;
 }
 if(['phaseFull','phaseWaning','cinderNova','cinderWard'].includes(e.kind)){
  const fire=e.kind.startsWith('cinder'),full=e.kind==='phaseFull',q=still?1:Math.min(1,t*1.5),r=Math.max(5,e.radius*(.2+.8*q));
  c.save();c.globalCompositeOperation='source-over';c.translate(e.x,e.y);c.globalAlpha=Math.min(1,(1-t)*1.7);
  c.strokeStyle=e.color;c.lineWidth=fire?3.2:2.5;c.beginPath();c.arc(0,0,r,0,TAU);c.stroke();
  c.strokeStyle=fire?'#ffe2a8':full?'#fff6d8':'#d8ffed';c.lineWidth=1.3;c.beginPath();c.arc(0,0,r*.78,0,TAU);c.stroke();
  const n=low?6:10;for(let i=0;i<n;i++){const a=i*TAU/n;c.save();c.rotate(a);
   if(fire){c.fillStyle=i%2?'#ffc37d':'#e7884c';c.beginPath();c.moveTo(r-5,-4);c.quadraticCurveTo(r+7,-6,r+12,0);c.quadraticCurveTo(r+2,6,r-5,4);c.closePath();c.fill();}
   else {c.translate(r,0);if(full){c.fillStyle=e.color;c.beginPath();c.arc(0,0,2.5,0,TAU);c.fill();}else crescent(c,5,e.color);}
   c.restore();}
  if(full&&t<.55){c.globalAlpha=(1-t/.55)*.27;c.fillStyle=e.color;c.beginPath();c.arc(0,0,r*.8,0,TAU);c.fill();}
  c.restore();return true;
 }
 if(e.kind==='lunarFocusImpact'){
  const q=still?1:t,r=e.radius;
  c.save();c.globalCompositeOperation='source-over';c.translate(e.x,e.y);
  c.globalAlpha=(1-t)*.9;c.strokeStyle=e.color;c.lineWidth=3;
  c.beginPath();c.arc(0,0,Math.max(8,r*(.35+q*.65)),0,TAU);c.stroke();
  c.lineWidth=1.6;for(let i=0;i<6;i++){const a=i*TAU/6;c.beginPath();c.arc(0,0,r*(.6+q*.5),a-.2,a+.2);c.stroke();}
  if(t<.4){c.globalAlpha=(1-t/.4)*.75;c.rotate(-Math.PI/2);crescent(c,r*.6,e.color);}
  c.restore();return true;
 }
 if(e.kind==='wispStrike'||e.kind==='cinder'){
  const ember=e.kind==='cinder',dx=e.x2-e.x,dy=e.y2-e.y,len=Math.hypot(dx,dy)||1,bend=Math.min(32,len*.2),cx=(e.x+e.x2)/2-dy/len*bend,cy=(e.y+e.y2)/2+dx/len*bend;
  c.save();c.globalCompositeOperation='source-over';c.globalAlpha=Math.min(1,(1-t)*2.5);
  c.strokeStyle=ember?'#f0a16b88':e.color+'88';c.lineWidth=low?4:7;c.beginPath();c.moveTo(e.x,e.y);c.quadraticCurveTo(cx,cy,e.x2,e.y2);c.stroke();
  c.strokeStyle=ember?'#ffe0a7':'#ece4ff';c.lineWidth=2.2;c.stroke();
  if(!low&&!still){c.strokeStyle=ember?'#d18b5066':'#b699ff66';c.lineWidth=1;c.beginPath();c.moveTo(e.x,e.y);c.quadraticCurveTo(cx-dy/len*7,cy+dx/len*7,e.x2,e.y2);c.stroke();}
  const hunt=!ember&&(g.player.weapons.orbit>=8||g.player.progress.mastery.orbit>=4),q=still?1:hunt?(t<.55?t/.55:Math.max(0,(1-t)/.45)):Math.min(1,t*2.5),x=(1-q)**2*e.x+2*(1-q)*q*cx+q*q*e.x2,y=(1-q)**2*e.y+2*(1-q)*q*cy+q*q*e.y2;
  c.save();c.translate(x,y);c.rotate(Math.atan2(dy,dx));if(ember){c.fillStyle='#ef9d5e';c.beginPath();c.moveTo(12,0);c.quadraticCurveTo(-2,-12,-12,0);c.quadraticCurveTo(-2,12,12,0);c.fill();}else crescent(c,13,e.color);crescent(c,5,'#fff5ff');c.restore();
  c.translate(e.x2,e.y2);c.rotate(Math.atan2(dy,dx));c.strokeStyle=ember?'#ffb477':'#d6c5ff';c.lineWidth=2;
  c.beginPath();c.arc(0,0,Math.max(8,e.radius*(still?.65:.5+t*.5)),-1.25,1.25);c.stroke();
  if(ember){c.fillStyle='#ffe0a7';for(let i=-1;i<=1;i++)c.fillRect(i*5,-4-(still?0:t*10),2,5);}
  c.restore();return true;
 }
 if(e.kind==='wispContact'){
  c.save();c.globalCompositeOperation='source-over';c.globalAlpha=1-t;c.translate(e.x2,e.y2);
  c.rotate(Math.atan2(e.y2-e.y,e.x2-e.x));crescent(c,Math.max(9,e.radius*(still?.7:.55+t*.45)),'#c9b8f5');c.restore();return true;
 }
 if(e.kind==='wispWard'){
  c.save();c.globalCompositeOperation='source-over';c.globalAlpha=Math.min(1,(1-t)*2);
  c.translate(e.x2,e.y2);const angle=Math.atan2(e.y-e.y2,e.x-e.x2),r=e.radius+(still?0:4*t);c.rotate(angle);
  c.fillStyle='#9cdbdf44';c.beginPath();c.arc(0,0,r,-.95,.95);c.lineTo(0,0);c.closePath();c.fill();
  c.strokeStyle='#d9ffff';c.lineWidth=3;c.beginPath();c.arc(0,0,r,-.95,.95);c.stroke();
  c.strokeStyle='#a0d8df';c.lineWidth=1.5;for(const side of [-1,1]){c.beginPath();c.moveTo(r+2,0);c.lineTo(r+12,side*9);c.stroke();}
  c.restore();return true;
 }
 if(e.kind==='wispPulse'){
  c.save();c.globalCompositeOperation='source-over';c.globalAlpha=(1-t)*.8;c.strokeStyle='#a8e5e9';c.lineWidth=2.5;
  const r=still?e.radius:Math.max(8,e.radius*(.12+.88*t));c.beginPath();c.arc(e.x,e.y,r,0,TAU);c.stroke();
  c.strokeStyle='#d8ffff';c.lineWidth=1;for(let i=0;i<4;i++){const a=i*TAU/4;c.beginPath();c.arc(e.x,e.y,r+3,a-.2,a+.2);c.stroke();}c.restore();return true;
 }
 if(e.kind==='muzzle'||e.kind==='rapidMuzzle'){c.save();c.translate(e.x,e.y);c.strokeStyle=e.color;c.lineWidth=1.1;const r=2+(still?0:t*4);c.beginPath();c.moveTo(-r,0);c.lineTo(r,0);c.moveTo(0,-r);c.lineTo(0,r);c.stroke();c.restore();return true;}
 if(e.kind==='impact'){
  c.save();c.translate(e.x,e.y);const r=Math.min(22,Math.max(3,e.radius))*(.3+t*.7);c.strokeStyle=e.color;c.lineWidth=low?1.3:1.8;c.beginPath();for(let i=0;i<(low?3:5);i++){const a=i*TAU/(low?3:5)+(e.seed||0),inner=r*(.35+t*.2);c.moveTo(Math.cos(a)*inner,Math.sin(a)*inner);c.lineTo(Math.cos(a)*r,Math.sin(a)*r);}c.stroke();if(t<.3){c.fillStyle='#f1dfd0';c.fillRect(-1,-1,2,2);}c.restore();return true;
 }
 if(e.kind==='delivery'){
  const q=still?1:t,x=e.x+(e.x2-e.x)*q,y=e.y+(e.y2-e.y)*q-(still?0:Math.sin(q*Math.PI)*26);c.fillStyle=e.color;polygon(c,[[x,y-4],[x+3,y],[x,y+4],[x-3,y]],e.color);if(!low&&!still){c.strokeStyle=e.color;c.lineWidth=1;c.beginPath();c.moveTo(x,y);c.lineTo(x-(e.x2-e.x)*.07,y-(e.y2-e.y)*.07);c.stroke();}return true;
 }
 return false;
}
function boss(c,e){
 const q=e.guardian||e.tactics,ritual=N.EnemyMotion.ritual(e),over=e.type==='overlord',s=Math.min(2.2,e.scale||1),a=({S:0,SW:1,W:2,NW:3,N:4,NE:5,E:6,SE:7}[e.facing]||0)*Math.PI/4,co=Math.cos(a),si=Math.sin(a),p=(x,y,z)=>[e.x+(x*co-y*si)*.83*s,e.y+(x*si+y*co)*.4*s-z*.75*s],enraged=e.hp<e.maxHp*.4,col=over?'#c58aab':'#b9b9a6';
 c.save();c.lineWidth=.8*s;
 for(const side of [-1,1]){polygon(c,[p(side*10,3,67),p(side*24,0,68),p(side*25,3,58),p(side*15,8,56)],over?'#624259':'#4c5b60',col);polygon(c,[p(side*12,4,67),p(side*22,2,66),p(side*19,5,63)],over?'#9b718a':'#7e8b8d');if(enraged){c.strokeStyle='#e8a0aa';c.lineWidth=1.2;c.beginPath();c.moveTo(...p(side*15,8,64));c.lineTo(...p(side*18,8,61));c.lineTo(...p(side*15,8,58));c.stroke();}}
 if(q?.ward>0){c.strokeStyle='#d8c8f4';c.lineWidth=1.5;c.beginPath();for(let i=0;i<3;i++){const [x,y]=p(0,13,59-i*7);c.moveTo(x-4*s,y);c.lineTo(x+4*s,y);}c.stroke();}
 if(ritual){const release=q?.releaseTime>0,power=release?Math.min(1,q.releaseTime/.55):Math.sin(ritual.t*Math.PI),color=N.Orbitals.color(ritual.action,3);c.strokeStyle=color;c.lineWidth=1.2;for(const side of [-1,1]){const [x,y]=p(side*20,12,ritual.style==='channel'?78:60);c.globalAlpha=.35+.5*power;c.beginPath();c.arc(x,y,(3+power*3)*s,-1.8,.8);c.stroke();} }
 c.restore();
}
function form(c,p){
 const active=p.progress.demonTime>0,time=p.game.time||0;let entry=forms.get(p);if(!entry){entry={active,time:-1};forms.set(p,entry);}if(entry.active!==active){entry.active=active;entry.time=time;}
 const age=time-entry.time;if(p.game.reducedMotion||entry.time<0||age<0||age>.36)return;
 c.save();c.globalAlpha*=1-age/.36;c.strokeStyle=active?'#e3a0c8':'#c6b2e1';c.lineWidth=1.4;for(let i=0;i<6;i++){const a=i*TAU/6,rr=20+age*34;c.beginPath();c.moveTo(p.x+Math.cos(a)*rr,p.y-40+Math.sin(a)*rr*.6);c.lineTo(p.x+Math.cos(a)*(rr+5),p.y-40+Math.sin(a)*(rr+5)*.6);c.stroke();}c.restore();
}
N.Presentation={projectile,effect,boss,form,lunarMark,lunarOrbit,spellMarks,lunarFocus,lunarFocusShot};N.Appearance.projectile=projectile;
})();
