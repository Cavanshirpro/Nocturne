/*
SPDX-License-Identifier: AGPL-3.0-or-later
Copyright (C) 2026 Javanshir Gurbanzade
This file is part of Nocturne. See the distribution's LICENSE and NOTICE files.
*/
/* Spell content and endless build progression. */
(() => {
  'use strict';
  const N=window.Nocturne;
  N.SPELL_IDS=['bolt','orbit','lightning','nova','meteor','lance','thorn','rift','rapid','cannon','burst','glacier'];
  N.WEAPONS=Object.freeze({
    bolt:{name:'Arcane Bolt',icon:'✧',color:'#eee5ff',unlock:1,evolution:'Shattered Moon',relic:'mirror',text:'Targets within 430 units. Orbs travel 490 units. Projectile speed also expands range; multicast has no count ceiling.',evolved:'Orbs pierce +1 foe; critical hits explode for 45% damage within 70 units. Three Arcane Fracture marks empower a bounded critical burst.'},
    orbit:{name:'Moon Wisps',icon:'☽',color:'#e8ba93',unlock:1,evolution:'Cinder Halo',relic:'cinder',text:'Wisps damage and slow nearby foes, lash distinct targets at medium range, and intercept one incoming projectile per ward cooldown, releasing a damaging repulsion pulse. Ranks improve damage, coverage and recovery. Three lunar marks trigger Moonburst; burning targets enable Searing Moon. Rank VIII or Mastery IV unlocks rotating Precision, Chain, Area and Control phases with distinct attacks.',evolved:'Retains lunar strikes and projectile ward, adds contact ignition and independent long-range ember volleys. Ember volleys ignite and build three Cinder Brands, triggering a spreading fire explosion. Ward ignites nearby foes; a fully charged Cinder Focus detonates the locked target and nearby enemies. All lunar phases remain active.'},
    lightning:{name:'Chain Lightning',icon:'ϟ',color:'#b6e4ec',unlock:1,evolution:'Thunder Crown',relic:'conductor',text:'Starts within 390 + 18 per additional rank units, chains 170 + 10 per additional rank units to 2 + rank enemies.',evolved:'Two more jumps, 210-unit chains and a short stun. Three Conductive marks trigger Overload; frost enables Cryo-Conduction.'},
    nova:{name:'Frost Nova',icon:'❄',color:'#b6d6ef',unlock:1,evolution:'Absolute Winter',relic:'permafrost',text:'Slowing pulse within 100 + 17 per rank units; brittle marks and three ice stacks create a short freeze. Rank III adds knockback.',evolved:'Normal enemies freeze for 0.5s; Wardens resist the freeze.'},
    meteor:{name:'Ember Meteor',icon:'☄',color:'#f0ac7e',unlock:4,evolution:'Solar Ruin',relic:'sunstone',text:'Marks a foe within 370 + 12 per additional rank units. After 0.65s, a meteor strikes a 65 + 7 per rank area. Survivors suffer Cinder Fracture: +8% damage taken for 2.5s.',evolved:'The impact ignites survivors for 3s, leaves a second shockwave and a 2.4s Burning Crater. Repeated craters gain up to 50% extra power; fragments strike up to four nearby foes. Rank VIII or Mastery IV charges the next meteor after three successful impacts.'},
    lance:{name:'Soul Lance',icon:'⟡',color:'#d9bcf2',unlock:7,evolution:'Requiem',relic:'soulchain',text:'A 410-unit piercing beam hits up to 2 + rank foes in a straight line.',evolved:'Hits expose enemies for 2s: they take 12% more damage. Soul Scar enables Soul Fracture with Arcane Bolt or Soulstorm.'},
    thorn:{name:'Thorn Sigil',icon:'❦',color:'#a8d4a2',unlock:10,evolution:'Briar Court',relic:'thornheart',text:'Leaves a fixed 3.2s bramble circle behind your movement. Ticks every 0.65s and slows foes.',evolved:'The first pulse briefly roots normal enemies. Circle radius grows by 15 units. Overlapping evolved sigils form a Briar Network and root foes in their shared area.'},
    rapid:{name:'Rapid Fire',icon:'⋙',color:'#edc9b0',unlock:3,evolution:'Silver Tempest',relic:'quicksilver',text:'Fast, low-damage needles. Multicast and haste scale every volley. Sustained hits build Focus Lock: four spaced hits grant +15% Rapid Fire damage against that target for 1.5s.',evolved:'Needles pierce two more enemies and travel faster. Focus Lock lasts 2s.'},
    cannon:{name:'Heavy Cannon',icon:'✹',color:'#efc38d',unlock:6,evolution:'Gravebreaker',relic:'ironstar',text:'Slow, powerful orbs pierce several enemies, knock them back and fracture armor for 3s (+8% other spell damage, reduced on bosses). Winter Star crystals trigger Icebreaker.',evolved:'Heavy orbs explode on each impact in a 65-unit area.'},
    burst:{name:'Burst Heavy',icon:'⋔',color:'#efb5aa',unlock:9,evolution:'Crimson Fan',relic:'bloodruby',text:'A close-range cone of heavy shards. Every rank adds another shard. Execution Fan deals bonus damage below 30% health.',evolved:'Shards pierce one additional foe and apply exposure.'},
    glacier:{name:'Glacial Seed',icon:'❅',color:'#b5e5f2',unlock:12,evolution:'Winter Star',relic:'iceheart',text:'A frost orb detonates on contact, damaging and slowing a circular area. Crystal marks enable Frozen Barrage.',evolved:'Its blast freezes ordinary foes for 0.6 seconds and grows a 2.4s Winter Lattice; bosses resist.'},
    rift:{name:'Abyss Rift',icon:'◉',color:'#aaadee',unlock:14,evolution:'Event Horizon',relic:'voidglass',text:'A 2.2s vortex within 350 units pulls enemies inward and pulses every 0.5s.',evolved:'The closing vortex detonates. Meteor and Rift marks trigger Singularity Impact. Wardens resist its pull.'}
  });
  // Mechanical limits constrain coverage and cadence, not rank or damage growth.
  N.MOON_WISPS=Object.freeze({contactCooldown:.55,contactDamage:.65,contactPerRank:.12,strikeDamage:.8,strikePerRank:.14,maxTargets:6,wardDamage:.55,wardPerRank:.08});
  N.wispWardRadius=rank=>Math.min(180,95+8*Math.sqrt(rank));
  N.wispRadius=rank=>70+4*Math.min(20,rank);
  N.wispRange=rank=>Math.min(420,250+14*Math.sqrt(rank));
  N.wispTargets=rank=>Math.min(N.MOON_WISPS.maxTargets,1+Math.floor(Math.log2(Math.max(1,rank))));
  N.wispPower=rank=>1+.45*Math.log2(Math.max(1,rank));
  N.wispInterval=p=>Math.max(.3,1.45/(1+.09*Math.log2(Math.max(1,p.weapons.orbit)))*(p.attackInterval/.56));
  const moonPhases=Object.freeze([
    Object.freeze({id:'new',name:'New Moon',icon:'●',color:'#b9a7fa',range:1,power:1,ward:1,focus:1.15,role:'Precision',text:'Prioritizes marked enemies; Focus gains 15% power and faster bolts after phase unlock.'}),
    Object.freeze({id:'waxing',name:'Waxing Moon',icon:'☽',color:'#9bdbe9',range:1.12,power:1,ward:1,focus:1,role:'Chain',text:'Each strike can jump to one additional enemy within 100 units. Focus finishes with a branching volley.'}),
    Object.freeze({id:'full',name:'Full Moon',icon:'○',color:'#f5e3b3',range:1,power:1.18,ward:1,focus:1.18,role:'Area',text:'Strikes and Focus erupt into radial moonbursts that damage up to four nearby enemies.'}),
    Object.freeze({id:'waning',name:'Waning Moon',icon:'☾',color:'#98d6bf',range:1,power:1,ward:.85,focus:1,role:'Control',text:'Larger ward repulsion, stronger push and longer slowing; Focus briefly freezes ordinary foes.'})
  ]);
  N.MOON_PHASES=moonPhases;
  N.moonPhasesUnlocked=p=>p.weapons.orbit>=8||(p.progress.mastery?.orbit||0)>=4;
  N.moonPhaseById=id=>moonPhases.find(phase=>phase.id===id)||moonPhases[0];
  N.cinderBurstRadius=rank=>Math.min(155,78+7*Math.sqrt(rank));
  N.CINDER_BRAND=Object.freeze({stacks:3,duration:6,gate:.25,damage:.65,perRank:.075,maxTargets:4});
  N.moonPhase=p=>moonPhases[N.moonPhasesUnlocked(p)?Math.floor(Math.max(0,p.game.time)/12)%4:0];
  N.wispWardInterval=rank=>Math.max(2.2,5/(1+.16*Math.log2(Math.max(1,rank))));
  N.CINDER_HALO=Object.freeze({range:360,rangePerRootRank:4,interval:1.8,hastePerRank:.08,damage:.6,damagePerRank:.12,maxTargets:6,burnSeconds:3,burnDamage:.2});
  N.haloEmbers=rank=>1+Math.floor(Math.log2(1+rank/4));
  N.haloRange=rank=>N.CINDER_HALO.range+N.CINDER_HALO.rangePerRootRank*Math.sqrt(rank);
  N.haloInterval=p=>Math.max(Number.MIN_VALUE,N.CINDER_HALO.interval/(1+N.CINDER_HALO.hastePerRank*Math.max(0,p.weapons.orbit-4))*(p.attackInterval/.56));
  N.TALENTS=Object.freeze({
    scavenger:{name:'Scavenger pact',icon:'◈',level:3,text:'Every 10 kills: +1 gold per rank. No rank ceiling.'},
    kindling:{name:'Cinder script',icon:'♨',level:5,text:'Arcane critical hits ignite survivors. Burn strength grows with rank.'},
    veil:{name:'Veil bloom',icon:'❄',level:6,text:'Dashing leaves a small slowing seal. Radius increases with rank; no rank ceiling.'},
    frostbite:{name:'Brittle winter',icon:'◇',level:8,text:'Deal +5% damage per rank to slowed or frozen enemies. No rank ceiling.'},
    bloodledger:{name:'Blood ledger',icon:'♡',level:9,text:'Every 20 kills restores 2 vitality per rank. No rank ceiling; no overheal.'},
    focus:{name:'Focused ritual',icon:'◎',level:12,text:'Gain +3% damage per rank against foes at or above your level. No rank ceiling.'}
  });
  N.OATHS=Object.freeze({
    ember:{name:'Ember oath',icon:'♨',text:'+10% spell damage for the next wave.'},
    stone:{name:'Stone oath',icon:'⬡',text:'Start the next wave with 35 absorbing shield. Unused shield expires.'},
    wisdom:{name:'Scholar oath',icon:'✧',text:'+20% collected XP for the next wave.'},
    pilgrim:{name:'Pilgrim oath',icon:'»',text:'+8% movement speed for the next wave.'},
    fortune:{name:'Fortune oath',icon:'◈',text:'+20% earned gold for the next wave.'}
  });
  N.newProgression=p=>({equipped:N.SPELL_IDS.filter(id=>(p.weapons[id]||0)>0),talents:Object.fromEntries(Object.keys(N.TALENTS).map(id=>[id,0])),mastery:Object.fromEntries(N.SPELL_IDS.map(id=>[id,0])),arsenal:{slash:1,frostfall:1,soulstorm:1,lunarFocus:1},special:'slash',essence:0,demonTime:0,demonDuration:12,demonPower:1.8,demonSpeed:1.45,specialRemaining:0,silenceTime:0,silenceGrace:0,aegis:0,aegisMax:0,aegisTime:0,aegisRemaining:0,preparedOath:null,activeOath:null,shield:0,xpCarry:0,goldCarry:0});
  N.validProgression=(q,p)=>{
    if(!q||!Array.isArray(q.equipped)||q.equipped.length<1||q.equipped.length>N.SPELL_IDS.length||new Set(q.equipped).size!==q.equipped.length||!q.equipped.every(id=>N.SPELL_IDS.includes(id)&&(p.weapons[id]||0)>0))return false;
    if(!q.talents||!Object.keys(N.TALENTS).every(id=>Number.isInteger(q.talents[id])&&q.talents[id]>=0&&Number.isSafeInteger(q.talents[id])))return false;
    if(!q.mastery||!N.SPELL_IDS.every(id=>q.mastery[id]===undefined||Number.isSafeInteger(q.mastery[id])&&q.mastery[id]>=0))return false;
    if(![q.preparedOath,q.activeOath].every(id=>id===null||Object.hasOwn(N.OATHS,id)))return false;
    if(q.arsenal!==undefined&&(!q.arsenal||!Object.keys(N.SPECIALS).every(id=>id==='lunarFocus'&&q.arsenal[id]===undefined||Number.isSafeInteger(q.arsenal[id])&&q.arsenal[id]>=1)))return false;
    if(q.special!==undefined&&!Object.hasOwn(N.SPECIALS,q.special))return false;
    if(['essence','demonTime','specialRemaining'].some(k=>q[k]!==undefined&&(!Number.isFinite(q[k])||q[k]<0)))return false;
    if(['silenceTime','silenceGrace'].some(k=>q[k]!==undefined&&(!Number.isFinite(q[k])||q[k]<0||q[k]>(k==='silenceTime'?1.25:7))))return false;
    if(q.essence!==undefined&&q.essence>Number.MAX_SAFE_INTEGER)return false;
    if(['demonDuration','demonPower','demonSpeed'].some(k=>q[k]!==undefined&&(!Number.isFinite(q[k])||q[k]<=0)))return false;
    if(q.demonDuration!==undefined&&q.demonTime>q.demonDuration)return false;
    const aegisKeys=['aegis','aegisMax','aegisTime','aegisRemaining'];
    if(aegisKeys.some(k=>q[k]!==undefined)&&(!aegisKeys.every(k=>Number.isFinite(q[k])&&q[k]>=0)||q.aegis>q.aegisMax||q.aegisTime>2.5||q.aegisRemaining>8||q.aegisTime===0&&q.aegis>0))return false;
    return Number.isFinite(q.shield)&&q.shield>=0&&q.shield<=35&&['xpCarry','goldCarry'].every(k=>Number.isFinite(q[k])&&q[k]>=0&&q[k]<1);
  };
  // Bounded target-local effects; a simultaneous multicast cannot instantly build a lock.
  N.RAPID_FOCUS=Object.freeze({hits:4,spacing:.12,window:1.2,duration:1.5,evolvedDuration:2,bonus:.15});
  N.CINDER_FRACTURE=Object.freeze({duration:2.5,bonus:.08});
  N.rapidFocusHit=(p,e)=>{
    if(!p.weapons.rapid||!e.alive||e.focusLock>0||e.focusGate>0)return;
    const f=N.RAPID_FOCUS;e.focusStacks=Math.min(f.hits,(e.focusStacks||0)+1);e.focusGate=f.spacing;e.focusWindow=f.window;
    if(e.focusStacks===f.hits){e.focusLock=p.evolved('rapid')?f.evolvedDuration:f.duration;e.focusStacks=e.focusWindow=0;}
  };
  N.tickSpellMarks=(e,dt)=>{
    for(const key of ['focusGate','focusWindow','focusLock','cinderFracture','cinderBrandTime','cinderBrandGate'])e[key]=Math.max(0,(e[key]||0)-dt);
    if(e.focusWindow===0)e.focusStacks=0;if(e.cinderBrandTime===0)e.cinderBrand=0;
  };
  N.outgoingMultiplier=(p,e,source)=>{
    const q=p.progress;
    return N.AscensionPower.outgoing(p,e,source)*(q.activeOath==='ember'?1.1:1)*(q.demonTime>0?(q.demonPower??1.8):1)*(1+(q.mastery[source==='lunarFocus'?'orbit':source]||0)*.06)*(e.level>=p.level?1+q.talents.focus*.03:1)*
      (e.slow>0||e.frozen>0?1+q.talents.frostbite*.05:1)*(e.exposed>0?1.12:1)*(e.cinderFracture>0?1+N.CINDER_FRACTURE.bonus:1)*(source==='rapid'&&e.focusLock>0&&p.weapons.rapid?1+N.RAPID_FOCUS.bonus*(e.boss?.5:e.elite?.75:1):1)*(e.armorFracture>0&&source!=='cannon'?1+(e.boss?.04:.08):1);
  };
  N.applyBurn=(e,seconds,damage,source)=>{e.burn=Math.max(e.burn,seconds);if(damage>=e.burnDamage||e.burnTick<=0){e.burnDamage=damage;e.burnSource=source;}e.burnTick=Math.max(.1,e.burnTick);};
})();
