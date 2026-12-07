/* SPDX-License-Identifier: AGPL-3.0-or-later
Copyright (C) 2026 Javanshir Gurbanzade. See LICENSE and NOTICE. */
(() => {
  'use strict';const N=window.Nocturne,TAU=Math.PI*2;
  const labels={pursuit:'HUNTER SIGIL',ring:'RIFT SHOCKWAVE',pincer:'TWIN SEALS',collapse:'DOMINION COLLAPSE'};
  const profiles=[
    {min:1,name:'Ember Executioner',cycle:7.2,windup:1.25,patterns:['pursuit','pincer','ring'],orbit:118},
    {min:2,name:'Ash Inquisitor',cycle:7.1,windup:1.2,patterns:['pincer','ring','pursuit'],orbit:124},
    {min:4,name:'Hollow Echo',cycle:7,windup:1.25,patterns:['pursuit','ring'],orbit:128},
    {min:6,name:'Briar Warden',cycle:6.6,windup:1.2,patterns:['pincer','pursuit','ring'],orbit:146},
    {min:8,name:'Veil Sovereign',cycle:6.2,windup:1.15,patterns:['ring','pincer','pursuit'],orbit:158},
    {min:10,name:'Dread Sovereign',cycle:5.9,windup:1.1,patterns:['pursuit','collapse','pincer','ring'],orbit:164},
    {min:12,name:'Dominion Arbiter',cycle:5.6,windup:1.05,patterns:['collapse','ring','pincer','pursuit'],orbit:172}
  ];
  const final={name:'Sovereign Core',cycle:5.4,windup:1,patterns:['collapse','pincer','ring','pursuit'],orbit:180};
  N.AscensionGuardian={
    profile(c,s){const n=N.ASCENSION_BY_ID[c.tierId].order;return s.name==='Sovereign Core'?final:[...profiles].reverse().find(p=>n>=p.min)||profiles[0];},
    volleys(c,s){return N.ASCENSION_BY_ID[c.tierId].order>=6||s.name==='Sovereign Core'?3:2;},
    benchmark(g){
      const normal=N.Difficulty.boss(g),tier=N.Warfare.tier(g),interval=1.15+3.8/(1+.45*tier);
      const normalAttacks=Math.ceil(normal.fightSeconds/interval);
      return {normalSeconds:normal.fightSeconds,normalAttacks,requiredAttacks:normalAttacks*5};
    },
    counterGoal(c,s,budget){return Math.ceil(budget.requiredAttacks/this.volleys(c,s));},
    state(c,s,a){
      const profile=this.profile(c,s),cycle=Math.floor(a.time/profile.cycle),time=a.time-cycle*profile.cycle;
      const volleys=this.volleys(c,s),gap=1.05,exposure=(volleys-1)*gap+profile.windup+.32,open=time>=exposure;
      const pattern=profile.patterns[(cycle*volleys+Math.min(volleys-1,Math.floor(time/gap))+(s.name==='Sovereign Core'?1:0))%profile.patterns.length];
      const angle=a.index*.85+cycle*1.73+Math.min(1,time/exposure)*1.73;
      return {profile,cycle,time,open,volleys,gap,counterReady:open&&a.counterCycle!==cycle&&a.attackCycle===cycle&&a.attackStep===volleys,pattern,label:labels[pattern],x:a.x+Math.cos(angle)*profile.orbit,y:a.y+Math.sin(angle)*profile.orbit,radius:36,until:open?profile.cycle-time:exposure-time};
    },
    arenaRadius(c,s,a){
      if(s.kind!=='echo')return c.arenaRadius;
      const n=N.ASCENSION_BY_ID[c.tierId].order,shrink=s.name==='Sovereign Core'?105:n>=10?70:n>=8?50:n>=4?35:20;
      return c.arenaRadius-shrink*Math.min(1,a.time/Math.max(1,s.limit*.65));
    },
    attack(g,c,s,a){
      const b=this.state(c,s,a),p=g.player,n=N.ASCENSION_BY_ID[c.tierId].order;
      if(b.open)return;
      if(a.attackCycle!==b.cycle){a.attackCycle=b.cycle;a.attackStep=0;}
      if(a.attackStep>=b.volleys||b.time+1e-9<a.attackStep*b.gap)return;
      const step=a.attackStep++,pattern=b.profile.patterns[(b.cycle*b.volleys+step+(s.name==='Sovereign Core'?1:0))%b.profile.patterns.length];
      const delay=b.profile.windup,duration=.25;
      const hazard=(x,y,r,options={})=>g.combat.hazard(x,y,r,delay,0,duration,options);
      if(pattern==='pursuit')hazard(p.x+p.lastX*34,p.y+p.lastY*34,75+n*2);
      else if(pattern==='ring')hazard(b.x,b.y,200+n*2,{kind:'ring',inner:70,angle:Math.atan2(p.y-b.y,p.x-b.x)+.9,gap:1.35});
      else if(pattern==='pincer'){
        const angle=Math.atan2(p.y-b.y,p.x-b.x)+Math.PI/2,r=65+n;
        for(const side of [-1,1])hazard(p.x+Math.cos(angle)*r*.8*side,p.y+Math.sin(angle)*r*.8*side,r);
      }else hazard(a.x,a.y,c.arenaRadius,{kind:'ring',inner:190,angle:Math.atan2(p.y-a.y,p.x-a.x)+Math.PI/2,gap:1.1});
      g.ui.toast(labels[pattern]+' · volley '+(step+1)+'/'+b.volleys);
    },
    draw(g,ctx,c,s,a){
      const b=this.state(c,s,a),color=b.counterReady?'#b8eedc':b.open?'#d9c18a':'#e3a0b5';
      ctx.save();ctx.translate(b.x,b.y);
      ctx.strokeStyle=color;ctx.fillStyle=b.open?'#3f786d88':'#5f344fbb';ctx.lineWidth=3;
      ctx.beginPath();for(let i=0;i<8;i++){const angle=i*TAU/8-Math.PI/2,r=i%2===0?39:25,x=Math.cos(angle)*r,y=Math.sin(angle)*r;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.closePath();ctx.fill();ctx.stroke();
      ctx.beginPath();ctx.arc(0,0,13,0,TAU);ctx.fillStyle=color;ctx.fill();
      ctx.setLineDash(b.open?[]:[5,4]);ctx.beginPath();ctx.arc(0,0,46,0,TAU);ctx.stroke();ctx.setLineDash([]);
      const width=132;ctx.fillStyle='#353b44';ctx.fillRect(-width/2,-61,width,6);ctx.fillStyle=color;ctx.fillRect(-width/2,-61,width*Math.max(0,1-a.progress/s.count),6);
      ctx.font='bold 12px Arial';ctx.textAlign='center';ctx.fillStyle=color;ctx.fillText(b.profile.name.toUpperCase()+' · '+a.progress+'/'+s.count,0,-72);
      const guide=N.AscensionTrials.echoGuide(g);ctx.strokeStyle='#111923';ctx.lineWidth=4;
      const state=b.counterReady?'EXPOSED · '+b.until.toFixed(1)+'s':b.open?'COUNTER SPENT · '+b.until.toFixed(1)+'s':'SHIELDED · '+b.label;
      ctx.strokeText(state,0,65);ctx.fillText(state,0,65);
      if(guide){ctx.font='bold 15px Arial';ctx.fillStyle=guide.color;const spell='Required: '+guide.name;ctx.strokeText(spell,0,-91);ctx.fillText(spell,0,-91);ctx.font='bold 11px Arial';const charge='CHARGE ≥ '+guide.minimum+'%';ctx.strokeText(charge,0,83);ctx.fillText(charge,0,83);}
      ctx.restore();
    }
  };
})();
