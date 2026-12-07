/* SPDX-License-Identifier: AGPL-3.0-or-later
Copyright (C) 2026 Javanshir Gurbanzade. See LICENSE and NOTICE. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHarness} from './helpers.mjs';
function setup(){const h=createHarness(),g=h.create();g.reset();g.player.critChance=0;g.player.damage=20;g.player.level=20;for(const id of h.N.SPELL_IDS)g.player.weapons[id]=4;return {...h,g};}
function foe(N,g,x=100,type='gargoyle'){const e=new N.Enemy(g,type,x,0,++g.nextId);e.hp=e.maxHp=100000;g.enemies.push(e);g.hash.insert(e);return e;}
test('lunar stacks trigger one bounded Moonburst, without recursive marks',()=>{const {N,g}=setup(),e=foe(N,g),n=foe(N,g,130);for(let i=0;i<3;i++)g.combat.markWisp(e,.8);assert.equal(e.lunarStacks,0);assert.ok(e.hp<e.maxHp&&n.hp<n.maxHp);assert.equal(n.lunarStacks,0);assert.equal(e.reactionGate,.65);assert.equal(g.combat.effects.active.filter(f=>f.kind==='spellReaction').length,1);});
test('reaction ownership, cooldown, expiry and snapshot validation',()=>{const {N,g}=setup(),e=foe(N,g);g.player.relics.conductor=true;
  e.hit(10,false,0,0,'lightning');e.hit(10,false,0,0,'lightning');e.hit(10,false,0,0,'lightning');assert.equal(e.conductiveStacks,0);assert.equal(e.reactionGate,.65);
  const hp=e.hp;assert.equal(N.SpellReactions.proc(g,e,'meteor',1,'test','#fff'),false);assert.equal(e.hp,hp);
  N.SpellReactions.tick(e,1);g.player.weapons.meteor=0;assert.equal(N.SpellReactions.proc(g,e,'meteor',1,'test','#fff'),false);
  e.hit(10,false,0,0,'lance');assert.equal(e.soulScar,3);const w=N.captureWorld(g);assert.ok(N.validWorld(w));w.enemies[0].soulScar=4;assert.equal(N.validWorld(w),false);w.enemies[0].soulScar=3;N.restoreWorld(g,w);assert.equal(g.enemies[0].soulScar,3);N.SpellReactions.tick(g.enemies[0],4);assert.equal(g.enemies[0].soulScar,0);
});
test('secondary damage never triggers status or a recursive reaction',()=>{const {N,g}=setup(),e=foe(N,g);e.hit(10,false,0,0,'cannon',true);assert.equal(e.armorFracture,0);e.hit(10,false,0,0,'cannon');assert.equal(e.armorFracture,3);});

test('Cinder Halo does not create its own prerequisite lunar mark',()=>{const {N,g}=setup(),e=foe(N,g,240);g.player.relics.cinder=true;g.combat.cinderHalo();assert.equal(e.lunarStacks,0);assert.equal(e.reactionGate,0);e.burn=0;g.combat.markWisp(e,.8);assert.equal(e.lunarStacks,1);g.combat.cinderHalo();assert.equal(e.lunarStacks,0);assert.equal(e.reactionGate,.65);});

test('all seven cross-spell reactions use real damage and report the casting source',()=>{const {N,g}=setup();g.player.relics.iceheart=true;g.player.relics.bloodruby=true;
  const pairs=[['orbit','meteor','Searing Moon',e=>g.combat.markWisp(e,.8)],['glacier','lightning','Cryo-Conduction',e=>e.hit(5,false,0,0,'glacier')],['rift','meteor','Singularity Impact',e=>e.hit(5,false,0,0,'rift')],['rift','thorn','Briar Lock',e=>e.hit(5,false,0,0,'rift')],['glacier','cannon','Icebreaker',e=>e.hit(5,false,0,0,'glacier')],['lance','bolt','Soul Fracture',e=>e.hit(5,false,0,0,'lance')],['nova','burst','Frozen Barrage',e=>{e.hit(5,false,0,0,'nova');e.frozen=.5;}]];
  for(const [first,second,name,prime] of pairs){const e=foe(N,g,100+g.nextId*300);prime(e);const before=g.stats.weapons[second]||0;e.hit(5,false,0,0,second);assert.ok(g.stats.reactions[name]>0,name);assert.ok(g.stats.weapons[second]-before>5,name);assert.equal(e.reactionGate,.65,name);}
});
test('moon phases are deterministic, unlocked by rank or mastery and bounded',()=>{const {N,g}=setup(),p=g.player;p.weapons.orbit=8;g.time=12;assert.equal(N.moonPhase(p).name,'Waxing Moon');g.time=24;assert.equal(N.moonPhase(p).power,1.18);g.time=36;assert.equal(N.moonPhase(p).ward,.85);g.time=48;assert.equal(N.moonPhase(p).name,'New Moon');p.weapons.orbit=1;g.time=24;assert.equal(N.moonPhase(p).name,'New Moon');});
