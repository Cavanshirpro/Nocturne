/*
SPDX-License-Identifier: AGPL-3.0-or-later
Copyright (C) 2026 Javanshir Gurbanzade
This file is part of Nocturne. See the distribution's LICENSE and NOTICE files.
*/
/* Directed, charged specials and the temporary Demon Witch form. */
(() => {
  'use strict';
  const N=window.Nocturne;
  N.SPECIALS=Object.freeze({
    slash:{name:'Ult Slash',icon:'☽',unlock:1,cooldown:8,color:'#f3dcc4',text:'Sweep a directed arc. Hold right mouse up to 1.2s for more reach, angle and damage. Full charge adds a narrow soul slash; marked targets enable a finisher.'},
    frostfall:{name:'Winter Dominion',icon:'❅',unlock:8,cooldown:12,color:'#bce7ef',text:'Aim a frost detonation up to 420 units away. Charge enlarges the blast and freeze; full charge fractures the area with a second frost pulse.'},
    soulstorm:{name:'Soulstorm',icon:'✹',unlock:16,cooldown:14,color:'#ebafce',text:'Release piercing soul lances in every direction. Charge increases their count and power.'},
    lunarFocus:{name:'Lunar Focus',icon:'☾',unlock:1,cooldown:9,color:'#c9b8f5',text:'Requires Moon Wisps. Hold RMB to lock a foe under the cursor; move the cursor or press Z while holding to retarget. All Wisps form a crescent and fire homing lunar bolts on release. Charge for 1.2s for maximum power. Cinder Halo adds ignition, a fire volley and a full-charge area detonation. Lunar phases change the final impact. Shares ritual recovery.'}
  });
  N.canSelectSpecial=(p,id)=>!!N.SPECIALS[id]&&p.level>=N.SPECIALS[id].unlock&&(id!=='lunarFocus'||p.weapons.orbit>0);
  N.lunarFocusRange=p=>Math.min(720,440+24*Math.sqrt(Math.max(1,p.weapons.orbit)));
  N.lunarFocusPower=(p,charge)=>((2.6+.35*p.weapons.orbit)*N.wispPower(p.weapons.orbit)+.45*(p.progress.arsenal.lunarFocus||1))*(.65+1.85*charge)*(N.moonPhasesUnlocked(p)?N.moonPhase(p).focus:1);
  N.lunarFocusCooldown=p=>Math.max(4,9/(1+.06*((p.progress.arsenal.lunarFocus||1)-1)+.1*Math.log2(Math.max(1,p.weapons.orbit))));
  N.mergeProgression=p=>{
    const defaults=N.newProgression(p),old=p.progress||{};
    p.progress={...defaults,...old,talents:{...defaults.talents,...old.talents},mastery:{...defaults.mastery,...old.mastery},arsenal:{...defaults.arsenal,...old.arsenal}};
    p.progress.equipped=N.SPELL_IDS.filter(id=>p.weapons[id]>0);
    if(!N.canSelectSpecial(p,p.progress.special))p.progress.special='slash';
  };
  class Abilities {
    constructor(game){this.game=game;this.charging=false;this.charge=0;this.focusTarget=null;this.focusAim=null;this.focusManual=false;}
    aim(){const g=this.game,p=g.player,a=g.input.aim;return a?.active?{x:g.camera.x+(a.x-g.width/2)/g.zoom,y:g.camera.y+(a.y-g.height/2)/g.zoom}:{x:p.x+p.lastX*240,y:p.y+p.lastY*240};}
    focusing(){return this.charging&&this.game.player.progress.special==='lunarFocus';}
    focusAllowed(){const g=this.game;return N.canSelectSpecial(g.player,'lunarFocus')&&(!N.WaveCycle.preparing(g)||N.AscensionWar.active(g)||N.AscensionTrials.stage(g)?.kind==='echo');}
    focusValid(e){const g=this.game,p=g.player;return !!e&&e.alive&&e.spawnDelay<=0&&N.dist2(p,e)<=N.lunarFocusRange(p)**2&&g.visible(e.x,e.y,40);}
    focusCandidates(){
      const g=this.game,p=g.player,a=this.aim(),mouse=g.input.aim?.active;
      if(N.AscensionTrials.stage(g)?.kind==='echo'){const core=N.AscensionTrials.focusLock(g,a);return core?[{e:core,score:0}]:[];}
      const score=e=>mouse?Math.max(0,Math.hypot(e.x-a.x,e.y-30*Math.min(2,e.scale||1)-a.y)-e.radius*.55)+Math.hypot(e.x-p.x,e.y-p.y)*.035:Math.hypot(e.x-p.x,e.y-p.y);
      return g.enemies.filter(e=>this.focusValid(e)).map(e=>({e,score:score(e)})).sort((a,b)=>a.score-b.score||a.e.id-b.e.id);
    }
    refreshFocus(force=false){
      const a=this.game.input.aim?.active?{...this.game.input.aim}:this.aim(),moved=!this.focusAim||Math.hypot(a.x-this.focusAim.x,a.y-this.focusAim.y)>18;
      if(moved){this.focusAim=a;this.focusManual=false;}
      const candidates=this.focusCandidates(),best=candidates[0],old=candidates.find(c=>c.e===this.focusTarget);
      if(N.AscensionTrials.stage(this.game)?.kind==='echo'){this.focusTarget=best?.e||null;return this.focusTarget;}
      if(!old||force||!this.focusManual&&moved&&best&&best.score+18<old.score)this.focusTarget=best?.e||null;
      return this.focusTarget;
    }
    begin(){
      const g=this.game,p=g.player,q=p.progress;
      if(g.state!=='playing'||q.silenceTime>0||q.specialRemaining>0||this.charging||!N.canSelectSpecial(p,q.special))return false;
      if(q.special==='lunarFocus'&&(!this.focusAllowed()||g.combat.focusShots.active.length))return false;
      this.charging=true;this.charge=0;
      g.combat.sound(q.special+'Charge',p.x);
      if(this.focusing()){this.refreshFocus(true);if(this.focusTarget)g.combat.sound('focusLock',this.focusTarget.x);}
      return true;
    }
    cancel(){this.charging=false;this.charge=0;this.focusTarget=null;this.focusAim=null;this.focusManual=false;}
    cycle(){
      const p=this.game.player;if(this.game.state!=='playing')return;
      if(this.focusing()){
        const candidates=this.focusCandidates();if(!candidates.length)return;
        this.focusTarget=candidates[(candidates.findIndex(c=>c.e===this.focusTarget)+1)%candidates.length].e;
        this.focusManual=true;this.focusAim=this.game.input.aim?.active?{...this.game.input.aim}:this.aim();this.game.combat.sound('focusLock',this.focusTarget.x);return;
      }
      const ids=Object.keys(N.SPECIALS).filter(id=>N.canSelectSpecial(p,id));p.progress.special=ids[(ids.indexOf(p.progress.special)+1)%ids.length];this.cancel();this.game.ui.toast(N.SPECIALS[p.progress.special].name);
    }
    select(id){const p=this.game.player;if(!N.canSelectSpecial(p,id))return false;p.progress.special=id;this.cancel();return true;}
    release(){
      const g=this.game,p=g.player,q=p.progress;if(!this.charging)return false;
      if(this.focusing())return this.releaseFocus();
      const charge=N.clamp(this.charge/1.2,0,1);this.cancel();if(g.state!=='playing'||q.silenceTime>0||q.specialRemaining>0)return false;
      const id=q.special,rank=q.arsenal[id],target=this.aim(),angle=Math.atan2(target.y-p.y,target.x-p.x),weight=1+charge*1.5,reach=170+rank*10+charge*110;
      q.specialRemaining=N.SPECIALS[id].cooldown/(1+.06*(rank-1));p.cast(target);g.shake=Math.max(g.shake,3+charge*3);
      if(id==='slash'){
        const sweep=Math.PI*(.65+charge*.55);
        g.combat.effect('slash',p.x,p.y,angle,sweep,reach,'#f6d4cf',.38);
        for(const e of g.enemies){if(!e.alive||e.spawnDelay>0||N.dist2(e,p)>(reach+e.radius)**2)continue;const a=Math.atan2(e.y-p.y,e.x-p.x),delta=Math.atan2(Math.sin(a-angle),Math.cos(a-angle));if(Math.abs(delta)<=sweep/2+Math.asin(Math.min(1,e.radius/(Math.hypot(e.x-p.x,e.y-p.y)||1)))){g.combat.spellHit(e,(3.6+.4*rank)*weight,'slash');if(charge>=.95&&e.alive&&Math.abs(delta)<=sweep*.22)e.hit(p.damage*(.8+.12*rank),false,0,0,'slash',true);}}
        if(charge>=.95)g.combat.effect('slash',p.x,p.y,angle,sweep*.44,reach,'#b9a8f0',.23);
      }else if(id==='frostfall'){
        const d=Math.hypot(target.x-p.x,target.y-p.y)||1,range=Math.min(d,420),x=p.x+Math.cos(angle)*range,y=p.y+Math.sin(angle)*range,r=110+rank*8+charge*70;
        g.combat.effect('ring',x,y,0,0,r,'#bce7ef',.65);g.combat.burst(x,y,28,'#d2f1ff','frost');if(charge>=.95)g.combat.effect('solarShock',x,y,0,0,r*.55,'#c0f0ff',.55);
        for(const e of g.enemies)if(e.alive&&e.spawnDelay<=0&&(e.x-x)**2+(e.y-y)**2<(r+e.radius)**2){g.combat.spellHit(e,(2.2+.3*rank)*weight,'frostfall');e.slow=3;e.frozen=e.boss?.15:1+charge;if(charge>=.95&&e.alive&&(e.x-x)**2+(e.y-y)**2<(r*.55+e.radius)**2)e.hit(p.damage*(.65+.08*rank),false,0,0,'frostfall',true);}
      }else{
        g.combat.launchVolley({angle,count:12+rank*2+Math.floor(charge*8),span:Math.PI*2,damage:(1.3+.2*rank)*weight,speed:p.projectileSpeed*.85,range:510+rank*12,pierce:2+rank,source:'soulstorm',color:'#e6afd3',closed:true});
        g.combat.effect('ring',p.x,p.y,0,0,150,'#e6afd3',.5);
      }
      N.AscensionTrials.ritual(g,id,charge,target);N.AscensionPower.ritual(g);g.stats.specials=(g.stats.specials||0)+1;g.combat.sound(charge>=.95?id+'Full':id);return true;
    }
    releaseFocus(){
      const g=this.game,p=g.player,q=p.progress,charge=N.clamp(this.charge/1.2,0,1);
      if(g.state!=='playing'||q.silenceTime>0||q.specialRemaining>0||!this.focusAllowed()){this.cancel();return false;}
      const target=this.refreshFocus();if(!target){this.cancel();g.ui.toast(N.AscensionTrials.stage(g)?.kind==='echo'?'Lunar Focus · aim at the core within range':'LUNAR FOCUS · NO TARGET');return false;}
      if(target.trialCore){
        const aim=this.aim(),accepted=N.AscensionTrials.ritual(g,'lunarFocus',charge,aim);
        if(accepted)g.combat.trialFocusVolley(target,charge);
        this.cancel();q.specialRemaining=N.lunarFocusCooldown(p);p.cast(aim);N.AscensionPower.ritual(g);g.stats.specials=(g.stats.specials||0)+1;g.combat.sound(charge>=.95?'focusFull':'focusRelease',p.x);return true;
      }
      const launched=g.combat.launchFocus(target,charge);
      this.cancel();if(!launched)return false;
      q.specialRemaining=N.lunarFocusCooldown(p);p.cast(target);if(!g.reducedMotion)g.shake=Math.max(g.shake,5+charge*6);
      N.AscensionPower.ritual(g);g.stats.specials=(g.stats.specials||0)+1;g.combat.sound(charge>=.95?'focusFull':'focusRelease',p.x);return true;
    }
    shield(){
      const g=this.game,p=g.player,q=p.progress;
      if(g.state!=='playing')return false;
      const guard=N.AscensionTrials.guardState(g);if(guard&&!guard.canCast){if(guard.code!=='armed')g.ui.toast(guard.hint);return false;}
      if(q.aegisRemaining>0||q.aegisTime>0)return false;
      q.aegis=q.aegisMax=(p.maxHp*.75+p.level*2)*(N.AscensionPower.order(p)>=9?1.2:1);N.AscensionPower.shield(p);q.aegisTime=2.5;q.aegisRemaining=8;
      N.AscensionTrials.shield(g);p.cast();g.stats.shields=(g.stats.shields||0)+1;g.combat.effect('ring',p.x,p.y-20,0,0,58,'#a5e1ff',.35);g.combat.sound('aegis');return true;
    }
    jewel(value=34){
      if(!Number.isFinite(value)||value<=0)return;
      const q=this.game.player.progress;q.essence=Math.min(Number.MAX_SAFE_INTEGER,q.essence+value);
    }
    preview(){
      const charges=Math.floor(this.game.player.progress.essence/100),bonus=charges>0?Math.log2(charges):0;
      return {charges,cost:charges*100,duration:12+8*Math.max(0,charges-1),power:(1.8+.3*bonus)*(N.AscensionPower.order(this.game.player)>=9?1.15:1),speed:1.45+.1*bonus};
    }
    transform(){
      const g=this.game,p=g.player,q=p.progress,boost=this.preview();
      if(g.state!=='playing'||p.ascension.pendingTrial?.arena||q.demonTime>0||boost.charges<1)return false;
      q.essence-=boost.cost;q.demonTime=q.demonDuration=boost.duration;q.demonPower=boost.power;q.demonSpeed=boost.speed;
      p.cast();g.stats.transformations=(g.stats.transformations||0)+1;
      g.ui.banner('DEMON WITCH',boost.charges+' ESSENCE CHARGE'+(boost.charges===1?'':'S')+' · '+N.fmt(boost.duration)+' SECONDS');
      g.combat.effect('ring',p.x,p.y,0,0,360,'#e9a0c9',.8);g.combat.sound('transform');return true;
    }
    update(dt){
      const q=this.game.player.progress;q.specialRemaining=Math.max(0,q.specialRemaining-dt*N.AscensionPower.profile(this.game.player).recovery);
      q.silenceTime=Math.max(0,(q.silenceTime||0)-dt);q.silenceGrace=Math.max(0,(q.silenceGrace||0)-dt);
      if(this.charging){
        if(this.focusing()&&(!this.focusAllowed()||q.silenceTime>0)){this.cancel();}
        else {const previous=this.charge;this.charge=Math.min(1.2,this.charge+dt);if(previous<1.14&&this.charge>=1.14)this.game.combat.sound('chargeReady');if(this.focusing()){
          const old=this.focusTarget;this.refreshFocus();const g=this.game;
          if(this.focusTarget&&!g.reducedMotion)g.shake=Math.max(g.shake,.7+this.charge*1.7);
          if(this.focusTarget&&old?.id!==this.focusTarget.id)g.combat.sound('focusLock',this.focusTarget.x);
        }}
      }
      q.demonTime=Math.max(0,q.demonTime-dt);
      q.aegisRemaining=Math.max(0,q.aegisRemaining-dt*(1+N.AscensionPower.order(this.game.player)*.02));q.aegisTime=Math.max(0,q.aegisTime-dt);if(q.aegisTime===0)q.aegis=0;
    }
    draw(c){const g=this.game,p=g.player,q=p.progress;if(g.state!=='playing'&&g.state!=='paused')return;
      if(q.silenceTime>0){c.save();c.textAlign='center';c.font='bold 12px Arial';c.fillStyle='#ead7ff';c.strokeStyle='#131b22';c.lineWidth=3;const text='SEALED '+q.silenceTime.toFixed(1)+'s · DASH / AEGIS';c.strokeText(text,p.x,p.y-120);c.fillText(text,p.x,p.y-120);c.restore();}
      if(q.aegisTime>0&&q.aegis>0){c.save();c.strokeStyle='#acddff';c.fillStyle='#8ed2ff14';c.lineWidth=2;c.beginPath();c.ellipse(p.x,p.y-40,42,67,0,0,Math.PI*2);c.fill();c.stroke();c.restore();}
      if(q.demonTime>0){c.save();c.strokeStyle='#e5a6ce66';c.lineWidth=1.5;c.setLineDash([6,12]);c.beginPath();c.ellipse(p.x,p.y,360,280,0,0,Math.PI*2);c.stroke();c.restore();}
      if(!this.charging||this.focusing())return;const a=this.aim(),angle=Math.atan2(a.y-p.y,a.x-p.x),t=this.charge/1.2,id=q.special,r=170+q.arsenal[id]*10+t*110;
      c.save();c.strokeStyle=N.SPECIALS[id].color+'aa';c.fillStyle=N.SPECIALS[id].color+'12';c.lineWidth=2;
      c.beginPath();if(id==='slash'){c.moveTo(p.x,p.y);c.arc(p.x,p.y,r,angle-Math.PI*(.65+t*.55)/2,angle+Math.PI*(.65+t*.55)/2);c.closePath();}
      else if(id==='frostfall'){const d=Math.min(420,Math.hypot(a.x-p.x,a.y-p.y));c.arc(p.x+Math.cos(angle)*d,p.y+Math.sin(angle)*d,110+q.arsenal[id]*8+t*70,0,Math.PI*2);}
      else c.arc(p.x,p.y,75+t*30,0,Math.PI*2);c.fill();c.stroke();c.restore();
    }
  }
  N.Abilities=Abilities;
})();
