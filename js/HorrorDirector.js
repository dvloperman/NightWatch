/* Procedural horror director: weighted picks, cooldowns, quiet stretches,
   three escalation phases, scripted beats, non-reportable disturbances.
   All scheduling on the game clock — restart-safe, no duplicate timers. */
NW.Director = (function(){
  var nextAt=0, disturbAt=0, flavorAt=0, recent=[], scripted=[], diff=null;
  var RANGES=[[13,22],[9,15],[6,11]], CAPS=[1,2,2];
  var FLAVOR=[
    ['MOTION GRID: NOMINAL','PERIMETER: QUIET','TAPE DRIVE: 61%','HVAC: OFFLINE (EXPECTED)','ALL FEEDS WITHIN TOLERANCE'],
    ['SIGNAL DRIFT DETECTED','TAPE SPEED VARIANCE +0.3%','UNLOGGED TEMP DROP: 2.1 C','CAM 05 CARRIER NOISE RISING','PROPERTY STATUS: ...INACTIVE?'],
    ['UNREGISTERED CARRIER WAVE','TAPE COUNTER MISMATCH','DO NOT ADJUST THE TRACKING','IT IS AWARE OF THE LENS','PROTOCOL 5: HOLD THE LINE']
  ];
  function rnd(a,b){ return a+Math.random()*(b-a); }
  function reset(d){
    diff=d; nextAt=rnd(14,21); disturbAt=rnd(18,26); flavorAt=10;
    recent.length=0;
    scripted=[
      { at:75,  id:'s_far', done:false, tries:0 },
      { at:200, id:'s_cor', done:false, tries:0 },
      { at:318, id:null,    done:false, tries:0 }
    ];
  }
  function schedule(t,phase){
    var delay=rnd(RANGES[phase][0],RANGES[phase][1])*diff.pace;
    if(Math.random()<0.15) delay*=1.7;
    nextAt=t+delay;
  }
  function pick(t,phase){
    var pool=NW.ANOMALIES.filter(function(d){
      if(d.script || d.ph>phase || d._cdUntil>t) return false;
      if(recent.indexOf(d.id)>=0) return false;
      if(NW.Anomaly.active.some(function(a){ return a.cam===d.cam; })) return false;
      if(d.crit && NW.Anomaly.critCount()>=1) return false;
      return true;
    });
    if(!pool.length) return null;
    var total=0, weights=pool.map(function(d){
      var w=d.w*(d.cam===NW.Cams.current?0.75:1.15);
      total+=w; return w;
    });
    var r=Math.random()*total;
    for(var i=0;i<pool.length;i++){ r-=weights[i]; if(r<=0) return pool[i]; }
    return pool[pool.length-1];
  }
  function disturb(t,phase){
    var roll=Math.random();
    if(roll<0.35){ NW.Cams.dip(Math.floor(Math.random()*5),3); }
    else if(roll<0.65){ NW.Game.glitch(0.55,0.5); NW.Audio.cue('staticBurst',{gain:0.3}); }
    else { NW.Audio.cue(Math.random()<0.5?'creak':'knock',{pan:rnd(-0.8,0.8),gain:0.3}); }
    if(phase===2 && Math.random()<0.25) NW.Audio.cue('whisper',{pan:rnd(-0.5,0.5),gain:0.35});
    disturbAt=t+rnd(16,30);
  }
  function update(dt,t,phase){
    if(t>=flavorAt){
      var f=FLAVOR[phase];
      NW.Game.ticker(f[Math.floor(Math.random()*f.length)],'info');
      flavorAt=t+rnd(22,40);
    }
    if(t>=disturbAt) disturb(t,phase);
    scripted.forEach(function(s){
      if(s.done || t<s.at) return;
      if(s.id===null){
        s.done=true;
        NW.Game.glitch(1,1.6);
        NW.Audio.cue('staticBurst',{gain:0.7});
        NW.Audio.cue('whisper',{gain:0.8});
        NW.Game.ticker('CARRIER ORIGIN UNKNOWN','bad');
        nextAt=Math.min(nextAt,t+3);
        return;
      }
      if(NW.Anomaly.count()>=CAPS[phase]){
        if(s.tries<4){ s.at=t+6; s.tries++; } else s.done=true;
        return;
      }
      var def=NW.ANOMALIES.find(function(d){ return d.id===s.id; });
      if(def && NW.Anomaly.activate(def,t)) s.done=true;
      else if(s.tries<4){ s.at=t+6; s.tries++; } else s.done=true;
    });
    if(t>=nextAt){
      if(NW.Anomaly.count()<CAPS[phase]){
        var def=pick(t,phase);
        if(def){
          NW.Anomaly.activate(def,t);
          recent.push(def.id); if(recent.length>4) recent.shift();
        }
      }
      schedule(t,phase);
    }
  }
  function grace(t){ nextAt=Math.max(nextAt,t+6); }
  return { reset:reset, update:update, grace:grace };
})();