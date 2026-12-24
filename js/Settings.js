/* Settings store + difficulty tables. First file: creates the NW namespace. */
window.NW = window.NW || {};
NW.Settings = (function(){
  var KEY = 'nw5.settings.v1';
  var def = { gfx:'med', adaptive:true, scan:true, jitter:true,
              master:80, amb:70, sfx:80, muted:false, reduced:false, diff:'standard' };
  var s = Object.assign({}, def);
  try { Object.assign(s, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch(e){}
  var subs = [];
  function get(){ return s; }
  function set(p){
    Object.assign(s, p);
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch(e){}
    for (var i=0;i<subs.length;i++) subs[i](s);
  }
  function onChange(f){ subs.push(f); }
  var DIFF = {
    casual:   { req:6,  crit:12, minor:4, fals:3, pace:1.25, label:'CASUAL' },
    standard: { req:8,  crit:18, minor:6, fals:4, pace:1.0,  label:'STANDARD' },
    hard:     { req:10, crit:24, minor:8, fals:5, pace:0.8,  label:'HARD' }
  };
  return { get:get, set:set, onChange:onChange, DIFF:DIFF };
})();