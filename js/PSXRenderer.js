/* PSX pipeline: low internal render target -> nearest upscale -> single
   fullscreen analog pass (tracking, aberration, scanlines, grain, static,
   quantize+dither, vignette). Lambert materials patched for vertex jitter
   and affine texture warping. */
NW.PSX = (function(){
  var renderer, rt, postScene, postCam, U, canvas, jitter;
  var base=[320,240], scale=1, ema=16, acc=0, okFlag=false;

  var VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}';
  var FS = [
    'precision highp float;',
    'varying vec2 vUv;',
    'uniform sampler2D tDiffuse;',
    'uniform vec2 uRes;',
    'uniform float uTime,uNoise,uGlitch,uRoll,uAber,uScan,uGrain,uVig,uBlack;',
    'uniform vec3 uTint;',
    'float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'float bayer2(vec2 a){a=floor(a);return fract(a.x*0.5+a.y*a.y*0.75);}',
    'float bayer4(vec2 a){return bayer2(a*0.5)*0.25+bayer2(a);}',
    'void main(){',
    ' vec2 uv=vUv;',
    ' uv.y=fract(uv.y+uRoll);',
    ' float t=floor(uTime*24.0);',
    ' float band=hash(vec2(floor(uv.y*uRes.y/3.0),t));',
    ' float gate=step(1.0-0.14*uGlitch,band);',
    ' uv.x+=gate*(hash(vec2(t,floor(uv.y*48.0)))-0.5)*0.28*uGlitch;',
    ' uv.x+=sin(uv.y*40.0+uTime*2.0)*0.0006*(1.0+uGlitch*8.0);',
    ' uv=clamp(uv,vec2(0.002),vec2(0.998));',
    ' vec2 ca=(uv-0.5)*uAber;',
    ' vec3 col=vec3(texture2D(tDiffuse,uv+ca).r,texture2D(tDiffuse,uv).g,texture2D(tDiffuse,uv-ca).b);',
    ' col*=uTint;',
    ' float sl=0.82+0.18*sin(vUv.y*uRes.y*3.14159);',
    ' float gr=0.94+0.06*sin(vUv.x*uRes.x*6.28318);',
    ' col*=mix(1.0,sl*gr,uScan);',
    ' float gn=hash(vUv*uRes+vec2(uTime*61.7,uTime*83.3));',
    ' col+=(gn-0.5)*uGrain;',
    ' float sn=hash(vUv*uRes*1.7+vec2(t*7.13,t*3.71));',
    ' col=mix(col,vec3(sn)*0.85,clamp(uNoise,0.0,1.0));',
    ' float d=bayer4(vUv*uRes);',
    ' col=floor(col*24.0+d)/24.0;',
    ' vec2 v=vUv-0.5;',
    ' col*=clamp(1.0-dot(v,v)*uVig*2.4,0.0,1.0);',
    ' col=max(col,vec3(0.012,0.016,0.013));',
    ' col*=1.0-uBlack;',
    ' gl_FragColor=vec4(col,1.0);',
    '}'
  ].join('\n');

  function init(cv){
    canvas=cv;
    try{
      renderer=new THREE.WebGLRenderer({canvas:canvas,antialias:false,alpha:false,stencil:false,powerPreference:'high-performance'});
    }catch(e){ return false; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
    renderer.outputEncoding=THREE.LinearEncoding;
    renderer.toneMapping=THREE.NoToneMapping;
    renderer.setClearColor(0x000000);
    jitter={value:new THREE.Vector2(120,90)};
    rt=new THREE.WebGLRenderTarget(320,240,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthBuffer:true,stencilBuffer:false});
    rt.texture.generateMipmaps=false;
    U={
      tDiffuse:{value:rt.texture}, uRes:{value:new THREE.Vector2(320,240)},
      uTime:{value:0}, uNoise:{value:0}, uGlitch:{value:0}, uRoll:{value:0},
      uAber:{value:0.0035}, uScan:{value:1}, uGrain:{value:0.055}, uVig:{value:1.0},
      uBlack:{value:0}, uTint:{value:new THREE.Vector3(1,1,1)}
    };
    var pm=new THREE.ShaderMaterial({uniforms:U,vertexShader:VS,fragmentShader:FS,depthTest:false,depthWrite:false});
    postScene=new THREE.Scene();
    postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),pm));
    postCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
    canvas.addEventListener('webglcontextlost',function(e){ e.preventDefault(); if(NW.Game.onCtxLost) NW.Game.onCtxLost(); },false);
    canvas.addEventListener('webglcontextrestored',function(){ setRes(); if(NW.Game.onCtxRestored) NW.Game.onCtxRestored(); },false);
    okFlag=true; applyGraphics();
    return true;
  }

  function patch(m){
    m.onBeforeCompile=function(sh){
      sh.uniforms.uJitter=jitter;
      sh.vertexShader='uniform vec2 uJitter;\nvarying vec3 vAff;\n'+sh.vertexShader;
      sh.vertexShader=sh.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\n'+
        '#ifdef USE_MAP\n vAff=vec3(vUv*gl_Position.w,gl_Position.w);\n#endif\n'+
        'if(gl_Position.w>0.0){gl_Position.xy=floor(gl_Position.xy/gl_Position.w*uJitter+0.5)/uJitter*gl_Position.w;}');
      sh.fragmentShader='varying vec3 vAff;\n'+sh.fragmentShader;
      sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',
        '#ifdef USE_MAP\n vec4 sampledDiffuseColor=texture2D(map,vAff.xy/vAff.z);\n diffuseColor*=sampledDiffuseColor;\n#endif');
    };
    return m;
  }

  function setRes(){
    var w=Math.max(160,Math.round(base[0]*scale)), h=Math.max(120,Math.round(base[1]*scale));
    rt.setSize(w,h); U.uRes.value.set(w,h);
    var s=NW.Settings.get();
    jitter.value.set(s.jitter?w*0.375:1e6, s.jitter?h*0.375:1e6);
  }
  function applyGraphics(){
    if(!okFlag) return;
    var s=NW.Settings.get();
    base={low:[256,192],med:[320,240],high:[400,300]}[s.gfx]||[320,240];
    scale=1; setRes();
    U.uScan.value=s.scan?1:0;
    U.uAber.value=s.gfx==='low'?0.002:0.0035;
  }
  function resize(w,h){ if(okFlag) renderer.setSize(Math.max(2,Math.round(w)),Math.max(2,Math.round(h)),false); }
  function tick(dt){
    ema=ema*0.95+dt*1000*0.05; acc+=dt;
    if(acc<2) return; acc=0;
    if(!NW.Settings.get().adaptive){ if(scale!==1){ scale=1; setRes(); } return; }
    if(ema>34 && scale>0.6){ scale=Math.max(0.6,scale*0.85); setRes(); ema=22; }
    else if(ema<19 && scale<1){ scale=Math.min(1,scale*1.1); setRes(); ema=22; }
  }
  function render(scene,cam,fx){
    if(!okFlag) return;
    U.uTime.value=performance.now()/1000;
    U.uNoise.value=fx.noise||0; U.uGlitch.value=fx.glitch||0; U.uRoll.value=fx.roll||0;
    U.uBlack.value=fx.black||0; U.uTint.value.copy(fx.tint);
    renderer.setRenderTarget(rt); renderer.render(scene,cam);
    renderer.setRenderTarget(null); renderer.render(postScene,postCam);
  }
  return { init:init, patch:patch, render:render, resize:resize, tick:tick,
           applyGraphics:applyGraphics, get ok(){ return okFlag; } };
})();