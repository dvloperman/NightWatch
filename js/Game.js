/* State machine + scoring + endings. Single clock drives every system. */
NW.Game = (function(){
  var state='boot', t=0, phase=0, integrity=100, documented=0, missed=0, fals=0;
  var required=8, diff=null, lastAttempt=-9, gAmt=0, gT=0;
  var endT=0, endWin=false, endNoise=0, endBlack=0, endRoll=0, endScared=false;
  var attractT=0, attractCam=0, cameoT=0, menuT=0;
  var ATTRACT=[4,1,2,0,3];
  var fx={ noise:0, glitch:0, roll:0, black:0, tint:new THREE.Vector3(1,1,1) };

  function init(){ state='boot'; }
  function clockStr(){
    var m=Math.min(360,Math.floor(t));
    return ('0'+Math.floor(m/60)).slice(-2)+':'+('0'+(m%60)).slice(-2);
  }
  function toMenu(){
    state='menu'; menuT=0; attractT=0; attractCam=0; cameoT=rnd(6,12);
    NW.UI.enterMenu(); NW.Audio.setMode('menu');
  }
  function rnd(a,b){ return a+Math.random()*(b-a); }
  function start(){
    diff=NW.Settings.DIFF[NW.Settings.get().diff];
    required=diff.req;
    t=0; phase=0; integrity=100; documented=0; missed=0; fals=0;
    lastAttempt=-9; gAmt=0; gT=0; endT=0; endNoise=0; endBlack=0; endRoll=0; endScared=false;
    NW.Anomaly.reset(); NW.Scenes.resetAll(); NW.Director.reset(diff);
    NW.Cams.init(); NW.Audio.setMode('game'); NW.Audio.switchCam(0,true); NW.Audio.setPhase(0);
    NW.UI.enterGame(); NW.UI.hud();
    NW.UI.ticker('SHIFT START — DOCUMENT '+required+' INCIDENTS BEFORE 06:00','ok');
    state='playing';
  }
  function switchCam(i){ if(state==='playing') NW.Cams.switchTo(i,false); }
  function glitch(amt,dur){ gAmt=Math.max(gAmt,amt); gT=Math.max(gT,dur); }
  function ticker(msg,cls){ NW.UI.ticker(msg,cls); }
  function tryReport(ndc){
    if(state!=='playing' || t-lastAttempt<0.7 || NW.Cams.transition>0.5) return;
    lastAttempt=t;
    var def=NW.Anomaly.report(ndc,NW.Cams.current,t);
    if(def){
      documented++; integrity=Math.min(100,integrity+3);
      NW.Audio.cue('report');
      NW.UI.toast('INCIDENT #'+('00'+documented).slice(-3)+' LOGGED — CAM 0'+(def.cam+1), def.name+' · '+def.report, true);
      ticker('INCIDENT ARCHIVED: '+def.name,'ok');
      NW.Director.grace(t);
    } else {
      fals++; integrity-=diff.fals;
      NW.Audio.cue('false');
      NW.UI.toast('NO ANOMALY AT TARGET','Verification failed. Integrity -'+diff.fals+'.',false);
      checkFail();
    }
  }
  function onExpire(def){
    missed++;
    integrity-=def.crit?diff.crit:diff.minor;
    NW.Audio.cue('lapse');
    ticker('EVENT LAPSED — CAM 0'+(def.cam+1)+' · INTEGRITY -'+(def.crit?diff.crit:diff.minor),'bad');
    checkFail();
  }
  function checkFail(){ if(integrity<=0 && state==='playing') end(false,'integ'); }
  function end(win,reason){
    state='ending'; endT=0; endWin=win; endNoise=0; endBlack=0; endRoll=0; endScared=false;
    NW.Anomaly.reset();
    if(win){ NW.Audio.cue('report'); }
    else { NW.Audio.cue('signalLoss'); }
    NW.UI.end(win,reason,{doc:documented,req:required,missed:missed,fals:fals,integ:integrity});
  }
  function pause(auto){
    if(state!=='playing') return;
    state='paused'; NW.UI.pause(auto);
    if(auto) NW.Audio.suspend();
  }
  function resume(){
    if(state!=='paused') return;
    NW.Audio.unlock(); NW.Audio.resume();
    state='playing'; NW.UI.resume();
  }
  function togglePause(){ if(state==='playing') pause(false); else if(state==='paused') resume(); }
  function quitToMenu(){
    NW.Anomaly.reset(); NW.Scenes.resetAll(); NW.Audio.resume();
    toMenu();
  }
  function onCtxLost(){ if(state==='playing') pause(true); NW.UI.lost(true); }
  function onCtxRestored(){ NW.UI.lost(false); }

  function update(dt){
    gT=Math.max(0,gT-dt); if(gT<=0) gAmt=0;
    NW.Cams.update(dt);
    var S=NW.Scenes.list[NW.Cams.current];
    if(state==='boot'){
      S.update(dt,performance.now()/1000);
      return;
    }
    if(state==='menu'){
      menuT+=dt; attractT+=dt;
      if(attractT>7){ attractT=0; attractCam=(attractCam+1)%5; NW.Cams.switchTo(ATTRACT[attractCam],true); NW.Audio.cue('staticBurst',{gain:0.12}); }
      cameoT-=dt;
      if(cameoT<=0){
        cameoT=rnd(9,16);
        var cam=NW.Cams.current, spot=['entA','entEnd','entFacade','entStairs','entFar'][cam];
        var o=NW.Scenes.list[cam].targets[spot];
        if(o){ var W=new THREE.Vector3(); o.getWorldPosition(W); NW.Entity.place(cam,W,0,1); setTimeout(function(){ if(state==='menu') NW.Entity.hide(); },3200); }
      }
      S.update(dt,menuT); NW.Entity.update(dt,menuT);
      return;
    }
    if(state==='paused') return;
    if(state==='playing'){
      t+=dt;
      var newPhase=t<120?0:(t<240?1:2);
      if(newPhase!==phase){
        phase=newPhase; NW.Audio.setPhase(phase);
        ticker(phase===1?'PROTOCOL STATE: SIGNAL INSTABILITY':'PROTOCOL STATE: FAILURE IMMINENT',phase===1?'warn':'bad');
      }
      S.update(dt,t); NW.Entity.update(dt,t);
      NW.Anomaly.update(dt,t); NW.Director.update(dt,t,phase);
      if(t>=360){ end(documented>=required, documented>=required?null:'docs'); }
      return;
    }
    if(state==='ending'){
      endT+=dt; S.update(dt,endT); NW.Entity.update(dt,endT);
      if(endWin){
        if(endT>3.5 && !endScared){
          endScared=true;
          NW.Cams.switchTo(1,true);
          var W=new THREE.Vector3(0,0,-7);
          NW.Entity.place(1,W,0,1.12);
          NW.Audio.cue('entitySwell',{gain:1});
        }
        if(endT>4.3){ endNoise=Math.min(1,(endT-4.3)/1.2); }
        if(endT>5.6 && endBlack===0){
          endBlack=1; NW.Entity.hide(); NW.Audio.cue('thump'); NW.Audio.cue('staticBurst',{gain:0.8});
        }
      } else {
        endNoise=Math.min(1,endT/1.4);
        endRoll=Math.min(0.4,endT*0.12);
        if(endT>1.6) endBlack=1;
      }
    }
  }
  function render(){
    var S=NW.Scenes.list[NW.Cams.current];
    fx.tint.copy(S.tint); fx.roll=0; fx.black=0;
    if(state==='boot'){ fx.noise=0.78; fx.glitch=0.3; }
    else if(state==='menu'){ fx.noise=0.09+NW.Cams.transition*0.85; fx.glitch=0.08; }
    else if(state==='ending'){ fx.noise=Math.min(0.95,endNoise); fx.glitch=endWin?endNoise*0.8:0.7; fx.roll=endRoll; fx.black=endBlack; }
    else {
      var sig=NW.Cams.signal();
      fx.noise=Math.min(0.95,0.035+phase*0.012+(1-sig/100)*0.10+NW.Cams.transition*0.85+(gT>0?0.12:0));
      fx.glitch=gT>0?gAmt:0.04+phase*0.05;
      if(state==='paused') fx.noise=Math.max(fx.noise,0.14);
    }
    NW.PSX.render(S.root,S.cam,fx);
  }
  return { init:init, start:start, update:update, render:render, tryReport:tryReport,
           switchCam:switchCam, glitch:glitch, ticker:ticker, onExpire:onExpire,
           pause:pause, resume:resume, togglePause:togglePause, quitToMenu:quitToMenu,
           toMenu:toMenu, onCtxLost:onCtxLost, onCtxRestored:onCtxRestored, clockStr:clockStr,
           get state(){ return state; }, get t(){ return t; }, get phase(){ return phase; },
           get integrity(){ return integrity; }, get documented(){ return documented; },
           get required(){ return required; } };
})();