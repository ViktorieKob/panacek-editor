"use strict";

const machineNames=[
  ["waterSplitter","Rozbočovač s ventily","Vodní okruh",100,80],
  ["waterWheel","Vodní kolo","Vodní okruh",100,100],
  ["powerRouter","Přepínač napájení","Elektřina",80,80],
  ["powerBranch","Výstup větve","Elektřina",40,40],
  ["magnet","Přenosný magnet","Elektřina",60,60],
  ["fan","Ventilátor","Proudění",80,80],
  ["airDuct","Ohebná vzduchová trubice","Proudění",80,60],
  ["beamSource","Zdroj světla","Optika",60,40],
  ["mirror","Otočné zrcadlo","Optika",60,80],
  ["beamSensor","Světelné čidlo","Optika",40,40],
  ["winch","Naviják s lanem a hákem","Mechanismy",80,80],
  ["ropeEye","Oko pro hák","Mechanismy",40,40],
  ["massScale","Váha","Mechanismy",120,40],
  ["metalWeight","Kovové závaží","Mechanismy",40,40],
  ["bell","Přenosný zvonek","Zvuk",60,60],
  ["listener","Posluchač zvonku","Zvuk",40,60],
  ["freezer","Mrazicí tryska","Vodní okruh",60,60],
  ["seed","Semínko","Růst",20,20],
  ["planter","Květináč","Růst",60,40]
];
const editorMachineCatalog=machineNames.map(([id,label,group,w,h])=>({id,label,group,type:id,w,h}));
editorMachineCatalog.push({id:"air-winter-fan",assetStyle:"air-winter-fan",type:"fan",label:"Zimní ventilátor",group:"Proudění",section:"Vzduch",w:96,h:100});
const winterFanSheet=typeof Image==="function"?new Image():null;
if(winterFanSheet){if(typeof SceneArt!=="undefined")SceneArt.defer(winterFanSheet,"/panacek-editor/assets/rewards/fanWinter30.webp");else winterFanSheet.src="/panacek-editor/assets/rewards/fanWinter30.webp";}
const winterRotor=new WeakMap();
function paintWinterFan(ctx,o,s,time){
  (typeof SceneArt!=="undefined"?SceneArt.watch(winterFanSheet):winterFanSheet);if(!winterFanSheet?.naturalWidth)return false;
  const scale=Math.min(o.w/840,o.h/876);
  const on=s.active!==false;
  let rotor=winterRotor.get(s);
  if(!rotor||time<rotor.time)rotor={angle:0,time};
  if(on)rotor.angle=(rotor.angle+Math.min(.1,time-rotor.time)*Math.min(11,3+(o.machineForce||240)/60))%(2*Math.PI);
  rotor.time=time;winterRotor.set(s,rotor);
  ctx.save();ctx.translate(o.w/2,o.h-430*scale);ctx.scale(scale,scale);
  // Atlas cells use original 1774 × 887 pixel coordinates; the deployed
  // image is a compressed 660 × 330 version. Scale only the source crop.
  const sx=winterFanSheet.naturalWidth/1774,sy=winterFanSheet.naturalHeight/887;
  ctx.drawImage(winterFanSheet,38*sx,0,842*sx,875*sy,-420,-445,842,875);
  ctx.rotate(rotor.angle);
  ctx.drawImage(winterFanSheet,920*sx,62*sy,784*sx,774*sy,-393*.635,-380*.635,784*.635,774*.635);
  ctx.restore();return true;
}
const sideFanSheet=typeof Image==="function"?new Image():null;
if(sideFanSheet){if(typeof SceneArt!=="undefined")SceneArt.defer(sideFanSheet,"/panacek-editor/assets/rewards/airSide32.webp");else sideFanSheet.src="/panacek-editor/assets/rewards/airSide32.webp";}
const airThemes=["Zimní","Jarní","Lesní","Podzimní","Mechanický","Letní"];
const magnetArt=new Map();
for(const mounted of [false,true])airThemes.forEach((name,i)=>{
 const id=(mounted?"electro-":"horseshoe-")+i;
 magnetArt.set(id,i);
 editorMachineCatalog.push({id,assetStyle:id,label:name+(mounted?" elektromagnet":" přenosný magnet"),type:"magnet",group:"Elektřina",section:"Magnety",mounted,mode:mounted?"signal":"always",w:mounted?96:62,h:mounted?80:60});
});
const airStyles=new Map();
for(const rotor of [true,false])airThemes.forEach((name,i)=>{
  const id="air-"+(rotor?"rotor":"vent")+"-"+i;
  airStyles.set(id,{i,rotor});
  editorMachineCatalog.push({id,assetStyle:id,label:name+(rotor?" vrtulový ventilátor":" mřížkový ventilátor"),type:"fan",group:"Proudění",section:"Vzduch",direction:"up",w:120,h:rotor?76:46});
});
function airGeometry(o,dir){
  const [x,y]=editorFlowVectors[dir]||[0,-1],center=editorMachinePoint(o);
  if(!airStyles.has(o.assetStyle)&&!airNozzles.has(o.assetStyle))return {center,dx:x,dy:y};
  const tip=editorWorldPoint(o,o.w/2+x,o.h/2+y),dx=tip.x-center.x,dy=tip.y-center.y;
  const offset=airNozzles.has(o.assetStyle)?Math.min(o.w,o.h)*.42:(x?o.w:o.h)*.46;
  return {center:{x:center.x+dx*offset,y:center.y+dy*offset},dx,dy};
}
const airSpins=new WeakMap();
function drawSideFan(c,o,s,time){
  const style=airStyles.get(o.assetStyle);if(!style)return false;
  (typeof SceneArt!=="undefined"?SceneArt.watch(sideFanSheet):sideFanSheet);if(!sideFanSheet?.naturalWidth)return false;
  const {i,rotor}=style,dir=o.direction||"up",vertical=dir==="up"||dir==="down";
  const height=rotor?76:46,scale=Math.min((vertical?o.w:o.h)/120,(vertical?o.h:o.w)/height);
  const sx=i%2?641:14,sy=[162,163,526,526,891,892][i],sh=[222,221,220,220,235,235][i];
  const spin=airSpins.get(s)||{t:time,a:.2};
  if(s.active!==false)spin.a=(spin.a+Math.max(0,Math.min(.08,time-spin.t))*(2+(o.machineForce||240)/55))%(2*Math.PI);
  spin.t=time;airSpins.set(s,spin);
  c.save();c.translate(o.w/2,o.h/2);c.rotate(({up:0,down:2,left:-1,right:1}[dir]||0)*Math.PI/2);c.scale(scale,scale);
  c.translate(0,height/2);
  c.drawImage(sideFanSheet,sx,sy,599,sh,-60,-46,120,46);
  const colors=[["#81301b","#ffb33f","#fff4a8"],["#873849","#ff9988","#ffeacc"],["#37511d","#8abe38","#fff59e"],["#893413","#f77a26","#ffe675"],["#28565d","#52bebe","#fff1a9"],["#a35710","#ffd633","#fff7b2"]][i];
  const metal=(top,bottom,palette=colors)=>{
    const g=c.createLinearGradient(0,top,0,bottom);
    for(const [j,k] of [1,2,1,0].entries())g.addColorStop([0,.23,.55,1][j],palette[k]);
    return g;
  };
  if(rotor){
    c.fillStyle=metal(-48,-39,["#41202a","#bd6721","#ffdd78"]);c.strokeStyle="#542811";c.lineWidth=.8;
    c.beginPath();c.roundRect(-5,-65,10,25,2);c.fill();c.stroke();
    c.beginPath();c.roundRect(-14,-48,28,9,2);c.fill();c.stroke();
    for(const x of [-10,10]){c.beginPath();c.arc(x,-43,1.35,0,7);c.fillStyle="#ffe394";c.fill();c.stroke();}
    c.translate(0,-61);
    // Orthographic side projection. Paint the far blades before the hub.
    const blades=[0,1,2,3].map(j=>spin.a+j*Math.PI/2).sort((a,b)=>Math.sin(a)-Math.sin(b));
    for(let j=0;j<4;j++){
      if(j===2){
        c.fillStyle=metal(-13,6);c.beginPath();c.roundRect(-9,-12,18,19,7);c.fill();c.stroke();
      }
      const a=blades[j],z=Math.sin(a),x=Math.cos(a);
      c.save();c.translate(4*x,3*z);c.transform(x,0,-z*.92,1,0,0);
      c.beginPath();c.moveTo(0,-2);c.bezierCurveTo(16,-3,27,-10,46,-7);
      c.bezierCurveTo(57,-5,55,5,45,6);c.bezierCurveTo(29,9,16,2,0,2);c.closePath();
      c.fillStyle=metal(-8,7);c.fill();c.strokeStyle=colors[0];c.stroke();
      c.save();c.clip();c.globalAlpha*=.28;
      c.drawImage(sideFanSheet,sx+110,sy+sh*.58,370,sh*.31,2,-8,52,16);
      c.restore();c.save();c.clip();c.strokeStyle="#ffeda4";c.lineWidth=1.3;
      c.beginPath();c.moveTo(44,-8);c.quadraticCurveTo(41,0,44,8);c.stroke();c.restore();
      if(z<0){c.fillStyle="#32142955";c.beginPath();c.ellipse(32,0,18,4,0,0,7);c.fill();}
      c.restore();
    }
    c.fillStyle=metal(-6,5,["#512009","#d9902b","#fff2b0"]);c.beginPath();c.arc(0,0,5.6,0,7);c.fill();c.stroke();
    c.fillStyle=colors[0];c.beginPath();c.arc(0,0,2.4,0,7);c.fill();
  }else if(s.active!==false){
    c.fillStyle="#abedff88";
    for(let k=0;k<8;k++)c.fillRect(-39+k*10+spin.a, -46+46*83/sh,2,3);
  }
  c.restore();return true;
}
const editorMachineTypes=new Set(machineNames.map(([id])=>id));
const editorCheckpointSkins=[
  ["original","Původní"],["flag","Praporek"],["lantern","Lucerna"],["crystal","Krystal"],["runestone","Runový kámen"]
];
function editorCheckpointSkin(value){
  return editorCheckpointSkins.some(([id])=>id===value)?value:"original";
}
function drawEditorCheckpointSkin(ctx,o,lit){
  const skin=editorCheckpointSkin(o.checkpointSkin);
  if(skin==="original")return false;
  const {path,disk,box}=propBrush(ctx);
  const x=o.w/2,y=o.h,material=editorPropMaterial(o.type,o.propMaterial),trim=editorMaterialPalette(ctx,material);
  const frame=trim?.line||"#24233e",metal=trim?.light||"#c3b4d2",base=trim?.base||"#574c72";
  const glow=lit?"#ffe09a":"#a6c1d5";
  function silhouette(points,fill,line=frame,width=1.8){
    path(points,fill);path([...points,points[0]],line,width);
  }
  if(skin==="flag"){
    box(x-o.w*.07,y*.12,o.w*.14,y*.83,metal,2);
    silhouette([[x,y*.15],[o.w*.95,y*.17],[o.w*.82,y*.32],[o.w*.95,y*.47],[x,y*.45]],lit?"#c96367":"#716ab2");
    disk(x,y*.116,o.w*.1,glow);
  }else if(skin==="lantern"){
    box(o.w*.22,y*.27,o.w*.56,y*.49,frame,5);
    box(o.w*.32,y*.33,o.w*.36,y*.34,lit?"#ffc474":"#4f6b88",3);
    box(x-o.w*.06,y*.34,o.w*.12,y*.33,metal,1);
    silhouette([[o.w*.14,y*.29],[x,y*.13],[o.w*.86,y*.29]],base,metal);
    box(o.w*.31,y*.75,o.w*.38,y*.22,base,3);
  }else if(skin==="crystal"){
    silhouette([[o.w*.16,y*.57],[x,y*.08],[o.w*.84,y*.57],[o.w*.64,y*.87],[o.w*.36,y*.87]],lit?"#95efe5":"#527aae");
    path([[x,y*.09],[x,y*.68],[o.w*.84,y*.57]],lit?"#c5fff0":"#93bedb");
    path([[o.w*.16,y*.57],[x,y*.68],[o.w*.36,y*.87]], "#566a9c");
  }else{
    silhouette([[o.w*.11,y*.92],[o.w*.18,y*.37],[o.w*.34,y*.19],[o.w*.69,y*.23],[o.w*.84,y*.42],[o.w*.9,y*.92]],base);
    path([[o.w*.26,y*.41],[x,y*.31],[o.w*.74,y*.42]],metal,1.4);
    path([[o.w*.36,y*.7],[x,y*.48],[o.w*.64,y*.7],[o.w*.36,y*.7]],glow,2);
    disk(x,y*.62,o.w*.044,glow);
  }
  if(material)drawEditorMaterialPanel(ctx,o,material,o.w*.1,y*.86,o.w*.8,y*.13,3);
  else box(o.w*.1,y*.86,o.w*.8,y*.13,base,3);
  return true;
}
const editorRopeModes=[["hanging","Svislé / ve visu"],["supported","S oporou o svah"]];
function editorRopeSettings(o){
  return {
    ...editorRopeAppearance(o),
    ropePostId:typeof o.ropePostId==="string"?o.ropePostId:"",
    ...(typeof o.ropeEndPostId==="string"&&o.ropeEndPostId?{ropeEndPostId:o.ropeEndPostId,ropeWalk:o.ropeWalk===true,ropeOffsets:editorRopeOffsets(o),ropePositions:editorRopePositions(o),ropeSag:editorClamp(Number(o.ropeSag)||0,0,3000),ropeMaxLength:editorClamp(Number(o.ropeMaxLength)||600,15,12000)}:{}),
    ropePrebound:o.ropePrebound===true,
    ropeMode:o.ropeMode==="supported"?"supported":"hanging",ropeSwing:o.ropeSwing!==false,
    ropeView:o.ropeView==="ground"?"ground":"wall",
    ropeX:editorClamp(Number(o.ropeX)||0,-1800,1800),
    ropeY:Number.isFinite(o.ropeY)?editorClamp(o.ropeY,-1800,1800):180,
    ropeSpeed:Number.isFinite(o.ropeSpeed)?editorClamp(o.ropeSpeed,30,300):105
  };
}
function editorRopeAnchorKind(o){
  if(!o)return "";
  if(o.type==="ropePost")return "Sloup";
  if(o.type==="ropeEye")return "Oko";
  if(o.type==="ropePulley")return "Kladka";
  const art=o.studioArt?.id||o.studioRow?.id||"";
  if(["tree","outMaple","outPalm","outAppleTree"].includes(o.type)||/-sezonni-strom$/.test(art))return "Strom";
  if(["outRock","outRiverBoulder","outFrostRocks","boulder"].includes(o.type)||
     /^(zima-kamen|jaro-mechovy-kamen)$/.test(art)||/^teren-lomovy-kamen-/.test(o.terrainSprite))return "Skála";
  if(o.terrainSprite==="vesnice-chalupa"||art==="zima-iglu")return "Dům";
  return "";
}
function editorRopeAnchor(level,id){
  if(!id)return null;
  const o=level.objects.find(o=>o.id===id)||level.blocks?.find(o=>o.id===id);
  return o&&o.enabled!==false&&editorRopeAnchorKind(o)?o:null;
}
function editorRopeAnchorPose(runtime,o){
  const pos=runtime.objectAt(o);
  if(o.type==="ropeEye"&&o.carriedTarget&&runtime.level.blocks){
    const target=editorMachineFind(runtime,o.carriedTarget);
    if(target){
      const moved=runtime.objectAt(target);
      return {...pos,x:o.x+moved.x-target.x,y:o.y+moved.y-target.y};
    }
  }
  return pos;
}
// Only explicitly linked anchors with a collected rope compete for Use.
function editorLinkedAnchorTarget(runtime){
  if(!runtime.collected.size)return null;
  let best=null,linked=null,range=66;
  for(const rope of runtime.level.objects){
    if(rope.type!=="rope"||!rope.enabled||rope.ropePrebound||!runtime.collected.has(rope.id))continue;
    const state=runtime.states.get(rope.id);
    for(const id of [rope.ropePostId,state?.boundRopePost&&rope.ropeEndPostId]){
      const o=editorRopeAnchor(runtime.level,id);
      if(!o||o.type==="ropePost"||runtime.states.get(id)?.brokenAt!=null||runtime.snowBlocksUse(o))continue;
      const pos=editorRopeAnchorPose(runtime,o),p=editorRopeKnot(pos);
      const d=Math.hypot(runtime.actor.x-p.x,runtime.actor.y-38-p.y);
      if(d<range){best=o;linked=rope;range=d;}
    }
  }
  return best?{o:best,ropeAnchor:true,linked}:null;
}
function editorUseLinkedAnchor(runtime){
  const target=editorLinkedAnchorTarget(runtime);
  if(!target)return false;
  const {o:best,linked}=target;
  if(!runtime.denyOperator(best,runtime.controlled===1)&&!runtime.denyOperator(linked,runtime.controlled===1))editorTieRope(runtime,best);
  return true;
}
function editorRopeKnot(o){
  const kind=editorRopeAnchorKind(o);
  if(kind==="Oko"||kind==="Kladka")return editorMachinePoint(o);
  if(kind==="Dům")return editorWorldPoint(o,o.w/2,o.h*.35);
  if(kind==="Skála")return editorWorldPoint(o,o.w/2,o.h*.18);
  if(kind==="Strom")return editorWorldPoint(o,o.w/2,o.h*.48);
  if(typeof ropeArtKey==="function"&&ropeArtKey(o)&&o.type==="ropePost"){
    const b=ropeArtBox(o);
    return editorWorldPoint(o,b.x+b.w*b.eyeX,b.y+b.h*b.eyeY);
  }
  return editorWorldPoint(o,o.w/2,o.h*.26);
}
function editorRopeOffsets(o){
  return Array.isArray(o.ropeOffsets)?o.ropeOffsets.slice(0,15).map(n=>Number.isFinite(n)?editorClamp(n,-3000,3000):0):[];
}
function editorRopePositions(o){
  const n=editorRopeOffsets(o).length,p=o.ropePositions;
  if(Array.isArray(p)&&p.length===n&&p.every((v,i)=>Number.isFinite(v)&&v>0&&v<100&&(!i||v>p[i-1])))return p.slice();
  return Array.from({length:n},(_,i)=>100*(i+1)/(n+1));
}
function editorRopeHandles(rope,line){
  if(line.routePoints)return line.routePoints.slice(1,-1);
  const offsets=editorRopeOffsets(rope);
  return editorRopePositions(rope).map((pct,i)=>({
    x:line.start.x+line.x*pct/100,y:line.start.y+line.y*pct/100+offsets[i]
  }));
}
function editorMoveRopeHandle(rope,line,index,target){
  const positions=editorRopePositions(rope),offsets=editorRopeOffsets(rope);
  if(!Number.isInteger(index)||index<0||index>=positions.length||!Number.isFinite(target.x)||!Number.isFinite(target.y))return;
  const left=positions[index-1]??0,right=positions[index+1]??100;
  const gap=Math.min(1,(right-left)/3);
  if(Math.abs(line.x)>=1)positions[index]=editorClamp(Math.round((target.x-line.start.x)*1000/line.x)/10,left+gap,right-gap);
  offsets[index]=editorClamp(Math.round(target.y-line.start.y-line.y*positions[index]/100),-3000,3000);
  rope.ropePositions=positions;
  rope.ropeOffsets=offsets;
}
// Only authored routes override geometry. Generated snapshots follow the live posts.
function editorRopePair(level,rope,post,end,pose=o=>o){
  const pair={...post,secondKnot:editorRopeKnot(end)};
  const route=level.ropeRoutes?.find(r=>r.id===rope.id&&!r.fromPosts);
  if(!route)return pair;
  const anchors=new Map([[post.id,editorRopeKnot(post)],[end.id,pair.secondKnot]]);
  for(const p of route.points)if(p.anchor&&!anchors.has(p.anchor)){
    const host=editorRopeAnchor(level,p.anchor);
    if(!host)return null;
    anchors.set(p.anchor,editorRopeKnot(pose(host)));
  }
  const result=editorRouteFormat.resolve(route,anchors);
  return result.error?null:{...pair,explicitPath:result.path,routePoints:result.points};
}
function editorRopeGripMode(line,index){
  const modes=line.segments?.[index]?.modes;
  return modes?.includes("hang")?"hang":modes?.includes("climb")?"climb":modes?.includes("slide")?"slide":null;
}
// A slide follows sampled arc length. Stop at a valley, a forbidden span
// or the last anchor without jumping across short intervening segments.
function editorRopeSlideStep(line,at,velocity,dt){
  if(!line.fixedEnds)return null;
  const n=line.samples?line.samples.length-1:1;
  function downhill(t,sign){
    const i=sign>0?Math.floor(t*n+1e-8):Math.ceil(t*n-1e-8)-1;
    if(i<0||i>=n||line.segments&&!line.segments[i].modes.includes("slide"))return null;
    const dx=line.samples?line.samples[i+1][0]-line.samples[i][0]:line.x;
    const dy=line.samples?line.samples[i+1][1]-line.samples[i][1]:line.y;
    if(dy*sign<=1e-7)return null;
    const len=Math.hypot(dx,dy);
    return {tx:dx/len,ty:dy/len,end:(sign>0?i+1:i)/n};
  }
  const sign=Math.sign(velocity)||(downhill(at,1)?1:-1);
  let edge=downhill(at,sign);
  if(!edge)return null;
  const speed=Math.min(360,(Math.abs(velocity)+970*Math.abs(edge.ty)*dt)*Math.exp(-dt*.48));
  const target=editorRopeAdvance(line,at,sign*speed*dt);
  while(sign*(target-edge.end)>=0){
    const next=downhill(edge.end,sign);
    if(!next)return {at:edge.end,velocity:0,vx:0,vy:0};
    edge=next;
  }
  return {at:target,velocity:sign*speed,vx:edge.tx*sign*speed,vy:edge.ty*sign*speed};
}
function editorRopeGripAllowed(line,at){
  if(!line.segments)return true;
  const u=at*line.segments.length;
  return !!(editorRopeGripMode(line,Math.floor(u+1e-8))||editorRopeGripMode(line,Math.ceil(u-1e-8)-1));
}
function editorRopeGripAdvance(line,at,pixels,input){
  const target=editorRopeAdvance(line,at,pixels);
  if(!line.segments||at===target)return target;
  const n=line.segments.length,sign=Math.sign(target-at);
  let i=sign>0?Math.floor(at*n+1e-8):Math.ceil(at*n-1e-8)-1;
  for(;i>=0&&i<n&&(sign>0?i<target*n:i+1>target*n);i+=sign){
    if(!editorRopeGripMode(line,i)||editorRopeGripMode(line,i)==="slide"||input&&editorRopeDirection(line,input,(i+.5)/n)!==sign)return sign>0?Math.max(at,i/n):Math.min(at,(i+1)/n);
  }
  return target;
}
function editorRopeLine(rope,post){
  if(post.explicitPath){
    const {segments,length}=post.explicitPath;
    const start={x:segments[0].x,y:segments[0].y},last=segments.at(-1),end={x:last.bx,y:last.by};
    return {...editorRopeAppearance(rope),motionArt:rope.motionArt,routePoints:post.routePoints,fixedEnds:true,start,end,anchor:start,
      x:end.x-start.x,y:end.y-start.y,length,sag:0,segments,
      samples:[[start.x,start.y],...segments.map(s=>[s.bx,s.by])],distances:[0,...segments.map(s=>s.end)]};
  }
  const start=editorRopeKnot(post);
  const x=post.secondKnot?post.secondKnot.x-start.x:rope.ropeX,y=post.secondKnot?post.secondKnot.y-start.y:rope.ropeY;
  // Restrict the end tangents as well as the chord to the walkable slope.
  const sag=post.secondKnot?Math.max(0,Math.min(rope.ropeSag||0,(Math.abs(x)-Math.abs(y))/4)):0;
  const line={...editorRopeAppearance(rope),fixedEnds:Boolean(post.secondKnot),sag,...(rope.motionArt?{motionArt:rope.motionArt}:{}),start,anchor:editorWorldPoint(post,post.w/2,post.h),end:{x:start.x+x,y:start.y+y},x,y,length:Math.hypot(x,y)};
  const offsets=post.secondKnot?editorRopeOffsets(rope):[];
  if(sag||offsets.length){
    const heights=[0,...offsets,0], spans=heights.length-1;
    const positions=[0,...editorRopePositions(rope).map(v=>v/100),1];
    line.samples=[[start.x,start.y]];
    line.sag=0;
    for(let k=0;k<spans;k++){
      const width=positions[k+1]-positions[k],dx=x*width;
      const dy=y*width+heights[k+1]-heights[k];
      if(Math.abs(dy)>Math.abs(dx)+1e-8)line.tooSteep=true;
      const drop=Math.max(0,Math.min(sag,(Math.abs(dx)-Math.abs(dy))/4));
      line.sag=Math.max(line.sag,drop);
      const count=drop?Math.min(96,Math.max(8,Math.ceil(Math.sqrt(drop*4)))):1;
      for(let i=1;i<=count;i++){
        const t=i/count;
        line.samples.push([start.x+x*(positions[k]+width*t),start.y+y*positions[k]+heights[k]+dy*t+4*drop*t*(1-t)]);
      }
    }
    line.length=0;
    line.distances=[0];
    for(let i=1;i<line.samples.length;i++){
      const a=line.samples[i-1],b=line.samples[i];
      line.length+=Math.hypot(b[0]-a[0],b[1]-a[1]);
      line.distances.push(line.length);
    }
  }
  return line;
}
// Grip coordinates index samples, but movement speed is in world pixels.
function editorRopeAdvance(line,at,pixels){
  if(!pixels||!line.length)return at;
  const d=line.distances;
  if(!d)return editorClamp(at+pixels/line.length,0,1);
  const n=d.length-1,u=editorClamp(at,0,1)*n,i=Math.min(n-1,Math.floor(u));
  const target=d[i]+(u-i)*(d[i+1]-d[i])+pixels;
  if(target<=0)return 0;
  if(target>=line.length)return 1;
  let lo=0,hi=n;
  while(hi-lo>1){
    const mid=(lo+hi)>>1;
    if(d[mid]<=target)lo=mid;else hi=mid;
  }
  return (lo+(target-d[lo])/(d[hi]-d[lo]))/n;
}
function editorRopeAlong(line,t,time=0,sway=0){
  if(line.samples){
    const u=editorClamp(t,0,1)*(line.samples.length-1),i=Math.min(Math.floor(u),line.samples.length-2);
    const a=line.samples[i],b=line.samples[i+1];
    return {x:a[0]+(b[0]-a[0])*(u-i),y:a[1]+(b[1]-a[1])*(u-i)};
  }
  const wave=line.fixedEnds?0:Math.sin(t*Math.PI)*Math.sin(time*5-t*2)*sway;
  return {x:line.start.x+line.x*t-line.y/Math.max(1,line.length)*wave,
    y:line.start.y+line.y*t+line.x/Math.max(1,line.length)*wave};
}
function editorRopeProjection(line,point){
  if(line.samples){
    let best=Infinity,at=0;
    for(let i=1;i<line.samples.length;i++){
      const [x,y]=line.samples[i-1],[bx,by]=line.samples[i],dx=bx-x,dy=by-y;
      const t=editorClamp(((point.x-x)*dx+(point.y-y)*dy)/(dx*dx+dy*dy),0,1);
      const d=Math.hypot(point.x-x-dx*t,point.y-y-dy*t);
      if(d<best){best=d;at=(i-1+t)/(line.samples.length-1);}
    }
    return at;
  }
  return editorClamp(((point.x-line.start.x)*line.x+(point.y-line.start.y)*line.y)/(line.length**2||1),0,1);
}
function editorRopePost(runtime,rope){
  const state=runtime.states.get(rope.id);
  const id=state?.boundRopePost||(rope.ropePrebound?rope.ropePostId:"");
  const post=editorRopeAnchor(runtime.level,id);
  if(!post||runtime.states.get(id)?.brokenAt!=null)return null;
  if(!rope.ropeEndPostId)return editorRopeAnchorPose(runtime,post);
  if(!rope.ropePrebound&&!state?.secondKnotTied)return null;
  const end=editorRopeAnchor(runtime.level,rope.ropeEndPostId);
  if(!end||end===post||runtime.states.get(end.id)?.brokenAt!=null)return null;
  const pose=o=>editorRopeAnchorPose(runtime,o);
  const pair=editorRopePair(runtime.level,rope,pose(post),pose(end),pose);
  if(!pair)return null;
  const line=editorRopeLine(rope,pair);
  return line.length>=15&&line.length<=(rope.ropeMaxLength||600)?pair:null;
}
// A loose end stays in the inventory until the second Use. The guide
// follows moving anchors and uses the same route as the final collision.
function editorRopeTiePreview(runtime,rope){
  const state=runtime.states.get(rope.id);
  if(!state?.boundRopePost||state.secondKnotTied||!rope.ropeEndPostId)return null;
  const start=editorRopeAnchor(runtime.level,state.boundRopePost);
  const end=editorRopeAnchor(runtime.level,rope.ropeEndPostId);
  if(!start||!end||start===end||[start,end].some(o=>runtime.states.get(o.id)?.brokenAt!=null))return null;
  const pose=o=>editorRopeAnchorPose(runtime,o);
  const pair=editorRopePair(runtime.level,rope,pose(start),pose(end),pose);
  if(!pair)return null;
  const path=editorRopeLine(rope,pair),limit=rope.ropeMaxLength||600;
  const busy=runtime.level.objects.some(o=>o!==rope&&o.enabled&&o.type==="rope"&&editorRopeAnchorBusy(runtime,o,end.id));
  const ok=!busy&&path.length>=15&&path.length<=limit;
  return {path,ok,busy,label:(busy?"Obsazeno · ":"")+Math.ceil(path.length)+" / "+limit+" px"};
}
function editorRopeAnchorBusy(runtime,rope,id){
  const state=runtime.states.get(rope.id);
  return state?.boundRopePost===id||rope.ropePrebound&&rope.ropePostId===id||
    rope.ropeEndPostId===id&&(rope.ropePrebound||state?.secondKnotTied);
}
function drawEditorTiePreview(ctx,runtime,rope){
  const preview=editorRopeTiePreview(runtime,rope);
  if(!preview)return;
  const {path,ok,label}=preview;
  const {x,y}=runtime.actor;
  ctx.save();
  ctx.strokeStyle=ok?"#9dfed2":"#ff9094";
  ctx.lineWidth=3;ctx.setLineDash([6,6]);ctx.beginPath();
  ctx.moveTo(path.start.x,path.start.y);
  if(path.samples)for(const [px,py] of path.samples)ctx.lineTo(px,py);
  else ctx.lineTo(path.end.x,path.end.y);
  ctx.stroke();ctx.setLineDash([]);
  ctx.font="bold 14px sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";
  const w=ctx.measureText(label).width+16,cx=editorClamp(x,w/2,runtime.level.width-w/2),cy=y<108?y+22:y-92;
  ctx.fillStyle="#211b34";ctx.fillRect(cx-w/2,cy-12,w,24);
  ctx.fillStyle=ctx.strokeStyle;ctx.fillText(label,cx,cy);
  ctx.restore();
}
function editorTieRope(runtime,post){
  const ropes=runtime.level.objects.filter(o=>o.enabled&&o.type==="rope");
  const paired=ropes.find(o=>o.ropeEndPostId&&!o.ropePrebound&&runtime.states.get(o.id)?.boundRopePost&&
    [o.ropePostId,o.ropeEndPostId].includes(post.id));
  if(paired){
    if(runtime.denyOperator?.(paired,runtime.controlled===1))return;
    const state=runtime.states.get(paired.id);
    if(state.secondKnotTied){
      if(runtime.actors.some(a=>a?.ropeClimb?.id===paired.id||a!==runtime.actor&&a?.grounded&&a.surface?.id===paired.id)||
        state.rideOccupied||runtime.surface?.id===paired.id||typeof editorRideLoaded==="function"&&editorRideLoaded(runtime,paired)){
        runtime.showInteractionNotice("Lano je zatížené.");return;
      }
      state.secondKnotTied=false;state.boundRopePost=null;runtime.spentPower.delete(paired.id);
      runtime.showInteractionNotice("Lano je zpátky v batohu.");return;
    }
    if(post.id===state.boundRopePost){
      state.boundRopePost=null;runtime.showInteractionNotice("První uzel rozvázán.");return;
    }
    if(ropes.some(r=>r!==paired&&editorRopeAnchorBusy(runtime,r,post.id))){
      runtime.showInteractionNotice("Kotva je obsazená.");return;
    }
    state.secondKnotTied=true;
    if(!editorRopePost(runtime,paired)){
      state.secondKnotTied=false;runtime.showInteractionNotice("Zkontroluj vzdálenost kotev a délku lana.");return;
    }
    runtime.spentPower.add(paired.id);runtime.showInteractionNotice("Oba konce drží. Chyť se tlačítkem Šplhat.");return;
  }
  if(ropes.some(o=>editorRopeAnchorBusy(runtime,o,post.id))){
    runtime.showInteractionNotice("U kotvy už je uvázané lano.");return;
  }
  const available=ropes.filter(o=>!o.ropePrebound&&runtime.collected.has(o.id)&&!runtime.spentPower.has(o.id));
  const rope=available.find(o=>o.ropePostId===post.id)||available.find(o=>!o.ropePostId&&!o.ropeEndPostId);
  if(!rope){
    runtime.showInteractionNotice(available.length?"Tohle lano patří k jiné kotvě.":"Nejdřív seber lano.");return;
  }
  if(runtime.denyOperator?.(rope,runtime.controlled===1))return;
  if(rope.ropeEndPostId&&available.some(r=>r.ropeEndPostId&&runtime.states.get(r.id)?.boundRopePost)){
    runtime.showInteractionNotice("Nejdřív dokonči nebo rozvaž první uzel.");return;
  }
  runtime.states.get(rope.id).boundRopePost=post.id;
  if(rope.ropeEndPostId){
    runtime.showInteractionNotice("První uzel drží. U druhé kotvy zvol Použít.");return;
  }
  runtime.spentPower.add(rope.id);
  runtime.showInteractionNotice("Lano uvázáno. Chyť se tlačítkem Šplhat nebo klávesou W, pak použij šipky.");
}
const editorRopeFrontSurfaces=new Set(["block","crumble","crate","moving","lift","bridge"]);
const editorRopeCargo=new Set(["ochreCargo","graphiteCargo","cargoPatchwork","blueCargo"]);
function editorRopeFrontHosts(rope,line,terrain,duringSwing=false){
  if(rope.ropeMode!=="hanging"||line.y<=Math.abs(line.x))return [];
  const hosts=new Set();
  let anchor=null,best=Infinity;
  for(const {o,source,polygon} of terrain){
    if(!editorRopeFrontSurfaces.has(o.type)||o.ropePassage==="block"||o.passAbove||o.surfaceVisual==="coating")continue;
    // In a swing, automatic faces are behind the rope even off its resting line.
    if(duringSwing||o.ropePassage==="allow"){hosts.add(source.id);continue;}
    const edge=editorSurfaceEdge(o,line.anchor.x);
    if(edge&&line.start.y<=edge.y+4){
      const gap=Math.abs(edge.y-line.anchor.y);
      if(gap<=24&&gap<best){anchor=source.id;best=gap;}
    }
    const cargo=[o.material,o.propMaterial,o.surfaceBaseMaterial].some(id=>editorRopeCargo.has(id));
    if(!cargo)continue;
    const bounds=editorObjectBounds(o);
    const top=(bounds.y-line.start.y)/line.y,bottom=(bounds.y+bounds.h-line.start.y)/line.y;
    if(top<0||bottom>1||bottom-top<.001)continue;
    const through=[.03,.5,.97].every(f=>insidePolygon(editorRopeAlong(line,top+(bottom-top)*f),polygon));
    if(through)hosts.add(source.id);
  }
  if(anchor)hosts.add(anchor);
  return [...hosts];
}
function editorRopeCanSwing(rope,line){
  return !rope.ropeEndPostId&&rope.ropeMode==="hanging"&&rope.ropeSwing!==false&&line.y>Math.abs(line.x);
}
function editorRopeSwingLine(line,angle){
  if(!angle)return line;
  const c=Math.cos(angle),s=Math.sin(angle),x=line.x*c+line.y*s,y=line.y*c-line.x*s;
  return {...line,x,y,end:{x:line.start.x+x,y:line.start.y+y}};
}
function editorRopeSwingStep(line,state,pump,dt){
  const angle=state.ropeAngle||0;
  let speed=((state.ropeAngularSpeed||0)+(pump*2.9-970/Math.max(45,line.length)*Math.sin(angle))*dt)*Math.exp(-dt*.52);
  const next=editorClamp(angle+speed*dt,-1.03,1.03);
  if(Math.abs(next)===1.03&&Math.sign(speed)===Math.sign(next))speed*=-.2;
  return {ropeAngle:next,ropeAngularSpeed:speed};
}
function editorRopeFeet(runtime,rope,line,t,actor,terrain){
  const heightScale=runtime.level.start.h/80,handHeight=42*heightScale;
  const supported=rope.ropeMode==="supported";
  const point=editorRopeAlong(line,t,runtime.time,supported?2:5);
  const feetY=point.y+handHeight;
  const margin=(supported?28:12)*heightScale;
  let support=null;
  for(const {o} of terrain){
    if(o.passAbove)continue;
    const edge=editorSurfaceEdge(o,point.x);
    if(!edge||edge.y<point.y-margin||edge.y>feetY+(supported?25*heightScale:0))continue;
    if(!support||edge.y<support.y)support=edge;
  }
  if(support)return {x:point.x,y:support.y-Math.abs(support.slope)*(actor.halfWidth||12),
    supported:true,slope:support.slope};
  return {...point,y:feetY,supported:false,slope:0};
}
function editorRopeClimbClear(runtime,actor,position,terrain){
  const body=(actor.crouch?40:64)*runtime.level.start.h/80;
  const person={...actor,...position,bodyAngle:0};
  return !terrain.some(({o,polygon})=>
    !o.passBelow&&!o.passAbove&&!o.passFromLeft&&!o.passFromRight&&o.type!=="oneWay"&&
    (editorBlockContact(person,body,polygon)?.depth??0)>1);
}
function editorRopeClimbPosition(runtime,rope,line,at,actor,swingAngle=runtime.states.get(rope.id)?.ropeAngle){
  const solids=runtime.solids(runtime.controlled===1);
  const swinging=editorRopeCanSwing(rope,line);
  const duringSwing=swinging&&Boolean(swingAngle||runtime.states.get(rope.id)?.ropeAngularSpeed);
  const frontHosts=editorRopeFrontHosts(rope,line,solids,duringSwing);
  const terrain=frontHosts.length?solids.filter(({source})=>!frontHosts.includes(source.id)):solids;
  const path=swinging?editorRopeSwingLine(line,swingAngle):line;
  const feet={...editorRopeFeet(runtime,rope,path,at,actor,terrain),frontHosts};
  if(swinging&&swingAngle){
    const hand=editorRopeAlong(path,at,runtime.time,5);
    feet.swingX=hand.x-line.start.x;
    feet.swingY=hand.y-line.start.y;
  }
  if(editorRopeClimbClear(runtime,actor,feet,terrain))return feet;
  if(swinging&&swingAngle||rope.ropeMode!=="hanging"||Math.abs(line.x)>Math.abs(line.y))return null;
  const offset=(actor.halfWidth||12)+6;
  const side=Math.sign(actor.x-feet.x)||1;
  for(const direction of [side,-side]){
    const beside={...feet,x:feet.x+direction*offset,supported:false,slope:0};
    if(editorRopeClimbClear(runtime,actor,beside,terrain))return beside;
  }
  return null;
}
function editorRopeReleaseOverlaps(actor,body,terrain,id){
  return terrain.some(({source,polygon})=>source.id===id&&
    (editorBlockContact({...actor,bodyAngle:0},body,polygon)?.depth??0)>.05);
}
function editorRopePullTarget(runtime,actor,grip){
  const {rope,line,at}=grip;
  if(!rope.ropeWalk||!line.fixedEnds||rope.roleDecoration)return null;
  const points=line.samples||[[line.start.x,line.start.y],[line.end.x,line.end.y]];
  const u=at*(points.length-1);
  const supported=[Math.floor(u+1e-8),Math.ceil(u-1e-8)-1].some(i=>{
    if(i<0||i>=points.length-1||line.segments&&!line.segments[i].modes.includes("walk"))return false;
    const [x,y]=points[i],[bx,by]=points[i+1];
    return Math.abs(bx-x)>=.001&&Math.abs(by-y)<=Math.abs(bx-x)+1e-8;
  });
  if(!supported)return null;
  const point=editorRopeAlong(line,at);
  const target={x:point.x,y:point.y-(line.ropeThickness||7)/2};
  const terrain=runtime.solids(runtime.controlled===1);
  // Match the uphill edge of the feet used by the one-way deck collision.
  let top=Infinity;
  for(const piece of runtime.actorSolids(terrain)){
    if(piece.walkDeck&&piece.source.id===rope.id)
      top=Math.min(top,editorWalkableTopHeight(actor,target.x,piece.polygon));
  }
  if(!Number.isFinite(top)||Math.abs(target.y-top)>actor.halfWidth+.5)return null;
  target.y=top;
  const steps=Math.max(1,Math.ceil(Math.hypot(target.x-actor.x,target.y-actor.y)/3));
  if(steps>64||target.y<64*runtime.level.start.h/80)return null;
  for(let i=1;i<=steps;i++){
    const pose={x:actor.x+(target.x-actor.x)*i/steps,y:actor.y+(target.y-actor.y)*i/steps};
    if(!editorRopeClimbClear(runtime,actor,pose,terrain))return null;
  }
  return target;
}
function editorReleaseRopeGrip(runtime,actor){
  const grip=actor.ropeClimb;
  if(grip&&typeof EditorPuppetV82!=="undefined")EditorPuppetV82.recordRopeEvent?.(runtime,actor,"release",grip);
  const hosts=grip?.frontHosts??(grip?.frontHost?[grip.frontHost]:[]);
  if(hosts.length){
    const body=(actor.crouch?40:64)*runtime.level.start.h/80,terrain=runtime.solids();
    actor.ropeReleaseHosts=hosts.filter(id=>editorRopeReleaseOverlaps(actor,body,terrain,id));
  }
  if(Math.hypot(grip?.swingVx||0,grip?.swingVy||0)>12){
    const scale=Math.min(1,470/Math.hypot(grip.swingVx,grip.swingVy));
    actor.vx=grip.swingVx*scale;actor.vy=grip.swingVy*scale;
    actor.ropeLaunchUntil=runtime.time+.7;
  }
  actor.ropeClimb=null;
}
function editorRopeGrip(runtime,actor){
  const grip=actor.ropeClimb;
  if(!grip)return null;
  const rope=runtime.level.objects.find(o=>o.id===grip.id&&o.enabled&&!o.roleDecoration&&o.type==="rope");
  const post=rope&&editorRopePost(runtime,rope);
  if(!post)return null;
  const line=editorRopeLine(rope,post);
  return line.length>=15&&editorRopeGripAllowed(line,grip.at)?{rope,line,at:grip.at}:null;
}
function editorToggleRopeGrip(runtime){
  const actor=runtime.actor;
  if(actor.ropeClimb){
    editorReleaseRopeGrip(runtime,actor);
    return true;
  }
  const height=42*runtime.level.start.h/80;
  const hand={x:actor.x,y:actor.y-height};
  const reach=52*Math.max(1,runtime.level.start.w/40);
  let nearest=null;
  for(const rope of runtime.level.objects){
    if(rope.type!=="rope"||!rope.enabled||rope.roleDecoration)continue;
    const post=editorRopePost(runtime,rope);
    if(!post)continue;
    const line=editorRopeLine(rope,post);
    if(line.length<15)continue;
    const path=editorRopeCanSwing(rope,line)?editorRopeSwingLine(line,runtime.states.get(rope.id)?.ropeAngle):line;
    const grip=editorRopeProjection(path,hand),foot=editorRopeProjection(path,actor);
    const handDistance=editorMachineDistance(editorRopeAlong(path,grip),hand);
    const footDistance=editorMachineDistance(editorRopeAlong(path,foot),actor);
    if(Math.min(handDistance,footDistance)>reach)continue;
    const candidates=[grip,foot,0,1,...[-16,16,-32,32,-48,48].map(px=>grip+px/line.length)];
    for(const position of candidates){
      const at=editorClamp(position,0,1);
      if(!editorRopeGripAllowed(line,at))continue;
      const feet=editorRopeClimbPosition(runtime,rope,line,at,actor);
      if(!feet)continue;
      const distance=editorMachineDistance(actor,feet);
      const score=distance+.18*editorMachineDistance(editorRopeAlong(path,at),hand);
      if(distance>reach+15||nearest&&score>=nearest.score)continue;
      nearest={rope,at,supported:feet.supported,slope:feet.slope,frontHosts:feet.frontHosts,score};
    }
  }
  if(!nearest){
    const ropes=runtime.level.objects.filter(o=>o.enabled&&o.type==="rope");
    if(ropes.length)runtime.showInteractionNotice(ropes.some(o=>editorRopePost(runtime,o))?
      "Přijdi blíž k volné části uvázaného lana.":"Nejdřív uvaž lano u sloupu.");
    return false;
  }
  const {rope,at,supported,slope,frontHosts}=nearest;
  if(runtime.denyOperator(rope,runtime.controlled===1))return false;
  actor.ropeClimb={id:rope.id,at,supported,slope,frontHosts};
  if(typeof EditorPuppetV82!=="undefined")EditorPuppetV82.recordRopeEvent?.(runtime,actor,"catch",actor.ropeClimb);
  const line=editorRopeLine(rope,editorRopePost(runtime,rope));
  runtime.showInteractionNotice(editorRopeCanSwing(rope,line)?"← → rozhoupání · Skluz pro odraz · W pustit":
    line.fixedEnds&&(!line.segments||line.segments.some(s=>s.modes.includes("slide")))?
      "Skluz pro sjezd a brzdu · W pustit":"Držíš lano. Šplhej šipkami, klávesou W se pustíš.");
  return true;
}
function editorRopeDirection(line,input,at=0){
  const dx=Number(Boolean(input.right))-Number(Boolean(input.left));
  const dy=Number(Boolean(input.down))-Number(Boolean(input.up));
  if(line.segments){
    const u=at*line.segments.length;
    for(const sign of [1,-1]){
      const i=sign>0?Math.floor(u+1e-8):Math.ceil(u-1e-8)-1,s=line.segments[i];
      if(editorRopeGripMode(line,i)&&sign*(s.tx*dx+s.ty*dy)>0)return sign;
    }
    return 0;
  }
  return Math.sign(dx*line.x+dy*line.y);
}
function updateEditorRopeButton(button,runtime,showUnavailable=false){
  const available=runtime.level.objects.some(o=>o.enabled&&o.type==="rope");
  button.hidden=!available&&!showUnavailable;
  const holding=Boolean(runtime.actor.ropeClimb);
  button.setAttribute("aria-pressed",String(holding));
  button.setAttribute("aria-label",holding?"Pustit lano":"Šplhat");
  return available;
}
function editorRopeDrawPoint(line,at,time,sway,tail){
  const point=editorRopeAlong(line,at,time,sway);
  if(line.fixedEnds||!tail||at<=tail.grip||line.length<15)return point;
  const u=(at-tail.grip)/Math.max(.001,1-tail.grip);
  const amplitude=Math.min(34,line.length*(1-tail.grip)*.16);
  const spring=u*u*(tail.lag+tail.strength*Math.sin(time*8-u*6));
  const displacement=amplitude*spring;
  return {x:point.x+displacement*line.y/line.length,y:point.y-displacement*line.x/line.length};
}
function editorRopeAppearance(o){
  const style=["hemp","chain","vine"].includes(o.ropeStyle)?o.ropeStyle:"classic";
  if(style==="classic")return {};
  return {ropeStyle:style,ropeThickness:editorClamp(Math.round(Number(o.ropeThickness)||8),4,18),
    ropeFinish:["plain","wrap","knot"].includes(o.ropeFinish)?o.ropeFinish:"knot"};
}
// Carry distance through each bend, including moving segments of a hanging rope.
function editorRopeMarks(points,pitch,draw){
  let next=pitch/2,index=0;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],dx=points[i].x-a.x,dy=points[i].y-a.y,len=Math.hypot(dx,dy);
    if(!len)continue;
    for(;next<len;next+=pitch)draw(a.x+dx*next/len,a.y+dy*next/len,Math.atan2(dy,dx),index++);
    next-=len;
  }
}
function editorRopeTexture(ctx,line,points){
  const w=line.ropeThickness,chain=line.ropeStyle==="chain",vine=line.ropeStyle==="vine";
  const [edge,base,light]=chain?["#273244","#8896ae","#e5efff"]:vine?["#233d24","#679032","#c3d66a"]:["#532f1a","#c68a49","#ffe2a1"];
  ctx.save();ctx.lineCap="round";ctx.lineJoin="round";
  function stroke(color,width){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
  function oval(x,y,a,b,color){
    ctx.beginPath();ctx.ellipse(x,y,a,b,0,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
  }
  ctx.beginPath();for(const p of points)ctx.lineTo(p.x,p.y);
  stroke(edge,chain?w*.34:w);stroke(base,chain?w*.16:w*.74);
  editorRopeMarks(points,w*(chain?.95:vine?3.2:.69),(x,y,angle,i)=>{
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(w,w);
    if(chain){
      ctx.beginPath();ctx.ellipse(0,0,.65,i%2?.12:.39,0,0,Math.PI*2);
      stroke(edge,.32);stroke(base,.19);stroke(light,.065);
    }else if(vine){
      if(i%2)ctx.scale(1,-1);
      ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(-.15,-1.25,1.35,-1.52);
      ctx.quadraticCurveTo(1.3,-.25,0,0);ctx.fillStyle=i%3?base:"#84ab40";ctx.fill();stroke(edge,.12);
      ctx.beginPath();ctx.moveTo(.12,-.16);ctx.lineTo(1,-1.2);stroke(light,.09);
    }else{
      ctx.beginPath();ctx.moveTo(-.22,.33);ctx.quadraticCurveTo(-.16,-.04,.22,-.33);stroke(edge,.13);
      ctx.translate(.16,0);ctx.beginPath();ctx.moveTo(-.2,.15);ctx.lineTo(.1,-.28);stroke(light,.14);
    }
    ctx.restore();
  });
  if(line.ropeFinish!=="plain")for(const end of line.fixedEnds?[false,true]:[false]){
    const a=points[end?points.length-1:0],b=points[end?points.length-2:1];
    ctx.save();ctx.translate(a.x,a.y);ctx.rotate(Math.atan2(b.y-a.y,b.x-a.x));ctx.scale(w,w);
    if(line.ropeFinish==="wrap"){
      for(const x of [-.48,0,.48]){
        oval(x,0,.35,.88,edge);oval(x,0,.22,.74,base);oval(x,-.35,.09,.24,light);
      }
    }else{
      for(const angle of [-.7,.7]){
        ctx.save();ctx.rotate(angle);oval(0,0,1.1,.64,edge);oval(0,0,.95,.46,base);oval(0,-.22,.61,.09,light);ctx.restore();
      }
    }
    ctx.restore();
  }
  ctx.restore();
}
function editorDrawRopeLine(ctx,line,time=0,sway=0,tail=null){
  const {path,disk}=propBrush(ctx);
  const segments=(line.samples?.length||2)-1;
  const steps=segments*Math.ceil(editorClamp(Math.ceil(line.length/7),2,90)/segments);
  const points=Array.from({length:steps+1},(_,i)=>editorRopeDrawPoint(line,i/steps,time,sway,tail));
  if(line.ropeStyle)return editorRopeTexture(ctx,line,points);
  const pairs=points.map(p=>[p.x,p.y]);
  path(pairs,"#493026",7);path(pairs,line.motionArt?motionColor(line):"#c49a63",4.8);
  ctx.beginPath();
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],span=Math.hypot(b.x-a.x,b.y-a.y)||1;
    const dx=(b.x-a.x)/span,dy=(b.y-a.y)/span;
    ctx.moveTo(b.x-dx*2-dy*2,b.y-dy*2+dx*2);
    ctx.lineTo(b.x+dy*2,b.y-dx*2);
  }
  ctx.strokeStyle="#f2cc8b";ctx.lineWidth=1.3;ctx.stroke();
  disk(line.start.x,line.start.y,6,"#815635");disk(line.start.x,line.start.y,3,"#e8bf82");
}
function drawEditorRopeProp(ctx,o){
  if(typeof ropeArtKey==="function"&&ropeArtKey(o)&&drawRopePainting(ctx,o))return;
  const {path,box,disk}=propBrush(ctx);
  const x=o.w/2,y=o.h,unit=Math.min(o.w,o.h);
  if(o.type==="ropePost"){
    const material=editorPropMaterial(o.type,o.propMaterial);
    if(material)drawEditorMaterialPanel(ctx,o,material,o.w*.24,y*.13,o.w*.52,y*.82,3);
    else box(o.w*.23,y*.13,o.w*.54,y*.82,"#705136",4);
    if(o.motionArt)box(o.w*.23,y*.13,o.w*.54,y*.82,motionColor(o),4);
    if(o.motionArt){
      const texture=motionImage(o);
      if(texture?.naturalWidth){
        ctx.save();ctx.translate(x,y*.54);ctx.rotate(Math.PI/2);
        ctx.drawImage(texture,-y*.41,-o.w*.29,y*.82,o.w*.58);ctx.restore();
      }
      box(o.w*.18,0,o.w*.64,y*.12,motionColor(o),3);
    }
    box(o.w*.09,y*.85,o.w*.82,y*.13,"#3d313c",4);
    box(o.w*.17,y*.17,o.w*.66,y*.19,"#333041",3);
    disk(x,y*.26,unit*.12,"#d1ac78");disk(x,y*.26,unit*.059,"#48323b");
    return;
  }
  const ground=o.ropeView==="ground",center=ground?y*.7:y*.52;
  const rx=o.w*.31,ry=ground?y*.15:y*.35,stroke=Math.max(2,unit*.095);
  for(let i=0;i<3;i++){
    const scale=1-i*.19;
    const points=Array.from({length:35},(_,n)=>{
      const angle=Math.PI*2*n/34;
      return [x+Math.cos(angle)*rx*scale,center+Math.sin(angle)*ry*scale-i*(ground?y*.074:0)];
    });
    path(points,"#4d3025",stroke+2);path(points,o.motionArt?motionColor(o):i===1?"#bb8852":"#d5a676",stroke);
    if(o.motionArt)for(let k=0;k<32;k+=3){
      path(points.slice(k,k+2),"#fff5cbc0",Math.max(1,stroke*.4));
    }
    path(points.slice(17,29),"#f3d09a",Math.max(1,stroke*.23));
  }
  const end=ground?[[x+rx*.72,center],[o.w*.88,y*.81],[o.w*.96,y*.75]]:
    [[x+rx*.73,y*.7],[o.w*.84,y*.82],[o.w*.91,y*.96]];
  path(end,"#473027",stroke+2);path(end,"#ce995b",stroke);
}
function drawEditorRopes(ctx,runtime,opacity=()=>1){
  for(const o of runtime.level.objects)if(o.enabled&&o.type==="rope"){
    const post=editorRopePost(runtime,o);
    if(!post){
      if(o.ropeEndPostId&&!o.ropePrebound)editorPaintOpacity(ctx,opacity(o),()=>drawEditorTiePreview(ctx,runtime,o));
      continue;
    }
    const base=editorRopeLine(o,post);
    const line=editorRopeCanSwing(o,base)?editorRopeSwingLine(base,runtime.states.get(o.id)?.ropeAngle):base;
    if(line.length<15)continue;
    const state=runtime.states.get(o.id);
    const grip=runtime.actors.find(actor=>actor.ropeClimb?.id===o.id)?.ropeClimb;
    const age=runtime.time-(state?.ropeTailTime??-Infinity);
    const fade=grip?1:Math.exp(-age*3.5);
    const tail=!o.ropeEndPostId&&fade>.015?{
      grip:grip?.at??state.ropeTailAt,
      lag:editorClamp(-(state.ropeAngularSpeed||0)*.62,-1.2,1.2)*fade,
      strength:Math.min(1.25,Math.abs(state.ropeTailSpeed||0)*.55+.25+Math.abs(state.ropeAngularSpeed||0)*.25)*fade
    }:null;
    editorPaintOpacity(ctx,opacity(o),()=>
      editorDrawRopeLine(ctx,line,runtime.time,grip?(o.ropeMode==="supported"?2:5):0,tail));
  }
}
const editorMachineUse=["waterSplitter","powerRouter","magnet","airDuct","mirror","winch","bell","planter"];
const editorMachineSignals=["waterWheel","powerBranch","beamSensor","massScale","listener","planter"];
const editorMachineControls=["magnet","fan","beamSource","freezer"];
const machineNum=(key,label,value,min,max,step=1)=>({key,label,value,min,max,step});
const machineBool=(key,label,value=false)=>({key,label,value});
const machineOption=(key,label,value,choices)=>({key,label,value,choices});
const machineRef=(key,label,targets)=>({key,label,value:"",targets});
const branchChoice=()=>machineOption("startBranch","Výchozí větev","a",[["a","A"],["b","B"]]);
const directionChoice=()=>machineOption("direction","Směr","right",[["right","Doprava"],["down","Dolů"],["left","Doleva"],["up","Nahoru"]]);
const machineTime=(key,label,value)=>machineNum(key,label,value,0,60,.1);
const machineRange=(value=240)=>machineNum("machineRange","Dosah (px)",value,20,1600,20);
const waterTarget=["waterTap","waterSplitter","waterTank","waterWheel","planter","lava","block"];
const opticNames={beamSource:"Zdroj paprsku",mirror:"Otočné zrcadlo",beamSensor:"Světelné čidlo",rayFilter:"Barevný filtr",rayFork:"Rozdělovač světla",rayPrism:"Hranol"};
const lightColors={white:"#fff8de",red:"#ff5055",green:"#65ff94",blue:"#509fff",gold:"#ffcf53",violet:"#da7aff"};
const colorList=[["white","Bílá"],["red","Červená"],["green","Zelená"],["blue","Modrá"],["gold","Zlatá"],["violet","Fialová"]];
const frostCells=[[19,24,329,324],[373,102,332,189],[735,30,322,318],[1088,104,341,188],[19,379,329,320],[372,453,333,187],[734,380,323,319],[1087,454,342,186],[19,731,330,330],[373,813,331,187],[730,730,330,332],[1090,812,338,189]],frostArt=new Map();
const frostSheet=typeof Image==="function"?new Image():null;
if(frostSheet){if(typeof SceneArt!=="undefined")SceneArt.defer(frostSheet,"/panacek-editor/assets/rewards/frost44-0.webp");else frostSheet.src="/panacek-editor/assets/rewards/frost44-0.webp";}
["Zima","Jaro","Les","Podzim","Stroje","Léto"].forEach((name,i)=>{
 for(const type of ["waterWheel","freezer"]){
 const wheel=type==="waterWheel",id="frost-"+type+"-"+i;
 frostArt.set(id,i*2+Number(!wheel));
 editorMachineCatalog.push({id,assetStyle:id,label:(wheel?"Vodní kolo":"Mrazicí tryska")+" · "+name,type,group:"Vodní okruh",section:"Kola a mráz",w:wheel?100:80,h:wheel?100:46})
 }
});
function frostAim(o,water,fill){
 if(!water)return null;
 const center=editorMachinePoint(o),x=editorClamp(editorLocalPoint(water,center).x,0,water.w);
 const end=editorWorldPoint(water,x,water.type==="waterTank"?water.h*(1-(fill??water.initialFill??0)/100):0);
 const b=editorLocalPoint(o,end),distance=editorMachineDistance(center,end);
 return {angle:Math.atan2(b.y-o.h/2,b.x-o.w/2),distance,end,start:editorMachinePos(center,end,Math.min(1,o.w*.47/Math.max(.01,distance)))}
}
function paintFrost(c,o,s){
 (typeof SceneArt!=="undefined"?SceneArt.watch(frostSheet):frostSheet);if(!frostSheet?.naturalWidth)return;
 const wheel=o.type==="waterWheel",w=wheel?Math.min(o.w,o.h):o.w,h=wheel?w:o.h;
 c.save();c.translate(o.w/2,o.h/2);c.rotate(wheel?s.rotation||0:(o.previewAim||s.frostAim)?.angle||0);
 c.imageSmoothingEnabled=true;c.imageSmoothingQuality="high";
 c.drawImage(frostSheet,...frostCells[frostArt.get(o.assetStyle)],-w/2,-h/2,w,h);c.restore()
}
function drawFrostJet(c,aim,t){
 const a=aim.start,b=aim.end,d=editorMachineDistance(a,b);
 if(d<1)return;
 c.save();c.translate(a.x,a.y);c.rotate(Math.atan2(b.y-a.y,b.x-a.x));
 const g=c.createLinearGradient(0,0,d,0);g.addColorStop(0,"#acffffbb");g.addColorStop(1,"#65caff22");
 c.fillStyle=g;c.beginPath();c.moveTo(0,-3);c.lineTo(d,-13);c.lineTo(d,13);c.lineTo(0,3);c.fill();
 c.strokeStyle="#ddffff";c.lineWidth=1.3;c.beginPath();
 for(let i=0;i<18;i++){
 const u=(i*.618+t*180/d)%1,x=u*d,y=Math.sin(i*17+u*2)*(2+u*10);
 c.moveTo(x,y);c.lineTo(Math.min(d,x+4),y);if(i%3===0){c.moveTo(x+2,y-2);c.lineTo(x+2,y+2)}
 }
 c.stroke();c.restore()
}
const gardenCells=[[56,12,206,267],[325,81,286,190],[642,0,204,296],[937,11,207,270],[1209,83,284,194],[1529,0,218,296],[52,308,207,269],[322,374,285,195],[639,296,220,295],[927,308,221,270],[1207,379,283,194],[1531,296,218,295],[53,607,206,268],[318,671,286,197],[637,591,225,296],[930,606,205,270],[1198,671,300,203],[1524,591,231,296]],gardenArt=new Map();
const gardenSheet=typeof Image==="function"?new Image():null;
if(gardenSheet){if(typeof SceneArt!=="undefined")SceneArt.defer(gardenSheet,"/panacek-editor/assets/rewards/garden43-0.webp");else gardenSheet.src="/panacek-editor/assets/rewards/garden43-0.webp";}
["Zima","Jaro","Les","Podzim","Stroje","Léto"].forEach((name,i)=>{
 for(const type of ["seed","planter"]){
 const seed=type==="seed",id="garden-"+type+"-"+i;
 gardenArt.set(id,i*3);
 editorMachineCatalog.push({id,assetStyle:id,label:(seed?"Semínko":"Květináč")+" · "+name,type,group:"Růst",section:"Kouzelná zahrada",w:seed?26:72,h:seed?34:49})
 }
});
function paintGarden(c,o,s){
 (typeof SceneArt!=="undefined"?SceneArt.watch(gardenSheet):gardenSheet);if(!gardenSheet?.naturalWidth)return;
 const i=gardenArt.get(o.assetStyle),w=o.w,h=o.h;
 if(o.type==="seed"){c.drawImage(gardenSheet,...gardenCells[i],0,0,w,h);return}
 c.drawImage(gardenSheet,...gardenCells[i+1],0,0,w,h);
 if(!s.planted&&!s.growth)return;
 const fraction=editorClamp((s.growth||0)/o.growWater,0,1);
 if(!fraction){c.drawImage(gardenSheet,...gardenCells[i],w*.4,-h*.23,w*.2,h*.39);return}
 const [sx,sy,sw,sh]=gardenCells[i+2],route=editorPlantRoute(o),span=route.length*fraction;
 const width=editorClamp(w*.67,28,80),unit=width*sh/sw;
 function branch(a,b,total){
  const length=Math.hypot(b.x-a.x,b.y-a.y);
  if(!length)return;
  c.save();c.translate(a.x,a.y);c.rotate(Math.atan2(b.x-a.x,a.y-b.y));
  const full=total||length,step=full/Math.max(1,Math.round(full/unit)),count=Math.ceil(length/step);
  for(let k=0;k<count;k++){
   const n=Math.min(step,length-k*step),crop=sh*n/Math.max(step,unit*.6),leafW=width*Math.min(1,Math.max(.24,step/(unit*.6)));
   c.drawImage(gardenSheet,sx,sy+sh-crop,sw,crop,-leafW/2,-k*step-n,leafW,n+1)
  }
  c.restore()
 }
 branch({x:w/2,y:h*.16},{x:w/2,y:0});
 for(const leg of route.segments){
  if(leg.start>=span)break;
  const end=leg.start+leg.span<=span?leg.to:editorPlantPointAt(route,span);
  branch(editorLocalPoint(o,leg.from),editorLocalPoint(o,end),leg.span)
 }
}
function gardenSeed(r,o){
 return r.level.objects.find(item=>item.type==="seed"&&(!o.seedTarget||item.id===o.seedTarget)&&r.collected.has(item.id)&&!r.spentPower.has(item.id))
}
const soundCells=[[80,12,220,319],[439,9,272,324],[850,13,218,318],[1207,9,274,324],[82,353,219,319],[435,350,277,325],[850,353,218,319],[1207,350,275,325],[78,695,225,318],[439,691,273,325],[846,695,226,318],[1205,691,277,325]],soundArt=new Map();
const soundSheet=typeof Image==="function"?new Image():null;
if(soundSheet){if(typeof SceneArt!=="undefined")SceneArt.defer(soundSheet,"/panacek-editor/assets/rewards/sound42-0.webp");else soundSheet.src="/panacek-editor/assets/rewards/sound42-0.webp";}
["Zima","Jaro","Les","Podzim","Stroje","Léto"].forEach((name,i)=>{
 for(const type of ["bell","listener"]){
 const bell=type==="bell",id="sound-"+type+"-"+i;
 soundArt.set(id,i*2+Number(!bell));
 editorMachineCatalog.push({id,assetStyle:id,label:(bell?"Zvonek":"Zvukový přijímač")+" · "+name,type,group:"Zvuk",section:"Zvonky a přijímače",w:bell?36:60,h:bell?52:70})
 }
});
function paintSound(c,o,s,t){
 (typeof SceneArt!=="undefined"?SceneArt.watch(soundSheet):soundSheet);if(!soundSheet?.naturalWidth)return;
 const i=soundArt.get(o.assetStyle),bell=o.type==="bell",age=t-(s.ringAt??-100);
 c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality="high";
 if(bell&&age>=0&&age<.65){
 c.translate(o.w*.5,o.h*.14);c.rotate(Math.sin(age*24)*(.65-age));c.translate(-o.w*.5,-o.h*.14)
 }
 c.drawImage(soundSheet,...soundCells[i],0,0,o.w,o.h);
 if(!bell&&(s.pressed||s.heardUntil>t)){
 const x=o.w*.43,y=o.h*.82,r=o.w*(.20+.022*Math.sin(t*9)),g=c.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,"#ffffff");g.addColorStop(.4,"#62fff3da");g.addColorStop(1,"#24faff00");c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
 }
 c.restore()
}
const bellPitch=listener=>machineOption("bellPitch","Tón",listener?"all":"mid",[...(listener?[["all","Všechny tóny"]]:[]),["low","Nízký"],["mid","Střední"],["high","Vysoký"]]);
// BEGIN HOIST CONTRACT v1
const hoistParts={massScale:["Tlaková váha",120,44,5],winch:["Naviják s hákem",100,64,0],ropePulley:["Vodicí kladka",48,48,2],ropeEye:["Oko pro hák",26,26,3],metalWeight:["Kovové závaží",54,54,4]};
const hoistArt=new Map(),hoistCells=[[[16, 26, 445, 279], [464, 8, 161, 304], [692, 8, 299, 304], [1024, 36, 245, 267], [1303, 8, 307, 293], [18, 335, 443, 295], [462, 331, 165, 305], [687, 330, 302, 305], [1022, 353, 250, 277], [1300, 331, 312, 299], [14, 664, 448, 287], [463, 649, 164, 309], [688, 653, 299, 306], [1015, 670, 263, 277], [1302, 645, 310, 304]], [[4, 42, 409, 260], [444, 7, 166, 303], [680, 16, 296, 291], [1015, 24, 261, 278], [1328, 7, 288, 297], [5, 368, 408, 256], [445, 331, 165, 305], [681, 339, 296, 292], [1017, 348, 260, 282], [1327, 332, 289, 297], [5, 693, 409, 260], [445, 657, 165, 305], [681, 666, 296, 291], [1007, 677, 281, 277], [1328, 659, 288, 297]]];
const hoistSheets=[0,1].map(i=>{
 if(typeof Image!=="function")return null;
 const img=new Image(),url="/panacek-editor/assets/rewards/winch40-"+i+".webp";if(typeof SceneArt!=="undefined")SceneArt.defer(img,url);else img.src=url;return img
});
for(const [type,[title,w,h]] of Object.entries(hoistParts)){
 editorMachineTypes.add(type);
 ["Zima","Jaro","Les","Podzim","Stroje","Léto"].forEach((name,i)=>{
 const id="hoist-"+type+"-"+i;
 hoistArt.set(id,i);
 editorMachineCatalog.push({id,assetStyle:id,label:title+" · "+name,type,group:"Mechanismy",section:"Navijáky",w,h})
 })
}
const scaleCells=[[8,196,607,223],[639,207,607,214],[7,550,611,229],[637,554,610,226],[9,937,602,225],[634,934,613,228]];
const scaleSheet=typeof Image==="function"?new Image():null;
if(scaleSheet){if(typeof SceneArt!=="undefined")SceneArt.defer(scaleSheet,"/panacek-editor/assets/rewards/scale41-0.webp");else scaleSheet.src="/panacek-editor/assets/rewards/scale41-0.webp";}
function paintScale(c,o,s){
 (typeof SceneArt!=="undefined"?SceneArt.watch(scaleSheet):scaleSheet);if(!scaleSheet?.naturalWidth)return;
 const i=hoistArt.get(o.assetStyle),ratio=editorClamp((s?.mass||0)/o.massThreshold,0,1);
 c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality="high";
 c.drawImage(scaleSheet,...scaleCells[i],0,0,o.w,o.h);
 c.translate(o.w*.5,o.h*[.69,.69,.70,.65,.62,.66][i]);
 c.rotate((ratio-.5)*2.46);
 const r=o.h*.265;
 c.fillStyle=ratio===1?"#16714b":"#992c1e";
 c.beginPath();c.moveTo(-r*.14,0);c.lineTo(0,-r);c.lineTo(r*.14,0);c.fill();
 c.beginPath();c.arc(0,0,r*.17,0,Math.PI*2);c.fill();c.restore()
}
function hoistSprite(c,i,part,x,y,w,h,angle=0){
 const n=Math.floor(i/3),img=hoistSheets[n];
 (typeof SceneArt!=="undefined"?SceneArt.watch(img):img);if(!img?.naturalWidth)return;
 c.save();c.translate(x,y);c.rotate(angle);c.imageSmoothingEnabled=true;c.imageSmoothingQuality="high";
 c.drawImage(img,...hoistCells[n][i%3*5+part],-w/2,-h/2,w,h);c.restore()
}
function hoistRoute(r,o){
 const pose=item=>r.objectAt?r.objectAt(item):item;
 const start=editorMachinePoint(pose(o)),candidate=o.pulleyTarget&&editorMachineFind(r,o.pulleyTarget);
 const wheel=candidate?.type==="ropePulley"?candidate:null;
 const anchor=wheel?editorMachinePoint(pose(wheel)):start;
 return {start,wheel,anchor,fixed:editorMachineDistance(start,anchor)}
}
function drawHoist(c,r,o,id,preview=false){
 const i=hoistArt.get(o.assetStyle)??0,eye=id&&editorMachineFind(r,id);
 if(!eye&&!hoistArt.has(o.assetStyle)&&!o.pulleyTarget)return;
 const {start,wheel,anchor,fixed}=hoistRoute(r,o);
 const b=eye?editorHoistEye(r,eye):{x:anchor.x,y:anchor.y+(wheel?45:o.h/2+27)};
 const angle=Math.atan2(anchor.x-b.x,b.y-anchor.y);
 c.save();c.lineCap="round";
 if(preview&&eye&&fixed+editorMachineDistance(anchor,b)>o.ropeMax)c.setLineDash([6,5]);
 const h=Math.min(36,eye?eye.h*1.25:32),inset=Math.min(h*.68,editorMachineDistance(anchor,b));
 c.beginPath();c.moveTo(start.x,start.y);c.lineTo(anchor.x,anchor.y);c.lineTo(b.x+Math.sin(angle)*inset,b.y-Math.cos(angle)*inset);
 for(const [color,width] of [["#472435",5],["#d69a58",3.6],["#fff1c1",1.3]]){
 c.strokeStyle=color;c.lineWidth=width;if(width===1.3)c.setLineDash([1,4]);c.stroke()
 }
 c.restore();
 if(wheel)hoistSprite(c,hoistArt.get(wheel.assetStyle)??i,2,anchor.x,anchor.y,wheel.w,wheel.h,r.states?.get(wheel.id)?.spin||0);
 hoistSprite(c,i,1,b.x+Math.sin(angle)*h*.29,b.y-Math.cos(angle)*h*.29,h*.54,h,angle)
}

// Winch study: the Jaro atlas cell is byte-identical to the approved
// utility study. Render-only displacement/angle cache; never part of save state.
const hoistCrankVisual=new WeakMap();
function editorHoistCrankSupported(o){return o?.type==="winch"&&o.assetStyle==="hoist-winch-1"&&!o.workshop;}
function editorHoistCrankUpdate(o,s,delta,time){
 if(!editorHoistCrankSupported(o))return;
 const prev=hoistCrankVisual.get(s)||{angle:0,time:-Infinity};
 if(Math.abs(delta)>1e-6)hoistCrankVisual.set(s,{angle:prev.angle+delta/Math.max(3,o.w*.10),time});
}
function editorHoistCrankPose(o,s){
 const angle=hoistCrankVisual.get(s)?.angle||0,pivot=[358,94];
 const vector=[6*Math.cos(angle)+31*Math.sin(angle),77*Math.cos(angle)];
 const end=[pivot[0]+vector[0],pivot[1]+vector[1]];
 return {angle,pivot,vector,end,grip:[(end[0]+69)*o.w/443,end[1]*o.h/295],movedAt:hoistCrankVisual.get(s)?.time??-Infinity};
}
function paintHoistCrank(c,o,s){
 const img=hoistSheets[0];
 (typeof SceneArt!=="undefined"?SceneArt.watch(img):img);
 if(!img?.naturalWidth)return;
 const [ox,oy]=hoistCells[0][5],p=editorHoistCrankPose(o,s),{pivot,vector,end}=p;
 const part=(x,y,w,h,dx=x,dy=y)=>c.drawImage(img,ox+x,oy+y,w,h,dx,dy,w,h);
 c.save();c.scale(o.w/443,o.h/295);c.imageSmoothingEnabled=true;c.imageSmoothingQuality="high";
 part(0,0,443,80);part(0,80,350,115);part(0,195,443,100);
 c.save();c.translate(...pivot);c.rotate(Math.atan2(-vector[0],vector[1]));
 c.scale(1,Math.hypot(...vector)/Math.hypot(6,77));c.rotate(-Math.atan2(-6,77));
 part(350,80,26,110,350-pivot[0],80-pivot[1]);c.restore();part(340,81,29,28);
 c.drawImage(img,ox+374,oy+149,15,44,end[0]+10,end[1]-22,33,44);
 part(389,149,54,44,end[0]+43,end[1]-22);c.restore();
}
function editorHoistImage(o){
 const i=hoistArt.get(o?.assetStyle);
 return i==null?null:o.type==="massScale"?scaleSheet:hoistSheets[Math.floor(i/3)];
}
function editorHoistLoad(eye){
 return eye?.type==="metalWeight"?eye.id:eye?.type==="ropeEye"?eye.carriedTarget:"";
}
function editorHoistModern(runtime,o){
 return hoistArt.has(o.assetStyle)||!!o.pulleyTarget||
   editorMachineFind(runtime,o.ropeTarget)?.type==="metalWeight"||runtime.states?.get(o.id)?.hoistModern===true;
}
function editorHoistEye(runtime,eye){
 if(eye.type==="metalWeight")return editorWorldPoint(runtime.objectAt(eye),eye.w/2,eye.h*.12);
 return editorMachineEye(runtime,eye);
}
function editorHoistTarget(runtime,eye){
 const target=editorMachineFind(runtime,editorHoistLoad(eye)),state=target&&runtime.states?.get(target.id);
 return target&&["crate","metalWeight","moving","lift"].includes(target.type)&&state?.brokenAt==null&&(!runtime.states||state)?target:null;
}
function editorHoistAdopt(runtime,o,s){
 // Checkpoints from before ownership tracking have a heldLoad and suspended
 // state but no owner. Adopt only the matching still-connected load.
 if(!s?.heldLoad||!s.eyeId||!s.ropeMode)return;
 const held=runtime.states.get(s.heldLoad),eye=editorMachineFind(runtime,s.eyeId);
 if(held?.suspended&&!held.hoistOwner&&editorHoistLoad(eye)===s.heldLoad){held.hoistOwner=o.id;s.hoistModern=true;}
}
function editorHoistRelease(runtime,o,s){
 editorHoistAdopt(runtime,o,s);
 const held=runtime.states.get(s.heldLoad);
 if(held&&held.hoistOwner===o.id){if(held.suspended)held.suspended=false;delete held.hoistOwner;}
 s.heldLoad=null;s.ropeMode=null;s.eyeId=null;s.hoistModern=false;
}
function editorHoistUse(runtime,o,s){
 editorHoistAdopt(runtime,o,s);
 if(s.ropeMode==="reel"){s.ropeMode="pay";return;}
 if(s.ropeMode==="pay"){editorHoistRelease(runtime,o,s);return;}
 const {anchor,fixed,wheel}=hoistRoute(runtime,o);
 if(o.pulleyTarget&&!wheel){runtime.notice="Chybí vodicí kladka.";return;}
 const candidates=runtime.level.objects.filter(eye=>eye.enabled&&
   (eye.type==="ropeEye"||eye.type==="metalWeight"&&o.ropeTarget===eye.id)&&(!o.ropeTarget||eye.id===o.ropeTarget))
   .map(eye=>({eye,target:editorHoistTarget(runtime,eye),point:editorHoistEye(runtime,eye)}))
   .filter(({target,point})=>target&&!runtime.states.get(target.id)?.suspended&&!runtime.states.get(target.id)?.hoistOwner&&fixed+editorMachineDistance(anchor,point)<=o.ropeMax)
   .sort((a,b)=>editorMachineDistance(anchor,a.point)-editorMachineDistance(anchor,b.point));
 const selected=candidates[0];
 if(!selected){runtime.notice="V dosahu není volné oko.";return;}
 if(o.ropeAxis!=="x"){
   s.heldLoad=selected.target.id;
   Object.assign(runtime.states.get(s.heldLoad),{suspended:true,fallSpeed:0,hoistOwner:o.id});
 }
 Object.assign(s,{eyeId:selected.eye.id,ropeMode:"reel",ropeOrigin:selected.point,hoistModern:true});
}
// Same main-editor minimum is the eye-to-pulley distance; cap the final
// movement at that radius rather than crossing it by up to one frame.
function editorHoistReelGoal(a,b,min,axis){
 const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
 if(d<=min)return b;
 if(axis==="x")return {x:a.x+Math.sign(dx)*Math.sqrt(Math.max(0,min*min-dy*dy)),y:b.y};
 if(axis==="y")return {x:b.x,y:a.y+Math.sign(dy)*Math.sqrt(Math.max(0,min*min-dx*dx))};
 return {x:a.x+dx/d*min,y:a.y+dy/d*min};
}
function editorHoistAdvance(runtime,o,s,dt){
 editorHoistAdopt(runtime,o,s);
 const eye=editorMachineFind(runtime,s.eyeId),target=editorHoistTarget(runtime,eye),route=hoistRoute(runtime,o);
 if(!target||s.heldLoad&&s.heldLoad!==target.id||o.pulleyTarget&&!route.wheel){editorHoistRelease(runtime,o,s);return;}
 const point=editorMachinePoint(runtime.objectAt(target)),a=route.anchor,b=editorHoistEye(runtime,eye);
 const min=Math.max(0,o.ropeMin||0);
 if(s.ropeMode==="reel"&&editorMachineDistance(a,b)<=min+.0001)return;
 let goal=s.ropeMode==="reel"?editorHoistReelGoal(a,b,min,o.ropeAxis):s.ropeOrigin;
 if(!goal){editorHoistRelease(runtime,o,s);return;}
 // Paying out must not overshoot the original maximum total rope length.
 const remaining=Math.max(0,o.ropeMax-route.fixed),distance=editorMachineDistance(a,goal);
 if(s.ropeMode==="pay"&&distance>remaining&&distance){goal=editorMachinePos(a,goal,remaining/distance);}
 editorMachineDrag(runtime,target,{x:goal.x+point.x-b.x,y:goal.y+point.y-b.y},dt,o.machineForce,runtime.solids(false),o.ropeAxis);
 editorHoistCrankUpdate(o,s,editorMachineDistance(a,b)-editorMachineDistance(a,editorHoistEye(runtime,eye)),runtime.time);
 if(route.wheel){
   const state=runtime.states.get(route.wheel.id);
   if(state)state.spin=(state.spin||0)+(editorMachineDistance(a,b)-editorMachineDistance(a,editorHoistEye(runtime,eye)))*2/route.wheel.w;
 }
}
function editorHoistPreview(ctx,level,preview,opacity=()=>1){
 const runtime=preview||{level,objectAt:item=>item};
 for(const o of level.objects)if(o.enabled&&o.type==="winch"&&editorHoistModern(runtime,o)){
   editorPaintOpacity(ctx,opacity(o),()=>drawHoist(ctx,runtime,o,preview?.states.get(o.id)?.eyeId||o.ropeTarget,true));
 }
}
// END HOIST CONTRACT v1
const opticSkins=new Map();
for(const [type,title] of Object.entries(opticNames)){
 editorMachineTypes.add(type);
 airThemes.forEach((name,i)=>{
 const id="opt-"+type+"-"+i;
 opticSkins.set(id,i);
 editorMachineCatalog.push({id,assetStyle:id,label:title+" · "+["Zima","Jaro","Les","Podzim","Stroje","Léto"][i],type,group:"Optika",section:"Optika",w:72,h:72})
 })
}
function traceLight(r,source,solids){
 const state=r.states.get(source.id),segments=state.beams=[];
 if(!state.active)return;
 const pose=o=>r.objectAt?r.objectAt(o):o;
 const src=pose(source),a=editorMachinePoint(src),[dx,dy]=editorFlowVectors[src.direction]||[1,0];
 const tip=editorWorldPoint(src,src.w/2+dx,src.h/2+dy);
 const pending=[{a,angle:Math.atan2(tip.y-a.y,tip.x-a.x),color:source.rayColor||"white",length:source.machineRange,last:source.id,depth:0}];
 const devices=r.level.objects.filter(o=>o.enabled&&opticNames[o.type]&&o.type!=="beamSource").map(pose);
 const width=source.rayWidth||3;
 while(pending.length&&segments.length<64){
  const {a,angle,color,length,last,depth}=pending.shift();
  const x=Math.cos(angle),y=Math.sin(angle);
  let d=length,hit=null;
  for(const o of devices){
   if(o.id===last)continue;
   const p=editorMachinePoint(o),u=p.x-a.x,v=p.y-a.y;
   let t=u*x+v*y;
   if(o.type==="mirror"){
    const m=editorMirrorAngle(r,o),tx=Math.cos(m),ty=Math.sin(m),det=x*ty-y*tx;
    if(Math.abs(det)<1e-7)continue;
    t=(u*ty-v*tx)/det;
    if(Math.abs((u*y-v*x)/det)>Math.min(o.w,o.h)*.49)continue
   }else if(Math.abs(u*y-v*x)>Math.min(o.w,o.h)*.36+width/2)continue;
   if(t>.001&&t<d){hit=o;d=t}
  }
  for(const part of solids){
   if(part.source.id===source.id)continue;
   const poly=part.polygon;
   if(insidePolygon(a,poly)){d=0;hit=null;break}
   for(let j=0;j<poly.length;j++){
    const [px,py]=poly[j],[qx,qy]=poly[(j+1)%poly.length],tx=qx-px,ty=qy-py,det=x*ty-y*tx;
    if(Math.abs(det)<1e-8)continue;
    const u=px-a.x,v=py-a.y,t=(u*ty-v*tx)/det,k=(u*y-v*x)/det;
    if(t>=0&&t<d&&k>=0&&k<=1){d=t;hit=null}
   }
  }
  const b={x:a.x+x*d,y:a.y+y*d};
  const inset=depth===0&&opticSkins.has(src.assetStyle)?Math.min(d,Math.min(src.w,src.h)*.435):0;
  segments.push([{x:a.x+x*inset,y:a.y+y*inset},b,color,width]);
  if(!hit)continue;
  const hs=r.states.get(hit.id);
  if(hit.type==="beamSensor"){
   if(!hit.senseColor||hit.senseColor==="any"||hit.senseColor===color)hs.lit=true;
   continue
  }
  if(depth>=15||length-d<.01)continue;
  const send=(angle,color)=>pending.push({a:b,angle,color,length:length-d,last:hit.id,depth:depth+1});
  if(hit.type==="mirror")send(2*editorMirrorAngle(r,hit)-angle,color);
  if(hit.type==="rayFilter")send(angle,hit.filterColor||"red");
  if(hit.type==="rayFork"){send(angle,color);send(angle+(hit.forkSide==="left"?-1:1)*Math.PI/2,color)}
  if(hit.type==="rayPrism"){
   if(color==="white")["red","green","blue"].forEach((col,j)=>send(angle+(j-1)*hit.spreadAngle*Math.PI/180,col));
   else send(angle,color)
  }
 }
}
function lightStrokes(c,beams,time){
 c.save();c.lineCap="round";
 for(const [a,b,color,w] of beams||[]){
 const ink=lightColors[color]||lightColors.white;
 c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);
 for(const [size,col] of [[w+10,ink+"20"],[w+4,ink+"60"],[w,ink],[w*.32,"#ffffffce"]]){
 c.lineWidth=size;c.strokeStyle=col;c.stroke()}
 const p=editorMachinePos(a,b,(time*.75)%1);
 c.fillStyle="#ffffffe0";c.beginPath();c.arc(p.x,p.y,w*.45+1,0,7);c.fill()
 }
 c.restore()
}
function opticPreview(c,level,preview,opacity,time){
 if(!level.objects.some(o=>o.enabled&&o.type==="beamSource"))return;
 const states=new Map(),r={level,states};
 for(const o of level.objects)if(opticNames[o.type])states.set(o.id,{active:true,mirrorAngle:preview?.states.get(o.id)?.mirrorAngle});
 const solids=preview?preview.solids(false):[...level.blocks,...level.objects].filter(o=>o.enabled&&!o.roleDecoration&&["block","crate","crumble","metalWeight","chest","oneWay","gate","moving","lift","bridge","massScale","snowGlobe"].includes(o.type)).flatMap(source=>editorBlockPolygons(source).map(polygon=>({source,polygon})));
 for(const o of level.objects)if(o.enabled&&o.type==="beamSource"){
 const live=preview?.states.get(o.id);
 const active=live?.active??(o.mode==="always"&&!level.objects.some(w=>w.type==="cable"&&w.cableInputId===o.id));
 if(active&&live?.beams?.length)states.get(o.id).beams=live.beams;
 else traceLight(r,o,solids);
 c.save();c.globalAlpha*=opacity(o)*(active?1:.6);if(!active)c.setLineDash([8,6]);
 lightStrokes(c,states.get(o.id).beams,time);c.restore()
 }
}
const paintedDevices=Array.from({length:3},(_,i)=>{
 if(typeof Image!=="function")return null;
 const img=new Image(),url="/panacek-editor/assets/rewards/paint39-"+i+".webp";img.decoding="async";if(typeof SceneArt!=="undefined")SceneArt.defer(img,url);else img.src=url;return img
});
const paintedCells=[[[0, 35, 307, 255], [317, 123, 308, 73], [638, 3, 292, 301], [958, 8, 279, 298], [24, 320, 265, 298], [323, 320, 296, 297], [655, 317, 256, 298], [947, 317, 303, 296], [5, 662, 302, 258], [317, 755, 308, 73], [639, 631, 290, 301], [957, 633, 283, 299], [19, 948, 277, 296], [323, 948, 296, 296], [651, 951, 263, 293], [948, 951, 300, 291]], [[8, 56, 297, 244], [318, 112, 307, 109], [639, 2, 289, 306], [958, 8, 283, 297], [18, 319, 278, 303], [325, 320, 293, 301], [647, 331, 271, 278], [943, 326, 309, 278], [6, 680, 299, 246], [318, 735, 307, 115], [640, 631, 292, 303], [951, 635, 300, 294], [23, 946, 274, 304], [325, 945, 294, 303], [646, 957, 267, 279], [942, 958, 310, 274]], [[4, 9, 302, 298], [316, 114, 309, 93], [635, 4, 298, 303], [954, 1, 288, 306], [14, 319, 287, 299], [325, 319, 290, 300], [650, 324, 267, 286], [945, 325, 305, 285], [7, 634, 301, 300], [316, 736, 309, 95], [635, 631, 298, 303], [949, 630, 298, 304], [15, 946, 284, 300], [325, 946, 290, 299], [649, 953, 268, 284], [944, 949, 308, 289]]];
const glassCache=new Map();
function glassTint(img,x,y,w,h,col){
 const key=[img.src,x,y,col].join(":");
 if(glassCache.has(key))return glassCache.get(key);
 const cv=document.createElement("canvas");cv.width=w;cv.height=h;
 const ctx=cv.getContext("2d");ctx.drawImage(img,x,y,w,h,0,0,w,h);
 const raw=ctx.getImageData(0,0,w,h),data=raw.data;
 const queue=[Math.floor(h/2)*w+Math.floor(w/2)],seen=new Uint8Array(w*h),rgb=[1,3,5].map(i=>parseInt(col.slice(i,i+2),16));
 while(queue.length){
 const k=queue.pop();if(seen[k])continue;seen[k]=1;
 const a=k*4,u=k%w,v=Math.floor(k/w);
 if(u<w*.12||u>w*.88||v<h*.12||v>h*.87||data[a+3]<120)continue;
 const l=Math.min(data[a],data[a+1],data[a+2]);
 if(l<146||Math.max(data[a],data[a+1],data[a+2])-l>45)continue;
 const highlight=.06+.52*Math.max(0,1-Math.abs(u/w+v/h-.89)*14);
 for(let j=0;j<3;j++)data[a+j]=Math.min(255,l/228*(rgb[j]*(1-highlight)+255*highlight));
 queue.push(k-1,k+1,k-w,k+w)
 }
 ctx.putImageData(raw,0,0);glassCache.set(key,cv);return cv
}

function paintDevice(c,o,s,time){
 const magnet=o.type==="magnet",theme=(magnet?magnetArt:opticSkins).get(o.assetStyle),index=theme>>1;
 const img=paintedDevices[index];
 (typeof SceneArt!=="undefined"?SceneArt.watch(img):img);if(!img?.naturalWidth)return;
 const part=magnet?(o.mounted?7:6):["beamSource","mirror","beamSensor","rayFilter","rayFork","rayPrism"].indexOf(o.type);
 const [x,y,w,h]=paintedCells[index][(theme%2)*8+part];
 const size=Math.min(o.w,o.h),scale=part===1?size/w:Math.min(o.w/w,o.h/h),W=w*scale,H=h*scale;
 c.save();c.translate(o.w/2,o.h/2);c.imageSmoothingEnabled=true;c.imageSmoothingQuality="high";
 if(part===0){
 if(o.direction==="left")c.scale(-1,1);
 else if(o.direction==="up"||o.direction==="down")c.rotate((o.direction==="up"?-1:1)*Math.PI/2)
 }
 if(part===1)c.rotate((s.mirrorAngle??o.mirrorAngle)*Math.PI/180);

 const align=part===0?[.02,.02,.15,.13,.025,.02][theme]*H:0;
 if(part===3&&typeof document!=="undefined")c.drawImage(glassTint(img,x,y,w,h,lightColors[o.filterColor]||"#ff5055"),-W/2,-H/2,W,H);
 else c.drawImage(img,x,y,w,h,-W/2,-H/2+align,W,H);
 const glow=(x,y,r,col,a)=>{
 c.save();c.globalAlpha*=a;
 const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(.58,col+"bd");g.addColorStop(1,col+"00");
 c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore()};
 const pulse=.83+.17*Math.sin(time*5);
 if(part===0&&s.active!==false)glow(W*.435,0,W*.17,lightColors[o.rayColor]||"#fffada",pulse);
 if(part===2){
 const col=lightColors[o.senseColor]||"#fffcd7";
 if(o.senseColor&&o.senseColor!=="any")glow(0,-H*.04,W*.25,col,.82);
 if(s.lit){glow(0,-H*.04,W*.47,col,pulse);glow(0,-H*.04,W*.23,"#ffffff",pulse)}
 }
 if(magnet&&s.active){
 const push=o.polarity==="push",col=push?"#ff985b":"#80fff0";
 for(const sign of [-1,1]){
 const px=W*sign*(part===7?.254:.35);
 glow(px,.425*H,W*.14,col,pulse*.8);
 for(let j=0;j<2;j++){
 const t=(time*1.6+j/2)%1,d=(.5+(push?t:1-t)*.15)*H;
 c.save();c.globalAlpha*=Math.sin(t*Math.PI);c.strokeStyle=col;c.lineWidth=W*.034;
 c.beginPath();c.moveTo(px-W*.08,d);c.lineTo(px,d+(push?1:-1)*H*.045);c.lineTo(px+W*.08,d);c.stroke();c.restore()
 }}
 }
 c.restore()
}
const machineConfig={
  waterSplitter:[branchChoice(),machineTime("switchDelay","Prodleva přepnutí (s)",.3),
    machineRef("inletTap","Přívodní kohoutek (zobrazení potrubí)",["waterTap"]),
    machineRef("branchA","Výstup A – cíl vody",waterTarget),machineRef("branchB","Výstup B – cíl vody",waterTarget)],
  waterWheel:[machineNum("wheelSpeed","Otáčky za sekundu",1,.1,8,.1),machineTime("stopDelay","Doběh (s)",.25),machineBool("latch","Trvalé sepnutí")],
  powerRouter:[branchChoice(),machineTime("switchDelay","Prodleva přepnutí (s)",.3),
    machineRef("powerSource","Napájecí vstup",["socket","cableInput"]),{key:"leverColor",label:"Barva páky",value:"#ffc766",color:true}],
  powerBranch:[branchChoice(),machineRef("router","Přepínač napájení",["powerRouter"])],
  magnet:[machineOption("polarity","Účinek magnetu","pull",[["pull","Přitahovat"],["push","Odpuzovat"]]),machineBool("mounted","Pevně namontovaný magnet"),machineRange(150),machineNum("machineForce","Rychlost pohybu kovu (px/s)",170,20,650,10),
    machineRef("metalTarget","Spárovat jen s tímto předmětem",["metalWeight","crate"]),
    machineNum("releaseOffset","Posun místa uvolnění (px)",0,-200,200,10)],
  fan:[directionChoice(),machineRange(230),machineNum("windWidth","Šířka proudu (% výdechu)",100,10,300,5),machineNum("machineForce","Rychlost proudu (px/s)",240,20,650,10),
    machineOption("ductMode","Ventilační hadice","off",[["off","Bez hadice"],["fixed","Pevná trasa"],["carry","Hráč vezme u ventilátoru"]]),{...directionChoice(),key:"ductAim",label:"Směr koncovky",value:"up"},machineRef("airOutlet","Archivní koncovka",["airDuct"]),machineBool("pushWeights","Pohyb lehkých předmětů",true),
    machineBool("pushHero","Proud působí na panáčka",true),machineBool("pushShadow","Proud působí na stín",true)],
  airDuct:[directionChoice(),machineBool("fixedDirection","Uzamknout směr koncovky")],
  beamSource:[directionChoice(),machineRange(440),machineOption("rayColor","Barva světla","white",colorList),machineNum("rayWidth","Šířka paprsku (px)",4,1,24)],
  mirror:[machineNum("mirrorAngle","Výchozí úhel (°)",45,0,180,5),machineNum("mirrorStep","Krok (°)",45,5,90,5),
    machineNum("mirrorMax","Horní mez úhlu (°)",135,0,180,5)],
  beamSensor:[machineOption("senseColor","Přijímaná barva","any",[["any","Libovolná"],...colorList])],
  rayFork:[machineOption("forkSide","Odbočení po směru paprsku","right",[["right","Vpravo"],["left","Vlevo"]])],
  rayFilter:[machineOption("filterColor","Výstupní barva","red",colorList)],
  rayPrism:[machineNum("spreadAngle","Odklon krajních paprsků (°)",30,5,85,5)],
  winch:[machineNum("ropeMin","Minimální délka (px)",40,20,1200,20),machineNum("ropeMax","Maximální délka (px)",280,40,1600,20),
    machineNum("machineForce","Rychlost navíjení (px/s)",90,20,650,10),
    machineRef("pulleyTarget","Vodicí kladka",["ropePulley"]),machineRef("ropeTarget","Povolené oko nebo závaží",["ropeEye","metalWeight"]),
    machineOption("ropeAxis","Povolený pohyb","both",[["both","Obě osy"],["x","Vodorovně"],["y","Svisle"]])],
  ropeEye:[machineRef("carriedTarget","Přitahovaný předmět",["crate","metalWeight","moving","lift"])],
  massScale:[machineNum("massThreshold","Prahová hmotnost",3,1,100),machineBool("includeHero","Započítat panáčka",true),
    machineBool("includeShadow","Započítat stín",true)],
  metalWeight:[machineNum("mass","Hmotnost",2,1,50),machineBool("characterPush","Postavy mohou posouvat závaží",true)],
  bell:[bellPitch(false),machineRange(240),machineBool("blockedByWalls","Zdi tlumí signál"),machineBool("portable","Přenosný zvonek",true)],
  listener:[bellPitch(true),machineRange(240),machineTime("pulseDuration","Doba sepnutí (s)",3)],
  freezer:[machineRange(160),machineTime("freezeTime","Doba zamrznutí (s)",1.4),
    machineTime("iceLifetime","Životnost ledu (s)",8),machineRef("freezeTarget","Vodní plocha",["water","waterTank"])],
  planter:[machineRef("seedTarget","Požadované semínko",["seed"]),machineNum("growWater","Množství vody pro růst",45,1,400),
    machineNum("growHeight","Výsledná výška (px)",160,40,640,20),
    machineOption("growTemperature","Požadovaná voda","cold",[["cold","Studená"],["warm","Horká"],["both","Obojí"]])],
  waterTank:[machineBool("hasFloat","Zapnout vodorovný plovák"),machineNum("floatWidth","Šířka plováku (px)",120,20,600,20),
    machineNum("floatHeight","Výška plováku (px)",20,8,100),
    machineNum("fillMultiplier","Násobek rychlosti plnění",1,.1,4,.1),
    machineRef("drainSource","Ovladač výpusti",["lever","switch","button","timedButton","powerBranch"])],
  waterTap:[machineRef("pipeValve","Ventil přívodu",["lever","switch","button","timedButton","powerBranch"]),machineRef("pipeTarget","Potrubí · cíl",["waterTap","waterTank","waterSplitter","waterWheel","planter"]),machineNum("pipeDrop","Koleno pod vývodem (px)",30,0,1500,5),machineBool("hotJetHazard","Horký proud opařuje")],
  water:[machineNum("scaldDuration","Délka opaření a návratu (s)",1.28,.6,4,.05)],
  crate:[machineBool("magnetic","Kovový předmět pro magnet"),machineNum("mass","Hmotnost",1,1,50)]
};
machineConfig.waterTank.push(...machineConfig.water);
function editorMachineSettings(object){
  return Object.fromEntries((object.type==="airDuct"?ventFields(object):machineConfig[object.type]||[]).map(spec=>{
    const value=object[spec.key];
    if(spec.choices)return [spec.key,spec.choices.some(([key])=>key===value)?value:spec.value];
    if(spec.targets)return [spec.key,typeof value==="string"?value:""];
    if(spec.color)return [spec.key,/^#[a-f0-9]{6}$/i.test(value)?value:spec.value];
    if(typeof spec.value==="boolean")return [spec.key,typeof value==="boolean"?value:spec.value];
    return [spec.key,Number.isFinite(value)?editorClamp(value,spec.min,spec.max):spec.value];
  }));
}
const editorMachinePoint=o=>editorWorldPoint(o,o.w/2,o.h/2);
const editorMachinePos=(p,q,t)=>({x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t});
const editorMachineDistance=(p,q)=>Math.hypot(q.x-p.x,q.y-p.y);
function editorMachineFind(runtime,id){
  return [...runtime.level.objects,...runtime.level.blocks].find(o=>o.enabled&&o.id===id);
}
function editorMachineBody(runtime,o,top){
  const state=runtime.states.get(o.id);
  if(o.type==="waterTank"&&o.hasFloat){
    const w=Math.min(o.w,o.floatWidth),h=o.floatHeight;
    return {...o,angle:0,flipX:false,flipY:false,x:o.x+(o.w-w)/2,y:o.y+o.h*(1-state.fill/100)-h,w,h};
  }
  if(state.freezeUntil>runtime.time){
    const fill=o.type==="waterTank"?state.fill:100;
    return {...o,y:o.y+o.h*(1-fill/100)-8,h:8};
  }
  return top?null:o;
}
const editorPlantRoot=o=>editorWorldPoint(o,o.w/2,0);
function editorPlantRoute(o){
  const root=editorPlantRoot(o);
  const offsets=o.customGrowthRoute?editorRoutePoints(o):[{x:0,y:0},{x:0,y:-(o.growHeight||160)}];
  const points=offsets.map(p=>({x:root.x+p.x,y:root.y+p.y}));
  const segments=[];
  let length=0;
  for(let i=1;i<points.length;i++){
    const from=points[i-1],to=points[i],span=editorMachineDistance(from,to);
    if(!span)continue;
    segments.push({from,to,start:length,span});
    length+=span;
  }
  return {root,points,segments,length};
}
function editorPlantPointAt(route,distance){
  const at=editorClamp(distance,0,route.length);
  const leg=route.segments.find(leg=>at<=leg.start+leg.span);
  return leg?editorMachinePos(leg.from,leg.to,(at-leg.start)/leg.span):route.root;
}
function editorPlantGrip(route,point,prior){
  let best=null;
  for(const leg of route.segments){
    const dx=leg.to.x-leg.from.x,dy=leg.to.y-leg.from.y;
    const t=editorClamp(((point.x-leg.from.x)*dx+(point.y-leg.from.y)*dy)/(leg.span**2),0,1);
    const at=leg.start+t*leg.span;
    const distance=editorMachineDistance(editorMachinePos(leg.from,leg.to,t),point);
    const score=distance+(prior==null?0:Math.min(20,Math.abs(at-prior))*.25);
    if(!best||score<best.score)best={at,distance,score};
  }
  return best;
}
function editorMachineLadder(runtime,o){
  const state=runtime.states.get(o.id);
  if(!(state?.growth>=o.growWater))return null;
  if(!o.customGrowthRoute)return {...o,y:o.y-o.growHeight,h:o.growHeight};
  const plantRoute=editorPlantRoute(runtime.objectAt(o));
  return plantRoute.length?{...o,plantRoute}:null;
}
const editorHeroUseByDefault=new Set(["keyGate","ropePost","socket","cableInput"]);
const editorPressureOperators=new Set(["switch","shadowSwitch","dual"]);
function editorOperator(o){
  if(["both","hero","shadow"].includes(o.operator))return o.operator;
  if(o.type==="shadowSwitch")return "shadow";
  return editorHeroUseByDefault.has(o.type)?"hero":"both";
}
function editorHasOperator(o){
  return editorUseControllers.has(o.type)||editorHeroUseByDefault.has(o.type)||
    editorPressureOperators.has(o.type)||o.type==="rope"||
    (Array.isArray(o.breakInputs)?!o.breakOnSignal&&editorBreakInputs(o).some(method=>method==="throwStone"||Object.hasOwn(editorToolNames,method)):
      ["block","crumble","tree"].includes(o.type)&&o.breakable&&!o.breakOnSignal&&o.breakMethod!=="jumps");
}
function editorOperatorAllows(o,shadow){
  const operator=editorOperator(o);
  return operator==="both"||shadow===(operator==="shadow");
}
function editorOperatorMessage(o){
  return typeof o.operatorMessage==="string"?o.operatorMessage.trim().slice(0,200):"";
}
function editorMachineAccessNotice(runtime,o){
  const custom=editorOperatorMessage(o);
  if(custom)return custom;
  const name=o.name||editorCatalog.find(item=>item.type===o.type)?.label||"Zařízení";
  const actor=editorOperator(o)==="shadow"?"Stín":"Panáček";
  const switchHint=runtime.level.companionMode==="switch"&&runtime.level.shadow?" Přepni postavu (⇄ / Q).":"";
  return name+" může ovládat jen "+actor+"."+switchHint;
}
function editorMachineUseObject(runtime,o){
  if(!editorMachineUse.includes(o.type))return false;
  const s=runtime.states.get(o.id);
  switch(o.type){
    case "waterSplitter":case "powerRouter":
      if(runtime.time<(s.switchUntil??0))break;
      s.branch=(s.branch??o.startBranch)==="a"?"b":"a";
      s.switchUntil=runtime.time+o.switchDelay;
      runtime.notice="Přepnuto na větev "+s.branch.toUpperCase()+".";break;
    case "mirror":
      s.mirrorAngle=(s.mirrorAngle??o.mirrorAngle)+o.mirrorStep;
      if(s.mirrorAngle>Math.max(o.mirrorAngle,o.mirrorMax))s.mirrorAngle=o.mirrorAngle;
      break;
    case "airDuct":{
      if(vent(o)){if(vent(o).k===3)s.ventOpen=!(s.ventOpen??o.ventOpen);break}if(o.fixedDirection)break;
      const directions=["right","down","left","up"];
      s.direction=directions[(directions.indexOf(s.direction??o.direction)+1)%directions.length];
      break;
    }
    case "magnet":case "bell":{
      if(s.carrier!=null&&s.carrier!==runtime.controlled)break;
      if(o.type==="magnet"&&o.mounted){
        runtime.showInteractionNotice(editorMagnetNotice(s.magnetStatus));
        break;
      }
      if(o.type==="magnet"||o.portable){
        if(s.carrier===runtime.controlled){
          const actor=runtime.actor,place=magnetArt.has(o.assetStyle)?editorMachineObject(runtime,o):null;
          s.carrier=null;s.offsetX=(place?editorClamp(place.x,0,runtime.level.width-o.w):actor.x-o.w/2)-o.x;s.offsetY=(place?place.y:actor.y-o.h)-o.y;s.fallSpeed=0;
        }else s.carrier=runtime.controlled;
      }
      if(o.type==="bell"){s.ringAt=runtime.time;runtime.bellAt=runtime.time;}
      break;
    }
    case "planter":{
      if(s.planted)break;
      const seed=gardenSeed(runtime,o);
      if(seed){runtime.spentPower.add(seed.id);s.planted=true;runtime.notice="Semínko zasazeno.";}
      else runtime.notice=o.seedTarget?"Najdi správné semínko pro tento květináč.":"Potřebuješ semínko.";
      break;
    }
    case "winch":{
      if(editorHoistModern(runtime,o)){editorHoistUse(runtime,o,s);break;}
      if(s.ropeMode==="reel"){s.ropeMode="pay";break;}
      if(s.ropeMode==="pay"){s.ropeMode=null;s.eyeId=null;break;}
      const p=editorMachinePoint(o);
      const eyes=runtime.level.objects.filter(eye=>eye.enabled&&eye.type==="ropeEye"&&(!o.ropeTarget||eye.id===o.ropeTarget)&&
        editorMachineFind(runtime,eye.carriedTarget)).sort((a,b)=>editorMachineDistance(p,editorMachineEye(runtime,a))-editorMachineDistance(p,editorMachineEye(runtime,b)));
      const eye=eyes.find(e=>editorMachineDistance(p,editorMachineEye(runtime,e))<=o.ropeMax);
      if(eye){s.eyeId=eye.id;s.ropeMode="reel";s.ropeOrigin=editorMachineEye(runtime,eye);}
      else runtime.notice="V dosahu není volné oko.";
      break;
    }
  }
  s.usedAt=runtime.time;
  return true;
}
function editorMachineObject(runtime,o){
  const s=runtime.states.get(o.id);
  if((o.type==="magnet"||o.type==="bell")&&s.carrier!=null){
    const actor=runtime.actors[s.carrier];
    if(magnetArt.has(o.assetStyle))return {...o,x:actor.x+(actor.facing||1)*(20+o.w/2)-o.w/2,y:actor.y-o.h-46};
    return {...o,x:actor.x+(actor.facing||1)*28-o.w/2,y:actor.y-38-o.h/2};
  }
  if(o.type==="ropeEye"){
    const target=editorMachineFind(runtime,o.carriedTarget);
    if(target&&["crate","metalWeight","moving","lift"].includes(target.type)){
      const position=runtime.objectAt(target);
      return {...o,x:o.x+position.x-target.x,y:o.y+position.y-target.y};
    }
  }
  if(o.type==="metalWeight"||o.type==="magnet"||o.type==="bell"){
    return {...o,x:o.x+(s.offsetX||0),y:o.y+(s.offsetY||0)};
  }
  return o;
}
function hoistLoad(eye){return eye.type==="metalWeight"?eye.id:eye.carriedTarget}
function editorMachineEye(runtime,eye){
  if(eye.type==="metalWeight")return editorWorldPoint(runtime.objectAt(eye),eye.w/2,eye.h*.12);
  const target=editorMachineFind(runtime,hoistLoad(eye));
  if(!target)return editorMachinePoint(eye);
  const position=runtime.objectAt(target),point=editorMachinePoint(eye);
  return {x:point.x+position.x-target.x,y:point.y+position.y-target.y};
}
function editorMirrorAngle(runtime,mirror){
  return ((runtime.states.get(mirror.id).mirrorAngle??mirror.mirrorAngle)*(!!mirror.flipX===!!mirror.flipY?1:-1)+(mirror.angle||0))*Math.PI/180;
}
function editorMachineHit(runtime,a,b,includeDevices=false,ignore=new Set()){
  const steps=Math.max(1,Math.ceil(editorMachineDistance(a,b)/4));
  const blockers=runtime.solids(false).filter(piece=>!ignore.has(piece.source.id));
  const sensors=includeDevices?runtime.level.objects.filter(o=>o.enabled&&o.type==="beamSensor"&&!ignore.has(o.id)):[];
  let reflection=null;
  if(includeDevices){
    const dx=b.x-a.x,dy=b.y-a.y;
    for(const mirror of runtime.level.objects){
      if(!mirror.enabled||mirror.type!=="mirror"||ignore.has(mirror.id))continue;
      const center=editorMachinePoint(mirror),angle=editorMirrorAngle(runtime,mirror);
      const tx=Math.cos(angle),ty=Math.sin(angle),cross=dx*ty-dy*tx;
      if(Math.abs(cross)<1e-8)continue;
      const cx=center.x-a.x,cy=center.y-a.y,t=(cx*ty-cy*tx)/cross;
      const along=(cx*dy-cy*dx)/cross;
      if(t<=0||t>1||Math.abs(along)>Math.min(mirror.w,mirror.h)*.49)continue;
      if(!reflection||t<reflection.t)reflection={t,point:editorMachinePos(a,b,t),device:mirror};
    }
  }
  for(let i=1;i<=steps;i++){
    const t=i/steps;
    if(reflection&&t>=reflection.t)return reflection;
    const point=editorMachinePos(a,b,t);
    if(blockers.some(piece=>insidePolygon(point,piece.polygon)))return {point,wall:true};
    const device=sensors.find(o=>editorPointInBlock(point,o));
    if(device)return {point,device};
  }
  return {point:b};
}
function editorMachineDrag(runtime,object,target,dt,speed,terrain,axis="both"){
  const piece=terrain.find(part=>part.source.id===object.id);
  if(!piece)return false;
  const current=editorMachinePoint(piece.o),dx=axis==="y"?0:target.x-current.x,dy=axis==="x"?0:target.y-current.y;
  const distance=Math.hypot(dx,dy),factor=distance?Math.min(1,speed*dt/distance):0;
  const state=runtime.states.get(object.id),before={x:state.offsetX||0,y:state.offsetY||0};
  if(!runtime.shiftCrate(piece,dx*factor,dy*factor,terrain))return false;
  if(object.type==="moving"||object.type==="lift"){
    state.offsetX=before.x+dx*factor;state.offsetY=before.y+dy*factor;
  }
  return true;
}
// Shortest gap between the two oriented rectangular bodies. Projection onto
// either body's axes also detects overlaps, including crossed rectangles.
function magnetGap(a,b){
 const ac=editorMachinePoint(a),bc=editorMachinePoint(b);
 if(!a.angle&&!b.angle)return Math.hypot(Math.max(0,Math.abs(ac.x-bc.x)-(a.w+b.w)/2),Math.max(0,Math.abs(ac.y-bc.y)-(a.h+b.h)/2));
 const corners=o=>[[0,0],[o.w,0],[o.w,o.h],[0,o.h]].map(([x,y])=>editorWorldPoint(o,x,y));
 const A=corners(a),B=corners(b);
 let gap=Infinity,separate=false;
 for(const [poly,other] of [[A,B],[B,A]]){
  for(let i=0;i<4;i++){
   const p=poly[i],q=poly[(i+1)%4],x=q.x-p.x,y=q.y-p.y;
   let low=Infinity,high=-Infinity;
   for(const v of other){
    const dx=v.x-p.x,dy=v.y-p.y,cross=x*dy-y*dx;
    low=Math.min(low,cross);high=Math.max(high,cross);
    const t=editorClamp((x*dx+y*dy)/(x*x+y*y||1),0,1);
    gap=Math.min(gap,Math.hypot(dx-x*t,dy-y*t))
   }
   const side=x*(poly[(i+2)%4].y-p.y)-y*(poly[(i+2)%4].x-p.x);
   if(side>0?high<0:low>0)separate=true
  }
 }
 return separate?gap:0
}
function editorMagnetNotice(status){
  const messages={
    off:"Elektromagnet je vypnutý. Zkontroluj ovladač nebo přívod proudu.",
    missing:"Elektromagnet nemá dostupný cíl. Zkontroluj přiřazený předmět.",
    empty:"V poli není žádný dostupný kovový předmět.",
    range:"Předmět je mimo dosah elektromagnetu.",
    wall:"Mezi elektromagnetem a předmětem je překážka.",
    blocked:"Předmět se nemůže posunout. Zkontroluj volné místo na trase a pod magnetem.",
    pulling:"Elektromagnet přitahuje předmět.",
    held:"Elektromagnet drží předmět.",
    pushing:"Elektromagnet odpuzuje předmět."
  };
  return messages[status]||messages.empty;
}
function advanceEditorMachines(runtime,dt,demo){
  for(const o of runtime.level.objects)if(o.type==="winch"&&!o.enabled){const s=runtime.states.get(o.id);if(s&&(s.hoistModern||editorHoistModern(runtime,o)))editorHoistRelease(runtime,o,s);}
  for(const [id,state] of runtime.states)if(state.hoistOwner){
    const owner=editorMachineFind(runtime,state.hoistOwner),controller=owner&&runtime.states.get(owner.id);
    if(owner?.type!=="winch"||controller?.heldLoad!==id||!controller.eyeId){state.suspended=false;delete state.hoistOwner;}
  }
  const objects=runtime.level.objects.filter(o=>o.enabled&&editorMachineTypes.has(o.type));
  if(!objects.length)return;
  editorMachinePushWeights(runtime,objects,dt);
  let opticsTerrain;
  for(const o of objects)if(o.type==="beamSensor")runtime.states.get(o.id).lit=false;
  for(const o of objects){
    const s=runtime.states.get(o.id);
    if(o.type==="beamSource")traceLight(runtime,o,opticsTerrain??=runtime.solids(false));
    if(o.type==="waterWheel"){
      s.spinning=o.latch&&s.latched||runtime.time-(s.wetAt??-Infinity)<=o.stopDelay;
      if(s.spinning)s.rotation=(s.rotation||0)+dt*o.wheelSpeed*2*Math.PI;
    }
    if(o.type==="bell"&&runtime.time-(s.ringAt??-100)<.45){
      const a=editorMachinePoint(runtime.objectAt(o));
      for(const listener of objects.filter(item=>item.type==="listener")){
        if(listener.bellPitch&&listener.bellPitch!=="all"&&listener.bellPitch!==(o.bellPitch||"mid"))continue;
        const b=editorMachinePoint(listener),range=Math.min(o.machineRange,listener.machineRange);
        if(editorMachineDistance(a,b)>range||o.blockedByWalls&&editorMachineHit(runtime,a,b,false,new Set([o.id])).wall)continue;
        runtime.states.get(listener.id).heardUntil=runtime.time+listener.pulseDuration;
      }
    }
    if(o.type==="freezer"){
      const water=editorMachineFind(runtime,o.freezeTarget);
      if(frostArt.has(o.assetStyle)){
        s.frostAim=frostAim(o,water,water&&runtime.states.get(water.id)?.fill);
        s.spraying=false;
        if(!water)s.frost=0
      }
      if(!water||!["water","waterTank"].includes(water.type))continue;
      const target=runtime.states.get(water.id);
      if(target.freezeUntil>runtime.time)continue;
      if(!s.active||target.warm||water.type==="water"&&water.waterTemperature==="warm"||
        water.type==="waterTank"&&target.fill<=0||
        (s.frostAim?.distance??editorMachineDistance(editorMachinePoint(o),editorMachinePoint(water)))>o.machineRange){s.frost=0;continue;}
      s.spraying=!!s.frostAim;s.frost=(s.frost||0)+dt;
      if(s.frost>=o.freezeTime){target.freezeUntil=runtime.time+o.iceLifetime;s.frost=0;}
    }
    if(o.type==="magnet"){
      if(!s.active){
        s.magnetStatus="off";
        if(s.grabbed){const target=editorMachineFind(runtime,s.grabbed);if(target){const st=runtime.states.get(target.id);st.suspended=false;}s.grabbed=null;}
        continue;
      }
      const push=o.polarity==="push";
      if(push&&s.grabbed){const prev=runtime.states.get(s.grabbed);if(prev)prev.suspended=false;s.grabbed=null}
      const magnet=runtime.objectAt(o),a=editorMachinePoint(magnet);
      const candidates=o.metalTarget?[editorMachineFind(runtime,o.metalTarget)]:runtime.level.objects;
      const reasons=new Set();
      let target=null,nearest=Infinity;
      for(const item of candidates){
        if(!item?.enabled||!(item.type==="metalWeight"||item.type==="crate"&&(item.magnetic||o.metalTarget===item.id)))continue;
        const st=runtime.states.get(item.id);
        if(!st||st.brokenAt!=null||st.suspended&&item.id!==s.grabbed)continue;
        const placed=runtime.objectAt(item),gap=magnetGap(magnet,placed);
        if(gap>o.machineRange){reasons.add("range");continue;}
        if(gap>=nearest&&item.id!==s.grabbed)continue;
        if(editorMachineHit(runtime,a,editorMachinePoint(placed),false,new Set([item.id,o.id])).wall){
          reasons.add("wall");continue;
        }
        target=item;nearest=gap;
        if(item.id===s.grabbed)break
      }
      if(s.grabbed&&target?.id!==s.grabbed){
        const prev=runtime.states.get(s.grabbed);if(prev)prev.suspended=false;
        s.grabbed=null
      }
      s.magnetStatus=reasons.has("wall")?"wall":reasons.has("range")?"range":o.metalTarget?"missing":"empty";
      if(target){
        const terrain=runtime.solids(false);
        if(push){
          const piece=terrain.find(part=>part.source.id===target.id);
          if(!piece){s.magnetStatus="blocked";continue;}
          const p=editorMachinePoint(piece.o),d=editorMachineDistance(a,p),step=Math.min(o.machineForce*dt,o.machineRange-nearest);
          const dx=d?(p.x-a.x)*step/d:step,dy=d?(p.y-a.y)*step/d:0;
          const moved=runtime.shiftCrate(piece,dx,dy,terrain)||(dx&&dy&&runtime.shiftCrate(piece,dx,0,terrain));
          s.magnetStatus=moved?"pushing":"blocked";
          if(dy<0)runtime.states.get(target.id).fallSpeed=0;
          continue
        }
        const point={x:a.x+o.releaseOffset,y:a.y+o.h/2+target.h/2};
        if(magnetArt.has(o.assetStyle)&&!o.mounted&&s.carrier==null){
          const q=editorMachinePoint(runtime.objectAt(target));
          point.x=a.x+(q.x<a.x?-1:1)*((o.w+target.w)/2+.1);
          point.y=Math.min(q.y,a.y+(o.h-target.h)/2);
        }
        const remaining=editorMachineDistance(editorMachinePoint(runtime.objectAt(target)),point);
        const reached=editorMachineDrag(runtime,target,point,dt,o.machineForce,terrain);
        runtime.states.get(target.id).suspended=reached;if(reached)runtime.states.get(target.id).fallSpeed=0;
        s.grabbed=reached?target.id:null;
        s.magnetStatus=!reached?"blocked":remaining<=o.machineForce*dt+.01?"held":"pulling";
      }
    }
    if(o.type==="winch"&&s.eyeId){
      if(s.hoistModern||editorHoistModern(runtime,o)){editorHoistAdvance(runtime,o,s,dt);continue;}
      const eye=editorMachineFind(runtime,s.eyeId),target=eye&&editorMachineFind(runtime,hoistLoad(eye));
      if(!target||o.pulleyTarget&&!editorMachineFind(runtime,o.pulleyTarget)){const held=runtime.states.get(s.heldLoad);if(held)held.suspended=false;s.eyeId=s.heldLoad=s.ropeMode=null;continue;}
      const point=editorMachinePoint(runtime.objectAt(target)),{anchor:a,wheel}=hoistRoute(runtime,o),b=editorMachineEye(runtime,eye);
      if(s.ropeMode==="reel"&&editorMachineDistance(a,b)<=o.ropeMin)continue;
      const goal=s.ropeMode==="reel"?a:s.ropeOrigin;
      editorMachineDrag(runtime,target,{x:goal.x+point.x-b.x,y:goal.y+point.y-b.y},dt,o.machineForce,runtime.solids(false),o.ropeAxis);
      if(wheel){const st=runtime.states.get(wheel.id);st.spin=(st.spin||0)+(editorMachineDistance(a,b)-editorMachineDistance(a,editorMachineEye(runtime,eye)))*2/wheel.w}
    }
    if(demo?.id===o.id){
      if(o.type==="waterWheel"){s.spinning=demo.contact;s.rotation=demo.age*o.wheelSpeed*6.28;}
      if(o.type==="mirror")s.mirrorAngle=o.mirrorAngle+(demo.contact?o.mirrorStep:0);
      if(o.type==="bell"&&demo.contact)s.ringAt=runtime.time-demo.age%1.1;
      if(o.type==="planter")s.growth=Math.min(o.growWater,demo.age%4*o.growWater/3);
      if(o.type==="massScale")s.mass=demo.contact?o.massThreshold:0;
      if(o.type==="waterSplitter"||o.type==="powerRouter"){s.branch=demo.contact?"b":"a";s.hasFlow=demo.contact;s.powered=demo.contact;}
      if(o.type==="listener"||o.type==="powerBranch"||o.type==="beamSensor")s.pressed=demo.contact;
    }
  }
}
function editorMachineSignal(runtime,o,hero,shadow){
  const s=runtime.states.get(o.id);
  if(o.type==="waterWheel")return Boolean(s.spinning);
  if(o.type==="beamSensor")return Boolean(s.lit);
  if(o.type==="listener")return runtime.time<(s.heardUntil??0);
  if(o.type==="planter")return s.growth>=o.growWater;
  if(o.type==="powerBranch"){
    const router=editorMachineFind(runtime,o.router),state=router&&runtime.states.get(router.id);
    if(!router||router.type!=="powerRouter")return false;
    state.powered=Boolean(runtime.signals.get(router.powerSource));
    return state.powered&&runtime.time>=(state.switchUntil??0)&&(state.branch??router.startBranch)===o.startBranch;
  }
  if(o.type==="massScale"){
    const overlaps=(x,y,radius=0)=>x+radius>o.x&&x-radius<o.x+o.w&&Math.abs(y-o.y)<7;
    s.mass=Number(!!(o.includeHero&&hero?.grounded&&overlaps(hero.x,hero.y)))+
      Number(!!(o.includeShadow&&shadow?.grounded&&overlaps(shadow.x,shadow.y)));
    for(const box of runtime.level.objects){
      if(!box.enabled||!["crate","metalWeight"].includes(box.type)||editorBlockGone(box,runtime.states.get(box.id),runtime.time))continue;
      const p=runtime.objectAt(box);
      if(overlaps(p.x+p.w/2,p.y+p.h,p.w/2))s.mass+=box.mass;
    }
    return s.mass>=o.massThreshold;
  }
  return undefined;
}
function windWidth(fan,out){
  const style=airStyles.get(out.assetStyle);
  const base=out.type==="airDuct"?Math.min(out.w,out.h)*.76:
    style?Math.min(Math.max(out.w,out.h),Math.min(out.w,out.h)*120/(style.rotor?76:46))*.9:Math.max(out.w,out.h)*1.4;
  return base*(fan.windWidth??100)/100;
}
function windOrigin(p,dx,dy,offset){
  return {x:p.x-dy*offset,y:p.y+dx*offset};
}
// Intersect a parallel ray with the nearest edge on each solid.
function windReach(p,dx,dy,range,solids){
  for(const {polygon} of solids){
    if(insidePolygon(p,polygon))return 0;
    for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
      const a=polygon[j],b=polygon[i],ex=b[0]-a[0],ey=b[1]-a[1],den=dx*ey-dy*ex;
      if(Math.abs(den)<1e-8)continue;
      const x=a[0]-p.x,y=a[1]-p.y,t=(x*ey-y*ex)/den,u=(x*dy-y*dx)/den;
      if(u>=0&&u<=1&&t>0&&t<range)range=t;
    }
  }
  return range;
}
function paintGusts(c,r,fan,solids,out){
  const {center,dx,dy}=airGeometry(out,r.states.get(out.id).direction??out.direction);
  const width=windWidth(fan,out),lanes=Math.max(3,Math.min(15,Math.ceil(width/15)));
  const stride=width/lanes,clock=r.time*fan.machineForce;
  c.save();c.transform(dx,dy,-dy,dx,center.x,center.y);c.lineCap="round";
  for(let i=0;i<lanes;i++){
    const offset=(i+.5)*stride-width/2,reach=windReach(windOrigin(center,dx,dy,offset),dx,dy,fan.machineRange,solids);
    if(reach<4)continue;
    const count=Math.max(1,Math.min(7,Math.ceil(reach/135))),period=reach/count;
    const phase=clock*(.78+.22*Math.sin(i*17))+i*97;
    const amp=Math.min(5,stride*.25);
    for(let k=0;k<count;k++){
      const pos=phase%period+k*period,f=pos/reach;
      const len=Math.min(period*.62,73+14*Math.sin(i*13)),x=Math.max(0,pos-len*.58),end=Math.min(reach,pos+len*.42);
      const y=offset+Math.sin(pos*.036+i)*amp*.65;
      const a=Math.sin(Math.PI*f)**.55;
      const sign=i%2?1:-1;
      const swirl=i%3===1&&end-x>32?Math.min(amp*1.25,4.5):0;
      const tip=end-swirl*1.3;
      c.beginPath();c.moveTo(x,y);
      c.bezierCurveTo(x+(tip-x)*.37,y+amp*sign,tip-(tip-x)*.23,y-amp*sign,tip,y);
      if(swirl)c.bezierCurveTo(tip+swirl*2,y+sign*swirl,tip-swirl,y+sign*swirl*2,tip-swirl*.4,y+sign*swirl*.6);
      c.strokeStyle="rgba(129,224,255,"+(.12*a)+")";c.lineWidth=4;c.stroke();
      c.strokeStyle="rgba(217,250,255,"+(.76*a)+")";c.lineWidth=1.6;c.stroke();
      c.beginPath();c.arc(pos,y-amp*.9,1.28,0,7);c.fillStyle="rgba(235,255,255,"+(.85*a)+")";c.fill();
    }
  }
  c.restore();
}
const airNozzles=new Map();
airThemes.forEach((name,i)=>{
  const id="air-tip-"+i;airNozzles.set(id,i);
  editorMachineCatalog.push({id,assetStyle:id,label:["Zimní","Jarní","Lesní","Podzimní","Mechanická","Letní"][i]+" vzduchová koncovka",type:"airDuct",group:"Proudění",section:"Vzduch",direction:"up",w:74,h:74});
});
const ventParts=new Map();
airThemes.forEach((name,i)=>["Potrubí","Koleno","Rozbočovač","Klapka"].forEach((label,k)=>{
 const id="vent-"+k+"-"+i;
 ventParts.set(id,{i,k});
 editorMachineCatalog.push({id,assetStyle:id,label:label+" · vzduch · "+name,type:"airDuct",group:"Proudění",section:"Vzduch",direction:"right",w:k?80:140,h:k?80:40});
}));
const vent=o=>ventParts.get(o.assetStyle);
function ventFields(o){
 const v=vent(o);
 return !v?[directionChoice(),machineBool("fixedDirection","Uzamknout směr koncovky")]:[
 machineRef("airNext",v.k===2?"A · rovně":"Další díl nebo koncovka",["airDuct"]),
 ...v.k===2?[machineRef("airFork","B · dolů",["airDuct"])]:[],
 ...v.k===3?[machineBool("ventOpen","Na začátku otevřená",true)]:[]];
}
machineConfig.airDuct.push(...ventFields({assetStyle:"vent-2-0"}));
function hose35(f){return f.type==="fan"&&["fixed","carry"].includes(f.ductMode)}
function ductPath35(f){
 return Array.isArray(f.ductPath)?f.ductPath.filter(p=>Number.isFinite(p?.x)&&Number.isFinite(p.y)).slice(0,40):[]
}
function nozzle35(r,f){
 const s=r.states?.get(f.id)||{},a=r.actors?.[s.ductUser],p=editorMachinePoint(f);
 const fixed=f.ductMode==="fixed",end=fixed?ductPath35(f).at(-1):s.ductDrop;
 const direction=a?s.ductAim:end?.direction||f.ductAim||"up";
 const [dx,dy]=editorFlowVectors[direction];
 const x=a?a.x+32*(dx||a.facing||1):end?.x??p.x+(fixed?125:0);
 const y=a?a.y-36+dy*20:end?.y??p.y-(fixed?60:0);
 return {id:f.id,type:"airDuct",x:x-27,y:y-27,w:54,h:54,direction,assetStyle:"air-tip-"+(airStyles.get(f.assetStyle)?.i??0),virtual:true}
}
function handle35(r,input){
 let choice,dist=83;
 const a=r.actor;
 for(const f of r.level.objects){
  if(!f.enabled||f.type!=="fan"||f.ductMode!=="carry")continue;
  const s=r.states.get(f.id);
  if(s.ductUser!=null){
   if(s.ductUser!==r.controlled)continue;
   if(input.up||input.down||input.left||input.right)s.ductAim=input.up?"up":input.down?"down":input.left?"left":"right";
   if(input.usePressed&&!r.action&&!r.won){
    const t=nozzle35(r,f),p=editorMachinePoint(t);
    s.ductUser=null;
    s.ductDrop=editorMachineDistance(p,editorMachinePoint(f))<64?null:{...p,direction:t.direction};
    r.notice=s.ductDrop?"Hadice položena. Použít u ventilátoru ji stáhne.":"Hadice stažena. Výdech ventilátoru je volný.";
    return true
   }
   return false
  }
  if(!input.usePressed||r.action||r.won)continue;
  for(const p of [s.ductDrop,editorMachinePoint(f)]){
   if(!p)continue;
   const d=p===s.ductDrop?Math.hypot(a.x-p.x,a.y-32-p.y):Math.hypot(Math.max(0,Math.abs(a.x-p.x)-f.w/2),Math.max(0,Math.abs(a.y-32-p.y)-f.h/2))+25;
   if(d<dist){dist=d;choice={f,s,recall:s.ductDrop&&p!==s.ductDrop}}
  }
 }
 if(!choice)return false;
 const {f,s,recall}=choice;
 if(r.denyOperator(f,r.controlled===1))return true;
 if(recall){s.ductDrop=null;r.notice="Hadice stažena. Vítr míří z ventilátoru.";return true}
 s.ductUser=r.controlled;s.ductAim=s.ductDrop?.direction||f.ductAim||"up";s.ductDrop=null;
 r.notice="Vzduch přepnut do hadice. Šipkami namiř, tlačítkem Použít polož.";
 return true
}
function paint35(c,r,f){
 const s=r.states?.get(f.id);
 const dock=f.ductMode==="carry"&&s?.ductUser==null&&!s?.ductDrop;
 const t=nozzle35(r,f),start=editorMachinePoint(f);
 if(dock){
 const [fx,fy]=editorFlowVectors[f.direction];
 const side=start.x+f.w/2+27>(r.level.width||Infinity)?-1:1;
 t.x+=side*(fy?f.w/2+19:0);t.y+=fx?-f.h/2-16:0;
 t.direction=fy?"up":side===1?"right":"left"
 }
 const p=editorMachinePoint(t),[dx,dy]=editorFlowVectors[t.direction];
 const points=[start,...f.ductMode==="fixed"?ductPath35(f).slice(0,-1):[],{x:p.x-10*dx,y:p.y-10*dy}];
 c.save();c.lineJoin="round";c.lineCap="round";c.beginPath();
 c.moveTo(start.x,start.y);
 for(let j=1;j<points.length-1;j++){
  const q=points[j],a=points[j-1],b=points[j+1];
  const corner=z=>editorMachinePos(q,z,Math.min(.45,26/(editorMachineDistance(q,z)||1)));
  const u=corner(a),v=corner(b);
  c.lineTo(u.x,u.y);c.quadraticCurveTo(q.x,q.y,v.x,v.y)
 }
 const end=points.at(-1),last=points.at(-2),bend=Math.min(34,editorMachineDistance(last,end)*.38);
 const back={x:end.x-dx*bend,y:end.y-dy*bend};const lead=editorMachinePos(back,last,.22);c.lineTo(lead.x,lead.y);c.quadraticCurveTo(back.x,back.y,end.x,end.y);
 for(const [color,w] of [["#281e31",24],["#536480",21],["#96b3c2",15],["#d2e5df",7],["#87a5b6",4]]){
  c.strokeStyle=color;c.lineWidth=w;c.stroke()
 }
 c.lineCap="butt";c.setLineDash([3,5]);c.strokeStyle="#30415adc";c.lineWidth=21;c.stroke();
 c.lineDashOffset=2;c.setLineDash([1,7]);c.strokeStyle="#ffe6aa";c.lineWidth=20;c.stroke();
 c.setLineDash([]);c.translate(t.x,t.y);paintAirTip(c,t,{});c.restore()
}
function* ventOutputs(r,f){
 if(hose35(f)){
 const s=r.states.get(f.id);
 yield f.ductMode==="fixed"||s.ductUser!=null||s.ductDrop?nozzle35(r,f):f;
 return
 }
 if(!f.airOutlet){yield f;return}
 const seen=new Set(),pending=[f.airOutlet];
 while(pending.length){
  const id=pending.pop();
  if(!id||seen.has(id))continue;
  seen.add(id);
  const o=editorMachineFind(r,id);
  if(o?.type!=="airDuct")continue;
  const v=vent(o);
  if(!v){yield o;continue}
  if(v.k===3&&!(r.states.get(id).ventOpen??o.ventOpen))continue;
  if(v.k===2)pending.push(o.airFork);
  pending.push(o.airNext);
 }
}
function drawVent(c,o,s,v){
 const {w,h}=o,x=w/2,y=h/2,t=Math.min(w,h,v.k?80:40)*(v.k?.35:.7);
 const [dark,mid,light]=[["#202649","#4069a5","#d8f6ff"],["#712a42","#df7982","#fff1b3"],["#244037","#63954a","#e0ef9b"],["#692d22","#be5323","#ffd884"],["#26313e","#61778b","#daf7ff"],["#16565e","#1aafa1","#fff19c"]][v.i];
 c.save();c.lineJoin="round";
 const line=(color,size,off)=>{
 c.strokeStyle=color;c.lineWidth=size;c.beginPath();c.moveTo(0,y+off);
 if(v.k===1){c.lineTo(x*.55,y+off);c.quadraticCurveTo(x+off,y+off,x+off,y*1.5);c.lineTo(x+off,h)}
 else {c.lineTo(w,y+off);if(v.k===2){c.moveTo(x+off,y);c.lineTo(x+off,h)}}c.stroke()};
 line("#321d2b",t,0);line(dark,t*.9,0);line(mid,t*.68,-t*.07);line(light,t*.12,-t*.24);
 for(let j=0;j<12;j++){
  const q=j/12;
  line("rgba(255,230,161,.065)",t*(.69-q*.59),-t*(.06+.16*q));
 }
 const deco=(a,b)=>{
 c.save();c.translate(a,b);
 c.strokeStyle="#603325";c.lineWidth=1.6;
 const petal=(d,r,col)=>{c.fillStyle=col;c.beginPath();c.ellipse(0,-d,r,d*.7,.3,0,7);c.fill()};
 const n=[6,5,3,7,8,9][v.i];
 for(let j=0;j<n;j++){
 c.rotate(Math.PI*2/n);
 if(v.i===0){
 c.strokeStyle="#fff6d8";c.lineWidth=1.45;c.beginPath();c.moveTo(0,0);c.lineTo(0,-9);c.moveTo(-2.6,-7);c.lineTo(0,-4);c.lineTo(2.6,-7);c.stroke()
 }else petal(5.5,v.i===4?1.7:3.3,["","#ffe2e6","#aedd55","#ffc653","#efb353","#fff7c0"][v.i])
 }
 c.fillStyle="#ffbf48";c.beginPath();c.arc(0,0,3,0,7);c.fill();c.restore()};
 if(!v.k){
 for(let j=-1;j<=1;j++){
 const u=x+j*w*.25;deco(u,y);
 for(let sign of [-1,1]){
 c.strokeStyle="#ffdb8d";c.lineWidth=1.3;c.beginPath();c.moveTo(u+sign*9,y+1);c.quadraticCurveTo(u+sign*14,y-6,u+sign*16,y);c.stroke()}}
 }else if(v.k!==3)deco(v.k===1?x*.81:x,v.k===1?y+5:y);
 if(!v.i&&!o.angle&&!o.flipY){
 c.fillStyle="#b5d8f8";c.beginPath();const end=v.k===1?x:w-10;
 c.roundRect(10,y-t*.5-3,end-10,7,3);c.fill();
 c.fillStyle="#fff";for(let a=15;a<end-3;a+=8){c.beginPath();c.ellipse(a,y-t*.5-2,6,3+Math.sin(a),0,0,7);c.fill()}
 }
 function cuff(a,b,turn){
 c.save();c.translate(a,b);if(turn)c.rotate(Math.PI/2);
 const g=c.createLinearGradient(0,-t*.6,0,t*.6);
 ["#814024","#fff2b7","#d7933d","#703121","#d89539"].forEach((q,j)=>g.addColorStop(j/4,q));
 c.fillStyle=g;c.strokeStyle="#50252a";c.lineWidth=1.3;
 c.beginPath();c.roundRect(-5,-t*.59,10,t*1.18,3);c.fill();c.stroke();
 c.fillStyle="#fff6cd";c.beginPath();c.arc(0,-3,2,0,7);c.fill();c.restore()}
 cuff(5,y);if(v.k!==1)cuff(w-5,y);if(v.k===1||v.k===2)cuff(x,h-5,true);
 if(v.k===3){
 const open=s?.ventOpen??o.ventOpen;
 c.translate(x,y);c.fillStyle=open?"#258d75":"#bf3542";c.strokeStyle="#ffcf78";c.lineWidth=3;
 c.beginPath();c.arc(0,0,t*.63,0,7);c.fill();c.stroke();
 if(!open)c.rotate(Math.PI/2);c.fillStyle="#fff0bd";c.beginPath();c.roundRect(-13,-3,26,6,3);c.fill()}
 c.restore();
}
function paintAirTip(c,o,s){
  const i=airNozzles.get(o.assetStyle);
  if(i==null)return false;
  (typeof SceneArt!=="undefined"?SceneArt.watch(sideFanSheet):sideFanSheet);if(!sideFanSheet?.naturalWidth)return false;
  const d=Math.min(o.w,o.h)/74;
  c.save();c.translate(o.w/2,o.h/2);c.scale(d,d);
  c.rotate(({right:1,down:2,left:-1}[s.direction??o.direction]||0)*Math.PI/2);
  const g=c.createLinearGradient(-24,0,24,0);
  ["#583122","#edab55","#fff3b7","#bd612b","#48222b"].forEach((col,j)=>g.addColorStop(j/4,col));
  c.fillStyle=g;c.strokeStyle="#452432";c.lineWidth=1.5;
  c.beginPath();c.moveTo(-26,-13);c.quadraticCurveTo(-9,3,-8,14);c.lineTo(8,14);c.quadraticCurveTo(9,3,26,-13);c.closePath();c.fill();c.stroke();
  c.beginPath();c.roundRect(-12,5,24,12,3);c.fill();c.stroke();
  c.drawImage(sideFanSheet,i%2?641:14,[162,163,526,526,891,892][i],599,i<4?222:235,-32,-33,64,24);
  c.restore();return true;
}
function editorMachineAir(runtime,actor){
  for(const o of runtime.level.objects){
    if(!o.enabled||o.type!=="fan"||!runtime.states.get(o.id).active||
      (runtime.controlled===0?!o.pushHero:!o.pushShadow))continue;
    for(const out of ventOutputs(runtime,o)){
    const dir=runtime.states.get(out.id).direction??out.direction;
    const {center,dx,dy}=airGeometry(out,dir);
    const x=actor.x-center.x,y=actor.y-25-center.y;
    const distance=x*dx+y*dy;
    if(distance>=0&&distance<=o.machineRange&&Math.abs(x*dy-y*dx)<=windWidth(o,out)/2){
      if(editorMachineHit(runtime,windOrigin(center,dx,dy,y*dx-x*dy),{x:actor.x,y:actor.y-25}).wall)continue;
      return {...o,x:center.x,y:center.y,w:0,h:0,angle:(airStyles.has(out.assetStyle)||airNozzles.has(out.assetStyle))?out.angle:0,flipX:(airStyles.has(out.assetStyle)||airNozzles.has(out.assetStyle))&&out.flipX,flipY:(airStyles.has(out.assetStyle)||airNozzles.has(out.assetStyle))&&out.flipY,flowDirection:dir,zoneStrength:o.machineForce};}
    }
  }
  return null;
}
function editorMachineWet(runtime,o,rate,hot,dt,flows){
  const state=runtime.states.get(o.id);
  if(o.type==="waterSplitter"){
    const old=flows.get(o.id)||{rate:0,hotRate:0};
    old.rate+=rate;if(hot)old.hotRate+=rate;
    flows.set(o.id,old);
  }else if(o.type==="waterWheel"){
    state.wetAt=runtime.time;state.latched=true;
  }else if(o.type==="planter"&&state.planted&&
    (o.growTemperature==="both"||(o.growTemperature==="warm")===hot)){
    state.growth=Math.min(o.growWater,(state.growth||0)+rate*dt);
  }
}
function drawEditorDuctHose(ctx,start,bend,end,width){
  const {path}=propBrush(ctx);
  const count=Math.min(80,Math.max(2,Math.ceil((editorMachineDistance(start,bend)+editorMachineDistance(bend,end))/(width*.48))));
  const points=Array.from({length:count+1},(_,i)=>{
    const t=i/count;
    return editorMachinePos(editorMachinePos(start,bend,t),editorMachinePos(bend,end,t),t);
  });
  const coordinates=points.map(({x,y})=>[x,y]);
  path(coordinates,"#19242d",width);
  path(coordinates,"#526e7b",width*.73);
  for(let i=1;i<count;i++){
    const p=points[i],before=points[i-1],after=points[i+1];
    const length=editorMachineDistance(before,after)||1;
    const nx=(before.y-after.y)/length*width*.36,ny=(after.x-before.x)/length*width*.36;
    path([[p.x-nx,p.y-ny],[p.x+nx,p.y+ny]],i%6?"#283e49":"#e6a14c",width*(i%6?.13:.3));
    path([[p.x-nx,p.y-ny],[p.x-nx*.28,p.y-ny*.28]],"#a8c0bd",width*.09);
  }
}
function drawEditorDuctConnections(ctx,runtime,opacity=()=>1){
  for(const fan of runtime.level.objects){
    if(!fan.enabled)continue;
    if(hose35(fan)){editorPaintOpacity(ctx,opacity(fan),()=>paint35(ctx,runtime,fan));continue}
    const v=vent(fan);
    if(!v&&fan.type!=="fan")continue;
    for(const key of !v?["airOutlet"]:v.k===2?["airNext","airFork"]:["airNext"]){
    if(!fan[key])continue;
    const duct=editorMachineFind(runtime,fan[key]);
    if(duct?.type!=="airDuct")continue;
    const tip=airGeometry(duct,runtime.states?.get(duct.id)?.direction??duct.direction),p=editorMachinePoint(duct),d=Math.min(duct.w,duct.h)*.16;
    const start=!v?editorMachinePoint(fan):v.k===1||key==="airFork"?editorWorldPoint(fan,fan.w/2,fan.h):editorWorldPoint(fan,fan.w,fan.h/2),end=vent(duct)?editorWorldPoint(duct,0,duct.h/2):airNozzles.has(duct.assetStyle)?{x:p.x-tip.dx*d,y:p.y-tip.dy*d}:editorWorldPoint(duct,duct.w*.19,duct.h*.69);
    editorPaintOpacity(ctx,Math.min(opacity(fan),opacity(duct)),()=>drawEditorDuctHose(ctx,start,{x:start.x,y:end.y},end,v?18:9));}
  }
}
function drawEditorMachineShell(ctx,o,material,outline,x,y,w,h){
  ctx.save();
  ctx.beginPath();ctx.moveTo(...outline[0]);
  for(const point of outline.slice(1))ctx.lineTo(...point);
  ctx.closePath();ctx.clip();
  drawEditorMaterialPanel(ctx,o,material,x,y,w,h,0);
  ctx.restore();
  propBrush(ctx).path([...outline,outline[0]],editorMaterialPalette(ctx,material).line,1.3);
}
function drawEditorMachine(ctx,o,s,time){
  if(frostArt.has(o.assetStyle))return paintFrost(ctx,o,s||{});
  if(gardenArt.has(o.assetStyle))return paintGarden(ctx,o,s||{});
  if(soundArt.has(o.assetStyle))return paintSound(ctx,o,s||{},time||0);
  if(o.type==="massScale"&&hoistArt.has(o.assetStyle))return paintScale(ctx,o,s);
  if(editorHoistCrankSupported(o)&&s&&hoistCrankVisual.has(s))return paintHoistCrank(ctx,o,s);
  if(hoistArt.has(o.assetStyle))return hoistSprite(ctx,hoistArt.get(o.assetStyle),hoistParts[o.type][3],o.w/2,o.h/2,o.w,o.h,s?.spin||0);
  if(opticSkins.has(o.assetStyle))return paintDevice(ctx,o,s||{},time||0);
  if(magnetArt.has(o.assetStyle))return paintDevice(ctx,o,s||{},time||0);
  if(vent(o))return drawVent(ctx,o,s,vent(o));
  if(o.type==="airDuct"&&paintAirTip(ctx,o,s||{}))return;
  if(o.type==="fan"&&drawSideFan(ctx,o,s||{},time||0))return;
  if(o.assetStyle==="air-winter-fan"&&paintWinterFan(ctx,o,s||{},time||0))return;
  const {path,disk,box,glow}=propBrush(ctx);
  const facility=o.theme==="waterworks";
  const material=editorPropMaterial(o.type,o.propMaterial);
  const surface=editorMaterialPalette(ctx,material);
  const x=o.w/2,y=o.h/2,sz=Math.min(o.w,o.h);
  const purple=facility?"#425b5e":"#785193",dark=facility?"#19292d":"#302341";
  const gold=facility?"#d2ad71":"#ffc96b",metal=facility?"#a8b8b3":"#a79fc4",aqua=facility?"#8dc6c7":"#70d7e3";
  const bolt=(x,y)=>disk(x,y,Math.max(1,sz*.027),facility?"#9db3ad":"#e0c3e6");
  const branch=(s.branch??o.startBranch)==="b"?1:-1;
  const leverTravel=time<(s.switchUntil??0)&&o.switchDelay>0?
    branch*(1-2*(s.switchUntil-time)/o.switchDelay):branch;
  switch(o.type){
    case "waterSplitter":{
      if(surface){
        drawEditorMaterialPanel(ctx,o,material,x-sz*.27,y-sz*.29,sz*.54,sz*.58,sz*.08);
        for(const dy of [-.2,.2])bolt(x-sz*.18,y+sz*dy);
      }else {
        box(0,y-sz*.27,sz*.14,sz*.54,purple,3);
        bolt(sz*.07,y-sz*.17);bolt(sz*.07,y+sz*.17);
      }
      const inlet=o.inletTap?[x,0]:[o.w*.12,y];
      const points=[[o.w*.85,o.h*.2],[o.w*.85,o.h*.8]];
      for(const [i,p] of points.entries()){
        path([inlet,[x,y],p],dark,sz*.28);
        path([inlet,[x,y],p],surface?.light??gold,sz*.18);
        disk(...p,sz*.11,aqua);
        ctx.save();ctx.font="bold "+Math.max(10,sz*.17)+"px system-ui";ctx.textAlign="center";
        ctx.fillStyle="#fff0d6";ctx.fillText(i===0?"A":"B",p[0],p[1]+(i===0?-sz*.15:sz*.24));ctx.restore();
      }
      if(o.operator==="shadow"||o.operator==="hero"){
        box(x-46,o.h+6,92,16,facility?"#1b2b32":"#332641",4);
        ctx.save();ctx.fillStyle="#f1dfb8";ctx.textAlign="center";ctx.textBaseline="middle";
        ctx.font="600 11px system-ui";ctx.fillText(o.operator==="shadow"?"Pouze Stín":"Pouze Panáček",x,o.h+14);ctx.restore();
      }
      disk(x,y,sz*.16,surface?.line??(facility?"#54686a":"#9f6b42"));
      path([[x,y],[x+leverTravel*sz*.19,y-sz*.2]],facility?"#dfbc81":"#d896fc",sz*.12);
      break;
    }
    case "waterWheel":case "fan":{
      const wheel=o.type==="waterWheel",radius=sz*.42;
      if(!wheel){
        if(surface){
          drawEditorMaterialPanel(ctx,o,material,0,0,o.w,o.h,sz*.12);
          for(const px of [o.w*.11,o.w*.89])for(const py of [o.h*.11,o.h*.89]){
            disk(px,py,sz*.042,surface.line);
            disk(px,py,sz*.021,surface.light);
          }
        }else box(0,0,o.w,o.h,purple,10);
      }
      disk(x,y,radius,dark);
      if(surface&&wheel){
        const edge=radius*.94;
        ctx.save();
        ctx.beginPath();ctx.arc(x,y,edge,0,Math.PI*2);ctx.clip();
        ctx.fillStyle=surface.base;ctx.fillRect(x-edge,y-edge,2*edge,2*edge);
        editorPaintMaterial(ctx,o,material,[x-edge,y-edge,x+edge,y+edge]);
        ctx.restore();
      }else disk(x,y,radius*.92,facility?"#526567":wheel?"#a96837":"#52416d");
      disk(x,y,radius*.74,dark);
      const rotation=wheel?(s.rotation||0):time*(s.active===false?0:8);
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4+rotation;
        const tip=[x+Math.cos(a)*radius*.96,y+Math.sin(a)*radius*.96];
        if(surface&&!wheel){
          const root=[x+Math.cos(a)*radius*.18,y+Math.sin(a)*radius*.18];
          const sweep=[x+Math.cos(a-.24)*radius*.68,y+Math.sin(a-.24)*radius*.68];
          path([root,sweep,[x+Math.cos(a-.09)*radius*.70,y+Math.sin(a-.09)*radius*.70]],metal);
        }else path([[x,y],tip],surface?.light??(wheel?gold:metal),sz*(wheel?.055:.08));
        if(wheel)disk(...tip,sz*.047,surface?.line??gold);
      }
      disk(x,y,sz*.105,surface?.line??(wheel?gold:metal));
      if(surface)disk(x,y,sz*.052,surface.light);
      if(s.spinning)glow(x+radius*.6,y-radius*.6,sz*.18,"#73dfffaa");
      break;
    }
    case "powerRouter":{
      if(surface)drawEditorMaterialPanel(ctx,o,material,1,1,o.w-2,o.h-2,sz*.1);
      else box(2,2,o.w-4,o.h-4,purple,8);
      box(sz*.2,sz*.15,o.w-sz*.4,o.h-sz*.3,dark,5);
      if(surface)box(o.w*.83,o.h*.15,o.w*.15,o.h*.7,surface.line,sz*.075);
      bolt(sz*.12,sz*.12);bolt(o.w-sz*.12,o.h-sz*.12);
      const grip={x:x+sz*.18,y:y+leverTravel*sz*.24};
      path([[x,y],[grip.x,grip.y]],o.leverColor,sz*.09);disk(grip.x,grip.y,sz*.085,o.leverColor);
      for(let i=0;i<2;i++)disk(o.w-7,o.h*(.28+i*.44),sz*.047,s.powered&&((s.branch??o.startBranch)==="a"?i===0:i===1)?gold:"#4c3b64");
      break;
    }
    case "powerBranch":case "beamSensor":case "listener":{
      if(surface){
        drawEditorMaterialPanel(ctx,o,material,1,1,o.w-2,o.h-2,sz*.15);
        const sensor=o.type==="beamSensor";
        if(sensor){
          disk(x,y,sz*.37,surface.line);
          disk(x,y,sz*.33,surface.light);
        }else {
          for(const px of [o.w*.14,o.w*.86])for(const py of [o.h*.14,o.h*.86])bolt(px,py);
        }
      }else box(1,1,o.w-2,o.h-2,purple,6);
      disk(x,y,sz*.32,dark);
      const lit=s.lit||s.pressed;
      disk(x,y,sz*.19,lit?gold:facility?"#537173":"#73688f");
      if(surface&&o.type==="listener"){
        for(const py of [.75,.81,.87])path([[o.w*.33,o.h*py],[o.w*.67,o.h*py]],surface.line,1);
      }
      if(surface&&o.type==="beamSensor")disk(x-sz*.052,y-sz*.063,sz*.039,lit?"#fff1c4":"#c5ecff");
      if(lit)glow(x,y,sz*.52,"#fbd991b0");
      break;
    }
    case "magnet":{
      const r=sz*.34,arm=sz*.22;
      ctx.save();ctx.translate(x,y);
      if(surface){
        const outer=r+sz*.11,inner=r-sz*.11;
        ctx.beginPath();
        ctx.moveTo(arm,outer);
        ctx.arc(0,0,outer,Math.PI/2,Math.PI*1.5);
        ctx.lineTo(arm,-outer);ctx.lineTo(arm,-inner);
        ctx.arc(0,0,inner,Math.PI*1.5,Math.PI/2,true);
        ctx.lineTo(arm,inner);ctx.closePath();
        ctx.save();ctx.clip();
        ctx.fillStyle=surface.base;ctx.fillRect(-outer,-outer,outer+arm,outer*2);
        editorPaintMaterial(ctx,o,material,[-outer,-outer,arm,outer]);
        ctx.restore();
        ctx.lineWidth=1.5;ctx.strokeStyle=surface.line;ctx.stroke();
        box(arm-sz*.17,-outer,sz*.09,sz*.22,"#d64e75",1);
        box(arm-sz*.17,inner,sz*.09,sz*.22,"#bb6cdd",1);
      }else{
        ctx.beginPath();ctx.arc(0,0,r,Math.PI/2,Math.PI*1.5);
        ctx.strokeStyle="#d64e75";ctx.lineWidth=sz*.22;ctx.stroke();
        path([[0,-r],[arm,-r]],"#d64e75",sz*.22);
        path([[0,r],[arm,r]],"#bb6cdd",sz*.22);
      }
      box(arm-3,-r-sz*.105,sz*.14,sz*.21,gold,2);box(arm-3,r-sz*.105,sz*.14,sz*.21,gold,2);
      if(s.active)glow(arm+8,0,sz*.32,"#bfaeff88");
      ctx.restore();break;
    }
    case "airDuct":{
      const [dx,dy]=editorFlowVectors[s.direction??o.direction];
      const inlet={x:o.w*.19,y:o.h*.69};
      const neck={x:x-dx*sz*.17,y:y-dy*sz*.17};
      if(surface)drawEditorMaterialPanel(ctx,o,material,inlet.x-sz*.14,inlet.y-sz*.13,sz*.28,sz*.26,sz*.045);
      else box(inlet.x-sz*.14,inlet.y-sz*.13,sz*.28,sz*.26,dark,sz*.045);
      bolt(inlet.x-sz*.09,inlet.y-sz*.077);bolt(inlet.x+sz*.09,inlet.y+sz*.077);
      drawEditorDuctHose(ctx,inlet,{x:neck.x-dx*sz*.18,y:inlet.y},neck,sz*.22);
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(Math.atan2(dy,dx));
      if(surface)drawEditorMaterialPanel(ctx,o,material,-sz*.29,-sz*.24,sz*.53,sz*.48,sz*.055);
      else box(-sz*.29,-sz*.24,sz*.53,sz*.48,dark,sz*.055);
      path([[-sz*.24,-sz*.11],[sz*.04,-sz*.21],[sz*.21,-sz*.17],[sz*.21,sz*.17],[sz*.04,sz*.21],[-sz*.24,sz*.11]],surface?.base??"#748e9b");
      box(-sz*.24,-sz*.145,sz*.065,sz*.29,metal,sz*.025);
      box(sz*.09,-sz*.217,sz*.15,sz*.434,surface?.light??metal,sz*.05);
      box(sz*.14,-sz*.165,sz*.09,sz*.33,"#13252d",sz*.031);
      path([[sz*.18,-sz*.105],[sz*.18,sz*.105]],"#54727b",sz*.021);
      path([[-sz*.15,-sz*.1],[sz*.08,-sz*.18]],"#c9d6d5",sz*.023);
      ctx.restore();
      break;
    }
    case "beamSource":case "freezer":{
      if(surface){
        const freezer=o.type==="freezer";
        drawEditorMaterialPanel(ctx,o,material,1,o.h*.17,o.w*.8,o.h*.66,sz*.12);
        box(o.w*.64,o.h*.23,o.w*.13,o.h*.54,surface.line,sz*.035);
        if(freezer){
          for(let i=0;i<3;i++)box(o.w*.08,o.h*(.31+i*.14),o.w*.18,sz*.035,surface.line,sz*.014);
        }else{
          box(o.w*.12,o.h*.39,o.w*.27,o.h*.22,surface.line,sz*.05);
          disk(o.w*.25,y,sz*.039,s.active===false?surface.light:gold);
        }
      }else {box(1,o.h*.17,o.w*.8,o.h*.66,purple,6);bolt(o.w*.14,y);}
      path([[o.w*.72,o.h*.31],[o.w*.98,o.h*.2],[o.w*.98,o.h*.8],[o.w*.72,o.h*.69]],o.type==="freezer"?aqua:gold);
      if(s.active!==false)glow(o.w*.91,y,sz*.43,o.type==="freezer"?"#83e3ffad":"#ffd973bb");
      if(o.type==="freezer"){ctx.fillStyle="#eafaff";ctx.font=(sz*.36)+"px system-ui";ctx.textAlign="center";ctx.fillText("❄",x,y+sz*.12);}
      break;
    }
    case "mirror":{
      if(surface){
        drawEditorMaterialPanel(ctx,o,material,x-sz*.1,y,sz*.2,o.h-y,sz*.06);
        drawEditorMaterialPanel(ctx,o,material,x-sz*.24,o.h-sz*.16,sz*.48,sz*.16,sz*.045);
      }else box(x-sz*.08,y,sz*.16,o.h-y,purple,3);
      disk(x,y,sz*.14,gold);
      ctx.save();ctx.translate(x,y);ctx.rotate((s.mirrorAngle??o.mirrorAngle)*Math.PI/180);
      if(surface)drawEditorMaterialPanel(ctx,o,material,-sz*.49,-sz*.16,sz*.98,sz*.32,sz*.05);
      else box(-sz*.49,-sz*.12,sz*.98,sz*.24,dark,4);
      box(-sz*.45,-sz*.085,sz*.9,sz*.17,"#dbe9fc",3);
      path([[-sz*.35,-sz*.05],[sz*.24,-sz*.05]],"#ffffff",2);ctx.restore();break;
    }
    case "winch":{
      if(surface)drawEditorMaterialPanel(ctx,o,material,3,o.h*.7,o.w-6,o.h*.24,sz*.05);
      else box(3,o.h*.7,o.w-6,o.h*.24,purple,4);
      box(o.w*.2,o.h*.2,o.w*.6,o.h*.56,dark,8);
      for(let i=0;i<5;i++)disk(o.w*(.35+i*.06),o.h*.45,sz*.19,i%2?gold:"#b88845");
      if(surface){
        for(const px of [o.w*.21,o.w*.69]){
          drawEditorMaterialPanel(ctx,o,material,px,o.h*.25,o.w*.1,o.h*.4,sz*.04);
          disk(px+o.w*.05,o.h*.45,sz*.032,surface.line);
        }
        bolt(o.w*.16,o.h*.83);bolt(o.w*.84,o.h*.83);
      }
      path([[x,y],[o.w*.82,o.h*.38],[o.w*.82,o.h*.8]],gold,3);
      disk(o.w*.82,o.h*.82,sz*.075,gold);break;
    }
    case "ropeEye":{
      if(surface){
        const outer=sz*.35,inner=sz*.18;
        disk(x,y,outer+1,surface.line);
        ctx.save();
        ctx.beginPath();
        ctx.arc(x,y,outer,0,Math.PI*2);
        ctx.moveTo(x+inner,y);
        ctx.arc(x,y,inner,0,Math.PI*2);
        ctx.clip("evenodd");
        ctx.fillStyle=surface.base;
        ctx.fillRect(x-outer,y-outer,2*outer,2*outer);
        editorPaintMaterial(ctx,o,material,[x-outer,y-outer,x+outer,y+outer]);
        ctx.strokeStyle=surface.light;ctx.lineWidth=Math.max(1,sz*.04);
        ctx.beginPath();ctx.arc(x,y,outer*.84,Math.PI*1.04,Math.PI*1.7);ctx.stroke();
        ctx.restore();
        disk(x,y,inner,dark);
      }else {
        disk(x,y,sz*.34,gold);disk(x,y,sz*.19,dark);
      }
      break;
    }
    case "massScale":{
      box(0,3,o.w,o.h*.22,aqua,4);
      if(surface){
        drawEditorMaterialPanel(ctx,o,material,3,o.h*.27,o.w-6,o.h*.68,sz*.12);
        disk(x,o.h*.58,sz*.4,surface.line);
        for(const px of [o.w*.10,o.w*.90])bolt(px,o.h*.82);
      }else box(3,o.h*.27,o.w-6,o.h*.68,purple,5);
      disk(x,o.h*.58,sz*.36,"#f0ddba");
      const a=Math.PI+(Math.min(1,(s.mass||0)/o.massThreshold)*Math.PI);
      path([[x,o.h*.58],[x+Math.cos(a)*sz*.26,o.h*.58+Math.sin(a)*sz*.26]],"#673d70",2);
      disk(o.w*.86,o.h*.58,sz*.08,s.pressed?"#a9ef8b":"#53436a");break;
    }
    case "metalWeight":{
      const body=[[o.w*.18,o.h*.14],[o.w*.82,o.h*.14],[o.w*.96,o.h*.93],[o.w*.04,o.h*.93]];
      if(surface){
        ctx.save();
        ctx.beginPath();ctx.moveTo(...body[0]);
        for(const point of body.slice(1))ctx.lineTo(...point);
        ctx.closePath();ctx.clip();
        drawEditorMaterialPanel(ctx,o,material,0,o.h*.14,o.w,o.h*.79,0);
        ctx.restore();
        path([...body,body[0]],surface.line,1.4);
        box(o.w*.21,o.h*.48,o.w*.58,o.h*.2,surface.line,sz*.05);
        path([[o.w*.44,o.h*.53],[o.w*.44,o.h*.6],[o.w*.56,o.h*.6],[o.w*.56,o.h*.53]],gold,Math.max(1,sz*.045));
      }else path(body,"#6d7397");
      box(o.w*.32,o.h*.08,o.w*.36,o.h*.25,metal,4);bolt(o.w*.18,o.h*.73);bolt(o.w*.82,o.h*.73);break;
    }
    case "bell":{
      const age=time-(s.ringAt??-100);
      ctx.save();ctx.translate(x,o.h*.19);ctx.rotate(age<.65?Math.sin(age*24)*(.65-age):0);
      const shell=[[-sz*.32,sz*.56],[-sz*.23,sz*.22],[-sz*.12,0],[sz*.12,0],[sz*.23,sz*.22],[sz*.32,sz*.56]];
      if(surface){
        drawEditorMachineShell(ctx,o,material,shell,-sz*.32,0,sz*.64,sz*.56);
        box(-sz*.32,sz*.50,sz*.64,sz*.075,surface.line,sz*.04);
        path([[-sz*.24,sz*.49],[sz*.24,sz*.49]],surface.light,Math.max(1,sz*.026));
      }else path(shell,gold);
      disk(0,sz*.63,sz*.07,"#d78d4f");ctx.restore();
      if(age>=0&&age<.55){ctx.save();ctx.globalAlpha*=1-age/.55;glow(x,y,sz*(.45+age),"#ffd88ca0");ctx.restore();}
      break;
    }
    case "seed":{
      ctx.save();ctx.translate(x,y);ctx.rotate(-.43);
      ctx.beginPath();ctx.ellipse(0,0,sz*.23,sz*.39,0,0,2*Math.PI);
      ctx.fillStyle=surface?.base??gold;ctx.fill();
      if(surface){
        ctx.save();ctx.clip();
        editorPaintMaterial(ctx,o,material,[-sz*.23,-sz*.39,sz*.23,sz*.39]);
        ctx.restore();
        ctx.strokeStyle=surface.line;ctx.lineWidth=1;ctx.stroke();
        path([[0,-sz*.26],[-sz*.07,0],[0,sz*.24]],surface.light,1);
      }
      ctx.restore();break;
    }
    case "planter":{
      const pot=[[o.w*.12,o.h*.22],[o.w*.88,o.h*.22],[o.w*.73,o.h*.96],[o.w*.27,o.h*.96]];
      if(surface){
        drawEditorMachineShell(ctx,o,material,pot,o.w*.12,o.h*.22,o.w*.76,o.h*.74);
        drawEditorMaterialPanel(ctx,o,material,o.w*.08,o.h*.17,o.w*.84,o.h*.2,3);
        box(o.w*.17,o.h*.17,o.w*.66,o.h*.043,"#43342b",2);
      }else {
        path(pot,facility?"#526369":"#bd6b47");
        box(o.w*.08,o.h*.17,o.w*.84,o.h*.2,facility?"#849b96":"#e49462",3);
      }
      const fraction=Math.min(1,(s.growth||0)/o.growWater);
      if(fraction>0){
        const route=editorPlantRoute(o),length=route.length*fraction;
        const local=point=>{const p=editorLocalPoint(o,point);return [p.x,p.y];};
        const points=[[x,y],local(route.root)];
        for(const leg of route.segments)if(leg.start+leg.span<length)points.push(local(leg.to));
        points.push(local(editorPlantPointAt(route,length)));
        path(points,"#7bc075",Math.max(3,sz*.09));
        for(let i=16;i<length;i+=20){
          const p=editorPlantPointAt(route,i),q=editorPlantPointAt(route,i+1);
          const angle=Math.atan2(q.y-p.y,q.x-p.x),side=i%40===16?1:-1;
          const dx=Math.cos(angle),dy=Math.sin(angle),leaf=side*sz*.48;
          path([local(p),local({x:p.x+dx*8-dy*leaf,y:p.y+dy*8+dx*leaf}),
            local({x:p.x-dx*4-dy*leaf*.55,y:p.y-dy*4+dx*leaf*.55})],"#81cc73");
        }
      }
      break;
    }
  }
}
function editorDrawWaterPipe(ctx,points){
  const {path,disk}=propBrush(ctx);
  const coords=points.map(({x,y})=>[x,y]);
  path(coords,"#172439",12);
  path(coords,"#8a9eb2",8);
  path(coords,"#41566b",4);
  for(const p of [points[0],points.at(-1)]){
    disk(p.x,p.y,6,"#273c51");
    disk(p.x,p.y,4,"#71879b");
  }
}

function editorDrawPipeFlow(ctx,points,hot,time){
  const {path}=propBrush(ctx),coords=points.map(({x,y})=>[x,y]);
  ctx.save();
  path(coords,hot?"#e29a68":"#318bab",4);
  ctx.setLineDash([6,13]);ctx.lineDashOffset=-time*59;
  path(coords,hot?"#ffd1a0":"#b9f4ff",2.5);
  ctx.restore();
}

function editorSplitterBranchPath(split,index,target,tank){
  const start=editorWorldPoint(split,split.w*.85,split.h*(index===0?.2:.8));
  if(!target)return [start];
  const towardLeft=target.x+target.w/2<start.x,dir=towardLeft?-1:1;
  if(target.type==="waterTank"){
    const side=editorWorldPoint(target,target.w*(towardLeft?.94:.06),target.h*.92);
    const bend=start.x+(side.x-start.x)*.84;
    return [start,{x:bend,y:start.y},{x:bend,y:side.y},side];
  }
  if(target.type==="waterWheel"&&tank){
    const mount=editorWorldPoint(target,target.w*(towardLeft?.88:.12),target.h*.5);
    const bottom=Math.max(start.y+38,tank.y+tank.h+20);
    const bend=start.x+dir*22,approach=mount.x-dir*18;
    return [start,{x:bend,y:start.y},{x:bend,y:bottom},{x:approach,y:bottom},{x:approach,y:mount.y},mount];
  }
  const mount=editorWorldPoint(target,target.w*.48,target.h*(target.type==="waterWheel"?.12:0));
  const bend=start.x+dir*36,routeY=Math.min(start.y,mount.y)-20;
  return [start,{x:bend,y:start.y},{x:bend,y:routeY},{x:mount.x,y:routeY},mount];
}

function editorDrawSplitterPipes(ctx,runtime,o,state){
  if(o.controlArt==="aqua3")return;
  const {disk}=propBrush(ctx),time=runtime.time;
  const hub=editorWorldPoint(o,o.w*.5,o.h*.5);
  const source=editorMachineFind(runtime,o.inletTap);
  let feed=[],input;
  if(source){
    const from=editorWaterOutlet(source),to=editorWorldPoint(o,o.w*.5,0);
    feed=[from,{x:from.x,y:to.y},to];
    input=runtime.states.get(source.id);
    editorDrawWaterPipe(ctx,feed);
  }

  const targets=[o.branchA,o.branchB].map(id=>editorMachineFind(runtime,id));
  const tank=targets.find(target=>target?.type==="waterTank");
  const branches=targets.map((target,index)=>editorSplitterBranchPath(o,index,target,tank));
  for(const branch of branches)if(branch.length>1)editorDrawWaterPipe(ctx,branch);

  const feedFlow=input?.pipedTo===o.id;
  const index=(state.branch??o.startBranch)==="a"?0:1;
  if(!state.hasFlow){
    if(feedFlow)editorDrawPipeFlow(ctx,[...feed,hub],input.warm,time);
    return;
  }
  const inlet=source?editorWorldPoint(o,o.w*.5,0):editorWorldPoint(o,o.w*.12,o.h*.5);
  const path=[...(feedFlow?feed:[inlet]),hub,...branches[index]];
  const hot=state.branchJet?.[2];
  editorDrawPipeFlow(ctx,path,hot,time);

  const target=targets[index];
  if(target?.type!=="waterTank")return;
  const fill=runtime.states.get(target.id).fill??target.initialFill;
  if(fill>=99.99)return;
  const end=branches[index].at(-1);
  const surface=target.y+target.h*(1-fill/100);
  const rise=Math.min(34,Math.max(4,end.y-surface+2));
  for(let i=0;i<5;i++){
    const phase=(time*1.65+i*.21)%1;
    ctx.save();ctx.globalAlpha*=.9*(1-phase);
    disk(end.x+Math.sin(i*3+phase*6)*4,end.y-phase*rise,1.3+phase*1.2,hot?"#ffd4ae":"#b2f3ff");
    ctx.restore();
  }
}

function drawEditorMachineEffects(ctx,runtime,opacity=()=>1){
  let airSolids;
  const {path,disk}=propBrush(ctx);
  for(const o of runtime.level.objects)if(o.enabled){
    const s=runtime.states.get(o.id);
    // No effects means no opacity/group traversal or Canvas state setup.
    if(!(s.spraying&&s.frostAim||s.beams?.length||o.type==="waterSplitter"||o.type==="winch"||
      o.type==="fan"&&s.active||o.type==="waterTank"&&o.hasFloat||
      (o.type==="water"||o.type==="waterTank")&&s.freezeUntil>runtime.time))continue;
    editorPaintOpacity(ctx,opacity(o),()=>{
    if(s.spraying&&s.frostAim)drawFrostJet(ctx,s.frostAim,runtime.time);
    if(s.beams?.length)lightStrokes(ctx,s.beams,runtime.time);
    if(o.type==="waterSplitter"){
      editorDrawSplitterPipes(ctx,runtime,o,s);
      const linked=editorMachineFind(runtime,(s.branch??o.startBranch)==="a"?o.branchA:o.branchB);
      if(s.branchJet&&!linked){
        const [a,b,hot]=s.branchJet;
        for(let i=0;i<8;i++){
          const phase=(runtime.time*2.8+i/8)%1;
          const p=editorMachinePos(a,b,phase);
          disk(p.x+Math.sin(i+phase*7)*2,p.y,1.8,hot?"#ffba94":"#8ce9ff");
        }
      }
    }
    if(o.type==="winch")drawHoist(ctx,runtime,o,s.eyeId);
    if(o.type==="fan"&&s.active)for(const out of ventOutputs(runtime,o))paintGusts(ctx,runtime,o,airSolids??=runtime.solids(false),out);
    if(o.type==="waterTank"&&o.hasFloat){
      const b=editorMachineBody(runtime,o);
      const material=editorPropMaterial(o.type,o.propMaterial);
      if(material){
        ctx.save();
        ctx.translate(b.x,b.y);
        drawEditorMaterialPanel(ctx,b,material,0,0,b.w,b.h,4);
        ctx.restore();
      }else if(o.theme==="waterworks"){
        const {box,path}=propBrush(ctx);
        box(b.x,b.y,b.w,b.h,"#ad8452",4);
        path([[b.x+4,b.y+3],[b.x+b.w-4,b.y+3]],"#e1bd81",2);
        for(let x=b.x+12;x<b.x+b.w-5;x+=21)box(x,b.y+7,2,b.h-8,"#795f41");
      }else propBrush(ctx).box(b.x,b.y,b.w,b.h,"#f7bd78",4);
    }
    if((o.type==="water"||o.type==="waterTank")&&s.freezeUntil>runtime.time){
      const fill=o.type==="waterTank"?s.fill:100;
      const b={...o,y:o.y+o.h*(1-fill/100)-8,h:8};
      propBrush(ctx).box(b.x,b.y,b.w,b.h,"#b7edff",2);
    }
    });
  }
}

function editorWaterMachineSurfaces(runtime,o){
  const result=[];
  if(o.type==="waterTank"&&o.hasFloat)result.push(editorMachineBody(runtime,o));
  const s=runtime.states.get(o.id);
  if(s.freezeUntil>runtime.time){
    const fill=o.type==="waterTank"?s.fill:100;
    if(fill>0)result.push({
      ...o,iceSurface:true,behavior:"ice",y:o.y+o.h*(1-fill/100)-8,h:8,
      slipperiness:94,iceControl:45,iceDrift:0,iceMaxSpeed:300,slopeForce:1
    });
  }
  return result;
}
function editorActorInHotJet(actor,start,jets=[]){
  const top=actor.y-(actor.crouch?38:60)*start.h/80;
  return jets.some(({jet,limit})=>{
    const a=jet(0),b=jet(limit);
    const count=Math.max(2,Math.ceil(editorMachineDistance(a,b)/5));
    for(let i=0;i<=count;i++){
      const p=jet(i/count*limit);
      if(Math.abs(p.x-actor.x)<(actor.halfWidth||12)+2&&p.y>=top&&p.y<=actor.y)return true;
    }
    return false;
  });
}
function editorMachinePushWeights(runtime,objects,dt){
  for(const fan of objects.filter(o=>o.type==="fan"&&o.pushWeights&&runtime.states.get(o.id).active)){
    for(const out of ventOutputs(runtime,fan)){
    const {center,dx,dy}=airGeometry(out,runtime.states.get(out.id).direction??out.direction);
    const terrain=runtime.solids(false);
    for(const piece of terrain){
      if(piece.o.type!=="metalWeight"||runtime.states.get(piece.source.id).suspended)continue;
      const p=editorMachinePoint(piece.o),x=p.x-center.x,y=p.y-center.y,along=x*dx+y*dy;
      if(along<0||along>fan.machineRange||Math.abs(x*dy-y*dx)>windWidth(fan,out)/2)continue;
      if(editorMachineHit(runtime,windOrigin(center,dx,dy,y*dx-x*dy),p,false,new Set([piece.source.id])).wall)continue;
      runtime.shiftCrate(piece,dx*fan.machineForce*dt,dy*fan.machineForce*dt,terrain);
      if(dy<0)runtime.states.get(piece.source.id).fallSpeed=0;}
    }
  }
}

const editorMachineHelp={
  waterSplitter:["Rozděluje přívod vody do jedné větve. Při přepínání se obě na chvíli uzavřou.","Namiř kohoutek nebo hadici na vstup. Připoj nádrž a kolo na výstupy A/B a přepni klávesou E.","Výchozí větev, prodleva, oprávněná postava a oba cíle. Přiřazený přívodní kohoutek kreslí napájecí trubku. Barevné pulzy ukazují, kudy právě teče voda."],
  floatTank:["Plovák drží vodorovnou polohu a při stoupání nebo klesání hladiny veze postavu.","Postav nádrž pod horní chodbu. Zastav přítok u požadované výšky a vypouštění ovládej např. pákou.","Šířka a výška plováku, násobek plnění, průtok, počáteční hladina a ovladač výpusti."],
  waterWheel:["Proud vody roztočí lopatky a kolo začne vysílat signál. Trvalé sepnutí ho udrží v chodu i po zastavení vody.","Namiř trysku na kolo nebo ho nastav jako cíl rozbočovače. U mostu vyber kolo jako ovladač.","Otáčky, doběh a trvalé sepnutí po prvním zásahu."],
  powerRouter:["Napájený vstup propojí s jednou ze dvou větví. Při přepnutí jsou obě dočasně vypnuté.","Vyber jako vstup zásuvku nebo strojní vstup. Vlož dva Výstupy větve, nastav A/B a u každého přiřaď tento přepínač.","Výchozí větev, doba přepnutí, barva madla a postava, která smí přepínat."],
  powerBranch:["Vysílá signál jen při napájení vybrané větve svého přepínače.","U výtahu nebo brány vyber tento výstup jako ovladač.","Větev A/B a přepínač napájení."],
  magnet:["Spárovaná bedna reaguje i bez označení jako kovová. Bez párování reaguje nejbližší závaží nebo kovová bedna. Dosah se měří od okraje k okraji. Zeď pole zastaví.","Přenosný magnet vezmi a polož tlačítkem Použít (E). Pevný elektromagnet připoj kabelem ke zdroji nebo přiřaď ovladač. Po odpojení náklad spadne.","Účinek magnetu, dosah, rychlost a volitelný konkrétní cíl. Tyrkysové šipky míří dovnitř při přitažení, oranžové ven při odpuzování."],
  fan:["Ve Vzduchu vyber boční ventilátor s vrtulí nebo mřížkou. Směr otáčí výdech nahoru, dolů, doleva či doprava. Vrtule se otáčí podle rychlosti proudu. Ventilátor dokáže postrčit postavy a lehká závaží. Pevná hadice fouká z posledního bodu. Přenosnou vezmi u ventilátoru tlačítkem Použít, šipkami namiř a znovu polož.","Připoj vzduch k šachtě nebo odfoukni závaží na váhu. Ve vlastnostech ventilátoru vyber Ventilační hadice. U pevné trasy umísti konec a přidej body ohybu. U přenosné se vrať k ventilátoru a stiskni Použít pro stažení.","Šířka proudu určuje zásah postav i závaží. 100 % odpovídá výdechu, 50 % polovině a 200 % dvojnásobku. Dosah a rychlost nastav zvlášť."],
  airDuct:["Vzduch vstupuje zleva. Koleno zatáčí dolů, rozbočovač vede rovně i dolů. Díly otoč v editoru. Klapku přepíná E.","Ve Vazbách spoj ventilátor s prvním dílem a každý výstup s dalším dílem nebo koncovkou. Jen koncovka fouká. E ji otočí.","Výchozí směr a uzamčení směru."],
  beamSource:["Vysílá světlo, které se odráží od zrcadel a končí na překážce či čidle.","Nastav směr, barvu, dosah a šířku. Přerušovaný náhled ukazuje trasu neaktivního zdroje.","Proud lze zapínat kabelem nebo ovladačem. Dosah platí pro celou cestu."],
  mirror:["Odráží paprsek podle úhlu dopadu.","U zrcadla stiskni Použít nebo E.","Výchozí úhel, krok a horní mez."],
  beamSensor:["Při zásahu správnou barvou vyšle signál.","Vyber čidlo jako ovladač dveří nebo stroje.","Přijímaná barva může být i libovolná."],
  rayFilter:["Změní procházející světlo na zvolenou barvu.","Vlož filtr mezi zdroj a čidlo.","Výstupní barva."],
  rayFork:["Rozdělí paprsek na dvě větve.","Jedna pokračuje rovně, druhá kolmo.","Vlevo nebo vpravo ve směru paprsku."],
  rayPrism:["Rozloží bílé světlo na červené, zelené a modré.","Barevné světlo prochází rovně.","Odklon červené a modré od zelené."],
  ropePulley:["Mění směr tahu lana.","Umísti ji nad náklad a vyber ji u navijáku jako Vodicí kladku.","Délka lana zahrnuje oba úseky. Minimum určuje odstup oka od kladky."],
  winch:["Připojí se k povolenému oku. Další stisk přepne na povolování a další odpojí hák.","Vyber závaží přímo nebo připoj oko k bedně. Pro změnu směru tahu vyber vodicí kladku. Stiskni E v dosahu navijáku.","Minimální a maximální délka, rychlost, povolené oko a osa pohybu."],
  ropeEye:["Bod, ke kterému se může připojit hák navijáku.","Polož oko na předmět a přiřaď ho v nastavení. Oko sleduje jeho posun.","Přitahovaný předmět a výchozí pozice oka."],
  massScale:["Sčítá hmotnosti postav a předmětů na desce. Po dosažení prahu vyšle signál.","Přesuň na ni závaží nebo nech na ní stát obě postavy.","Každá povolená postava přidá 1. Při prahu 3 stačí závaží o hmotnosti 2 a panáček. Ručička malované váhy při sepnutí zezelená."],
  metalWeight:["Pohyblivé závaží s nastavitelnou hmotností. Reaguje na magnet i proud vzduchu.","Přesuň ho na váhu nebo k němu připoj oko navijáku.","Hmotnost, posouvání postavami, poloha a rozměry."],
  bell:["E zazvoní. Přenosná varianta se současně zvedne nebo položí.","Zazvoň poblíž kompatibilního posluchače. Stín může zvonit, zatímco panáček čeká u mechanismu.","Tón, dosah, povolená postava, přenosnost a volitelné tlumení zdmi. Platí menší z obou dosahů."],
  listener:["Po zvonění v dosahu sepne na zadanou dobu.","Připoj bránu nebo most na posluchače a nastav čas na průchod.","Vyber jeden tón nebo všechny tóny, dosah a dobu sepnutí. Při příjmu se rozsvítí drahokam."],
  freezer:["Postupně vytvoří dočasnou ledovou krustu na studené hladině. Horký proud ji rozpustí.","Přiřaď vodní plochu nebo nádrž se studenou vodou. Malovaná tryska míří automaticky na nejbližší bod hladiny. Dosah se měří od středu trysky.","Dosah, doba zamrznutí, životnost ledu, vodní plocha a zdroj aktivace."],
  seed:["Sběratelné semínko spotřebované při zasazení.","Seber ho dotykem a použij E u květináče. Pokud má květináč přiřazené semínko, přijme jen tento konkrétní kus.","Poloha a povinný sběr."],
  planter:["Po zasazení a zalévání vypěstuje výhonek, po němž lze lézt.","V Propojení můžeš vybrat Požadované semínko. Bez výběru stačí libovolné. Zasaď ho pomocí E a zalévej vodou správné teploty. Nad něj umísti plošinu.","Množství vody, její teplota a trasa růstu upravitelná body v mapě. Po dorostení je k dispozici i signál."],
  coldTap:["Kohoutek s modrým ventilem a symbolem vločky.","Připoj hadici a zalévej nebo napusť nádrž.","Teplota, průtok, spouštění a výchozí stav."],
  hotTap:["Kohoutek s červeným ventilem, párou a horkým proudem.","Horkou vodou rozpustíš povolený led. Vyhni se proudu, pokud je zapnuté opaření.","Teplota, průtok, výchozí stav a opaření proudem."],
  hotWater:["Horká vodní plocha spustí samostatnou animaci opaření a ztrátu života.","Použij ji jako hazard. Panáček se vrátí na kontrolní bod nebo start.","Teplota, rozměry, nastavení vody a délka opaření a návratu."]
};

// Alternating holds in arc-length coordinates. One hand stays planted while
// the other advances. Reversing travel retraces the same contact sequence.
function editorTraverseHands(line,at,scale=1){
  const u=editorClamp(at,0,1)*((line.distances?.length||2)-1);
  const i=Math.min(Math.floor(u),(line.distances?.length||2)-2);
  const d=line.distances||[0,line.length];
  const distance=d[i]+(u-i)*(d[i+1]-d[i]);
  const step=12*scale;
  return [0,1].map(side=>{
    const v=distance/step-side;
    const base=2*Math.floor(v/2),phase=v-base;
    const t=Math.max(0,phase-1);
    const target=(base+side+.5+2*t*t*(3-2*t))*step;
    const grip=editorRopeAdvance(line,at,target-distance);
    const p=editorRopeAlong(line,grip);
    return {x:p.x,y:p.y+Math.sin(Math.PI*t)*4*scale,grip,holding:t===0};
  });
}

const editorRouteFormat=(()=>{
// Polyline in world coordinates. Rebuild when anchors move. Retain the source
// segment index even when adjacent anchors coincide during editing.
function ropePath(points) {
  if (!Array.isArray(points) || points.length < 2) return null;
  let length = 0;
  const segments = [];
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (!Number.isFinite(p?.x) || !Number.isFinite(p?.y)) return null;
    if (!i) continue;
    const a = points[i - 1];
    const dx = p.x - a.x, dy = p.y - a.y;
    const size = Math.hypot(dx, dy);
    if (!size) continue;
    const end = length + size;
    if (!Number.isFinite(end) || end <= length) return null;
    segments.push({index:i - 1, x:a.x, y:a.y, bx:p.x, by:p.y,
      tx:dx / size, ty:dy / size, size, start:length, end});
    length = end;
  }
  return segments.length ? {length, segments} : null;
}

function ropeSegmentPoint(s, distance) {
  const t = distance === s.end ? 1 : (distance - s.start) / s.size;
  return {x:t === 1 ? s.bx : s.x + (s.bx - s.x) * t,
    y:t === 1 ? s.by : s.y + (s.by - s.y) * t,
    tx:s.tx, ty:s.ty, index:s.index, distance, t};
}

// Clamp to the ends. At a knot use the outgoing direction for forward motion.
function ropePointAt(path, distance) {
  if (!path?.segments?.length || !Number.isFinite(distance)) return null;
  distance = Math.max(0, Math.min(distance, path.length));
  let lo = 0, hi = path.segments.length - 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (distance < path.segments[mid].end) hi = mid;
    else lo = mid + 1;
  }
  return ropeSegmentPoint(path.segments[lo], distance);
}

// Equal projections at a crossing select the first passage along the rope.
// After grabbing, follow distance with ropePointAt to avoid switching branches.
function ropeNearest(path, p) {
  if (!path?.segments?.length || !Number.isFinite(p?.x) || !Number.isFinite(p?.y)) return null;
  let best = null;
  for (const s of path.segments) {
    const along = (p.x - s.x) * s.tx + (p.y - s.y) * s.ty;
    const distance = Math.max(s.start, Math.min(s.end, s.start + along));
    const q = ropeSegmentPoint(s, distance);
    const gap = Math.hypot(p.x - q.x, p.y - q.y);
    if (Number.isFinite(gap) && (!best || gap < best.gap)) best = {distance, gap};
  }
  return best && {...ropePointAt(path, best.distance), gap:best.gap};
}

// Optional level.ropeRoutes, independent of legacy vertical rope objects.
// Attached points are offsets in world axes from an object's anchor position.
function ropeRoute(raw) {
  const validId=id=>typeof id==='string'&&id.trim()&&id.length<=160;
  const modes=['walk','hang','climb','slide','swing','ride'];
  if(raw?.version!==1||!validId(raw.id)||!Array.isArray(raw.points)||
     raw.points.length<2||raw.points.length>128||!Array.isArray(raw.spans)||
     raw.spans.length!==raw.points.length-1)return null;
  const points=[],spans=[];
  for(const p of raw.points){
    if(!Number.isFinite(p?.x)||!Number.isFinite(p?.y)||p.anchor!=null&&!validId(p.anchor))return null;
    points.push({x:p.x,y:p.y,anchor:p.anchor??null});
  }
  for(const s of raw.spans){
    if(!Array.isArray(s?.modes)||s.modes.some(m=>!modes.includes(m))||
      !Number.isFinite(s.sag)||s.sag<0||s.sag>3000)return null;
    spans.push({modes:[...new Set(s.modes)],sag:s.sag});
  }
  return {version:1,id:raw.id,points,spans};
}
function ropeResolve(raw,anchors){
  const route=ropeRoute(raw);
  if(!route)return {error:'invalid-route'};
  const points=[],samples=[],sections=[];
  for(const p of route.points){
    const base=p.anchor===null?{x:0,y:0}:anchors.get(p.anchor);
    if(!Number.isFinite(base?.x)||!Number.isFinite(base?.y))return {error:'missing-anchor',id:p.anchor};
    points.push({x:base.x+p.x,y:base.y+p.y});
  }
  samples.push(points[0]);
  for(const [i,s] of route.spans.entries()){
    const a=points[i],b=points[i+1];
    if(a.x===b.x&&a.y===b.y)return {error:'collapsed-span',index:i};
    const count=s.sag?Math.min(96,Math.max(8,Math.ceil(Math.sqrt(s.sag*4)))):1;
    for(let n=1;n<=count;n++){
      const t=n/count;
      samples.push(n===count?b:{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t+4*s.sag*t*(1-t)});
      sections.push(i);
    }
  }
  const path=ropePath(samples);
  if(!path)return {error:'invalid-path'};
  for(const segment of path.segments){
    segment.section=sections[segment.index];
    segment.modes=route.spans[segment.section].modes;
  }
  return {path,points,error:null};
}
// Duplicate with selected anchors. Preserve unselected anchors by ID.
function ropeCopy(raw,newId,remap,dx,dy){
  const copy=ropeRoute(raw);
  if(!copy||newId===copy.id)return null;
  copy.id=newId;
  for(const p of copy.points){
    if(p.anchor===null){p.x+=dx;p.y+=dy}
    else if(remap.has(p.anchor))p.anchor=remap.get(p.anchor);
  }
  return ropeRoute(copy);
}
// Detach before deleting an object, preserving the visible shape.
function ropeDetach(raw,id,anchors){
  const copy=ropeRoute(raw),a=anchors.get(id);
  if(!copy||!a||id==null)return null;
  for(const p of copy.points)if(p.anchor===id){
    p.x+=a.x;p.y+=a.y;p.anchor=null;
  }
  return ropeRoute(copy);
}

return {read:ropeRoute,copy:ropeCopy,detach:ropeDetach,resolve:ropeResolve};
})();
// Optional V1 routes are keyed by the rope object's ID. Legacy levels stay sparse.
function editorNormalizeRopeRoutes(level){
  if(!Array.isArray(level.ropeRoutes))return;
  const seen=new Set(),routes=[];
  for(const raw of level.ropeRoutes){
    const route=editorRouteFormat.read(raw);
    if(!route||seen.has(route.id))throw Object.assign(new Error("Neplatná nebo nepodporovaná trasa lana. Data nebyla změněna."),{code:"LEVEL_UNSUPPORTED"});
    if(raw.fromPosts===true)route.fromPosts=true;
    seen.add(route.id);routes.push(route);
  }
  level.ropeRoutes=routes;
}
function editorCopyRopeRoutes(level,members,copies){
  if(!Array.isArray(level.ropeRoutes))return;
  const ids=new Map(members.map((member,i)=>[member.id,copies[i].id]));
  const routes=new Map(level.ropeRoutes.map(route=>[route.id,route]));
  for(const [i,member] of members.entries()){
    if(member.type!=="rope"||!routes.has(member.id))continue;
    const copy=copies[i];
    const route=editorRouteFormat.copy(routes.get(member.id),copy.id,ids,copy.x-member.x,copy.y-member.y);
    if(route&&routes.get(member.id).fromPosts)route.fromPosts=true;
    if(route)level.ropeRoutes.push(route);
  }
}
function editorRemoveRopeRoutes(level,removing){
  const current=editorRopeSnapshot(level);
  if(current.ropeRoutes)level.ropeRoutes=current.ropeRoutes;
  if(!Array.isArray(level.ropeRoutes))return;
  const anchors=new Map();
  for(const o of [...level.objects,...level.blocks]){
    if(removing.has(o.id))anchors.set(o.id,editorRopeAnchorKind(o)?editorRopeKnot(o):{x:o.x,y:o.y});
  }
  level.ropeRoutes=level.ropeRoutes.filter(r=>!removing.has(r.id)).map(route=>{
    for(const id of new Set(route.points.map(p=>p.anchor))){
      if(anchors.has(id))route=editorRouteFormat.detach(route,id,anchors)||route;
    }
    return route;
  });
}
// Derive a snapshot for two-post ropes without altering the editable legacy fields.
// Explicit route records take precedence over generated geometry.
function editorRopeSnapshot(level){
  const routes=(level.ropeRoutes||[]).filter(r=>!r.fromPosts);
  const known=new Set(routes.map(r=>r.id));
  const posts=new Map([...level.objects,...level.blocks].filter(editorRopeAnchorKind).map(o=>[o.id,o]));
  for(const rope of level.objects){
    if(rope.type!=="rope"||!rope.ropeEndPostId||known.has(rope.id))continue;
    const a=posts.get(rope.ropePostId),b=posts.get(rope.ropeEndPostId);
    if(!a||!b||a===b)continue;
    const line=editorRopeLine(rope,{...a,secondKnot:editorRopeKnot(b)});
    const coords=[line.start,...editorRopeHandles(rope,line),line.end];
    const points=coords.map((p,i)=>i===0||i===coords.length-1?
      {x:0,y:0,anchor:i===0?a.id:b.id}:{...p,anchor:null});
    const spans=coords.slice(1).map((p,i)=>{
      const dx=Math.abs(p.x-coords[i].x),dy=Math.abs(p.y-coords[i].y);
      const modes=[dx>=dy?"hang":"climb"];
      if(rope.ropeWalk&&dx>=dy)modes.push("walk");
      return {modes,sag:Math.max(0,Math.min(line.sag,(dx-dy)/4))};
    });
    routes.push({version:1,id:rope.id,points,spans,fromPosts:true});
  }
  return routes.length||level.ropeRoutes?{...level,ropeRoutes:routes}:level;
}

// A carrier uses the ordinary moving-deck collision, cargo and control rules.
// Its travel coordinate is distance along the live cable, never chord length.
const editorRideKinds=[["cabin","Kabina"],["seat","Sedačka"],["basket","Koš"],["box","Bedna"],["deck","Plošina"]];
const editorRideResolving=new WeakSet();
function editorRidePose(runtime,o,state){
  const rope=runtime.level.objects.find(r=>r.id===o.rideRopeId&&r.type==="rope"&&r.enabled&&r.ropeEndPostId&&!r.roleDecoration);
  if(!rope||editorRideResolving.has(state))return null;
  editorRideResolving.add(state);
  let post;
  try{post=editorRopePost(runtime,rope)}finally{editorRideResolving.delete(state)}
  if(!post)return null;
  const line=editorRopeLine(rope,post);
  if(line.segments?.some(s=>!s.modes.includes("ride")))return null;
  const distance=editorRouteOffset({travelX:line.length,speed:o.speed||90,pause:o.pause,
    routeStartPause:o.pause,routeStartDelay:o.routeStartDelay,routeMode:o.routeMode==="loop"?"pingpong":o.routeMode},state.motion||0).x;
  const point=delta=>editorRopeAlong(line,editorRopeAdvance(line,0,distance+delta));
  const contact=point(0),a=point(-4),b=point(4),drop=o.rideDrop||120;
  const tilt=editorClamp((b.y-a.y)/Math.max(1,Math.abs(b.x-a.x)),-1,1)*.075;
  return {x:contact.x-o.w/2,y:contact.y+drop,angle:0,ride:{contact,distance,tilt,drop}};
}
function editorRideLoaded(runtime,rope){
  return runtime.level.objects.some(o=>{
    if(!o.enabled||o.type!=="moving"||o.rideRopeId!==rope.id)return false;
    const deck=runtime.objectAt(o);
    if(!deck.ride)return false;
    if(runtime.actors.some((a,i)=>a&&(i===0||runtime.level.shadow)&&a.grounded&&
      (a.surface?.id===o.id||a.x>=deck.x&&a.x<=deck.x+deck.w&&Math.abs(a.y-deck.y)<3)))return true;
    return runtime.level.objects.some(c=>{
      if(!c.enabled||c.type!=="crate"||runtime.states.get(c.id)?.brokenAt!=null)return false;
      const load=runtime.objectAt(c);
      return load.x<deck.x+deck.w&&load.x+load.w>deck.x&&Math.abs(load.y+load.h-deck.y)<3;
    });
  });
}
function editorWinchBridge(runtime,o){
  const w=runtime.level.objects.find(v=>v.type==="winch"&&v.id===o.bridgeWinchId&&v.enabled);
  const s=w&&runtime.states.get(w.id),eye=s?.eyeId&&editorMachineFind(runtime,s.eyeId);
  if(!eye||!s.ropeOrigin||!s.heldLoad||!editorHoistTarget(runtime,eye))return 0;
  return editorClamp((s.ropeOrigin.y-editorHoistEye(runtime,eye).y)/40,0,1);
}
function editorDrawRide(ctx,o,front){
  const {contact,tilt,distance,drop}=o.ride,w=o.w/2,kind=o.rideKind||"cabin";
  ctx.save();
  ctx.translate(contact.x,o.y);
  const bar=(x,y,X,Y,color,width)=>{
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  };
  const beam=(x,y,X,Y)=>{
    bar(x,y,X,Y,"#392336",6);bar(x,y,X,Y,"#be792e",4);bar(x-1,y-1,X-1,Y-1,"#ffdf95",1.5);
  };
  if(!front){
    beam(0,-drop,0,-drop+14);
    for(const dir of [-1,1])beam(0,-drop+14,dir*w*.88,kind==="cabin"?-78:0);
    ctx.save();ctx.translate(0,-drop);ctx.rotate(distance/10);
    for(const [r,color] of [[11,"#422b32"],[9,"#f7cd76"],[7,"#754027"],[3,"#ffda88"]]){
      ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
    }
    bar(0,0,0,-8,"#f4b24f",2);ctx.restore();
    if(kind==="cabin"){
      ctx.fillStyle="#72bccc55";ctx.fillRect(-w,-78,o.w,78);
      ctx.fillStyle="#7b3029";ctx.fillRect(-w,-24,o.w,24);
      beam(-w,-78,w,-78);
    }
    if(kind==="seat"){beam(-w,-28,w,-28);beam(-w,-23,w,-23)}
  }else if(kind!=="deck"){
    ctx.transform(1,0,tilt,1,0,0);
    const height=kind==="cabin"?78:kind==="seat"?14:kind==="basket"?31:38;
    for(const dir of [-1,1])beam(dir*w,0,dir*w,-height);
    beam(-w,-height,w,-height);
    const lip=kind==="cabin"?23:height;
    if(kind!=="seat"){
      ctx.fillStyle=kind==="cabin"?"#af4630":"#935029";ctx.fillRect(-w,-lip,o.w,lip);
      for(let y=-lip+5;y<0;y+=6)bar(-w,y,w,y,"#e69b45",2);
      beam(-w,-lip,w,-lip);
      if(kind==="box"){beam(-w,0,w,-lip);beam(-w,-lip,w,0)}
      if(kind==="basket")for(let x=-w+7;x<w;x+=10)bar(x,0,x,-lip,"#f2c469",2);
    }
  }
  ctx.restore();
}
