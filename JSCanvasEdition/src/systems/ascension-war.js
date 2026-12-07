/* SPDX-License-Identifier: AGPL-3.0-or-later
Copyright (C) 2026 Javanshir Gurbanzade. See LICENSE and NOTICE. */
(() => {
  'use strict';const N=window.Nocturne;
  // Trial-only enemies use the real combat pipeline, never its reward path.
  N.AscensionWar={
    active(g){return !!g.player?.ascension?.pendingTrial?.arena&&N.AscensionTrials.stage(g)?.kind==='war';},
    init(g,a){a.integrity=3;a.spawned=false;},
    clean(g){g.enemies=g.enemies.filter(e=>!e.trialEnemy);g.hash.clear();},
    spawn(g,c,s,a){
      const n=N.ASCENSION_BY_ID[c.tierId].order,final=a.progress===s.count-1;
      const build=N.Difficulty.boss(g),base=N.FinalGuardian.health(build);
      const count=2+Math.floor(n/5),types=['hound','cultist','reaper','gargoyle','wraith'];
      const entries=Array.from({length:count},(_,i)=>({type:types[(a.progress*2+i)%types.length],hp:base*.7/((s.count-1)*count)}));
      if(final)entries.push({type:'warden',hp:base*1.1});
      const level=Math.min(120,Math.max(1,build.effectiveLevel));
      for(const [i,spec] of entries.entries()){
        const angle=i/entries.length*Math.PI*2+a.progress*1.33;
        const e=new N.Enemy(g,spec.type,a.x+Math.cos(angle)*290,a.y+Math.sin(angle)*290,++g.nextId,false,{level,tier:spec.type==='warden'?'warden':'veteran',trait:'none'});
        e.trialEnemy=true;if(spec.type==='warden'){e.trialCommander=true;e.trialPhase=0;e.trialBarrier=false;e.trialClock=2.4;}e.maxHp=e.hp=Math.max(1,Math.min(1e150,spec.hp));e.damage=1;e.xp=e.gold=0;e.spawnDelay=1.2;e.attackTimer=1.5+i*.36;g.enemies.push(e);
      }
      a.spawned=true;g.ui.banner(final?'LEGION COMMANDER':'LEGION ASSAULT '+(a.progress+1),'DEFEAT EVERY ENEMY · '+a.integrity+' INTEGRITY');
    },
    threshold(e){return e.trialPhase===0?.7:e.trialPhase===1?.35:0;},
    mitigate(e,damage){
      if(!e.trialCommander)return damage;
      if(e.trialBarrier)return 0;
      const floor=e.maxHp*this.threshold(e);
      return Math.min(damage,Math.max(0,e.hp-floor));
    },
    commander(g,c,a,e,dt){
      const n=N.ASCENSION_BY_ID[c.tierId].order;
      if(e.trialPhase<2&&e.hp<=e.maxHp*(this.threshold(e)+1e-10)){
        e.trialPhase++;e.trialBarrier=true;e.trialClock=1.5;
        const count=2+Math.floor(n/6),types=e.trialPhase===1?['hound','cultist']:['reaper','wraith'];
        for(let i=0;i<count;i++){
          const angle=e.trialPhase*1.9+i*Math.PI*2/count;
          const minion=new N.Enemy(g,types[i%types.length],a.x+Math.cos(angle)*305,a.y+Math.sin(angle)*305,++g.nextId,false,{level:e.level,tier:'veteran',trait:'none'});
          minion.trialEnemy=true;minion.trialReinforcement=true;minion.maxHp=minion.hp=Math.max(1,e.maxHp*.16/count);minion.damage=1;minion.gold=minion.xp=0;minion.spawnDelay=1.1;g.enemies.push(minion);
        }
        g.ui.banner(e.trialPhase===1?'COMMANDER · BLOOD WARD':'COMMANDER · LAST STAND','DESTROY REINFORCEMENTS TO BREAK THE WARD');
      }
      if(e.trialBarrier&&!g.enemies.some(m=>m.alive&&m.trialReinforcement)){e.trialBarrier=false;g.ui.toast('COMMANDER WARD BROKEN');}
      if(e.trialPhase>0){
        e.trialClock-=dt;
        if(e.trialClock<=0){
          const p=g.player;e.trialClock=e.trialPhase===2?2.15:3;
          if(e.trialPhase===1)g.combat.hazard(p.x+p.lastX*55,p.y+p.lastY*55,82,1.1,1,.24);
          else g.combat.hazard(a.x,a.y,c.arenaRadius,1.1,1,.24,{kind:'ring',inner:205,angle:Math.atan2(p.y-a.y,p.x-a.x)+.9,gap:1.3});
        }
      }
    },
    hit(g){
      if(!this.active(g))return false;
      const p=g.player,a=p.ascension.pendingTrial.arena;
      if(p.invulnerable>0||a.integrity<=0)return true;
      if(p.progress.aegisTime>0&&p.progress.aegis>0){p.progress.aegis=0;p.progress.aegisTime=0;p.invulnerable=.4;g.ui.toast('LEGION · AEGIS BLOCK');return true;}
      a.integrity=Math.max(0,a.integrity-1);p.invulnerable=.85;g.hurtFlash=.25;g.shake=Math.max(g.shake,4);g.combat.sound('hurt');g.ui.toast('LEGION INTEGRITY '+a.integrity+'/3');return true;
    },
    update(g,c,s,a,dt){
      if(!a.spawned){this.spawn(g,c,s,a);return;}
      for(const e of g.enemies)if(e.trialEnemy&&e.alive){
        if(e.trialCommander)this.commander(g,c,a,e,dt);
        e.update(dt);
        const dx=e.x-a.x,dy=e.y-a.y,d=Math.hypot(dx,dy),r=c.arenaRadius-e.radius;
        if(d>r){e.x=a.x+dx*r/d;e.y=a.y+dy*r/d;e.charge=0;e.knockX=e.knockY=0;}
      }
      g.hash.clear();for(const e of g.enemies)if(e.trialEnemy&&e.alive&&e.spawnDelay<=0)g.hash.insert(e);
    },
    advance(g,a){
      g.enemies=g.enemies.filter(e=>!e.trialEnemy||e.alive);
      if(a.spawned&&!g.enemies.some(e=>e.trialEnemy&&e.alive)){a.progress++;a.spawned=false;g.combat.clear();g.hash.clear();}
    },
    instruction(g,s,a){
      const live=g.enemies.filter(e=>e.trialEnemy&&e.alive),boss=live.find(e=>e.boss);
      return 'LEGION '+Math.min(s.count,a.progress+1)+'/'+s.count+' · '+live.length+' enemies · INTEGRITY '+a.integrity+'/3'+(boss?' · COMMANDER '+Math.ceil(100*boss.hp/boss.maxHp)+'% · PHASE '+(boss.trialPhase+1)+(boss.trialBarrier?' · WARD ACTIVE':''):'');
    }
  };
})();
