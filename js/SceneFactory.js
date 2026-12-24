/* Five real 3D environments. Shared geometry/materials, instanced vegetation,
   procedural canvas textures, vertex-lit Lambert (Gouraud = PSX), fake blob
   shadows, no realtime shadow maps. Every anomaly target is registered. */
NW.Scenes = (function(){
  var R={ list:[], built:false };
  var TX={}, G={};
  var D=new THREE.Object3D();

  function rnd(a,b){ return a+Math.random()*(b-a); }
  function H(x,z){ return Math.sin(x*0.35)*0.35+Math.cos(z*0.28)*0.3+Math.sin((x+z)*0.15)*0.25; }
  function trailX(z){ return Math.sin(z*0.12)*1.8; }

  function mkTex(name,size,fn){
    var c=document.createElement('canvas'); c.width=c.height=size;
    fn(c.getContext('2d'),size);
    var t=new THREE.CanvasTexture(c);
    t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.magFilter=THREE.NearestFilter; t.minFilter=THREE.NearestFilter; t.generateMipmaps=false;
    TX[name]=t; return t;
  }
  function speck(x,s,n,cols){ for(var i=0;i<n;i++){ x.fillStyle=cols[i%cols.length]; x.fillRect(Math.random()*s,Math.random()*s,rnd(1,3),rnd(1,3)); } }
  function initAssets(){
    mkTex('wall',64,function(x,s){
      x.fillStyle='#2a2620'; x.fillRect(0,0,s,s);
      for(var i=0;i<s;i+=8){ x.fillStyle=i%16?'#252119':'#2e2a22'; x.fillRect(i,0,4,s); }
      speck(x,s,90,['#1c1913','#332e24']);
      x.fillStyle='rgba(15,12,8,0.55)';
      for(var b=0;b<5;b++){ x.beginPath(); x.arc(Math.random()*s,Math.random()*s,rnd(4,11),0,7); x.fill(); }
      x.fillStyle='#3a352a'; x.fillRect(6,40,14,10); x.fillRect(40,8,10,16);
    });
    mkTex('carpet',64,function(x,s){
      x.fillStyle='#241a16'; x.fillRect(0,0,s,s);
      speck(x,s,240,['#1c1411','#2e201a','#191110']);
      x.fillStyle='rgba(10,7,5,0.6)';
      for(var b=0;b<4;b++){ x.beginPath(); x.arc(Math.random()*s,Math.random()*s,rnd(5,13),0,7); x.fill(); }
    });
    mkTex('wood',64,function(x,s){
      x.fillStyle='#33261a'; x.fillRect(0,0,s,s);
      for(var i=0;i<s;i+=8){ x.fillStyle='#241a10'; x.fillRect(0,i,s,1); }
      speck(x,s,110,['#2a1e13','#3d2e1f','#1e150c']);
    });
    mkTex('plaster',64,function(x,s){
      x.fillStyle='#35322a'; x.fillRect(0,0,s,s);
      speck(x,s,150,['#2c2a23','#3d3a30','#26241e']);
      x.strokeStyle='#221f19'; x.beginPath(); x.moveTo(10,0); x.lineTo(16,26); x.lineTo(12,52); x.stroke();
    });
    mkTex('cobble',64,function(x,s){
      x.fillStyle='#1c1e1b'; x.fillRect(0,0,s,s);
      for(var yy=0;yy<4;yy++)for(var xx=0;xx<4;xx++){
        x.fillStyle=['#2c2e2a','#282a26','#30322d'][(xx+yy)%3];
        x.fillRect(xx*16+((yy%2)*4)+1,yy*16+1,13,13);
      }
      speck(x,s,50,['#22301f','#181a16']);
    });
    mkTex('checker',64,function(x,s){
      for(var yy=0;yy<8;yy++)for(var xx=0;xx<8;xx++){
        x.fillStyle=(xx+yy)%2?'#2e2a24':'#1c1a16'; x.fillRect(xx*8,yy*8,8,8);
      }
      speck(x,s,70,['#15130f','#3a352c']);
    });
    mkTex('brick',64,function(x,s){
      x.fillStyle='#1e1712'; x.fillRect(0,0,s,s);
      for(var yy=0;yy<8;yy++)for(var xx=0;xx<4;xx++){
        x.fillStyle=['#33261e','#2e221a','#382a20'][(xx*3+yy)%3];
        x.fillRect(xx*16+((yy%2)*8)-8,yy*8+1,14,6);
      }
    });
    mkTex('clock',64,function(x,s){
      x.fillStyle='#b8b09a'; x.beginPath(); x.arc(32,32,30,0,7); x.fill();
      x.fillStyle='#2a2620';
      for(var i=0;i<12;i++){ var a=i/12*Math.PI*2; x.fillRect(32+Math.cos(a)*25-1,32+Math.sin(a)*25-1,3,3); }
      x.fillStyle='rgba(60,50,30,0.4)'; x.beginPath(); x.arc(20,44,9,0,7); x.fill();
    });
    mkTex('sign',64,function(x,s){
      x.fillStyle='#14100a'; x.fillRect(0,0,s,s);
      x.fillStyle='#d9a441'; x.font='bold 22px monospace'; x.textAlign='center'; x.fillText('HOTEL',32,40);
      x.fillStyle='#6a5020'; x.fillRect(4,50,56,2);
    });
    mkTex('figure',64,function(x,s){
      x.fillStyle='#3d4a52'; x.fillRect(0,0,s,s);
      x.fillStyle='#0a0d10';
      x.fillRect(27,8,10,12); x.fillRect(24,20,16,34); x.fillRect(20,24,4,26); x.fillRect(40,24,4,26);
    });
    mkTex('fog',64,function(x,s){
      var g=x.createRadialGradient(32,32,2,32,32,31);
      g.addColorStop(0,'rgba(190,205,195,0.85)'); g.addColorStop(1,'rgba(190,205,195,0)');
      x.fillStyle=g; x.fillRect(0,0,s,s);
    });
    mkTex('glow',32,function(x,s){
      var g=x.createRadialGradient(16,16,1,16,16,15);
      g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(1,'rgba(255,255,255,0)');
      x.fillStyle=g; x.fillRect(0,0,s,s);
    });
    function flat(g){ var n=g.toNonIndexed(); n.computeVertexNormals(); return n; }
    G.box=new THREE.BoxGeometry(1,1,1);
    G.trunk=flat(new THREE.CylinderGeometry(0.09,0.15,1,5));
    G.cone=flat(new THREE.ConeGeometry(1,1,6));
    G.cone4=flat(new THREE.ConeGeometry(1,1,4));
    G.cyl=flat(new THREE.CylinderGeometry(0.5,0.5,1,7));
    G.cylT=flat(new THREE.CylinderGeometry(0.35,0.5,1,7));
    G.sph=new THREE.IcosahedronGeometry(0.5,0);
    G.rock=flat(new THREE.DodecahedronGeometry(0.5,0));
    G.plane=new THREE.PlaneGeometry(1,1);
    G.circle=new THREE.CircleGeometry(0.5,10);
  }
  function mat(c,o){ return NW.PSX.patch(new THREE.MeshLambertMaterial(Object.assign({color:c},o||{}))); }
  function basic(c,o){ return NW.PSX.patch(new THREE.MeshBasicMaterial(Object.assign({color:c},o||{}))); }
  function texMat(name,rx,ry,o){
    var t=TX[name].clone(); t.needsUpdate=true; t.repeat.set(rx||1,ry||1);
    return mat(0xffffff,Object.assign({map:t},o||{}));
  }
  function box(p,w,h,d,m,x,y,z,ry){
    var ms=new THREE.Mesh(G.box,m); ms.scale.set(w,h,d); ms.position.set(x,y,z);
    if(ry) ms.rotation.y=ry; p.add(ms); return ms;
  }
  function mesh(p,g,m,x,y,z,sx,sy,sz){
    var ms=new THREE.Mesh(g,m); ms.position.set(x,y,z);
    if(sx!=null) ms.scale.set(sx,sy==null?sx:sy,sz==null?sx:sz);
    p.add(ms); return ms;
  }
  function blob(p,x,z,r){
    var ms=new THREE.Mesh(G.circle,new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:0.38,depthWrite:false}));
    ms.rotation.x=-Math.PI/2; ms.position.set(x,0.02,z); ms.scale.setScalar(r*2); ms.renderOrder=1; p.add(ms); return ms;
  }
  function pt(S,name,x,y,z){ var o=new THREE.Object3D(); o.position.set(x,y,z); S.root.add(o); S.targets[name]=o; return o; }
  function reg(S,name,obj){
    S.targets[name]=obj;
    S._base.push({o:obj,p:obj.position.clone(),r:obj.rotation.clone(),v:obj.visible,s:obj.scale.clone()});
    return obj;
  }
  function newScene(fogC,fogD,hemiSky,hemiGnd,ambC){
    var S={ root:new THREE.Scene(), targets:{}, fns:{}, _base:[], _resets:[], _pulses:[],
            state:{light:'normal',clock:true,swing:0.05,sway:-1,water:false} };
    S.root.background=new THREE.Color(fogC);
    S.root.fog=new THREE.FogExp2(fogC,fogD);
    S.root.add(new THREE.HemisphereLight(hemiSky,hemiGnd,0.55));
    S.root.add(new THREE.AmbientLight(ambC,0.34));
    S.cam=new THREE.PerspectiveCamera(60,4/3,0.1,90);
    S.cam.position.set(0,1.7,6); S.cam.lookAt(0,1.4,-14);
    S.reset=function(){
      S._base.forEach(function(b){ b.o.position.copy(b.p); b.o.rotation.copy(b.r); b.o.visible=b.v; b.o.scale.copy(b.s); });
      S.state.light='normal'; S.state.clock=true; S.state.swing=0.05; S.state.sway=-1; S.state.water=false;
      S._resets.forEach(function(f){ f(); }); S._pulses.length=0;
    };
    S.fns.tell=function(name){
      var o=S.targets[name]; if(!o) return;
      S._pulses.push({o:o,t:0,orig:o.scale.clone()});
    };
    S.tickPulses=function(dt){
      for(var i=S._pulses.length-1;i>=0;i--){ var p=S._pulses[i]; p.t+=dt; var k=p.t/0.3;
        if(k>=1){ p.o.scale.copy(p.orig); S._pulses.splice(i,1); }
        else p.o.scale.copy(p.orig).multiplyScalar(1+0.09*Math.sin(k*Math.PI));
      }
    };
    return S;
  }
  function terrain(S,size,segs,colA,colB,trail){
    var g=new THREE.PlaneGeometry(size,size,segs,segs); g.rotateX(-Math.PI/2);
    var pos=g.attributes.position, cols=[];
    var cA=new THREE.Color(colA), cB=new THREE.Color(colB), cT=new THREE.Color(0x4a3d28), c=new THREE.Color();
    for(var i=0;i<pos.count;i++){
      var x=pos.getX(i), z=pos.getZ(i), h=H(x,z);
      var onTrail=trail && Math.abs(x-trailX(z))<1.2;
      if(onTrail) h*=0.3;
      pos.setY(i,h);
      var n=(Math.sin(x*1.7+z*2.3)+1)/2;
      c.copy(cA).lerp(cB,n);
      if(onTrail) c.lerp(cT,0.8);
      c.multiplyScalar(0.8+0.2*((h+1)/2));
      cols.push(c.r,c.g,c.b);
    }
    g.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));
    g.computeVertexNormals();
    var m=mat(0xffffff,{vertexColors:true});
    var ms=new THREE.Mesh(g,m); S.root.add(ms); return ms;
  }
  function treeField(S,o){
    var n=o.count;
    var trunkM=mat(0x241a12), canM=mat(0x14231a);
    var trunks=new THREE.InstancedMesh(G.trunk,trunkM,n);
    var canA=new THREE.InstancedMesh(G.cone,canM,n);
    var canB=new THREE.InstancedMesh(G.cone,canM,n);
    [trunks,canA,canB].forEach(function(m){ m.frustumCulled=false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); S.root.add(m); });
    var bases=[], hidden=[], c=new THREE.Color();
    for(var i=0;i<n;i++){
      var x,z,tries=0;
      do{ x=rnd(o.x0,o.x1); z=rnd(o.z0,o.z1); tries++; }while(o.clear && o.clear(x,z) && tries<24);
      if(o.fixed && o.fixed[i]){ x=o.fixed[i][0]; z=o.fixed[i][1]; }
      var s=rnd(o.s0,o.s1), gy=H(x,z);
      bases.push({x:x,z:z,y:gy,s:s,ph:rnd(0,6.28),ry:rnd(0,6.28)});
      hidden.push(false);
      c.setHex(o.pal[i%o.pal.length]).multiplyScalar(rnd(0.8,1.15));
      canA.setColorAt(i,c); canB.setColorAt(i,c.clone().multiplyScalar(0.9));
      D.position.set(x,gy+1.3*s,z); D.rotation.set(0,bases[i].ry,0); D.scale.set(s,s*2.6,s);
      D.updateMatrix(); trunks.setMatrixAt(i,D.matrix);
    }
    if(canA.instanceColor) canA.instanceColor.needsUpdate=true;
    if(canB.instanceColor) canB.instanceColor.needsUpdate=true;
    var F={ bases:bases,
      sway:function(t,over){
        for(var i=0;i<n;i++){
          var b=bases[i], amp=(i===over)?0.22:0.022, spd=(i===over)?7:0.9;
          var rz=Math.sin(t*spd+b.ph)*amp, rx=Math.cos(t*spd*0.7+b.ph)*amp*0.6;
          var sc=hidden[i]?0.0001:1;
          D.position.set(b.x,b.y+2.5*b.s+1.1*b.s,b.z); D.rotation.set(rx,b.ry,rz);
          D.scale.set(1.5*b.s*sc,2.2*b.s*sc,1.5*b.s*sc); D.updateMatrix(); canA.setMatrixAt(i,D.matrix);
          D.position.y+=1.15*b.s; D.scale.set(1.05*b.s*sc,1.7*b.s*sc,1.05*b.s*sc);
          D.updateMatrix(); canB.setMatrixAt(i,D.matrix);
          if(hidden[i]){ D.scale.set(0.0001,0.0001,0.0001); D.updateMatrix(); trunks.setMatrixAt(i,D.matrix); }
        }
        canA.instanceMatrix.needsUpdate=true; canB.instanceMatrix.needsUpdate=true;
        if(hidden.some(Boolean)) trunks.instanceMatrix.needsUpdate=true;
      },
      hide:function(i,b){
        hidden[i]=b; var bb=bases[i];
        D.rotation.set(0,bb.ry,0); D.position.set(bb.x,bb.y+1.3*bb.s,bb.z);
        D.scale.set(b?0.0001:bb.s, b?0.0001:bb.s*2.6, b?0.0001:bb.s);
        D.updateMatrix(); trunks.setMatrixAt(i,D.matrix); trunks.instanceMatrix.needsUpdate=true;
      },
      reset:function(){ for(var i=0;i<n;i++) F.hide(i,false); }
    };
    S._resets.push(F.reset);
    F.sway(0,-1);
    return F;
  }
  function scatter(S,geo,m,count,x0,x1,z0,z1,s0,s1,yOff){
    var im=new THREE.InstancedMesh(geo,m,count); im.frustumCulled=false; S.root.add(im);
    for(var i=0;i<count;i++){
      var x=rnd(x0,x1), z=rnd(z0,z1), s=rnd(s0,s1);
      D.position.set(x,H(x,z)+(yOff||s*0.3),z); D.rotation.set(rnd(0,3),rnd(0,3),rnd(0,3));
      D.scale.set(s,s*rnd(0.6,1),s); D.updateMatrix(); im.setMatrixAt(i,D.matrix);
    }
    return im;
  }
  function fireflies(S,count,box3,color){
    var g=new THREE.BufferGeometry(), pos=new Float32Array(count*3), seed=[];
    for(var i=0;i<count;i++){
      pos[i*3]=rnd(box3[0],box3[1]); pos[i*3+1]=rnd(0.4,2.4); pos[i*3+2]=rnd(box3[2],box3[3]);
      seed.push(rnd(0,6.28));
    }
    g.setAttribute('position',new THREE.BufferAttribute(pos,3));
    var m=new THREE.PointsMaterial({size:0.09,map:TX.glow,color:color,transparent:true,opacity:0.55,depthWrite:false,blending:THREE.AdditiveBlending});
    var p=new THREE.Points(g,m); p.frustumCulled=false; S.root.add(p);
    return function(t){
      var a=g.attributes.position;
      for(var i=0;i<count;i++){
        a.array[i*3+1]+=Math.sin(t*0.7+seed[i])*0.0015;
        a.array[i*3]+=Math.cos(t*0.4+seed[i])*0.002;
      }
      a.needsUpdate=true; m.opacity=0.35+0.25*Math.sin(t*0.9);
    };
  }
  function fogPlanes(S,n,y,z0,z1){
    var grp=[], m=new THREE.MeshBasicMaterial({map:TX.fog,transparent:true,opacity:0.11,depthWrite:false});
    for(var i=0;i<n;i++){
      var ms=new THREE.Mesh(G.plane,m); ms.scale.set(rnd(7,11),rnd(2,3.2),1);
      ms.position.set(rnd(-6,6),y,rnd(z0,z1)); ms.renderOrder=2; S.root.add(ms);
      grp.push({m:ms,x:ms.position.x,ph:rnd(0,6.28)});
    }
    return function(t){ grp.forEach(function(f){ f.m.position.x=f.x+Math.sin(t*0.05+f.ph)*3.5; }); };
  }
  function lightRig(S,color,intensity,dist,x,y,z,bulbMesh){
    var L=new THREE.PointLight(color,intensity,dist,1); L.position.set(x,y,z); S.root.add(L);
    var bm=bulbMesh?bulbMesh.material:null, bc=bm?bm.color.clone():null;
    return { light:L, base:intensity, bulb:bm, bulbCol:bc,
      tick:function(t){
        var mode=S.state.light, f=1;
        if(mode==='off') f=0;
        else if(mode==='hard'){ f=(Math.floor(t*17)%3===0)?rnd(0,0.3):rnd(0.7,1.4); }
        else { f=0.92+0.08*Math.sin(t*13.7)+((Math.floor(t*2.3)%17===0)?-0.55:0); }
        L.intensity=this.base*Math.max(0,f);
        if(bm) bm.material.color.copy(bc).multiplyScalar(Math.max(0.05,f));
        return mode==='hard'?1:(mode==='off'?0:0.25);
      }};
  }
  function eyes(S,name,x,y,z){
    var g=new THREE.Group(), m=basic(0xd9a441);
    mesh(g,G.sph,m,-0.09,0,0,0.09); mesh(g,G.sph,m,0.09,0,0,0.09);
    g.position.set(x,y,z); g.visible=false; S.root.add(g); reg(S,name,g);
    return function(t){ if(g.visible) g.scale.setScalar(1+0.18*Math.sin(t*3.1)); };
  }
  function moon(S,x,y,z,c,i){ var l=new THREE.DirectionalLight(c,i); l.position.set(x,y,z); S.root.add(l); }

  /* ============ CAM 01 — NORTHERN FOREST ============ */
  function forest(){
    var S=newScene(0x0b120e,0.052,0x22332e,0x0a0f0b,0x2a3430);
    S.cam.position.set(0,1.7,6); S.cam.lookAt(0,1.4,-20); S.cam.fov=62; S.cam.updateProjectionMatrix();
    S.tint=new THREE.Vector3(0.93,1.06,0.97);
    terrain(S,64,30,0x16211a,0x101a14,true);
    var F=treeField(S,{count:110,x0:-27,x1:27,z0:-46,z1:-4,s0:0.8,s1:1.5,
      pal:[0x14231a,0x1a2b20,0x0f1c15],clear:function(x,z){ return Math.abs(x-trailX(z))<1.6 || (Math.abs(x)<3&&z>-8); }});
    scatter(S,G.rock,mat(0x2c2e2a),22,-22,22,-40,-4,0.3,0.8);
    scatter(S,G.cone,mat(0x11201a),40,-22,22,-40,-3,0.4,0.9,0.2);
    var cab=new THREE.Group(); cab.position.set(-7,H(-7,-34),-34); S.root.add(cab);
    box(cab,4,2.6,3,texMat('wood',2,1),0,1.3,0);
    var roof=mesh(cab,G.cone4,mat(0x1c150e),0,3.2,0,3.1,1.4,2.4); roof.rotation.y=Math.PI/4;
    box(cab,0.8,1.6,0.05,basic(0x05070a),0.6,0.8,1.53);
    box(cab,0.7,0.7,0.05,basic(0x2a3038),-1,1.5,1.53);
    blob(S,-7,-34,2.6);
    var mkM=mat(0x3a2c1e), tip=basic(0xd9a441);
    [[-8,'marker1'],[-16,'marker2'],[-26,'marker3']].forEach(function(v){
      var g=new THREE.Group(), z=v[0], x=trailX(z)+1.1;
      mesh(g,G.cyl,mkM,0,0.4,0,0.09,0.8,0.09); mesh(g,G.sph,tip,0,0.84,0,0.09);
      g.position.set(x,H(x,z),z); S.root.add(g); reg(S,v[1],g);
    });
    var ex=new THREE.Group();
    mesh(ex,G.trunk,mat(0x241a12),0,1.3,0,1,2.6,1);
    mesh(ex,G.cone,mat(0x14231a),0,3.6,0,1.5,2.2,1.5);
    mesh(ex,G.cone,mat(0x14231a),0,4.7,0,1.05,1.7,1.05);
    ex.position.set(trailX(-14)+0.3,H(trailX(-14),-14),-14); ex.visible=false; S.root.add(ex); reg(S,'extraTree',ex);
    var pulseEyes=eyes(S,'eyes',-4,1.35,-30);
    pt(S,'trailPt',0.8,0.7,-12); pt(S,'entA',-3,H(-3,-18),-18); pt(S,'entB',4,H(4,-26),-26);
    pt(S,'swayPt',F.bases[5].x,3,F.bases[5].z);
    moon(S,6,14,4,0x9fb8c8,0.5);
    var ff=fireflies(S,34,[-14,14,-30,-6],0x9fb86a);
    S.fns.setSway=function(i){ S.state.sway=i; };
    S.update=function(dt,t){ F.sway(t,S.state.sway); ff(t); pulseEyes(t); S.tickPulses(dt); };
    return S;
  }

  /* ============ CAM 02 — HOTEL WEST WING ============ */
  function corridor(){
    var S=newScene(0x120e08,0.06,0x1c1a14,0x060505,0x342c20);
    S.cam.position.set(0,1.6,2.5); S.cam.lookAt(0,1.5,-20); S.cam.fov=58; S.cam.updateProjectionMatrix();
    S.tint=new THREE.Vector3(1.10,1.00,0.85);
    var floor=mesh(S.root,G.plane,texMat('carpet',2,14),0,0,-9,4,26,1); floor.rotation.x=-Math.PI/2;
    var wallM=texMat('wall',8,1);
    var wl=mesh(S.root,G.plane,wallM,-2,1.6,-9,26,3.2,1); wl.rotation.y=Math.PI/2;
    var wr=mesh(S.root,G.plane,wallM,2,1.6,-9,26,3.2,1); wr.rotation.y=-Math.PI/2;
    var ceil=mesh(S.root,G.plane,texMat('plaster',3,12),0,3.2,-9,4,26,1); ceil.rotation.x=Math.PI/2;
    var trim=mat(0x241a10);
    box(S.root,0.06,0.9,26,trim,-1.97,0.45,-9); box(S.root,0.06,0.9,26,trim,1.97,0.45,-9);
    box(S.root,0.08,0.08,26,trim,-1.96,2.6,-9); box(S.root,0.08,0.08,26,trim,1.96,2.6,-9);
    var doorM=texMat('wood',1,2), frameM=mat(0x1c130c), knob=basic(0x8a7a4a);
    function door(x,z,side,name){
      var g=new THREE.Group(); g.position.set(x,0,z-0.45); S.root.add(g);
      box(g,0.07,2.1,0.92,doorM,0,1.05,0.46);
      mesh(g,G.sph,knob,side*0.06,1.05,0.8,0.06);
      box(S.root,0.1,2.25,0.1,frameM,x,1.12,z-0.5); box(S.root,0.1,2.25,0.1,frameM,x,1.12,z+0.5);
      box(S.root,0.1,0.1,1.1,frameM,x,2.2,z);
      reg(S,name,g); return g;
    }
    door(-1.94,-4,1,'doorL1'); door(-1.94,-9,1,'doorL2'); door(-1.94,-14,1,'doorL3');
    door(1.94,-4,-1,'doorR1'); door(1.94,-9,-1,'doorR2'); door(1.94,-14,-1,'doorR3');
    var strip=basic(0xd9b36a);
    [-3,-8,-13,-18].forEach(function(z){ box(S.root,0.5,0.05,0.18,strip,0,3.16,z); });
    var bulb=box(S.root,0.5,0.05,0.18,basic(0xd9b36a),0,3.16,-6);
    var rig=lightRig(S,0xd9b36a,0.95,15,0,2.9,-6,bulb);
    box(S.root,4,3.2,0.1,mat(0x1a1610),0,1.6,-22);
    box(S.root,1.5,2.4,0.06,basic(0x020304),0,1.2,-21.94);
    box(S.root,0.1,3.2,4,mat(0x1a1610),-2,1.6,-18.5);
    var side=mesh(S.root,G.plane,basic(0x020304),-1.94,1.3,-18,2.2,2.6,1); side.rotation.y=Math.PI/2;
    var ch=new THREE.Group(); ch.position.set(1.3,0,-11); ch.rotation.y=-1.2; S.root.add(ch);
    var chM=mat(0x2e2114);
    box(ch,0.45,0.05,0.45,chM,0,0.45,0); box(ch,0.45,0.55,0.05,chM,0,0.75,-0.2);
    [[-0.18,-0.18],[0.18,-0.18],[-0.18,0.18],[0.18,0.18]].forEach(function(v){ box(ch,0.05,0.45,0.05,chM,v[0],0.22,v[1]); });
    blob(S,1.3,-11,0.5); reg(S,'chair',ch);
    var pg=new THREE.Group(); pg.position.set(-1.96,1.8,-6.5); pg.rotation.y=Math.PI/2; S.root.add(pg);
    box(pg,0.7,0.9,0.05,mat(0x3a2c1e),0,0,0);
    mesh(pg,G.plane,texMat('plaster',1,1),0,0,0.03,0.58,0.78,1);
    reg(S,'painting',pg);
    pt(S,'lightPt',0,2.8,-6); pt(S,'entEnd',0,0,-20.3);
    S.fns.setLight=function(m){ S.state.light=m; };
    S.update=function(dt,t){
      var buzz=rig.tick(t);
      NW.Audio.setBuzz(NW.Cams.current===1?buzz:0);
      S.tickPulses(dt);
    };
    return S;
  }

  /* ============ CAM 03 — COURTYARD ============ */
  function courtyard(){
    var S=newScene(0x0c1110,0.045,0x26302c,0x0a0d0b,0x2c3430);
    S.cam.position.set(0,1.8,7); S.cam.lookAt(0,2,-8); S.cam.fov=60; S.cam.updateProjectionMatrix();
    S.tint=new THREE.Vector3(0.95,1.02,1.07);
    var g=mesh(S.root,G.plane,texMat('cobble',10,8),0,0,-2,42,32,1); g.rotation.x=-Math.PI/2;
    box(S.root,26,11,2,texMat('brick',8,4),0,5.5,-13);
    box(S.root,1.8,2.6,0.1,basic(0x04060a),0,1.3,-11.94);
    box(S.root,3,0.3,1.4,mat(0x2c2e2a),0,0.15,-11);
    var winG=new THREE.PlaneGeometry(0.95,1.35);
    var winM=NW.PSX.patch(new THREE.MeshLambertMaterial({color:0xffffff,emissive:0x0a0e12}));
    var wins=new THREE.InstancedMesh(winG,winM,21); wins.frustumCulled=false; S.root.add(wins);
    var winPos=[], winCol=[], c=new THREE.Color();
    for(var i=0;i<21;i++){
      var col=i%7, row=Math.floor(i/7), x=-9+col*3, y=2.4+row*2.9;
      D.position.set(x,y,-11.96); D.rotation.set(0,0,0); D.scale.set(1,1,1); D.updateMatrix();
      wins.setMatrixAt(i,D.matrix); winPos.push([x,y]);
      c.setHex(0x10151a).multiplyScalar(rnd(0.8,1.6)); winCol.push(c.clone()); wins.setColorAt(i,c);
    }
    wins.instanceColor.needsUpdate=true;
    var wf=mesh(S.root,G.plane,basic(0xffffff,{map:TX.figure}),winPos[12][0],winPos[12][1],-11.93,0.9,1.3,1);
    wf.visible=false; reg(S,'winFigure',wf);
    var bench=new THREE.Group(); bench.position.set(3.2,0,-4); S.root.add(bench);
    var bM=mat(0x2e2114);
    box(bench,1.7,0.07,0.45,bM,0,0.45,0); box(bench,1.7,0.4,0.06,bM,0,0.75,-0.22);
    box(bench,0.08,0.45,0.4,bM,-0.7,0.22,0); box(bench,0.08,0.45,0.4,bM,0.7,0.22,0);
    blob(S,3.2,-4,1); reg(S,'bench',bench);
    var ftn=new THREE.Group(); ftn.position.set(-3.5,0,-5); S.root.add(ftn);
    var stone=mat(0x3a3c38);
    mesh(ftn,G.cyl,stone,0,0.3,0,3.2,0.6,3.2);
    mesh(ftn,G.cyl,basic(0x0a0f12),0,0.56,0,2.7,0.06,2.7);
    var colm=mesh(ftn,G.cylT,stone,0.2,1,0,0.5,1.5,0.5); colm.rotation.z=0.3;
    var water=mesh(ftn,G.circle,basic(0x14232c,{transparent:true,opacity:0.92}),0,0.6,0,2.6,2.6,1);
    water.rotation.x=-Math.PI/2; water.visible=false; water.renderOrder=1; reg(S,'water',water);
    blob(S,-3.5,-5,1.9); reg(S,'fountain',ftn);
    var lampG=new THREE.Group(); lampG.position.set(5.5,0,-7); S.root.add(lampG);
    mesh(lampG,G.cyl,mat(0x1c1e20),0,1.7,0,0.12,3.4,0.12);
    box(lampG,0.4,0.25,0.4,mat(0x1c1e20),0,3.5,0);
    var bulb=mesh(lampG,G.sph,basic(0xd9a441),0,3.38,0,0.22);
    var rig=lightRig(S,0xd9a441,0.95,17,5.5,3.3,-7,bulb);
    var gate=new THREE.Group(); gate.position.set(11.5,0,-3); gate.rotation.y=-0.6; S.root.add(gate);
    var gM=mat(0x22262a);
    box(gate,0.15,2.2,0.15,gM,-1.2,1.1,0); box(gate,0.15,2.2,0.15,gM,1.2,1.1,0);
    var panel=new THREE.Group(); panel.position.set(-1.1,0,0); gate.add(panel);
    for(var b=0;b<7;b++) box(panel,0.05,1.9,0.05,gM,0.15+b*0.32,0.95,0);
    box(panel,2.2,0.06,0.06,gM,1.1,1.85,0); box(panel,2.2,0.06,0.06,gM,1.1,0.25,0);
    reg(S,'gate',panel);
    scatter(S,G.cone,mat(0x11201a),14,-12,12,-11.5,-10,0.5,1,0.25);
    var sideTrees=treeField(S,{count:10,x0:-19,x1:19,z0:-9,z1:-4,s0:1.2,s1:1.8,
      pal:[0x0f1c15,0x14231a],clear:function(x,z){ return Math.abs(x)<13; }});
    pt(S,'lampPt',5.5,2.6,-7); pt(S,'winPt8',winPos[8][0],winPos[8][1],-11.9);
    pt(S,'entGate',10.8,0,-2.2); pt(S,'entFacade',0,0,-10.5);
    moon(S,-4,12,6,0x8fa8b8,0.35);
    var fog=fogPlanes(S,3,0.6,-9,-1);
    S.fns.setLight=function(m){ S.state.light=m; };
    S.fns.setWindow=function(i,hex){
      if(hex==null) wins.setColorAt(i,winCol[i]);
      else wins.setColorAt(i,c.set(hex));
      wins.instanceColor.needsUpdate=true;
    };
    S.fns.setWater=function(b){ S.state.water=b; water.visible=b; };
    S._resets.push(function(){ for(var i=0;i<21;i++) wins.setColorAt(i,winCol[i]); wins.instanceColor.needsUpdate=true; water.visible=false; });
    S.update=function(dt,t){
      rig.tick(t); fog(t); sideTrees.sway(t,-1);
      if(S.state.water){ water.material.opacity=0.8+0.15*Math.sin(t*6); water.scale.setScalar(2.6+0.05*Math.sin(t*4)); }
      S.tickPulses(dt);
    };
    return S;
  }

  /* ============ CAM 04 — MAIN LOBBY ============ */
  function lobby(){
    var S=newScene(0x100d08,0.035,0x201c14,0x080604,0x322c22);
    S.cam.position.set(0,1.7,6.5); S.cam.lookAt(0,1.6,-5); S.cam.fov=62; S.cam.updateProjectionMatrix();
    S.tint=new THREE.Vector3(1.08,1.00,0.90);
    var fl=mesh(S.root,G.plane,texMat('checker',9,8),0,0,-1,18,16,1); fl.rotation.x=-Math.PI/2;
    var wallM=texMat('plaster',6,2);
    mesh(S.root,G.plane,wallM,0,2,-8,18,4,1);
    var wl=mesh(S.root,G.plane,wallM,-9,2,-1,16,4,1); wl.rotation.y=Math.PI/2;
    var wr=mesh(S.root,G.plane,wallM,9,2,-1,16,4,1); wr.rotation.y=-Math.PI/2;
    var ce=mesh(S.root,G.plane,texMat('plaster',6,5),0,4,-1,18,16,1); ce.rotation.x=Math.PI/2;
    var rug=mesh(S.root,G.plane,texMat('carpet',3,2),0,0.015,0,6,4,1); rug.rotation.x=-Math.PI/2;
    var woodM=texMat('wood',2,1);
    box(S.root,3.4,1,0.9,woodM,-2,0.5,-4);
    box(S.root,0.9,1,1.8,woodM,-3.5,0.5,-3.2);
    box(S.root,3.6,0.08,1.05,mat(0x1c130c),-2,1.04,-4);
    var bell=new THREE.Group(); bell.position.set(-1.2,1.08,-3.7); S.root.add(bell);
    mesh(bell,G.cyl,basic(0x8a7a4a),0,0.03,0,0.14,0.05,0.14);
    mesh(bell,G.sph,basic(0xb09a5a),0,0.09,0,0.11);
    reg(S,'bell',bell);
    var radio=new THREE.Group(); radio.position.set(-3.2,1.08,-4); S.root.add(radio);
    box(radio,0.4,0.22,0.18,mat(0x1a1d20),0,0.11,0);
    var led=box(radio,0.04,0.04,0.02,basic(0x4a1a12),0.12,0.16,0.1);
    reg(S,'radio',radio); reg(S,'radioLed',led);
    var stepM=mat(0x2a241c);
    for(var i=0;i<9;i++) box(S.root,2.6,0.16,0.55,stepM,6.2,0.08+i*0.16,-3.2-i*0.55);
    box(S.root,2.6,0.16,2,stepM,6.2,1.52,-8.6);
    var rail=box(S.root,0.06,0.06,6.4,mat(0x241a10),4.95,1.6,-5.6); rail.rotation.x=0.28;
    var pilM=mat(0x35322a);
    [[-4,-2],[4,-2],[-4,-6],[4,-6]].forEach(function(v){ mesh(S.root,G.cyl,pilM,v[0],2,v[1],0.7,4,0.7); });
    var chair=new THREE.Group(); chair.position.set(2.5,0,-1); chair.rotation.y=0.6; S.root.add(chair);
    var cM=mat(0x3a2422);
    box(chair,0.8,0.35,0.75,cM,0,0.3,0); box(chair,0.8,0.6,0.18,cM,0,0.75,-0.3);
    box(chair,0.15,0.5,0.7,cM,-0.42,0.45,0); box(chair,0.15,0.5,0.7,cM,0.42,0.45,0);
    blob(S,2.5,-1,0.8); reg(S,'chairL',chair);
    var sofa=new THREE.Group(); sofa.position.set(-5.5,0,0.5); sofa.rotation.y=1.2; S.root.add(sofa);
    box(sofa,2,0.4,0.8,cM,0,0.3,0); box(sofa,2,0.55,0.2,cM,0,0.7,-0.32);
    blob(S,-5.5,0.5,1.2);
    var pend=new THREE.Group(); pend.position.set(0,3.95,-3); S.root.add(pend);
    mesh(pend,G.cyl,mat(0x141210),0,-0.4,0,0.03,0.8,0.03);
    mesh(pend,G.cone,mat(0x2a2416),0,-0.85,0,0.7,0.3,0.7);
    var bulb=mesh(pend,G.sph,basic(0xd9b36a),0,-0.98,0,0.16);
    var pl=new THREE.PointLight(0xd9b36a,0.9,15,1); pl.position.set(0,-1.05,0); pend.add(pl);
    reg(S,'pendant',pend);
    var clock=new THREE.Group(); clock.position.set(0,2.9,-7.9); S.root.add(clock);
    mesh(clock,G.cyl,mat(0x241a10),0,0,-0.02,1.1,0.08,1.1).rotation.x=Math.PI/2;
    mesh(clock,G.circle,basic(0xffffff,{map:TX.clock}),0,0,0.03,1,1,1);
    function hand(len,w,col,z){
      var hg=new THREE.Group(); hg.position.set(0,0,z); clock.add(hg);
      box(hg,w,len,0.012,basic(col),0,len/2,0); return hg;
    }
    var hourH=hand(0.22,0.035,0x2a2620,0.045), minH=hand(0.36,0.025,0x2a2620,0.055), secH=hand(0.42,0.012,0x8a3a30,0.065);
    reg(S,'clock',clock);
    mesh(S.root,G.plane,basic(0xffffff,{map:TX.sign}),0,3.6,-7.92,2.2,0.8,1);
    [[-6],[6]].forEach(function(v){
      box(S.root,1.7,2.7,0.08,basic(0x020304),v[0],1.35,-7.95);
      box(S.root,1.9,0.1,0.12,mat(0x241a10),v[0],2.75,-7.9);
    });
    pt(S,'entStairs',6.2,1.35,-6.4); pt(S,'pendPt',0,3,-3);
    var tickAcc=0;
    S.fns.setClock=function(b){ S.state.clock=b; };
    S.fns.setSwing=function(a){ S.state.swing=a; };
    S.update=function(dt,t){
      pend.rotation.z=Math.sin(t*1.1)*S.state.swing;
      pl.intensity=0.9*(0.9+0.1*Math.sin(t*11.3));
      if(S.state.clock){
        secH.rotation.z-=dt*(Math.PI/3);
        minH.rotation.z=-(t/60)*Math.PI*2;
        hourH.rotation.z=-(t/360)*Math.PI;
        tickAcc+=dt;
        if(tickAcc>=1){ tickAcc-=1; if(NW.Cams.current===3) NW.Audio.cue('tick',{pan:0.2,gain:0.6}); }
      }
      S.tickPulses(dt);
    };
    return S;
  }

  /* ============ CAM 05 — DEEP FOREST ============ */
  function deep(){
    var S=newScene(0x0a0f0b,0.085,0x1c2620,0x070a08,0x24302a);
    S.cam.position.set(0,1.6,4); S.cam.lookAt(0,1.5,-18); S.cam.fov=60; S.cam.updateProjectionMatrix();
    S.tint=new THREE.Vector3(0.90,1.05,0.92);
    terrain(S,54,26,0x101a14,0x0b140f,false);
    var fixed={}; fixed[12]=[2.5,-14];
    var F=treeField(S,{count:150,x0:-21,x1:21,z0:-42,z1:-3,s0:0.9,s1:1.7,fixed:fixed,
      pal:[0x0f1c15,0x14231a,0x0c1811],clear:function(x,z){ return Math.abs(x)<1.4&&z>-6; }});
    scatter(S,G.rock,mat(0x26282a),16,-18,18,-36,-4,0.3,0.7);
    var bushes=scatter(S,G.cone,mat(0x0e1c15),30,-18,18,-34,-4,0.4,0.9,0.2);
    var fM=mat(0x2a241c);
    for(var x=-12;x<=12;x+=2){ if(x===2||x===4) continue;
      box(S.root,0.12,1.1,0.12,fM,x,H(x,-10)+0.55,-10);
    }
    box(S.root,12,0.07,0.07,fM,-6,H(-6,-10)+0.95,-10);
    box(S.root,12,0.07,0.07,fM,-6,H(-6,-10)+0.45,-10);
    box(S.root,8,0.07,0.07,fM,8,H(8,-10)+0.95,-10);
    box(S.root,8,0.07,0.07,fM,8,H(8,-10)+0.45,-10);
    var sec=new THREE.Group(); sec.position.set(2,H(2,-10),-10); S.root.add(sec);
    box(sec,0.12,1.1,0.12,fM,0,0.55,0); box(sec,0.12,1.1,0.12,fM,2,0.55,0);
    box(sec,2.1,0.07,0.07,fM,1,0.95,0); box(sec,2.1,0.07,0.07,fM,1,0.45,0);
    reg(S,'fenceSec',sec);
    var tower=new THREE.Group(); tower.position.set(-1,H(-1,-38),-38); S.root.add(tower);
    box(tower,2.4,7,2.4,mat(0x14100c),0,3.5,0);
    mesh(tower,G.cone4,mat(0x0e0b08),0,7.8,0,2,1.6,2).rotation.y=Math.PI/4;
    box(tower,0.5,0.7,0.05,basic(0x1c2228),0,5.4,1.23);
    var mic=new THREE.Group(); mic.position.set(1.7,H(1.7,-2.5),-2.5); S.root.add(mic);
    mesh(mic,G.cyl,mat(0x1c1e20),0,0.8,0,0.05,1.6,0.05);
    box(mic,0.16,0.2,0.12,mat(0x22262a),0,1.65,0);
    reg(S,'mic5',mic);
    var pulseEyes=eyes(S,'eyes5',-2,1.5,-20);
    pt(S,'treePt12',2.5,2,-14); pt(S,'entNear',2.2,H(2.2,-8.6),-8.6); pt(S,'entFar',0,H(0,-26),-26);
    moon(S,4,14,2,0x8fa8b8,0.25);
    var ff=fireflies(S,22,[-10,10,-24,-6],0x88a86a);
    var rustleT=0;
    S.fns.hideTree=function(i,b){ F.hide(i,b); };
    S.update=function(dt,t){
      F.sway(t,S.state.sway); ff(t); pulseEyes(t);
      rustleT+=dt;
      if(rustleT>7){ rustleT=0; bushes.rotation.z=Math.sin(t*9)*0.004; }
      S.tickPulses(dt);
    };
    return S;
  }

  function buildAll(){
    if(R.built) return R.list;
    initAssets();
    R.list=[forest(),corridor(),courtyard(),lobby(),deep()];
    R.list.forEach(function(S){ S.root.updateMatrixWorld(true); });
    R.built=true;
    return R.list;
  }
  function resetAll(){ R.list.forEach(function(S){ S.reset(); }); NW.Entity.hide(); }
  return { buildAll:buildAll, resetAll:resetAll, get list(){ return R.list; } };
})();