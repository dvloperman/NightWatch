/* Activation / persistence / expiry / raycast reporting. Every anomaly owns
   an invisible generous hit proxy (mobile-friendly). Undo closures restore
   the world exactly. No timers: everything runs on the game clock. */
NW.Anomaly = (function(){
  var scenes=[], active=[], ray=new THREE.Raycaster(), V=new THREE.Vector3(), W=new THREE.Vector3();
  var proxyMat=null;

  function init(list){
    scenes=list;
    proxyMat=new THREE.MeshBasicMaterial({visible:false});
    NW.ANOMALIES.forEach(function(def){
      var S=scenes[def.cam], name=def.proxy||def.target||def.spot;
      var obj=S.targets[name];
      if(!obj){ return; }
      obj.getWorldPosition(W);
      if(def.kind==='entity') W.y+=1.25;
      var dist=W.distanceTo(S.cam.position);
      var r=Math.min(2.4,Math.max(0.95,dist*0.10))*(def.kind==='entity'?1.15:1);
      var proxy=new THREE.Mesh(new THREE.SphereGeometry(r,6,5),proxyMat);
      proxy.position.copy(W); S.root.add(proxy);
      def._proxy=proxy; def._scene=S; def._cdUntil=0; def._viewed=false;
    });
  }
  function panFor(def){
    def._proxy.getWorldPosition(V); V.project(def._scene.cam);
    return Math.max(-0.9,Math.min(0.9,V.x));
  }
  function activate(def,t){
    if(!def._proxy || active.indexOf(def)>=0) return false;
    var S=def._scene, undo=null, o;
    switch(def.kind){
      case 'show': o=S.targets[def.target]; o.visible=true; undo=function(){ o.visible=false; }; break;
      case 'hide': o=S.targets[def.target]; o.visible=false; undo=function(){ o.visible=true; }; break;
      case 'pos': o=S.targets[def.target]; var px=o.position.x, pz=o.position.z;
        o.position.x+=def.dx||0; o.position.z+=def.dz||0;
        undo=function(){ o.position.x=px; o.position.z=pz; }; break;
      case 'rot': o=S.targets[def.target]; var ry=o.rotation.y, rz=o.rotation.z;
        o.rotation.y+=def.ry||0; o.rotation.z+=def.rz||0;
        undo=function(){ o.rotation.y=ry; o.rotation.z=rz; }; break;
      case 'fn': S.fns[def.fn].apply(null,def.a);
        undo=function(){ S.fns[def.fn].apply(null,def.r); }; break;
      case 'entity':
        S.targets[def.spot].getWorldPosition(W);
        NW.Entity.place(def.cam,W,def.ry,def.scale||1);
        undo=function(){ NW.Entity.hide(); }; break;
      case 'audio': undo=function(){}; break;
    }
    def._undo=undo; def._until=t+rnd(def.dur[0],def.dur[1]);
    def._cueAt=t+(def.sound?0.15:1e9); def._viewed=false; def._t0=t;
    active.push(def);
    if(def.sfxOnce) NW.Audio.cue(def.sfxOnce,{pan:panFor(def),gain:0.9});
    if(def.kind==='audio') NW.Game.ticker('AUDIO PICKUP: CAM 0'+(def.cam+1)+' — VERIFY SOURCE','warn');
    else if(NW.Game.phase===0) NW.Game.ticker('SIGNAL VARIANCE: CAM 0'+(def.cam+1),'info');
    return true;
  }
  function rnd(a,b){ return a+Math.random()*(b-a); }
  function remove(def,t){
    var i=active.indexOf(def); if(i>=0) active.splice(i,1);
    if(def._undo){ def._undo(); def._undo=null; }
    def._cdUntil=t+def.cd;
  }
  function update(dt,t){
    for(var i=active.length-1;i>=0;i--){
      var def=active[i], viewing=NW.Cams.current===def.cam;
      if(def.glitchOnView && viewing && !def._viewed){
        def._viewed=true; NW.Game.glitch(0.85,0.6); NW.Audio.cue('staticBurst',{gain:0.5});
      }
      if(def.sound && t>=def._cueAt){
        var audible=def.kind==='audio'?true:viewing;
        if(audible){
          NW.Audio.cue(def.sound.key,{pan:panFor(def),gain:viewing?1:0.4});
          if(def.tell) def._scene.fns.tell(def.tell);
        }
        def._cueAt=t+def.sound.every;
      }
      if(t>=def._until){
        var wasViewing=viewing;
        remove(def,t);
        if(!def.free){
          NW.Game.onExpire(def);
          if(def.kind==='entity' && wasViewing){ NW.Game.glitch(0.7,0.4); NW.Audio.cue('staticBurst',{gain:0.4}); }
        }
      }
    }
  }
  function report(ndc,cam,t){
    var list=active.filter(function(d){ return d.cam===cam; });
    if(!list.length) return null;
    ray.setFromCamera(ndc,NW.Scenes.list[cam].cam);
    var hits=ray.intersectObjects(list.map(function(d){ return d._proxy; }),false);
    if(!hits.length) return null;
    var def=list.find(function(d){ return d._proxy===hits[0].object; });
    if(!def) return null;
    remove(def,t);
    return def;
  }
  function onCamSwitch(prev,next,t){
    for(var i=active.length-1;i>=0;i--){
      var def=active[i];
      if(def.vanish && def.cam===prev && Math.random()<0.55) remove(def,t);
    }
  }
  function activeOnCam(cam){ return active.some(function(d){ return d.cam===cam; }); }
  function count(){ return active.length; }
  function critCount(){ return active.filter(function(d){ return d.crit; }).length; }
  function reset(){
    active.slice().forEach(function(d){ if(d._undo){ d._undo(); d._undo=null; } });
    active.length=0;
    NW.ANOMALIES.forEach(function(d){ d._cdUntil=0; d._viewed=false; });
  }
  return { init:init, activate:activate, update:update, report:report,
           onCamSwitch:onCamSwitch, activeOnCam:activeOnCam, count:count,
           critCount:critCount, reset:reset, get active(){ return active; } };
})();