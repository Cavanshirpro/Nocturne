/* SPDX-License-Identifier: AGPL-3.0-or-later
Copyright (C) 2026 Javanshir Gurbanzade. See LICENSE and NOTICE. */
(() => {
  const N=window.Nocturne;
  N.WaveUI={
    bind(g){
      const on=(id,fn)=>document.getElementById(id)?.addEventListener('click',fn);
      on('open-merchant',()=>{if(N.WaveCycle.preparing(g)&&!g.player.ascension.pendingTrial&&g.state==='playing')g.ui.openShop();});
      on('preparation-grimoire',()=>g.ui.toggleGrimoire());on('open-ascension',()=>N.AscensionUI.open(g));on('ascension-button',()=>N.AscensionUI.open(g));on('start-next-wave',()=>N.WaveCycle.start(g));
    },
    update(g){
      const panel=document.getElementById('preparation-panel');if(!panel)return;
      const preparing=N.WaveCycle.preparing(g),trial=g.player.ascension.pendingTrial;
      panel.hidden=!preparing||g.state!=='playing';if(panel.hidden)return;
      const ordeal=N.AscensionTrials.current(g),e=N.Ascension.evaluate(g.player,g),seconds=Math.ceil(trial?N.AscensionTrials.remaining(g):g.cycle.remaining),tier=N.Ascension.tier(g.player);
      const text=`${trial?(N.AscensionTrials.stage(g)?.name||ordeal.name).toUpperCase():seconds<=5?'WAVE '+(g.wave+1)+' INCOMING':'WAVE '+g.wave+' CLEARED'} · ${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;
      const heading=document.getElementById('preparation-title');if(heading.textContent!==text)heading.textContent=text;
      const guard=trial?N.AscensionTrials.guardState(g):null,guardHud=document.getElementById('guard-pulse-hud');
      if(guardHud){guardHud.hidden=!guard;panel.dataset.guard=guard?.code||'';if(guard){guardHud.dataset.state=guard.code;document.getElementById('guard-pulse-action').textContent=guard.title;document.getElementById('guard-pulse-clock').textContent=guard.left.toFixed(1)+'s';document.getElementById('guard-pulse-fill').style.width=N.clamp(1-guard.left/guard.cycleTime,0,1)*100+'%';document.getElementById('guard-pulse-window').style.width=guard.windowTime/guard.cycleTime*100+'%';document.getElementById('guard-pulse-hint').textContent=guard.hint;document.getElementById('guard-pulse-progress').textContent=guard.completed+' / '+guard.count+' blocked · '+(guard.inside?'IN WARD':'OUTSIDE WARD')+(guard.cooldown>0?' · Aegis '+guard.cooldown.toFixed(1)+'s':'');}}
      const echo=trial?N.AscensionTrials.echoGuide(g):null,echoHud=document.getElementById('echo-counter-hud');
      if(echoHud){echoHud.hidden=!echo;panel.dataset.echo=echo?.phase||'';if(echo){echoHud.dataset.state=echo.phase;echoHud.style.setProperty?.('--spell-color',echo.color);
        const set=(id,value)=>{const el=document.getElementById(id);if(el.textContent!==value)el.textContent=value;};
        set('echo-counter-phase',echo.phase==='exposed'?'EXPOSED · COUNTER WINDOW':echo.phase==='spent'?'COUNTER SPENT':'SHIELDED · '+echo.pattern);
        set('echo-counter-clock',echo.until.toFixed(1)+'s');set('echo-required-spell',echo.icon+' '+echo.name);
        set('echo-charge-value','Charge '+Math.floor(echo.charge*100)+'%');set('echo-charge-min','Required '+echo.minimum+'%');
        document.getElementById('echo-charge-fill').style.width=echo.charge*100+'%';document.getElementById('echo-charge-threshold').style.left=echo.minimum+'%';
        set('echo-counter-action',echo.action);set('echo-counter-hint',echo.hint+(echo.recovery>0?' · Recovery '+echo.recovery.toFixed(1)+'s':''));
        set('echo-counter-progress',echo.progress+'/'+echo.count+' counters'+(echo.benchmark?' · '+echo.benchmark.done+'/'+echo.benchmark.total+' attack budget':''));
      }}
      const details=document.getElementById('preparation-detail'),value=trial?(trial.arena?N.AscensionTrials.instruction(g):'Move '+Math.floor(trial.distance)+' / '+ordeal.distance+' · Dash '+Math.max(0,g.stats.dashes-trial.startDashes)+ ' / '+ordeal.dashes+(ordeal.turns?' · Turns '+(trial.turns||0)+' / '+ordeal.turns:'')):`◈ ${N.fmt(g.player.gold)} · TIER ${tier.name} · ${e.requirements.filter(r=>r.completed).length}/${e.requirements.length} next requirements · ${g.player.progress.preparedOath?N.OATHS[g.player.progress.preparedOath].name:'No oath prepared'}`;
      if(details.textContent!==value)details.textContent=value;details.hidden=!!guard||!!echo;
      panel.dataset.warning=!trial&&seconds<=5?'imminent':!trial&&seconds<=15?'soon':'calm';
      for(const id of ['start-next-wave','open-merchant'])document.getElementById(id).disabled=!!trial;
      document.getElementById('power-hud').hidden=!trial;
      document.getElementById('wave-status').textContent=trial?'ASCENSION TRIAL':'EXPLORABLE PREPARATION';
      document.getElementById('timer').textContent=trial?'TRIAL':`NEXT ${seconds}s`;
    }
  };
})();
