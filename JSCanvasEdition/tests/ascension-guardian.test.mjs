/* SPDX-License-Identifier: AGPL-3.0-or-later
Copyright (C) 2026 Javanshir Gurbanzade. See LICENSE and NOTICE. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHarness,clearedGuardian} from './helpers.mjs';

function encounter(order=3,final=false){
  const h=createHarness(),g=h.create(),N=h.N;g.reset();
  const p=g.player;for(let i=1;i<=order;i++)N.Ascension.award(p,N.ASCENSION_TIERS[i].id,'legacy',1);
  p.level=900;for(const id of N.SPELL_IDS){p.weapons[id]=500;p.progress.mastery[id]=100;p.relics[N.WEAPONS[id].relic]=true;}
  p.ascension.progress={completedWaves:499,guardians:499};g.stats.elites=1000;g.wave=500;clearedGuardian(g);
  const A=N.AscensionTrials,B=N.AscensionGuardian;assert.ok(A.start(g));
  const t=p.ascension.pendingTrial,c=A.current(g),a=t.arena;
  // Arrange the preceding stages; the boss still uses the ordinary runtime update.
  while(A.stage(g).kind!=='echo'||final&&A.stage(g).name!=='Sovereign Core'){
    a.progress=A.stage(g).count;t.warningClock=c.warningEvery;g.update(.01);
  }
  const s=A.stage(g);return {...h,g,p,A,B,t,c,a,s};
}
function cast(f,charge=1.2){
  const {g,p,A}=f,core=A.target(g);
  p.x=core.x-100;p.y=core.y;p.progress.specialRemaining=0;
  assert.ok(g.abilities.select(A.requiredSpell(g)));assert.ok(g.abilities.begin());g.abilities.update(charge);
  g.input.aim={active:true,x:(core.x-g.camera.x)*g.zoom+g.width/2,y:(core.y-g.camera.y)*g.zoom+g.height/2};
  assert.ok(g.abilities.release());
}
test('guardian moves during windup and opens only after its warning',()=>{
  const f=encounter(),{B,c,s,a}=f;
  const before=B.state(c,s,a);assert.equal(before.open,false);
  a.time=.7;const during=B.state(c,s,a);assert.equal(during.open,false);assert.ok(Math.hypot(during.x-before.x,during.y-before.y)>10);
  a.time=4;a.attackCycle=0;a.attackStep=B.volleys(c,s);const exposed=B.state(c,s,a);assert.equal(exposed.counterReady,true);
  a.time=5;const stable=B.state(c,s,a);assert.equal(stable.x,exposed.x);assert.equal(stable.y,exposed.y);
});
test('real charged aimed casts cannot break a shield or two layers in one counter window',()=>{
  const f=encounter(),{B,c,s,a,p}=f;
  p.damage=1e90;cast(f);assert.equal(a.progress,0);
  a.time=4;a.attackCycle=0;a.attackStep=B.volleys(c,s);cast(f);assert.equal(a.progress,1);assert.equal(B.state(c,s,a).counterReady,false);
  cast(f);assert.equal(a.progress,1);
  a.time=B.profile(c,s).cycle+4;a.attackCycle=1;a.attackStep=B.volleys(c,s);cast(f);assert.equal(a.progress,2);
  assert.ok(f.N.Ascension.valid(p.ascension));
});
test('guardian telegraph hits stationary player and fails without economy or vitality damage',()=>{
  const f=encounter(),{g,p,a}=f;const gold=p.gold,hp=p.hp,essence=p.progress.essence,remaining=g.cycle.remaining;
  g.input.clear();p.x=a.x;p.y=a.y;p.invulnerable=0;
  g.update(.05);assert.ok(g.combat.hazards.active.length>0);
  for(let i=0;i<120&&p.ascension.pendingTrial;i++)g.update(1/60);
  assert.equal(p.ascension.lastTrial.outcome,'failed');assert.equal(p.gold,gold);assert.equal(p.hp,hp);assert.equal(p.progress.essence,essence);
  assert.equal(g.cycle.remaining,remaining);assert.equal(g.combat.hazards.active.length,0);
});
test('guardian warnings emit once per volley and rank profiles have different patterns',()=>{
  const f=encounter(13,true),{g,B,c,s,a}=f;
  const profile=B.profile(c,s);assert.equal(profile.name,'Sovereign Core');assert.equal(new Set(profile.patterns).size,4);
  B.attack(g,c,s,a);const count=g.combat.hazards.active.length;assert.ok(count>0);
  B.attack(g,c,s,a);assert.equal(g.combat.hazards.active.length,count);
  a.time=1.1;B.attack(g,c,s,a);assert.ok(g.combat.hazards.active.length>count);assert.equal(a.attackStep,2);
  a.time=profile.cycle+.05;B.attack(g,c,s,a);assert.ok(g.combat.hazards.active.length>count);
  assert.equal(a.attackCycle,1);
});
test('Sovereign Core arena contracts gradually and leaving the live boundary fails',()=>{
  const f=encounter(14,true),{g,p,B,c,s,a}=f;
  assert.equal(B.arenaRadius(c,s,a),440);a.time=s.limit*.7;assert.equal(B.arenaRadius(c,s,a),335);
  p.x=a.x+370;p.y=a.y;g.update(.01);assert.equal(p.ascension.lastTrial.outcome,'failed');
});
test('interrupted guardian checkpoint retains rank and clears encounter on reload',()=>{
  const f=encounter(),{g,p,create}=f;g.update(.05);g.checkpoint('intermission');
  const loaded=create();assert.ok(loaded.continueRun());assert.equal(loaded.player.ascension.currentTier,p.ascension.currentTier);
  assert.equal(loaded.player.ascension.pendingTrial,null);assert.equal(loaded.player.ascension.lastTrial.outcome,'interrupted');assert.equal(loaded.combat.hazards.active.length,0);
});

test('even the first promotion has a full guardian crucible and fivefold calibrated attack workload',()=>{
  const f=encounter(0),{N,g,A,B,c,s,a,t,p}=f;
  assert.equal(c.id,'first-ember');assert.equal(c.stages.length,5);assert.equal(B.profile(c,s).name,'Ember Executioner');
  assert.equal(t.benchmark.requiredAttacks,t.benchmark.normalAttacks*5);assert.ok(s.count*B.volleys(c,s)>=t.benchmark.requiredAttacks);
  assert.ok(s.count>=15);assert.equal(B.volleys(c,s),2);assert.ok(N.Ascension.valid(p.ascension));
  a.time=4;cast(f);assert.equal(a.progress,0,'no counter without actual emitted volleys');
});
test('all tier plans have a calibrated mandatory guardian and sufficient time for ritual cooldowns',()=>{
  const f=encounter(0),{N,g,B}=f;
  for(const t of N.ASCENSION_TIERS.slice(1)){
    const c=N.ASCENSION_TRIALS[t.trial],s=c.stages.find(s=>s.benchmark),budget=B.benchmark(g),count=B.counterGoal(c,s,budget);
    assert.ok(s&&count*B.volleys(c,s)>=5*budget.normalAttacks);assert.ok(count>0&&count<=s.count);
    assert.ok(30+count*22<=s.limit);assert.ok(c.stages.some(s=>s.kind==='guard'));
  }
});

test('Guardian Echo rotates Lunar Focus only for builds that can select it',()=>{
 const f=encounter(0),{g,p,A,a}=f;a.progress=2;
 assert.equal(A.requiredSpell(g),'lunarFocus');p.weapons.orbit=0;
 assert.equal(A.requiredSpell(g),'slash');
});
test('Lunar Focus requires a real core lock, sufficient charge and an exposed counter window',()=>{
 const f=encounter(),{g,p,A,B,c,s,a}=f;a.progress=s.spells.indexOf('lunarFocus');
 assert.equal(A.requiredSpell(g),'lunarFocus');
 a.time=4;a.attackCycle=0;a.attackStep=B.volleys(c,s);const core=A.target(g);
 p.x=core.x-100;p.y=core.y;const aim=(x,y)=>g.input.aim={active:true,x:(x-g.camera.x)*g.zoom+g.width/2,y:(y-g.camera.y)*g.zoom+g.height/2};
 assert.ok(g.abilities.select('lunarFocus'));aim(core.x+200,core.y);assert.ok(g.abilities.begin());g.abilities.update(1.2);assert.equal(g.abilities.release(),false);
 const before=a.progress;aim(core.x,core.y);assert.ok(g.abilities.begin());g.abilities.update(.1);assert.ok(g.abilities.release());assert.equal(a.progress,before);
 p.progress.specialRemaining=0;assert.ok(g.abilities.begin());g.abilities.update(1.2);assert.ok(g.abilities.focusTarget?.trialCore);assert.ok(g.abilities.release());
 assert.equal(a.progress,before+1);assert.equal(a.counterCycle,0);assert.ok(g.combat.effects.active.some(e=>e.kind==='trialFocusBolt'));assert.equal(g.combat.focusShots.active.length,0);
 p.progress.specialRemaining=0;assert.ok(g.abilities.begin());g.abilities.update(1.2);assert.ok(g.abilities.release());assert.equal(a.progress,before+1);
});

test('guardian guide uses exact Grimoire spell names and reports selection, charge and exposed window',()=>{
 const f=encounter(),{N,g,p,A,B,c,s,a,elements}=f;
 for(let i=0;i<s.spells.length;i++){a.progress=i;const d=A.echoGuide(g);assert.equal(d.name,N.SPECIALS[s.spells[i]].name);assert.match(A.instruction(g),new RegExp(d.name));N.WaveUI.update(g);assert.equal(elements.get('echo-required-spell').textContent,d.icon+' '+d.name);}
 a.progress=0;a.time=4;a.attackCycle=0;a.attackStep=B.volleys(c,s);g.abilities.select('slash');p.progress.specialRemaining=0;
 assert.equal(A.echoGuide(g).phase,'exposed');assert.equal(A.echoGuide(g).action,'HOLD RIGHT MOUSE');
 assert.ok(g.abilities.begin());g.abilities.update(1.2);assert.equal(A.echoGuide(g).action,'RELEASE NOW');
 a.counterCycle=0;assert.equal(A.echoGuide(g).action,'COUNTER SPENT · WAIT');
});

test('Lunar Focus cannot counter a shielded Guardian or a distant core and does not affect ordinary damage pools',()=>{
 const f=encounter(),{g,p,A,s,a}=f;a.progress=s.spells.indexOf('lunarFocus');const core=A.target(g);
 p.x=core.x-100;p.y=core.y;g.input.aim={active:true,x:(core.x-g.camera.x)*g.zoom+g.width/2,y:(core.y-g.camera.y)*g.zoom+g.height/2};
 const before=a.progress;assert.ok(g.abilities.select('lunarFocus'));assert.ok(g.abilities.begin());g.abilities.update(1.2);assert.ok(g.abilities.release());assert.equal(a.progress,before);assert.equal(g.combat.focusShots.active.length,0);
 p.x=core.x+1000;p.progress.specialRemaining=0;assert.ok(g.abilities.begin());assert.equal(g.abilities.focusTarget,null);assert.equal(g.abilities.release(),false);assert.equal(a.progress,before);
});
