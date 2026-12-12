/* SPDX-License-Identifier: AGPL-3.0-or-later
Copyright (C) 2026 Javanshir Gurbanzade. See LICENSE and NOTICE. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHarness} from './helpers.mjs';
test('meteor cast, impact and evolved shock are distinct gameplay events',()=>{
 const {N,create}=createHarness(),g=create();g.reset();g.player.weapons.meteor=8;g.player.relics.sunstone=true;
 const e=new N.Enemy(g,'gargoyle',100,0,++g.nextId);e.hp=e.maxHp=100000;g.enemies=[e];g.hash.insert(e);
 const cues=[];g.combat.sound=k=>cues.push(k);g.combat.meteor();assert.ok(cues.includes('meteorCast'));assert.ok(!cues.includes('meteor'));
 g.combat.updateAreas(.65);assert.ok(cues.includes('meteor'));assert.ok(!cues.includes('solarShock'));
 g.combat.updateAreas(.15);assert.ok(cues.includes('solarShock'));
});
test('special charge, full charge and release cues occur once per accepted action',()=>{
 const {create}=createHarness(),g=create();g.reset();const a=g.abilities;const cues=[];g.combat.sound=k=>cues.push(k);
 assert.ok(a.select('slash'));assert.ok(a.begin());assert.equal(a.begin(),false);a.update(1.2);a.update(.2);assert.ok(a.release());
 for(const k of ['slashCharge','chargeReady','slashFull'])assert.equal(cues.filter(x=>x===k).length,1,k);
});
test('hostile meteor warning and impact are separate and never repeat during damage ticks',()=>{
 const {create}=createHarness(),g=create();g.reset();g.combat.cooldown=99;const cues=[];g.combat.sound=k=>cues.push(k);
 g.combat.hazard(300,0,60,1,10,.3,{meteor:true});assert.ok(cues.includes('hostileWarn'));g.combat.update(.9);assert.ok(!cues.includes('hostileMeteor'));
 g.combat.update(.11);g.combat.update(.05);assert.equal(cues.filter(x=>x==='hostileMeteor').length,1);
});
test('every guardian attack and special charge has a defined sound recipe',()=>{
 const {N}=createHarness(),s=N.AudioEngine.SOUNDS;
 for(const k of ['Salvo','Meteors','Slash','Aegis','Soulring','Riftstep','Lances','Starfall','Crossfire','Shockwave','Voidseal'])assert.ok(s['boss'+k],k);
 for(const k of Object.keys(N.SPECIALS))assert.ok(s[k+'Charge'],k);
});

test('every evolved spell and named reaction has its own recipe',()=>{
 const {N}=createHarness(),s=N.AudioEngine.SOUNDS;
 for(const id of N.SPELL_IDS)assert.ok(s[id==='orbit'?'cinderHalo':id==='meteor'?'solarShock':id+'Evolved'],id);
 for(const name of N.SpellReactions.names)assert.ok(s['reaction'+name.replaceAll(' ','')],name);
});
