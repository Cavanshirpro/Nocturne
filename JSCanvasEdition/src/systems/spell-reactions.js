/* SPDX-License-Identifier: AGPL-3.0-or-later
Copyright (C) 2026 Javanshir Gurbanzade. See LICENSE and NOTICE. */
(() => {
  'use strict';const N=window.Nocturne;
  // All state is target-local and serializable. Secondary damage never invokes
  // the hit hook; no RNG, recursive chains, or dependence on graphics quality.
  const limits=Object.freeze({arcaneStacks:3,arcaneTime:4,conductiveStacks:3,conductiveTime:3,lunarStacks:3,lunarTime:5,iceStacks:3,iceTime:4,
    soulScar:3,armorFracture:3,brittle:3,rooted:1,riftMark:1,crystal:3,reactionGate:.65,markGate:.12,craterGate:.6,latticeGate:.6,briarGate:.65});
  const stacks=['arcaneStacks','conductiveStacks','lunarStacks','iceStacks'];
  const timers=Object.keys(limits).filter(k=>!stacks.includes(k));
  const resistance=e=>e.boss?.35:e.elite?.75:1;
  const owned=(p,id)=>N.SPECIALS?.[id]?N.canSelectSpecial(p,id):(p.weapons[id]||0)>0;
  const names=Object.freeze(['Moonburst','Searing Moon','Arcane Fracture','Soul Fracture','Cryo-Conduction','Overload','Singularity Impact','Soul Echo','Briar Lock','Icebreaker','Execution Fan','Frozen Barrage','Lunar Finisher']);
  const active=(g,e)=>g.state==='playing'&&e.alive&&e.spawnDelay<=0&&g.player.progress.silenceTime<=0;
  const near=(g,e,r,max)=>g.enemies.filter(t=>t!==e&&t.alive&&t.spawnDelay<=0&&N.dist2(t,e)<=r*r)
    .sort((a,b)=>N.dist2(a,e)-N.dist2(b,e)||a.id-b.id).slice(0,max);
  function visual(g,e,name,color,r=40){
    if(g.combat.effects.active.filter(f=>f.kind==='spellReaction').length>=10)return;
    const fx=g.combat.effect('spellReaction',e.x,e.y-12,0,0,r,color,.32);if(fx)fx.reaction=name;
  }
  function proc(g,e,id,scale,name,color,{radius=0,max=0}={}){
    if(!active(g,e)||e.reactionGate>0||!owned(g.player,id))return false;
    e.reactionGate=limits.reactionGate;
    const damage=g.player.damage*scale*resistance(e);
    const strike=(t,amount)=>{const hp=t.hp;t.hit(amount,false,0,0,id,true);return t.trialEnemy?0:Math.max(0,hp-Math.max(0,t.hp));};
    let dealt=strike(e,damage);
    if(radius)for(const t of near(g,e,radius,max))dealt+=strike(t,g.player.damage*scale*.5*resistance(t));
    if(dealt>0&&names.includes(name)){const stats=g.stats.reactions||(g.stats.reactions={});stats[name]=(stats[name]||0)+dealt;}
    g.combat.sound('reaction'+name.replaceAll(' ',''),e.x);visual(g,e,name,color,radius||36);return true;
  }
  function stack(e,count,time){e[count]=Math.min(3,(e[count]||0)+1);e[time]=limits[time];return e[count];}
  function consume(e,count,time){e[count]=e[time]=0;}
  function searing(g,e){
    if(e.lunarTime>0&&e.burn>0&&proc(g,e,'orbit',.45,'Searing Moon','#ffba9a'))consume(e,'lunarStacks','lunarTime');
  }
  function lunar(g,e){
    if(!active(g,e)||!owned(g.player,'orbit'))return;
    if(stack(e,'lunarStacks','lunarTime')===3&&proc(g,e,'orbit',.75,'Moonburst','#d3c2ff',{radius:75,max:3}))consume(e,'lunarStacks','lunarTime');
    else if(e.burn>0&&proc(g,e,'orbit',.45,'Searing Moon','#ffba9a'))consume(e,'lunarStacks','lunarTime');
  }
  function hit(g,e,id,crit){
    const p=g.player;if(!active(g,e)||!owned(p,id))return;
    // Existing projectiles may share a single frame; marks have a bounded cadence.
    if(id==='bolt'){
      if(e.arcaneTime<=0||!e.markGate){stack(e,'arcaneStacks','arcaneTime');e.markGate=.12;}
      if(crit&&e.arcaneStacks>=3&&p.evolved('bolt')&&proc(g,e,id,.65,'Arcane Fracture','#e5ccff',{radius:65,max:3}))consume(e,'arcaneStacks','arcaneTime');
      else if(e.soulScar>0&&owned(p,'lance')&&proc(g,e,id,.5,'Soul Fracture','#e5ccff'))e.soulScar=0;
    }else if(id==='lightning'){
      stack(e,'conductiveStacks','conductiveTime');
      if(owned(p,'glacier')&&e.crystal>0&&proc(g,e,id,.55,'Cryo-Conduction','#a8eafa',{radius:85,max:2})){e.brittle=e.crystal=0;return;}
      if(e.conductiveStacks>=3&&p.evolved(id)&&proc(g,e,id,.65,'Overload','#c2f3ff',{radius:90,max:3})){consume(e,'conductiveStacks','conductiveTime');e.frozen=Math.max(e.frozen,e.boss?.04:.16);}
    }else if(id==='nova'||id==='frostfall'||id==='glacier'){
      e.brittle=3;if(id==='glacier')e.crystal=3;
      if(id==='nova'&&stack(e,'iceStacks','iceTime')===3){e.frozen=Math.max(e.frozen,e.boss?.08:.35);consume(e,'iceStacks','iceTime');}
      if(id==='glacier'&&e.conductiveTime>0&&owned(p,'lightning')&&proc(g,e,id,.45,'Cryo-Conduction','#b8efff',{radius:80,max:2}))consume(e,'conductiveStacks','conductiveTime');
    }else if(id==='meteor'){
      if(e.riftMark>0&&owned(p,'rift')&&proc(g,e,id,.9,'Singularity Impact','#ffc69a',{radius:90,max:4}))e.riftMark=0;
      else if(e.lunarTime>0&&owned(p,'orbit')&&proc(g,e,id,.55,'Searing Moon','#ffc69a')){consume(e,'lunarStacks','lunarTime');if(e.alive)N.applyBurn(e,1.5,p.damage*.1,'meteor');}
    }else if(id==='lance'){
      e.soulScar=3;if(p.evolved(id)&&e.arcaneStacks>=2&&owned(p,'bolt')&&proc(g,e,id,.5,'Soul Echo','#ddbdff',{radius:75,max:2}))consume(e,'arcaneStacks','arcaneTime');
    }else if(id==='thorn'){
      if(e.riftMark>0&&owned(p,'rift')&&proc(g,e,id,.4,'Briar Lock','#b5e3ae'))e.rooted=Math.max(e.rooted,e.boss?.12:.7);
    }else if(id==='rift'){
      e.riftMark=1;
      if(e.cinderFracture>0&&owned(p,'meteor')&&proc(g,e,id,.75,'Singularity Impact','#e8b9ff',{radius:85,max:3}))e.cinderFracture=0;
    }else if(id==='cannon'){
      e.armorFracture=3;
      if(e.crystal>0&&owned(p,'glacier')&&p.evolved('glacier')&&proc(g,e,id,.7,'Icebreaker','#c4e9ff',{radius:75,max:3}))e.brittle=e.crystal=0;
    }else if(id==='burst'){
      if(e.frozen>0&&owned(p,'nova')&&p.evolved(id)&&proc(g,e,id,.55,'Frozen Barrage','#b7e8ff',{radius:65,max:2}))e.brittle=0;
      else if(e.hp/e.maxHp<=.3&&proc(g,e,id,.7,'Execution Fan','#f4a6ac'))e.exposed=Math.max(e.exposed,1);
    }else if(id==='slash'){
      if((e.lunarTime>0&&owned(p,'orbit')||e.soulScar>0&&owned(p,'lance'))&&proc(g,e,id,.65,'Lunar Finisher','#e9c7e8')){consume(e,'lunarStacks','lunarTime');e.soulScar=0;}
    }else if(id==='soulstorm'&&e.soulScar>0&&owned(p,'lance')&&proc(g,e,id,.55,'Soul Fracture','#e4b8e8'))e.soulScar=0;
  }
  // A single deterministic network plan is shared by gameplay and rendering.
  // Only the nearest 24 live sigils can form at most six edges, independently of rank or graphics quality.
  function briarLinks(areas,p,dt=0){
    const nearby=areas.filter(a=>a.kind==='thorn'&&a.evolved&&a.age+dt>=a.delay&&a.age+dt<a.delay+a.duration).sort((a,b)=>N.dist2(a,p)-N.dist2(b,p)||a.x-b.x||a.y-b.y||a.age-b.age).slice(0,24);
    const links=new Map();let count=0;
    for(let i=0;i<nearby.length&&count<6;i++)for(let j=i+1;j<nearby.length&&count<6;j++){
      const a=nearby[i],b=nearby[j];if(N.dist2(a,b)>=Math.min(220,a.radius+b.radius)**2)continue;
      if((links.get(a)?.length||0)>=2||(links.get(b)?.length||0)>=2)continue;
      if(!links.has(a))links.set(a,[]);if(!links.has(b))links.set(b,[]);links.get(a).push(b);links.get(b).push(a);count++;
    }return links;
  }
  function tick(e,dt){
    for(const k of timers)e[k]=Math.max(0,(e[k]||0)-dt);
    for(const [count,time] of [['arcaneStacks','arcaneTime'],['conductiveStacks','conductiveTime'],['lunarStacks','lunarTime'],['iceStacks','iceTime']])if(!e[time])e[count]=0;
  }
  function valid(e){return Object.entries(limits).every(([k,v])=>e[k]===undefined||Number.isFinite(e[k])&&e[k]>=0&&e[k]<=v&&(!stacks.includes(k)||Number.isInteger(e[k])));}
  N.SpellReactions={limits,names,fields:Object.keys(limits),hit,lunar,searing,tick,valid,near,proc,briarLinks,init(e){for(const k of Object.keys(limits))e[k]=0;}};
})();
