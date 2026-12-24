/* Feed switching with static transitions + per-camera signal simulation. */
NW.Cams = (function(){
  var META=[
    { id:'01', loc:'NORTHERN FOREST' },
    { id:'02', loc:'HOTEL WEST WING' },
    { id:'03', loc:'HOTEL COURTYARD' },
    { id:'04', loc:'MAIN LOBBY' },
    { id:'05', loc:'DEEP FOREST' }
  ];
  var cur=0, trans=0, sig=[92,90,93,91,84], dips=[0,0,0,0,0], t=0;
  function init(){ cur=0; trans=0; }
  function switchTo(i,silent){
    if(i===cur || i<0 || i>4) return;
    var prev=cur; cur=i; trans=1;
    NW.Audio.switchCam(i,silent);
    NW.Anomaly.onCamSwitch(prev,i,NW.Game.t);
    NW.UI.camButtons(i);
  }
  function dip(i,d){ dips[i]=d; }
  function update(dt){
    t+=dt; trans=Math.max(0,trans-dt*2.6);
    var phase=NW.Game.phase||0;
    for(var i=0;i<5;i++){
      dips[i]=Math.max(0,dips[i]-dt);
      var base=88-phase*6-(NW.Anomaly.activeOnCam(i)?10:0)-(dips[i]>0?18:0);
      var target=base+Math.sin(t*0.7+i*2.1)*4;
      sig[i]+= (target-sig[i])*Math.min(1,dt*2);
      sig[i]=Math.max(20,Math.min(99,sig[i]));
    }
  }
  function signal(i){ return sig[i==null?cur:i]; }
  return { init:init, switchTo:switchTo, update:update, dip:dip, signal:signal, META:META,
           get current(){ return cur; }, get transition(){ return trans; } };
})();