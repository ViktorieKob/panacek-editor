"use strict";

const editorZoneColors={
  water:["#184b8cb0","#83c9ff"],lava:["#ac3626d9","#ffbd60"],
  wind:["#708bd227","#b0cbff"],updraft:["#6e54bb35","#c9adff"],
  slime:["#8646a2b3","#eba6f9"],light:["#f5c35f50","#ffdf98"]
};

const editorPuzzleProps=new Set(["crate","socket","cable","cableInput","hint","oneWay","vine","snowGlobe","mossGrip","battery"]);

function drawEditorPlug(ctx,x,y,angle=0,scale=1,colorId="",inserted=false,material,tint){
  const {box,path}=propBrush(ctx);
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(scale,scale);
  if(inserted)box(-9,-2.5,6,5,"#26243a",1.5);
  const cableColor=tint||editorCableColor(colorId)[2];
  const shell=editorPropMaterial("cable",material);
  if(shell){
    drawEditorMaterialPanel(ctx,{},shell,-5,-4,9,8,2);
    box(-1,-3.3,2.4,6.6,cableColor,1);
  }else box(-5,-4,9,8,cableColor,2);
  path([[-4,-3],[2,-3]],"#ffffff99",1);
  if(!inserted){
    path([[4,-2],[7,-2]],"#f9dba1",1.3);
    path([[4,2],[7,2]],"#f9dba1",1.3);
  }
  ctx.restore();
}

function editorCableHand(actor,pose,start,useRenderPosition=false){
  const scaleX=1.9*start.w/40,scaleY=1.9*start.h/80;
  const facing=actor.facing||1,baseY=useRenderPosition?(actor.renderY??actor.y):actor.y;
  const hand=actor.climbing?avatarClimbLimbs(actor.climbStride||0)[1].arm[2]:
    actor.crouch?[17,-4]:avatarReachArm(pose?.reach||[10,-14])[2];
  return {x:actor.x+hand[0]*(actor.climbing?1:facing)*scaleX,y:baseY+hand[1]*scaleY};
}

function drawEditorCables(ctx,runtime,opacity=()=>1){
  function draw(from,to,connected,slack,colorId,first,last,material,tint){
    const dx=to.x-from.x,dy=to.y-from.y;
    const sag=Math.min(36,Math.max(0,slack)*.14);
    ctx.save();ctx.lineCap="round";
    ctx.beginPath();ctx.moveTo(from.x,from.y);
    ctx.quadraticCurveTo(from.x+dx*.5,from.y+dy*.5+sag,to.x,to.y);
    ctx.lineWidth=7;ctx.strokeStyle="#171629";ctx.stroke();
    ctx.lineWidth=4;ctx.strokeStyle=tint||editorCableColor(colorId)[2];ctx.stroke();
    if(connected){
      ctx.lineWidth=1.5;ctx.strokeStyle="#dbffbf";ctx.setLineDash([6,20]);ctx.lineDashOffset=-runtime.time*55;ctx.stroke();
    }
    ctx.restore();
    if(first)drawEditorPlug(ctx,from.x,from.y,Math.atan2(-dy,-dx),1,colorId,true,material,tint);
    if(connected&&last)drawEditorPlug(ctx,to.x,to.y,Math.atan2(dy,dx),1,colorId,true,material,tint);
  }
  function drawRoute(points,connected,cable){
    const slack=cable.route?0:cable.length-editorCableDistance(points);
    for(let i=1;i<points.length;i++){
      draw(points[i-1],points[i],connected,slack,cable.cableColor,i===1,i===points.length-1,cable.propMaterial,cable.toolArt&&typeof rewardColor==="function"?rewardColor({...cable,type:"cable"}):null);
    }
  }
  const visible=id=>{
    const object=runtime.level.objects.find(entry=>entry.id===id);
    return object?opacity(object):1;
  };
  for(const input of runtime.level.objects){
    if(!input.enabled)continue;
    if(installedWire(input)){
      const a=runtime.level.objects.find(x=>x.id===input.cableSourceId),b=runtime.level.objects.find(x=>x.id===input.cableInputId);
      const st=runtime.states.get(input.id);
      if(!a||!b||!st||runtime.cable?.item===input.id||runtime.spentPower.has(input.id))continue;
      const start=editorCablePort(runtime.objectAt(a)),end=editorCablePort(runtime.objectAt(b)),joint=editorCablePort(runtime.objectAt(input));
      const broken=st.frayed||st.cut||input.wireMode==="damaged"&&!st.repaired;
      const route=input.cableRoute||[];
      const line={...input,route,length:input.cableLength};
      editorPaintOpacity(ctx,opacity(input),()=>{
        if(input.wireMode==="loose")drawRoute([start,joint],false,line);
        else if(broken){
          drawRoute([start,...route,{x:joint.x-8,y:joint.y}],false,line);
          drawRoute([end,{x:joint.x+8,y:joint.y}],false,line);
        }else drawRoute([start,...route,end],st.live,line);
        if(input.wireMode!=="fixed"&&!(input.wireMode==="damaged"&&st.repaired)){
          ctx.save();ctx.fillStyle=broken?"#fa6960":"#ffd670";ctx.beginPath();ctx.arc(joint.x,joint.y,8,0,Math.PI*2);ctx.fill();ctx.restore();
        }
      });
      continue;
    }
    const cable=runtime.states.get(input.id)?.cableLink;
    if(input.type==="cableInput"&&Array.isArray(input.patchTrace)&&input.patchTrace.length){
      editorPaintOpacity(ctx,opacity(input),()=>{
        const start=editorCablePort(runtime.objectAt(input));
        const points=[start,...input.patchTrace.filter(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y))];
        const {path}=propBrush(ctx);
        const route=points.map(({x,y})=>[x,y]);
        ctx.save();ctx.lineJoin="round";
        path(route,"#17242b",8);path(route,"#526673",4);
        if(cable){
          ctx.setLineDash([6,14]);ctx.lineDashOffset=-runtime.time*65;
          path(route,"#a8e8ff",2.5);
        }
        ctx.restore();
      });
    }
    if(!cable)continue;
    editorPaintOpacity(ctx,Math.min(opacity(input),visible(cable.source),visible(cable.item)),()=>{
      const source=runtime.level.objects.find(object=>object.id===cable.source);
      const start=editorCablePort(runtime.objectAt(source)),end=editorCablePort(runtime.objectAt(input));
      drawRoute([start,...(cable.route||[]),end],runtime.signals.get(source.id)!==false,cable);
    });
  }
  const cable=runtime.cable;
  if(!cable)return;
  editorPaintOpacity(ctx,Math.min(visible(cable.source),visible(cable.item)),()=>{
    const source=runtime.level.objects.find(object=>object.id===cable.source);
    const carrier=runtime.actors[cable.carrier];
    const pose=cable.carrier===runtime.controlled?runtime.currentPose():carrier.pose;
    const start=editorCablePort(runtime.objectAt(source)),
      visualHand=carrier===runtime.actor&&typeof EditorPuppetV82!=="undefined"&&EditorPuppetV82.utilityCableHand?.(runtime,carrier,editorPuppetFrame(runtime,carrier).puppetPose),
      hand=visualHand||editorCableHand(carrier,pose,runtime.level.start,true);
    drawRoute([start,hand],false,cable);
    if(carrier.crouch||carrier.climbing)drawEditorPlug(ctx,hand.x,hand.y,0,.8,cable.cableColor,false,cable.propMaterial,cable.toolArt&&typeof rewardColor==="function"?rewardColor({...cable,type:"cable"}):null);
  });
}

function drawEditorPowerPortHousing(ctx,o,material,accent){
  const {box,disk}=propBrush(ctx);
  const palette=editorMaterialPalette(ctx,material);
  const unit=Math.min(o.w,o.h),rim=Math.min(5,unit*.11);
  drawEditorMaterialPanel(ctx,o,material,1,1,o.w-2,o.h-2,rim);
  box(1,o.h*.65,rim,o.h*.23,palette.line,rim*.25);
  box(o.w-rim-1,o.h*.65,rim,o.h*.23,palette.line,rim*.25);
  for(const x of [o.w*.15,o.w*.85])disk(x,o.h*.14,unit*.042,accent||palette.light);
}

function drawEditorGroundLine(ctx,color,highlight,weight){
  const {path}=propBrush(ctx);
  const points=[[4,17],[10,15],[17,17],[23,18],[31,14],[38,14],[43,17]];
  path(points,"#17242b",weight+2);
  path(points,color,weight);
  path(points.map(([x,y])=>[x,y-.65]),highlight,1);
}

function drawEditorHoseTube(ctx,trace,width=5.5){
  ctx.save();
  ctx.lineCap="round";ctx.lineJoin="round";
  ctx.beginPath();trace(ctx);
  ctx.strokeStyle="#162b23";ctx.lineWidth=width+1.6;ctx.stroke();
  ctx.strokeStyle="#397948";ctx.lineWidth=width;ctx.stroke();
  ctx.translate(-.55,-.75);
  ctx.beginPath();trace(ctx);
  ctx.strokeStyle="#8ac69a";ctx.lineWidth=width*.33;ctx.stroke();
  ctx.restore();
}

function drawEditorHoseNozzle(ctx,o,material,x,y,angle=0){
  const {box,path}=propBrush(ctx);
  const trim=editorMaterialPalette(ctx,material);
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  const cone=[[3,-4.5],[16,-2.5],[18,-1.7],[18,1.7],[16,2.5],[3,4.5]];
  path(cone,trim?.line??"#25313a",1.15);
  ctx.save();editorOutlinePath(ctx,[cone]);ctx.clip();
  ctx.fillStyle=trim?.base??"#75848e";ctx.fillRect(3,-5,15,10);
  if(trim)editorFillAtlasMaterial(ctx,material,3,-5,18,5);
  path([[4,-3.3],[15,-1.6]],trim?.light??"#d5e0dc",1.2);
  ctx.restore();
  box(0,-5,5,10,o.toolArt&&typeof rewardColor==="function"?rewardColor(o):"#273c38",1);
  path([[1.2,-4],[1.2,4],[3.3,4]],"#a0bcb2",1);
  box(17,-2.9,3,5.8,trim?.line??"#283636",1);
  ctx.restore();
}

function drawEditorHoseCoupling(ctx,x,y,angle){
  const {box,path}=propBrush(ctx);
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  box(-2,-3.6,7,7.2,"#293a35",1);
  box(2,-3,3,6,"#b2a57a",1);
  path([[-.8,-2.5],[-.8,2.5]],"#739283",1);
  ctx.restore();
}

function drawEditorGroundHose(ctx,o,material){
  drawEditorHoseTube(ctx,c=>{
    c.moveTo(41,28);c.bezierCurveTo(56,29,60,27,64,18);
  },5);
  drawEditorHoseCoupling(ctx,64,18,-1.05);
  for(const [y,width] of [[28,18],[23,17.4],[18,16.8],[13,16]]){
    drawEditorHoseTube(ctx,c=>c.ellipse(37,y,width,3.8,0,0,Math.PI*2),4.6);
  }
  drawEditorHoseTube(ctx,c=>{
    c.moveTo(22,17);c.bezierCurveTo(15,18,16,24,16,27);
  },4.7);
  drawEditorHoseNozzle(ctx,o,material,22,29,Math.PI-.08);
}

function drawEditorWallHose(ctx,o,material){
  const {box,disk,path}=propBrush(ctx);
  box(18,1,18,8,"#233236",2);
  for(const x of [22,32])disk(x,4.7,1.2,"#aabdb7");
  drawEditorHoseTube(ctx,c=>{
    c.moveTo(32,14);c.bezierCurveTo(53,21,49,39,48,46);
  },4.6);
  drawEditorHoseCoupling(ctx,48,46,1.7);
  for(const [x,y,rx,ry] of [[26,25,16,17],[28,25,13,16],[29,24,10.5,14]]){
    drawEditorHoseTube(ctx,c=>c.ellipse(x,y,rx,ry,-.13,0,Math.PI*2),4.4);
  }
  drawEditorHoseTube(ctx,c=>{
    c.moveTo(12,32);c.bezierCurveTo(12,40,9,38,10,43);
  },4.7);
  drawEditorHoseNozzle(ctx,o,material,10,43,-.65);
  for(const x of [21,33]){
    const hook=[[x,5],[x-1,12],[x-1,18],[x+2,20]];
    path(hook,"#253536",3.3);path(hook,"#91a7a5",1.35);
  }
}

function drawEditorHose(ctx,o,state){
  const extended=Boolean(state.hosePose),ground=o.lineView==="ground";
  const width=extended?64:ground?72:54,height=extended?24:ground?36:55;
  const scale=Math.min(o.w/width,o.h/height);
  const x=extended?o.w-width*scale:(o.w-width*scale)/2;
  const y=ground&&!extended?o.h-height*scale:(o.h-height*scale)/2;
  const material=editorPropMaterial(o.type,o.propMaterial);
  if(extended&&x>0){
    drawEditorHoseTube(ctx,c=>{c.moveTo(0,o.h/2);c.lineTo(x+2*scale,o.h/2);},4.6*scale);
  }
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
  if(extended){
    drawEditorHoseTube(ctx,c=>{c.moveTo(0,12);c.bezierCurveTo(16,12,22,16,32,14);c.quadraticCurveTo(39,12,46,12);});
    drawEditorHoseNozzle(ctx,o,material,44,12);
  }else if(ground)drawEditorGroundHose(ctx,o,material);
  else drawEditorWallHose(ctx,o,material);
  ctx.restore();
}

function drawEditorSignMark(ctx,o,x,y,size,color){
  ctx.fillStyle=o.signWarning?"#ff5861":color;
  ctx.textAlign="center";ctx.textBaseline="middle";
  ctx.font="700 "+size+"px system-ui";
  const mark=o.signWarning?"!":"?";
  if(o.flipX||o.flipY){
    ctx.save();ctx.translate(x,y);ctx.scale(o.flipX?-1:1,o.flipY?-1:1);
    ctx.fillText(mark,0,0);ctx.restore();
  }else ctx.fillText(mark,x,y);
}

function drawEditorMountedSign(ctx,o,reading,style,material){
  const {box,disk,path,glow}=propBrush(ctx);
  const w=o.w,h=o.h,bracket=style==="bracket",hanging=style!=="wall";
  const top=hanging?h*.35:h*.08,plateHeight=h*(hanging?.6:.84);
  const side=w*(bracket?.2:.06),faceWidth=w*(bracket?.76:.88),x=side+faceWidth/2;
  const radius=Math.min(w,h)*.11,trim=hanging?"#9e7654":"#b58f5e";
  if(bracket){
    const mount=w*.09,armY=h*.09,stroke=Math.max(2,Math.min(w,h)*.08);
    box(w*.022,h*.025,w*.122,h*.32,"#403747",radius*.4);
    path([[mount,h*.29],[w*.32,armY],[w*.94,armY]],"#30283c",stroke+2);
    path([[mount,h*.29],[w*.32,armY]],"#7e7082",stroke*.5);
    path([[mount,armY],[w*.94,armY]],"#a89aa9",stroke);
    disk(w*.94,armY,stroke*.6,"#d4ad7e");
    for(const pegY of [h*.06,h*.30])disk(mount,pegY,stroke*.31,"#dbbb99");
  }
  if(hanging){
    for(const peg of [side+faceWidth*.22,side+faceWidth*.78]){
      path([[peg,h*.085],[peg,top+h*.03]],"#58485a",Math.max(1,w*.052));
      for(let i=0;i<3;i++){
        const y=h*(.12+i*.092),r=Math.max(1,Math.min(w,h)*.039);
        disk(peg,y,r+1,"#bcaab9");disk(peg,y,r*.54,"#514151");
      }
      if(!bracket)disk(peg,h*.06,Math.max(1,w*.045),"#dec6b6");
    }
  }
  if(reading)glow(x,top+plateHeight/2,Math.max(w,h)*.68,"#ffe2a36e");
  if(material)drawEditorMaterialPanel(ctx,o,material,side,top,faceWidth,plateHeight,radius);
  else{
    box(side,top,faceWidth,plateHeight,"#292137",radius);
    box(side+faceWidth*.04,top+plateHeight*.08,faceWidth*.92,plateHeight*.84,trim,radius*.7);
  }
  box(side+faceWidth*.10,top+plateHeight*.18,faceWidth*.8,plateHeight*.64,hanging?"#432d39":"#354153",radius*.52);
  for(const peg of [side+faceWidth*.072,side+faceWidth*.928])
    disk(peg,top+plateHeight*.5,Math.min(w,h)*.036,"#ffe0a3");
  drawEditorSignMark(ctx,o,x,top+plateHeight*.53,Math.min(faceWidth*.43,plateHeight*.63),reading?"#fff1c1":"#e7d2a7");
}

function drawEditorPuzzleProp(ctx,o,state,time){
  const {box,path,disk,glow}=propBrush(ctx);
  const palette=editorMaterials[o.theme]||editorMaterials.wood;
  const x=o.w/2,y=o.h/2,mark=o.cableColor?editorCableColor(o.cableColor)[2]:null;
  switch(o.type){
    case "hint":{
      const material=editorPropMaterial(o.type,o.propMaterial);
      const style=editorSignStyle(o.signStyle);
      if(editorDrawPaintedProp(ctx,o,0,0,o.w,o.h,{fit:false})){
        const markY={post:.27,wall:.48,hanging:.63,bracket:.64}[style]??.5;
        if(state.reading)glow(x,o.h*markY,o.w*.8,"#ffe2a34e");
        drawEditorSignMark(ctx,o,x,o.h*markY,Math.min(o.w*.34,o.h*.27),"#fff0bd");
        break;
      }
      if(style!=="post"){drawEditorMountedSign(ctx,o,state.reading,style,material);break;}
      if(state.reading)glow(x,o.h*.29,o.w*1.35,"#ffe2a36e");
      if(material){
        drawEditorMaterialPanel(ctx,o,material,x-o.w*.08,o.h*.43,o.w*.16,o.h*.57,2);
        drawEditorMaterialPanel(ctx,o,material,1,1,o.w-2,o.h*.56,4);
        disk(x,o.h*.29,Math.min(o.w*.27,o.h*.23),editorMaterialPalette(ctx,material).line);
      }else{
        box(x-2,o.h*.43,4,o.h*.57,palette.line,1);
        box(1,1,o.w-2,o.h*.56,palette.line,4);
        box(3,3,o.w-6,o.h*.56-4,palette.base,3);
      }
      drawEditorSignMark(ctx,o,x,o.h*.29,Math.min(o.w*.65,o.h*.4),"#fff0bd");
      break;
    }
    case "crate":
      box(1,1,o.w-2,o.h-2,palette.line,4);
      box(4,4,o.w-8,o.h-8,palette.base,3);
      editorFillAtlasMaterial(ctx,o.theme==="waterworks"||o.theme==="waterworksWood"?"walnut":"wood",4,4,o.w-4,o.h-4);
      path([[5,5],[o.w-5,o.h-5]],palette.light,5);
      path([[o.w-5,5],[5,o.h-5]],palette.light,5);
      for(const px of [5,o.w-5])for(const py of [5,o.h-5])disk(px,py,2,palette.line);
      if(o.cargoStencil==="down"){
        box(x-11,y-11,22,22,"#312c29",3);
        path([[x,y-6],[x,y+5]],"#edd197",2);
        path([[x-5,y+1],[x,y+6],[x+5,y+1]],"#edd197",2);
      }
      break;
    case "socket":{
      const color=o.powerItem==="shard"?"#d3a6ff":"#ffd387";
      const material=editorPropMaterial(o.type,o.propMaterial);
      if(material)drawEditorPowerPortHousing(ctx,o,material,mark);
      if(o.socketMode==="cable"){
        if(!material){
          box(2,2,o.w-4,o.h-4,palette.light,5);
          box(5,5,o.w-10,o.h-10,palette.base,4);
        }
        disk(x,o.h*.43,Math.min(x,y)*.53,mark||"#725b3f");
        disk(x,o.h*.43,Math.min(x,y)*.40,"#242234");
        for(const dy of [-3,3])disk(x,o.h*.43+dy,1.35,"#e4c384");
        box(x-o.w*.19,o.h*.77,o.w*.38,4,state.toggled||state.pressed?color:"#716376",2);
        if(state.toggled&&time-state.usedAt<.3)glow(x,o.h*.43,o.w,"#ffe7a76b");
        break;
      }
      if(!material)box(2,2,o.w-4,o.h-4,mark||palette.light,5);
      box(o.w*.23,o.h*.2,o.w*.54,o.h*.54,state.pressed?color:"#302438",4);
      if(state.pressed)glow(x,y,o.w,color+"66");
      for(const dx of [-.11,.11])box(x+o.w*dx-1,y-o.h*.1,3,o.h*.17,"#302438",1);
      break;
    }
    case "cableInput":{
      const material=editorPropMaterial(o.type,o.propMaterial);
      if(material)drawEditorPowerPortHousing(ctx,o,material,mark);
      else{
        box(2,2,o.w-4,o.h-4,mark||palette.light,5);
        box(5,5,o.w-10,o.h-10,palette.base,4);
      }
      const portY=o.h*.43;
      box(x-o.w*.23,portY-o.h*.12,o.w*.46,o.h*.24,"#141d2a",4);
      for(const dy of [-3,3])disk(x,portY+dy,1.4,"#a5e3d3");
      box(x-o.w*.20,o.h*.77,o.w*.40,4,state.toggled||state.pressed?"#8bffc6":"#576774",2);
      if(state.toggled&&time-state.usedAt<.45)glow(x,portY,o.w,"#8fffc887");
      break;
    }
    case "cable":{
      if(o.lineView==="ground"){
        const scale=Math.min(o.w/64,o.h/24);
        ctx.save();ctx.translate((o.w-64*scale)/2,(o.h-24*scale)/2);ctx.scale(scale,scale);
        drawEditorGroundLine(ctx,editorCableColor(o.cableColor)[2],"#e6eced90",3);
        drawEditorPlug(ctx,47,17,-.1,1.55,o.cableColor,false,o.propMaterial);
        ctx.restore();break;
      }
      for(const ratio of [.34,.26,.18]){
        ctx.beginPath();ctx.ellipse(x,y,o.w*ratio,o.h*ratio,0,0,Math.PI*2);
        ctx.strokeStyle=editorCableColor(o.cableColor)[2];ctx.lineWidth=2;ctx.stroke();
      }
      drawEditorPlug(ctx,o.w*.68,y-o.h*.26,-.45,Math.min(o.w,o.h)/35,o.cableColor,false,o.propMaterial);
      break;
    }
    case "battery":{
      const material=editorPropMaterial(o.type,o.propMaterial);
      box(o.w*.34,1,o.w*.32,o.h*.15,"#ffe4a3",2);
      if(material){
        drawEditorMaterialPanel(ctx,o,material,o.w*.14,o.h*.13,o.w*.72,o.h*.84,4);
        disk(x,y,Math.min(o.w,o.h)*.22,"#302337");
        path([[x+2,o.h*.30],[x-5,y+2],[x,y+2],[x-2,o.h*.73],[x+6,y-1],[x+1,y-1]],"#ffe4a3");
      }else{
        box(o.w*.14,o.h*.13,o.w*.72,o.h*.84,"#e8ac65",4);
        path([[x+2,o.h*.28],[x-5,y+2],[x,y+2],[x-2,o.h*.84],[x+6,y-1],[x+1,y-1]],"#573a44");
      }
      break;
    }
    case "oneWay":{
      box(0,0,o.w,o.h,palette.base,4);
      path([[2,2],[o.w-2,2]],"#f9d895",2);
      const dir=o.boardDirection==="left"?-1:1;
      for(let px=13;px<o.w-8;px+=24)path([[px-dir*4,y-4],[px+dir*4,y],[px-dir*4,y+4]],"#f9d895",2);
      break;
    }
    case "vine":{
      if(editorDrawHazardStrip(ctx,o,"thorn-vine",0,0,o.w,o.h))break;
      if(editorDrawPaintedProp(ctx,o,0,0,o.w,o.h,{fit:false}))break;
      const count=Math.max(2,Math.ceil(o.w/13));
      const stem=Array.from({length:count+1},(_,i)=>[i*o.w/count,o.h*(.57+Math.sin(i*.9)*.21)]);
      const surface=editorMaterialPalette(ctx,editorPropMaterial(o.type,o.propMaterial));
      if(surface)path(stem,surface.line,7);
      path(stem,surface?.base??palette.base,4);
      for(const [i,[px,py]] of stem.entries()){
        if(i===0||i===count)continue;
        const dir=i%2?1:-1;
        path([[px-4,py],[px+2,py+o.h*.26*dir],[px+5,py]],surface?.light??palette.light);
      }
      break;
    }
    case "snowGlobe":{
      const radius=Math.min(o.w,o.h)*.39,cy=o.h*.44;
      glow(x,cy,radius*1.35,"#c9b9ff40");
      disk(x,cy,radius,"#75649c");disk(x,cy,radius*.91,"#423b69");
      path([[x-radius*.74,cy+radius*.48],[x-radius*.26,cy-radius*.22],[x+radius*.13,cy+radius*.39],[x+radius*.44,cy-radius*.15],[x+radius*.75,cy+radius*.48]],"#cbc6f5");
      for(let i=0;i<5;i++)disk(x+Math.sin(i*2)*radius*.68,cy-radius*.64+(i*4+time*5)%Math.max(3,radius),1,"#e9e4ff");
      const material=editorPropMaterial(o.type,o.propMaterial);
      if(material){
        drawEditorMaterialPanel(ctx,o,material,o.w*.12,o.h*.78,o.w*.76,o.h*.21,4);
        const trim=editorMaterialPalette(ctx,material);
        box(o.w*.17,o.h*.81,o.w*.66,o.h*.031,trim.light,1);
        for(const screw of [o.w*.24,o.w*.76])disk(screw,o.h*.91,Math.min(2,o.h*.035),trim.line);
      }else box(o.w*.14,o.h*.79,o.w*.72,o.h*.2,palette.light,4);
      break;
    }
    case "mossGrip": {
      const material=editorPropMaterial(o.type,o.propMaterial);
      box(0,0,o.w,o.h,"#566333bb",4);
      if(o.motionArt){
        const im=motionImage(o);
        if(im?.naturalWidth){
          ctx.save();ctx.globalAlpha*=.68;ctx.beginPath();ctx.rect(0,0,o.w,o.h);ctx.clip();
          const len=o.h*im.naturalWidth/im.naturalHeight;
          for(let offset=0;offset<o.w;offset+=len)ctx.drawImage(im,offset,0,len,o.h);
          ctx.restore();
        }
      }
      drawEditorZoneTexture(ctx,o,material||"moss",0,(material||o.motionArt) ? .4 : .9);
      ctx.save();ctx.beginPath();ctx.rect(0,0,o.w,o.h);ctx.clip();
      const tuft=o.motionArt?motionColor(o):"#96ad50";
      if(!material&&!o.motionArt)box(0,0,o.w,o.h,"#53742591",3);
      for(let px=1;px<o.w;px+=4){
        const y=2.7+Math.sin(px*.51)*1.25;
        disk(px,y+1,3.2,"#40552691");disk(px,y,2.4,tuft);
        disk(px-.5,y-.6,.85,"#e1ef86a8");
      }
      ctx.restore();
      break;
    }
  }
}

function drawEditorFan(ctx,o,active,time){
  const {disk,path,box}=propBrush(ctx);
  const [dx,dy]=editorFlowVector(o);
  const along=dx?o.w:o.h,across=dx?o.h:o.w;
  const half=Math.min(32,across*.47);
  const depth=Math.min(12,along*.6,half*.55);
  const x=o.w/2-dx*along/2,y=o.h/2-dy*along/2;
  ctx.save();
  // Draw a floor-mounted unit at the source edge, then face it into the flow.
  ctx.translate(x,y);
  ctx.rotate(Math.atan2(dx,-dy));

  box(-half,-depth*.34,half*2,depth*.34,"#242b3c",depth*.14);
  const material=editorPropMaterial(o.type,o.propMaterial);
  if(material)drawEditorMaterialPanel(ctx,o,material,-half*.89,-depth,half*1.78,depth*.79,depth*.22);
  else box(-half*.89,-depth,half*1.78,depth*.79,"#516779",depth*.22);
  box(-half*.73,-depth*.92,half*1.46,depth*.36,"#202a3a",depth*.12);
  for(let i=-3;i<=3;i++){
    const slot=i*half*.185;
    path([[slot-half*.038,-depth*.65],[slot+half*.038,-depth*.85]],
      active?"#bbdbe5":"#8195a5",depth*.095);
  }
  path([[-half*.81,-depth*.43],[half*.81,-depth*.43]],"#90adbd",depth*.09);
  for(const side of [-1,1])disk(side*half*.84,-depth*.18,depth*.085,"#a4bfce");
  const lamp=active?(Math.sin(time*8)>0?"#a8edbd":"#79bf96"):"#c4818d";
  disk(half*.68,-depth*.28,depth*.12,lamp);
  ctx.restore();
}

function drawEditorZoneTexture(ctx,o,material,top,opacity){
  if(!material||top>=o.h)return;
  ctx.save();
  ctx.globalAlpha*=opacity;
  ctx.beginPath();ctx.roundRect(0,top,o.w,o.h-top,Math.min(3,o.w/2,(o.h-top)/2));ctx.clip();
  ctx.fillStyle=editorMaterialPalette(ctx,material).base;
  ctx.fillRect(0,top,o.w,o.h-top);
  editorPaintMaterial(ctx,o,material,[0,top,o.w,o.h]);
  ctx.restore();
}

function drawEditorWaterSurface(ctx,w,h,top,time,warm=false,zone=null){
  if(top>=h)return;
  const {box,path,glow}=propBrush(ctx);
  box(0,top,w,h-top,warm?"#ed94666a":"#44bce46b");
  if(zone)drawEditorZoneTexture(ctx,zone,editorPropMaterial(zone.type,zone.propMaterial),top,.22);
  const count=Math.min(32,Math.max(3,Math.ceil(w/12)));
  const wave=Array.from({length:count},(_,i)=>[w*i/(count-1),
    top+Math.min(3,(h-top)*.25)*(.5+.5*Math.sin(i*.75-time*5))]);
  path(wave,warm?"#ffd2a2":"#a8eeff",1.8);
  if(warm){
    ctx.save();
    const vents=Math.min(14,Math.max(1,Math.floor(w/24)));
    for(let i=0;i<vents;i++){
      const phase=(time*.65+i*.37)%1;
      ctx.globalAlpha=Math.sin(phase*Math.PI)*.66;
      glow((i+.5)*w/vents+Math.sin(phase*6+i)*4,top-5-phase*28,9+phase*6,"#fff0debd");
    }
    ctx.restore();
  }
}

function drawEditorWaterPart(ctx,o,state,time,editing){
  if((pipeFeed(o)||pipeKind(o))&&paintPipeLook(ctx,o,state,time,editing))return;
  if((pipeFeed(o)||pipeKind(o))&&copperReady())return copperPart(ctx,o,state,time,editing);
  if(pipeFeed(o)){drawPipeFeed(ctx,o,state,time,editing);return;}
  if(pipeKind(o)){drawPipePiece(ctx,o,state,time,editing);return;}
  const {box,disk,path}=propBrush(ctx);
  const material=editorPropMaterial(o.type,o.propMaterial);
  const surface=editorMaterialPalette(ctx,material);
  if(o.type==="waterTank"){
    const fill=editorClamp((state.fill??o.initialFill)/100,0,1);
    drawEditorWaterSurface(ctx,o.w,o.h,o.h*(1-fill),time,state.warm??o.waterTemperature==="warm");
    const foam=state.warm?"#ffd2a2":"#a8eeff";
    const edge=state.pressed?"#8ce9a8":"#7896ad";
    if(o.showTankFrame){
      if(paintPipeLook(ctx,o,state,time,editing)){}else if(o.assetStyle?.startsWith("aqua-")){
        const r=Math.min(11,o.w*.12,o.h*.15),line=[[r/2,1],[r/2,o.h-r/2],[o.w-r/2,o.h-r/2],[o.w-r/2,1]];
        path(line,"#382335",r);path(line,"#a15732",r*.8);path(line,"#edac61",r*.35);
        for(const x of [r/2,o.w-r/2])for(let y=r;y<o.h;y+=36){disk(x,y,r*.33,"#643d32");disk(x,y-1,r*.22,"#ffe5a0");}
        const mark=o.h*(1-o.fillThreshold/100);
        path([[0,mark],[r*1.7,mark]],state.pressed?"#4cffbb":"#ffce62",3);
      }else if(surface){
        const rim=Math.min(9,o.h*.15,o.w*.15);
        drawEditorMaterialPanel(ctx,o,material,0,0,rim,o.h,rim*.25);
        drawEditorMaterialPanel(ctx,o,material,o.w-rim,0,rim,o.h,rim*.25);
        drawEditorMaterialPanel(ctx,o,material,rim,o.h-rim,o.w-2*rim,rim,rim*.22);
        for(const x of [rim/2,o.w-rim/2]){
          disk(x,rim,rim*.22,state.pressed?edge:surface.line);
          disk(x,o.h-rim/2,rim*.2,surface.light);
        }
      }else path([[1,4],[1,o.h-1],[o.w-1,o.h-1],[o.w-1,4]],edge,2);
    }
    if(editing||o.showTankFrame){
      const size=Math.min(10,o.h*.4);
      box(o.w-size-3,3,size,Math.max(1,o.h-6),"#273851aa",2);
      if(fill>0)box(o.w-size-2,3+(o.h-6)*(1-fill),Math.max(1,size-2),Math.max(1,(o.h-6)*fill),foam,2);
    }
    return;
  }
  if(o.type==="waterHose"){drawEditorHose(ctx,o,state);return;}
  ctx.scale(o.w/60,o.h/40);
  if(o.type==="waterTap"){
    const warm=state.warm??(o.waterTemperature==="warm"),open=state.waterOpen??o.tapStartsOpen;
    const metal=surface?.base??(warm?"#d39768":"#9faebb");
    const accent=warm?"#ed674d":"#62b6fb";
    if(o.fixedOutlet){
      if(surface)drawEditorMaterialPanel(ctx,o,material,1,7,12,28,3);
      else box(1,7,10,28,"#23353b",3);
      disk(6,12,1.4,"#9aacaa");disk(6,30,1.4,"#9aacaa");
      const pipe=[[8,17],[38,17],[46.2,21],[46.2,28]];
      path(pipe,surface?.line??"#15272c",13);path(pipe,surface?.base??"#718d90",9);
      path([[9,14],[38,14],[45,18]],surface?.light??"#b0c2ba",1.6);
      box(34,12,5,11,"#334d52",1);
      box(40,25,12.4,4.2,open?"#81cace":"#577276",1);
      return;
    }
    if(surface)drawEditorMaterialPanel(ctx,o,material,1,13,12,23,3);
    else {
      box(1,14,9,22,"#394252",3);
      box(2,15,4,20,"#8093a2",2);
    }
    disk(5,18,1,"#e7e8e4");disk(5,32,1,"#e7e8e4");
    path([[8,24],[31,24],[36,20],[42,20],[46.2,24],[46.2,29.2]],surface?.line??"#34404c",12);
    path([[8,22],[30,22],[35,18],[42,18],[46.2,22],[46.2,28]],metal,8);
    path([[10,20],[29,20],[34,16],[42,16]],surface?.light??"#f9ede2",1.8);
    box(41,26,10,4,"#414b53",1);
    path([[23,19],[23,9]],"#667584",5);
    path(open?[[15,12],[31,5]]:[[14,8],[32,8]],accent,5);
    disk(23,8,2,"#fbf2da");
    disk(23,22,5,accent);
    ctx.font="bold 8px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.fillStyle="#fff6de";ctx.fillText(warm?"≈":"❄",23,22.5);
    if(o.waterTemperature==="mixed"){
      disk(36,8,2.4,"#62b6fb");disk(43,8,2.4,"#ed674d");
    }
  }
}
function drawEditorWaterLines(ctx,objects,states,time,levelBottom,opacity=()=>1){
  drawAquaPipes(ctx,objects,states,time,opacity);
  if(!states)return;
  const {disk,path}=propBrush(ctx);
  function drawJet(jet,limit,warm){
    const color=warm?"#ffd2a2":"#a7efff";
    const coords=Array.from({length:17},(_,i)=>{const p=jet(i/16*limit);return [p.x,p.y];});
    ctx.save();ctx.globalAlpha*=.65;
    path(coords,color,2.5);
    for(let i=0;i<8;i++){
      const point=jet((time*2+i/8)%1*limit);
      disk(point.x,point.y,1.4,color);
    }
    ctx.restore();
  }
  const parts=new Map(objects.filter(o=>o.enabled&&editorWaterParts.has(o.type)).map(o=>[o.id,o]));
  for(const hose of parts.values())editorPaintOpacity(ctx,opacity(hose),()=>{
    const state=states.get(hose.id);
    if(hose.type==="waterTap"&&state?.freeStream&&!state.pipedTo){
      const jet=editorTapJet(hose,levelBottom),start=jet(0),hit=jet(state.jetLimit??1);
      const tank=parts.get(state.streamTank);
      if(tank){
        const surface=tank.h*(1-editorClamp(states.get(tank.id)?.fill??tank.initialFill??0,0,100)/100);
        const a=editorWorldPoint(tank,0,surface),b=editorWorldPoint(tank,tank.w,surface);
        const f=(start.x-a.x)/(b.x-a.x);
        if(f>=0&&f<=1)hit.y=Math.max(start.y,a.y+f*(b.y-a.y));
      }
      const len=hit.y-start.y;
      if(len>0){
        const warm=state.warm,water=warm?"#ffad66":"#41bcff",foam=warm?"#fff0c4":"#dcfcff";
        ctx.save();ctx.translate(start.x,start.y);ctx.lineCap="round";
        // The outlet artwork includes the dark bore above the physical port.
        const mouth=pipeKind(hose)==="end"&&Math.cos((hose.angle||0)*Math.PI/180)*(hose.flipY?-1:1)>.98;
        const depth=mouth?Math.min(hose.h*.15,hose.w*.22):2;
        if(mouth&&ctx.bezierCurveTo){
          const width=Math.min(9,hose.w*.2);
          const shade=ctx.createLinearGradient(0,-depth*1.35,0,1);
          shade.addColorStop(0,warm?"#79351e":"#12496b");shade.addColorStop(.85,water);
          ctx.fillStyle=shade;ctx.beginPath();
          ctx.moveTo(-width,-depth);
          ctx.bezierCurveTo(-width,-depth*1.35,width,-depth*1.35,width,-depth);
          ctx.bezierCurveTo(width,-depth*.55,3.5,-depth*.65,3.5,2);
          ctx.lineTo(-3.5,2);ctx.bezierCurveTo(-3.5,-depth*.65,-width,-depth*.55,-width,-depth);
          ctx.fill();
          ctx.fillStyle=foam;ctx.beginPath();ctx.ellipse(-width*.23,-depth*.79,width*.38,.55,0,0,7);ctx.fill();
        }
        path([[0,mouth?0:-2],[0,len]],water,7);
        path([[-1,mouth?-depth*.76:-depth],[-1,len]],foam,2);
        for(let i=0;i<Math.ceil(len/19);i++){
          const y=(time*150+i*19)%(Math.ceil(len/19)*19);
          if(y<len)disk(1,y,1.5,foam);
        }
        if(tank){
          ctx.fillStyle=foam;ctx.beginPath();ctx.ellipse(0,len,7+Math.sin(time*16),2,0,0,7);ctx.fill();
          for(let i=0;i<6;i++){
            const t=(time*2.7+i/6)%1;
            disk((i%2?1:-1)*(3+t*10),len-4*t*(1-t)*Math.min(len,5+i),1.3*(1-t)+.4,foam);
          }
        }
        ctx.restore();
      }
    }
    if(hose.type!=="waterHose")return;
    const pose=state?.hosePose;
    if(!pose)return;
    const tap=parts.get(state.tapId);
    ctx.save();
    if(tap?.type==="waterTap"&&state.hosePath){
      ctx.lineJoin="round";
      const points=state.hosePath.map(point=>[point.x,point.y]);
      path(points,"#294a54",7);
      path(points,hose.toolArt&&typeof rewardColor==="function"?rewardColor(hose):"#69a694",3);
    }
    if(state.flowing)drawJet(editorWaterJet(hose,pose),state.jetLimit,state.warm);
    ctx.restore();
    drawEditorProp(ctx,{...pose,propMaterial:hose.propMaterial,opacity:100},state,time,"factory",false);
  });
}

function drawEditorPortalFrame(ctx,o,material){
  const palette=editorMaterialPalette(ctx,material);
  const x=o.w/2,y=o.h/2,width=Math.max(1,x-1),height=Math.max(1,y-1);
  const rim=Math.min(9,width*.29,height*.29);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x,y,width,height,0,0,Math.PI*2);
  ctx.ellipse(x,y,width-rim,height-rim,0,0,Math.PI*2);
  ctx.clip("evenodd");
  ctx.fillStyle=palette.base;ctx.fillRect(0,0,o.w,o.h);
  editorFillAtlasMaterial(ctx,material,0,0,o.w,o.h);
  ctx.restore();
  ctx.beginPath();ctx.ellipse(x,y,width,height,0,0,Math.PI*2);
  ctx.strokeStyle=palette.line;ctx.lineWidth=1.5;ctx.stroke();
  const {disk}=propBrush(ctx);
  for(const angle of [0,Math.PI/2,Math.PI,1.5*Math.PI]){
    disk(x+Math.cos(angle)*(width-rim/2),y+Math.sin(angle)*(height-rim/2),Math.min(2,rim*.23),palette.light);
  }
}

function drawEditorPortalSkin(ctx,o,time){
  const skin=o.portalStyle;
  const {box,path,disk,glow}=propBrush(ctx);
  const material=editorPropMaterial(o.type,o.propMaterial);
  const trim=material?editorMaterialPalette(ctx,material):null;
  ctx.save();ctx.scale(o.w/100,o.h/100);
  if(skin==="runes"){
    disk(50,50,48,trim?.line||"#51434f");disk(50,50,36,"#221337");
    glow(50,50,39,"#ba6feaaf");
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5;
      ctx.save();ctx.translate(50+41*Math.cos(a),50+41*Math.sin(a));ctx.rotate(a);
      box(-6,-9,12,18,trim?.base||"#87778b",3);
      path([[-3,4],[2,0],[-2,-3],[3,-5]],"#edd2ff",1.3);ctx.restore();
    }
    for(let i=0;i<8;i++){const a=time*1.7+i*Math.PI/4;disk(50+27*Math.cos(a),50+27*Math.sin(a),1.8,"#f2caff");}
  }else if(skin==="rift"){
    const seam=[[53,3],[39,16],[57,27],[21,47],[43,54],[31,70],[63,67],[43,97],[74,68],[58,57],[81,37],[59,34],[69,18]];
    glow(50,50,43,"#ef5d594d");path(seam,"#46162f");
    path([...seam,seam[0]],trim?.light||"#f78080",2);
    path([[53,6],[48,18],[61,32],[44,46],[55,52],[43,65],[65,62],[47,93]],"#ffe1b3",1.5+Math.sin(time*8)*.6);
  }else if(skin==="machine"){
    box(6,4,88,92,trim?.line||"#263040",9);box(12,9,76,82,trim?.base||"#44576d",6);
    box(23,16,54,68,"#101a23",5);box(28,21,44,58,"#244454",4);
    for(const x of [18,82])for(const y of [16,84])disk(x,y,2.7,"#ffca65");
    for(let i=0;i<4;i++){const y=23+(time*29+i*14)%54;box(30,y,40,2,"#9cf8df",1);}
    for(let i=0;i<5;i++){box(17+i*14,9,7,3,"#f3bb62",1);box(17+i*14,88,7,3,"#f3bb62",1);}
  }else if(skin==="mirror"){
    disk(50,50,46,trim?.line||"#423744");disk(50,50,42,trim?.light||"#dabb86");
    disk(50,50,37,"#48708a");disk(55,51,32,"#5f91a7");
    ctx.save();ctx.beginPath();ctx.arc(50,50,36,0,Math.PI*2);ctx.clip();
    const shimmer=Math.sin(time*1.5)*7;
    path([[15+shimmer,55],[60+shimmer,10],[69+shimmer,14],[19+shimmer,65]],"#cbf5f69e");
    path([[30,80],[80,30],[86,40],[43,83]],"#badbdf55");ctx.restore();
    for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5])disk(50+42*Math.cos(a),50+42*Math.sin(a),3,"#f7d88d");
  }else if(skin==="vines"){
    const arch=[[11,92],[16,70],[12,57],[27,27],[47,9],[66,18],[83,38],[87,62],[83,78],[92,93]];
    path([...arch,[11,92]],"#113b37");glow(50,59,39,"#6ef9ad75");
    path(arch,trim?.line||"#3e302d",10);path(arch,trim?.light||"#797045",4);
    for(let i=1;i<arch.length-1;i++){
      const [x,y]=arch[i],d=(i%2?1:-1)*10;
      path([[x,y],[x+d,y-11],[x+d*1.3,y-3],[x,y+3]],i%2?"#a0ce7b":"#61ac65");
      disk(50+23*Math.sin(i*2+time*.6),57+28*Math.cos(i*3+time*.8),1.6,"#d1ffa9");
    }
  }
  ctx.restore();
}

function drawEditorPortalPulse(ctx,o,state,time){
  const effect=o.portalEffect||"pulse",duration=o.portalDuration??.55;
  const p=(time-(state?.portalPulseAt??-100))/duration;
  if(effect==="none"||p<0||p>=1)return;
  const {path,disk}=propBrush(ctx);
  ctx.save();ctx.translate(o.w/2,o.h/2);ctx.scale(o.w/100,o.h/100);
  ctx.globalAlpha*=1-p;
  if(effect==="pulse"){
    for(const r of [12,25]){ctx.beginPath();ctx.arc(0,0,r+43*p,0,Math.PI*2);ctx.lineWidth=2;ctx.strokeStyle="#c2fbff";ctx.stroke();}
  }else if(effect==="scan"){
    const y=-52+104*p;
    path([[-46,y],[46,y]],"#fff2ac",5);path([[-41,y+8],[41,y+8]],"#92fff0",2);
  }else{
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8+(effect==="swirl"?p*4:0);
      const r=9+57*p+(i%3)*4,x=Math.cos(a)*r,y=Math.sin(a)*r;
      if(effect==="swirl")disk(x,y,3-(i%3)*.65,"#e7b5ff");
      else path([[x,y],[x+Math.cos(a)*10,y+Math.sin(a)*10]],i%2?"#ffbb6e":"#fff0c7",2.4);
    }
  }
  ctx.restore();
}

function drawEditorExpansion(ctx,o,state,time,editing){
  if(editorPuzzleProps.has(o.type)){drawEditorPuzzleProp(ctx,o,state,time);return;}
  const {box,path,disk,glow}=propBrush(ctx);
  const x=o.w/2,y=o.h/2;
  const palette=editorMaterials[o.theme]||editorMaterials.wood;
  if(o.type==="portal"){
    if(o.portalStyle&&o.portalStyle!=="classic")drawEditorPortalSkin(ctx,o,time);
    else{
    const material=editorPropMaterial(o.type,o.propMaterial);
    glow(x,y,Math.max(x,y)*1.25,"#64caff30");
    if(material)drawEditorPortalFrame(ctx,o,material);
    for(let i=0;i<3;i++){
      const radius=1-i*.25;
      const inset=material?Math.min(10,x*.36,y*.36):4;
      ctx.beginPath();ctx.ellipse(x,y,Math.max(1,(x-inset)*radius),Math.max(1,(y-inset)*radius),0,0,Math.PI*2);
      ctx.strokeStyle=["#82dcff","#5484da","#6dc8fa"][i];ctx.lineWidth=i?1.5:3;
      if(i)ctx.setLineDash([6,3]);
      ctx.lineDashOffset=-time*18*(i%2?1:-1);ctx.stroke();ctx.setLineDash([]);
    }
    }
    drawEditorPortalPulse(ctx,o,state,time);
    if(o.portalDirection&&o.portalDirection!=="both"){
      const worldAngle={right:0,down:Math.PI/2,left:Math.PI,up:-Math.PI/2}[o.portalDirection];
      const localAngle=worldAngle-(o.angle||0)*Math.PI/180;
      ctx.save();ctx.translate(x,y);ctx.scale(o.flipX?-1:1,o.flipY?-1:1);ctx.rotate(localAngle);
      path([[-5,-6],[5,0],[-5,6]],"#f0f8ff",2.5);
      ctx.restore();
    }
    return;
  }
  if(o.type==="beacon"){
    glow(x,y,Math.max(x,y),"#be81ff50");
    const material=editorPropMaterial(o.type,o.propMaterial);
    if(material){
      const trim=editorMaterialPalette(ctx,material);
      drawEditorMaterialPanel(ctx,o,material,x-o.w*.3,o.h*.76,o.w*.6,o.h*.22,4);
      disk(x,y,o.w*.33,trim.line);
      disk(x,y,o.w*.29,trim.light);
    }else{
      box(x-o.w*.3,o.h*.76,o.w*.6,o.h*.22,palette.base,4);
      disk(x,y,o.w*.33,"#9f64db");
    }
    disk(x,y,o.w*.27,"#312249");
    disk(x,y-o.w*.07,o.w*.075,"#ffe4ab");
    box(x-o.w*.105,y+o.w*.015,o.w*.21,o.w*.13,"#ffe4ab",4);
    return;
  }
  if(o.type==="keyGate"||o.type==="shadowGate"){
    const locked=o.type==="keyGate",color=locked?"#edbd68":shadowColors.rim;
    if(locked){
      ctx.save();ctx.scale(o.w/110,o.h/116);
      propFixtures(ctx,palette).gate(55,116,editing?0:state.value);ctx.restore();
      // The lock is sized independently so it remains clear when the gate is resized.
      if(editing||state.value<.94){
        box(x-11,y-11,22,22,color,4);disk(x,y-2,3,"#39283a");box(x-1,y,2,6,"#39283a");
      }
    }else{
      const radius=Math.min(14,o.w/3,o.h/3);
      box(1,1,o.w-2,o.h-2,color,radius);
      box(4,4,o.w-8,o.h-8,shadowColors.base,Math.max(0,radius-3));
      for(let i=10;i<o.w-4;i+=10)path([[i,7],[i,o.h-7]],"#e4bfff60",1);
      disk(x,y,10,color);disk(x,y,8,shadowColors.fill);
      for(const eye of [x-2.5,x+2.5])disk(eye,y,1.3,shadowColors.dark);
    }
    return;
  }
  if(o.type==="water"){
    drawEditorWaterSurface(ctx,o.w,o.h,0,time,o.waterTemperature==="warm",o);
    return;
  }
  if(o.type==="lava"&&(state.cooled||state.cooling)){
    if(state.cooled){
      if(!editorDrawPaintedProp(ctx,o,0,0,o.w,o.h,{fit:false,key:"lava-cooled"}))box(0,0,o.w,o.h,"#34333e",3);
      path([[1,2],[o.w-1,2]],"#7e7785",2);
      for(let x=14;x<o.w-10;x+=31){
        path([[x,3],[x-4,9],[x+5,Math.min(o.h-2,16)]],"#524b5a",1.3);
      }
    }else{
      ctx.globalAlpha*=1-Math.min(.6,state.cooling/o.coolingTime*.6);
    }
    const age=time-state.steamAt;
    if(age>=0&&age<.55&&state.steamPoint){
      ctx.save();
      for(let i=0;i<6;i++){
        const phase=(time*2+i/6)%1;
        ctx.globalAlpha=(1-age/.55)*Math.sin(phase*Math.PI)*.72;
        glow(state.steamPoint.x+Math.sin(i*3+phase*6)*12,state.steamPoint.y-phase*36,8+phase*18,"#e5e3edc0");
      }
      ctx.restore();
    }
    if(state.cooled)return;
  }
  const [fill,line]=editorZoneColors[o.type];
  const material=editorPropMaterial(o.type,o.propMaterial),surface=editorMaterialPalette(ctx,material);
  if(editorAirflows.has(o.type)||o.type==="light"){
    const lightBeam=o.type==="light";
    const active=state?.active??(o.mode!=="off");
    const flowTime=state?.active===undefined?time:state.motion;
    if(!lightBeam&&o.showFan)drawEditorFan(ctx,o,active,flowTime);
    if(!lightBeam&&!active)return;
    ctx.save();ctx.translate(x,y);ctx.scale(x,y);
    const haze=ctx.createRadialGradient(0,0,0,0,0,1);
    haze.addColorStop(0,lightBeam?"#fff0ad55":"#a5e5ff36");
    haze.addColorStop(.42,surface?surface.light+"66":lightBeam?"#fff0ad2a":"#a5e5ff22");
    haze.addColorStop(1,"#a5e5ff00");
    box(-1,-1,2,2,haze);
    ctx.restore();
    if(lightBeam)return;

    const [dx,dy]=editorFlowVector(o);
    const travel=dx?o.w:o.h,cross=dx?o.h:o.w;
    const length=Math.min(travel*.17,32);
    for(let i=0;i<8;i++){
      const phase=(flowTime*o.zoneStrength/travel+i*.317)%1;
      const along=travel*(.13+.74*phase);
      const side=cross*(.16+((i*37)%77)/115);
      const px=dx?(dx>0?along:o.w-along):side;
      const py=dy?(dy>0?along:o.h-along):side;
      ctx.save();
      ctx.globalAlpha*=Math.sin(phase*Math.PI)*(o.motionArt ? .94 : .52);
      if(o.motionArt){
        const c=motionColor(o);
        disk(px,py,2.2,c);
        path([[px-4*dx+3*dy,py-4*dy-3*dx],[px,py],[px-4*dx-3*dy,py-4*dy+3*dx]],c,1.3);
      }
      const tail=[px-dx*length,py-dy*length];
      const paint=ctx.createLinearGradient(...tail,px,py);
      paint.addColorStop(0,"#ccf3ff00");
      if(o.motionArt)paint.addColorStop(.65,motionColor(o));else if(surface)paint.addColorStop(.65,surface.light);
      paint.addColorStop(1,o.motionArt?motionColor(o):"#ccf3ff");
      path([tail,[px-dx*length*.45-dy*2,py-dy*length*.45+dx*2],[px,py]],paint,1.3);
      ctx.restore();
    }
    return;
  }
  if(o.type==="slime"&&!o.motionArt&&!material){
    ctx.save();ctx.beginPath();ctx.roundRect(0,0,o.w,o.h,Math.min(3,o.h/2,o.w/2));ctx.clip();
    const wave=[],n=Math.max(2,Math.ceil(o.w/4));
    for(let i=0;i<=n;i++){
      const x=o.w*i/n;
      wave.push([x,Math.min(o.h*.25,2.4)*(1+.55*Math.sin(x*.19+time*4)+.27*Math.cos(x*.29-time*3))]);
    }
    ctx.beginPath();for(const p of wave)ctx.lineTo(...p);
    ctx.lineTo(o.w,o.h);ctx.lineTo(0,o.h);ctx.closePath();ctx.clip();
    box(0,0,o.w,o.h,"#79aa36",0);
    drawEditorZoneTexture(ctx,o,"moss",0,.45);
    const gel=ctx.createLinearGradient(0,0,0,o.h);
    gel.addColorStop(0,"#a4d844df");gel.addColorStop(.4,"#659b2bce");gel.addColorStop(1,"#356328da");
    ctx.fillStyle=gel;ctx.fillRect(0,0,o.w,o.h);
    path(wave,"#d4f983",2.5);
    for(let j=0;j<o.w;j+=16){
      const y=o.h*(1-((time*.33+j*.047)%1));
      disk(j+5,y,2.1,"#d3fa796e");disk(j+4.5,y-.6,.7,"#fbffd6cc");
    }
    ctx.restore();return;
  }
  box(0,0,o.w,o.h,o.type==="slime"&&o.motionArt?motionColor(o)+"b0":fill,3);
  if(o.type==="lava"||o.type==="slime"){
    if(o.type==="lava"&&editorDrawFlowingLava(ctx,o,time))return;
    if(o.type==="lava")editorDrawPaintedProp(ctx,o,0,0,o.w,o.h,{fit:false,key:"lava-hot"});
    drawEditorZoneTexture(ctx,o,material,0,.29);
    const wave=Array.from({length:Math.max(3,Math.ceil(o.w/9)+1)},(_,i)=>{
      const px=i*o.w/Math.max(2,Math.ceil(o.w/9));
      return [px,4+Math.sin(px/12-time*5)*3];
    });
    if(o.motionArt&&o.type==="slime"){
      const gloss=ctx.createLinearGradient(0,0,0,o.h);
      gloss.addColorStop(0,"#ffffff55");gloss.addColorStop(.45,"#ffffff00");gloss.addColorStop(1,"#20103688");
      box(0,0,o.w,o.h,gloss,3);
      for(let j=1;j<=9;j++){
        const px=o.w*j/10,py=o.h*(1-((time*.4+j*.38)%1));
        disk(px,py,2+j%3,"#ffffff55");disk(px-1,py-1,.8,"#ffffff");
      }
    }
    path(wave,line,2);
    for(let i=1;i<=5;i++){
      const px=o.w*i/6,py=8+(i*13-time*10%17+17)%17;
      if(py<o.h)disk(px,py,1.8,line);
    }

  }
}

const pipeLooks=[["copper","Měděná"],["winter","Zasněžená"],["spring","Jarní"],["ivy","Zarostlá"]];
const pipeBoxes=[
[[14,76,283,157],[369,41,205,226],[656,22,254,261],[985,15,229,283],[12,338,293,248],[326,338,292,248],[639,338,293,248],[954,409,292,183],[24,637,265,282],[326,633,288,287],[650,631,260,277],[960,660,280,254],[17,998,283,214],[333,966,263,273],[647,966,264,273],[993,950,219,281]],
[[21,49,271,189],[381,69,180,178],[647,23,274,273],[984,25,219,273],[15,338,283,237],[329,338,282,237],[642,338,283,237],[955,425,294,171],[15,647,283,265],[332,638,277,281],[649,643,281,274],[955,664,287,226],[24,979,251,237],[340,958,253,266],[654,958,253,266],[1032,947,132,291]],
[[14,81,286,166],[377,62,181,199],[648,18,265,265],[995,16,211,283],[15,336,284,253],[328,337,284,251],[642,337,285,251],[956,401,283,193],[25,652,264,271],[319,635,302,290],[637,642,293,275],[955,668,284,235],[23,977,264,249],[331,967,269,255],[644,966,270,255],[1013,948,169,291]],
];
const pipeImages=new Map();
function pipeAtlas(style){
  const n=pipeLooks.findIndex(a=>a[0]===style)-1;
  if(n<0||typeof Image!=="function")return null;
  if(!pipeImages.has(style)){
    const img=new Image();img.src="/panacek-editor/assets/rewards/pipe"+["490d","b69e","ac4e"][n]+".webp";
    pipeImages.set(style,{img,n,boxes:pipeBoxes[n],strip:[[74,127,155,98],[65,123,180,105],[60,100,194,117]][n]});
  }
  const art=pipeImages.get(style);(typeof SceneArt!=="undefined"?SceneArt.watch(art.img):art.img);
  // Cache a native-resolution sprite surface. Discard low-alpha matte noise once on decode.
  if(art.img.naturalWidth&&art.img.complete&&!art.surface){
    const sheet=document.createElement("canvas");
    sheet.width=art.img.naturalWidth;sheet.height=art.img.naturalHeight;
    const g=sheet.getContext("2d");g.drawImage(art.img,0,0);
    const pixels=g.getImageData(0,0,sheet.width,sheet.height);
    for(let i=3;i<pixels.data.length;i+=4)pixels.data[i]=(pixels.data[i]-58)*255/197;
    g.putImageData(pixels,0,0);art.surface=sheet;
  }
  return art;
}
function pipeSkinable(o){
  return !!(pipeKind(o)||pipeFeed(o)||o.assetStyle?.startsWith("aqua-")||/^aqua[0-4678]$/.test(o.controlArt));
}
// Visual adjustments only. Both neighbouring sockets bound each straight run.
const pipeFrames=new WeakMap();
function preparePipeFrame(ctx,objects,editing,dragging=false){
  const cached=pipeFrames.get(ctx);
  // Compare just the geometry and links. Object identity alone misses in-place drags.
  let same=cached&&cached.objects===objects&&cached.editing===editing&&cached.dragging===dragging&&objects.length===cached.view.length;
  if(same){
    let i=0;
    for(const o of objects){
      if(o!==cached.refs[i]){same=false;break;}
      const old=cached.snapshot[i++];
      if(old&&(old.x!==o.x||old.y!==o.y||old.w!==o.w||old.h!==o.h||old.angle!==o.angle||
         old.flipX!==o.flipX||old.flipY!==o.flipY||old.enabled!==o.enabled||old.pipeTarget!==o.pipeTarget||
         old.pipeLook!==o.pipeLook||old.assetStyle!==o.assetStyle||old.branchA!==o.branchA||old.branchB!==o.branchB||
         old.opacity!==o.opacity)){same=false;break;}
    }
    if(same)return cached.view;
  }
  const snapshot=objects.map(o=>o.type==="waterTap"||o.type==="waterSplitter"?{...o}:null);
  const view=editing&&!dragging?objects.map((o,i)=>snapshot[i]?{...o}:o):objects;
  if(editing&&!dragging)recoverPipeJoints({objects:view});
  prepareWinterFits(ctx,view);
  pipeFrames.set(ctx,{objects,refs:objects.slice(),editing,dragging,view,snapshot,byId:new Map(view.map(o=>[o.id,o]))});
  return view;
}
const winterFits=new WeakMap();
function prepareWinterFits(ctx,objects){
  const fits=new Map();winterFits.set(ctx,fits);
  const pipes=new Map(objects.filter(o=>o.enabled&&o.pipeLook==="winter").map(o=>[o.id,o]));
  const straight=o=>["down","right"].includes(pipeKind(o));
  for(const src of pipes.values()){
    const dst=pipes.get(src.pipeTarget);
    if(!dst||!pipeKind(dst)||(!straight(src)&&!straight(dst)))continue;
    const a=pipeOut(src),b=pipeIn(dst);
    if(Math.hypot(a.x-b.x,a.y-b.y)>pipeJointTolerance)continue;
    const {u,v}=pipeSeat(src,"pipeTarget",dst);
    if(u.x*v.x+u.y*v.y<.99)continue;
    const run=straight(src)?src:dst,down=pipeKind(run)==="down";
    const length=down?run.h:run.w;
    if(length<24)continue;
    const fit=fits.get(run.id)||{x:0,y:0,end:length,offset:0};
    const pt=editorLocalPoint(run,run===src?b:a);
    const x=down?pt.y:pt.x,y=down?run.w/2-pt.x:pt.y-run.h/2;
    if(run===src){fit.end=x;fit.offset=y;}else{fit.x=x;fit.y=y;}
    fits.set(run.id,fit);
  }
}
// Front face of a solid riveted band, without the sockets of the loose fitting.
function snowRing(c,img){
  c.save();c.beginPath();c.roundRect(-5.6,-13.1,11.2,26.2,1.75);c.clip();
  c.drawImage(img,261,502,38,74,-5.6,-13.1,11.2,26.2);c.restore();
}
function paintPipeLook(c,o,s,t,editing=false,icon=false){
  const art=pipeAtlas(o.pipeLook);
  if(!art?.img.naturalWidth||!pipeSkinable(o))return false;
  const {n,boxes}=art,img=art.surface||art.img,k=pipeKind(o),w=o.w,h=o.h,x=w/2,y=h/2;
  const sprite=(i,l,top,width,height)=>c.drawImage(img,...boxes[i],l,top,width,height);
  const marker=(px,py,out)=>{
    if(!editing||!copperJoining)return;
    c.fillStyle=out?"#ffcf60":"#81faff";c.strokeStyle="#452a27";c.lineWidth=1;
    c.beginPath();c.arc(px,py,3.8,0,7);c.fill();c.stroke();
  };
  c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality="high";
  if(pipeFeed(o)){
    const i=o.waterTemperature==="mixed"?6:o.waterTemperature==="warm"?5:4;
    const [l,top,sw,sh]=boxes[i];
    if(n===0)c.drawImage(img,l,top,sw*.84,sh,0,h*(.76-.79*.82),w+2,h*.82);
    else c.drawImage(img,l,top,sw*[.84,.83,.86][n],sh,0,h*(.76-[.82,.77,.64][n]),w+2,h);
    marker(w-3,h*.76,true);
    if(s.waterOpen){c.fillStyle=s.warm?"#ffab63":"#7efcff";c.beginPath();c.arc(x,h*.76,4,0,7);c.fill();}
  }else if(k==="bend"||k==="turn"){
    c.save();if(k==="turn")c.transform(0,h/w,w/h,0,0,0);
    c.scale(w/68,h/68);copperCorner(c,0,34,34,34,34,68,art);
    if(n===0){c.translate(0,34);snowRing(c,img);}else sprite(1,-9,17,18,34);c.restore();
    if(k==="turn"){marker(x,3,false);marker(w-3,y,true);}else{marker(3,y,false);marker(x,h-3,true);}
  }else if(k==="end"){
    if(n===0){c.save();c.beginPath();c.rect(x-11.5,-2,23,h*.4);c.rect(0,h*.36,w,h*.64);c.clip();c.drawImage(img,985,70,229,228,0,-2,w,h+2);c.restore();}else sprite(3,0,-4,w,h+4);c.save();c.translate(x,0);c.rotate(Math.PI/2);if(n===0)snowRing(c,img);else sprite(1,-8,-16,16,32);c.restore();marker(x,3,false);
  }else if(k==="stop"){
    sprite(7,-1,y-h*[.61,.55,.5][n],w+2,h);
    const size=Math.min(h*.89,w*.68),target=s.toggled?1:0;
    const wheelValue=controllerWheelValue(s,t);
    c.save();c.translate(x,y);c.rotate(wheelValue*2.7);sprite(2,-size/2,-size/2,size,size);c.restore();
    c.fillStyle=target?"#78ffcf":"#aa3523";c.beginPath();c.arc(x,y,3,0,7);c.fill();
    marker(3,y,false);marker(w-3,y,true);
  }else if(k){
    const length=k==="down"?h:w,d=Math.min(23,(k==="down"?w:h)*.84);
    c.save();if(k==="down"){c.translate(x,0);c.rotate(Math.PI/2);}else c.translate(0,y);
    const fit=n===0&&!icon&&winterFits.get(c)?.get(o.id);
    if(fit)c.transform((fit.end-fit.x)/length,(fit.offset-fit.y)/length,0,1,fit.x,fit.y);
    // Measure the pipe axis in level space, independent of the phone orientation.
    const angle=(o.angle||0)*Math.PI/180;
    const up=(k==="down"?Math.sin(angle)*(o.flipX?-1:1):Math.cos(angle)*(o.flipY?-1:1));
    if(n===0&&Math.abs(up)<.7071){
      // Use the bare carved shaft between the post caps. Mirror alternate repeats.
      const count=Math.max(1,Math.round(length/(d*1.74))),step=length/count;
      c.save();c.rotate(-Math.PI/2);
      for(let j=0;j<count;j++){
        c.save();c.translate(0,step*(j+j%2));if(j%2)c.scale(1,-1);
        c.drawImage(img,1055,1020,91,157,-d/2,-.25,d,step+.5);c.restore();
      }
      c.restore();
    }else{
      if(n===0&&up<0)c.scale(1,-1);
      const [sx,sy,sw,sh]=art.strip,tile=d*sw/sh;
      c.save();c.beginPath();const ramp=Math.min(length/2,15);
      c.moveTo(-1,-d/2);c.quadraticCurveTo(ramp,-d/2,ramp,-d*1.35);
      c.lineTo(length-ramp,-d*1.35);c.quadraticCurveTo(length-ramp,-d/2,length+1,-d/2);
      c.lineTo(length+1,d*.52);c.lineTo(-1,d*.52);c.closePath();c.clip();
      for(let i=0;i*tile<length;i++){
        c.save();c.translate(i*tile,0);if(i%2){c.translate(tile,0);c.scale(-1,1);}
        c.drawImage(img,sx,sy-78,sw,sh+116,-.2,-d*.5-78*d/sh,tile+.4,d+116*d/sh);c.restore();
      }
      c.restore();
    }
    if(n===0)snowRing(c,img);else sprite(1,-9,-17,18,34);c.restore();
    if(k==="down"){marker(x,3,false);marker(x,h-3,true);}else{marker(3,y,false);marker(w-3,y,true);}
  }else if(o.type==="waterTank"){
    if(icon){c.fillStyle="#62cbeca0";c.fillRect(0,y,w,y);}
    const post=Math.min(w*.18,h*.39,34);
    for(const l of [0,w-post])sprite(15,l,0,post,h);
    for(let i=0;i<w;i+=40)sprite(0,i,h-13,Math.min(40,w-i),15);
    sprite(12,0,h-23,28,23);
  }else{
    const id=+o.controlArt.slice(4),i=[13,13,14,8,9,0,10,11,11][id];
    if(id===4){c.translate(x,y);c.rotate(s.rotation||0);sprite(i,-x,-y,w,h);}
    else{
      sprite(i,0,0,w,h);
      const on=id===3?s.hasFlow:id<3||id===6?s.waterOpen:s.toggled||s.pressed;
      c.fillStyle=on?"#67ffbd":"#4d3128";c.strokeStyle="#ffcc72";c.lineWidth=1.5;
      c.beginPath();c.arc(x,id===3?y:h*.33,id===3?10:4,0,7);c.fill();c.stroke();
      if(id===3){c.fillStyle="#fff";c.font="bold 13px sans-serif";c.textAlign="center";c.fillText((s.branch||o.startBranch||"a").toUpperCase(),x,y+4);}
      if(id===8)sprite(3,w*.66,h*.72,w*.31,h*.32);
    }
  }
  c.restore();return true;
}

const copperSheet=typeof Image==="function"?new Image():null;
if(copperSheet){if(typeof SceneArt!=="undefined")SceneArt.defer(copperSheet,"/panacek-editor/assets/rewards/ctlAqua9.webp");else copperSheet.src="/panacek-editor/assets/rewards/ctlAqua9.webp";}
let copperJoining=false;
const copperWheels=new WeakMap();
function controllerWheelValue(s,t){
  const target=s.toggled?1:0;
  let wheel=copperWheels.get(s);
  if(!wheel||wheel.at>t)wheel={at:t,value:target,from:target,target};
  if(wheel.target!==target)wheel={at:t,value:wheel.value,from:wheel.value,target};
  const f=Math.max(0,Math.min(1,(t-wheel.at)/.38));
  wheel.value=wheel.from+(target-wheel.from)*f*f*(3-2*f);copperWheels.set(s,wheel);
  return wheel.value;
}
function copperReady(){(typeof SceneArt!=="undefined"?SceneArt.watch(copperSheet):copperSheet);return copperSheet?.naturalWidth>0&&copperSheet.complete;}
function copperRun(c,length,d){
  if(length<=0||d<=0)return;
  c.save();
  c.beginPath();c.rect(0,-d/2,length,d);c.clip();
  const tile=d*1.9;
  for(let i=0;i*tile<length;i++){
    c.save();c.translate(i*tile,0);
    if(i%2){c.translate(tile,0);c.scale(-1,1);}
    c.drawImage(copperSheet,54,132,325,167,-.15,-d/2,tile+.3,d);
    c.restore();
  }
  c.restore();
}
function copperRing(c,x,d){
  c.drawImage(copperSheet,480,76,293,280,x-d*.46,-d*.67,d*.92,d*1.34);
}
// Wrap the straight pipe texture around the bend. The highlight stays on the
// upper/right side of the assembly even when the part is mirrored.
const copperCurves=new Map();
function copperCurve(radius,startLight,endLight,art){
  const key=[radius,startLight,endLight,art?.n].join("/");
  if(copperCurves.has(key))return copperCurves.get(key);
  const surface=document.createElement("canvas"),scale=9;
  surface.width=surface.height=(radius+12)*scale;
  const g=surface.getContext("2d");
  g.scale(scale,scale);g.translate(0,radius+12);
  const steps=480;
  for(let i=0;i<steps;i++){
    const f=i/(steps-1),theta=f*Math.PI/2;
    const light=startLight+(endLight-startLight)*f*f*(3-2*f);
    const [left,top,width,height]=art?.n===0?[74,142,155,81]:art?.strip||[54,132,324,167];const sx=left+(width-2)*f;const sheet=art?.surface||art?.img||copperSheet;
    g.save();g.rotate(theta);
    const line=(radius+12)*Math.PI/steps;
    if(startLight===endLight){
      g.scale(1,startLight);g.drawImage(sheet,sx,top,2,height,-line/2,-radius*startLight-11.5,line,23);
    }else{
      const mid=-radius-5.3*light;
      g.drawImage(sheet,sx,top,2,height*.264,-line/2,-radius-11.5,line,mid+radius+11.55);
      g.drawImage(sheet,sx,top+height*.264,2,height*.736,-line/2,mid,line,11.5-radius-mid);
    }
    g.restore();
  }
  copperCurves.set(key,surface);return surface;
}
function copperCorner(c,ax,ay,cx,cy,bx,by,art){
  if(!art?.img.naturalWidth)art=null;
  const u=Math.hypot(cx-ax,cy-ay),v=Math.hypot(bx-cx,by-cy);
  if(!u||!v)return;
  c.save();c.transform((cx-ax)/u,(cy-ay)/u,(bx-cx)/v,(by-cy)/v,ax,ay);
  const m=c.getTransform(),radius=u<25?20:34;
  const curve=copperCurve(radius,Math.sign(m.d-m.c)||1,Math.sign(m.a-m.b)||1,art);
  c.drawImage(curve,-.25,-12*v/radius,u*(radius+12)/radius+.25,v*(radius+12)/radius+.25);
  if(u<25){if(art?.n===0)snowRing(c,art.surface||art.img);else if(art)c.drawImage(art.surface||art.img,...art.boxes[1],-7,-15,14,30);else{c.scale(.65,1);copperRing(c,0,23);}}
  c.restore();
}
function copperPart(c,o,s,t,editing){
  const k=pipeKind(o),w=o.w,h=o.h,x=w/2,y=h/2,feed=pipeFeed(o);
  const horizontal=["right","stop"].includes(k),d=Math.min(23,(horizontal?h:w)*.84);
  const port=(a,b,out)=>{
    if(!editing||!copperJoining)return;
    c.fillStyle=out?"#ffcf60":"#81faff";c.strokeStyle="#452a27";c.lineWidth=1;
    c.beginPath();c.arc(a,b,3.8,0,Math.PI*2);c.fill();c.stroke();
  };
  c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality="high";
  if(feed){
    const src=o.waterTemperature==="mixed"?[838,450]:o.waterTemperature==="warm"?[431,450]:[21,450];
    c.drawImage(copperSheet,...src,378,320,0,h*.02,w+1,h);
    if(s.waterOpen){
      c.save();c.globalAlpha=.72;c.fillStyle=s.warm?"#ff9651":"#77f8ff";
      c.beginPath();c.arc(w*.54,h*.76,4,0,7);c.fill();c.restore();
    }
    port(w-3,h*.76,true);
  }else if(k==="bend"||k==="turn"){
    c.save();if(k==="turn"){c.transform(0,h/w,w/h,0,0,0);}
    c.scale(w/68,h/68);copperCorner(c,0,34,34,34,34,68);
    c.translate(0,34);copperRing(c,1,23);c.restore();
    if(k==="turn"){port(x,3,false);port(w-3,y,true);}else{port(3,y,false);port(x,h-3,true);}
  }else if(k==="end"){
    const lip=Math.min(Math.max(h,Math.min(w*1.17,49)),w*1.17);
    // Keep the entire flare intact and extend only above its brass collar.
    const extra=Math.max(0,h-lip*1.35);
    c.save();c.translate(x,0);
    const m=c.getTransform();
    if(m.a-m.b>0)c.scale(-1,1);
    if(extra){
      c.save();c.rotate(Math.PI/2);c.scale(1,-1);copperRun(c,extra+3,d);c.restore();
    }
    c.drawImage(copperSheet,465,835,318,372,-lip*.43,extra-2,lip*.86,h-extra+2);
    c.restore();
    port(x,3,false);
  }else{
    const length=horizontal?w:h;
    c.save();if(horizontal)c.translate(0,y);else{c.translate(x,0);c.rotate(Math.PI/2);}
    const light=c.getTransform();if(light.d-light.c<0)c.scale(1,-1);
    copperRun(c,length,d);
    if(k==="stop"){
      const size=Math.min(h*.95,w*.68);
      c.drawImage(copperSheet,831,868,399,298,length/2-size*.63,-size*.47,size*1.26,size*.94);
      const target=s.toggled?1:0;
      const wheelValue=controllerWheelValue(s,t);
      c.save();c.translate(length/2,0);c.rotate(wheelValue*2.7);
      c.drawImage(copperSheet,849,19,376,383,-size/2,-size/2,size,size);c.restore();
      c.fillStyle=s.toggled?"#79ffd2":"#ab3020";c.beginPath();c.arc(length/2,0,size*.057,0,7);c.fill();
    }
    copperRing(c,Math.min(length*.24,d*.44),d);
    c.restore();
    if(horizontal){port(3,y,false);port(w-3,y,true);}else{port(x,3,false);port(x,h-3,true);}
  }
  c.restore();
}

function drawPipeFeed(c,o,s,t,editing){
  c.save();c.scale(o.w/104,o.h/76);
  const y=76*.76;
  c.save();c.translate(0,y-14);drawPipePiece(c,{assetStyle:"aqua-pipe-right",w:104,h:28},s,t,editing);c.restore();
  const metal=c.createLinearGradient(25,0,59,0);
  ["#72381f","#fdb451","#ffefac","#cd722d","#713126"].forEach((v,i)=>metal.addColorStop(i/4,v));
  c.strokeStyle="#40212a";c.lineWidth=2;
  function plate(x,y,w,h,fill=metal){c.fillStyle=fill;c.beginPath();c.roundRect(x,y,w,h,4);c.fill();c.stroke();}
  plate(0,y-16,14,32);plate(35,16,14,33);plate(25,y-17,34,34);plate(28,32,28,8);
  const hot=o.waterTemperature==="warm",mixed=o.waterTemperature==="mixed";
  const paint=c.createLinearGradient(0,7,0,25);
  paint.addColorStop(0,hot?"#ffbb77":mixed?"#f5bbff":"#b9ffff");paint.addColorStop(.42,hot?"#f24b31":mixed?"#a365cb":"#159edf");paint.addColorStop(1,hot?"#921e21":mixed?"#5c327b":"#164489");
  c.save();c.translate(42,16);if(s.waterOpen)c.rotate(-.29);
  plate(-27,-7,54,14,paint);plate(-8,-9,16,18);c.restore();
  c.beginPath();c.arc(42,y,10,0,Math.PI*2);c.fillStyle="#43252b";c.fill();
  c.beginPath();c.arc(42,y,7,0,Math.PI*2);c.fillStyle=s.waterOpen?"#74ffd6":paint;c.fill();
  c.fillStyle="#fff6ca";c.fillRect(38,y-1,8,2);if(!s.waterOpen)c.fillRect(41,y-4,2,8);
  c.restore();
}
function drawPipePiece(c,o,s,t,editing){
  const k=pipeKind(o),w=o.w,h=o.h,x=w/2,y=h/2;
  const left=["right","bend","stop"].includes(k),right=["right","turn","stop"].includes(k);
  const a=left?[0,y]:[x,0],b=right?[w,y]:[x,h],d=Math.min(23,w*.88,h*.88);
  c.save();c.lineJoin="round";c.beginPath();c.moveTo(...a);c.lineTo(x,y);c.lineTo(...b);
  for(const [color,f] of [["#382031",1],["#91431e",.88],["#e3934e",.68],["#ffda88",.44],["#513535",.31]]){
    c.strokeStyle=color;c.lineWidth=d*f;c.stroke();
  }
  if(s.waterOpen){c.strokeStyle=s.warm?"#ff9251":"#65f6ff";c.lineWidth=d*.21;c.setLineDash([10,5]);c.lineDashOffset=-t*36;c.stroke();c.setLineDash([]);}
  for(const [pt,side,end] of [[a,left,false],[b,right,true]]){
    c.save();c.translate(...pt);if(!side)c.rotate(Math.PI/2);
    const g=c.createLinearGradient(0,-d*.6,0,d*.6);
    ["#603417","#ffe8a6","#b9672c","#743919"].forEach((col,i)=>g.addColorStop(i/3,col));
    c.fillStyle=g;c.strokeStyle="#552918";c.lineWidth=1;c.fillRect(end?-7:0,-d*.59,7,d*1.18);c.strokeRect(end?-7:0,-d*.59,7,d*1.18);
    if(editing&&copperJoining){c.fillStyle=end?"#ffcf60":"#81faff";c.beginPath();c.arc(end?-4:4,0,3,0,Math.PI*2);c.fill();}
    c.restore();
  }
  if(k==="end"){
    c.fillStyle="#efae56";c.strokeStyle="#532d24";c.lineWidth=2;
    c.beginPath();c.moveTo(x-11,h-22);c.lineTo(x+11,h-22);c.lineTo(x+18,h-5);c.lineTo(x-18,h-5);c.closePath();c.fill();c.stroke();
    c.beginPath();c.ellipse(x,h-5,17,4,0,0,Math.PI*2);c.fillStyle="#392337";c.fill();c.strokeStyle="#ffdb83";c.stroke();
  }
  if(k==="stop"){
    c.translate(x,y);c.rotate(s.toggled?Math.PI/4:0);c.lineWidth=5;c.strokeStyle=s.toggled?"#59d9ad":"#de4730";
    c.beginPath();c.arc(0,0,d*.8,0,7);c.moveTo(-d*.8,0);c.lineTo(d*.8,0);c.moveTo(0,-d*.8);c.lineTo(0,d*.8);c.stroke();
    c.fillStyle="#ffd280";c.beginPath();c.arc(0,0,5,0,7);c.fill();
  }
  c.restore();
}
// Follow both port tangents with the selected pipe skin, including drag previews.
function pipeBridge(c,a,b,u,v,art){
  const gap=Math.hypot(b.x-a.x,b.y-a.y),arm=Math.min(70,gap*.46);
  const point=t=>{
    const f=t*t*(3-2*t),g=3*t*(1-t)*arm;
    return {x:a.x+(b.x-a.x)*f+g*((1-t)*u.x-t*v.x),
            y:a.y+(b.y-a.y)*f+g*((1-t)*u.y-t*v.y)};
  };
  const [x,y,w,h]=art?.strip||[54,132,324,167],sheet=art?.surface||art?.img||copperSheet;
  const count=Math.min(72,Math.ceil(gap/4)+10);
  let prev=a,dist=0;
  for(let i=1;i<=count;i++){
    const p=point(i/count),dx=p.x-prev.x,dy=p.y-prev.y,len=Math.hypot(dx,dy);
    const phase=dist*h/23% (2*w),slice=Math.min(w,Math.max(2,len*h/23));
    c.save();c.translate(prev.x,prev.y);c.rotate(Math.atan2(dy,dx));
    c.drawImage(sheet,x+Math.min(w-slice,Math.min(phase,2*w-phase)),y,slice,h,-.7,-11.5,len+1.4,23);
    c.restore();prev=p;dist+=len;
  }
}
function drawAquaPipes(ctx,objects,states,time,opacity=()=>1){
  const frame=pipeFrames.get(ctx);
  for(const tap of objects){
    if(!tap.enabled||tap.type!=="waterTap"&&tap.controlArt!=="aqua3")continue;
    for(const key of pipePorts(tap)){
      if(!tap[key])continue;
      const end=frame?.view===objects?frame.byId.get(tap[key]):objects.find(x=>x.id===tap[key]);if(!end?.enabled)continue;
      const a=pipeOut(tap,key),b=pipeIn(end),s=states?.get(tap.id);
      const skin=pipeAtlas(tap.pipeLook||end.pipeLook);
      const art=skin?.img.naturalWidth?skin:null;
      const gap=Math.hypot(b.x-a.x,b.y-a.y);
      const fits=winterFits.get(ctx);
      const fitted=art?.n===0&&gap<=pipeJointTolerance&&(
        (fits?.has(tap.id)&&Math.hypot(fits.get(tap.id).end-(pipeKind(tap)==="down"?tap.h:tap.w),fits.get(tap.id).offset)>.001)||
        (fits?.has(end.id)&&Math.hypot(fits.get(end.id).x,fits.get(end.id).y)>.001));
      if(gap<2||fitted){
        if(art&&pipeKind(end)&&pipeKind(end)!=="stop"){
          const {v}=pipeSeat(tap,key,end);
          ctx.save();ctx.globalAlpha*=opacity(end);const joint=fitted&&fits.has(end.id)&&Math.hypot(fits.get(end.id).x,fits.get(end.id).y)>.001?a:b;
          ctx.translate(joint.x,joint.y);ctx.rotate(Math.atan2(v.y,v.x));
          if(art.n===0)snowRing(ctx,art.surface||art.img);else
          ctx.drawImage(art.surface||art.img,...art.boxes[1],-9,-17,18,34);ctx.restore();
        }
        continue;
      }
      const y=pipeKind(tap)||pipeKind(end)?(a.y+b.y)/2:a.y+(tap.pipeDrop??30);
      ctx.save();ctx.globalAlpha*=opacity(tap);ctx.lineJoin="round";
      ctx.beginPath();ctx.moveTo(a.x,a.y);
      const seat=pipeSeat(tap,key,end);
      if((art||copperReady())&&seat.turn&&Math.hypot(seat.x-b.x,seat.y-b.y)<2){
        copperCorner(ctx,a.x,a.y,seat.cx,seat.cy,b.x,b.y,pipeAtlas(tap.pipeLook||end.pipeLook));ctx.restore();continue;
      }
      if((art||copperReady())&&(pipeKind(tap)||pipeKind(end))){
        if(frame?.dragging){
          ctx.lineWidth=2;ctx.strokeStyle="#95f5ed";ctx.setLineDash([5,4]);ctx.lineTo(b.x,b.y);ctx.stroke();
        }else pipeBridge(ctx,a,b,seat.u,seat.v,art);ctx.restore();continue;
      }
      if(seat.turn&&Math.hypot(seat.x-b.x,seat.y-b.y)<2)ctx.quadraticCurveTo(seat.cx,seat.cy,b.x,b.y);
      else {ctx.lineTo(a.x,y);ctx.lineTo(b.x,y);ctx.lineTo(b.x,b.y);}
      for(const [color,width] of [["#382031",23],["#91431e",20],["#e3934e",16],["#ffda88",10],["#513535",7]]){
        ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
      }
      if(s?.pipedTo===end.id||s?.hasFlow&&key===((s.branch??tap.startBranch)==="a"?"branchA":"branchB")){
        ctx.strokeStyle=s.warm?"#ff9961":"#61e4ff";ctx.lineWidth=3;ctx.setLineDash([12,6]);ctx.lineDashOffset=-time*50;ctx.stroke();
      }
      ctx.restore();
    }
  }
}
