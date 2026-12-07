/*
SPDX-License-Identifier: AGPL-3.0-or-later
Copyright (C) 2026 Javanshir Gurbanzade
This file is part of Nocturne. See the distribution's LICENSE and NOTICE files.
*/
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHarness} from './helpers.mjs';
test('hostile projectile identities survive save and restore and old saves default safely',()=>{
 const {N,create}=createHarness(),g=create();g.reset();
 const e=new N.Enemy(g,'cultist',100,0,++g.nextId);g.enemies=[e];
 for(const kind of ['hostile','salvo','soulring','crossfire'])g.combat.enemyShot(100,0,0,0,200,10,e,kind,true);
 assert.deepEqual(Array.from(g.combat.hostile.active,b=>b.vfx),['cultist','salvo','soulring','crossfire']);
 const w=N.captureWorld(g);assert.ok(N.validWorld(w));g.combat.clear();N.restoreWorld(g,w);
 assert.equal(g.combat.hostile.active[0].vfx,'cultist');
 delete w.hostile[0].vfx;assert.ok(N.validWorld(w));g.combat.clear();N.restoreWorld(g,w);assert.equal(g.combat.hostile.active[0].vfx,'hostile');
 w.hostile[0].vfx='invalid';assert.equal(N.validWorld(w),false);
});
test('every hostile projectile remains visible and drawing is pure at maximum density',()=>{
 const {N,create}=createHarness(),g=create();g.reset();g.visible=()=>true;
 for(let i=0;i<180;i++)g.combat.enemyShot(i,0,i+100,0,180,10);
 const before=JSON.stringify(N.captureWorld(g));let outlines=0,depth=0;
 const c=new Proxy({save(){depth++},restore(){depth--},arc(...a){assert.ok(a.every(Number.isFinite));outlines++;}},{get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true)});
 for(const quality of ['low','high'])for(const reducedMotion of [true,false]){g.quality=quality;g.reducedMotion=reducedMotion;outlines=0;N.HostileFX.projectiles(c,g,g.combat.hostile.active);assert.ok(outlines>=180);assert.equal(depth,0);}
 assert.equal(JSON.stringify(N.captureWorld(g)),before);
});
test('hostile cosmetic pool is independent, bounded and cleared on retry',()=>{
 const {create}=createHarness(),g=create();g.reset();for(let i=0;i<80;i++)g.combat.effect('ring',0,0,0,0,10,'#ffffff',1);
 for(let i=0;i<100;i++)g.combat.enemyEffect('shotImpact',0,0,18,.3);
 assert.equal(g.combat.hostileFX.active.length,64);assert.equal(g.combat.effects.active.length,80);g.combat.clear();assert.equal(g.combat.hostileFX.active.length,0);
});

test('all hostile fields and cast effects draw finite geometry without changing combat state',()=>{
 const {N,create}=createHarness(),g=create();g.reset();g.visible=()=>true;
 for(const [kind,options] of [['circle',{meteor:true}],['circle',{vfx:'reaper'}],['circle',{vfx:'volatile'}],['ring',{kind:'ring',inner:80,angle:.5,gap:1}],['seal',{kind:'seal'}]])g.combat.hazard(0,0,140,1,10,.3,options);
 let depth=0;const c=new Proxy({save(){depth++},restore(){depth--}},{get:(o,k)=>k in o?o[k]:(...a)=>{for(const x of a)if(typeof x==='number')assert.ok(Number.isFinite(x),String(k));},set:(o,k,v)=>(o[k]=v,true)});
 for(const age of [.2,.9,1.1])for(const quality of ['low','high'])for(const reducedMotion of [false,true]){
  g.quality=quality;g.reducedMotion=reducedMotion;for(const h of g.combat.hazards.active)h.age=age;
  const before=JSON.stringify(N.captureWorld(g));N.Fields.draw(g,c);N.Fields.foreground(g,c);
  assert.equal(depth,0);assert.equal(JSON.stringify(N.captureWorld(g)),before);
 }
 for(const kind of ['enemySlash','enemyLance','enemyPortal','fieldImpact'])g.combat.enemyEffect(kind,0,0,120,.4,{angle:.5,sweep:1.5,x2:150,y2:20,fieldKind:'ring',inner:60,gap:1,vfx:'ring'});
 for(const e of g.combat.hostileFX.active)assert.ok(N.HostileFX.effect(c,e,g));assert.equal(depth,0);
});
test('hazard impact is emitted once at the real activation boundary and never changes collision geometry',()=>{
 const {N,create}=createHarness(),g=create();g.reset();g.combat.cooldown=99;g.combat.hazard(300,0,60,1,10,.3,{meteor:true});
 const h=g.combat.hazards.active[0];g.combat.update(.9);assert.equal(g.combat.hostileFX.active.length,0);
 g.combat.update(.11);assert.equal(g.combat.hostileFX.active.filter(e=>e.kind==='fieldImpact').length,1);assert.equal(h.radius,60);
 g.combat.update(.05);assert.equal(g.combat.hostileFX.active.filter(e=>e.kind==='fieldImpact').length,1);
});

test('hostile impact timing is robust to a coarse frame and legacy hazard metadata',()=>{
 const {N,create}=createHarness(),g=create();g.reset();g.combat.cooldown=99;
 g.combat.hazard(300,0,60,1,10,.3,{vfx:'reaper'});const w=N.captureWorld(g);
 assert.ok(N.validWorld(w));delete w.hazards[0].vfx;assert.ok(N.validWorld(w));
 g.combat.clear();N.restoreWorld(g,w);assert.equal(g.combat.hazards.active[0].vfx,'curse');
 g.combat.update(1.01);const fx=g.combat.hostileFX.active.find(e=>e.kind==='fieldImpact');assert.ok(fx&&fx.life>.3);
 g.combat.update(.5);assert.equal(g.combat.hostileFX.active.length,0);
});
test('rebase moves hostile beam endpoints, not angular data',()=>{
 const {create}=createHarness(),g=create();g.reset();g.player.x=1000001;g.player.y=1000002;
 const fx=g.combat.enemyEffect('enemyLance',1000010,1000020,12,.4,{x2:1000300,y2:1000400,angle:.5});
 g.rebaseWorld();assert.equal(fx.x,9);assert.equal(fx.y,18);assert.equal(fx.x2,299);assert.equal(fx.y2,398);assert.equal(fx.angle,.5);
});
