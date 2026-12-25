"use strict";

const editorLightingBuffer=new WeakMap();
const editorLampArt=new Map();

function editorPaintedLampImage(art,lit){
  const key=lit?art:art+"-off";
  if(!editorLampArt.has(key)){
    const image=new Image();
    image.src="/panacek-editor/assets/painted-lights-hd/"+key+".webp";
    editorLampArt.set(key,image);
  }
  return (typeof SceneArt!=="undefined"?SceneArt.watch(editorLampArt.get(key)):editorLampArt.get(key));
}

function editorPaintedCandleImage(art){
  const key="candle:"+art;
  if(!editorLampArt.has(key)){
    const image=new Image();
    image.src="/panacek-editor/assets/painted-candles/"+art+".webp";
    editorLampArt.set(key,image);
  }
  return (typeof SceneArt!=="undefined"?SceneArt.watch(editorLampArt.get(key)):editorLampArt.get(key));
}

function editorPaintedFireImage(art){
  const key="fire:"+art;
  if(!editorLampArt.has(key)){
    const image=new Image();
    image.src="/panacek-editor/assets/painted-fires/"+art+".webp";
    editorLampArt.set(key,image);
  }
  return (typeof SceneArt!=="undefined"?SceneArt.watch(editorLampArt.get(key)):editorLampArt.get(key));
}

function editorWorkshopLampImage(art,lens=false){
  const key="workshop:"+art+(lens?"-lens":"");
  if(!editorLampArt.has(key)){
    const image=new Image();
    image.src="/panacek-editor/assets/workshop-lights/"+art+(lens?"-lens":"")+".webp";
    editorLampArt.set(key,image);
  }
  return (typeof SceneArt!=="undefined"?SceneArt.watch(editorLampArt.get(key)):editorLampArt.get(key));
}

const workshopLensColors=new Map();
function editorWorkshopLens(art,color){
  const mask=editorWorkshopLampImage(art,true);
  if(!mask.complete||!mask.naturalWidth)return null;
  const key=art+":"+color;
  if(!workshopLensColors.has(key)){
    const lens=document.createElement("canvas");
    lens.width=mask.naturalWidth;lens.height=mask.naturalHeight;
    const brush=lens.getContext("2d");
    brush.drawImage(mask,0,0);
    brush.globalCompositeOperation="source-atop";
    brush.fillStyle=color;
    brush.globalAlpha=.78;
    brush.fillRect(0,0,lens.width,lens.height);
    if(workshopLensColors.size>=32)workshopLensColors.delete(workshopLensColors.keys().next().value);
    workshopLensColors.set(key,lens);
  }
  return workshopLensColors.get(key);
}

function editorLampArtReady(){
  return Promise.allSettled([
    ...editorPaintedLampCatalog.flatMap(({lampArt})=>[true,false].map(lit=>editorPaintedLampImage(lampArt,lit).decode())),
    ...editorPaintedCandleCatalog.map(({candleArt})=>editorPaintedCandleImage(candleArt).decode()),
    ...editorPaintedFireCatalog.map(({fireArt})=>editorPaintedFireImage(fireArt).decode()),
    ...editorWorkshopLampCatalog.flatMap(({workshopLampArt})=>
      [false,true].map(lens=>editorWorkshopLampImage(workshopLampArt,lens).decode()))
  ]);
}

function editorLampHeads(o){
  if(o.studioArt?.type==="lamp")return [[.5,.61]];
  const fire=editorFireStyle(o);
  if(fire)return [[fire.x/100,(fire.y-fire.flame*.38)/100]];
  const preset=editorLampCatalog.find(p=>p.id===o.lampStyle);
  if(preset?.lampOrigin)return [preset.lampOrigin];
  const mount=preset?.lampMount;
  if(mount==="twin")return [[.19,.18],[.81,.18]];
  if(mount==="triple")return [[.19,.68],[.5,.76],[.81,.68]];
  return [[.5,{post:.17,hang:.74,ceiling:.54,desk:.24,floor:.18,tripod:.24,carry:.53}[mount]??.5]];
}

function editorFireFlicker(time){
  return .88+.075*Math.sin(time*17)+.045*Math.sin(time*29+.4);
}

function drawEditorFlame(ctx,x,y,w,h,time,color){
  const sway=w*(.16*Math.sin(time*11)+.13*Math.sin(time*19)),height=h*editorFireFlicker(time+.12);
  for(const [scale,fill] of [[1,color],[.69,"#ffd673"],[.39,"#fff4bf"]]){
    const wide=w*scale,tall=height*scale;
    ctx.beginPath();ctx.moveTo(x,y-tall);
    ctx.bezierCurveTo(x+sway-wide*.12,y-tall*.63,x+wide*.66,y-tall*.35,x+wide*.48,y-tall*.18);
    ctx.bezierCurveTo(x+wide*.4,y+tall*.1,x-wide*.54,y+tall*.12,x-wide*.48,y-tall*.23);
    ctx.bezierCurveTo(x-wide*.42,y-tall*.48,x+sway,y-tall*.7,x,y-tall);
    ctx.fillStyle=fill;ctx.fill();
  }
}

const editorFireFlameLayers={
  fireHearth:[[34,20,.62,.22],[66,21,.78,.62],[50,29,1,0]],
  fireCamp:[[29,23,.66,.28],[67,29,.79,.51],[46,39,1,0]],
  fireLogs:[[27,22,.55,.44],[72,27,.64,.73],[53,25,.89,0]],
  fireCauldron:[[29,18,.69,.19],[69,18,.66,.64],[49,25,1,0]],
  fireBrazier:[[37,16,.82,.22],[62,21,.72,.44],[49,20,1,0]]
};
function drawEditorFire(ctx,o,strength,time,state,style){
  const {box,path,disk}=propBrush(ctx);
  const x=style.x,y=style.y,ink="#332b31",base=o.lampColor||style.base;
  const age=time-(state?.fireExtinguishedAt??-100);
  const burning=strength>.04&&state?.fireExtinguishedAt==null;
  ctx.save();ctx.scale(o.w/100,o.h/100);
  if(style.fireArt){
    const image=editorPaintedFireImage(style.fireArt);
    const ready=image.complete&&image.naturalWidth;
    if(ready)ctx.drawImage(image,0,0,100,100);
    if(burning){
      for(const [offset,height,phase] of [[-.16,.64,.22],[.13,.77,.62],[0,1,0]])
        drawEditorFlame(ctx,x+offset*style.flame,y,Math.min(23,style.flame*.40),style.flame*height,time+phase,phase?"#d96738":"#ee783f");
      if(ready&&style.fireBehindBody){
        // Keep the hanging pot in front of the flame.
        ctx.save();ctx.beginPath();ctx.rect(0,0,100,y-7);ctx.clip();
        ctx.drawImage(image,0,0,100,100);ctx.restore();
      }
    }
  }else if(style.candleArt){
    const image=editorPaintedCandleImage(style.candleArt);
    if(image.complete&&image.naturalWidth)ctx.drawImage(image,0,0,100,100);
    if(burning)drawEditorFlame(ctx,x,y,style.flame*.54,style.flame,time,"#f68545");
  }else if(style.wax){
    const wax=style.wax,wide={candleLamp:13,candlePillar:32,candleTea:33,candleJar:34,candleWall:15}[o.lampStyle];
    const bottom=o.lampStyle==="candleLamp"?76:o.lampStyle==="candleWall"?77:91;
    if(o.lampStyle==="candleWall"){
      box(14,32,14,57,ink,5);path([[22,67],[41,75],[62,75]],base,10);
    }else if(o.lampStyle==="candleLamp"){
      box(11,86,78,10,base,6);path([[23,89],[20,75],[23,68],[35,70]],base,6);
      box(41,72,18,18,base,4);
    }
    const edge=o.lampStyle==="candleJar"||o.lampStyle==="candleTea"?5:3;
    box(x-wide-edge,y+edge,2*(wide+edge),bottom-y,ink,edge);
    const waxTop=o.lampStyle==="candleJar"?y+10:y+3;
    box(x-wide,waxTop,wide*2,bottom-waxTop,wax,edge);
    box(x-wide+3,waxTop+3,Math.max(3,wide*.26),bottom-waxTop-6,"#fff2c180",4);
    if(o.lampStyle==="candleJar"){
      box(13,y-12,74,bottom-y+16,base+"88",9);
      box(12,y-13,76,6,base,3);box(18,y-5,6,bottom-y+4,"#d4eee5a9",3);
    }else if(o.lampStyle==="candleTea"){
      box(11,y+17,78,15,base,5);box(15,y+18,70,3,"#d9d8c8",2);
    }else{
      box(x-wide+2,waxTop,wide*.32,Math.min(17,bottom-waxTop),"#fff0c49c",5);
      box(x+wide*.38,waxTop,wide*.34,Math.min(13,bottom-waxTop),"#fff0c49c",4);
    }
    path([[x+2,y+7],[x,y+1],[x+1,y-4]],"#332a2b",3);
    if(burning)drawEditorFlame(ctx,x,y,style.flame*.54,style.flame,time,"#f68545");
  }else{
    if(o.lampStyle==="fireHearth"){
      box(6,5,88,92,base,7);box(18,19,64,76,ink,18);
      for(const row of [18,43,66]){
        box(7,row,18,3,"#b49d91",1);box(74,row+6,19,3,"#b49d91",1);
      }
      box(2,7,96,10,"#b19b8e",4);box(9,88,82,9,"#594548",4);
    }else if(o.lampStyle==="fireCamp"){
      for(let i=0;i<7;i++)disk(13+i*12,89-(i%2)*3,9,i%2?base:"#555158");
      box(8,91,84,5,"#5a514f",3);
    }else if(o.lampStyle==="fireBrazier"){
      path([[33,69],[25,96],[19,96]],ink,8);path([[68,69],[76,96],[84,96]],ink,8);
      path([[12,58],[27,82],[72,82],[88,58]],base);box(10,55,80,7,"#888390",3);
    }
    path([[24,y+9],[72,y-1]],"#442d29",10);path([[77,y+8],[32,y-1]],"#8e5637",10);
    path([[35,y+7],[66,y+2]],"#ce8850",3);
    if(burning){
      for(const [at,width,height,phase] of editorFireFlameLayers[o.lampStyle])
        drawEditorFlame(ctx,at,y,width,style.flame*height,time+phase,phase?"#d96738":"#ee783f");
      for(let i=0;i<5;i++){
        const p=(time*(.54+i*.07)+i*.23)%1;
        ctx.save();ctx.globalAlpha*=1-p;disk(32+i*9+Math.sin(p*7+i)*4,y-8-p*style.flame,1.4,"#ffcf74");ctx.restore();
      }
    }
    if(o.lampStyle==="fireCauldron"){
      path([[14,96],[49,8],[85,96]],base,5);path([[51,9],[51,39]],"#aa9b90",3);
      path([[28,48],[34,39],[65,39],[72,48]],"#aaa09d",3);
      path([[24,47],[29,68],[42,75],[60,75],[72,66],[77,47]],ink);
      box(23,43,55,10,base,5);box(34,54,10,10,"#9fadb077",5);
    }
  }
  if(age>=0&&age<2.5&&!burning){
    if(age<.21){
      ctx.save();ctx.globalAlpha*=1-age/.21;
      drawEditorFlame(ctx,x,y,style.flame*.35,style.flame*(.37-age),time,"#c1d9e8");
      for(const dx of [-16,-8,8,16])disk(x+dx*age*4,y-7-age*(38+Math.abs(dx)),2.3,"#b9dbe8");
      ctx.restore();
    }
    for(let i=0;i<6;i++){
      const p=(age-i*.12)/1.77;
      if(p<0||p>=1)continue;
      ctx.save();ctx.globalAlpha*=Math.sin(Math.PI*p)*.52;
      disk(x+Math.sin(p*5+i*.62)*(3+12*p),y-6-p*68,2+11*p,i%2?"#afafb9":"#d4cdd1");
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawEditorLamp(ctx,o,strength,time=0,state=null){
  if(!o.lightBody)return;
  const fire=editorFireStyle(o);
  if(fire){
    if(!state&&o.fireStartsLit===false)strength=0;
    drawEditorFire(ctx,o,strength,time,state,fire);
    return;
  }
  const preset=editorLampCatalog.find(p=>p.id===o.lampStyle)||editorLampCatalog[0];
  if(preset.workshopLampArt){
    const value=editorLightingLevel(o,{...state,value:strength},time,false);
    const image=editorWorkshopLampImage(preset.workshopLampArt);
    if(image.complete&&image.naturalWidth)ctx.drawImage(image,0,0,o.w,o.h);
    const lens=value>.005?editorWorkshopLens(preset.workshopLampArt,o.lightColor):null;
    if(lens){
      const [x,y,w,h]=preset.lampGlass;
      ctx.save();
      ctx.globalCompositeOperation="screen";
      ctx.globalAlpha*=Math.min(1,value*1.25);
      ctx.drawImage(lens,x*o.w,y*o.h,w*o.w,h*o.h);
      ctx.restore();
    }
    return;
  }
  if(preset.lampArt){
    const value=editorLightingLevel(o,{...state,value:strength},time,false);
    const image=editorPaintedLampImage(preset.lampArt,true);
    const glass=value>.005?null:editorPaintedLampImage(preset.lampArt,false);
    if(!image.complete||!image.naturalWidth||glass&&(!glass.complete||!glass.naturalWidth))return;
    ctx.drawImage(image,0,0,o.w,o.h);
    if(glass){
      const [x,y,w,h]=preset.lampGlass;
      ctx.drawImage(glass,x*o.w,y*o.h,w*o.w,h*o.h);
    }
    return;
  }
  const {box,path,disk}=propBrush(ctx);
  const lit=strength>.04?o.lightColor:"#6e7786",body=o.lampColor,ink="#202330";
  ctx.save();ctx.scale(o.w/100,o.h/100);
  const line=(points,width=4)=>{path(points,ink,width+2);path(points,body,width);};
  const mount=preset.lampMount;
  if(["post","twin","floor"].includes(mount)){
    line([[50,96],[50,15]],6);box(35,94,30,6,ink,2);
    if(mount==="twin")line([[18,16],[50,10],[82,16]],4);
  }
  if(mount==="wall"){
    box(2,20,12,60,ink,3);line([[8,38],[38,38],[50,49]],5);
  }
  if(["hang","triple"].includes(mount)){
    box(37,0,26,6,ink,2);line([[50,5],[50,69]],3);
    if(mount==="triple")line([[19,65],[50,76],[81,65]],5);
    if(o.lampStyle==="chainLantern")for(let y=13;y<57;y+=10){
      ctx.beginPath();ctx.ellipse(50,y,3,7,0,0,Math.PI*2);ctx.strokeStyle="#b49e8c";ctx.lineWidth=1.5;ctx.stroke();
    }
  }
  if(mount==="ceiling")box(8,4,84,20,ink,5);
  if(mount==="desk"){line([[30,94],[64,62],[54,25]],5);box(14,91,36,8,ink,3);}
  if(mount==="tripod"){line([[18,97],[50,49],[84,97]],5);line([[51,95],[50,34]],4);}
  if(mount==="carry"){box(22,87,56,10,ink,4);line([[28,48],[30,13],[68,13],[73,49]],4);}
  for(const [fx,fy] of editorLampHeads(o)){
    const x=fx*100,y=fy*100;
    switch(preset.lampHead){
      case "round":
        disk(x,y,16,ink);disk(x,y,12,lit);disk(x-4,y-4,4,"#fff4d690");break;
      case "lantern":
        path([[x-22,y-12],[x,y-27],[x+22,y-12]],ink);
        box(x-17,y-13,34,32,ink,4);box(x-12,y-11,24,24,lit,3);
        line([[x,y-9],[x,y+13]],2);box(x-19,y+15,38,7,body,3);break;
      case "strip":
        box(x-43,y-15,86,30,ink,8);box(x-38,y-4,76,15,lit,5);break;
      case "flood":
        box(x-26,y-15,52,30,ink,5);box(x-20,y-12,40,22,lit,4);
        for(const dx of [-11,0,11])disk(x+dx,y-1,3,"#fff4d690");break;
      case "shade":
        path([[x-13,y-14],[x+13,y-14],[x+29,y+9],[x-29,y+9]],body);
        box(x-27,y+6,54,8,lit,3);break;
      case "cage":
        box(x-23,y-17,46,34,ink,12);box(x-19,y-13,38,26,lit,9);
        for(const dx of [-12,0,12])line([[x+dx,y-13],[x+dx,y+13]],2);break;
      case "alarm":
        box(x-17,y-20,34,36,lit,13);box(x-21,y+12,42,10,ink,3);break;
      default:
        box(x-23,y-17,46,34,ink,5);box(x-17,y-12,34,24,lit,4);
        disk(x-13,y-8,2,"#fff4d6");disk(x+13,y+8,2,"#fff4d6");
    }
  }
  ctx.restore();
}

function editorLampPose(o,runtime){
  const pose=editorLampHostPose(o,runtime);
  if(!runtime||!pose.lampSwing||!pose.lampSwingPeriod)return pose;
  const swing=pose.lampSwing*Math.sin(runtime.time*Math.PI*2/pose.lampSwingPeriod);
  if(!swing)return pose;
  const pivotY=0;
  const pivot=editorWorldPoint(pose,pose.w/2,pivotY);
  const angle=(pose.angle||0)+swing;
  const movedPivot=editorWorldPoint({...pose,angle},pose.w/2,pivotY);
  return {...pose,x:pose.x+pivot.x-movedPivot.x,y:pose.y+pivot.y-movedPivot.y,angle};
}

function editorLampHostPose(o,runtime){
  if(!o.lightHostId||!runtime)return o;
  const host=[...runtime.level.objects,...(runtime.level.blocks??[])].find(entry=>entry.id===o.lightHostId&&entry.enabled&&
    (editorIsBackdrop(entry)||entry.workshop&&o.lightWorkshopAnchorId));
  if(!host)return o;
  const at=runtime.objectAt(host);
  if(o.lightWorkshopAnchorId&&host.workshop&&typeof workshopAnchorPose==="function"){
    const anchor=workshopAnchorPose(at,o.lightWorkshopAnchorId,runtime.time);
    if(anchor)return {...o,x:anchor.x-o.w/2,y:anchor.y-o.h/2,angle:(o.angle||0)+(at.angle||0)-(host.angle||0)+anchor.angle};
  }
  const center=editorLocalPoint(host,{x:o.x+o.w/2,y:o.y+o.h/2});
  const moved=editorWorldPoint(at,center.x,center.y);
  return {...o,x:moved.x-o.w/2,y:moved.y-o.h/2,angle:o.angle+(at.angle-host.angle)};
}

function editorLightingLevel(o,state,time,preview){
  let value=state?state.value: Number(editorSignal(o,time,new Map()));
  if(preview&&state==null&&o.mode==="always")value=Number(!o.inverse);
  if(o.type==="darkZone")return o.darkness/100*(o.darkInvert&&o.mode==="signal"?1-value:value);
  if(editorFireStyle(o)){
    if(state?.fireExtinguishedAt!=null||!(state?.fireLit??(o.fireStartsLit!==false)))return 0;
    value*=editorFireFlicker(time);
  }
  const t=time/o.lightPeriod;
  if(o.lightEffect==="pulse")value*=.72+.28*Math.sin(t*Math.PI*2);
  if(o.lightEffect==="blink")value*=t%1<.57?1:.08;
  if(o.lightEffect==="flicker")value*=.83+.09*Math.sin(t*23)+.08*Math.sin(t*47);
  return value*o.lightPower/100;
}

function editorDarkPath(ctx,o){
  ctx.beginPath();
  if(o.darkShape==="ellipse"){
    ctx.save();const p=editorWorldPoint(o,o.w/2,o.h/2);ctx.translate(p.x,p.y);ctx.rotate(o.angle*Math.PI/180);
    ctx.ellipse(0,0,o.w/2,o.h/2,0,0,Math.PI*2);ctx.restore();return;
  }
  const points=o.darkShape==="polygon"&&o.darkPoints.length>=3?o.darkPoints:[[0,0],[100,0],[100,100],[0,100]];
  points.forEach(([x,y],i)=>{
    const p=editorWorldPoint(o,x*o.w/100,y*o.h/100);
    if(i===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);
  });
  ctx.closePath();
}

function editorLightingOccluders(origin,radius,polygons){
  return polygons.filter(polygon=>{
    const xs=polygon.map(([x])=>x),ys=polygon.map(([,y])=>y);
    return Math.min(...xs)<=origin.x+radius&&Math.max(...xs)>=origin.x-radius&&
      Math.min(...ys)<=origin.y+radius&&Math.max(...ys)>=origin.y-radius;
  });
}
function editorLightingVisiblePolygon(origin,radius,polygons){
  const segments=[],contact=[],angles=Array.from({length:64},(_,i)=>i*Math.PI/32);
  for(const polygon of editorLightingOccluders(origin,radius,polygons)){
    let touches=false;
    polygon.forEach(([x,y],i)=>{
      const [endX,endY]=polygon[(i+1)%polygon.length];
      const px=x-origin.x,py=y-origin.y,sx=endX-x,sy=endY-y;
      const length=sx*sx+sy*sy;
      if(!length)return;
      const t=editorClamp(-(px*sx+py*sy)/length,0,1);
      if(Math.hypot(px+sx*t,py+sy*t)<.00001)touches=true;
      segments.push([px,py,sx,sy]);
      const angle=Math.atan2(py,px);
      if(px||py)angles.push(angle-.0001,angle,angle+.0001);
      if(touches)angles.push(Math.atan2(sy,sx)-.0001,Math.atan2(sy,sx)+.0001,
        Math.atan2(-sy,-sx)-.0001,Math.atan2(-sy,-sx)+.0001);
    });
    if(touches)contact.push(polygon);
    else if(insidePolygon(origin,polygon))return [];
  }
  if(!segments.length)return null;
  const full=Math.PI*2;
  return angles.map(a=>(a+full)%full).sort((a,b)=>a-b).map(angle=>{
    const dx=Math.cos(angle),dy=Math.sin(angle);
    const enters=contact.some(poly=>insidePolygon({x:origin.x+dx*.0001,y:origin.y+dy*.0001},poly));
    let dist=enters?0:radius*1.03;
    for(const [x,y,sx,sy] of segments){
      const cross=dx*sy-dy*sx;
      if(Math.abs(cross)<1e-8)continue;
      const t=(x*sy-y*sx)/cross,u=(x*dy-y*dx)/cross;
      if(t>.00001&&t<dist&&u>=0&&u<=1)dist=t;
    }
    return [origin.x+dx*dist,origin.y+dy*dist];
  });
}
// Cache only ray geometry, never a bitmap or rounded coordinates. Evaluate current
// blockers every draw (doors, moving platforms, breakage, editing, swing, host
// and preview all remain live). The ordered vertices are compared exactly.
function editorLightingSamePolygons(previous,current){
  return previous.length===current.length&&previous.every((p,i)=>{
    const q=current[i];return p.length===q.length&&p.every(([x,y],j)=>Object.is(x,q[j][0])&&Object.is(y,q[j][1]));
  });
}
function editorLightingAperture(o,origin,polygons,previous=null,next=null,key=null){
  if(!o.lightShadows)return [null];
  const extent=Math.min(9,Math.max(1,Math.min(o.w,o.h)*.14))*o.lightSoft/100;
  const nearby=editorLightingOccluders(origin,o.lightRange+extent,polygons);
  if(!nearby.length)return [null];
  const cached=key===null?null:previous?.get(key);
  if(cached&&Object.is(cached.x,origin.x)&&Object.is(cached.y,origin.y)&&Object.is(cached.radius,o.lightRange)&&
    Object.is(cached.extent,extent)&&editorLightingSamePolygons(cached.nearby,nearby)){
    if(next&&next.size<96)next.set(key,cached);return cached.clips;
  }
  let clips;
  if(extent<.75)clips=[editorLightingVisiblePolygon(origin,o.lightRange,nearby)];
  else{
    const offsets=[[0,0],[.8,.3],[-.3,.8],[-.8,-.3],[.3,-.8]];
    clips=offsets.map(([x,y])=>editorLightingVisiblePolygon({x:origin.x+x*extent,y:origin.y+y*extent},o.lightRange+extent,nearby));
  }
  // One generation, bounded size; never retain unbounded geometry for huge maps.
  if(next&&key!==null&&next.size<96&&nearby.reduce((n,p)=>n+p.length,0)<=384)
    next.set(key,{x:origin.x,y:origin.y,radius:o.lightRange,extent,nearby:nearby.map(p=>p.map(([x,y])=>[x,y])),clips});
  return clips;
}

function editorConeFixture(o,fx,fy){
  if(o.lightShape!=="cone"||!o.lightBody||editorFireStyle(o))return null;
  const preset=editorLampCatalog.find(p=>p.id===o.lampStyle);
  if(preset?.lensOutline)return preset.lensOutline.map(([x,y])=>{
    const point=editorWorldPoint(o,x*o.w,y*o.h);
    return [point.x,point.y];
  });
  const head=preset?.lampHead||"lantern";
  const bounds={
    flood:[26,-15,15],strip:[43,-15,15],lantern:[17,-13,19],
    cage:[23,-17,17],alarm:[17,-20,16],flame:[8,-22,5],square:[23,-17,17]
  };
  const [w,top,bottom]=bounds[head]||bounds.square;
  const corners=head==="shade"?[[-13,-14],[13,-14],[29,9],[26,14],[-26,14],[-29,9]]:
    head==="round"?Array.from({length:16},(_,i)=>[16*Math.cos(i*Math.PI/8),16*Math.sin(i*Math.PI/8)]):
    [[-w,top],[w,top],[w,bottom],[-w,bottom]];
  return corners.map(([x,y])=>{
    const p=editorWorldPoint(o,(fx+x/100)*o.w,(fy+y/100)*o.h);
    return [p.x,p.y];
  });
}

function editorLightClipPath(ctx,polygon){
  polygon.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.closePath();
}

// Compiled paths follow the lifetime of the exact immutable clip arrays.
// Keep the original Canvas path on platforms without Path2D support.
const editorLightCompiledClips=new WeakMap();
function editorLightApplyClip(ctx,clip){
  if(typeof Path2D!=="function"){ctx.beginPath();editorLightClipPath(ctx,clip);ctx.clip();return;}
  let path=editorLightCompiledClips.get(clip);
  if(!path){path=new Path2D();editorLightClipPath(path,clip);editorLightCompiledClips.set(clip,path);}
  ctx.clip(path);
}
function editorLightBeam(ctx,o,origin,strength,tone,clip,fixture){
  if(clip?.length===0)return;
  const radius=o.lightRange,shape=o.lightShape;
  const angle=o.lightDirection*Math.PI/180;
  const facing=Math.atan2(Math.sin(angle)*(o.flipY?-1:1),Math.cos(angle)*(o.flipX?-1:1))+o.angle*Math.PI/180;
  const half=o.lightSpread*Math.PI/360;
  ctx.save();
  if(clip){
    editorLightApplyClip(ctx,clip);
  }
  if(fixture){
    // On the darkness mask, the illuminated fixture keeps its own color.
    if(tone==="mask"&&insidePolygon(origin,fixture)){
      ctx.beginPath();
      editorLightClipPath(ctx,fixture);
      ctx.fillStyle="rgba(255,255,255,"+strength+")";
      ctx.fill();
    }
    ctx.beginPath();
    ctx.rect(origin.x-radius,origin.y-radius,2*radius,2*radius);
    editorLightClipPath(ctx,fixture);
    ctx.clip("evenodd");
  }
  ctx.translate(origin.x,origin.y);ctx.rotate(facing);
  if(shape==="ellipse"||shape==="strip")ctx.scale(1,Math.max(.09,o.lightSpread/175)*(shape==="strip"?.46:1));
  const channels=tone==="mask"?"255,255,255":o.lightColor.slice(1).match(/../g).map(x=>parseInt(x,16)).join(",");
  const start=Math.min(.94,1-o.lightSoft/100),fill=ctx.createRadialGradient(0,0,0,0,0,radius);
  fill.addColorStop(0,"rgba("+channels+","+strength+")");fill.addColorStop(start,"rgba("+channels+","+strength*.86+")");
  fill.addColorStop(1,"rgba("+channels+",0)");
  ctx.fillStyle=fill;ctx.beginPath();
  if(shape==="cone"){ctx.moveTo(0,0);ctx.arc(0,0,radius,-half,half);ctx.closePath();}
  else ctx.arc(0,0,radius,0,Math.PI*2);
  ctx.fill();ctx.restore();
}

const editorDarkForegroundTypes=new Set(["block","crumble","crate","gate","keyGate","shadowGate","tree"]);
const editorOpticalSolidTypes=new Set([...editorDarkForegroundTypes,"moving","lift","bridge","oneWay","dropBlock","chest"]);

function editorLightingSolidPieces(level,runtime,types=editorDarkForegroundTypes){
  if(runtime)return runtime.solids(false).filter(({source})=>types.has(source.type));
  return [...level.blocks,...level.objects].filter(o=>o.enabled&&types.has(o.type)&&
    !o.coverageGeometry&&(!o.brushStroke||o.blocksLight===true)&&!(o.type==="tree"&&!o.treeSolid))
    .flatMap(source=>editorBlockPolygons(source.type==="tree"?editorTreeTrunk(source):source).map(polygon=>({source,polygon})));
}
function editorDarkPaint(ctx,o,strength){
  editorDarkPath(ctx,o);ctx.fillStyle=ctx.strokeStyle=o.darkTint;ctx.lineJoin="round";
  if(o.darkFeather)for(let band=4;band>=1;band--){
    ctx.globalAlpha=strength*.085;ctx.lineWidth=o.darkFeather*band/2;ctx.stroke();
  }
  ctx.globalAlpha=strength;ctx.fill();
}
function editorDarkCut(ctx,polygons){
  ctx.save();ctx.globalAlpha=1;ctx.globalCompositeOperation="destination-out";ctx.fillStyle="#000";
  for(const polygon of polygons){
    ctx.beginPath();
    for(const [i,[x,y]] of polygon.entries())i?ctx.lineTo(x,y):ctx.moveTo(x,y);
    ctx.closePath();ctx.fill();
  }
  ctx.restore();
}
function editorLightingLayer(canvas,w,h){
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  const brush=canvas.getContext("2d");
  brush.setTransform(1,0,0,1,0,0);brush.clearRect(0,0,w,h);
  return brush;
}

function drawEditorLighting(ctx,level,view,time,{runtime=null,preview=false,previewFocus=null,previewPatch=null,previewFaded=null}={}){
  const relevant=level.objects.filter(o=>o.enabled&&(o.type==="lamp"||o.type==="darkZone"));
  if(!relevant.length)return;
  const lamps=[],zones=[];
  for(const source of relevant){
    const pose=runtime?.states.has(source.id)?runtime.objectAt(source):source;
    const patched=previewPatch?.id===source.id?{...pose,[previewPatch.key]:previewPatch.value}:pose;
    const o=source.type==="lamp"?editorLampPose(patched,runtime):patched;
    const override=preview?runtime?.lightingOverrides?.get(o.id):undefined;
    const focused=preview&&o.id===previewFocus;
    const state=runtime?.states.get(o.id);
    let strength=focused&&o.type==="darkZone"?o.darkness/100:
      editorLightingLevel(o,focused?{...state,value:1}:override===undefined?state:{...state,value:Number(override)},time,preview);
    if(preview&&o.type==="darkZone"&&previewFaded?.has(o.id))strength*=.2;
    if(strength<=.005)continue;
    const pad=o.type==="lamp"?o.lightRange+Math.hypot(o.lightOffsetX,o.lightOffsetY):o.darkFeather;
    const b=editorObjectBounds(o);
    if(b.x+b.w+pad<view.x||b.x-pad>view.x+view.w||b.y+b.h+pad<view.y||b.y-pad>view.y+view.h)continue;
    (o.type==="lamp"?lamps:zones).push({o,strength});
  }
  if(!zones.length&&!lamps.length)return;
  const cutDark=zones.some(({o})=>o.darkFit!==false);
  const castShadows=lamps.some(({o})=>o.lightShadows);
  const pieces=cutDark||castShadows?editorLightingSolidPieces(level,runtime,editorOpticalSolidTypes):[];
  const blockers=castShadows?pieces.filter(({source})=>source.blocksLight!==false).map(({polygon})=>polygon):[];
  const silhouettes=cutDark?pieces.filter(({source})=>editorDarkForegroundTypes.has(source.type)&&source.blocksDarkness!==false).map(({polygon})=>polygon):[];
  if(cutDark)for(const source of level.objects){
    if(!source.enabled||source.blocksDarkness!==true||!editorIsBackdrop(source))continue;
    silhouettes.push(...editorBlockPolygons(runtime?.states.has(source.id)?runtime.objectAt(source):source));
  }
  let layers=editorLightingBuffer.get(ctx.canvas);
  if(!layers){layers={};editorLightingBuffer.set(ctx.canvas,layers);}
  const previousGeometry=layers.geometry,nextGeometry=new Map();
  const beams=lamps.flatMap(({o,strength})=>editorLampHeads(o).map(([x,y],head)=>{
    const origin=editorWorldPoint(o,x*o.w+o.lightOffsetX,y*o.h+o.lightOffsetY);
    const clips=editorLightingAperture(o,origin,blockers,previousGeometry,nextGeometry,JSON.stringify([o.id,head]));
    return {o,origin,clips,strength,head,fixture:editorConeFixture(o,x,y)};
  }));
  layers.geometry=nextGeometry;
  const scale=Math.min(1,960/Math.max(view.w,view.h));
  const w=Math.max(1,Math.ceil(view.w*scale)),h=Math.max(1,Math.ceil(view.h*scale));
  const world=c=>c.setTransform(w/view.w,0,0,h/view.h,-view.x*w/view.w,-view.y*h/view.h);
  // Reuse a completed penumbra only with exactly the same projection, optical
  // inputs, clipping geometry, and opacity. Moving cameras use the original
  // full-size scratch path. This preserves sampling and compositing semantics.
  const projection=[view.x,view.y,view.w,view.h,w,h];
  const stillProjection=layers.projection?.every((n,i)=>Object.is(n,projection[i]));
  const previousRaster=stillProjection?layers.beamRaster:null,nextRaster=new Map();
  layers.projection=projection;
  let rasterBytes=0;
  const bytes=w*h*4,rasterBudget=12*1024*1024;
  // The full-size source remains unchanged. Restrict only the destination
  // composition to its conservatively padded, nontransparent world bounds.
  // In particular, do not change the source-to-destination sampling grid.
  function compositePenumbra(target,canvas,o,origin,fixture){
    const scaleY=(o.lightShape==="ellipse"||o.lightShape==="strip")?Math.max(.09,o.lightSpread/175)*(o.lightShape==="strip"?.46:1):1;
    const reach=o.lightRange*Math.max(1,scaleY);
    const margin=8*Math.max(view.w/w,view.h/h,1);
    let x0=origin.x-reach-margin,x1=origin.x+reach+margin,y0=origin.y-reach-margin,y1=origin.y+reach+margin;
    if(fixture)for(const [x,y] of fixture){x0=Math.min(x0,x-margin);x1=Math.max(x1,x+margin);y0=Math.min(y0,y-margin);y1=Math.max(y1,y+margin);}
    target.save();target.beginPath();target.rect(x0,y0,x1-x0,y1-y0);target.clip();
    target.drawImage(canvas,view.x,view.y,view.w,view.h);target.restore();
  }
  function paintBeam(target,{o,origin,clips,strength,fixture,head},tone,gain=1){
    if(clips.length===1){editorLightBeam(target,o,origin,strength*gain,tone,clips[0],fixture);return;}
    const cacheKey=JSON.stringify([o.id,head,tone,gain]);
    const old=previousRaster?.get(cacheKey);
    const values=[origin.x,origin.y,strength,o.lightRange,o.lightShape,o.lightDirection,
      o.flipX,o.flipY,o.angle,o.lightSpread,o.lightSoft,o.lightColor];
    const canCache=stillProjection&&rasterBytes+bytes<=rasterBudget&&nextRaster.size<12&&!nextRaster.has(cacheKey);
    const valid=canCache&&old&&old.clips===clips&&old.values.every((v,i)=>Object.is(v,values[i]))&&
      (old.fixture===null?fixture===null:fixture!==null&&editorLightingSamePolygons([old.fixture],[fixture]));
    if(valid){
      rasterBytes+=bytes;nextRaster.set(cacheKey,old);
      compositePenumbra(target,old.canvas,o,origin,fixture);return;
    }
    let canvas;
    if(canCache)canvas=old?.canvas??document.createElement("canvas");
    else{layers.penumbra??=document.createElement("canvas");canvas=layers.penumbra;}
    const penumbra=editorLightingLayer(canvas,w,h);
    penumbra.save();world(penumbra);penumbra.globalCompositeOperation="lighter";
    for(const clip of clips)editorLightBeam(penumbra,o,origin,strength*gain/clips.length,tone,clip,fixture);
    penumbra.restore();
    if(canCache){
      rasterBytes+=bytes;nextRaster.set(cacheKey,{canvas,values,clips,fixture:fixture?.map(([x,y])=>[x,y])??null});
    }
    compositePenumbra(target,canvas,o,origin,fixture);
  }

  if(zones.length){
    layers.surface??=document.createElement("canvas");
    const brush=editorLightingLayer(layers.surface,w,h);
    const mixed=silhouettes.length&&zones.some(({o})=>o.darkFit===false);
    brush.save();world(brush);
    for(const {o,strength} of zones){
      if(mixed&&o.darkFit!==false){
        layers.scratch??=document.createElement("canvas");
        const scratch=editorLightingLayer(layers.scratch,w,h);
        scratch.save();world(scratch);editorDarkPaint(scratch,o,strength);editorDarkCut(scratch,silhouettes);scratch.restore();
        brush.globalAlpha=1;brush.drawImage(layers.scratch,view.x,view.y,view.w,view.h);
      }else editorDarkPaint(brush,o,strength);
    }
    if(!mixed&&silhouettes.length)editorDarkCut(brush,silhouettes);
    brush.globalAlpha=1;brush.globalCompositeOperation="destination-out";
    for(const beam of beams)paintBeam(brush,beam,"mask");
    brush.restore();ctx.drawImage(layers.surface,view.x,view.y,view.w,view.h);
  }
  ctx.save();ctx.globalCompositeOperation="screen";
  for(const beam of beams){
    const glow=beam.o.lightGlow;
    if(!glow)continue;
    if(beam.o.lampStyle==="workshop-light-beacon"){
      paintBeam(ctx,beam,"color",glow/90);
      const near={...beam,o:{...beam.o,lightRange:beam.o.lightRange*.42,lightSoft:85}};
      paintBeam(ctx,near,"color",glow/70);
    }else paintBeam(ctx,beam,"color",glow/160);
  }
  ctx.restore();
  layers.beamRaster=nextRaster;
}

// Camera cues are presentation only. Keep the requested total duration, but
// allocate travel time by distance/zoom instead of a fixed 250 ms snap.
// Remember the last displayed focus so interruption or replacement can return
// smoothly without changing actor movement, the target, or the level.
const editorCameraCueState=new WeakMap();
function editorCameraResult(runtime,focus,viewWidth,viewHeight){
  const cue=runtime.cameraResult,now=runtime.time;
  if(runtime.elementDeath||runtime.won||runtime.lost){editorCameraCueState.delete(runtime);return focus;}
  let prior=editorCameraCueState.get(runtime);
  if(prior&&now<prior.time){editorCameraCueState.delete(runtime);prior=null;}
  const native={x:focus.x,y:focus.y,zoomFactor:1,cameraMix:0};
  const blend=(a,b,p)=>({...focus,x:a.x+(b.x-a.x)*p,y:a.y+(b.y-a.y)*p,
    zoomFactor:a.zoomFactor+(b.zoomFactor-a.zoomFactor)*p,cameraMix:a.cameraMix+(b.cameraMix-a.cameraMix)*p});
  const ease=t=>{t=editorClamp(t,0,1);return t*t*(3-2*t);};
  const travel=(a,b,duration)=>editorClamp(.32+.26*Math.hypot((b.x-a.x)/Math.max(1,viewWidth),(b.y-a.y)/Math.max(1,viewHeight))+.23*Math.abs(Math.log(b.zoomFactor/a.zoomFactor)),.32,Math.max(.32,duration*.43));
  const age=cue?now-cue.start:Infinity;
  if(!cue||age>=cue.duration){
    // Expiration already returns to the player. A removed cue, by contrast,
    // should ease from the actual displayed camera rather than teleport.
    if(cue||!prior){editorCameraCueState.delete(runtime);return focus;}
    if(!prior.returning){
      if(prior.output.cameraMix<=0||now>=prior.cue.start+prior.cue.duration){editorCameraCueState.delete(runtime);return focus;}
      prior={...prior,returning:true,start:now,from:prior.output,duration:travel(prior.output,native,2)};
    }
    const p=ease((now-prior.start)/prior.duration);
    if(p>=1){editorCameraCueState.delete(runtime);return focus;}
    const output=blend(prior.from,native,p);
    editorCameraCueState.set(runtime,{...prior,time:now,output});return output;
  }
  const target=[...runtime.level.objects,...(runtime.level.blocks??[])].find(o=>o.id===cue.id&&o.enabled);
  const area=cue.area;
  if(!target&&!area){editorCameraCueState.delete(runtime);return focus;}
  const o=area??runtime.objectAt(target);
  const fit=area?Math.min(viewWidth/area.w,viewHeight/area.h):1;
  const zoom=editorClamp((cue.zoom??1)*fit,.25,5);
  const destination={x:o.x+o.w/2,y:o.y+o.h/2,zoomFactor:zoom,cameraMix:1};
  const same=prior?.cue===cue&&!prior.returning;
  // A new cue while another is visible starts from the last displayed view.
  const from=same?prior.from:prior?.output.cameraMix>0?prior.output:native;
  const start=same?prior.start:prior?.output.cameraMix>0?now:cue.start;
  const available=Math.max(.01,cue.start+cue.duration-start);
  const outbound=same?prior.outbound:Math.min(available*.44,travel(from,destination,available));
  const inbound=same?prior.inbound:Math.min(available*.44,travel(destination,native,available));
  let output;
  if(now-start<outbound)output=blend(from,destination,ease((now-start)/outbound));
  else if(age>cue.duration-inbound)output=blend(destination,native,ease((age-(cue.duration-inbound))/inbound));
  else output={...focus,...destination};
  editorCameraCueState.set(runtime,{cue,time:now,start,from,outbound,inbound,output});
  return output;
}

function drawEditorTemperatureCue(ctx,runtime,width,height){
  const cue=runtime.cameraResult;
  if(!cue?.temperature||runtime.time>=cue.start+cue.duration||runtime.elementDeath||runtime.won||runtime.lost)return;
  const warm=cue.temperature==="warm";
  const label=warm?"Teplá voda":"Studená voda";
  const x=width*.4,y=height*.64;
  ctx.save();
  ctx.font="750 16px system-ui";
  ctx.textAlign="center";ctx.textBaseline="middle";
  const w=ctx.measureText(label).width+26;
  propBrush(ctx).box(x-w/2,y-15,w,30,"#201a30ee",8);
  ctx.fillStyle=warm?"#ffbb83":"#a6ddff";
  ctx.fillText(label,x,y);
  ctx.restore();
}


function editorLightingExample(){
  return editorNormalizeLevel({
    width:1660,height:570,setting:"factory",start:{x:140,y:438,w:40,h:80},goal:{x:1510,y:438,w:65,h:100},shadow:false,
    blocks:[
      {id:"light-floor",x:0,y:438,w:1660,h:132,material:"ochreCargo"},
      {id:"light-roof",x:530,y:138,w:950,h:44,material:"graphiteCargo"},
      {id:"light-wall",x:1040,y:182,w:36,h:156,material:"graphiteCargo"}
    ],
    objects:[
      {id:"light-dark",type:"darkZone",x:530,y:182,w:950,h:256,darkness:96,darkFeather:14},
      {id:"light-toggle",type:"button",buttonSkin:"rocker",x:285,y:368,w:40,h:55,name:"Vypínač skladu",lookAtResult:true,lookTarget:"light-first"},
      {id:"light-first",type:"lamp",lampStyle:"fluorescent",x:760,y:202,w:92,h:19,mode:"signal",source:"light-toggle",
        lightShape:"cone",lightRange:420,lightSpread:115,lightPower:100,animation:.35},
      {id:"light-second",type:"lamp",lampStyle:"workBell",x:1210,y:182,w:60,h:66,mode:"signal",source:"light-toggle",
        lightShape:"cone",lightRange:340,lightSpread:115,lightPower:100,lightDelay:.65,animation:.45},
      {id:"light-demo-key",type:"key",x:1270,y:400,w:28,h:29,required:true}
    ]
  });
}
