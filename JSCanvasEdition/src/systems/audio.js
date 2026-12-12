/*
SPDX-License-Identifier: AGPL-3.0-or-later
Copyright (C) 2026 Javanshir Gurbanzade
This file is part of Nocturne. See the distribution's LICENSE and NOTICE files.
*/
/* Layered Web Audio synthesis. No sound downloads required. */
(() => {
  'use strict';
  const N=window.Nocturne;
  class AudioEngine {
    constructor(game){
      this.game=game;this.context=null;this.enabled=false;this.foreground=true;
      this.volume=game.save.data.settings.volume??.6;this.ambience=game.save.data.settings.ambience===true;
      this.voices=new Set();this.retiring=new Set();this.last=new Map();this.maxVoices=28;this.ambientSources=[];this.active=false;
    }
    attach(context){
      if(this.context)return this.context;
      this.context=context;this.offline=typeof context.startRendering==='function';
      const a=context;this.master=a.createGain();this.sfx=a.createGain();this.ambient=a.createGain();this.compressor=a.createDynamicsCompressor();
      this.compressor.threshold.value=-18;this.compressor.knee.value=20;this.compressor.ratio.value=6;
      this.compressor.attack.value=.004;this.compressor.release.value=.16;
      this.sfx.connect(this.master);this.ambient.connect(this.master);this.master.connect(this.compressor);this.lowpass=a.createBiquadFilter();this.lowpass.type='lowpass';this.lowpass.frequency.value=6500;this.highpass=a.createBiquadFilter();this.highpass.type='highpass';this.highpass.frequency.value=25;this.compressor.connect(this.highpass);this.highpass.connect(this.lowpass);this.lowpass.connect(a.destination);
      this.ambient.gain.value=0;this.master.gain.value=this.enabled&&this.foreground?this.volume*.7:0;
      this.noise=a.createBuffer(1,a.sampleRate,a.sampleRate);
      let seed=91723;const values=this.noise.getChannelData(0);
      for(let i=0;i<values.length;i++){seed=(seed*1664525+1013904223)>>>0;values[i]=seed/2147483648-1;}
      if(!this.offline){
        // Optional tonal ambience only. No looping noise or wind generator.
        for(const frequency of [82.41,123.47]){
          const tone=a.createOscillator(),gain=a.createGain();tone.type='sine';tone.frequency.value=frequency;gain.gain.value=.025;
          tone.connect(gain);gain.connect(this.ambient);tone.start();this.ambientSources.push(tone,gain);
        }
      }
      this.mix();return a;
    }
    activate(cue=null){
      try{
        const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio&&!this.context)return false;
        const a=this.context||this.attach(new Audio());
        if(a.state==='suspended'&&!this.offline)a.resume().then(()=>{this.mix();if(cue)this.play(cue);}).catch(()=>{});
        else if(cue)this.play(cue);
        this.mix();return true;
      }catch(error){console.warn('Audio unavailable:',error.message);return false;}
    }
    mix(){
      if(!this.context)return;
      const a=this.context,t=a.currentTime;
      this.master.gain.cancelScheduledValues(t);this.master.gain.setTargetAtTime(this.enabled&&this.foreground?this.volume*.7:0,t,.025);
      this.ambient.gain.cancelScheduledValues(t);this.ambient.gain.setTargetAtTime(this.enabled&&this.foreground&&this.active&&this.ambience ? .06 : 0,t,.12);
    }
    setEnabled(value){this.enabled=Boolean(value);if(!value)this.stopVoices();this.mix();}
    setVolume(value){this.volume=N.clamp(Number(value)||0,0,1);this.mix();}
    setAmbience(value){this.ambience=Boolean(value);this.mix();}
    transport(active){if(this.active===active)return;this.active=active;this.mix();}
    setForeground(value){this.foreground=Boolean(value);if(!value)this.stopVoices();this.mix();}
    stopVoices(){for(const v of [...this.voices])v.retire();}
    voice(spec,time,pan,priority){
      const a=this.context;
      if(this.voices.size>=this.maxVoices){
        const candidate=[...this.voices].reduce((best,v)=>v.priority<priority&&(!best||v.priority<best.priority)?v:best,null);
        if(!candidate)return false;candidate.retire();
      }
      const source=spec.noise?a.createBufferSource():a.createOscillator(),gain=a.createGain(),nodes=[source,gain];
      if(spec.noise)source.buffer=this.noise;
      else{source.type=spec.wave||'sine';source.frequency.setValueAtTime(spec.f,time);source.frequency.exponentialRampToValueAtTime(Math.max(20,spec.to??spec.f),time+spec.d);}
      let output=source;
      if(spec.noise){const filter=a.createBiquadFilter();filter.type=spec.filter||'lowpass';filter.frequency.value=spec.cut||900;filter.Q.value=.6;source.connect(filter);nodes.push(filter);output=filter;}
      output.connect(gain);const attack=Math.min(.018,spec.d*.25),amplitude=spec.g??.06;
      gain.gain.setValueAtTime(.0001,time);gain.gain.exponentialRampToValueAtTime(Math.max(.0001,amplitude),time+attack);gain.gain.exponentialRampToValueAtTime(.0001,time+spec.d);
      if(a.createStereoPanner){const panner=a.createStereoPanner();panner.pan.value=pan;gain.connect(panner);panner.connect(this.sfx);nodes.push(panner);}else gain.connect(this.sfx);
      let released=false;const v={source,priority,cleanup:()=>{if(released)return;released=true;for(const node of nodes)node.disconnect();this.voices.delete(v);this.retiring.delete(v);},retire:()=>{if(released||this.retiring.has(v))return;this.voices.delete(v);this.retiring.add(v);const t=a.currentTime;if(gain.gain.cancelAndHoldAtTime)gain.gain.cancelAndHoldAtTime(t);else{const held=gain.gain.value;gain.gain.cancelScheduledValues(t);gain.gain.setValueAtTime(held,t);}gain.gain.setTargetAtTime(.0001,t,.005);try{source.stop(t+.025);}catch{v.cleanup();}}};
      this.voices.add(v);source.onended=v.cleanup;source.start(time);source.stop(time+spec.d+.02);return true;
    }
    play(kind,x=this.game.player?.x??0){
      const recipe=AudioEngine.SOUNDS[kind],a=this.context;
      if(!recipe||!this.enabled||!this.foreground||!a||(!this.offline&&a.state!=='running'))return false;
      const now=a.currentTime;if(now-(this.last.get(kind)??-Infinity)<recipe.gap)return false;
      this.last.set(kind,now);const pan=N.clamp((x-(this.game.player?.x||0))/420,-.75,.75);
      let count=0;for(const spec of recipe.notes)if(this.voice(spec,now+(spec.at||0),pan,recipe.priority??1))count++;
      return count>0;
    }
    dispose(){this.stopVoices();for(const v of [...this.retiring])v.cleanup();for(const node of this.ambientSources){try{node.stop?.();}catch{}node.disconnect();}this.ambientSources.length=0;this.master?.disconnect();this.sfx?.disconnect();this.ambient?.disconnect();this.compressor?.disconnect();this.lowpass?.disconnect();this.highpass?.disconnect();}
  }
  AudioEngine.SOUNDS=Object.freeze({
    rapid:{gap:.13,priority:0,notes:[{f:810,to:430,d:.055,g:.019},{noise:true,filter:'bandpass',cut:2200,d:.035,g:.008}]},
    cannon:{gap:.28,notes:[{f:130,to:42,wave:'triangle',d:.28,g:.055},{f:390,to:150,d:.16,g:.025}]},
    burst:{gap:.22,notes:[{f:260,to:90,wave:'triangle',d:.15,g:.045},{f:1040,to:420,d:.11,g:.021}]},
    glacier:{gap:.25,notes:[{f:1174,to:784,d:.3,g:.03},{f:1568,to:1174,d:.21,g:.018,at:.035}]},
    slash:{gap:.3,priority:3,notes:[{noise:true,filter:'bandpass',cut:1800,d:.19,g:.055},{f:620,to:120,wave:'triangle',d:.25,g:.057},{f:930,to:320,d:.16,g:.025,at:.025}]},
    frostfall:{gap:.4,priority:3,notes:[{noise:true,filter:'highpass',cut:2200,d:.19,g:.043},{f:1046,to:523,d:.5,g:.04},{f:1568,to:784,d:.38,g:.025,at:.04}]},
    soulstorm:{gap:.4,priority:3,notes:[{f:98,to:44,wave:'triangle',d:.48,g:.06},{f:196,to:392,d:.4,g:.04},{f:587,to:1174,d:.27,g:.025,at:.06},{noise:true,filter:'bandpass',cut:1100,d:.24,g:.025}]},
    transform:{gap:1,priority:3,notes:[0,1,2,3].map(i=>({f:[110,165,220,440][i],to:[165,220,330,660][i],d:.6,g:.045,at:i*.09}))},
    jewel:{gap:.2,priority:2,notes:[{f:880,to:1320,d:.2,g:.035},{f:1760,to:1980,d:.24,g:.025,at:.06}]},
    fire:{gap:.12,notes:[{f:740,to:390,d:.14,g:.04},{f:1110,to:780,d:.1,g:.014,at:.015}]},
    lightning:{gap:.18,notes:[{noise:true,cut:1200,d:.085,g:.025},{f:290,to:110,wave:'triangle',d:.2,g:.045},{f:870,to:440,d:.12,g:.02}]},
    nova:{gap:.2,notes:[{noise:true,cut:1600,d:.13,g:.018},{f:940,to:320,d:.38,g:.045},{f:1410,to:640,d:.25,g:.025,at:.035}]},
    orbit:{gap:.12,notes:[{f:520,to:340,d:.1,g:.032}]},
    lunarStrike:{gap:.18,notes:[{f:880,to:587,d:.16,g:.035},{f:1320,to:880,d:.13,g:.018,at:.025}]},
    lunarWard:{gap:.3,priority:2,notes:[{f:294,to:147,wave:'triangle',d:.22,g:.052},{f:1174,to:1568,d:.18,g:.026,at:.035}]},
    meteorCast:{gap:0.24,priority:3,notes:[{f:180,to:490,d:0.35,g:0.037,wave:"triangle"},{noise:true,filter:"bandpass",cut:1600,d:0.55,g:0.035},{f:95,to:52,d:0.55,g:0.028}]},
    meteor:{gap:0.24,priority:4,notes:[{f:115,to:35,d:0.65,g:0.105,wave:"triangle"},{noise:true,filter:"lowpass",cut:480,d:0.52,g:0.095},{noise:true,filter:"highpass",cut:1850,d:0.18,g:0.045},{f:310,to:65,d:0.29,g:0.038,wave:"sine",at:0.035}]},
    solarShock:{gap:0.12,priority:4,notes:[{f:72,to:32,d:0.58,g:0.095},{noise:true,filter:"lowpass",cut:660,d:0.35,g:0.075},{f:490,to:130,d:0.3,g:0.037,wave:"triangle",at:0.04}]},
    solarCast:{gap:0.3,priority:3,notes:[{f:220,to:880,d:0.5,g:0.038,wave:"triangle"},{f:330,to:660,d:0.48,g:0.025,wave:"sine",at:0.08},{noise:true,filter:"bandpass",cut:2000,d:0.55,g:0.045}]},
    cinderHalo:{gap:0.18,priority:1,notes:[{noise:true,filter:"bandpass",cut:1900,d:0.13,g:0.04},{f:390,to:180,d:0.18,g:0.032,wave:"triangle"}]},
    cinderNova:{gap:0.24,priority:3,notes:[{f:125,to:48,d:0.38,g:0.07,wave:"triangle"},{noise:true,filter:"lowpass",cut:900,d:0.32,g:0.065},{f:670,to:210,d:0.22,g:0.023,wave:"sine",at:0.04}]},
    slashCharge:{gap:0.2,priority:3,notes:[{f:180,to:550,d:0.38,g:0.035,wave:"triangle"},{noise:true,filter:"bandpass",cut:900,d:0.3,g:0.028}]},
    frostfallCharge:{gap:0.2,priority:3,notes:[{f:620,to:1240,d:0.46,g:0.027},{f:930,to:1500,d:0.38,g:0.018,wave:"sine",at:0.08}]},
    soulstormCharge:{gap:0.2,priority:3,notes:[{f:95,to:190,d:0.46,g:0.045,wave:"triangle"},{f:285,to:570,d:0.42,g:0.018,wave:"sine",at:0.04}]},
    lunarFocusCharge:{gap:0.2,priority:3,notes:[{f:294,to:587,d:0.42,g:0.033},{f:440,to:880,d:0.48,g:0.02,wave:"sine",at:0.08}]},
    chargeReady:{gap:0.2,priority:3,notes:[{f:780,to:1040,d:0.17,g:0.04},{f:1560,to:2080,d:0.22,g:0.023,wave:"sine",at:0.07}]},
    focusLock:{gap:0.12,priority:3,notes:[{f:1200,to:880,d:0.08,g:0.039},{f:1760,to:1320,d:0.12,g:0.026,wave:"sine",at:0.055}]},
    focusRelease:{gap:0.2,priority:4,notes:[{f:470,to:145,d:0.36,g:0.065,wave:"triangle"},{noise:true,filter:"bandpass",cut:1800,d:0.28,g:0.055},{f:1040,to:520,d:0.38,g:0.035,wave:"sine",at:0.055}]},
    focusImpact:{gap:0.16,priority:3,notes:[{f:180,to:62,d:0.27,g:0.065,wave:"triangle"},{f:1320,to:440,d:0.31,g:0.034},{noise:true,filter:"bandpass",cut:1250,d:0.17,g:0.04}]},
    slashFull:{gap:0.22,priority:4,notes:[{noise:true,filter:"bandpass",cut:2100,d:0.24,g:0.065},{f:460,to:85,d:0.38,g:0.075,wave:"triangle"},{f:920,to:260,d:0.23,g:0.038,wave:"sine",at:0.09}]},
    frostfallFull:{gap:0.3,priority:4,notes:[{noise:true,filter:"highpass",cut:2300,d:0.27,g:0.055},{f:1174,to:370,d:0.53,g:0.052},{f:1760,to:587,d:0.4,g:0.03,wave:"sine",at:0.12},{f:130,to:50,d:0.36,g:0.04,wave:"triangle"}]},
    soulstormFull:{gap:0.3,priority:4,notes:[{f:110,to:44,d:0.55,g:0.06,wave:"triangle"},{f:330,to:990,d:0.4,g:0.04},{f:660,to:220,d:0.35,g:0.03,wave:"sine",at:0.12},{noise:true,filter:"bandpass",cut:1500,d:0.3,g:0.03}]},
    focusFull:{gap:0.25,priority:4,notes:[{f:220,to:65,d:0.48,g:0.075,wave:"triangle"},{f:880,to:220,d:0.46,g:0.044},{f:1320,to:660,d:0.33,g:0.03,wave:"sine",at:0.09},{noise:true,filter:"bandpass",cut:2300,d:0.35,g:0.05}]},
    aegis:{gap:0.25,priority:3,notes:[{f:196,to:392,d:0.34,g:0.05,wave:"triangle"},{f:784,to:1174,d:0.37,g:0.035},{noise:true,filter:"highpass",cut:2200,d:0.2,g:0.022}]},
    aegisBlock:{gap:0.18,priority:3,notes:[{f:520,to:170,d:0.14,g:0.062,wave:"triangle"},{noise:true,filter:"bandpass",cut:1800,d:0.12,g:0.045}]},
    veil:{gap:0.25,priority:2,notes:[{noise:true,filter:"bandpass",cut:750,d:0.24,g:0.035},{f:390,to:195,d:0.27,g:0.025}]},
    ascensionPulse:{gap:0.25,priority:3,notes:[{f:110,to:55,d:0.45,g:0.062,wave:"triangle"},{f:330,to:660,d:0.32,g:0.028},{noise:true,filter:"lowpass",cut:700,d:0.24,g:0.035}]},
    cannonImpact:{gap:0.18,priority:2,notes:[{f:100,to:34,d:0.32,g:0.07,wave:"triangle"},{noise:true,filter:"lowpass",cut:700,d:0.26,g:0.055}]},
    glacierImpact:{gap:0.18,priority:2,notes:[{f:1568,to:392,d:0.28,g:0.034},{noise:true,filter:"highpass",cut:2000,d:0.19,g:0.04}]},
    riftCollapse:{gap:0.25,priority:2,notes:[{f:210,to:35,d:0.48,g:0.06,wave:"triangle"},{noise:true,filter:"bandpass",cut:500,d:0.35,g:0.045}]},
    boltEvolved:{gap:0.12,priority:1,notes:[{f:880,to:420,d:0.13,g:0.04,wave:"triangle"},{f:1320,to:660,d:0.12,g:0.02}]},
    bossWindup:{gap:0.25,priority:4,notes:[{f:82,to:123,d:0.7,g:0.065,wave:"triangle"},{noise:true,filter:"bandpass",cut:430,d:0.46,g:0.04},{f:246,to:330,d:0.3,g:0.027,wave:"sine",at:0.25}]},
    bossSalvo:{gap:0.18,priority:3,notes:[{f:240,to:70,d:0.18,g:0.055,wave:"triangle"},{noise:true,filter:"bandpass",cut:1000,d:0.12,g:0.045}]},
    bossMeteors:{gap:0.25,priority:4,notes:[{f:95,to:170,d:0.42,g:0.052,wave:"triangle"},{noise:true,filter:"bandpass",cut:1100,d:0.4,g:0.04}]},
    bossSlash:{gap:0.25,priority:4,notes:[{noise:true,filter:"bandpass",cut:1400,d:0.26,g:0.075},{f:330,to:45,d:0.38,g:0.08,wave:"sawtooth"}]},
    bossAegis:{gap:0.25,priority:4,notes:[{f:130,to:260,d:0.4,g:0.055,wave:"triangle"},{f:390,to:195,d:0.5,g:0.034},{noise:true,filter:"highpass",cut:1400,d:0.17,g:0.035}]},
    bossSoulring:{gap:0.25,priority:4,notes:[{f:100,to:50,d:0.5,g:0.06,wave:"triangle"},{f:300,to:600,d:0.33,g:0.045},{f:450,to:900,d:0.36,g:0.025,wave:"sine",at:0.1}]},
    bossRiftstep:{gap:0.25,priority:4,notes:[{f:280,to:35,d:0.3,g:0.065,wave:"triangle"},{noise:true,filter:"bandpass",cut:650,d:0.24,g:0.055},{f:75,to:150,d:0.22,g:0.032,wave:"sine",at:0.16}]},
    bossLances:{gap:0.25,priority:4,notes:[{f:560,to:125,d:0.22,g:0.06,wave:"sawtooth"},{noise:true,filter:"highpass",cut:1900,d:0.13,g:0.05},{f:330,to:110,d:0.28,g:0.034,wave:"triangle",at:0.07}]},
    bossStarfall:{gap:0.25,priority:4,notes:[{f:440,to:170,d:0.42,g:0.05,wave:"triangle"},{noise:true,filter:"bandpass",cut:1400,d:0.48,g:0.045},{f:90,to:48,d:0.4,g:0.04}]},
    bossCrossfire:{gap:0.25,priority:4,notes:[{f:340,to:115,d:0.18,g:0.055,wave:"triangle"},{noise:true,filter:"bandpass",cut:1300,d:0.17,g:0.04},{f:450,to:150,d:0.22,g:0.048,wave:"triangle",at:0.12}]},
    bossShockwave:{gap:0.25,priority:4,notes:[{f:95,to:30,d:0.6,g:0.085,wave:"triangle"},{noise:true,filter:"lowpass",cut:430,d:0.42,g:0.06}]},
    bossVoidseal:{gap:0.25,priority:4,notes:[{f:155,to:55,d:0.55,g:0.05,wave:"triangle"},{f:205,to:69,d:0.48,g:0.03,wave:"sine",at:0.09},{noise:true,filter:"bandpass",cut:480,d:0.3,g:0.03}]},
    hostileMeteor:{gap:0.18,priority:4,notes:[{f:90,to:30,d:0.48,g:0.085,wave:"triangle"},{noise:true,filter:"lowpass",cut:820,d:0.4,g:0.085},{noise:true,filter:"highpass",cut:1300,d:0.14,g:0.035}]},
    hostileField:{gap:0.18,priority:3,notes:[{f:170,to:48,d:0.24,g:0.057,wave:"triangle"},{noise:true,filter:"bandpass",cut:950,d:0.23,g:0.045}]},
    hostileSeal:{gap:0.18,priority:4,notes:[{f:290,to:75,d:0.36,g:0.052,wave:"triangle"},{f:410,to:105,d:0.3,g:0.025,wave:"sine",at:0.035}]},
    hostileWarn:{gap:0.3,priority:3,notes:[{f:350,to:220,d:0.15,g:0.045,wave:"triangle"},{f:260,to:185,d:0.15,g:0.035,wave:"sine",at:0.13}]},
    cultistShot:{gap:0.22,priority:2,notes:[{f:330,to:160,d:0.19,g:0.04,wave:"triangle"},{noise:true,filter:"bandpass",cut:900,d:0.09,g:0.02}]},
    wraithShot:{gap:0.22,priority:2,notes:[{f:720,to:180,d:0.26,g:0.035},{noise:true,filter:"bandpass",cut:1400,d:0.18,g:0.025}]},
    hostileShot:{gap:0.22,priority:2,notes:[{f:410,to:145,d:0.18,g:0.035,wave:"triangle"}]},
    houndCharge:{gap:0.3,priority:2,notes:[{noise:true,filter:"bandpass",cut:800,d:0.24,g:0.04},{f:170,to:75,d:0.23,g:0.04,wave:"triangle"}]},
    lance:{gap:.18,notes:[{f:440,to:1320,d:.16,g:.032},{f:880,to:660,d:.24,g:.027,at:.04}]},
    thorn:{gap:.25,notes:[{f:330,to:390,d:.2,g:.03},{f:495,to:580,d:.18,g:.02,at:.06}]},
    rift:{gap:.4,notes:[{f:98,to:65.4,d:.6,g:.04},{f:196,to:147,d:.48,g:.024,at:.04}]},
    hit:{gap:.07,notes:[{noise:true,cut:800,d:.065,g:.055},{f:170,to:70,d:.075,g:.045}]},
    crit:{gap:.12,priority:2,notes:[{f:110,to:45,wave:'triangle',d:.19,g:.07},{f:1320,to:660,d:.19,g:.045},{noise:true,cut:2100,d:.09,g:.055}]},
    death:{gap:.1,notes:[{noise:true,cut:600,d:.24,g:.06},{f:150,to:45,d:.22,g:.04}]},
    dash:{gap:.2,priority:2,notes:[{noise:true,filter:'bandpass',cut:1500,d:.2,g:.08},{f:330,to:90,d:.2,g:.04}]},
    step:{gap:.12,priority:0,notes:[{f:125,to:75,d:.055,g:.023}]},
    xp:{gap:.07,notes:[{f:1000,to:1390,d:.075,g:.026}]},
    gold:{gap:.09,notes:[{f:1568,d:.11,g:.033},{f:2093,d:.09,g:.024,at:.025}]},
    heal:{gap:.2,priority:2,notes:[{f:440,to:660,d:.22,g:.05},{f:880,d:.24,g:.045,at:.09}]},
    hurt:{gap:.25,priority:3,notes:[{f:140,to:45,wave:'triangle',d:.22,g:.085},{noise:true,cut:450,d:.13,g:.08}]},
    level:{gap:.5,priority:3,notes:[0,1,2,3].map((i)=>({f:[523.25,659.25,783.99,1046.5][i],d:.32,g:.05,at:i*.085}))},
    evolve:{gap:.5,priority:3,notes:[0,1,2,3,4].map(i=>({f:[261.63,392,523.25,659.25,1046.5][i],d:.42,g:.05,at:i*.085}))},
    choose:{gap:.12,priority:2,notes:[{f:659.25,d:.16,g:.04},{f:987.77,d:.22,g:.04,at:.055}]},
    buy:{gap:.12,priority:2,notes:[{f:1397,d:.1,g:.035},{f:1865,d:.15,g:.04,at:.065}]},
    lock:{gap:.08,notes:[{noise:true,cut:1000,d:.035,g:.04},{f:350,to:240,d:.05,g:.03}]},
    reroll:{gap:.15,notes:[{noise:true,filter:'bandpass',cut:1300,d:.15,g:.05},{f:410,to:620,d:.12,g:.03,at:.045}]},
    ui:{gap:.07,notes:[{f:540,to:420,d:.055,g:.025}]},
    wave:{gap:.5,priority:2,notes:[{f:130.81,d:.65,g:.055},{f:261.63,d:.45,g:.035,at:.12}]},
    warning:{gap:1,priority:3,notes:[{f:220,to:185,d:.18,g:.06},{f:277.18,to:220,d:.24,g:.04,at:.15}]},
    boss:{gap:1,priority:3,notes:[{f:65.41,to:49,d:1,g:.09},{f:98,to:73.5,d:.9,g:.045,at:.1},{noise:true,cut:250,d:.75,g:.055}]},
    victory:{gap:1,priority:3,notes:[{f:130.81,d:.9,g:.06},{f:261.63,d:.7,g:.05,at:.1},{f:392,d:.65,g:.04,at:.22}]},
    lightningEvolved:{gap:.24,priority:2,notes:[{noise:true,filter:'bandpass',cut:2400,d:.12,g:.055},{f:220,to:65,wave:'triangle',d:.29,g:.06},{f:1040,to:330,d:.17,g:.03,at:.065}]},
    novaEvolved:{gap:.24,priority:2,notes:[{noise:true,filter:'highpass',cut:2600,d:.19,g:.034},{f:1568,to:392,d:.45,g:.047},{f:1046,to:523,d:.34,g:.026,at:.09}]},
    lanceEvolved:{gap:.24,priority:2,notes:[{f:220,to:880,wave:'triangle',d:.23,g:.042},{f:1320,to:440,d:.36,g:.032,at:.05},{noise:true,filter:'bandpass',cut:1500,d:.15,g:.027}]},
    thornEvolved:{gap:.24,priority:2,notes:[{noise:true,filter:'bandpass',cut:650,d:.27,g:.04},{f:165,to:95,wave:'triangle',d:.3,g:.038},{f:495,to:330,d:.19,g:.02,at:.08}]},
    riftEvolved:{gap:.24,priority:2,notes:[{f:130,to:40,wave:'triangle',d:.6,g:.049},{f:196,to:80,d:.5,g:.028},{noise:true,filter:'bandpass',cut:420,d:.48,g:.028}]},
    rapidEvolved:{gap:.13,priority:0,notes:[{f:1160,to:720,d:.045,g:.018},{noise:true,filter:'highpass',cut:2800,d:.033,g:.008}]},
    cannonEvolved:{gap:.24,priority:2,notes:[{f:110,to:36,wave:'triangle',d:.36,g:.072},{noise:true,cut:650,d:.22,g:.045},{f:300,to:90,d:.19,g:.022}]},
    burstEvolved:{gap:.24,priority:2,notes:[{f:330,to:100,wave:'triangle',d:.17,g:.049},{noise:true,filter:'bandpass',cut:1550,d:.12,g:.029},{f:660,to:220,d:.14,g:.024,at:.06}]},
    glacierEvolved:{gap:.24,priority:2,notes:[{f:1568,to:784,d:.34,g:.037},{f:2093,to:1046,d:.24,g:.02,at:.07},{noise:true,filter:'highpass',cut:2700,d:.13,g:.023}]},
    phaseWaxing:{gap:.24,priority:2,notes:[{f:740,to:1110,d:.14,g:.03},{f:1110,to:1660,d:.16,g:.022,at:.07}]},
    phaseFull:{gap:.24,priority:2,notes:[{f:220,to:110,wave:'triangle',d:.28,g:.048},{f:880,to:440,d:.31,g:.027}]},
    phaseWaning:{gap:.24,priority:2,notes:[{f:660,to:220,d:.28,g:.034},{noise:true,filter:'highpass',cut:1700,d:.22,g:.022}]},
    bossDodge:{gap:.24,priority:3,notes:[{noise:true,filter:'bandpass',cut:1100,d:.23,g:.046},{f:190,to:65,wave:'triangle',d:.22,g:.04}]},
    reactionMoonburst:{gap:.3,priority:2,notes:[{f:740,to:370,d:.24,g:.035},{f:1110,to:555,d:.25,g:.025,at:.05}]},
    reactionSearingMoon:{gap:.3,priority:2,notes:[{noise:true,filter:'bandpass',cut:1600,d:.17,g:.034},{f:310,to:100,wave:'triangle',d:.19,g:.037}]},
    reactionArcaneFracture:{gap:.3,priority:2,notes:[{f:990,to:330,d:.16,g:.034},{noise:true,filter:'highpass',cut:2900,d:.1,g:.025}]},
    reactionSoulFracture:{gap:.3,priority:2,notes:[{f:260,to:82,wave:'triangle',d:.28,g:.043},{f:780,to:260,d:.21,g:.021}]},
    reactionCryoConduction:{gap:.3,priority:2,notes:[{noise:true,filter:'bandpass',cut:2100,d:.15,g:.033},{f:1470,to:490,d:.23,g:.035}]},
    reactionOverload:{gap:.3,priority:2,notes:[{noise:true,filter:'bandpass',cut:1150,d:.18,g:.05},{f:300,to:65,wave:'triangle',d:.27,g:.05}]},
    reactionSingularityImpact:{gap:.3,priority:2,notes:[{f:90,to:30,wave:'triangle',d:.42,g:.063},{noise:true,cut:450,d:.31,g:.04},{f:360,to:90,d:.24,g:.024}]},
    reactionSoulEcho:{gap:.3,priority:2,notes:[{f:440,to:660,d:.18,g:.03},{f:660,to:330,d:.27,g:.02,at:.12}]},
    reactionBriarLock:{gap:.3,priority:2,notes:[{noise:true,filter:'bandpass',cut:500,d:.15,g:.036},{f:180,to:130,wave:'triangle',d:.19,g:.028}]},
    reactionIcebreaker:{gap:.3,priority:2,notes:[{noise:true,filter:'highpass',cut:3300,d:.16,g:.042},{f:1760,to:440,d:.2,g:.035}]},
    reactionExecutionFan:{gap:.3,priority:2,notes:[{f:410,to:92,wave:'triangle',d:.22,g:.045},{noise:true,filter:'bandpass',cut:1250,d:.13,g:.03}]},
    reactionFrozenBarrage:{gap:.3,priority:2,notes:[{f:1400,to:700,d:.14,g:.027},{f:1750,to:580,d:.19,g:.026,at:.05},{noise:true,filter:'highpass',cut:2400,d:.15,g:.026}]},
    reactionLunarFinisher:{gap:.3,priority:2,notes:[{f:620,to:155,wave:'triangle',d:.3,g:.05},{f:1240,to:310,d:.22,g:.035,at:.06}]},
    gameover:{gap:1,priority:3,notes:[0,1,2].map(i=>({f:[261.63,196,130.81][i],d:.5,g:.05,at:i*.19}))}
  });
  N.AudioEngine=AudioEngine;
})();
