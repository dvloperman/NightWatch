/* Bootstrap: engine -> scenes -> systems -> input -> single rAF loop. */
NW.main = function(){
  if(NW._booted) return; NW._booted=true;
  var canvas=document.getElementById('feed');
  if(!NW.PSX.init(canvas)){
    NW.UI.fatal('VIDEO HARDWARE FAULT','WebGL is unavailable on this browser/device. Enable hardware acceleration or try another browser.');
    return;
  }
  var scenes=NW.Scenes.buildAll();
  NW.Entity.build();
  NW.Anomaly.init(scenes);
  NW.Cams.init();
  NW.UI.init();
  NW.Game.init();

  var wrap=document.getElementById('feedwrap');
  function fit(){
    var r=wrap.getBoundingClientRect();
    NW.PSX.resize(r.width,r.height);
  }
  if(window.ResizeObserver) new ResizeObserver(fit).observe(wrap);
  window.addEventListener('resize',fit);
  window.addEventListener('orientationchange',function(){ setTimeout(fit,120); });
  fit();

  canvas.addEventListener('pointerdown',function(e){
    NW.Audio.unlock();
    if(NW.Game.state!=='playing') return;
    var r=canvas.getBoundingClientRect();
    var ndc=new THREE.Vector2(((e.clientX-r.left)/r.width)*2-1, -((e.clientY-r.top)/r.height)*2+1);
    NW.Game.tryReport(ndc);
  });
  document.addEventListener('pointerdown',function(){ NW.Audio.unlock(); },{capture:true});
  document.addEventListener('keydown',function(e){
    var k=e.key;
    if(k>='1'&&k<='5'){ NW.Audio.unlock(); NW.Game.switchCam(+k-1); }
    else if(k==='p'||k==='P'||k==='Escape'){ NW.Game.togglePause(); }
    else if(k==='m'||k==='M'){ NW.Settings.set({muted:!NW.Settings.get().muted}); }
    else if((k==='r'||k==='R') && (NW.Game.state==='paused'||NW.Game.state==='ending')){ NW.Game.start(); }
  });
  document.addEventListener('visibilitychange',function(){
    if(document.hidden && NW.Game.state==='playing') NW.Game.pause(true);
  });

  document.getElementById('preload').classList.remove('on');
  NW.UI.boot(function(){ NW.Game.toMenu(); });

  var last=performance.now();
  function frame(now){
    requestAnimationFrame(frame);
    var dt=Math.min(0.05,(now-last)/1000); last=now;
    NW.PSX.tick(dt);
    NW.Game.update(dt);
    NW.UI.update(dt);
    NW.Game.render();
  }
  requestAnimationFrame(frame);
};