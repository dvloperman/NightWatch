/* Layered procedural audio. Everything is synthesized: drones, wind, hum,
   positional cues, convolution reverb from a generated impulse. No files. */
NW.Audio = (function(){
  var ctx=null, master, comp, ambBus, sfxBus, uiBus, verb, verbG, noiseBuf;
  var layers=[], droneG, bedG, buzzG=null, cur=-1, inited=false;
  function S(){ return NW.Settings.get(); }
  function now(){ return ctx.currentTime; }
  function g(v){ var n=ctx.createGain(); n.gain.value=v; return n; }
  function vol(){ return S().reduced ? 0.6 : 1; }
  function pan(p){
    if (ctx.createStereoPanner){ var n=ctx.createStereoPanner(); n.pan.value=Math.max(-1,Math.min(1,p||0)); return n; }
    return g(1);
  }
  function route(node,p,send,bus){
    var pn=pan(p); node.connect(pn); pn.connect(bus||sfxBus);
    if (send>0){ var sg=g(send); pn.connect(sg); sg.connect(verb); }
  }
  function env(gn,t0,a,peak,d){
    var p=gn.gain;
    p.setValueAtTime(0.0001,t0);
    p.linearRampToValueAtTime(Math.max(0.0002,peak),t0+a);
    p.exponentialRampToValueAtTime(0.0001,t0+a+d);
  }
  function cleanup(n){ n.onended=function(){ try{ n.disconnect(); }catch(e){} }; }
  function tone(o){
    if(!ctx) return;
    var t0=now()+(o.at||0), a=o.a||0.005, d=o.d||0.3;
    var os=ctx.createOscillator(); os.type=o.type||'sine';
    os.frequency.setValueAtTime(o.f||440,t0);
    if(o.f1) os.frequency.exponentialRampToValueAtTime(Math.max(1,o.f1),t0+(o.slide||a+d));
    var head=os;
    if(o.filter){ var f=ctx.createBiquadFilter(); f.type=o.filter; f.frequency.value=o.ff||1000; f.Q.value=o.q||1; os.connect(f); head=f; }
    var gn=g(0); head.connect(gn);
    env(gn,t0,a,(o.g||0.2)*vol()*(o.gv==null?1:o.gv),d);
    route(gn,o.pan,o.send,o.bus);
    os.start(t0); os.stop(t0+a+d+0.15); cleanup(os);
  }
  function noise(o){
    if(!ctx) return;
    var t0=now()+(o.at||0), a=o.a||0.004, d=o.d||0.3;
    var src=ctx.createBufferSource(); src.buffer=noiseBuf; src.playbackRate.value=o.rate||1;
    var f=ctx.createBiquadFilter(); f.type=o.filter||'bandpass'; f.frequency.setValueAtTime(o.ff||1000,t0); f.Q.value=o.q||1;
    if(o.f1) f.frequency.exponentialRampToValueAtTime(Math.max(20,o.f1),t0+a+d);
    var gn=g(0); src.connect(f); f.connect(gn);
    env(gn,t0,a,(o.g||0.2)*vol()*(o.gv==null?1:o.gv),d);
    route(gn,o.pan,o.send,o.bus);
    src.start(t0); src.stop(t0+a+d+0.15); cleanup(src);
  }
  function makeBuffers(){
    var sr=ctx.sampleRate, len=sr*2, b=ctx.createBuffer(1,len,sr), d=b.getChannelData(0);
    for(var i=0;i<len;i++) d[i]=Math.random()*2-1;
    noiseBuf=b;
    var il=Math.floor(sr*2.4), ib=ctx.createBuffer(2,il,sr);
    for(var c=0;c<2;c++){ var ch=ib.getChannelData(c), prev=0;
      for(var j=0;j<il;j++){ var w=(Math.random()*2-1)*Math.pow(1-j/il,2.8); prev=prev*0.35+w*0.65; ch[j]=prev; } }
    verb.buffer=ib;
  }
  function loopNoise(filter,ff,q,rate){
    var src=ctx.createBufferSource(); src.buffer=noiseBuf; src.loop=true; src.playbackRate.value=rate||1;
    var f=ctx.createBiquadFilter(); f.type=filter; f.frequency.value=ff; f.Q.value=q;
    src.connect(f); src.start();
    return { src:src, filter:f };
  }
  function lfo(freq,depth,target){
    var o=ctx.createOscillator(); o.frequency.value=freq;
    var gn=g(depth); o.connect(gn); gn.connect(target); o.start();
  }
  function buildDrone(){
    droneG=g(0.08);
    var lp=ctx.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=170;
    [[55,'triangle',0.5],[55.7,'triangle',0.5],[110.3,'sine',0.18]].forEach(function(v){
      var o=ctx.createOscillator(); o.type=v[1]; o.frequency.value=v[0];
      var og=g(v[2]); o.connect(og); og.connect(lp); o.start();
    });
    lp.connect(droneG); droneG.connect(ambBus);
    lfo(0.06,0.028,droneG.gain);
    var bed=loopNoise('highpass',2600,0.7,1); bedG=g(0); bed.filter.connect(bedG); bedG.connect(ambBus);
  }
  function windLayer(ff,base,rate){
    var L={ gain:g(0), base:base };
    var w=loopNoise('bandpass',ff,0.6,rate); var wg=g(0.6);
    w.filter.connect(wg); wg.connect(L.gain);
    lfo(0.07,0.28,wg.gain); lfo(0.045,ff*0.45,w.filter.frequency);
    var lo=loopNoise('lowpass',210,0.8,0.8); var lg=g(0.3);
    lo.filter.connect(lg); lg.connect(L.gain);
    L.gain.connect(ambBus); return L;
  }
  function humLayer(hz,room){
    var L={ gain:g(0), base:1 };
    var o=ctx.createOscillator(); o.type='sine'; o.frequency.value=hz;
    var og=g(0.05); o.connect(og); og.connect(L.gain); o.start();
    var o2=ctx.createOscillator(); o2.type='sine'; o2.frequency.value=hz*2;
    var o2g=g(0.02); o2.connect(o2g); o2g.connect(L.gain); o2.start();
    var rt=loopNoise('lowpass',room,0.7,0.9); var rg=g(0.09);
    rt.filter.connect(rg); rg.connect(L.gain);
    L.gain.connect(ambBus); return L;
  }
  function buildLayers(){
    layers[0]=windLayer(520,0.5,1);            // forest
    layers[1]=humLayer(120,300);               // corridor
    var bz=ctx.createOscillator(); bz.type='square'; bz.frequency.value=100;
    buzzG=g(0); bz.connect(buzzG); buzzG.connect(layers[1].gain); bz.start();
    layers[2]=windLayer(720,0.34,1.1);         // courtyard
    layers[3]=humLayer(62,240);                // lobby
    layers[4]=windLayer(320,0.6,0.7);          // deep forest
    var sub=ctx.createOscillator(); sub.type='sine'; sub.frequency.value=36;
    var sg=g(0.05); sub.connect(sg); sg.connect(layers[4].gain); sub.start();
  }
  function init(){
    if(inited) return true;
    var AC=window.AudioContext||window.webkitAudioContext;
    if(!AC) return false;
    try{ ctx=new AC(); }catch(e){ return false; }
    comp=ctx.createDynamicsCompressor();
    comp.threshold.value=-18; comp.ratio.value=4; comp.attack.value=0.004; comp.release.value=0.24;
    master=g(0.8); master.connect(comp); comp.connect(ctx.destination);
    ambBus=g(0.7); ambBus.connect(master);
    sfxBus=g(0.8); sfxBus.connect(master);
    uiBus=g(0.9); uiBus.connect(master);
    verb=ctx.createConvolver(); verbG=g(0.35); verb.connect(verbG); verbG.connect(master);
    makeBuffers(); buildDrone(); buildLayers();
    inited=true; applySettings(); setMode('menu');
    if(ctx.state==='suspended') ctx.resume();
    return true;
  }
  function unlock(){ if(!inited) init(); else if(ctx && ctx.state==='suspended') ctx.resume(); }
  function applySettings(){
    if(!ctx) return;
    var s=S(), t=now();
    master.gain.setTargetAtTime(s.muted?0:(s.master/100),t,0.05);
    ambBus.gain.setTargetAtTime(s.amb/100,t,0.08);
    sfxBus.gain.setTargetAtTime(s.sfx/100,t,0.08);
  }
  function setMode(m){
    if(!ctx) return;
    bedG.gain.setTargetAtTime(m==='menu'?0.012:0,now(),0.5);
    droneG.gain.setTargetAtTime(m==='menu'?0.06:0.09,now(),0.8);
    if(m==='menu'){ layers.forEach(function(L){ L.gain.gain.setTargetAtTime(0,now(),0.4); }); cur=-1; }
    else if(cur>=0) switchCam(cur,true);
  }
  function switchCam(i,silent){
    if(!ctx) return;
    layers.forEach(function(L,k){ L.gain.gain.setTargetAtTime(k===i?L.base:0,now(),0.35); });
    cur=i;
    if(!silent) cue('switch');
  }
  function setPhase(p){ if(ctx) droneG.gain.setTargetAtTime(0.09+p*0.035,now(),1.2); }
  function setBuzz(v){ if(buzzG) buzzG.gain.setTargetAtTime(v*0.016*vol(),now(),0.05); }
  function suspend(){ if(ctx&&ctx.state==='running') ctx.suspend(); }
  function resume(){ if(ctx&&ctx.state==='suspended') ctx.resume(); }

  function cue(key,o){
    if(!ctx || S().muted) return;
    o=o||{}; var p=o.pan||0, gv=o.gain==null?1:o.gain;
    switch(key){
      case 'switch':
        tone({type:'square',f:1500,d:0.02,g:0.05,gv:gv,bus:uiBus});
        noise({filter:'highpass',ff:1200,d:0.16,g:0.16,gv:gv});
        tone({f:220,d:0.12,g:0.03,a:0.03,gv:gv,at:0.05});
        break;
      case 'staticBurst': noise({filter:'highpass',ff:900,d:0.3,g:0.2,gv:gv}); break;
      case 'report':
        tone({f:880,d:0.09,g:0.07,gv:gv,bus:uiBus});
        tone({f:1320,d:0.14,g:0.07,gv:gv,at:0.1,bus:uiBus});
        break;
      case 'false':
        tone({type:'square',f:140,d:0.14,g:0.06,gv:gv,bus:uiBus});
        tone({type:'square',f:110,d:0.18,g:0.06,gv:gv,at:0.16,bus:uiBus});
        break;
      case 'lapse': tone({type:'sawtooth',f:180,f1:70,d:0.5,g:0.05,gv:gv,filter:'lowpass',ff:500}); break;
      case 'footsteps':
        for(var k=0;k<5;k++){
          noise({filter:'lowpass',ff:150,d:0.09,g:0.4,gv:gv,at:k*0.42,pan:p+(k%2?0.12:-0.12),send:0.3});
          tone({f:66,f1:42,d:0.12,g:0.22,gv:gv,at:k*0.42,pan:p,send:0.3});
        } break;
      case 'knock':
        for(var n=0;n<3;n++){ var at=n*0.19;
          [412,930,1480].forEach(function(f,i){ tone({type:'triangle',f:f,d:0.22,g:0.12/(i+1),gv:gv,at:at,pan:p,send:0.5}); });
          noise({filter:'highpass',ff:2200,d:0.02,g:0.1,gv:gv,at:at,pan:p});
        } break;
      case 'creak':
        tone({type:'sawtooth',f:92,f1:54,slide:0.7,d:0.75,g:0.09,a:0.14,gv:gv,filter:'bandpass',ff:300,q:2.5,pan:p,send:0.35});
        break;
      case 'gateCreak':
        tone({type:'sawtooth',f:60,f1:38,slide:1.5,d:1.6,g:0.11,a:0.25,gv:gv,filter:'bandpass',ff:240,q:3,pan:p,send:0.5});
        tone({f:1200,f1:880,slide:1.4,d:1.4,g:0.016,a:0.3,gv:gv,pan:p,send:0.5});
        break;
      case 'scrape': noise({filter:'bandpass',ff:900,f1:420,q:2,d:0.6,g:0.12,a:0.06,gv:gv,pan:p,send:0.3}); break;
      case 'radio':
        [900,620,1100,760,980].forEach(function(f,i){
          tone({type:'square',f:f,d:0.08,g:0.055,gv:gv,at:i*0.1,filter:'bandpass',ff:1200,q:3,pan:p,send:0.25});
        });
        noise({filter:'bandpass',ff:1500,q:1.5,d:0.55,g:0.05,gv:gv,pan:p});
        break;
      case 'whisper':
        [700,1400,2400].forEach(function(f){ noise({filter:'bandpass',ff:f,q:8,d:1.6,g:0.05,a:0.5,gv:gv,pan:p,send:0.45}); });
        break;
      case 'bell':
        tone({f:2093,d:1.3,g:0.09,gv:gv,pan:p,send:0.45});
        tone({f:5274,d:0.45,g:0.03,gv:gv,pan:p,send:0.45});
        noise({filter:'highpass',ff:4000,d:0.015,g:0.08,gv:gv,pan:p});
        break;
      case 'water':
        noise({filter:'lowpass',ff:800,f1:380,q:1,d:2,g:0.11,a:0.3,gv:gv,pan:p,send:0.4});
        tone({f:300,f1:150,d:0.4,g:0.03,a:0.1,gv:gv,at:0.4,pan:p});
        break;
      case 'entitySwell':
        tone({f:S().reduced?76:38,d:2.6,g:S().reduced?0.12:0.2,a:0.9,gv:gv,pan:p,send:0.4});
        tone({f:6000,d:2,g:0.005,a:0.6,gv:gv,pan:-p});
        noise({filter:'lowpass',ff:90,d:2.4,g:0.1,a:0.8,gv:gv,pan:p});
        break;
      case 'treeCrack':
        noise({filter:'bandpass',ff:500,q:1.5,d:0.12,g:0.3,gv:gv,pan:p,send:0.4});
        tone({type:'sawtooth',f:120,f1:40,d:0.5,g:0.12,gv:gv,at:0.05,filter:'lowpass',ff:300,pan:p,send:0.4});
        break;
      case 'buzzZap':
        tone({type:'square',f:100,d:0.3,g:0.05,gv:gv,filter:'bandpass',ff:800,q:2});
        noise({filter:'highpass',ff:3000,d:0.08,g:0.08,gv:gv,at:0.05});
        break;
      case 'tick':
        noise({filter:'highpass',ff:2500,d:0.025,g:0.045,gv:gv,pan:p});
        tone({f:1700,d:0.025,g:0.025,gv:gv,pan:p});
        break;
      case 'thump':
        tone({f:52,f1:28,d:0.5,g:0.3,gv:gv});
        noise({filter:'lowpass',ff:120,d:0.4,g:0.22,gv:gv});
        break;
      case 'signalLoss':
        tone({type:'sawtooth',f:400,f1:55,slide:1.3,d:1.4,g:0.1,gv:gv,filter:'lowpass',ff:900});
        noise({filter:'highpass',ff:700,d:1.6,g:0.14,a:0.5,gv:gv});
        break;
      case 'uiClick': tone({type:'square',f:1100,d:0.02,g:0.035,gv:gv,bus:uiBus}); break;
    }
  }
  return { init:init, unlock:unlock, applySettings:applySettings, setMode:setMode,
           switchCam:switchCam, setPhase:setPhase, setBuzz:setBuzz, cue:cue,
           suspend:suspend, resume:resume, get ready(){ return inited; } };
})();