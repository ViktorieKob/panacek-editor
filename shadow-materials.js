/* A 2.5D material study: native painted sprite + pose-track surface normals.
   No geometry is changed; reflections follow the curved surface rather than screen-space stripes. */
const ShadowMaterials=(()=>{
 const defaults=Object.freeze({color:'#8429ff',opacity:.85,reflection:.73,roughness:.28,glow:.85,edge:.97,angle:-35});
 // Keep the v87 response calibration: setting a new default must reproduce the exact user-selected appearance.
 const calibration={reflection:.65,roughness:.35,edge:.65};
 // Global controls are identical. These coefficients are the intrinsic optical
 // differences between the materials, not separately editable settings.
 const presets=[
 {id:'original',name:'Původní malovaný stín',reflectivity:.12,surfaceRoughness:.65,rimStrength:.32},
 {id:'matte',name:'Matné sklo',reflectivity:.43,surfaceRoughness:.72,rimStrength:.64},
 {id:'glass',name:'Lesklé sklo',reflectivity:1,surfaceRoughness:.11,rimStrength:.94},
 {id:'magic',name:'Magický stín',reflectivity:.67,surfaceRoughness:.23,rimStrength:.75},
 {id:'crystal',name:'Fialový křišťál',reflectivity:1,surfaceRoughness:.055,rimStrength:1},
 {id:'ether',name:'Éterický stín',reflectivity:.63,surfaceRoughness:.39,rimStrength:.85},
 {id:'cloth',name:'Látka',reflectivity:.13,surfaceRoughness:.94,rimStrength:.10},
 {id:'knit',name:'Pletenina',reflectivity:.09,surfaceRoughness:.98,rimStrength:.06}
 ].map(p=>({...p,...defaults}));
 const clamp=x=>Math.max(0,Math.min(1,x)), smooth=(a,b,x)=>{const v=clamp((x-a)/(b-a));return v*v*(3-2*v)};
 const geometry=new WeakMap(), runtimeSurfaces=new WeakMap(), surfaces=new Map();let serial=0;
 // Distances are evaluated on each real animation track, never on a joined body silhouette.
 // Painted source pixels remain authoritative for outline, occlusion and internal anatomical details.
 // The segment lengths and axes are constant for an entire painted frame.
 // Build each track once; reuse the five result records across all pixels.
 function capsuleTrack(points,radius){
  const segments=[];let along=0;
  for(let k=1;k<points.length;k++){
   const a=points[k-1],b=points[k],ux=b[0]-a[0],uy=b[1]-a[1],len=Math.hypot(ux,uy)||1;
   segments.push({ax:a[0],ay:a[1],ux,uy,den:ux*ux+uy*uy||1,len,along});along+=len;
  }
  return {segments,radius,out:{score:0,x:0,y:0,u:0,v:0}};
 }
 function capsule(px,py,track){
  let best=Infinity,dx=0,dy=0,u=0,v=0;
  const {segments,radius,out}=track;
  for(let k=0;k<segments.length;k++){
   const {ax,ay,ux,uy,den,len,along}=segments[k],t=clamp(((px-ax)*ux+(py-ay)*uy)/den);
   const vx=px-ax-t*ux,vy=py-ay-t*uy,d=vx*vx+vy*vy;
   if(d<best){best=d;dx=vx;dy=vy;u=along+t*len;v=(vx*uy-vy*ux)/len}
  }
  out.score=Math.sqrt(best)/radius;out.x=dx/radius;out.y=dy/radius;out.u=u;out.v=v;return out;
 }
 // Fiber relief maps, analytically sampled in local coordinates following each body part.
 function textile(u,v){
  const px=u/7.4,py=v/7.4,ix=Math.floor(px),iy=Math.floor(py),x=px-ix-.5,y=py-iy-.5;
  const warp=((ix+iy)&1)===0,across=warp?x:y,along=warp?y:x;
  const thread=1-smooth(.26,.47,Math.abs(across)),ridge=Math.cos(across*Math.PI)*thread;
  const strand=.11*Math.sin(along*19+across*17)+.055*Math.cos(across*37);
  return -.20+.37*ridge+thread*strand;
 }
 function knitRelief(u,v){
  // Stockinette: two raised, overlapping yarn loops per repeat, with a shadow
  // between stitches. Offset alternating rows slightly for hand-knit character.
  const row=Math.floor(v/17),x=u/13-Math.floor(u/13)-.5,y=v/17-row;
  const yy=(y-.43)*1.25,wing=Math.abs(x);
  const target=.12+.28*Math.pow(clamp((.69-y)/.78),.85);
  const d=Math.hypot((wing-target)*1.22,Math.max(0,Math.abs(yy)-.56));
  const yarn=1-smooth(.105,.235,d);
  const highlight=Math.exp(-(((wing-target+.035)/.085)**2))*yarn;
  const twist=Math.sin((v+u*.44*(x<0?-1:1))*2.7)*.075;
  return -.24+yarn*(.32+highlight*.22+twist)-.045*Math.cos(v/17*Math.PI*2);
 }
 function shape(src,texture="all"){
  let s=geometry.get(src);if(s)return s;
  const sw=src.width,sh=src.height,all=src.getContext('2d').getImageData(0,0,sw,sh).data;
  let l=sw,r=0,t=sh,b=0;
  for(let y=0;y<sh;y++)for(let x=0;x<sw;x++)if(all[(y*sw+x)*4+3]>1){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}
  l=Math.max(0,l-3);t=Math.max(0,t-3);r=Math.min(sw-1,r+3);b=Math.min(sh-1,b+3);
  if(r<l||b<t){l=0;r=0;t=0;b=0;}
  // The full readback already contains exactly these bytes. Crop in memory,
  // avoiding a second synchronous canvas readback on every cold frame.
  const w=r-l+1,h=b-t+1,n=w*h,a=new Uint8ClampedArray(n*4),raw={data:a,width:w,height:h},lum=new Float32Array(n);
  for(let row=0;row<h;row++){const start=((row+t)*sw+l)*4;a.set(all.subarray(start,start+w*4),row*w*4);}
  const pose=src.materialPose||{id:'front',origin:[350,180],track:[ [[-43,256],[-64,309],[-68,363]], [[-30,330],[-43,403],[-43,482]], [[30,330],[43,403],[43,482]], [[43,256],[64,309],[68,363]], [[0,244],[0,295],[0,325]] ]};
  const bodyMask=pose.bodyMask;
  const [ox,oy]=pose.origin,[farArm,farLeg,nearLeg,nearArm,spine]=pose.track,front=pose.id==='front'||pose.id==='back',climbing=pose.id==='ladder',frontal=front||climbing;
  // Head center from the actual pose, using the original head position metadata when available.
  const scale=pose.scale||1;
  const [hx,hy]=pose.head||[0,0],cx=(ox+hx)*scale-l,cy=(oy+hy+117)*scale-t,headR=115*scale;
  const tTr=capsuleTrack(spine,frontal?47:38),tFa=capsuleTrack(farArm,23),tNa=capsuleTrack(nearArm,24),tFl=capsuleTrack(farLeg,23),tNl=capsuleTrack(nearLeg,23);
  const optionsTorso=[[tTr.out,2],[tFa.out,3],[tNa.out,4]],optionsLegs=[[tFl.out,5],[tNl.out,6]],optionsAll=[[tTr.out,2],[tFa.out,3],[tFl.out,5],[tNl.out,6],[tNa.out,4]];
  const torsoPath=[[0,244,34],[-1,296,40],[-3,323,37]],headCutoff=(pose.head?.[1]||0)+236;
  const useWeave=texture==="all"||texture==="cloth",useKnit=texture==="all"||texture==="knit";
  const nx=new Float32Array(n),ny=new Float32Array(n),nz=new Float32Array(n),part=new Uint8Array(n),weave=useWeave?new Float32Array(n):null,knit=useKnit?new Float32Array(n):null;
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x,j=i*4;if(!a[j+3])continue;
   lum[i]=(.2126*a[j]+.7152*a[j+1]+.0722*a[j+2])/255;
   const px=(x+l)/scale-ox,py=(y+t)/scale-oy,hx=(x-cx)/(116*scale),hy=(y-cy)/(109*scale),hr2=hx*hx+hy*hy;
   let vx,vy,wu=px,wv=py;
   if(hr2<1.035*1.035&&py<headCutoff){part[i]=1;vx=hx;vy=hy;if(useWeave||useKnit){wu=Math.asin(Math.max(-1,Math.min(1,hx)))*104;wv=Math.asin(Math.max(-1,Math.min(1,hy)))*104}}
   else{
    // Five independent curved regions. The near arm can pass in front of the torso,
    // just as in the original pose; never draw a new arm or modify its alpha.
    // Evaluate only the regions the existing mask/occlusion branch can use.
    // Keep the same ordered comparisons, tie rules and normal blend.
    let p,kind=2,blendX,blendY;
    const visibleBody=bodyMask?bodyMask[(y+t)*sw+x+l]>100:null;
    if(pose.id==="side"&&bodyMask){
     // The side source is not layered like the frontal source: its "body"
     // layer contains ONLY the near arm. The torso is painted in the legs
     // layer with a continuous union to the supporting leg (idle-poses.py).
     const nearAlpha=bodyMask[(y+t)*sw+x+l]/255;
     if(nearAlpha>.05){p=capsule(px,py,tNa);kind=4}
     else{
     let distance=Infinity,normal=capsule(px,py,tTr);
     for(let k=1;k<torsoPath.length;k++){
      const a=torsoPath[k-1],b=torsoPath[k],dx=b[0]-a[0],dy=b[1]-a[1],u=clamp(((px-a[0])*dx+(py-a[1])*dy)/(dx*dx+dy*dy));
      const xx=px-a[0]-dx*u,yy=py-a[1]-dy*u,rad=a[2]+(b[2]-a[2])*u,d=Math.sqrt(xx*xx+yy*yy)-rad;
      if(d<distance){distance=d;normal={score:(d+rad)/rad,x:xx/rad,y:yy/rad,u:py-244,v:px}}
     }
     const fl=capsule(px,py,tFl),nl=capsule(px,py,tNl),leg=fl.score<nl.score?fl:nl,legKind=leg===fl?5:6;
     if(distance<5&&py<373){
      // The supporting thigh is blended only at the lower end of the actual
      // pelvis, not through the abdomen. No false leg-shaped specular lines.
      const blend=smooth(338,372,py)*smooth(-18,8,distance);
      p={x:normal.x*(1-blend)+leg.x*blend,y:normal.y*(1-blend)+leg.y*blend,u:normal.u*(1-blend)+leg.u*blend,v:normal.v*(1-blend)+leg.v*blend};kind=2;
     }else{
      const fa=py<378?capsule(px,py,tFa):null;
      if(fa&&fa.score<leg.score&&fa.score<1.25){p=fa;kind=3}
      else{p=leg;kind=legKind}
     }
     }
    }else if(front){
     // Frontal belly bounds follow the actual painted oval. Never let a leg
     // normal win when the body source layer is in front of it.
     const y0=py-296,torsoEdge=52*Math.sqrt(Math.max(0,1-(y0/83)**2));
     const torso={x:px/52,y:y0/83,u:y0,v:px};
     if(visibleBody){
      const arm=Math.abs(px)>torsoEdge&&py>230?capsule(px,py,px<0?tFa:tNa):null;
      if(arm&&arm.score<1.6){
       const blend=smooth(torsoEdge-2,torsoEdge+4,Math.abs(px));
       p={x:torso.x*(1-blend)+arm.x*blend,y:torso.y*(1-blend)+arm.y*blend,u:arm.u,v:arm.v};kind=px<0?3:4;
      }else p=torso;
     }else{const fl=capsule(px,py,tFl),nl=capsule(px,py,tNl);p=fl.score<nl.score?fl:nl;kind=p===fl?5:6}
    }else{
     // In idle profile the alpha mask determines which leg pixels are visible.
     // Animated atlases are flattened; protect the torso core and use smooth
     // normal blending near overlaps rather than a hard nearest-joint boundary.
     const tr=capsule(px,py,tTr),torsoCore=tr.score<.92;p=tr;
     const options=visibleBody===true||(!bodyMask&&torsoCore)?optionsTorso:visibleBody===false?optionsLegs:optionsAll;
     if(options!==optionsLegs){capsule(px,py,tFa);capsule(px,py,tNa);}
     if(options!==optionsTorso){capsule(px,py,tFl);capsule(px,py,tNl);}
     let best=Infinity,second=Infinity,other=null;
     for(let k0=0;k0<options.length;k0++){const vv=options[k0][0],k=options[k0][1],score=vv.score+(k===4?-.12:k===3?.16:0);if(score<best){second=best;other=p;best=score;p=vv;kind=k}else if(score<second){second=score;other=vv}}
     if(other&&second-best<.19){const f=.5*(1-smooth(0,.19,second-best));blendX=p.x*(1-f)+other.x*f;blendY=p.y*(1-f)+other.y*f}
    }
    part[i]=kind;vx=blendX??p.x;vy=blendY??p.y;wu=p.v;wv=p.u;
   }
   if(useWeave)weave[i]=textile(wu,wv);if(useKnit)knit[i]=knitRelief(wu,wv);
   const len=Math.max(1,Math.sqrt(vx*vx+vy*vy));vx/=len;vy/=len;nx[i]=vx;ny[i]=vy;nz[i]=Math.sqrt(Math.max(0,1-vx*vx-vy*vy));
  }
  s={id:++serial,w,h,l,t,raw,lum,nx,ny,nz,part,weave,knit,cx,cy,headR};geometry.set(src,s);return s;
 }
 const keyFor=(p,angle=defaults.angle)=>[p.id,p.color,p.reflection,p.roughness,p.edge,p.glow,angle].join(':');
 const hasRuntimeSurface=(src,p,angle=defaults.angle)=>runtimeSurfaces.get(src)?.key===keyFor(p,angle);
 let bakeWorker=null,bakeJob=null,bakeDisabled=false,bakeSerial=0;
 function canPrewarm(){return !bakeDisabled&&typeof Worker==="function";}
 function stopBake(){
  bakeDisabled=true;try{bakeWorker?.terminate()}catch{}bakeWorker=null;
  if(bakeJob){const job=bakeJob;bakeJob=null;clearTimeout(job.timer);job.resolve(false)}
 }
 // A single, bounded job; no canvas, image assets or DOM are transferred.
 // The worker receives the exact readback bytes and pose. Unavailable worker
 // or a normal render beating the worker simply uses the original sync path.
 function prewarm(src,p,angle=defaults.angle){
  if(!canPrewarm()||bakeJob||!src.runtimeMaterialFrame||!src.width||!src.height||!p)return null;
  if(hasRuntimeSurface(src,p,angle))return Promise.resolve(true);
  try{
   if(!bakeWorker){
    bakeWorker=new Worker('/panacek-editor/shadow-bake-worker.js?v=motion-worker-5');
    bakeWorker.onerror=stopBake;bakeWorker.onmessageerror=stopBake;
    bakeWorker.onmessage=({data})=>{
     const job=bakeJob;if(!job||data.id!==job.id)return;
     bakeJob=null;clearTimeout(job.timer);
     try{
      if(data.error)throw new Error(data.error);
      const {l,t,w,h,buffer}=data;
      if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||l<0||t<0||l+w>job.width||t+h>job.height||buffer.byteLength!==w*h*4)throw new Error('Invalid shadow frame');
      // A stale/evicted sprite or a newer synchronous render wins.
      if(job.src.width!==job.width||job.src.height!==job.height||runtimeSurfaces.get(job.src)!==job.previous){job.resolve(hasRuntimeSurface(job.src,job.p,job.angle));return;}
      const c=document.createElement('canvas');c.width=w;c.height=h;
      const g=c.getContext('2d'),out=g.createImageData(w,h);out.data.set(new Uint8ClampedArray(buffer));g.putImageData(out,0,0);
      runtimeSurfaces.set(job.src,{key:job.key,result:{c,l,t,w,h}});globalThis.GamePerf?.count("shadowWorker");job.resolve(true);
     }catch{job.resolve(false);stopBake()}
    };
   }
   const width=src.width,height=src.height,buffer=src.getContext('2d').getImageData(0,0,width,height).data.buffer,id=++bakeSerial;
   return new Promise(resolve=>{
    const timer=setTimeout(stopBake,4000);
    bakeJob={id,src,p,angle,key:keyFor(p,angle),previous:runtimeSurfaces.get(src),width,height,timer,resolve};
    try{bakeWorker.postMessage({id,width,height,buffer,pose:src.materialPose,p,angle},[buffer])}catch{stopBake()}
   });
  }catch{stopBake();return null}
 }
 function finish(src,p,angle=defaults.angle){
  const runtime=src.runtimeMaterialFrame===true,materialKey=keyFor(p,angle);
  if(runtime){const hit=runtimeSurfaces.get(src);if(hit?.key===materialKey){globalThis.GamePerf?.count("shadowHit");return hit.result;}}
  const perf=globalThis.GamePerf,start=perf?.stamp();
  const s=shape(src,runtime?p.id:"all"),key=s.id+":"+materialKey;
  if(surfaces.has(key)){const c=surfaces.get(key);surfaces.delete(key);surfaces.set(key,c);return c}
  const {w,h,raw,lum,nx,ny,nz,part,weave,knit,cx,cy,headR}=s,c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d'),out=g.createImageData(w,h),pixels=out.data,base=raw.data;
  const hex=parseInt(p.color.slice(1),16),rgb=[hex>>16,(hex>>8)&255,hex&255],rough=clamp(p.surfaceRoughness+(p.roughness-calibration.roughness)*.8),reflect=clamp(p.reflectivity*p.reflection/calibration.reflection),edge=clamp(p.rimStrength*p.edge/calibration.edge);
  const a=(angle+35)*Math.PI/180,cs=Math.cos(a),sn=Math.sin(a);
  const softness=.065+rough*.36,sharp=reflect*(1-.64*rough);
  // Outside a rectangular reflection the old product is exactly zero.
  // Reject that region before evaluating the other two smoothsteps.
  const box=(rx,ry,rz,cx,cy,hx,hy)=>{
   const dx=Math.abs(rx-cx),dy=Math.abs(ry-cy);
   if(rz<=-.2||dx>=hx+softness||dy>=hy+softness)return 0;
   return (1-smooth(hx-softness,hx+softness,dx))*(1-smooth(hy-softness,hy+softness,dy))*smooth(-.2,.35,rz);
  };
  for(let i=0;i<w*h;i++){const j=i*4,alpha=base[j+3];if(!alpha)continue;
   let x=nx[i]*cs+ny[i]*sn,y=-nx[i]*sn+ny[i]*cs,z=nz[i];
   // Crystal remains optically polished; no pixelated quantization of its normals.
   const original=lum[i],diff=clamp(-.48*x-.64*y+.60*z),f=.045+.955*(1-z)**5;
   // Reflected studio environment: rectangular key light, narrow opposite strip and lower bounce.
   const rx=2*z*x,ry=2*z*y,rz=2*z*z-1;
   const main=box(rx,ry,rz,-.48,-.48,.27,.39),strip=box(rx,ry,rz,.68,-.08,.09,.49);
   const head=part[i]===1?1:0;
   const highlight=sharp*(main*.85+strip*.57)*(.58+.42*head);
   const rim=edge*f*(.22+.35*clamp(-y+.35*x+.3))*(head?1:.5);
   const painted=Math.pow(clamp(original/.80),2.25);
   const darkDetail=smooth(.045,.23,original),occlusion=smooth(.43,.69,original);
   // Opacity is handled uniformly at paint time.
   let value=(.13+.98*painted)*(.83+.30*diff);
   if(p.id==='original'){value=.06+1.04*painted;}
   if(p.id==='glass'||p.id==='crystal')value*=.77+.22*diff;
   if(p.id==='cloth')value*=.90+weave[i];
   if(p.id==='knit')value*=.92+knit[i];
   const emission=p.glow*.10*(.3+f);
   const sheen=clamp((highlight+(rim*.65)+emission)*occlusion*darkDetail);
   for(let ch=0;ch<3;ch++){
    let col=rgb[ch]*value;
    col=col*(1-sheen)+(ch===0?245:ch===1?238:255)*sheen;
    // Keep eyes, occlusion between limbs and original painted details legible.
    col*=.36+.64*darkDetail;pixels[j+ch]=Math.round(Math.max(0,Math.min(255,col)));
   }
   pixels[j+3]=alpha; // exact original outline and occlusion; opacity is applied uniformly at paint time
  }
  g.putImageData(out,0,0);const result={c,l:s.l,t:s.t,w,h};if(runtime){runtimeSurfaces.set(src,{key:materialKey,result});geometry.delete(src);if(perf)perf.count("shadowCold",perf.stamp()-start);return result;}surfaces.set(key,result);
  if(surfaces.size>54)surfaces.delete(surfaces.keys().next().value);return result;
 }
 function paint(ctx,base,original,p,x,y,w,h,t=0,angle=defaults.angle){
  const result=finish(base,p,angle),scale=Math.min(w/base.width,h/base.height),ox=x+(w-base.width*scale)/2,oy=y+(h-base.height*scale)/2;
  const dx=ox+result.l*scale,dy=oy+result.t*scale,dw=result.w*scale,dh=result.h*scale;
  ctx.save();ctx.globalAlpha*=clamp(p.opacity);
  if(p.glow>0){ctx.shadowColor=p.color;ctx.shadowBlur=p.glow*18*scale;}
  const perf=globalThis.GamePerf,start=perf?.stamp();
  ctx.drawImage(result.c,dx,dy,dw,dh);ctx.restore();
  if(perf)perf.count("shadowPaint",perf.stamp()-start);
 }
 return {presets,defaults,paint,finish,inspect:shape,prewarm,canPrewarm,hasRuntimeSurface};
})();
