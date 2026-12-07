/* SPDX-License-Identifier: AGPL-3.0-or-later
Copyright (C) 2026 Javanshir Gurbanzade. See LICENSE and NOTICE. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHarness} from './helpers.mjs';
test('persistent fields merge close impacts and cap distinct locations',()=>{const {N,create}=createHarness(),g=create();g.reset();g.player.weapons.meteor=4;
  const c=g.combat,a=c.persistentField('crater',0,0,80,2.4,10,4,1);assert.equal(c.persistentField('crater',10,0,80,2.4,15,4,1),a);assert.equal(a.damage,15);
  for(let i=1;i<20;i++)c.persistentField('crater',i*200,0,80,2.4,10,4,1);assert.equal(c.areas.active.filter(a=>a.kind==='crater').length,6);
  const w=N.captureWorld(g);assert.ok(N.validWorld(w));c.clear();N.restoreWorld(g,w);assert.equal(c.areas.active.filter(a=>a.kind==='crater').length,6);
});
test('meteor fragments reach beyond the impact and are bounded',()=>{const {N,create}=createHarness(),g=create();g.reset();g.player.weapons.meteor=4;g.player.critChance=0;
  const e=new N.Enemy(g,'gargoyle',100,0,++g.nextId),f=new N.Enemy(g,'gargoyle',260,0,++g.nextId);for(const t of [e,f]){t.hp=t.maxHp=10000;g.enemies.push(t);g.hash.insert(t);}
  g.combat.meteor();g.combat.updateAreas(.65);assert.ok(f.hp<f.maxHp);assert.ok(f.burn>0);assert.equal(g.combat.effects.active.filter(x=>x.kind==='meteorFragment').length,1);
});
test('lattice damage uses glacier attribution and shared per-target cooldown',()=>{const {N,create}=createHarness(),g=create();g.reset();g.player.weapons.glacier=4;const e=new N.Enemy(g,'gargoyle',100,0,++g.nextId);e.hp=e.maxHp=1000;g.enemies.push(e);g.hash.insert(e);g.combat.persistentField('lattice',60,0,65,2.4,10,4,1);g.combat.persistentField('lattice',140,0,65,2.4,10,4,1);g.combat.updateAreas(.1);assert.equal(e.hp,990);assert.equal(g.stats.weapons.glacier,10);assert.ok(e.crystal>0);});

test('Solar Charge persists and changes only a subsequent advanced meteor',()=>{const {N,create}=createHarness(),g=create();g.reset();const p=g.player;p.weapons.meteor=8;p.relics.sunstone=true;p.critChance=0;const e=new N.Enemy(g,'gargoyle',100,0,++g.nextId);e.hp=e.maxHp=100000;g.enemies=[e];g.hash.insert(e);for(let i=0;i<3;i++){g.combat.meteor();g.combat.updateAreas(.65);g.combat.areas.clear();}assert.equal(g.combat.spellTimers.solarCharge,3);const w=N.captureWorld(g);assert.ok(N.validWorld(w));g.combat.clear();N.restoreWorld(g,w);g.combat.meteor();const a=g.combat.areas.active[0];assert.equal(a.solarCharged,true);assert.equal(a.weight,1.35);assert.equal(g.combat.spellTimers.solarCharge,0);});

test('Briar Network shares one bounded edge plan across rendering and combat',()=>{const {N,create}=createHarness(),g=create();g.reset();g.player.weapons.thorn=4;g.player.relics.thornheart=true;for(let i=0;i<100;i++){const a=g.combat.addArea('thorn',i*3,0,80,0,3.2,10,4,true);a.age=.2;}const links=N.SpellReactions.briarLinks(g.combat.areas.active,g.player);assert.ok(links.size<=12);assert.ok([...links.values()].every(a=>a.length<=2));assert.ok([...links.values()].reduce((n,a)=>n+a.length,0)<=12);const before=JSON.stringify(g.combat.areas.active);N.Fields.draw(g,g.ctx);assert.equal(JSON.stringify(g.combat.areas.active),before);});
