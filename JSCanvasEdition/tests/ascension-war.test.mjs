/* SPDX-License-Identifier: AGPL-3.0-or-later
Copyright (C) 2026 Javanshir Gurbanzade. See LICENSE and NOTICE. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHarness,clearedGuardian} from './helpers.mjs';

function ready(){
  const h=createHarness(),g=h.create(),N=h.N;g.reset();g.wave=3;g.player.level=10;g.player.weapons.bolt=g.player.weapons.orbit=4;g.player.ascension.progress={completedWaves:2,guardians:2};clearedGuardian(g);
  const A=N.AscensionTrials;assert.ok(A.start(g));const t=g.player.ascension.pendingTrial,c=A.current(g);
  while(A.stage(g).kind!=='war')A.nextStage(g,t,c);
  return {...h,g,A,t,c,a:t.arena,s:A.stage(g)};
}
test('first rank includes real enemy waves, adaptive health and a commander; no wave rewards',()=>{
  const {N,g,A,a,s}=ready(),p=g.player,stats=JSON.stringify(g.stats),gold=p.gold,xp=p.xp,kills=p.kills,waveKills=g.waveKills,bosses=g.save.data.profile.bosses,essence=p.progress.essence;
  const normal=N.FinalGuardian.health(N.Difficulty.boss(g));let commander=false,total=0;
  for(let i=0;i<s.count;i++){
    g.update(.01);assert.ok(g.enemies.length>=2);
    for(const e of g.enemies){assert.ok(e.trialEnemy);total+=e.maxHp;if(e.boss){commander=true;assert.ok(e.maxHp>=normal);}e.spawnDelay=0;e.hit(1e150,false,0,0,'bolt');}
    g.update(.01);
  }
  assert.ok(commander);assert.ok(total>=normal*1.8);assert.equal(p.ascension.currentTier,'e-plus');assert.equal(p.gold,gold);assert.equal(p.xp,xp);assert.equal(p.kills,kills);assert.equal(g.waveKills,waveKills);assert.equal(g.save.data.profile.bosses,bosses);assert.equal(p.progress.essence,essence);assert.equal(JSON.stringify(g.stats),stats);assert.equal(g.loot.length,0);assert.equal(g.enemies.length,0);
});
test('real automatic spells target and damage Legion enemies',()=>{
  const {g,a}=ready();g.update(.01);const e=g.enemies[0];e.spawnDelay=0;e.x=g.player.x+180;e.y=g.player.y;e.speed=0;e.maxHp=e.hp=10000;
  for(const other of g.enemies.slice(1))other.spawnDelay=100;
  for(let i=0;i<100;i++){g.combat.hazards.clear();g.update(1/60);}
  assert.ok(e.hp<e.maxHp);assert.ok(g.player.ascension.pendingTrial);assert.equal(a.integrity,3);
});
test('Legion integrity is isolated from vitality and failure clears enemies and pools',()=>{
  const {g,a}=ready(),p=g.player,hp=p.hp,remaining=g.cycle.remaining;
  g.update(.01);assert.equal(a.integrity,3);
  p.invulnerable=0;p.hurt(1000);assert.equal(a.integrity,2);assert.equal(p.hp,hp);
  p.hurt(1000);assert.equal(a.integrity,2);
  for(let i=0;i<2;i++){p.invulnerable=0;p.hurt(1000);}
  g.update(.01);assert.equal(p.ascension.lastTrial.outcome,'failed');assert.equal(p.hp,hp);assert.equal(g.enemies.length,0);assert.equal(g.combat.hostile.active.length,0);assert.equal(g.cycle.remaining,remaining);
});
test('Legion Aegis absorbs one strike without consuming integrity; reload removes trial population',()=>{
  const {g,a,create}=ready(),p=g.player;g.update(.01);assert.ok(g.abilities.shield());p.invulnerable=0;p.hurt(1000);assert.equal(a.integrity,3);assert.equal(p.progress.aegisTime,0);
  g.checkpoint('intermission');const loaded=create();assert.ok(loaded.continueRun());assert.equal(loaded.player.ascension.lastTrial.outcome,'interrupted');assert.equal(loaded.enemies.length,0);assert.equal(loaded.combat.hazards.active.length,0);assert.equal(loaded.player.ascension.currentTier,'e-minus');
});
