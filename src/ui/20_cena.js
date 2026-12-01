/* ---------- cena 3D ---------- */
let renderer,scene,camera,group,instMeshes=[],shell,capCut,voidE,voidB,clipPlane,dirty=true;
const cam={th:0.75,ph:1.05,r:150,tx:0,ty:20,tz:0};
function initThree(){
  if(typeof THREE==='undefined')throw new Error('A biblioteca three.js não carregou. Verifique a conexão e recarregue a página.');
  const cv=$('c3d');
  renderer=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true});
  renderer.outputEncoding=THREE.sRGBEncoding;renderer.localClippingEnabled=true;renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(32,1,1,4000);
  scene.add(new THREE.HemisphereLight(0xffffff,0x5a5550,0.75));
  const d=new THREE.DirectionalLight(0xffffff,0.9);d.position.set(120,200,140);scene.add(d);
  const f=new THREE.DirectionalLight(0xffffff,0.3);f.position.set(-150,60,-120);scene.add(f);
  group=new THREE.Group();group.rotation.x=-Math.PI/2;scene.add(group);
  clipPlane=new THREE.Plane(new THREE.Vector3(-1,0,0),1e5);
  new ResizeObserver(()=>resize()).observe($('view'));resize();
  controls(cv);
  const loop=()=>{if(dirty){updateCam();renderer.render(scene,camera);dirty=false;}requestAnimationFrame(loop);};loop();
}
function resize(){const v=$('view'),w=v.clientWidth,h=v.clientHeight;if(!renderer||!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();dirty=true;}
function updateCam(){const s=Math.sin(cam.ph);camera.position.set(cam.tx+cam.r*s*Math.sin(cam.th),cam.ty+cam.r*Math.cos(cam.ph),cam.tz+cam.r*s*Math.cos(cam.th));camera.lookAt(cam.tx,cam.ty,cam.tz);}
function controls(cv){
  const ptrs=new Map();let mode=null,last=null,pinch0=0;
  cv.addEventListener('contextmenu',e=>e.preventDefault());
  cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,[e.clientX,e.clientY]);
    mode=(e.button===2||e.shiftKey)?'pan':'rot';last=[e.clientX,e.clientY];
    if(ptrs.size===2){const p=[...ptrs.values()];pinch0=Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1]);mode='pinch';}});
  cv.addEventListener('pointermove',e=>{if(!ptrs.has(e.pointerId))return;ptrs.set(e.pointerId,[e.clientX,e.clientY]);
    if(mode==='pinch'&&ptrs.size===2){const p=[...ptrs.values()],d=Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1]);if(pinch0>0){cam.r=Math.min(1200,Math.max(20,cam.r*pinch0/d));pinch0=d;dirty=true;}return;}
    const dx=e.clientX-last[0],dy=e.clientY-last[1];last=[e.clientX,e.clientY];
    if(mode==='rot'){cam.th-=dx*0.006;cam.ph=Math.min(3.1,Math.max(0.05,cam.ph-dy*0.006));}
    else if(mode==='pan'){const k=cam.r*0.0016,ct=Math.cos(cam.th),stt=Math.sin(cam.th);cam.tx-=dx*k*ct;cam.tz+=dx*k*stt;cam.ty+=dy*k;}
    dirty=true;});
  const up=e=>{ptrs.delete(e.pointerId);if(ptrs.size<2&&mode==='pinch')mode=null;if(ptrs.size===1){last=[...ptrs.values()][0];mode='rot';}};
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  cv.addEventListener('wheel',e=>{e.preventDefault();cam.r=Math.min(1200,Math.max(20,cam.r*Math.exp(e.deltaY*0.0012)));dirty=true;},{passive:false});
}
// imagem da vista 3D para o relatório: o CP compactado (sai da animação e volta), com o corte e as opções da tela;
// desenha e lê no mesmo passo, sem preserveDrawingBuffer
function fotoCena(){
  if(!renderer||!result)return null;const anim=viewMode==='a'&&!!mold;if(anim)setViewMode('c');
  updateCam();renderer.render(scene,camera);const url=renderer.domElement.toDataURL('image/png');
  if(anim)setViewMode('a');return url;
}
function lin(rgb){return new THREE.Color(rgb[0]/255,rgb[1]/255,rgb[2]/255).convertSRGBToLinear();}
function particleRGB(i){return colorMode==='s'?stonePal()[toneOf(i)]:fracColor(result.fr[i]);}
function disposeScene(){
  while(group.children.length){const o=group.children.pop();if(o.geometry)o.geometry.dispose();if(o.material){if(o.material.map)o.material.map.dispose();o.material.dispose();}}
  instMeshes=[];
}
function buildScene(r){
  disposeScene();
  const byT=new Map();for(let i=0;i<r.tpl.length;i++){const t=r.tpl[i];if(!byT.has(t))byT.set(t,[]);byT.get(t).push(i);}
  const m4=new THREE.Matrix4(),qq=new THREE.Quaternion(),pp=new THREE.Vector3(),ss=new THREE.Vector3();
  const mat=new THREE.MeshStandardMaterial({flatShading:true,roughness:0.92,metalness:0,side:THREE.DoubleSide,clippingPlanes:[clipPlane]});
  for(const [t,list] of byT){
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(r.lib[t].v,3));g.setIndex(new THREE.BufferAttribute(r.lib[t].f,1));g.computeVertexNormals();
    const im=new THREE.InstancedMesh(g,mat,list.length);im.userData.ids=list;
    list.forEach((i,k)=>{pp.set(r.pos[3*i],r.pos[3*i+1],r.pos[3*i+2]);qq.set(r.q[4*i+1],r.q[4*i+2],r.q[4*i+3],r.q[4*i]);const s=r.sc[i];ss.set(s,s,s);
      m4.compose(pp,qq,ss);im.setMatrixAt(k,m4);im.setColorAt(k,lin(particleRGB(i)));});
    im.instanceMatrix.needsUpdate=true;if(im.instanceColor)im.instanceColor.needsUpdate=true;
    group.add(im);instMeshes.push(im);
  }
  {const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(r.meshE.pos,3));g.setIndex(new THREE.BufferAttribute(r.meshE.idx,1));g.computeVertexNormals();
    voidE=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:lin(C_VOID),roughness:0.6,side:THREE.DoubleSide,clippingPlanes:[clipPlane]}));group.add(voidE);}
  {const nb=r.bubbles.length/4,g=new THREE.IcosahedronGeometry(1,2);
    voidB=new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial({color:lin(C_VOID),roughness:0.6,clippingPlanes:[clipPlane]}),Math.max(nb,1));voidB.count=nb;
    const q0=new THREE.Quaternion();
    for(let k=0;k<nb;k++){const b=r.bubbles;pp.set(b[4*k],b[4*k+1],b[4*k+2]);ss.setScalar(b[4*k+3]);m4.compose(pp,q0,ss);voidB.setMatrixAt(k,m4);}
    voidB.instanceMatrix.needsUpdate=true;group.add(voidB);}
  // 3.6: superfície real. A casca externa vem dos voxels (worker, meshS): reentrâncias e poros da superfície são cavidades com
  // relevo, a borda não é um cilindro perfeito e as faces de cima e de baixo saem da mesma malha. Só desenho: as estatísticas não mudam
  {const m=r.meshS,g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(m.pos,3));g.setIndex(new THREE.BufferAttribute(m.idx,1));
    g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(m.pos.length),3));g.computeVertexNormals();shellNormals(g,r);
    shell=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:SHELL_ROUGH,metalness:0,side:THREE.DoubleSide,clippingPlanes:[clipPlane]}));group.add(shell);}
  const capMat=clip=>new THREE.MeshBasicMaterial({alphaTest:0.5,side:THREE.DoubleSide,clippingPlanes:clip?[clipPlane]:[]});
  capCut=new THREE.Mesh(new THREE.PlaneGeometry(1,1),capMat(false));group.add(capCut);
  cam.r=Math.max(r.R,r.H)*5.6;cam.tx=0;cam.ty=r.H/2;cam.tz=0;
  camC=Object.assign({},cam);viewMode='c';group.rotation.x=-Math.PI/2;group.position.y=0;
  buildAnimParts(r);
  $('cut').value=500;updateCaps(true);applyModes();
}

/* ---------- animação da compactação: molde transparente, base, soquete (pé + haste) ou placa, molde inclinado no giratório ---------- */
let mold=null,base=null,foot=null,shaft=null,viewMode='c',camA=null,camC=null,curF=0,playing=false,speed=1,animT=0,lastT=0,
  aTL=null,aProto='w',tiltEx=true;
// inclinação do giratório no desenho: 1,16° reais quase não se veem; a opção multiplica o ângulo só na tela
const TILT_X=5;
// linha do tempo (segundos a 1×): um golpe simulado por segundo (queda do soquete, impacto, apoio e volta), um giro simulado
// por segundo (pelo ângulo phi acumulado do molde); as outras fases correm a 24 quadros por segundo.
// f0 é o primeiro quadro mostrado: a fase "reunir a mistura" dos resultados antigos (sem gravidade, apertada por cima e por
// baixo) não aparece; a animação começa na queda no molde
const blowKey=t=>{const m=/^(Golpes?|Giro) (\d+)/.exec(t);return m?(m[1]==='Giro'?'r':'g')+m[2]+(t.includes('face 2')?'b':''):null;};
function buildTimeline(A){
  const nf=A.nf,T=new Float64Array(nf),key=A.txt.map(blowKey),ham=k=>A.F[2*k+1];
  let f0=A.txt.findIndex(t=>t.startsWith('Queda no molde'));if(f0<0||f0>=nf-1)f0=0;
  for(let k=f0+1;k<nf;){
    const ky=key[k];
    if(ky&&ky[0]==='g'){// os quadros de um golpe dividem 1 s: queda e impacto 0,5 · apoio 0,15 · volta 0,35
      let b=k,s=0;while(b+1<nf&&key[b+1]===ky)b++;
      const w=[];for(let j=k;j<=b;j++){const h0=ham(j-1),h1=ham(j),x=h0&&h1?0.15:h1?0.5:h0?0.35:1;w.push(x);s+=x;}
      for(let j=k;j<=b;j++)T[j]=T[j-1]+w[j-k]/s;
      k=b+1;continue;}
    const dphi=A.Z[6*k+5]-A.Z[6*k-1];
    T[k]=T[k-1]+(ky&&dphi>1e-6?dphi/(2*Math.PI):A.txt[k].startsWith('Molde virado')?0.8:1/24);k++;}
  return {T,f0,key};
}
// curva de vazios na animação (Marshall e giratório): AVC pela altura da mistura em cada quadro (lo e hi gravados em Z) contra
// golpes ou giros acumulados, desenhada até o quadro mostrado. É o AVC geométrico: a textura da superfície conta como vazio.
// O AVC do CP sem as reentrâncias (3.3) só existe no fim, depois dos voxels, e aparece à parte
let aCurve=null;
function buildAvcCurve(r,A){
  const C=r.st.comp,c=lastCfg&&lastCfg.comp;
  if(!C||!c||(C.proto!=='marshall'&&C.proto!=='giratorio'))return null;
  const area=Math.PI*c.R*c.R/1000,Vs=c.V_graudo+c.M,avc=H=>100*(area*H-Vs)/(area*H),nf=A.nf,f0=aTL.f0,T=aTL.T;
  const nb=(C.info&&C.info.golpes)||0,X=new Float64Array(nf),V=new Float64Array(nf);
  const xOf=t=>{let m=/^Golpes? (\d+)(?:–(\d+))? de (\d+) · face (\d)/.exec(t);if(m)return (+m[4]-1)*+m[3]+ +(m[2]||m[1]);
    m=/^Giro (\d+) de/.exec(t);return m?+m[1]:null;};
  for(let k=0;k<nf;k++)V[k]=avc(A.Z[6*k+3]-A.Z[6*k+2]);
  // cada golpe ou giro é um grupo de quadros com o mesmo texto: x vai do valor anterior ao do grupo ao longo do tempo da
  // animação; fora dos grupos (queda, molde virado, ajuste final) x fica parado
  let xp=0,k=f0,s1=-1;
  while(k<nf){const x=xOf(A.txt[k]);
    if(x==null){X[k]=xp;k++;continue;}
    let b=k;while(b+1<nf&&xOf(A.txt[b+1])===x)b++;
    if(s1<0)s1=Math.max(f0,k-1);
    const ta=T[k-1]??T[k],tb=T[b];for(let j=k;j<=b;j++)X[j]=xp+(x-xp)*(tb>ta?(T[j]-ta)/(tb-ta):1);
    xp=x;k=b+1;}
  if(s1<0||xp<=0)return null;
  let lo=r.st.AVC,hi=r.st.AVC;for(let j=s1;j<nf;j++){lo=Math.min(lo,V[j]);hi=Math.max(hi,V[j]);}
  return {X,V,s1,xmax:xp,ymin:Math.max(0,Math.floor(lo-0.5)),ymax:Math.ceil(hi+0.5),proto:C.proto,nb,final:r.st.AVC};
}
function drawAvcCurve(f,alvo){
  const el=alvo||$('avcplot'),a=aCurve;if(!a||(!alvo&&el.hidden))return;
  const A=result.mar.anim,last=A.nf-1,k=Math.floor(f),k1=Math.min(k+1,last),u=k1>k?f-k:0;
  const W=320,Hh=150,ml=30,mr=10,mt=18,mb=24,X=x=>ml+x/a.xmax*(W-ml-mr),Y=y=>mt+(1-(Math.min(a.ymax,Math.max(a.ymin,y))-a.ymin)/(a.ymax-a.ymin))*(Hh-mt-mb);
  const mono='font-size="10" fill="var(--muted)" font-family="IBM Plex Mono,monospace"';let g='';
  for(let i=0;i<=4;i++){const y=a.ymin+(a.ymax-a.ymin)*i/4;g+=`<line x1="${ml}" x2="${W-mr}" y1="${Y(y)}" y2="${Y(y)}" stroke="var(--line)"/><text x="${ml-4}" y="${Y(y)+3}" text-anchor="end" ${mono}>${fmt(y,0)}</text>`;}
  [0,a.xmax/2,a.xmax].forEach((x,i)=>{g+=`<text x="${X(x)}" y="${Hh-8}" text-anchor="${['start','middle','end'][i]}" ${mono}>${fmt(x,0)}</text>`;});
  if(a.proto==='marshall')g+=`<line x1="${X(a.nb)}" x2="${X(a.nb)}" y1="${mt}" y2="${Hh-mb}" stroke="var(--muted)" stroke-dasharray="2 3"/>`;
  // AVC do CP pronto (sem a textura da superfície), no fim do eixo
  g+=`<circle cx="${X(a.xmax)}" cy="${Y(a.final)}" r="3.5" fill="none" stroke="var(--fg)" stroke-width="1.5"/>`;
  const xc=a.X[k]+(a.X[k1]-a.X[k])*u,vc=a.V[k]+(a.V[k1]-a.V[k])*u;
  if(k>=a.s1){const pts=[];for(let j=a.s1;j<=k;j++)pts.push(`${X(a.X[j]).toFixed(1)},${Y(a.V[j]).toFixed(1)}`);pts.push(`${X(xc).toFixed(1)},${Y(vc).toFixed(1)}`);
    g+=`<polyline points="${pts.join(' ')}" fill="none" stroke="var(--accent)" stroke-width="1.8" stroke-linejoin="round"/>`;}
  g+=`<circle cx="${X(xc)}" cy="${Y(vc)}" r="4" fill="var(--accent)" stroke="var(--card)" stroke-width="1.5"/>`;
  const unid=a.proto==='marshall'?'golpes (faces 1 e 2)':'giros';
  el.innerHTML=`<svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Curva de vazios na compactação"><text x="${ml}" y="11" font-size="10" fill="var(--muted)">AVC geométrico (%) × ${unid}</text>`+
    `<text x="${W-mr}" y="11" text-anchor="end" font-size="12" font-weight="600" fill="var(--accent)" font-family="IBM Plex Mono,monospace">${fmt(vc,1)}%</text>${g}</svg>`+
    `<div class="note" style="font-size:11px;margin-top:2px">○ AVC (sem as reentrâncias) do CP pronto: ${fmt(a.final,2)}%</div>`;
}
function syncTilt(){
  const g=aProto==='giratorio'&&!!mold;$('tiltopt').hidden=!g;$('tiltnote').hidden=!(g&&tiltEx&&viewMode==='a');
  if(!g)return;
  const A=result.mar.anim;let t=0;for(let k=0;k<A.nf;k++)t=Math.max(t,A.Z[6*k+4]);
  $('tiltnote').textContent=l10n(`Inclinação exagerada ${TILT_X}× no desenho (real: ${fmt(t*180/Math.PI,2)}°)`);
}
function buildAnimParts(r){
  const A=r.mar&&r.mar.anim;mold=base=foot=shaft=null;aCurve=null;$('avcplot').hidden=true;
  // a animação vale para os três protocolos; o giratório volta a tê-la (pedido do usuário, 2026-11-02; o corte de 2026-10-30 caiu)
  if(!A||A.nf<2){$('animbar').hidden=true;return;}
  aTL=buildTimeline(A);aProto=(r.st.comp&&r.st.comp.proto)||'w';curF=aTL.f0;
  const metal=new THREE.MeshStandardMaterial({color:0x8d8a86,roughness:0.45,metalness:0.6});
  let ztop=0;for(let k=aTL.f0;k<A.nf;k++)ztop=Math.max(ztop,Math.min(A.Z[6*k+3]-A.Z[6*k],4*r.H+40));
  const mh=Math.max(ztop,r.H)+5;
  const cg=new THREE.CylinderGeometry(r.R+0.6,r.R+0.6,mh,96,1,true);cg.rotateX(Math.PI/2);
  mold=new THREE.Mesh(cg,new THREE.MeshStandardMaterial({color:0xb9c3cc,roughness:0.3,metalness:0.2,transparent:true,opacity:0.16,side:THREE.DoubleSide,depthWrite:false}));
  mold.userData.h=mh;group.add(mold);
  const disc=new THREE.CylinderGeometry(r.R+3,r.R+3,4,96);disc.rotateX(Math.PI/2);base=new THREE.Mesh(disc,metal);group.add(base);
  const fg=new THREE.CylinderGeometry(r.R-0.5,r.R-0.5,4,96);fg.rotateX(Math.PI/2);foot=new THREE.Mesh(fg,metal);group.add(foot);
  const sg=new THREE.CylinderGeometry(7,7,90,32);sg.rotateX(Math.PI/2);shaft=new THREE.Mesh(sg,metal);group.add(shaft);
  camA={th:0.75,ph:1.15,r:Math.max(r.R*2,mh)*2.4,tx:0,ty:mh/2,tz:0};
  $('frame').min=aTL.f0;$('frame').max=A.nf-1;$('animbar').hidden=false;
  document.querySelectorAll('#seg-modo button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v==='c')));
  aCurve=buildAvcCurve(r,A);$('avcplot').hidden=true;
  showAnimParts(false);syncTilt();
}
function showAnimParts(on){[mold,base,foot,shaft].forEach(o=>{if(o)o.visible=on;});}
// objetos three.js de trabalho, criados na primeira pose (a página ainda roda se o three.js não carregar)
let am4,aq,aq2,ap,as,zAxis,tAxis;
function animTmp(){if(!am4){am4=new THREE.Matrix4();aq=new THREE.Quaternion();aq2=new THREE.Quaternion();ap=new THREE.Vector3();as=new THREE.Vector3();zAxis=new THREE.Vector3(0,0,1);tAxis=new THREE.Vector3();}}
function poseParticles(P,Q,oP,oQ){
  animTmp();
  for(const im of instMeshes){im.userData.ids.forEach((i,j)=>{ap.set(P[oP+3*i],P[oP+3*i+1],P[oP+3*i+2]);
    aq.set(Q[oQ+4*i+1],Q[oQ+4*i+2],Q[oQ+4*i+3],Q[oQ+4*i]);const s=result.sc[i];as.set(s,s,s);am4.compose(ap,aq,as);im.setMatrixAt(j,am4);});
    im.instanceMatrix.needsUpdate=true;}
}
// partículas entre os quadros k e k1 (fração u): posição linear, rotação por slerp. sh (giratório) = cisalhamento do molde
// inclinado [ax,ay,zc] no quadro k, no quadro k1 e no desenho: cada quadro é desinclinado com o seu ângulo, os dois são
// interpolados e o resultado é inclinado com o ângulo (interpolado e, se pedido, exagerado) do desenho
function poseLerp(A,k,k1,u,sh){
  animTmp();
  const n=result.tpl.length,P=A.P,Q=A.Q,a=k*3*n,b=k1*3*n,c=k*4*n,d=k1*4*n,v=1-u;
  for(const im of instMeshes){im.userData.ids.forEach((i,j)=>{
    let x=P[a+3*i],y=P[a+3*i+1],z=P[a+3*i+2];
    if(sh){const e=z-sh[2];x-=sh[0]*e;y-=sh[1]*e;}
    aq.set(Q[c+4*i+1],Q[c+4*i+2],Q[c+4*i+3],Q[c+4*i]);
    if(u>0){let x1=P[b+3*i],y1=P[b+3*i+1];const z1=P[b+3*i+2];
      if(sh){const e=z1-sh[5];x1-=sh[3]*e;y1-=sh[4]*e;}
      x=v*x+u*x1;y=v*y+u*y1;z=v*z+u*z1;
      aq2.set(Q[d+4*i+1],Q[d+4*i+2],Q[d+4*i+3],Q[d+4*i]);aq.slerp(aq2,u);}
    if(sh){const e=z-sh[8];x+=sh[6]*e;y+=sh[7]*e;}
    ap.set(x,y,z);const s=result.sc[i];as.set(s,s,s);am4.compose(ap,aq,as);im.setMatrixAt(j,am4);});
    im.instanceMatrix.needsUpdate=true;}
}
// f = quadro com fração: a cena fica entre o quadro ⌊f⌋ e o seguinte
function setFrame(f){
  const r=result,A=r.mar.anim,Z=A.Z,last=A.nf-1,ok=z=>Math.abs(z)<1e5,mix=(p,q,t)=>p+(q-p)*t;
  f=Math.min(last,Math.max(aTL.f0,f));curF=f;
  const k=Math.floor(f),k1=Math.min(k+1,last),u=k1>k?f-k:0,fk=u>=0.5?k1:k;
  const h0=A.F[2*k+1],h1=A.F[2*k1+1],flip=A.F[2*fk],ham=A.F[2*fk+1];
  const lz=i=>{const p=Z[6*k+i],q=Z[6*k1+i];return ok(p)&&ok(q)?mix(p,q,u):u>=0.5?q:p;},zb=lz(0),zp=lz(1);
  // soquete e placa de cima. No Marshall o soquete sobe entre os golpes e cai até a superfície (posições calculadas aqui:
  // a simulação só grava o soquete em contato); enquanto ele cai, a mistura fica parada (up = fração das partículas)
  let up=u,hz=null,dir=1,haste=false;
  if(aProto==='marshall'){
    const g0=aTL.key[k],g1=aTL.key[k1];
    if(h0||h1||g0||g1){
      const s=h1||h0||(flip?-1:1),LIFT=r.H,surf=j=>Z[6*j+(s>0?3:2)],face=j=>{const h=A.F[2*j+1];return h?Z[6*j+(h>0?1:0)]:surf(j)+s*LIFT;};
      if(h0&&h1)hz=mix(face(k),face(k1),u);
      else if(h1){if(u<0.7){const w=u/0.7;hz=mix(surf(k)+s*LIFT,surf(k),w*w);up=0;}else{up=(u-0.7)/0.3;hz=mix(surf(k),face(k1),up);}}
      else if(h0)hz=mix(face(k),face(k1),1-(1-u)*(1-u));
      // golpe sem quadro de contato (resultado com quadros descartados): o soquete desce até a superfície e volta
      else if(g1&&g1[0]==='g'&&g1!==g0){if(u<0.5){const w=u/0.5;hz=mix(face(k),surf(k),w*w);up=0;}else{up=(u-0.5)/0.5;hz=mix(surf(k1),face(k1),1-(1-up)*(1-up));}}
      else hz=mix(face(k),face(k1),u);
      dir=s;haste=true;
    }
  }else if(ham===2)hz=zp;
  // molde: no giratório, inclinado de tilt na direção phi (ângulo acumulado, interpolado: o molde gira de forma contínua)
  const gir=aProto==='giratorio',tilt=mix(Z[6*k+4],Z[6*k1+4],u),phi=mix(Z[6*k+5],Z[6*k1+5],u),tD=tilt*(gir&&tiltEx?TILT_X:1);
  const zc=ok(zp)&&ok(zb)&&ham===2?(zb+zp)/2:null,tg=Math.tan(tD),sx=tg*Math.cos(phi),sy=tg*Math.sin(phi);
  let sh=null;
  if(gir&&(tilt>0||Z[6*k+4]>0||Z[6*k1+4]>0)&&zc!=null){
    const t0=Math.tan(Z[6*k+4]),t1=Math.tan(Z[6*k1+4]),p0=Z[6*k+5],p1=Z[6*k1+5];
    sh=[t0*Math.cos(p0),t0*Math.sin(p0),(Z[6*k]+Z[6*k+1])/2,t1*Math.cos(p1),t1*Math.sin(p1),(Z[6*k1]+Z[6*k1+1])/2,sx,sy,zc];}
  poseLerp(A,k,k1,up,sh);
  // face 2 do Marshall: o molde virado aparece de cabeça para baixo, com o apoio (placa do topo) embaixo
  group.rotation.x=flip?Math.PI/2:-Math.PI/2;group.position.y=flip?zp:0;
  const floorZ=flip?zp:zb,mh=mold.userData.h;
  // as placas ficam horizontais e acompanham o eixo inclinado do molde (deslocadas uma da outra, como no SGC)
  const ox=z=>sh?sx*(z-zc):0,oy=z=>sh?sy*(z-zc):0;
  base.visible=ok(floorZ);base.position.set(ox(floorZ),oy(floorZ),floorZ+(flip?2:-2));
  tAxis.set(Math.sin(tD)*Math.cos(phi),Math.sin(tD)*Math.sin(phi),Math.cos(tD));mold.quaternion.setFromUnitVectors(zAxis,tAxis);
  mold.position.set(0,0,zc!=null?zc:flip?zp-mh/2:zb+mh/2);
  foot.visible=hz!=null&&ok(hz);shaft.visible=foot.visible&&haste;
  if(foot.visible){foot.position.set(ox(hz),oy(hz),hz+dir*2);shaft.position.set(0,0,hz+dir*49);}
  drawAvcCurve(f);
  $('frame').value=k;$('fnum').textContent=`${k+1-aTL.f0} / ${A.nf-aTL.f0}`;$('flabel').textContent=l10n(A.txt[u>0?k1:k]);dirty=true;
}
function setViewMode(m){
  stopAnim();if(!result||!mold||m===viewMode)return;
  if(viewMode==='a')camA=Object.assign({},cam);else camC=Object.assign({},cam);
  viewMode=m;syncTilt();document.querySelectorAll('#seg-modo button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===m)));
  $('tb3d').hidden=m==='a';$('avcplot').hidden=!(m==='a'&&aCurve);
  if(m==='c'){group.rotation.x=-Math.PI/2;group.position.y=0;poseParticles(result.pos,result.q,0,0);showAnimParts(false);Object.assign(cam,camC);
    $('flabel').textContent=l10n(`Corpo de prova compactado · AVC ${fmt(result.st.AVC,2)}%`);}
  else{Object.assign(cam,camA);showAnimParts(true);setFrame(curF);}
  applyModes();dirty=true;
}
function playAnim(){if(!result||!mold)return;if(viewMode!=='a')setViewMode('a');const last=result.mar.anim.nf-1,T=aTL.T;if(curF>=last)setFrame(aTL.f0);
  const k=Math.min(Math.floor(curF),last-1);animT=T[k]+(curF-k)*(T[k+1]-T[k]);
  playing=true;$('b-play').textContent=l10n('❚❚ Pausar');lastT=performance.now();requestAnimationFrame(tickAnim);}
function stopAnim(){playing=false;$('b-play').textContent=l10n('▶ Reproduzir');}
// o tempo da animação anda com o relógio (× speed) e a cena é interpolada entre os dois quadros vizinhos
function tickAnim(t){if(!playing)return;
  const last=result.mar.anim.nf-1,T=aTL.T;animT+=Math.min(0.1,(t-lastT)/1000)*speed;lastT=t;
  if(animT>=T[last]){setFrame(last);stopAnim();setTimeout(()=>{if(!playing&&viewMode==='a'&&curF===last)setViewMode('c');},900);return;}
  let k=Math.min(Math.floor(curF),last-1);while(k<last-1&&T[k+1]<=animT)k++;
  setFrame(k+Math.min(0.9999,Math.max(0,(animT-T[k])/Math.max(T[k+1]-T[k],1e-6))));
  requestAnimationFrame(tickAnim);}
$('b-play').addEventListener('click',()=>playing?stopAnim():playAnim());
$('frame').addEventListener('input',e=>{stopAnim();if(viewMode!=='a')setViewMode('a');setFrame(+e.target.value);});
// look (+1 ou -1, só na vista 3D): sentido em que se olha para dentro do CP. Com "vazios" desmarcado o vazio não é pintado:
// aparece o que está atrás dele, mais escuro quanto mais fundo. As reentrâncias da superfície (fase 5) são sempre vistas assim.
function sectionCanvas(kind,idx,style,look){
  const r=result,nx=r.nx,ny=r.ny,nz=r.nz,sxy=nx*ny,W=kind==='z'?nx:ny,H=kind==='z'?ny:nz;
  const passo=look?(kind==='z'?look*sxy:look):0,lim=kind==='z'?nz:nx,nmax=look?Math.ceil(10/r.h):0;
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;const ctx=cv.getContext('2d'),img=ctx.createImageData(W,H),d=img.data;
  const tc=style==='tc',agcache=new Map();
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    let id=kind==='z'?idx*sxy+(ny-1-j)*nx+i:(nz-1-j)*sxy+i*nx+idx;
    let p=r.phase[id],c=null,fundo=0;const o=4*(j*W+i),id0=id;
    if(look&&p===1){const kf=Math.ceil(FILM_MM/r.h);let q=id0,pos=idx;for(let k=1;k<=kf;k++){pos+=look;if(pos<0||pos>=lim)break;q+=passo;if(r.phase[q]===4){p=4;id=q;fundo=0;break;}}}
    if(look&&(p===5||((p===2||p===3)&&!showVoids))){
      let pos=idx,q=id0;p=0;
      for(fundo=1;fundo<=nmax;fundo++){pos+=look;if(pos<0||pos>=lim)break;q+=passo;const pq=r.phase[q];if(pq===0)break;if(pq===1||pq===4){p=pq;break;}}
      if(p)id=q;
    }
    if(fundo&&!p)c=[5,5,5];else
    if(p===1)c=tc?[12,12,12]:C_MAST;else if(p===2)c=tc?[245,245,245]:C_VOID;else if(p===3)c=tc?[245,245,245]:(distBub?C_BUB:C_VOID);
    else if(p===4){const L=r.lab[id]-1;if(tc){const t=toneOf(L);c=[128+t*9,128+t*9,128+t*9];}else{if(!agcache.has(L))agcache.set(L,particleRGB(L));c=agcache.get(L);}}
    if(fundo&&p){const f=0.85*Math.exp(-fundo*r.h/4);c=[c[0]*f,c[1]*f,c[2]*f];}
    if(c){d[o]=c[0];d[o+1]=c[1];d[o+2]=c[2];d[o+3]=255;}
  }
  ctx.putImageData(img,0,0);return cv;
}
const FILM_MM=1.5; // película de mastique vista como transparente (3.4): as pedras logo abaixo aparecem (o worker usa o mesmo valor)
// cor da casca: pedra ou mastique por vértice, um pouco mais escura no fundo das cavidades (profundidade abaixo da face nominal),
// sem chegar ao preto: o poro da superfície é textura, e a sombra de verdade vem da luz sobre o relevo
const SHELL_ROUGH=0.62,SHELL_AO_MIN=0.5,SHELL_AO_MM=2;
// Nada passa da parede do molde nem das faces: rente a elas a superfície é plana, e os degraus dos voxels (~h) só fariam
// listras na luz. A normal segue a face nominal até ~h de profundidade e a da malha dentro das cavidades
function shellNormals(g,r){
  const P=g.attributes.position.array,N=g.attributes.normal.array,nv=P.length/3,h=r.h,nom=new Float32Array(3*nv),dn=new Float32Array(nv);
  let s=0;
  for(let v=0;v<nv;v++){const x=P[3*v],y=P[3*v+1],z=P[3*v+2],rr=Math.hypot(x,y)||1,dl=r.R-rr,dt=r.H-z,d=Math.min(dl,z,dt),o=3*v;
    if(d===dl){nom[o]=x/rr;nom[o+1]=y/rr;}else nom[o+2]=d===z?-1:1;
    dn[v]=Math.max(0,d);if(dn[v]<h/2)s+=N[o]*nom[o]+N[o+1]*nom[o+1]+N[o+2]*nom[o+2];}
  const sg=s<0?-1:1,a=0.25*h,b=1.25*h;   // sg: a malha pode estar orientada para dentro
  for(let v=0;v<nv;v++){const t=Math.min(1,Math.max(0,(dn[v]-a)/(b-a))),w=1-t*t*(3-2*t),o=3*v;
    const nx=(1-w)*N[o]+w*sg*nom[o],ny=(1-w)*N[o+1]+w*sg*nom[o+1],nz=(1-w)*N[o+2]+w*sg*nom[o+2],L=Math.hypot(nx,ny,nz)||1;
    N[o]=nx/L;N[o+1]=ny/L;N[o+2]=nz/L;}
  g.attributes.normal.needsUpdate=true;
}
function shellColors(){
  const r=result,m=r.meshS,P=m.pos,Lb=m.lab,col=shell.geometry.attributes.color.array,cache=new Map(),mast=lin(C_MAST);
  for(let v=0;v<Lb.length;v++){const x=P[3*v],y=P[3*v+1],z=P[3*v+2];
    const dn=Math.max(0,Math.min(r.R-Math.hypot(x,y),z,r.H-z)),f=SHELL_AO_MIN+(1-SHELL_AO_MIN)*Math.exp(-dn/SHELL_AO_MM);
    let c=mast;if(Lb[v]>=0){c=cache.get(Lb[v]);if(!c){c=lin(particleRGB(Lb[v]));cache.set(Lb[v],c);}}
    col[3*v]=c.r*f;col[3*v+1]=c.g*f;col[3*v+2]=c.b*f;}
  shell.geometry.attributes.color.needsUpdate=true;
}
function tex(cv){const t=new THREE.CanvasTexture(cv);t.encoding=THREE.sRGBEncoding;t.magFilter=THREE.NearestFilter;t.minFilter=THREE.LinearFilter;t.generateMipmaps=false;return t;}
function setMap(m,cv){if(m.material.map)m.material.map.dispose();m.material.map=tex(cv);m.material.needsUpdate=true;}
function cutValue(){const r=result,f=+$('cut').value/1000;return cutMode==='z'?f*r.H:(f*2-1)*r.R;}
function updateCaps(all){
  if(!result)return;const r=result;
  if(all)shellColors();
  const c=cutValue();
  if(cutMode==='x'){
    const ix=Math.min(r.nx-1,Math.max(0,Math.floor((c+r.R)/r.h)));
    capCut.geometry.dispose();const g=new THREE.PlaneGeometry(2*r.R,r.H);
    g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0,1,0),new THREE.Vector3(0,0,1),new THREE.Vector3(1,0,0)));
    capCut.geometry=g;capCut.position.set(c-0.03,0,r.H/2);setMap(capCut,sectionCanvas('x',ix,null,-1));
    clipPlane.normal.set(-1,0,0);clipPlane.constant=c;$('cut-lbl').textContent=`x = ${fmt(c,1)} mm`;
  }else if(cutMode==='z'){
    const iz=Math.min(r.nz-1,Math.max(0,Math.floor(c/r.h)));
    capCut.geometry.dispose();capCut.geometry=new THREE.PlaneGeometry(2*r.R,2*r.R);capCut.position.set(0,0,c-0.03);setMap(capCut,sectionCanvas('z',iz,null,-1));
    clipPlane.normal.set(0,-1,0);clipPlane.constant=c;$('cut-lbl').textContent=`z = ${fmt(c,1)} mm`;
  }else{clipPlane.normal.set(-1,0,0);clipPlane.constant=1e5;$('cut-lbl').textContent='sem corte';}
  applyModes();dirty=true;
}
function applyModes(){
  if(!result)return;
  // na animação só aparecem os agregados, sem corte; o mastique, os vazios e as tampas são do CP final
  const c=viewMode!=='a';
  if(!c){clipPlane.normal.set(-1,0,0);clipPlane.constant=1e5;}
  shell.visible=c&&mastMode;capCut.visible=c&&mastMode&&cutMode!=='n';
  voidE.visible=c&&showVoids;
  voidB.material.color.copy(lin(distBub?C_BUB:C_VOID));voidB.visible=c&&showVoids&&voidB.count>0;
  $('cut').disabled=cutMode==='n';dirty=true;
}
function recolor(){
  if(!result)return;
  for(const im of instMeshes){im.userData.ids.forEach((i,k)=>im.setColorAt(k,lin(particleRGB(i))));im.instanceColor.needsUpdate=true;}
  updateCaps(true);renderLegend();if(!$('tomo').hidden)drawSection();
}
function segGroup(id,cb){const el=$(id);el.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;el.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));cb(b.dataset.v);});}
segGroup('seg-mast',v=>{mastMode=v==='1';applyModes();});
segGroup('seg-modo',v=>{if(v==='c'){setViewMode('c');updateCaps(false);}else setViewMode('a');});
segGroup('seg-speed',v=>{speed=+v;});
$('chk-tilt').addEventListener('change',e=>{tiltEx=e.target.checked;syncTilt();if(viewMode==='a'&&result&&mold)setFrame(curF);});
segGroup('seg-cor',v=>{colorMode=v;recolor();});
segGroup('seg-corte',v=>{cutMode=v;$('cut').value=500;updateCaps(false);});
$('cut').addEventListener('input',()=>updateCaps(false));
$('chk-void').addEventListener('change',e=>{showVoids=e.target.checked;updateCaps(true);});
$('chk-bub').addEventListener('change',e=>{distBub=e.target.checked;applyModes();updateCaps(true);renderLegend();if(!$('tomo').hidden)drawSection();});
segGroup('seg-tab',v=>{const t=v==='tomo';$('tomo').hidden=!t;$('c3d').hidden=t;$('tb3d').hidden=t;$('tbtomo').hidden=!t;$('hint').hidden=t;$('tomo-card').hidden=!t;if(t)drawSection();else{resize();dirty=true;}});

/* ---------- tomografia ---------- */
let secKind='z';
function initSection(){if(!result)return;$('sec').max=secKind==='z'?result.nz-1:result.nx-1;$('sec').value=Math.floor(+$('sec').max/2);if(!$('tomo').hidden)drawSection();}
segGroup('seg-sec',v=>{secKind=v;initSection();drawSection();});
$('sec').addEventListener('input',drawSection);$('chk-tc').addEventListener('change',drawSection);
function drawSection(){
  if(!result)return;const r=result,idx=+$('sec').value,cv=$('csec');
  const src=sectionCanvas(secKind,idx,$('chk-tc').checked?'tc':null);
  const box=cv.parentElement,k=Math.max(1,Math.min((box.clientWidth-24)/src.width,(box.clientHeight-112)/src.height));
  cv.width=Math.round(src.width*k);cv.height=Math.round(src.height*k);const ctx=cv.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.drawImage(src,0,0,cv.width,cv.height);
  $('sec-lbl').textContent=secKind==='z'?`z = ${fmt((idx+0.5)*r.h,1)} mm`:`x = ${fmt((idx+0.5)*r.h-r.R,1)} mm`;
  sectionStats(idx);
}
function sectionStats(idx){
  const r=result,nx=r.nx,ny=r.ny,nz=r.nz,sxy=nx*ny,W=secKind==='z'?nx:ny,H=secKind==='z'?ny:nz,h=r.h;
  let tot=0,vo=0;const q=[0,0,0,0],qt=[0,0,0,0],parts=new Map();
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    const id=secKind==='z'?idx*sxy+j*nx+i:j*sxy+i*nx+idx,p=r.phase[id];if(!p||p===5)continue;tot++;const v=(p===2||p===3)?1:0;vo+=v;
    if(secKind==='z'){const qd=(i>=W/2?1:0)+(j>=H/2?2:0);q[qd]+=v;qt[qd]++;}
    if(p===4){const L=r.lab[id];let a=parts.get(L);if(!a){a=[];parts.set(L,a);}a.push(i,j);}
  }
  const mf=[],ar=[];
  for(const a of parts.values()){if(a.length<16)continue;let mn=1e9,mxv=0;
    for(let k=0;k<18;k++){const t=k*Math.PI/18,c=Math.cos(t),s=Math.sin(t);let lo=1e9,hi=-1e9;for(let m=0;m<a.length;m+=2){const pr=a[m]*c+a[m+1]*s;if(pr<lo)lo=pr;if(pr>hi)hi=pr;}const wv=hi-lo+1;if(wv<mn)mn=wv;if(wv>mxv)mxv=wv;}
    mf.push(mn*h);ar.push(mn/mxv);}
  const med=x=>{if(!x.length)return NaN;const s=[...x].sort((a,b)=>a-b);return s[s.length>>1];};
  const items=[['AVC da seção',fmt(tot?vo/tot*100:0,2)+'%'],['Agregados cortados',fmt(mf.length,0)],['Mediana do Min Feret',fmt(med(mf),2)+' mm'],['Mediana do AR',fmt(med(ar),2)]];
  if(secKind==='z')items.push(['AVC por quadrante',q.map((v,k)=>fmt(qt[k]?v/qt[k]*100:0,1)).join(' · ')+'%']);
  $('tstats').innerHTML=items.map(([a,b])=>`<div><span class="lbl">${a}</span><div class="num">${b}</div></div>`).join('');
}

