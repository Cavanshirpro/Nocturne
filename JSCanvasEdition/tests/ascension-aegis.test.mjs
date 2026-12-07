/* SPDX-License-Identifier: AGPL-3.0-or-later
Copyright (C) 2026 Javanshir Gurbanzade. See LICENSE and NOTICE. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHarness} from './helpers.mjs';
function setup(){const h=createHarness(),g=h.create();g.reset();const p=g.player,A=h.N.AscensionTrials;
 p.ascension.pendingTrial={id:'first-ember',arena:{x:0,y:0,index:2,time:0,progress:0,hold:0,armed:false,firstPulse:4},elapsed:0,lastX:p.x,lastY:p.y,distance:0,warningClock:0};
 const a=p.ascension.pendingTrial.arena,w=A.guardTarget(g);return {...h,g,p,A,a,w};
}
test('Aegis timing guide prevents consuming shield before the window or outside the ward',()=>{
 const {g,p,A,a,w}=setup(),q=p.progress;
 p.x=w.x+100;p.y=w.y;assert.equal(A.guardState(g).code,'move');assert.equal(g.abilities.shield(),false);assert.equal(q.aegisRemaining,0);
 p.x=w.x;p.y=w.y;assert.equal(A.guardState(g).code,'wait');assert.equal(g.abilities.shield(),false);assert.equal(q.aegisRemaining,0);
 a.time=2.8;assert.equal(A.guardState(g).canCast,true);assert.equal(g.abilities.shield(),true);assert.equal(a.armed,true);assert.equal(A.guardState(g).code,'armed');
 p.x=w.x+100;assert.equal(A.guardState(g).code,'return');p.x=w.x;assert.equal(A.guardState(g).code,'armed');
});
test('blocked pulse advances to a new stationary ward without reducing the original timing challenge',()=>{
 const {g,p,A,a,w}=setup();p.x=w.x;p.y=w.y;a.time=3.1;assert.ok(g.abilities.shield());a.time=3.99;A.update(g,.02);
 assert.equal(a.progress,1);assert.equal(a.armed,false);assert.equal(A.pulseAt(a),14);assert.notEqual(A.guardTarget(g).x,w.x);assert.equal(A.guardState(g).code,'move');
});
test('guide and Canvas overlay read the same ward, countdown and window without state mutation',()=>{
 const {g,p,A,a,w,context}=setup();p.x=w.x;p.y=w.y;a.time=3.2;const before=JSON.stringify(p.ascension.pendingTrial);
 assert.match(A.instruction(g),/PRESS E NOW/);A.draw(g,context);A.guardForeground(g,context);assert.equal(JSON.stringify(p.ascension.pendingTrial),before);
});
test('ordinary Aegis behavior is unchanged outside guard stage',()=>{const {g,p,A}=setup();p.ascension.pendingTrial=null;assert.equal(A.guardState(g),null);assert.equal(g.abilities.shield(),true);assert.equal(p.progress.aegisRemaining,8);});

test('missed timing, depleted shield and leaving the ward retain distinct failure reasons',()=>{
 for(const [mode,reason] of [['late',/not cast inside/],['expired',/expired/],['outside',/left the ward/]]){
  const {g,p,A,a,w}=setup();p.x=w.x;p.y=w.y;a.time=3.1;
  if(mode!=='late')assert.ok(g.abilities.shield());
  if(mode==='expired')p.progress.aegis=0;
  if(mode==='outside')p.x=w.x+100;
  a.time=3.99;A.update(g,.02);
  assert.equal(p.ascension.lastTrial.outcome,'failed');assert.match(p.ascension.lastTrial.reason,reason);
 }
});
test('Aegis pulse HUD exposes only the valid action and resets outside the stage',()=>{
 const {N,g,p,A,a,w,elements}=setup();g.cycle.phase='INTERMISSION';
 p.x=w.x;p.y=w.y;a.time=3.1;N.WaveUI.update(g);
 assert.equal(elements.get('guard-pulse-action').textContent,'PRESS E NOW');
 assert.equal(elements.get('guard-pulse-hud').hidden,false);
 assert.ok(g.abilities.shield());N.WaveUI.update(g);assert.match(elements.get('guard-pulse-action').textContent,/HOLD POSITION/);
 p.ascension.pendingTrial=null;N.WaveUI.update(g);assert.equal(elements.get('guard-pulse-hud').hidden,true);
});
