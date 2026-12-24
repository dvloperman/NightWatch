/* DOM layer: boot typing, menus, settings, HUD, ticker, toasts, endings. */
NW.UI = (function(){
  var $=function(id){ return document.getElementById(id); };
  var el={}, toastT=0, tickerT=0, hudAcc=0, bootTimer=null, setReturn='menu';
  var SCREENS=['preload','scrBoot','scrMenu','scrBrief','scrHow','scrSettings','scrPause','scrEnd','scrErr'];

  function show(name){
    SCREENS.forEach(function(s){ $(s).classList.toggle('on',s===name); });
  }
  function showNone(){ SCREENS.forEach(function(s){ $(s).classList.remove('on'); }); }

  function fatal(title,msg){
    showNone(); $('scrErr').classList.add('on');
    $('errTitle').textContent=title; $('errMsg').textContent=msg;
  }
  function init(){
    ['hudCam','hudLoc','hudClock','hudSig','hudProto','hudInc','intBar','ticker','toast',
     'toastTitle','toastDesc','phaseChip','btnMute'].forEach(function(k){ el[k]=$(k); });
    document.querySelectorAll('.camBtn').forEach(function(b){
      b.addEventListener('click',function(){ NW.Audio.unlock(); NW.Game.switchCam(+b.dataset.cam); });
    });
    $('btnStart').addEventListener('click',function(){ NW.Audio.unlock(); NW.Audio.cue('uiClick'); syncBrief(); show('scrBrief'); });
    $('btnHow').addEventListener('click',function(){ NW.Audio.unlock(); NW.Audio.cue('uiClick'); show('scrHow'); });
    $('btnAudio').addEventListener('click',function(){ NW.Audio.unlock(); openSettings('menu','AUDIO'); });
    $('btnGfx').addEventListener('click',function(){ NW.Audio.unlock(); openSettings('menu','GRAPHICS'); });
    $('btnHowBack').addEventListener('click',function(){ show('scrMenu'); });
    $('btnBriefBack').addEventListener('click',function(){ show('scrMenu'); });
    $('btnBegin').addEventListener('click',function(){ NW.Audio.unlock(); NW.Game.start(); });
    document.querySelectorAll('#diffRow .chip').forEach(function(c){
      c.addEventListener('click',function(){
        NW.Settings.set({diff:c.dataset.diff});
        document.querySelectorAll('#diffRow .chip').forEach(function(x){ x.classList.toggle('on',x===c); });
        syncBrief(); NW.Audio.cue('uiClick');
      });
    });
    $('btnMute').addEventListener('click',function(){
      NW.Audio.unlock(); NW.Settings.set({muted:!NW.Settings.get().muted});
    });
    $('btnPause').addEventListener('click',function(){ NW.Game.togglePause(); });
    $('btnCfg').addEventListener('click',function(){
      NW.Audio.unlock();
      if(NW.Game.state==='playing'){ NW.Game.pause(false); openSettings('scrPause','SETTINGS'); }
      else if(NW.Game.state==='paused') openSettings('scrPause','SETTINGS');
      else openSettings('scrMenu','SETTINGS');
    });
    $('btnResume').addEventListener('click',function(){ NW.Game.resume(); });
    $('btnRestartP').addEventListener('click',function(){ NW.Game.start(); });
    $('btnMenuP').addEventListener('click',function(){ NW.Game.quitToMenu(); });
    $('btnCfgP').addEventListener('click',function(){ openSettings('scrPause','SETTINGS'); });
    $('btnRestartE').addEventListener('click',function(){ NW.Game.start(); });
    $('btnMenuE').addEventListener('click',function(){ NW.Game.quitToMenu(); });
    $('btnSetBack').addEventListener('click',function(){
      show(setReturn==='scrPause'?'scrPause':'scrMenu');
    });
    [['rngMaster','master','outMaster'],['rngAmb','amb','outAmb'],['rngSfx','sfx','outSfx']].forEach(function(v){
      $(v[0]).addEventListener('input',function(){
        var v2=+$(v[0]).value; $(v[2]).textContent=v2;
        var p={}; p[v[1]]=v2; NW.Settings.set(p);
      });
    });
    [['chkReduced','reduced'],['chkAdaptive','adaptive'],['chkScan','scan'],['chkJitter','jitter']].forEach(function(v){
      $(v[0]).addEventListener('change',function(){ var p={}; p[v[1]]=$(v[0]).checked; NW.Settings.set(p); });
    });
    document.querySelectorAll('#gfxRow .chip').forEach(function(c){
      c.addEventListener('click',function(){
        NW.Settings.set({gfx:c.dataset.gfx});
        document.querySelectorAll('#gfxRow .chip').forEach(function(x){ x.classList.toggle('on',x===c); });
        NW.Audio.cue('uiClick');
      });
    });
    NW.Settings.onChange(function(s){
      el.btnMute.textContent=s.muted?'SND OFF':'SND ON';
      el.btnMute.setAttribute('aria-pressed',s.muted?'true':'false');
      NW.Audio.applySettings(); NW.PSX.applyGraphics();
    });
    syncControls();
  }
  function syncControls(){
    var s=NW.Settings.get();
    $('rngMaster').value=s.master; $('outMaster').textContent=s.master;
    $('rngAmb').value=s.amb; $('outAmb').textContent=s.amb;
    $('rngSfx').value=s.sfx; $('outSfx').textContent=s.sfx;
    $('chkReduced').checked=s.reduced; $('chkAdaptive').checked=s.adaptive;
    $('chkScan').checked=s.scan; $('chkJitter').checked=s.jitter;
    document.querySelectorAll('#gfxRow .chip').forEach(function(x){ x.classList.toggle('on',x.dataset.gfx===s.gfx); });
    document.querySelectorAll('#diffRow .chip').forEach(function(x){ x.classList.toggle('on',x.dataset.diff===s.diff); });
    el.btnMute.textContent=s.muted?'SND OFF':'SND ON';
  }
  function syncBrief(){
    $('briefReq').textContent=NW.Settings.DIFF[NW.Settings.get().diff].req;
  }
  function openSettings(ret,mode){
    setReturn=ret; syncControls();
    $('setAudio').style.display=(mode==='GRAPHICS')?'none':'block';
    $('setGfx').style.display=(mode==='AUDIO')?'none':'block';
    $('setTitle').textContent=mode||'SETTINGS';
    show('scrSettings');
  }
  function boot(done){
    show('scrBoot');
    var lines=['SENTRA VT-5 SECURITY TERMINAL','BIOS 5.1.7 — TAPE UNIT OK',
      'INITIALIZING CAMERA NETWORK...','CAMERA NETWORK: 5/5 ONLINE',
      'PROPERTY STATUS: INACTIVE [7 YRS]','AUDIO SUBSYSTEM: READY',
      'PROTOCOL 5: ENABLED','> NIGHT OPERATOR REQUIRED_'];
    var li=0, ci=0, out='';
    function finish(){
      if(bootTimer){ clearTimeout(bootTimer); bootTimer=null; }
      $('scrBoot').removeEventListener('click',finish);
      done();
    }
    $('scrBoot').addEventListener('click',finish);
    function step(){
      if(li>=lines.length){ bootTimer=setTimeout(finish,500); return; }
      out+=lines[li][ci]||''; ci++;
      if(ci>lines[li].length){ out+='\n'; li++; ci=0; bootTimer=setTimeout(step,240); }
      else bootTimer=setTimeout(step,14);
      $('bootText').textContent=out;
    }
    step();
  }
  function enterMenu(){ document.body.className='state-menu'; show('scrMenu'); }
  function enterGame(){ document.body.className='state-playing'; showNone(); camButtons(0); }
  function camButtons(i){
    document.querySelectorAll('.camBtn').forEach(function(b){ b.classList.toggle('on',+b.dataset.cam===i); });
  }
  function pause(auto){
    $('pauseTitle').textContent=auto?'FEED SUSPENDED':'SIGNAL HELD';
    $('pauseNote').textContent=auto?'Tab inactive. The tape kept rolling without you.':'The tape keeps rolling. The night does not wait forever.';
    show('scrPause');
  }
  function resume(){ showNone(); }
  function ticker(msg,cls){
    el.ticker.textContent='['+NW.Game.clockStr()+'] '+msg;
    el.ticker.className=cls||''; tickerT=7;
  }
  function toast(title,desc,ok){
    el.toastTitle.textContent=title; el.toastDesc.textContent=desc;
    el.toast.className='on '+(ok?'ok':'bad'); toastT=4.5;
  }
  function hud(){
    var G=NW.Game, cam=NW.Cams.current, m=NW.Cams.META[cam];
    el.hudCam.innerHTML='CAM '+m.id+' <span id="hudLoc">'+m.loc+'</span>';
    el.hudClock.textContent=G.clockStr();
    var n=Math.round(NW.Cams.signal()/20);
    el.hudSig.textContent='SIG '+'▮'.repeat(n)+'▯'.repeat(5-n);
    var integ=G.integrity, proto, cls;
    if(G.phase===2||integ<=33){ proto='CRITICAL'; cls='bad'; }
    else if(G.phase===1||integ<=66){ proto='DEGRADED'; cls='warn'; }
    else { proto='STABLE'; cls=''; }
    el.hudProto.textContent='PROTOCOL: '+proto; el.hudProto.className=cls;
    el.hudInc.textContent='INCIDENTS '+G.documented+'/'+G.required;
    el.intBar.style.width=Math.max(0,integ)+'%';
    el.intBar.className=integ<=33?'bad':(integ<=66?'warn':'');
    el.phaseChip.textContent='PHASE '+(G.phase+1)+' — '+['MONITORING','SIGNAL INSTABILITY','PROTOCOL FAILURE'][G.phase];
    el.phaseChip.className=G.phase===2?'p2':(G.phase===1?'p1':'');
  }
  function end(win,reason,stats){
    var e=$('scrEnd');
    e.classList.toggle('fail',!win);
    $('endTitle').textContent=win?'SHIFT COMPLETE':'PROTOCOL FAILURE';
    $('endSub').textContent=win?'INCIDENT ARCHIVE SAVED':(reason==='docs'?'INSUFFICIENT DOCUMENTATION — MONITORING CONNECTION LOST':'MONITORING CONNECTION LOST');
    $('endStats').innerHTML=
      '<span>LOGGED</span><b>'+stats.doc+'/'+stats.req+'</b>'+
      '<span>LAPSED</span><b>'+stats.missed+'</b>'+
      '<span>FALSE REPORTS</span><b>'+stats.fals+'</b>'+
      '<span>INTEGRITY</span><b>'+Math.max(0,Math.round(stats.integ))+'%</b>';
    $('endRate').textContent=win?(stats.doc>=stats.req+4?'RATING: EXEMPLARY WATCH':'RATING: SHIFT SURVIVED'):'RATING: OPERATOR LOST';
    show('scrEnd');
  }
  function lost(b){ $('lostNote').classList.toggle('on',b); }
  function update(dt){
    if(toastT>0){ toastT-=dt; if(toastT<=0) el.toast.className=''; }
    if(tickerT>0){ tickerT-=dt; if(tickerT<=0){ el.ticker.textContent='['+NW.Game.clockStr()+'] MONITORING…'; el.ticker.className=''; } }
    hudAcc+=dt;
    if(hudAcc>0.2){ hudAcc=0; if(NW.Game.state==='playing'||NW.Game.state==='paused'||NW.Game.state==='ending') hud(); }
  }
  return { init:init, boot:boot, enterMenu:enterMenu, enterGame:enterGame, camButtons:camButtons,
           pause:pause, resume:resume, ticker:ticker, toast:toast, hud:hud, end:end,
           lost:lost, update:update, fatal:fatal, showNone:showNone };
})();