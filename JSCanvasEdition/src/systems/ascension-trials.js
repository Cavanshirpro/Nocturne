/* SPDX-License-Identifier: AGPL-3.0-or-later
Copyright (C) 2026 Javanshir Gurbanzade. See LICENSE and NOTICE. */
(() => {
  'use strict';const N=window.Nocturne,TAU=Math.PI*2;
  const phase=(kind,name,limit,count,extra={})=>Object.freeze({kind,name,limit,count,...extra});
  function phases(n){
    const hold=1.1+Math.min(1.1,n*.07),charge=.4+Math.min(.35,n*.025);
    const list=[phase('seal','Seal Conquest',24+n,2+Math.floor(n/6),{hold}),phase('ritual','Arcane Precision',30+n,2,{charge,spells:['slash','frostfall']})];
    list.push(phase('guard','Aegis Resonance',31+10*Math.floor((n-1)/4),2+Math.floor((n-1)/4)));
    // Static upper bound keeps interrupted saves readable; live goal is snapshotted per attempt.
    list.push(phase('echo','Guardian Echo',1200,64,{charge,spells:n===1?['slash','frostfall']:['slash','frostfall','soulstorm'],benchmark:true}));
    if(n>=8)list.push(phase('seal','Fractured Dominion',30+n,3+Math.floor(n/8),{hold:hold+.3}));
    if(n>=12)list.push(phase('echo','Sovereign Core',24+6*19,6,{charge:.8,spells:['frostfall','soulstorm','slash']}));
    list.push(phase('war','Legion of the Ascendant',180+n*6,3+Math.floor(n/5)));
    return list;
  }
  N.ASCENSION_TRIALS=Object.freeze(Object.fromEntries(N.ASCENSION_TIERS.slice(1).map(t=>{
    const n=t.order,first=n===1,stages=Object.freeze(phases(n)),duration=stages.reduce((s,p)=>s+p.limit,0);
    return [t.trial,Object.freeze({id:t.trial,tierId:t.id,name:first?'First Ember':t.name+' · '+t.power.name,implemented:true,duration,
      distance:0,dashes:0,turns:0,leg:140+n*6,stages,arenaRadius:440,
      warningEvery:first?4:Math.max(2.5,4-n*.1),warningDelay:first?1.2:Math.max(.8,1.25-n*.025),radius:first?50:50+n*2,
      description:stages.map(p=>p.benchmark?p.name+' (5× normal boss attack budget)':p.name+' ('+p.count+' objectives, '+p.limit+'s)').join(' → ')+'. Stay in the arena. Capture seals, aim charged rituals at the marked core, and time Aegis to the pulse. Defeat the Legion and its commander with real spells and three integrity charges. Guardians alternate attacks with exposed counter windows; stay inside the shrinking arena at higher ranks. No XP, gold or loot.'
    })];
  })));
  const angleDelta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
  N.AscensionTrials={
    current(g){return N.ASCENSION_TRIALS[g.player.ascension.pendingTrial?.id]||null;},
    stage(g){const t=g.player.ascension.pendingTrial,c=this.current(g),s=c?.stages[t?.arena?.index];if(!s)return null;
      if(!s.benchmark||!t.benchmark)return s;
      const count=N.AscensionGuardian.counterGoal(c,s,t.benchmark);return {...s,count,limit:30+count*22};
    },
    start(g){
      const p=g.player,s=p.ascension,e=N.Ascension.evaluate(p,g),tier=N.Ascension.next(p),c=tier&&N.ASCENSION_TRIALS[tier.trial];
      if(!c||!N.WaveCycle.preparing(g)||g.state!=='playing'||!e.trialAvailable||s.pendingTrial||p.pendingLevels>0)return false;
      g.combat.clear();g.abilities.cancel();
      s.pendingTrial={id:c.id,benchmark:N.AscensionGuardian.benchmark(g),elapsed:0,distance:0,lastX:p.x,lastY:p.y,warningClock:0,startDashes:g.stats.dashes,turns:0,legX:0,legY:0,lastLegX:0,lastLegY:0};
      if(c.stages.length){s.pendingTrial.arena={x:p.x,y:p.y,index:0,time:0,progress:0,hold:0,armed:false};this.announce(g);}
      else g.ui.banner(c.name.toUpperCase(),'MOVE THROUGH THE WARNINGS · USE VEILSTEP');
      g.checkpoint('intermission');return true;
    },
    announce(g){const phase=this.stage(g);if(phase)g.ui.banner(phase.name.toUpperCase(),this.instruction(g));},
    target(g){
      const a=g.player.ascension.pendingTrial?.arena,s=this.stage(g);if(!a||!s)return null;
      if(s.kind==='war')return null;
      if(s.kind==='echo')return N.AscensionGuardian.state(this.current(g),s,a);
      const angle=(a.index*.85+a.progress*2.4)+Math.PI/4;
      const radius=s.kind==='seal'?180:s.kind==='echo'?220:150;
      return {x:a.x+Math.cos(angle)*radius,y:a.y+Math.sin(angle)*radius,radius:s.kind==='seal'?68:30};
    },
    requiredSpell(g){const a=g.player.ascension.pendingTrial?.arena,s=this.stage(g);return s?.spells?.[a.progress%s.spells.length];},
    pulseAt(a){return (a.firstPulse||4)+a.progress*10;},
    guardTarget(g){const a=g.player.ascension.pendingTrial.arena,angle=a.index*.85+a.progress*2.4;return {x:a.x+Math.cos(angle)*155,y:a.y+Math.sin(angle)*155,radius:80};},
    instruction(g){
      const t=g.player.ascension.pendingTrial,a=t?.arena,s=this.stage(g);
      if(!a||!s)return '';
      if(s.kind==='war')return N.AscensionWar.instruction(g,s,a);
      if(s.kind==='seal')return 'Hold the marked seal · '+a.progress+'/'+s.count+' · '+a.hold.toFixed(1)+'/'+s.hold.toFixed(1)+'s';
      if(s.kind==='guard')return 'Reach the marked moving ward · Aegis (E) in final 1.2s · '+a.progress+'/'+s.count+' · pulse '+Math.max(0,this.pulseAt(a)-a.time).toFixed(1)+'s';
      const boss=s.kind==='echo'?N.AscensionGuardian.state(this.current(g),s,a):null;
      return (s.benchmark?'5× CRUCIBLE · '+(a.progress*boss.volleys)+'/'+t.benchmark.requiredAttacks+' attack budget · ':'')+(boss?(boss.counterReady?'EXPOSED '+boss.until.toFixed(1)+'s':boss.open?'COUNTER SPENT '+boss.until.toFixed(1)+'s':'SHIELDED · '+boss.label+' · '+boss.until.toFixed(1)+'s')+' · ':'')+N.SPECIALS[this.requiredSpell(g)].name+' · charge '+Math.ceil(s.charge*100)+'% · aim at core · '+a.progress+'/'+s.count;
    },
    remaining(g){const a=g.player.ascension.pendingTrial?.arena,s=this.stage(g),c=this.current(g);return a&&s?Math.max(0,s.limit-a.time):Math.max(0,(c?.duration||0)-(g.player.ascension.pendingTrial?.elapsed||0));},
    ritual(g,id,charge,target){
      const t=g.player.ascension.pendingTrial,a=t?.arena,s=this.stage(g),p=g.player;
      if(!a||!s||!['ritual','echo'].includes(s.kind)||a.progress>=s.count||id!==this.requiredSpell(g)||charge+1e-9<s.charge)return false;
      const core=this.target(g);if(s.kind==='echo'&&!core.counterReady){g.ui.toast(core.open?'Counter already used. Wait for the next attack.':'Guardian shielded. Wait for the exposed window.');return false;}
      const dx=core.x-p.x,dy=core.y-p.y,d=Math.hypot(dx,dy),angle=Math.atan2(target.y-p.y,target.x-p.x),rank=p.progress.arsenal[id];
      let hit=false;
      if(id==='slash')hit=d<=170+rank*10+charge*110+core.radius&&Math.abs(angleDelta(Math.atan2(dy,dx),angle))<=Math.PI*(.65+charge*.55)/2+Math.asin(Math.min(1,core.radius/(d||1)));
      else if(id==='frostfall'){const r=Math.min(420,Math.hypot(target.x-p.x,target.y-p.y));hit=Math.hypot(core.x-p.x-Math.cos(angle)*r,core.y-p.y-Math.sin(angle)*r)<=110+rank*8+charge*70+core.radius;}
      else { // Soulstorm is radial: require proximity to its calibrated resonance range.
        hit=d<=240+charge*90;
      }
      if(!hit){g.ui.toast('Ritual missed the core.');return false;}
      if(s.kind==='echo')a.counterCycle=core.cycle;
      a.progress++;g.combat.effect('ring',core.x,core.y,0,0,70,'#e8c6ff',.5);
      g.ui.toast('Core resonance '+a.progress+'/'+s.count);return true;
    },
    shield(g){
      const a=g.player.ascension.pendingTrial?.arena,s=this.stage(g),p=g.player;
      if(!a||s?.kind!=='guard'||a.progress>=s.count)return false;
      const left=this.pulseAt(a)-a.time,ward=this.guardTarget(g);
      if(left>0&&left<=1.2&&Math.hypot(p.x-ward.x,p.y-ward.y)<=ward.radius){a.armed=true;return true;}return false;
    },
    meets(g,t,c){return !!t.benchmark&&t.arena?.index===c.stages.length;},
    finish(g,outcome,reason){
      const p=g.player,s=p.ascension,t=s.pendingTrial,c=this.current(g);if(!t||!c)return false;
      if(!['completed','failed'].includes(outcome)||outcome==='completed'&&(!N.WaveCycle.preparing(g)||g.state!=='playing'||!this.meets(g,t,c)||!N.Ascension.evaluate(p,g,c.tierId).eligible))return false;
      N.AscensionWar.clean(g);s.pendingTrial=null;s.lastTrial={id:c.id,outcome,reason};g.combat.clear();g.abilities.cancel();
      if(outcome==='completed'){if(!s.completedTrials.includes(c.id))s.completedTrials.push(c.id);N.Ascension.advance(p,g,c.tierId);}
      else g.ui.toast(c.name+': '+reason);
      g.checkpoint('intermission');return true;
    },
    nextStage(g,t,c){
      const a=t.arena;a.index++;a.time=0;a.progress=0;a.hold=0;a.armed=false;delete a.attackCycle;delete a.attackStep;delete a.counterCycle;a.firstPulse=this.stage(g)?.kind==='guard'?Math.max(4,g.player.progress.aegisRemaining+1.5):4;t.warningClock=0;g.combat.clear();g.abilities.cancel();
      if(a.index===c.stages.length)return this.finish(g,'completed','All Ascension objectives mastered.');
      if(this.stage(g)?.kind==='war')N.AscensionWar.init(g,a);
      this.announce(g);return true;
    },
    warnings(g,t,c){
      const p=g.player,n=N.ASCENSION_BY_ID[c.tierId].order,sequence=Math.floor(t.elapsed/c.warningEvery);
      if(sequence%3===2)g.combat.hazard(p.x,p.y,135+n*2,c.warningDelay,0,.18,{kind:'ring',inner:65,angle:Math.atan2(p.lastY,p.lastX),gap:1.2});
      else{
        g.combat.hazard(p.x,p.y,c.radius,c.warningDelay,0,.18);
        if(sequence%3===0)g.combat.hazard(p.x+p.lastX*105,p.y+p.lastY*105,c.radius*.85,c.warningDelay+.45,0,.2);
        if(sequence%3===1){const a=Math.atan2(p.lastY,p.lastX)+Math.PI/2,d=c.radius*1.7;for(const side of [-1,1])g.combat.hazard(p.x+Math.cos(a)*d*side,p.y+Math.sin(a)*d*side,c.radius,c.warningDelay,0,.18,{kind:'seal'});}
      }
    },
    update(g,dt){
      const p=g.player,t=p.ascension.pendingTrial,c=this.current(g);if(!t||!c)return;
      t.elapsed=Math.min(c.duration,t.elapsed+dt);t.distance+=Math.hypot(p.x-t.lastX,p.y-t.lastY);t.lastX=p.x;t.lastY=p.y;
      const a=t.arena,s=this.stage(g);
      if(a&&s){
        a.time+=dt;
        if(Math.hypot(p.x-a.x,p.y-a.y)>N.AscensionGuardian.arenaRadius(c,s,a))return this.finish(g,'failed','You left the trial arena.');
        if(a.time>s.limit)return this.finish(g,'failed',s.name+' time limit expired.');
        if(s.kind==='war')N.AscensionWar.update(g,c,s,a,dt);
        if(s.kind==='seal'&&a.progress<s.count){
          const core=this.target(g);
          if(Math.hypot(p.x-core.x,p.y-core.y)<=core.radius-p.radius&&p.dashTimer<=0)a.hold+=dt;else a.hold=0;
          if(a.hold>=s.hold){a.progress++;a.hold=0;g.ui.toast('Seal captured '+a.progress+'/'+s.count);}
        }
        if(s.kind==='guard'&&a.progress<s.count&&a.time>=this.pulseAt(a)){
          const ward=this.guardTarget(g);if(!a.armed||p.progress.aegisTime<=0||Math.hypot(p.x-ward.x,p.y-ward.y)>ward.radius)return this.finish(g,'failed','Aegis pulse was not blocked at the marked ward.');
          a.progress++;a.armed=false;g.combat.effect('ring',ward.x,ward.y,0,0,ward.radius,'#a5e1ff',.5);
        }
      }
      if(!a||s?.kind!=='guard'){
        if(a&&s?.kind==='echo')N.AscensionGuardian.attack(g,c,s,a);
        else {t.warningClock-=dt;if(t.warningClock<=0&&(a||t.elapsed<c.duration-1.5)){this.warnings(g,t,c);t.warningClock=c.warningEvery;}}
        for(const h of g.combat.hazards.active)if(h.age+dt>=h.delay&&h.age<h.delay+h.duration&&N.Fields.contains(h,p)&&p.invulnerable<=0&&(a||p.progress.aegisTime<=0)){
          if(s?.kind==='war'){if(h.damage===0)N.AscensionWar.hit(g);}
          else return this.finish(g,'failed','A warning caught you. Preparation is preserved; try again.');
        }
      }
      g.combat.update(dt,!!a&&s?.kind!=='war');
      if(s?.kind==='war'){
        if(a.integrity<=0)return this.finish(g,'failed','Legion overwhelmed your defenses. Preparation preserved.');
        N.AscensionWar.advance(g,a);
      }
      if(a&&s&&a.progress>=s.count)return this.nextStage(g,t,c);
      if(!a)return this.finish(g,'failed','Trial state missing. Retry the ordeal.');
    },
    draw(g,c){
      const a=g.player.ascension.pendingTrial?.arena,s=this.stage(g),trial=this.current(g);if(!a||!s)return;
      c.save();c.lineWidth=3;c.strokeStyle='#d8bd83';c.setLineDash([9,7]);c.beginPath();c.arc(a.x,a.y,N.AscensionGuardian.arenaRadius(trial,s,a),0,TAU);c.stroke();c.setLineDash([]);
      if(s.kind==='war'){c.restore();return;}
      if(s.kind==='echo'){N.AscensionGuardian.draw(g,c,trial,s,a);c.restore();return;}
      const core=s.kind==='guard'?this.guardTarget(g):this.target(g);
      const color=s.kind==='guard'?'#a5e1ff':s.kind==='seal'?'#e6c98a':'#d8abef';c.strokeStyle=color;c.fillStyle=color+'22';c.beginPath();c.arc(core.x,core.y,core.radius,0,TAU);c.fill();c.stroke();
      if(s.kind==='guard'){const left=this.pulseAt(a)-a.time;c.strokeStyle=left<=1.2?'#ffcc91':'#a5e1ff';c.lineWidth=5;c.beginPath();c.arc(core.x,core.y,core.radius+12,-Math.PI/2,-Math.PI/2+TAU*Math.max(0,Math.min(1,1-left/10)));c.stroke();}
      else {c.beginPath();c.moveTo(core.x,core.y-20);c.lineTo(core.x+16,core.y);c.lineTo(core.x,core.y+20);c.lineTo(core.x-16,core.y);c.closePath();c.stroke();if(s.kind==='seal'){c.lineWidth=5;c.beginPath();c.arc(core.x,core.y,core.radius+8,-Math.PI/2,-Math.PI/2+TAU*Math.min(1,a.hold/s.hold));c.stroke();}}
      c.font='bold 13px Arial';c.textAlign='center';c.fillStyle=color;c.fillText(s.kind==='seal'?'CAPTURE '+(a.progress+1)+'/'+s.count:s.kind==='guard'?'AEGIS PULSE':N.SPECIALS[this.requiredSpell(g)]?.name||'CORE',core.x,core.y-core.radius-15);
      c.restore();
    }
  };
})();
