/* SPDX-License-Identifier: AGPL-3.0-or-later
Copyright (C) 2026 Javanshir Gurbanzade. See LICENSE and NOTICE. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHarness} from './helpers.mjs';
function setup(rank=1){
  const h=createHarness(),g=h.create();g.reset('moon');g.player.weapons.orbit=rank;
  g.player.critChance=0;g.player.invulnerable=0;g.combat.cooldown=99;
  return {...h,g};
}
function foe(N,g,x,y=0){
  const e=new N.Enemy(g,'gargoyle',x,y,++g.nextId);
  e.maxHp=e.hp=100000;e.speed=0;g.enemies.push(e);g.hash.insert(e);return e;
}
test('rank I attacks beyond the orbit, slows its target and accounts for damage',()=>{
  const {N,g}=setup(),e=foe(N,g,220),far=foe(N,g,500);
  assert.ok(g.combat.wispStrike());assert.ok(e.hp<e.maxHp);assert.ok(e.slow>0);
  assert.equal(far.hp,far.maxHp);assert.ok(g.stats.weapons.orbit>0);
  assert.ok(g.combat.effects.active.some(e=>e.kind==='wispStrike'));
});
test('rank improves coverage, while single-target and distributed damage share a budget',()=>{
  const a=setup(8),one=foe(a.N,a.g,210);a.g.combat.wispStrike();
  const b=setup(8),targets=[210,220,230,240].map(x=>foe(b.N,b.g,x));
  b.g.combat.wispStrike();assert.ok(targets.every(e=>e.hp<e.maxHp));
  assert.ok(Math.abs(one.maxHp-one.hp-targets.reduce((sum,e)=>sum+e.maxHp-e.hp,0))<1e-8);
  assert.ok(Number.isFinite(b.g.stats.weapons.orbit)&&b.g.stats.weapons.orbit>0);
});
test('silence, pause, preparation and delayed spawns cannot trigger lunar strikes',()=>{
  const {N,g}=setup(),e=foe(N,g,220);e.spawnDelay=1;assert.equal(g.combat.wispStrike(),false);
  e.spawnDelay=0;g.player.progress.silenceTime=1;assert.equal(g.combat.wispStrike(),false);
  g.player.progress.silenceTime=0;g.state='paused';assert.equal(g.combat.wispStrike(),false);
  g.state='playing';g.cycle.phase='INTERMISSION';assert.equal(g.combat.wispStrike(),false);
  assert.equal(e.hp,e.maxHp);
});
test('the ward consumes one projectile only, cannot replace Aegis and recovers on its own clock',()=>{
  const {g}=setup(),p=g.player,b={x:p.x,y:p.y-12,damage:1};
  assert.ok(g.combat.wispWard(b,p.x-50,p.y-12));assert.ok(g.combat.spellTimers.wispWard>0);
  assert.equal(g.combat.wispWard(b,p.x-50,p.y-12),false);
  g.combat.spellTimers.wispWard=0;p.invulnerable=1;assert.equal(g.combat.wispWard(b,p.x-50,p.y-12),false);
  p.invulnerable=0;p.progress.aegisTime=1;p.progress.aegis=1;assert.equal(g.combat.wispWard(b,p.x-50,p.y-12),false);
  p.progress.aegis=0;assert.ok(g.combat.wispWard(b,p.x-50,p.y-12));
});
test('lunar clocks survive reload and are optional for legacy saves',()=>{
  const {N,g,create}=setup();g.combat.spellTimers.wispStrike=.31;g.combat.spellTimers.wispWard=3;
  g.checkpoint('wave');const restored=create();assert.ok(restored.continueRun());
  assert.equal(restored.combat.spellTimers.wispStrike,.31);assert.equal(restored.combat.spellTimers.wispWard,3);
  const w=N.captureWorld(g);delete w.spellTimers.wispStrike;delete w.spellTimers.wispWard;assert.ok(N.validWorld(w));
  w.spellTimers.wispWard=-1;assert.equal(N.validWorld(w),false);
});
test('extreme ranks retain nearby orbits and bounded effects across graphics settings',()=>{
  let damage;
  for(const quality of ['low','high']){
    const {N,g}=setup(1000);g.quality=quality;g.reducedMotion=quality==='low';
    const e=foe(N,g,210);assert.ok(g.combat.wispStrike());const hit=e.maxHp-e.hp;
    if(damage===undefined)damage=hit;assert.equal(damage,hit);
    assert.ok(N.wispRadius(1000)<=150);assert.ok(N.wispRange(1000)<=420);
    assert.ok(g.combat.effects.active.filter(e=>e.kind==='wispStrike').length<=6);g.draw();
  }
});

test('hostile collision consumes the ward before damage and later projectiles still hurt',()=>{
  const {g}=setup(),p=g.player,hp=p.hp;
  g.combat.enemyShot(p.x-40,p.y-12,p.x,p.y-12,400,10);
  g.combat.update(.1);assert.equal(p.hp,hp);assert.equal(g.combat.hostile.active.length,0);
  assert.ok(g.combat.spellTimers.wispWard>0);
  g.combat.enemyShot(p.x-40,p.y-12,p.x,p.y-12,400,10);
  g.combat.update(.1);assert.ok(p.hp<hp);
});
test('silence freezes the base strike clock rather than queuing an extra attack',()=>{
  const {N,g}=setup(),e=foe(N,g,220);g.player.progress.silenceTime=1;
  g.combat.update(10);assert.equal(e.hp,e.maxHp);assert.equal(g.combat.spellTimers.wispStrike,.65);
  g.player.progress.silenceTime=0;g.combat.update(.1);assert.equal(e.hp,e.maxHp);
});

test('ward repulsion damages and pushes nearby enemies only',()=>{
  const {N,g}=setup(),near=foe(N,g,65),far=foe(N,g,220),p=g.player;
  assert.ok(g.combat.wispWard({x:p.x,y:p.y-12,damage:10},p.x-40,p.y-12));
  assert.ok(near.hp<near.maxHp&&near.knockX>0&&near.lunarMark>0);assert.equal(far.hp,far.maxHp);
  assert.ok(g.combat.effects.active.some(e=>e.kind==='wispPulse'));
  assert.ok(g.combat.effects.active.some(e=>e.kind==='wispWard'));
});
test('lunar visuals survive a saturated cosmetic pool and marks survive snapshots',()=>{
  const {N,g,create}=setup(),e=foe(N,g,220);
  for(let i=0;i<80;i++)g.combat.effect('ring',0,0,0,0,10,'#ffffff',1);
  assert.ok(g.combat.wispStrike());assert.ok(g.combat.effects.active.some(e=>e.kind==='wispStrike'));
  assert.ok(e.lunarMark>0);assert.equal(g.combat.effects.active.length,80);
  g.checkpoint('wave');const restored=create();assert.ok(restored.continueRun());assert.equal(restored.enemies[0].lunarMark,e.lunarMark);
  const w=N.captureWorld(g);w.enemies[0].lunarMark=2;assert.equal(N.validWorld(w),false);
});
test('contact cues stay bounded without dropping actual slows',()=>{
  const {N,g}=setup(64),p=g.player;
  for(let i=0;i<32;i++){const o=N.Orbitals.wispOrigin(p,i,32);foe(N,g,o.x,o.y+12);}
  g.combat.updateWisps();assert.ok(g.enemies.filter(e=>e.lunarMark>0).length>8);
  assert.ok(g.combat.effects.active.filter(e=>e.kind==='wispContact').length<=8);
  for(const quality of ['low','high']){g.quality=quality;g.reducedMotion=quality==='low';g.draw();}
});

test('Lunar Focus requires Moon Wisps, selects cursor target and cycles targets while held',()=>{
 const {N,g}=setup(),p=g.player,a=g.abilities;
 p.weapons.orbit=0;assert.equal(a.select('lunarFocus'),false);p.weapons.orbit=1;
 a.cycle();assert.equal(p.progress.special,'lunarFocus');
 const left=foe(N,g,-150),right=foe(N,g,200);
 g.input.aim={active:true,x:g.width/2+200*g.zoom,y:g.height/2-30*g.zoom};
 assert.ok(a.begin());assert.equal(a.focusTarget,right);a.cycle();assert.equal(a.focusTarget,left);
 a.update(.2);assert.equal(a.focusTarget,left);a.cancel();assert.equal(a.focusTarget,null);
});
test('Lunar Focus changes real origins, fires every wisp at one target, and shares recovery',()=>{
 const {N,g}=setup(4),p=g.player,a=g.abilities,e=foe(N,g,220),other=foe(N,g,110,100);
 g.input.aim={active:true,x:g.width/2+220*g.zoom,y:g.height/2-30*g.zoom};
 assert.ok(a.select('lunarFocus'));const normal=N.Orbitals.wispOrigin(p,0,5);
 assert.ok(a.begin());a.update(1.2);assert.notDeepEqual(N.Orbitals.wispOrigin(p,0,5),normal);
 assert.ok(a.release());assert.equal(g.combat.focusShots.active.length,5);
 assert.ok(g.combat.focusShots.active.every(b=>b.targetId===e.id));assert.equal(e.hp,e.maxHp);
 assert.ok(p.progress.specialRemaining>0);assert.ok(a.select('slash'));assert.equal(a.begin(),false);
 for(let i=0;i<60;i++)g.combat.updateFocusShots(1/60);
 assert.ok(e.hp<e.maxHp);assert.equal(other.hp,other.maxHp);assert.equal(g.combat.focusShots.active.length,0);
});
test('focus projectiles persist across exact snapshots and old arsenal saves load',()=>{
 const {N,g,create}=setup(),e=foe(N,g,220),a=g.abilities;
 a.select('lunarFocus');assert.ok(a.begin());assert.ok(a.release());g.checkpoint('wave');
 const restored=create();assert.ok(restored.continueRun());assert.equal(restored.combat.focusShots.active.length,2);
 assert.equal(restored.player.progress.special,'lunarFocus');
 const w=N.captureWorld(g);w.focusShots[0].targetId=99999;assert.equal(N.validWorld(w),false);
 const checkpoint=g.save.data.checkpoint;delete checkpoint.player.progress.arsenal.lunarFocus;assert.ok(g.save.validCheckpoint(checkpoint));
});
test('empty focus release is free, silence cancels and reduced motion keeps targeting',()=>{
 const {N,g}=setup(),a=g.abilities,p=g.player;
 a.select('lunarFocus');assert.ok(a.begin());assert.equal(a.release(),false);assert.equal(p.progress.specialRemaining,0);
 const e=foe(N,g,220);g.reducedMotion=true;g.shake=0;assert.ok(a.begin());a.update(1.2);assert.equal(a.focusTarget,e);assert.equal(g.shake,0);
 p.progress.silenceTime=1;assert.equal(a.release(),false);assert.equal(g.combat.focusShots.active.length,0);
});

test('Waxing chains only to nearby non-primary enemies and Full Moon splashes',()=>{
 for(const [time,kind] of [[12,'phaseChain'],[24,'phaseFull']]){
  const {N,g}=setup(8);g.time=time;const primary=foe(N,g,200),secondary=foe(N,g,310),near=foe(N,g,260);
  // Fill the four primary slots with nearer enemies so the outer target is a true secondary.
  foe(N,g,195);foe(N,g,190);foe(N,g,185);
  assert.ok(g.combat.wispStrike());assert.ok(primary.hp<primary.maxHp);
  assert.ok(near.hp<near.maxHp);assert.equal(secondary.hp,secondary.maxHp);assert.ok(g.combat.effects.active.some(e=>e.kind===kind));g.draw();
 }
});
test('Waning ward reaches further and slows more than baseline',()=>{
 const {N,g}=setup(8);g.time=36;const p=g.player,e=foe(N,g,N.wispWardRadius(8)*1.15);
 assert.ok(g.combat.wispWard({x:0,y:-12,damage:1},-50,-12));assert.ok(e.hp<e.maxHp);
 assert.ok(e.slow>=1.8);assert.ok(e.knockX>100);
});
test('Cinder Brand explodes on three spaced applications, spreads and survives legacy snapshots',()=>{
 const {N,g}=setup(4);g.player.relics.cinder=true;const e=foe(N,g,210),near=foe(N,g,260);
 assert.equal(g.combat.cinderBrand(e),false);assert.equal(e.cinderBrand,1);
 assert.equal(g.combat.cinderBrand(e),false);assert.equal(e.cinderBrand,1);
 N.tickSpellMarks(e,.3);g.combat.cinderBrand(e);assert.equal(e.cinderBrand,2);
 const world=N.captureWorld(g);assert.ok(N.validWorld(world));world.enemies[0].cinderBrand=4;assert.equal(N.validWorld(world),false);
 N.tickSpellMarks(e,.3);assert.ok(g.combat.cinderBrand(e));assert.equal(e.cinderBrand,0);assert.ok(near.hp<near.maxHp&&near.burn>0);
 assert.ok(g.combat.effects.active.some(e=>e.kind==='cinderNova'));g.draw();
});
test('Cinder Focus full charge detonates and retains its launch phase across saves',()=>{
 const {N,g,create}=setup(8);g.player.relics.cinder=true;g.time=24;const e=foe(N,g,220),near=foe(N,g,275);
 g.abilities.select('lunarFocus');assert.ok(g.abilities.begin());g.abilities.update(1.2);assert.ok(g.abilities.release());
 assert.ok(g.combat.focusShots.active.every(b=>b.phase==='full'&&b.charged));g.checkpoint('wave');
 const restored=create();assert.ok(restored.continueRun());assert.ok(restored.combat.focusShots.active.every(b=>b.phase==='full'));
 g.time=36;for(let i=0;i<100;i++)g.combat.updateFocusShots(1/60);
 assert.ok(e.hp<e.maxHp&&near.hp<near.maxHp);assert.ok(g.combat.effects.active.some(e=>e.kind==='cinderNova'));assert.ok(g.combat.effects.active.some(e=>e.kind==='phaseFull'));g.draw();
});
