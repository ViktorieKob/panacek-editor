"use strict";

const workshopKinds=[
  ["rect","Obdélník"],["circle","Kruh"],["ellipse","Ovál"],["triangle","Trojúhelník"],
  ["ramp","Rampa"],["steps","Schody"],["diamond","Kosočtverec"],
  ["trapezoid","Lichoběžník"],["hexagon","Šestiúhelník"],["arch","Oblouk"],
  ["starburst","Hvězdice"],["heart","Srdce"],["octagon","Osmiúhelník"],["capsule","Kapsle"],
  ["polygon","Vlastní body"],["brush","Štětec"]
];
const workshopStrokeStyles=[["","Bez linky"],["solid","Souvislá"],["dash","Čárkovaná"],["dots","Tečkovaná"]];
const workshopBlendModes=[["source-over","Normální"],["multiply","Násobit"],["screen","Závoj"],["overlay","Překrýt"],["soft-light","Měkké světlo"],["hard-light","Tvrdé světlo"],["darken","Ztmavit"],["lighten","Zesvětlit"]];
const workshopMotionKinds=[["","Bez animace"],["swing","Houpání"],["float","Pohyb nahoru a dolů"],
  ["drift","Pohyb do stran"],["spin","Otáčení"],["pulse","Pulzování"]];
const workshopLimit=40,workshopPointLimit=64,workshopCache=new WeakMap();
const workshopProfiles=[
  ["block","Terén"],["backPanels","Rekvizita"],["moving","Pohyblivá plošina"],
  ["collectible","Sběratelský předmět"],["chest","Úkryt · truhla"]
];
const workshopToolProfiles=[
  ["axe","Sekera"],["chainsaw","Motorová pila"],["matches","Sirky"],
  ["lighter","Zapalovač"],["hammer","Kladivo"],["pickaxe","Krumpáč"],["sword","Meč"]
];
function workshopProfileLabel(type){
  const tool=workshopToolProfiles.find(([id])=>id===type);
  return tool?"Funkční předmět · "+tool[1]:workshopProfiles.find(([id])=>id===type)?.[1];
}
const workshopEdgeStyles=[["","Hladký"],["teeth","Zubatý"],["rough","Nepravidelný"],["stone","Kamenný"],["brick","Cihlový"],["grass","Travnatý"]];
const workshopNumber=(value,low,high,fallback)=>Number.isFinite(value)?Math.min(high,Math.max(low,value)):fallback;
const workshopImageLimit=100000;
const workshopImageCache=new Map();
function workshopImage(data){
  if(typeof Image==="undefined")return null;
  let image=workshopImageCache.get(data);
  if(!image){
    if(workshopImageCache.size>=32)workshopImageCache.delete(workshopImageCache.keys().next().value);
    image=new Image();image.src=data;workshopImageCache.set(data,image);
  }
  return image;
}
function workshopImageProperties(part){
  const image=part.image;
  if(typeof image!=="string"||image.length>workshopImageLimit||
    !/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(image))return {};
  const left=workshopNumber(part.crop?.left,0,99,0),top=workshopNumber(part.crop?.top,0,99,0);
  return {image,crop:{left,top,right:workshopNumber(part.crop?.right,0,99-left,0),
    bottom:workshopNumber(part.crop?.bottom,0,99-top,0)},imageFlipX:part.imageFlipX===true,imageFlipY:part.imageFlipY===true};
}
function workshopDrawImage(ctx,part){
  const image=workshopImage(part.image);
  if(!image?.complete||!image.naturalWidth)return;
  const {left,top,right,bottom}=part.crop;
  const x=image.naturalWidth*left/100,y=image.naturalHeight*top/100;
  const w=image.naturalWidth*(100-left-right)/100,h=image.naturalHeight*(100-top-bottom)/100;
  ctx.save();
  ctx.translate(part.x+part.w/2,part.y+part.h/2);
  ctx.rotate(part.angle*Math.PI/180);
  ctx.scale(Boolean(part.imageFlipX)!==Boolean(part.flipX)?-1:1,Boolean(part.imageFlipY)!==Boolean(part.flipY)?-1:1);
  ctx.drawImage(image,x,y,w,h,-part.w/2,-part.h/2,part.w,part.h);
  ctx.restore();
}
const workshopInkPresets=[
  ["pen","Linkovací pero",{tip:"round",spacing:9,flow:100,scatter:0,grain:0,tilt:0,smoothing:25,pressure:true}],
  ["pencil","Grafit",{tip:"chalk",spacing:21,flow:51,scatter:13,grain:62,tilt:25,smoothing:14,pressure:true}],
  ["chalk","Křída",{tip:"chalk",spacing:34,flow:64,scatter:18,grain:80,tilt:0,smoothing:8,pressure:true}],
  ["marker","Fix",{tip:"flat",spacing:17,flow:80,scatter:0,grain:0,tilt:25,smoothing:20,pressure:false}],
  ["ink","Kaligrafické pero",{tip:"flat",spacing:10,flow:100,scatter:0,grain:0,tilt:45,smoothing:38,pressure:true}],
  ["air","Airbrush",{tip:"soft",spacing:13,flow:32,scatter:0,grain:0,tilt:0,smoothing:26,pressure:true}],
  ["water","Akvarel",{tip:"soft",spacing:20,flow:25,scatter:10,grain:38,tilt:0,smoothing:32,pressure:true}],
  ["acrylic","Suchý akryl",{tip:"flat",spacing:27,flow:81,scatter:15,grain:58,tilt:16,smoothing:18,pressure:true}],
  ["spray","Sprej",{tip:"spray",spacing:21,flow:68,scatter:25,grain:60,tilt:0,smoothing:9,pressure:true}],
  ["sponge","Houbička",{tip:"spray",spacing:42,flow:92,scatter:16,grain:90,tilt:0,smoothing:15,pressure:true}],
  ["stamp","Čtvercové razítko",{tip:"square",spacing:145,flow:100,scatter:0,grain:0,tilt:0,smoothing:10,pressure:false}],
  ["stipple","Tečkování",{tip:"round",spacing:140,flow:100,scatter:18,grain:4,tilt:0,smoothing:10,pressure:false}]
];
function workshopInk(raw){
  if(!raw||!["round","flat","chalk","soft","spray","square"].includes(raw.tip))return null;
  return {tip:raw.tip,spacing:workshopNumber(raw.spacing,5,160,20),flow:workshopNumber(raw.flow,5,100,100),
    scatter:workshopNumber(raw.scatter,0,100,0),grain:workshopNumber(raw.grain,0,100,0),
    tilt:workshopNumber(raw.tilt,0,180,0),smoothing:workshopNumber(raw.smoothing,0,90,0),pressure:raw.pressure!==false};
}
function workshopDocument(raw){
  const w=workshopNumber(raw?.w,20,1600,320),h=workshopNumber(raw?.h,20,1600,240);
  const ids=new Set();
  const validId=value=>typeof value==="string"&&/^[a-zA-Z0-9_-]{1,70}$/.test(value);
  function uniqueId(value,fallback){
    let id=validId(value)?value:fallback,suffix=0;
    while(ids.has(id))id=fallback+"-"+(++suffix);
    ids.add(id);return id;
  }
  const parts=(Array.isArray(raw?.parts)?raw.parts:[]).slice(0,workshopLimit).flatMap((part,index)=>{
    if(!part||!workshopKinds.some(([id])=>id===part.kind))return [];
    const points=Array.isArray(part.points)?part.points.slice(0,part.kind==="brush"?editorBrushPointLimit:workshopPointLimit).filter(p=>
      Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])).map(([x,y,start,pressure])=>[
      workshopNumber(x,-1600,3200,0),workshopNumber(y,-1600,3200,0),
      ...(part.kind==="brush"&&Number.isFinite(pressure)?[start===true,workshopNumber(pressure,0,1,1)]:part.kind==="brush"&&start===true?[true]:[])]) : [];
    if(part.kind==="polygon"&&points.length<3||part.kind==="brush"&&!points.length)return [];
    const motion=part.motion;
    return [{
      id:uniqueId(part.id,"layer-"+index),
      motion:motion?.kind&&workshopMotionKinds.some(([id])=>id===motion.kind)?{
        kind:motion.kind,amount:workshopNumber(motion.amount,0,180,18),
        period:workshopNumber(motion.period,.25,60,2.4),phase:workshopNumber(motion.phase,0,100,0),
        pivot:validId(motion.pivot)?motion.pivot:""
      }:null,
      ...(part.kind!=="brush"?workshopImageProperties(part):{}),
      kind:part.kind,name:typeof part.name==="string"?part.name.slice(0,70):workshopKinds.find(([id])=>id===part.kind)[1],
      op:part.op==="cut"?"cut":"add",visible:part.visible!==false,solid:part.solid!==false,locked:part.locked===true,
      x:workshopNumber(part.x,-1600,3200,0),y:workshopNumber(part.y,-1600,3200,0),
      w:workshopNumber(part.w,2,1600,64),h:workshopNumber(part.h,2,1600,64),
      angle:workshopNumber(part.angle,-360,360,0),radius:workshopNumber(part.radius,0,240,0),
      ...(Number.isFinite(part.textureX)?{textureX:workshopNumber(part.textureX,-200,200,0)}:{}),
      ...(Number.isFinite(part.textureY)?{textureY:workshopNumber(part.textureY,-200,200,0)}:{}),
      ...(Number.isFinite(part.textureScale)?{textureScale:workshopNumber(part.textureScale,25,400,25)}:{}),
      brushPreset:typeof part.brushPreset==="string"?part.brushPreset:"",
      ...(workshopInk(part.ink)?{ink:workshopInk(part.ink)}:{}),
      brushShape:typeof part.brushShape==="string"?part.brushShape:"round",
      edge:workshopEdgeStyles.some(([id])=>id===part.edge)?part.edge:"",
      edgeDepth:workshopNumber(part.edgeDepth,1,24,7),edgeSpacing:workshopNumber(part.edgeSpacing,6,100,24),
      pillar:typeof part.pillar==="string"&&/^\w{1,20}$/.test(part.pillar)?part.pillar:"",
      size:workshopNumber(part.size,2,110,18),pattern:["dots","dash"].includes(part.pattern)?part.pattern:"smooth",points,
      color:/^#[0-9a-f]{6}$/i.test(part.color)?part.color:["#b4a0b7","#9e7ca5","#8ac5a5"][index%3],
      material:typeof part.material==="string"&&/^[a-zA-Z0-9_-]{1,60}$/.test(part.material)?part.material:"",
      ...(part.flipX===true?{flipX:true}:{}),...(part.flipY===true?{flipY:true}:{}),
      ...(Array.isArray(part.cornerRadii)?{cornerRadii:part.cornerRadii.slice(0,workshopPointLimit).map(value=>workshopNumber(value,0,240,0))}:{}),
      ...(Number.isFinite(part.blur)&&part.blur>0?{blur:workshopNumber(part.blur,0,24,0)}:{}),
      ...(part.stroke&&workshopStrokeStyles.some(([id])=>id&&id===part.stroke.style)?{stroke:{
        style:part.stroke.style,width:workshopNumber(part.stroke.width,1,24,2),
        color:/^#[0-9a-f]{6}$/i.test(part.stroke.color)?part.stroke.color:"#232839"
      }}:{}),
      ...(validId(part.clipTo)&&part.op!=="cut"?{clipTo:part.clipTo}:{}),
      ...(workshopBlendModes.some(([mode])=>mode!=="source-over"&&mode===part.blend)?{blend:part.blend}:{}),
      opacity:workshopNumber(part.opacity,0,100,100)
    }];
  });
  const partIds=new Set(parts.map(part=>part.id));
  const anchors=(Array.isArray(raw?.anchors)?raw.anchors:[]).slice(0,20).flatMap((point,index)=>{
    if(!point||!Number.isFinite(point.x)||!Number.isFinite(point.y))return [];
    return [{id:uniqueId(point.id,"anchor-"+index),name:typeof point.name==="string"&&point.name.trim()?point.name.slice(0,70):"Bod "+(index+1),
      x:workshopNumber(point.x,0,w,0),y:workshopNumber(point.y,0,h,0),layer:partIds.has(point.layer)?point.layer:""}];
  });
  return {version:1,w,h,parts,anchors};
}
function workshopPart(kind,x,y,w,h,patch={}){
  return {id:crypto.randomUUID(),kind,name:workshopKinds.find(([id])=>id===kind)?.[1]??"Prvek",x,y,w,h,
    color:"#b4a0b7",material:"",angle:0,radius:0,size:18,opacity:100,solid:kind!=="brush",
    visible:true,locked:false,op:"add",points:[],...patch};
}
function workshopEdge(points,part){
  if(!part.edge)return points;
  const depth=part.edgeDepth??7,spacing=part.edgeSpacing??24;
  const clockwise=points.reduce((sum,[x,y],i)=>{
    const [u,v]=points[(i+1)%points.length];
    return sum+x*v-u*y;
  },0)>=0?1:-1;
  return points.flatMap(([x,y],i)=>{
    const [u,v]=points[(i+1)%points.length],dx=u-x,dy=v-y,length=Math.hypot(dx,dy);
    if(length<spacing*.85)return [[x,y]];
    const count=Math.min(Math.max(1,Math.floor(64/points.length)),Math.round(length/spacing));
    const height=Math.min(depth,length/count*.32,Math.min(part.w,part.h)*.23);
    const outward=[clockwise*dy/length,-clockwise*dx/length];
    const sample=(t,offset)=>[x+dx*t+outward[0]*height*offset,y+dy*t+outward[1]*height*offset];
    const result=[[x,y]];
    for(let n=0;n<count;n++){
      const index=i*63+n,t=offset=>(n+offset)/count;
      const variance=.45+.55*Math.abs(Math.sin(index*12.9898+3.1));
      const pattern=part.edge==="brick"?[[.25,1],[.75,1]]:
        part.edge==="stone"?[[.25,variance],[.67,variance*.8]]:
        part.edge==="grass"?[[.24,0],[.5,variance*1.35],[.69,0]]:
        part.edge==="rough"?[[.3,variance],[.73,-variance*.35]]:[[.5,1]];
      for(const [fraction,offset] of pattern)result.push(sample(t(fraction),offset));
      if(n+1<count)result.push(sample(t(1),0));
    }
    return result;
  });
}
function workshopOutline(part){
  const {kind,x,y,w,h}=part;
  const rectangular=[[0,0],[1,0],[1,1],[0,1]];
  let units={
    rect:rectangular,triangle:[[.5,0],[1,1],[0,1]],ramp:[[1,0],[1,1],[0,1]],
    diamond:[[.5,0],[1,.5],[.5,1],[0,.5]],trapezoid:[[.22,0],[.78,0],[1,1],[0,1]],
    hexagon:[[.25,0],[.75,0],[1,.5],[.75,1],[.25,1],[0,.5]],
    steps:[[0,1],[0,.67],[.33,.67],[.33,.34],[.67,.34],[.67,0],[1,0],[1,1]]
  }[kind];
  if(kind==="ellipse"||kind==="circle")units=Array.from({length:36},(_,i)=>{
    const a=2*Math.PI*i/36;return [.5+.5*Math.cos(a),.5+.5*Math.sin(a)];
  });
  if(kind==="starburst"||kind==="octagon")units=Array.from({length:kind==="starburst"?10:8},(_,i)=>{
    const count=kind==="starburst"?10:8,angle=2*Math.PI*i/count-Math.PI/2;
    const radius=kind==="starburst"&&i%2?.24:.5;
    return [.5+radius*Math.cos(angle),.5+radius*Math.sin(angle)];
  });
  if(kind==="heart")units=Array.from({length:36},(_,i)=>{
    const a=2*Math.PI*i/36;
    return [.5+.5*Math.sin(a)**3,.45-(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))/35];
  });
  if(kind==="capsule"){
    const radius=Math.min(w,h)/2;
    units=Array.from({length:32},(_,i)=>{
      const a=i/32*2*Math.PI,x=Math.cos(a),y=Math.sin(a);
      return [(.5+x*radius/w)+(w>h?Math.sign(x)*(w-h)/(2*w):0),(.5+y*radius/h)+(h>w?Math.sign(y)*(h-w)/(2*h):0)];
    });
  }
  if(kind==="arch"){
    units=[[1,1],[0,1],[0,.5]];
    for(let i=1;i<=18;i++){const a=Math.PI+i*Math.PI/18;units.push([.5+.5*Math.cos(a),.5+.5*Math.sin(a)]);}
  }
  const polygon=kind==="polygon"?part.points:(units??rectangular).map(([u,v])=>[x+u*w,y+v*h]);
  const radius=part.cornerRadii?.length?(_x,_y,i)=>part.cornerRadii[i]??part.radius:part.radius;
  const rounded=part.edge?workshopEdge(polygon,part):radius&&typeof editorRoundPolygon==="function"?editorRoundPolygon(polygon,radius):polygon;
  if(!part.angle&&!part.flipX&&!part.flipY)return rounded;
  const a=part.angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a),cx=x+w/2,cy=y+h/2;
  return rounded.map(([px,py])=>{
    const dx=(px-cx)*(part.flipX?-1:1),dy=(py-cy)*(part.flipY?-1:1);
    return [cx+dx*c-dy*s,cy+dx*s+dy*c];
  });
}
function workshopInside(x,y,polygon){
  let inside=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const [a,b]=polygon[i],[c,d]=polygon[j];
    if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;
  }
  return inside;
}
function workshopTooComplex(doc){
  return doc.parts.reduce((sum,part)=>{
    if(!part.visible||part.kind==="brush")return sum;
    if(part.edge)return sum+workshopOutline(part).length;
    const points=part.kind==="polygon"?part.points.length:["ellipse","circle","heart"].includes(part.kind)?36:part.kind==="capsule"?32:part.kind==="arch"?21:part.kind==="starburst"?10:8;
    return sum+points*(part.cornerRadii?.some(Boolean)||part.radius?7:1);
  },0)>520;
}
function workshopGeometry(raw){
  if(workshopCache.has(raw))return workshopCache.get(raw);
  const doc=workshopDocument(raw),parts=doc.parts;
  if(workshopTooComplex(doc)){
    const empty={doc,collision:[],art:parts.map(()=>[]),polygons:parts.map(()=>null)};
    workshopCache.set(raw,empty);return empty;
  }
  const polygons=parts.map(part=>part.visible&&part.kind!=="brush"?workshopOutline(part):null);
  const breaks=[0,doc.h],edges=[];
  const pointX=(edge,y)=>edge.x+(y-edge.a)*edge.slope;
  for(const [index,polygon] of polygons.entries()){
    if(!polygon)continue;
    for(let i=0;i<polygon.length;i++){
      const [x,y]=polygon[i],[u,v]=polygon[(i+1)%polygon.length];
      if(y>0&&y<doc.h)breaks.push(y);
      if(Math.abs(y-v)<1e-7)continue;
      const edge={index,x,a:y,min:Math.min(y,v),max:Math.max(y,v),slope:(u-x)/(v-y)};
      edges.push(edge);
      if(edge.slope)for(const border of [0,doc.w]){
        const at=y+(border-x)/edge.slope;
        if(at>edge.min&&at<edge.max&&at>0&&at<doc.h)breaks.push(at);
      }
    }
  }
  // Split wherever line order changes. Within each band all occupied spans are convex.
  for(let i=0;i<edges.length;i++)for(let j=i+1;j<edges.length;j++){
    const p=edges[i],q=edges[j],low=Math.max(0,p.min,q.min),high=Math.min(doc.h,p.max,q.max);
    if(high-low<1e-7||Math.abs(p.slope-q.slope)<1e-7)continue;
    const at=low+(pointX(q,low)-pointX(p,low))/(p.slope-q.slope);
    if(at>low+1e-7&&at<high-1e-7)breaks.push(at);
    if(breaks.length>3500){
      const empty={doc,collision:[],art:parts.map(()=>[]),polygons,tooComplex:true};
      workshopCache.set(raw,empty);return empty;
    }
  }
  breaks.sort((a,b)=>a-b);
  const collision=[],art=parts.map(()=>[]),boundary=[{x:0,a:0,slope:0},{x:doc.w,a:0,slope:0}];
  const clip=x=>Math.min(doc.w,Math.max(0,x));
  for(let i=1;i<breaks.length;i++){
    const low=breaks[i-1],high=breaks[i];
    if(high-low<1e-6)continue;
    const y=(low+high)/2;
    const active=edges.filter(edge=>y>edge.min&&y<edge.max);
    const sorted=active.concat(boundary).sort((a,b)=>pointX(a,y)-pointX(b,y));
    const inside=new Set();
    let solidStart=null;
    const piece=(a,b)=>[[clip(pointX(a,low)),low],[clip(pointX(b,low)),low],
      [clip(pointX(b,high)),high],[clip(pointX(a,high)),high]].filter((p,i,all)=>
      Math.hypot(p[0]-all[(i+1)%4][0],p[1]-all[(i+1)%4][1])>1e-7);
    for(let j=0;j<sorted.length-1;j++){
      const a=sorted[j],b=sorted[j+1];
      if(a.index!==undefined){if(inside.has(a.index))inside.delete(a.index);else inside.add(a.index);}
      if(pointX(b,y)-pointX(a,y)<1e-7)continue;
      const mid=(pointX(b,y)+pointX(a,y))/2;
      if(mid<0||mid>doc.w)continue;
      let solid=false,visible=[];
      for(const index of [...inside].sort((a,b)=>a-b)){
        const part=parts[index];
        if(part.op==="cut"){solid=false;visible=[];}
        else{if(part.solid&&!part.clipTo)solid=true;visible.push(index);}
      }
      if(solid&&!solidStart)solidStart=a;
      if(!solid&&solidStart){collision.push(piece(solidStart,a));solidStart=null;}
      if(visible.length){
        const cell=piece(a,b);
        for(const index of visible)art[index].push(cell);
      }
      if(solidStart&&pointX(b,y)>=doc.w-1e-7){collision.push(piece(solidStart,b));solidStart=null;}
    }
    if(solidStart)collision.push(piece(solidStart,boundary[1]));
  }
  const result={doc,collision,art,polygons};
  workshopCache.set(raw,result);
  return result;
}
function workshopTrace(ctx,polygons){
  ctx.beginPath();
  for(const polygon of polygons){
    if(polygon.length<3)continue;
    ctx.moveTo(...polygon[0]);
    for(const point of polygon.slice(1))ctx.lineTo(...point);
    ctx.closePath();
  }
}
function workshopLayerPose(doc,part,time,type){
  const center=doc.anchors.find(point=>point.id===part.motion?.pivot&&(!point.layer||point.layer===part.id));
  const x=center?.x??part.x+part.w/2,y=center?.y??part.y+part.h/2;
  const pose={x,y,dx:0,dy:0,angle:0,alpha:1};
  if(time==null||!part.motion||part.op==="cut"||part.solid&&!part.clipTo&&["block","moving"].includes(type))return pose;
  const {kind,amount,period,phase}=part.motion;
  const cycles=time/period+phase/100,wave=Math.sin(cycles*Math.PI*2);
  if(kind==="swing")pose.angle=wave*amount;
  if(kind==="spin")pose.angle=(cycles%1)*360;
  if(kind==="float")pose.dy=wave*amount;
  if(kind==="drift")pose.dx=wave*amount;
  if(kind==="pulse")pose.alpha=1-Math.min(amount,100)/100*(1-wave)/2;
  return pose;
}
function workshopAnchorPose(object,id,time=null){
  if(!id||!object.workshop)return null;
  const {doc}=workshopGeometry(object.workshop);
  const point=doc.anchors.find(anchor=>anchor.id===id);
  if(!point)return null;
  const layer=doc.parts.find(part=>part.id===point.layer);
  const pose=layer?workshopLayerPose(doc,layer,time,object.type):{x:0,y:0,dx:0,dy:0,angle:0};
  const angle=pose.angle*Math.PI/180,dx=point.x-pose.x,dy=point.y-pose.y;
  const x=pose.x+pose.dx+dx*Math.cos(angle)-dy*Math.sin(angle);
  const y=pose.y+pose.dy+dx*Math.sin(angle)+dy*Math.cos(angle);
  return {...editorWorldPoint(object,x*object.w/doc.w,y*object.h/doc.h),
    angle:(Boolean(object.flipX)!==Boolean(object.flipY)?-pose.angle:pose.angle)||0};
}
const workshopBrushCache=new WeakMap();
function workshopInkDraw(ctx,part){
  const ink=part.ink, base=part.size*.5, alpha=ctx.globalAlpha;
  let seed=18293, count=0;
  const jitter=()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
  function stamp(x,y,pressure){
    if(count++>=4500)return;
    const r=base*(ink.pressure ? .25+.75*pressure : 1);
    const scatter=r*ink.scatter/100;
    ctx.save();ctx.translate(x+(jitter()-.5)*scatter,y+(jitter()-.5)*scatter);
    ctx.rotate(ink.tilt*Math.PI/180);
    ctx.globalAlpha=alpha*ink.flow/100*(1-jitter()*ink.grain*.006);
    ctx.fillStyle=part.color;
    if(ink.tip==="soft"){
      const gradient=ctx.createRadialGradient(0,0,0,0,0,r);
      gradient.addColorStop(0,part.color);gradient.addColorStop(1,part.color+"00");ctx.fillStyle=gradient;
      ctx.fillRect(-r,-r,r*2,r*2);
    }else if(ink.tip==="flat"||ink.tip==="square"){
      const h=ink.tip==="flat"?r*.32:r;
      ctx.fillRect(-r,-h,r*2,h*2);
    }else if(ink.tip==="chalk"||ink.tip==="spray"){
      ctx.beginPath();
      for(let i=0;i<7;i++){
        const angle=jitter()*Math.PI*2, distance=Math.sqrt(jitter())*r*.82;
        const x=Math.cos(angle)*distance,y=Math.sin(angle)*distance;
        const grain=r*(ink.tip==="chalk"?.18:.08)*(jitter()+.45);
        ctx.moveTo(x+grain,y);ctx.arc(x,y,grain,0,Math.PI*2);
      }
      ctx.fill();
    }else{
      ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
  }
  const step=Math.max(.65,part.size*ink.spacing/100);
  for(const path of editorBrushPaths(part.points,point=>point[2])){
    if(count>=4500)break;
    let [x,y,,pressure=1]=path[0], remainder=0;
    stamp(x,y,pressure);
    for(const [nextX,nextY,,nextPressure=1] of path.slice(1)){
      if(count>=4500)break;
      const distance=Math.hypot(nextX-x,nextY-y);
      for(let at=step-remainder;at<=distance&&count<4500;at+=step){
        const t=at/distance;
        stamp(x+(nextX-x)*t,y+(nextY-y)*t,pressure+(nextPressure-pressure)*t);
      }
      remainder=(remainder+distance)%step;
      x=nextX;y=nextY;pressure=nextPressure;
    }
  }
}
function workshopBrushDraw(ctx,part){
  if(!part.points.length)return;
  if(part.ink&&!part.brushPreset&&part.pattern==="smooth"){workshopInkDraw(ctx,part);return;}
  const preset=editorBrushPresets.find(([id])=>id===part.brushPreset);
  if(preset||(part.pattern!=="dots"&&part.pattern!=="dash"||part.brushShape&&part.brushShape!=="round")){
    let stroke=workshopBrushCache.get(part);
    if(!stroke){
      const points=part.points.map(([x,y,start])=>({x,y,start}));
      const shape=editorBrushShapes.some(([id])=>id===part.brushShape)?part.brushShape:preset?.[4]||"round";
      stroke=editorPaintedCoating(points,part.size,shape,preset?.[0]);
      for(const key of ["textureX","textureY","textureScale"])if(Number.isFinite(part[key]))stroke[key]=part[key];
      workshopBrushCache.set(part,stroke);
    }
    if(preset)drawEditorBlockSurface(ctx,stroke,[]);
    else{
      ctx.fillStyle=part.color;
      editorOutlinePath(ctx,editorBrushStrokePolygons(stroke));ctx.fill();
    }
    return;
  }
  ctx.fillStyle=part.color;ctx.strokeStyle=part.color;ctx.lineWidth=part.size;ctx.lineCap="round";ctx.lineJoin="round";
  for(const points of editorBrushPaths(part.points,point=>point[2])){
    ctx.beginPath();
    if(part.pattern==="dots"||points.length===1){
      const radius=part.size*.5;
      let last=null;
      for(const [x,y] of points){
        if(last&&Math.hypot(x-last[0],y-last[1])<radius*2.35)continue;
        ctx.moveTo(x+radius,y);ctx.arc(x,y,radius,0,Math.PI*2);last=[x,y];
      }
      ctx.fill();
    }else{
      ctx.setLineDash([part.size*1.6,part.size*1.3]);
      ctx.moveTo(...points[0]);for(const point of points.slice(1))ctx.lineTo(...point);ctx.stroke();ctx.setLineDash([]);
    }
  }
}
function workshopDrawLayer(ctx,object,geometry,index,time,colorPreview,mask=false){
  const {doc,art,polygons}=geometry,savedPart=doc.parts[index];
  if(savedPart.op==="cut"||!savedPart.visible||savedPart.opacity===0)return;
  const part=savedPart.id===colorPreview?.id?
    {...savedPart,color:colorPreview.color,material:"",brushPreset:""}:savedPart;
  const pose=workshopLayerPose(doc,part,time,object.type);
  ctx.save();
  ctx.globalAlpha*=part.opacity/100*pose.alpha;
  if(!mask&&part.blend)ctx.globalCompositeOperation=part.blend;
  ctx.translate(pose.x+pose.dx,pose.y+pose.dy);ctx.rotate(pose.angle*Math.PI/180);ctx.translate(-pose.x,-pose.y);
  if(part.kind==="brush"){
    const later=polygons.filter((shape,i)=>i>index&&shape&&doc.parts[i].op==="cut");
    for(const shape of later){
      workshopTrace(ctx,[[[0,0],[doc.w,0],[doc.w,doc.h],[0,doc.h]],shape]);ctx.clip("evenodd");
    }
    const cx=part.x+part.w/2,cy=part.y+part.h/2;
    ctx.translate(cx,cy);ctx.rotate(part.angle*Math.PI/180);
    ctx.scale(part.flipX?-1:1,part.flipY?-1:1);ctx.translate(-cx,-cy);
    workshopBrushDraw(ctx,part);
  }else if(art[index].length){
    workshopTrace(ctx,art[index]);ctx.clip();
    if(part.image)workshopDrawImage(ctx,part);
    else{
      ctx.fillStyle=part.color;ctx.fillRect(0,0,doc.w,doc.h);
      const material=part.material==="inherit"?object.visualMaterial||object.material||"fieldstoneWall":part.material;
      if(material&&typeof editorPaintMaterial==="function"){
        const surface={...object,x:part.x,y:part.y,w:part.w,h:part.h,angle:0,flipX:false,flipY:false,
          textureX:part.textureX??object.textureX,textureY:part.textureY??object.textureY,textureScale:part.textureScale??object.textureScale??25};
        editorPaintMaterial(ctx,surface,material,[0,0,doc.w,doc.h]);
        if(part.pillar&&typeof drawEditorPillarArt==="function")
          drawEditorPillarArt(ctx,{...surface,assetStyle:part.pillar},editorMaterials[material]??editorMaterials.stone);
      }
    }
    if(part.stroke){
      const shape=polygons[index],{style,width,color}=part.stroke;
      workshopTrace(ctx,[shape]);ctx.strokeStyle=color;ctx.lineWidth=width*2;
      ctx.lineJoin="round";ctx.lineCap="round";
      ctx.setLineDash(style==="dash"?[width*4,width*3]:style==="dots"?[.01,width*3]:[]);
      ctx.stroke();
    }
  }
  ctx.restore();
}
const workshopMaskCanvases=[];
function workshopMaskContext(index,w,h){
  const canvas=workshopMaskCanvases[index]??=typeof OffscreenCanvas==="function"?new OffscreenCanvas(w,h):document.createElement("canvas");
  if(canvas.width!==w)canvas.width=w;
  if(canvas.height!==h)canvas.height=h;
  const ctx=canvas.getContext("2d");
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h);
  return ctx;
}
function workshopDrawSoft(ctx,object,geometry,index,time,colorPreview){
  const {doc}=geometry,part=doc.parts[index];
  const scale=Math.min(1,896/Math.max(doc.w,doc.h));
  const w=Math.ceil(doc.w*scale),h=Math.ceil(doc.h*scale);
  const buffer=workshopMaskContext(2,w,h);
  buffer.setTransform(w/doc.w,0,0,h/doc.h,0,0);
  workshopDrawLayer(buffer,object,geometry,index,time,colorPreview,true);
  ctx.save();
  const {a,b,c,d}=ctx.getTransform();
  const density=Math.sqrt(Math.hypot(a,b)*Math.hypot(c,d));
  ctx.filter="blur("+(part.blur*density)+"px)";
  if(part.blend)ctx.globalCompositeOperation=part.blend;
  ctx.drawImage(buffer.canvas,0,0,doc.w,doc.h);ctx.restore();
}
function workshopDrawClipped(ctx,object,geometry,index,target,time,colorPreview){
  const {doc}=geometry;
  const scale=Math.min(1,896/Math.max(doc.w,doc.h));
  const w=Math.ceil(doc.w*scale),h=Math.ceil(doc.h*scale);
  const clipped=workshopMaskContext(0,w,h),base=workshopMaskContext(1,w,h);
  for(const temp of [clipped,base])temp.setTransform(w/doc.w,0,0,h/doc.h,0,0);
  if(doc.parts[index].blur)workshopDrawSoft(clipped,object,geometry,index,time,colorPreview);
  else workshopDrawLayer(clipped,object,geometry,index,time,colorPreview,true);
  if(doc.parts[target].blur)workshopDrawSoft(base,object,geometry,target,time,colorPreview);
  else workshopDrawLayer(base,object,geometry,target,time,colorPreview,true);
  clipped.setTransform(1,0,0,1,0,0);
  clipped.globalCompositeOperation="destination-in";clipped.drawImage(base.canvas,0,0);
  clipped.globalCompositeOperation="source-over";
  ctx.save();
  if(doc.parts[index].blend)ctx.globalCompositeOperation=doc.parts[index].blend;
  ctx.drawImage(clipped.canvas,0,0,doc.w,doc.h);ctx.restore();
}
function workshopDraw(ctx,object,time=null,colorPreview=null){
  const geometry=workshopGeometry(object.workshop),{doc}=geometry;
  ctx.save();
  ctx.translate(object.x+object.w/2,object.y+object.h/2);
  ctx.rotate((object.angle||0)*Math.PI/180);
  ctx.scale((object.flipX?-1:1)*object.w/doc.w,(object.flipY?-1:1)*object.h/doc.h);
  ctx.translate(-doc.w/2,-doc.h/2);
  ctx.beginPath();ctx.rect(0,0,doc.w,doc.h);ctx.clip();
  for(const [i,part] of doc.parts.entries()){
    if(!part.visible||part.op==="cut"||part.opacity===0)continue;
    if(part.clipTo){
      const target=doc.parts.findIndex(base=>base.id===part.clipTo&&base.visible&&base.op!=="cut"&&!base.clipTo);
      if(target>=0)workshopDrawClipped(ctx,object,geometry,i,target,time,colorPreview);
    }else if(part.blur)workshopDrawSoft(ctx,object,geometry,i,time,colorPreview);
    else workshopDrawLayer(ctx,object,geometry,i,time,colorPreview);
  }
  ctx.restore();
}
function workshopRasterArtwork(doc,raw){
  if(typeof OffscreenCanvas!=="function"&&typeof document==="undefined")return;
  const images=doc.parts.filter(layer=>layer.visible&&layer.image).map(layer=>workshopImage(layer.image));
  if(images.some(image=>!image?.complete))return;
  if(!images.length&&!doc.parts.some(layer=>layer.visible&&layer.blur))return;
  const scale=Math.min(1,768/Math.max(doc.w,doc.h));
  const w=Math.ceil(doc.w*scale),h=Math.ceil(doc.h*scale);
  const ctx=workshopMaskContext(3,w,h);
  workshopDraw(ctx,{workshop:raw,x:0,y:0,w,h,type:"backPanels"});
  const data=ctx.getImageData(0,0,w,h).data,points=[];
  for(let y=0;y<h;y++){
    let left=0,right=w-1;
    while(left<w&&data[(y*w+left)*4+3]<8)left++;
    if(left===w)continue;
    while(right>left&&data[(y*w+right)*4+3]<8)right--;
    points.push([left*doc.w/w,y*doc.h/h],[(right+1)*doc.w/w,y*doc.h/h],
      [left*doc.w/w,(y+1)*doc.h/h],[(right+1)*doc.w/w,(y+1)*doc.h/h]);
  }
  return points;
}
function workshopArtworkBounds(object){
  const geometry=workshopGeometry(object.workshop),{doc,art}=geometry;
  if(!Object.hasOwn(geometry,"artworkPoints")){
    const points=[];
    for(const [index,layer] of doc.parts.entries()){
      if(!layer.visible||layer.op==="cut"||layer.clipTo||layer.opacity===0)continue;
      if(layer.kind==="brush"){
        const padding=layer.size/2;
        const radians=layer.angle*Math.PI/180,c=Math.cos(radians),s=Math.sin(radians);
        const cx=layer.x+layer.w/2,cy=layer.y+layer.h/2;
        for(const [x,y] of layer.points){
          const dx=(x-cx)*(layer.flipX?-1:1),dy=(y-cy)*(layer.flipY?-1:1);
          const px=cx+dx*c-dy*s,py=cy+dx*s+dy*c;
          points.push([workshopNumber(px-padding,0,doc.w,0),workshopNumber(py-padding,0,doc.h,0)],
            [workshopNumber(px+padding,0,doc.w,0),workshopNumber(py+padding,0,doc.h,0)]);
        }
      }else for(const cell of art[index])points.push(...cell);
    }
    geometry.artworkPoints=points;
  }
  if(!Object.hasOwn(geometry,"rasterArtwork")){
    const raster=workshopRasterArtwork(doc,object.workshop);
    if(raster)geometry.rasterArtwork=raster;
  }
  const points=geometry.rasterArtwork??geometry.artworkPoints;
  if(!points.length)return null;
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  for(const [x,y] of points){
    const point=editorWorldPoint(object,x*object.w/doc.w,y*object.h/doc.h);
    left=Math.min(left,point.x);top=Math.min(top,point.y);
    right=Math.max(right,point.x);bottom=Math.max(bottom,point.y);
  }
  return {x:left,y:top,w:right-left,h:bottom-top};
}
function workshopCollision(block){
  const {doc,collision}=workshopGeometry(block.workshop);
  return collision.map(polygon=>polygon.map(([x,y])=>[x*block.w/doc.w,y*block.h/doc.h]));
}
function workshopStarter(){
  return workshopDocument({w:320,h:240,parts:[
    workshopPart("rect",22,32,276,184,{name:"Kamenná stěna",material:"inherit"}),
    workshopPart("ellipse",101,101,118,211,{name:"Průchod",op:"cut"}),
    workshopPart("rect",22,29,276,17,{name:"Horní římsa",color:"#889974",material:"moss",solid:false})
  ]});
}


function workshopHouse(){
  return workshopDocument({w:320,h:240,parts:[
    workshopPart("rect",66,102,188,112,{name:"Stěna",color:"#e5b282"}),
    workshopPart("triangle",46,42,228,76,{name:"Střecha",color:"#9f535c"}),
    workshopPart("rect",137,155,44,59,{name:"Dveře",color:"#64475b",radius:4,solid:false}),
    workshopPart("rect",88,130,32,31,{name:"Levé okno",color:"#92c4d2",radius:2,solid:false}),
    workshopPart("rect",202,130,32,31,{name:"Pravé okno",color:"#92c4d2",radius:2,solid:false})
  ]});
}
