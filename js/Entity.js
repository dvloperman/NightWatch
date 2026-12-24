/* The recurring entity: unnaturally tall, narrow, long-armed, tilted head.
   One pooled instance moved between scenes. Restrained idle motion only. */
NW.Entity = (function(){
  var root, head, armL, armR, torso, curCam=-1, vis=false, baseTilt=0.26;
  function build(){
    root=new THREE.Group();
    var m=NW.PSX.patch(new THREE.MeshLambertMaterial({color:0x0c0e10,emissive:0x020304}));
    function B(w,h,d,x,y,z,p){ var ms=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m); ms.position.set(x,y,z); (p||root).add(ms); return ms; }
    function C(r1,r2,h,x,y,z,p){ var ms=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,5),m); ms.position.set(x,y,z); (p||root).add(ms); return ms; }
    C(0.05,0.07,1.05,-0.09,0.52,0); C(0.05,0.07,1.05,0.09,0.52,0);
    B(0.1,0.05,0.22,-0.09,0.03,0.05); B(0.1,0.05,0.22,0.09,0.03,0.05);
    torso=C(0.13,0.19,0.95,0,1.5,0); torso.scale.x=0.72; torso.rotation.x=0.1;
    B(0.34,0.1,0.16,0,1.98,0.02);
    C(0.035,0.045,0.32,0,2.12,0.03);
    head=new THREE.Group(); head.position.set(0,2.32,0.03); root.add(head);
    var skull=new THREE.Mesh(new THREE.IcosahedronGeometry(0.14,0),m);
    skull.scale.set(0.85,1.35,0.9); head.add(skull);
    var face=new THREE.Mesh(new THREE.PlaneGeometry(0.05,0.02),
      new THREE.MeshBasicMaterial({color:0x39423c,transparent:true,opacity:0.55}));
    face.position.set(0.02,0.02,0.125); head.add(face);
    head.rotation.z=baseTilt;
    armL=new THREE.Group(); armL.position.set(-0.2,1.95,0.02); root.add(armL);
    C(0.035,0.045,0.62,0,-0.31,0,armL);
    var faL=C(0.028,0.035,0.66,0.01,-0.93,0.02,armL); faL.rotation.x=-0.06;
    B(0.05,0.14,0.05,0.02,-1.3,0.04,armL);
    armR=new THREE.Group(); armR.position.set(0.2,1.95,0.02); armR.rotation.z=-0.05; root.add(armR);
    C(0.035,0.045,0.62,0,-0.31,0,armR);
    var faR=C(0.028,0.035,0.66,-0.01,-0.93,0.02,armR); faR.rotation.x=-0.1;
    B(0.05,0.14,0.05,-0.02,-1.3,0.04,armR);
    var sh=new THREE.Mesh(new THREE.CircleGeometry(0.45,10),
      new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:0.4,depthWrite:false}));
    sh.rotation.x=-Math.PI/2; sh.position.y=0.02; sh.renderOrder=1; root.add(sh);
    root.visible=false;
  }
  function place(camIdx,pos,ry,s){
    var S=NW.Scenes.list[camIdx];
    if(root.parent) root.parent.remove(root);
    S.root.add(root);
    root.position.copy(pos); root.rotation.set(0,ry||0,0); root.scale.setScalar(s||1);
    root.visible=true; vis=true; curCam=camIdx;
  }
  function hide(){ if(root){ root.visible=false; } vis=false; curCam=-1; }
  function update(dt,t){
    if(!vis) return;
    root.rotation.z=Math.sin(t*0.4)*0.02;
    head.rotation.z=baseTilt+Math.sin(t*0.23)*0.07;
    head.rotation.y=Math.sin(t*0.11)*0.22;
    armL.rotation.x=Math.sin(t*0.31)*0.03;
    armR.rotation.x=Math.sin(t*0.27+1)*0.03;
    torso.scale.y=1+Math.sin(t*0.8)*0.004;
  }
  return { build:build, place:place, hide:hide, update:update,
           get visible(){ return vis; }, get cam(){ return curCam; } };
})();