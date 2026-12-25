"use strict";

const avatarPalette = [
  ["Krémová","#ffdfb6"], ["Sněhová","#fff4ed"], ["Karamelová","#bc795b"],
  ["Uhlová","#343449"], ["Červená","#ed6878"], ["Růžová","#f6a4ce"],
  ["Levandulová","#ba9cf1"], ["Modrá","#77b7ff"], ["Mátová","#99e5c4"],
  ["Jedlová","#368f74"], ["Žlutá","#ffd27c"], ["Oranžová","#f99968"]
];

const avatarDetailPalette=[
  ["Slonová kost","#f8e9ca"],["Písková","#e4bc90"],["Hořčicová","#dca73a"],
  ["Cihlová","#bf4c42"],["Vínová","#831f40"],["Malinová","#ca3665"],["Pudrová","#f9b9ba"],
  ["Švestková","#654685"],["Oceánová","#315d9e"],["Ledová","#aaddf7"],
  ["Petrolejová","#236964"],["Pistáciová","#c5da86"],["Grafitová","#3d2c49"]
];
const avatarDetailDefaults={
  "shirt:stripes":"#fff4ed","shirt:dots":"#fff4ed","shirt:star":"#ffd27c",
  "shirt:hoodie":"#fff4ed","shirt:denim":"#344e7d","shirt:festive":"#fff4ed","shirt:tux":"#fff4ed",
  "pants:stripes":"#fff3de","pants:dots":"#fff3de","pants:jeans":"#24223466",
  "pants:cargo":"#24223466","pants:patchwork":"#ffd27c",
  "hat:cap":"#fff4ed","hat:cowboy":"#ffd27c","hat:wizard":"#ffd27c","hat:santa":"#fff4ed","hat:top":"#fff4ed",
  "novelty:bunny":"#fff0ebbd","novelty:frog":"#fff4ed","novelty:duck":"#f99968",
  "novelty:mushroom":"#fff4ed","novelty:cone":"#fff4ed","novelty:ufo":"#bbb8d3",
  "neck:scarf":"#fff4ed","eyes:goggles":"#fff4edbf",
  "shoes:skis":"#38374b","shoes:skates":"#d9eaff","shoes:roller":"#ffd27c","shoes:sneakers":"#fff4ed",
  "shoes:winter":"#fff4ed","shoes:rain":"#40253c55","shoes:slippers":"#40253c","shoes:boots":"#24223460"
};
function avatarDefaultDetail(part,id,base){
  if(part==="shirt"&&id==="star"&&base==="#ffd27c")return "#3d2c49";
  if(part==="pants"&&(id==="stripes"||id==="dots")){
    const rgb=parseInt(base?.slice(1),16);
    const brightness=.299*(rgb>>16)+.587*((rgb>>8)&255)+.114*(rgb&255);
    if(brightness>155)return "#3d2c49";
  }
  return avatarDetailDefaults[part+":"+id];
}
function avatarDetail(outfit,part){
  return outfit[part+"DetailColor"]??avatarDefaultDetail(part,outfit[part],outfit[part+"Color"]);
}

const avatarParts = [
  {id:"body", label:"Postava"},
  {id:"hat", label:"Čepice a klobouky", items:[
    ["none","Bez pokrývky"], ["beanie","Kulich","#77b7ff"], ["santa","Vánoční čepice","#ed6878"],
    ["cap","Kšiltovka","#ed6878"], ["crown","Koruna","#ffd27c"], ["top","Cylindr","#343449"],
    ["beret","Baret","#ed6878"], ["cowboy","Kovbojský klobouk","#bc795b"], ["wizard","Čarodějnický klobouk","#ba9cf1"]
  ]},
  {id:"novelty", label:"Bláznivé čepice", items:[
    ["none","Bez pokrývky"], ["bunny","Zaječí uši","#f6a4ce"], ["frog","Žába","#99e5c4"],
    ["mushroom","Muchomůrka","#ed6878"], ["cone","Dopravní kužel","#f99968"],
    ["antenna","Mimozemská tykadla","#ba9cf1"], ["duck","Kachnička","#ffd27c"], ["ufo","Létající talíř","#77b7ff"]
  ]},
  {id:"eyes", label:"Oči", items:[
    ["none","Bez doplňku"], ["glasses","Kulaté brýle","#ffd27c"], ["goggles","Lyžařské brýle","#77b7ff"],
    ["mask","Maska","#ed6878"], ["patch","Pirátská páska","#343449"], ["sleep","Maska na spaní","#ba9cf1"]
  ]},
  {id:"neck", label:"Krk", items:[
    ["none","Bez doplňku"], ["scarf","Šála","#ed6878"], ["bandana","Šátek","#ed6878"], ["bow","Motýlek","#99e5c4"]
  ]},
  {id:"shirt", label:"Trička a bundy", items:[
    ["none","Bez trička"], ["plain","Jednobarevné"], ["stripes","Pruhované"], ["dots","Puntíkaté"],
    ["star","Tričko s hvězdou","#ffd27c"], ["hoodie","Mikina","#f99968"], ["denim","Džínová bunda","#77b7ff"],
    ["festive","Vánoční kabátek","#ed6878"], ["tux","Smoking","#343449"]
  ]},
  {id:"pants", label:"Kalhoty a kraťasy", items:[
    ["none","Bez kalhot"], ["plain","Jednobarevné"], ["stripes","Pruhované"], ["dots","Puntíkaté"],
    ["jeans","Džíny","#77b7ff"], ["cargo","Kapsáče","#bc795b"], ["shorts","Kraťasy","#99e5c4"],
    ["patchwork","Záplatované","#368f74"]
  ]},
  {id:"shoes", label:"Boty a výbava", items:[
    ["none","Naboso"], ["boots","Boty"], ["sneakers","Tenisky","#fff4ed"], ["rain","Holínky","#ffd27c"],
    ["slippers","Zaječí papuče","#f6a4ce"], ["winter","Vánoční boty","#ed6878"],
    ["skates","Brusle","#fff4ed"], ["roller","Kolečkové brusle","#368f74"], ["skis","Lyže","#77b7ff"]
  ]},
  {id:"costume", label:"Celé kostýmy"}
];

const baseAvatar = {
  body:"#ffdfb6", hat:"none", hatColor:"#ed6878", novelty:"none", noveltyColor:"#f6a4ce",
  eyes:"none", eyesColor:"#ffd27c", neck:"none", neckColor:"#ed6878",
  shirt:"none", shirtColor:"#99e5c4", pants:"none", pantsColor:"#77b7ff",
  shoes:"none", shoesColor:"#368f74"
};

const avatarCostumes = [
  ["Základní", {}],
  ["Vánoční", {hat:"santa", shirt:"festive", shirtColor:"#ed6878", pants:"plain", pantsColor:"#368f74", shoes:"winter", shoesColor:"#ed6878"}],
  ["Velikonoční", {body:"#fff4ed", novelty:"bunny", noveltyColor:"#f6a4ce", shirt:"dots", shirtColor:"#ba9cf1", pants:"plain", pantsColor:"#77b7ff", shoes:"slippers", shoesColor:"#f6a4ce"}],
  ["Na led", {hat:"beanie", hatColor:"#77b7ff", shirt:"stripes", shirtColor:"#ba9cf1", pants:"plain", pantsColor:"#343449", shoes:"skates", shoesColor:"#fff4ed"}],
  ["Lyžařský", {hat:"beanie", hatColor:"#ffd27c", eyes:"goggles", eyesColor:"#77b7ff", shirt:"hoodie", shirtColor:"#f99968", pants:"stripes", pantsColor:"#77b7ff", shoes:"skis", shoesColor:"#ed6878"}],
  ["Kouzelník", {hat:"wizard",hatColor:"#ba9cf1",shirt:"star",shirtColor:"#ba9cf1",pants:"plain",pantsColor:"#343449",shoes:"boots",shoesColor:"#343449"}],
  ["Slavnostní", {hat:"top",hatColor:"#343449",neck:"bow",neckColor:"#ed6878",shirt:"tux",shirtColor:"#343449",pants:"plain",pantsColor:"#343449",shoes:"boots",shoesColor:"#343449"}]
];

function syncCanvasPixels(canvas,ctx,logicalWidth,logicalHeight) {
  // CSS layout dimensions are independent of any rotation of the game container.
  const layout=getComputedStyle(canvas);
  const ratio=window.devicePixelRatio || 1;
  const width=Math.ceil(parseFloat(layout.width)*ratio);
  const height=Math.ceil(parseFloat(layout.height)*ratio);
  if (!width || !height || (canvas.width===width && canvas.height===height)) return false;
  canvas.width=width;
  canvas.height=height;
  ctx.setTransform(width/logicalWidth,0,0,height/logicalHeight,0,0);
  return true;
}

function avatarReachArm(target) {
  const shoulder=[2.5,-18],upper=5.1,lower=5.7;
  const dx=target[0]-shoulder[0],dy=target[1]-shoulder[1];
  const distance=Math.hypot(dx,dy);
  const x=distance?dx/distance:1,y=distance?dy/distance:0;
  const reach=Math.max(1.6,Math.min(upper+lower-.2,distance));
  const along=(upper*upper-lower*lower+reach*reach)/(2*reach);
  const bend=Math.sqrt(Math.max(0,upper*upper-along*along));
  return [shoulder,[shoulder[0]+x*along-y*bend,shoulder[1]+y*along+x*bend],
    [shoulder[0]+x*reach,shoulder[1]+y*reach]];
}

function avatarClimbLimbs(stride,rope){
  const step=Math.max(-1,Math.min(1,stride/4));
  return [-1,1].map(side=>{
    const footY=-3-Math.max(0,step*side)*5;
    if(rope){
      if(rope.traverse){
        const swing=side*step,handX=side*4+step*3;
        const target=rope.hands?.[side<0?0:1];
        const hand=target?[target.x/1.9,target.y/1.9]:[handX,-22+Math.max(0,swing)*1.5];
        const foot=side*3-step*2;
        return {foot,footY,leg:[[side*2.4,-11],[side*3-step,-7-swing],[foot,footY]],
          arm:[[side*3.4,-18],[side*3.5+hand[0]*.5,-8+hand[1]*.5],hand]};
      }
      const stepSide=side*step;
      const kick=(rope.swingPump||0)*3.2+(rope.swingLean||0)*2.8;
      const foot=side*(rope.supported?5:3)+kick*(side*kick>0?1.2:.55);
      const lift=side*kick>0?Math.abs(kick)*.5:0;
      return {foot,footY:footY-lift,
        leg:[[side*2.4,-11],[side*(rope.supported?6:3)+kick*.62,-7-stepSide-lift*.45],[foot,footY-lift]],
        arm:[[side*3.4,-18],[side*4.4,-21-stepSide*2],[side*1.6,-25-stepSide*4]]};
    }
    return {
      foot:side*4,footY,
      leg:[[side*2.4,-11],[side*4.8,-7-Math.max(0,step*side)*2],[side*4,footY]],
      arm:[[side*3.4,-18],[side*7.2,-21-step*side*1.5],[side*7.7,-27-step*side*3]]
    };
  });
}

function drawAvatarActionTool(ctx,pose,hand){
  if(pose?.plug)drawEditorPlug(ctx,...hand,0,.58,pose.cableColor,false,pose.cableMaterial,pose.cableArt&&typeof rewardColor==="function"?rewardColor({type:"cable",cableColor:pose.cableColor,toolArt:pose.cableArt}):null);
  if(!pose?.tool)return;
  ctx.save();ctx.translate(...hand);ctx.rotate(pose.toolAngle);
  if(pose.toolArtwork&&typeof workshopDraw==="function"){
    const doc=pose.toolArtwork;
    const scale=(pose.tool==="chainsaw"?35:24)/Math.max(doc.w,doc.h);
    const w=doc.w*scale,h=doc.h*scale;
    workshopDraw(ctx,{workshop:doc,type:pose.tool,x:pose.tool==="chainsaw"?-9:-w/2,y:-h*.86,w,h});
  }else if(pose.toolArt&&typeof paintTool==="function"&&paintTool(ctx,{type:pose.tool,toolArt:pose.toolArt},0,0,
    pose.tool==="chainsaw"?37:23,pose.tool==="chainsaw"?21:24,pose.toolChainTime??pose.toolElapsed??-1,true)){
    // The painted tool includes its own grip and effects.
  }else if(pose.tool==="chainsaw")drawEditorTool(ctx,pose.tool,-9,-8,35,18,pose.toolMaterial,pose.toolChainTime);
  else drawEditorTool(ctx,pose.tool,-8,-19*.86,16,19,pose.toolMaterial);
  ctx.restore();
}

function avatarSnowArms(front){
  return front
    ? [[[-3,-18],[-6,-15],[-7,-11]],[[3,-18],[6,-15],[7,-11]]]
    : [[[-2,-18],[-4,-15],[-4.5,-11]],[[2,-18],[5,-15],[6.5,-11.5]]];
}

function avatarAirLegs(motion,front){
  if(!["jump","fall","burn"].includes(motion))return null;
  const tuck=motion==="burn"?1.15:motion==="jump"?1:.3;
  return [-1,1].map((side,index)=>{
    const hip=front?side*2.4:-2;
    const kneeX=front?side*(3+3*tuck):2+(index?4:1)*tuck;
    const foot=front?side*(4+2*tuck):(index?3:-4)-2*tuck;
    const footY=-3-(index?5:3.5)*tuck;
    return {foot,footY,leg:[[hip,-11],[kneeX,-7-2*tuck],[foot,footY]]};
  });
}
function avatarGroundSlidePose(amount=1){
  const legs=[
    [[-2,-11],[-3,-7],[-5,-3]],
    [[-2,-11],[3,-7],[6,-3]]
  ].map(([hip,knee,foot],index)=>{
    const start=[hip[0],hip[1]+4*amount];
    const bend=[knee[0]+(index?3:2)*amount,knee[1]+2*amount];
    const end=[foot[0]+(index?2:-2)*amount,foot[1]];
    return {leg:[start,bend,end],foot:end[0],footY:end[1]};
  });
  return {legs,arms:[[[-2,-17],[-7,-15],[-10,-17]],[[3,-16],[7,-12],[10,-14]]],drop:4*amount,lean:.34*amount};
}
function transformAvatarSlideTorso(ctx,slide){
  ctx.translate(-2,-11+slide.drop);
  ctx.rotate(slide.lean);
  ctx.translate(2,11);
}
function drawAvatarTrouserDetail(ctx,style,detail,start,knee,ankle,side){
  if(!["jeans","cargo","patchwork"].includes(style))return;
  function point(along,across){
    const upper=along<=.52;
    const a=upper?start:knee,b=upper?knee:ankle;
    const fraction=upper?along/.52:(along-.52)/.48;
    const length=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
    return [
      a[0]+(b[0]-a[0])*fraction+(b[1]-a[1])/length*across*side,
      a[1]+(b[1]-a[1])*fraction-(b[0]-a[0])/length*across*side
    ];
  }
  function trace(points,fill,line,width){
    ctx.beginPath();
    points.forEach(([along,across],index)=>{
      const [x,y]=point(along,across);
      if(index===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    });
    if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill();}
    if(line){ctx.strokeStyle=line;ctx.lineWidth=width;ctx.stroke();}
  }
  ctx.save();
  ctx.lineJoin="round";ctx.lineCap="round";
  if(style==="jeans"){
    const seam=[[.23,.9],[.48,1.08],[.64,1.08],[.91,1]];
    trace(seam,null,detail,.5);
    ctx.setLineDash([.48,.35]);
    trace(seam.map(([y,x])=>[y,x-.35]),null,"#f1d49b",.21);
    ctx.setLineDash([]);
    trace([[.89,-1.45],[.89,1.42]],null,detail,.54);
  }else if(style==="cargo"){
    // The bag sits on the outside of the thigh, with an independently visible flap.
    trace([[.31,.18],[.31,2.1],[.55,2.25],[.64,1.8],[.63,.18]],detail,"#241c2a",.38);
    trace([[.27,-.04],[.27,2.12],[.37,2.2],[.44,1.2],[.39,-.04]],detail,"#241c2a",.37);
    trace([[.285,.15],[.285,1.9]],null,"#ffffff65",.22);
    const [x,y]=point(.37,1.16);
    ctx.beginPath();ctx.arc(x,y,.23,0,Math.PI*2);ctx.fillStyle="#ffdda5";ctx.fill();
  }else{
    const patch=side<0
      ? [[.55,-1.18],[.51,.85],[.67,1.43],[.83,.93],[.8,-1.29]]
      : [[.39,-1.25],[.47,.69],[.65,.99],[.71,-.89],[.56,-1.43]];
    trace(patch,detail);
    ctx.setLineDash([.42,.3]);
    trace([...patch,patch[0]],null,"#32263c",.24);
  }
  ctx.restore();
}

// Local lighting follows the existing joint poses and keeps the outfit color as the midtone.
function avatarPigment(color,target,amount){
  const rgb=color.slice(1).match(/../g).map(channel=>parseInt(channel,16));
  return "rgb("+rgb.map((channel,index)=>Math.round(channel+(target[index]-channel)*amount)).join(",")+")";
}
function avatarPaint(ctx,color,x,y,w,h,face=false){
  if(typeof color!=="string"||!/^#[0-9a-f]{6}$/i.test(color)||typeof ctx.createLinearGradient!=="function")return color;
  const gradient=face&&typeof ctx.createRadialGradient==="function"?
    ctx.createRadialGradient(x+w*.33,y+h*.28,0,x+w*.53,y+h*.52,Math.max(w,h)*.61):
    ctx.createLinearGradient(x,y,x+w,y+h);
  if(!gradient?.addColorStop)return color;
  gradient.addColorStop(0,avatarPigment(color,[255,237,204],face?.39:.30));
  gradient.addColorStop(.48,color);
  gradient.addColorStop(.81,avatarPigment(color,[118,66,74],face?.27:.22));
  gradient.addColorStop(1,avatarPigment(color,[53,38,61],face?.38:.38));
  return gradient;
}

function drawAvatarSleeve(ctx,arm,outfit){
  const [shoulder,elbow]=arm;
  const dx=elbow[0]-shoulder[0],dy=elbow[1]-shoulder[1];
  const upperLength=Math.hypot(dx,dy);
  if(upperLength<.1)return;
  const cuff=Math.min(5,upperLength*(arm.length===2?.52:.83));
  const accent=avatarDetail(outfit,"shirt")??"#fff4ed";
  ctx.save();
  ctx.translate(...shoulder);
  ctx.rotate(Math.atan2(dy,dx));
  ctx.beginPath();
  ctx.moveTo(-.95,-2.35);
  ctx.lineTo(cuff,-2.03);
  ctx.quadraticCurveTo(cuff+.35,0,cuff,2.03);
  ctx.lineTo(-.95,2.35);
  ctx.closePath();
  ctx.fillStyle=avatarPaint(ctx,outfit.shirtColor,0,-2.35,cuff,4.7);
  ctx.fill();
  ctx.clip();
  ctx.fillStyle=accent;
  if(outfit.shirt==="stripes")ctx.fillRect(cuff*.44,-2.5,1.05,5);
  if(outfit.shirt==="festive")ctx.fillRect(cuff-.72,-2.5,.9,5);
  if(outfit.shirt==="dots"){
    for(const [x,y] of [[cuff*.34,-.9],[cuff*.77,.8]]){
      ctx.beginPath();ctx.arc(x,y,.58,0,Math.PI*2);ctx.fill();
    }
  }
  ctx.restore();
}

function drawAvatar(ctx,x,y,facing,stride,scale,outfit,pose) {
  function stroke(color,width,points) {
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.beginPath();
    points.forEach(([px,py],index) => index ? ctx.lineTo(px,py) : ctx.moveTo(px,py));
    ctx.stroke();
  }
  function disk(px,py,r,color) {
    ctx.fillStyle=color;
    ctx.beginPath();
    ctx.arc(px,py,r,0,Math.PI*2);
    ctx.fill();
  }
  function polygon(points) {
    points.forEach(([px,py],index) => index ? ctx.lineTo(px,py) : ctx.moveTo(px,py));
    ctx.closePath();
  }
  function shape(points,color) {
    ctx.fillStyle=color;
    ctx.beginPath();
    polygon(points);
    ctx.fill();
  }
  const {body,eyes,eyesColor,neck,neckColor,shirt,shirtColor,pants,pantsColor,shoes,shoesColor}=outfit;
  const novelty=outfit.novelty && outfit.novelty!=="none";
  const hat=novelty ? outfit.novelty : outfit.hat;
  const hatColor=novelty ? outfit.noveltyColor : outfit.hatColor;
  const climbing=pose==="climb"||Boolean(pose?.ropeClimb);
  const front=facing===0||climbing;
  const motion=pose?.motion;
  const groundSlide=motion==="groundSlide"?avatarGroundSlidePose(pose.slideAmount):null;
  const leftFoot=motion==="slide"?-9:front ? -4 : -7+stride;
  const rightFoot=motion==="slide"?6:front ? 4 : 7-stride;
  const shirtDetail=avatarDetail(outfit,"shirt"),pantsDetail=avatarDetail(outfit,"pants");
  const hatDetail=avatarDetail(outfit,novelty?"novelty":"hat"),shoesDetail=avatarDetail(outfit,"shoes");
  ctx.save();
  ctx.translate(x,y);
  ctx.scale((climbing?1:facing||1)*scale,scale);
  ctx.lineCap="round";
  ctx.lineJoin="round";

  const hasShirt=Boolean(shirt && shirt!=="none");
  const hasPants=Boolean(pants && pants!=="none");
  const hasShoes=Boolean(shoes && shoes!=="none");
  const frontHipOffset=1.6;
  const hipHalfWidth=hasPants?2.15:1.9;
  const reach=pose?.reach,reachArm=reach&&avatarReachArm(reach);
  const climbLimbs=climbing?avatarClimbLimbs(stride,pose?.ropeClimb):null;
  const airLegs=avatarAirLegs(motion,front);
  const surface=motion==="slime"||motion==="moss"||motion==="sink";
  const swim=motion==="swim";
  const phase=pose?.phase??0;
  const swimArms=swim?[0,Math.PI].map(offset=>{
    const angle=phase+offset;
    const reach=(1+Math.cos(angle))/2;
    const stroke=Math.sin(angle);
    return [[0,-18],[4+stroke*3,-16-reach*9],[1+stroke*6,-12-reach*25]];
  }):null;
  const arms=groundSlide?.arms??(motion==="burn" ? [[[-3,-18],[-11,-26]],[[3,-18],[11,-24]]] : swimArms??(motion==="fall" ? [[[-3,-18],[-9,-25]],[[3,-18],[9,-24]]] : motion==="slide" ? [[[-3,-18],[-10,-15]],[[3,-18],[10,-20]]] : motion==="sink"&&!reach ? avatarSnowArms(front) : reach
    ? [[[-2.8,-18],[-4.7,-14.5],[-5.4,-10.7]]]
    : climbing
    ? climbLimbs.map(limb=>limb.arm)
    : front
    ? [[[-3.4,-18],[-5.9,-14.5],[-7.8,-10]],[[3.4,-18],[5.9,-14.5],[7.8,-10]]]
    : [[[1.9,-18],[3.3+stride*.6,-14.5],[4.4+stride*.95,-10.2]]]));
  if(groundSlide){
    ctx.save();
    transformAvatarSlideTorso(ctx,groundSlide);
  }
  for(const arm of arms){
    const from=arm[0],to=arm.at(-1);
    stroke(avatarPaint(ctx,body,from[0]-1.5,from[1]-1,to[0]-from[0]+3,to[1]-from[1]+2),3.8,arm);
  }
  if(hasShirt)for(const arm of arms)drawAvatarSleeve(ctx,arm,outfit);
  if(groundSlide)ctx.restore();
  if(hasPants&&!groundSlide){
    const waist=front?[-3.72,3.72]:[-4.12,.12];
    shape([[waist[0],-11.45],[waist[1],-11.45],[waist[1],-9],[waist[0],-9]],pantsColor);
  }
  for (const [index,normalFoot] of [leftFoot,rightFoot].entries()) {
    const side=index===0?-1:1;
    const wave=Math.sin(phase)*side;
    const stepping=Math.abs(stride)>.02;
    const raised=Math.max(0,wave);
    const lift=!surface||!stepping?0:motion==="sink"?raised*7.1:
      motion==="slime"?Math.pow(raised,2.3)*5.7:raised*2.35;
    const footX=front?side*4:surface?normalFoot*.67:normalFoot;
    const contactLimb=surface||swim?{
      foot:swim?side*2+wave*3:footX,
      footY:swim?-2+wave*1.4:-3-lift+(motion==="moss"&&stepping?Math.max(0,-wave)*1.5:0),
      leg:[[front?side*2.4:-2,-11],[footX*.7+(swim?wave*3:lift*.55),-7-lift*.45]]
    }:null;
    const bentLimb=groundSlide?.legs[index]??climbLimbs?.[index]??airLegs?.[index]??contactLimb;
    const foot=bentLimb?.foot??normalFoot;
    const start=bentLimb?.leg[0];
    const hip=front&&!groundSlide?side*frontHipOffset:start?.[0]??-2;
    const footY=bentLimb?.footY??(front ? -3-Math.max(0, (index===0 ? stride : -stride)*.55) : -3);
    if(motion==="slime"&&lift<5.2){
      const base=foot-side*lift*.55;
      stroke("#91c947df",3-lift*.38,[[foot,footY+1],[base,-.6]]);
      disk(base,0,1.7,"#c0eb70");
      disk(base-.5,-.4,.48,"#ebffb1");
    }else if(motion==="moss"&&lift<.6){
      const press=stepping?Math.max(0,-wave)*1.4:0;
      stroke("#556d42d9",2,[[foot-4,0],[foot,press],[foot+4,0]]);
      disk(foot-3,-.6+press*.5,1.2,"#95b04d");
      disk(foot+side*3,-1,1.25,"#b6ce72");
    }
    const shoeY=footY+1.4;
    const ankleY=hasShoes ? shoeY-3 : footY;
    const hipY=-11;
    const shorts=pants==="shorts";
    const ankleHalfWidth=1.65;
    const legColor=avatarPaint(ctx,hasPants ? pantsColor : body,Math.min(hip,foot)-2,hipY,Math.abs(hip-foot)+4,ankleY-hipY);
    if(bentLimb){
      const knee=bentLimb.leg[1];
      const fittedStart=[hip,start[1]];
      if(shorts){
        stroke(body,3.8,[fittedStart,knee,[foot,ankleY]]);
        ctx.save();
        ctx.lineCap="butt";
        stroke(pantsColor,4.6,[fittedStart,knee]);
        ctx.restore();
      }else stroke(legColor,hasPants?4.6:4,[fittedStart,knee,[foot,ankleY]]);
    }else{
      const footHalfWidth=hasShoes?ankleHalfWidth:hasPants&&!shorts?(pants==="jeans"?1.72:1.9):1.75;
      const end=shorts?.61:1;
      const hemX=hip+(foot-hip)*end;
      const hemY=hipY+(ankleY-hipY)*end;
      const hemHalfWidth=shorts?hipHalfWidth+(footHalfWidth-hipHalfWidth)*end+.22:footHalfWidth;
      if(shorts){
        shape([
          [hemX-hemHalfWidth,hemY-.05],[hemX+hemHalfWidth,hemY-.05],
          [foot+footHalfWidth,ankleY+.12],[foot-footHalfWidth,ankleY+.12]
        ],body);
      }
      const kneeX=(hip+hemX)*.5,kneeY=(hipY+hemY)*.5;
      const kneeWidth=pants==="cargo"?2.38:(hipHalfWidth+hemHalfWidth)*.5;
      shape([
        [hip-hipHalfWidth,hipY],[hip+hipHalfWidth,hipY],
        [kneeX+kneeWidth,kneeY],[hemX+hemHalfWidth,hemY+.12],
        [hemX-hemHalfWidth,hemY+.12],[kneeX-kneeWidth,kneeY]
      ],legColor);
      if(!hasShoes)disk(foot,ankleY,footHalfWidth,shorts?body:legColor);
    }
    const patternStartY=bentLimb?.leg[0][1]??-10;
    const patternFoot=bentLimb?.leg[1][0]??foot;
    const patternEndY=bentLimb?.leg[1][1]??ankleY;
    if (pants==="stripes" || pants==="dots") {
      const dx=patternFoot-hip;
      const dy=patternEndY-patternStartY;
      const length=Math.hypot(dx,dy)||1;
      const pattern=pantsDetail;
      for (const fraction of [.35,.58]) {
        const px=hip+dx*fraction;
        const py=patternStartY+dy*fraction;
        if (pants==="stripes") {
          const offsetX=dy/length*1.65;
          const offsetY=dx/length*1.65;
          stroke(pattern,1.15,[[px-offsetX,py+offsetY],[px+offsetX,py-offsetY]]);
        } else {
          disk(px,py,.82,pattern);
        }
      }
    }
    const thighStart=[hip,start?.[1]??hipY],ankle=[foot,ankleY];
    const knee=bentLimb?.leg[1]??[(hip+foot)*.5,(hipY+ankleY)*.5];
    drawAvatarTrouserDetail(ctx,pants,pantsDetail,thighStart,knee,ankle,front?side:1);
    if (hasShoes) {
      const top=-3;
      const boot=front
        ? [[-ankleHalfWidth,top],[ankleHalfWidth,top],[2.3,-1.5],[2.3,.4],[-2.3,.4],[-2.3,-1.5]]
        : [[-ankleHalfWidth,top],[ankleHalfWidth,top],[2,-1.35],[4,-1.3],[5,-.35],[4.5,.45],[-2,.45]];
      const placed=boot.map(([dx,dy])=>[foot+dx,shoeY+dy]);
      if (shoes==="skis") {
        const ski=front
          ? [[-1.5,0],[1.5,0],[2.1,4],[1.5,5],[-1.5,5],[-2.1,4]]
          : [[-5,.6],[8,.6],[11,-.5],[10.5,1.1],[8,2],[-5,2]];
        shape(ski.map(([dx,dy])=>[foot+dx,shoeY+dy]),shoesColor);
      }
      shape(placed,avatarPaint(ctx,shoes==="skis" ? shoesDetail : shoesColor,foot-2.3,shoeY-3,6.8,3.45));
      if (shoes==="skates") {
        stroke(shoesDetail,.8,front
          ? [[foot,shoeY+.5],[foot,shoeY+2.25]]
          : [[foot-.8,shoeY+.5],[foot-.8,shoeY+2],[foot+3.1,shoeY+2],[foot+3.1,shoeY+.5]]);
        if (!front) stroke(shoesDetail,.9,[[foot-1.9,shoeY+2],[foot+4.4,shoeY+2],[foot+5.25,shoeY+1.25]]);
      }
      if (shoes==="rain") stroke(shoesDetail,.7,[[foot-1.6,shoeY-2.25],[foot+1.6,shoeY-2.25]]);
      if (shoes==="roller") {
        for (const wheel of (front ? [-1.25,1.25] : [-1,1.15,3.35])) disk(foot+wheel,shoeY+1.35,.95,shoesDetail);
      }
      if (shoes==="sneakers" || shoes==="winter") stroke(shoesDetail,.72,[[foot-1.45,shoeY+(shoes==="winter" ? -2.65 : -.05)],[foot+(front || shoes==="winter" ? 1.45 : 4),shoeY+(shoes==="winter" ? -2.65 : -.05)]]);
      if (shoes==="slippers") {
        const toe=foot+(front ? 0 : 2.45);
        stroke(shoesColor,1,[[toe-.55,shoeY-1],[toe-.9,shoeY-2.7]]);
        stroke(shoesColor,1,[[toe+.55,shoeY-1],[toe+.9,shoeY-2.55]]);
        disk(toe,shoeY-.6,.38,shoesDetail);
      }
      if (shoes==="boots") stroke(shoesDetail,.65,[[foot-1.5,shoeY-.15],[foot+(front ? 1.5 : 4),shoeY-.15]]);
    }
  }

  if(groundSlide)transformAvatarSlideTorso(ctx,groundSlide);
  if (hasShirt) {
    const shirtOutline=reachArm ? [[-3,-20],[-4.7,-18],[-5.2,-11],[1.7,-10],[3.6,-16],[3.6,-18.5],[1.5,-20]] : front
      ? [[-3,-20],[-5.1,-18.6],[-4.6,-15.6],[-3.8,-10],[3.8,-10],[4.6,-15.6],[5.1,-18.6],[3,-20]]
      : [[-2.7,-20],[-4.7,-18],[-5.2,-11],[1.7,-10],[3,-16],[3.6,-18.5],[1.5,-20]];
    shape(shirtOutline,avatarPaint(ctx,shirtColor,-5,-20,10,10));
    if (shirt==="star") {
      const points=Array.from({length:10},(_,i)=>{
        const angle=i*Math.PI/5-Math.PI/2;
        const radius=i%2 ? 1.2 : 2.5;
        return [Math.cos(angle)*radius, -15.1+Math.sin(angle)*radius];
      });
      shape(points,shirtDetail);
    }
    if (shirt==="hoodie" || shirt==="festive") {
      stroke(shirt==="hoodie" ? "#693d3f90" : shirtDetail,1.8,[[-2.9,-19.5],[0,-17.8],[2.7,-19.5]]);
      if (shirt==="hoodie") {
        stroke(shirtDetail,.55,[[-.7,-18],[-.85,-15.8]]);
        stroke(shirtDetail,.55,[[.7,-18],[.55,-15.8]]);
      } else {
        disk(0,-15,.55,shirtDetail);
        disk(-.5,-12.7,.55,shirtDetail);
      }
    }
    if (shirt==="denim" || shirt==="tux") {
      shape([[-2.4,-20],[0,-15],[2.4,-20]],shirtDetail);
      stroke("#25233c88",.65,[[0,-15],[-.65,-11]]);
      if (shirt==="denim") stroke("#25233c88",.6,[[-2.6,-15.8],[-1.2,-15.8],[-1.45,-14.5],[-2.65,-14.5]]);
    }
    if (shirt==="stripes" || shirt==="dots") {
      ctx.save();
      ctx.beginPath();
      polygon(shirtOutline);
      ctx.clip();
      if (shirt==="stripes") {
        for (const y of [-18,-14.5,-11]) stroke(shirtDetail,1.2,[[-9,y],[9,y]]);
      } else {
        for (const [px,py] of [[-5,-17],[-2,-16.5],[1,-17.5],[4.5,-16],[-3,-12.8],[.5,-13]]) disk(px,py,.8,shirtDetail);
      }
      ctx.restore();
    }
  } else {
    stroke(body,5,front ? [[0,-19],[0,-10]] : [[0,-19],[-2,-10]]);
  }

  if(reachArm){
    const hand=reachArm[2];
    stroke(body,3.8,reachArm);
    if(hasShirt)drawAvatarSleeve(ctx,reachArm,outfit);
    drawAvatarActionTool(ctx,pose,hand);
    disk(...hand,1.8,body);
  }
  if(pose?.headShake){
    ctx.translate(pose.headShake*2.7,-23);
    ctx.rotate(pose.headShake*.13);
    ctx.translate(0,23);
  }
  disk(0,-27,7,avatarPaint(ctx,body,-7,-34,14,14,true));
  if(typeof ctx.createRadialGradient==="function"&&/^#[0-9a-f]{6}$/i.test(body)){
    for(const cheek of (front?[-4.05,4.05]:[4.7])){
      const tint=ctx.createRadialGradient(cheek,-25.5,0,cheek,-25.5,1.8);
      if(!tint?.addColorStop)break;
      tint.addColorStop(0,"#de7e654a");
      tint.addColorStop(1,"#de7e6500");
      disk(cheek,-25.5,1.8,tint);
    }
  }
  if (body!=="transparent") {
    if (front) disk(-2.5,-27.5,1,"#242234");
    disk(front ? 2.5 : 3,-27.5,1,"#242234");
  }
  if (eyes==="glasses") {
    const centers=front ? [-2.75,2.75] : [3];
    for (const px of centers) {
      ctx.strokeStyle=eyesColor;
      ctx.lineWidth=.85;
      ctx.beginPath();
      ctx.arc(px,-27.5,2.15,0,Math.PI*2);
      ctx.stroke();
    }
    stroke(eyesColor,.7,front ? [[-.6,-27.5],[.6,-27.5]] : [[-3,-28],[1,-28]]);
  }
  if (eyes==="goggles" || eyes==="mask" || eyes==="sleep" || eyes==="patch") {
    const half=front ? 6.4 : 4.5;
    const center=front ? 0 : 2;
    const lensWidth=eyes==="patch" ? 2.2 : half;
    const lensX=eyes==="patch" && front ? -2.3 : center;
    stroke(eyesColor,.9,[[-6,-28],[6,-28]]);
    ctx.fillStyle=eyesColor;
    ctx.beginPath();
    ctx.roundRect(lensX-lensWidth,-29.6,lensWidth*2,4.2,1.3);
    ctx.fill();
    if (eyes==="goggles") stroke(avatarDetail(outfit,"eyes"),.7,[[center-half+1.3,-28.5],[center-1,-28.5]]);
    if (eyes==="mask" || eyes==="sleep") {
      for (const px of (front ? [-2.5,2.5] : [3])) stroke("#40253c",.75,[[px-1,-27.4],[px,-27],[px+1,-27.4]]);
    }
  }
  if (neck==="scarf" || neck==="bandana") {
    stroke(neckColor,2.8,[[-4,-20.4],[0,-19.75],[4,-20.4]]);
    if (neck==="scarf") {
      shape([[1,-20],[4,-20],[4.5,-13.1],[1.5,-13.1]],neckColor);
      stroke(avatarDetail(outfit,"neck"),.65,[[1.5,-15],[4.3,-15]]);
    } else {
      shape([[-4.5,-21],[4,-20],[.6,-15.8]],neckColor);
    }
  }
  if (neck==="bow") {
    shape([[-4.1,-21.6],[0,-20],[4.1,-21.6],[4.1,-17.6],[0,-19],[-4.1,-17.6]],neckColor);
    disk(0,-19.6,1.05,neckColor);
  }

  const hatPaint=hat&&hat!=="none"?avatarPaint(ctx,hatColor,-7,-40,14,10):hatColor;
  if (hat==="cap") {
    shape([[-7,-31],[-6,-37],[-2,-40],[3,-39],[6,-36],[7,-31]],hatPaint);
    shape([[-4,-36],[-1,-39],[2,-39],[4,-32],[-3,-32]],hatDetail);
    stroke(hatColor,2.3,front ? [[-7,-31],[7,-31]] : [[1,-31],[11,-31]]);
  }
  if (hat==="beret") {
    ctx.fillStyle=hatPaint;
    ctx.beginPath();
    ctx.ellipse(-.7,-34,8,4.2,-.17,0,Math.PI*2);
    ctx.fill();
    stroke(hatColor,1.4,[[0,-37],[1.5,-40]]);
  }
  if (hat==="cowboy") {
    shape([[-6,-33],[-5.7,-40],[-2.5,-41],[0,-39.2],[3,-41],[5.6,-39.5],[6,-33]],hatPaint);
    stroke(hatDetail,1.3,[[-5.7,-34],[5.7,-34]]);
    stroke(hatColor,2.6,[[-10,-35],[-7,-32],[7,-32],[10,-35]]);
  }
  if (hat==="wizard") {
    shape([[-6,-33],[-2,-44],[2,-47],[7,-44],[3,-43],[6,-33]],hatPaint);
    stroke(hatColor,2.8,[[-9,-32],[9,-32]]);
    disk(0,-36.8,1.2,hatDetail);
  }
  if (hat==="frog" || hat==="duck") {
    const openingLeft=front ? -5.7 : -4.8;
    const openingRight=front ? 5.7 : 7.1;
    ctx.fillStyle=hatPaint;
    ctx.beginPath();
    ctx.moveTo(-7.3,-26.2);
    ctx.bezierCurveTo(-10.2,-34,-6.8,-42.2,0,-42.2);
    ctx.bezierCurveTo(6.6,-42.2,10,-34,front ? 7.3 : 8,-26.2);
    ctx.quadraticCurveTo(openingRight,-25.5,openingRight,-27.1);
    ctx.bezierCurveTo(openingRight,-30.7,3.8,-33.5,front ? 0 : 1.1,-33.5);
    ctx.bezierCurveTo(-3.6,-33.5,openingLeft,-30.7,openingLeft,-27.1);
    ctx.quadraticCurveTo(openingLeft,-25.5,-7.3,-26.2);
    ctx.closePath();
    ctx.fill();
    if (hat==="frog") {
      for (const px of (front ? [-4.7,4.7] : [-2.7,4.9])) {
        disk(px,-40.5,2.85,hatPaint);
        disk(px,-40.8,1.75,hatDetail);
        disk(px+.2,-40.8,.86,"#242234");
      }
    } else {
      stroke(hatColor,1.45,[[-1,-41.3],[-2,-44]]);
      stroke(hatColor,1.45,[[0,-41.4],[1.4,-44.3]]);
      for (const px of (front ? [-2.4,2.4] : [3])) disk(px,-37.4,.86,"#242234");
      stroke(hatDetail,2.05,front ? [[-1.9,-35.1],[1.9,-35.1]] : [[4.8,-35.1],[8.6,-34.9]]);
    }
  }
  if (hat==="mushroom") {
    ctx.fillStyle=hatPaint;
    ctx.beginPath();
    ctx.ellipse(0,-34,8.5,7,0,Math.PI,0);
    ctx.closePath();
    ctx.fill();
    for (const [px,py] of [[-4,-36],[0,-39],[4,-36]]) disk(px,py,1.2,hatDetail);
    stroke(hatDetail,1.8,[[-7,-34],[7,-34]]);
  }
  if (hat==="cone") {
    shape([[-5,-32],[-1.55,-44],[1.55,-44],[5,-32]],hatPaint);
    stroke(hatDetail,1.35,[[-2,-40],[2,-40]]);
    stroke(hatDetail,1.55,[[-3.4,-36],[3.4,-36]]);
    stroke(hatColor,2.3,[[-6.5,-32],[6.5,-32]]);
  }
  if (hat==="ufo") {
    disk(0,-36,5.5,hatPaint);
    stroke(hatDetail,4,[[-8,-33],[8,-33]]);
    for (const px of [-5,0,5]) disk(px,-33,.95,"#ffd27c");
    stroke(hatDetail,1,[[0,-41],[0,-44]]);
    disk(0,-44,1.1,"#ffd27c");
  }

  if (hat==="beanie") {
    ctx.fillStyle=hatPaint;
    ctx.beginPath();
    ctx.moveTo(-7,-31);
    ctx.bezierCurveTo(-7.3,-37.4,-4.2,-40,0,-40);
    ctx.bezierCurveTo(4.2,-40,7.3,-37.4,7,-31);
    ctx.quadraticCurveTo(0,-30,-7,-31);
    ctx.fill();
    disk(0,-40.5,2.1,hatPaint);
    shape([[-7,-33.5],[7,-33.5],[7,-30.7],[5,-29.9],[-5,-29.9],[-7,-30.7]],hatPaint);
    stroke("#26203840",.85,[[-6.3,-33.5],[6.3,-33.5]]);
  }
  if (hat==="santa") {
    shape([[-7,-33],[-4,-42],[2,-45],[8,-42],[11,-37],[5,-39],[7,-33]],hatPaint);
    stroke(hatDetail,2.7,[[-7,-33],[7,-33]]);
    disk(11,-37,2.4,hatDetail);
  }
  if (hat==="bunny") {
    for (const side of [-1,1]) {
      const root=side*(front ? 3.6 : 2.5);
      const tip=root+side*(front ? 3 : 1.65)+(front ? 0 : .8);
      const height=front || side===1 ? -46 : -44;
      ctx.fillStyle=hatPaint;
      ctx.beginPath();
      ctx.moveTo(root-1.6,-33);
      ctx.bezierCurveTo(root-3.1,-37,tip-3.1,height+1.5,tip-.6,height);
      ctx.bezierCurveTo(tip+2.5,height-1,tip+3.1,height+3.1,root+1.7,-33);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle=hatDetail;
      ctx.beginPath();
      ctx.moveTo(root-.5,-35);
      ctx.quadraticCurveTo(tip-2.1,height+1.8,tip,height+2);
      ctx.quadraticCurveTo(tip+1.6,height+3.5,root+.6,-35);
      ctx.fill();
    }
    ctx.strokeStyle=hatColor;
    ctx.lineWidth=1.8;
    ctx.beginPath();
    ctx.ellipse(0,-27.1,6.3,6.6,0,Math.PI*1.19,Math.PI*1.81);
    ctx.stroke();
  }
  if (hat==="crown") shape([[-7,-32],[-8,-41],[-3,-37],[0,-43],[3,-37],[8,-41],[7,-32]],hatPaint);
  if (hat==="antenna") {
    stroke(hatColor,1.5,[[-2,-33],[-7,-42]]);
    stroke(hatColor,1.5,[[2,-33],[7,-42]]);
    disk(-7,-43,2.8,hatPaint);
    disk(7,-43,2.8,hatPaint);
  }
  if (hat==="top") {
    shape([[-5,-32],[-6,-43],[6,-43],[5,-32]],hatPaint);
    stroke(hatDetail,1.4,[[-5,-35],[5,-35]]);
    stroke(hatColor,2.6,[[-9,-32],[9,-32]]);
  }
  ctx.restore();
}

function setupWardrobe(editor) {
  const outfit={...baseAvatar};
  const storageKey="stiny-appearance-v1";
  const saveStatus=editor.querySelector(".wardrobe-save-status");
  let edited=false,saveTimer;
  function restoreAppearance(value){
    if(!value||typeof value!=="object")return;
    for(const key of Object.keys(baseAvatar))if(typeof value[key]==="string"&&value[key].length<40)outfit[key]=value[key];
  }
  try{restoreAppearance(JSON.parse(localStorage.getItem(storageKey)));}catch{}
  async function saveAppearance(){
    clearTimeout(saveTimer);
    try{localStorage.setItem(storageKey,JSON.stringify(outfit));}catch{}
    saveStatus.textContent="Ukládám…";
    try{
      const response=await fetch("/api/appearance",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(outfit)});
      if(!response.ok)throw Error();saveStatus.textContent="Vzhled uložen";
    }catch{saveStatus.textContent="Uloženo v tomto zařízení. Uložení na účet se nezdařilo.";}
  }
  function appearanceChanged(){edited=true;try{localStorage.setItem(storageKey,JSON.stringify(outfit));}catch{}clearTimeout(saveTimer);saveTimer=setTimeout(saveAppearance,500);}
  editor.querySelector(".wardrobe-save").addEventListener("click",()=>{edited=true;saveAppearance();});
  fetch("/api/appearance").then(r=>r.ok?r.json():null).then(saved=>{if(saved&&!edited){restoreAppearance(saved);try{localStorage.setItem(storageKey,JSON.stringify(outfit));}catch{}showPart(active);preview();}}).catch(()=>{});

  const parts=editor.querySelector(".wardrobe-parts");
  const items=editor.querySelector(".wardrobe-items");
  const colors=editor.querySelector(".wardrobe-colors");
  const title=editor.querySelector("#part-title");
  const canvas=editor.querySelector("#avatar-preview");
  const ctx=canvas.getContext("2d");
  const motion=editor.querySelector("[data-motion]");
  let active=avatarParts.at(-1);
  let facing=0;
  const angles=editor.querySelector(".wardrobe-angles");
  let moving=false;
  let frame=0;

  function preview(time=0) {
    cancelAnimationFrame(frame);
    frame=0;
    if (editor.hidden) return;
    syncCanvasPixels(canvas,ctx,300,300);
    ctx.clearRect(0,0,300,300);
    drawAvatar(ctx,150,239,facing,moving ? Math.sin(time/60)*5 : 0,4.1,outfit);
    if (moving) frame=requestAnimationFrame(preview);
  }

  function button(label,pressed,action) {
    const element=document.createElement("button");
    element.type="button";
    element.textContent=label;
    element.setAttribute("aria-pressed",String(pressed));
    element.addEventListener("click",action);
    return element;
  }

  function pressOnly(group,selected) {
    for (const option of group.children) option.setAttribute("aria-pressed",String(option===selected));
  }

  function itemPreview(option,part,pieces,defaultColor) {
    const icon=document.createElement("canvas");
    icon.className="wardrobe-icon";
    icon.setAttribute("aria-hidden","true");
    icon.width=210;
    icon.height=162;
    option.prepend(icon);

    return () => {
      const drawing=icon.getContext("2d");
      drawing.setTransform(3,0,0,3,0,0);
      drawing.clearRect(0,0,70,54);
      const placements={hat:[111,2.24],novelty:[111,2.24],eyes:[100,2.65],neck:[80,2.6],shirt:[65,2.35],pants:[48,2.7],shoes:[35,3.05],costume:[48,.96]};
      const [y,scale]=placements[part];
      if (pieces==="none") {
        drawing.strokeStyle="#c8b3a68c";
        drawing.lineWidth=1.5;
        drawing.beginPath();
        drawing.arc(35,27,9,0,Math.PI*2);
        drawing.moveTo(29,33);
        drawing.lineTo(41,21);
        drawing.stroke();
        return;
      }
      const item=part==="costume"
        ? pieces
        : {body:"transparent",[part]:pieces,[part+"Color"]:outfit[part]===pieces ? outfit[part+"Color"] : defaultColor ?? outfit[part+"Color"]};
      drawAvatar(drawing,35,y,0,0,scale,item);
    };
  }

  function showPart(part) {
    active=part;
    title.textContent=part.label;
    items.replaceChildren();
    items.dataset.display=part.id;
    colors.replaceChildren();
    const redrawIcons=[];
    const isCostume=part.id==="costume";
    colors.hidden=isCostume;
    if (isCostume) {
      for (const [label,pieces] of avatarCostumes) {
        const costume={...baseAvatar,...pieces};
        const selected=Object.keys(costume).every(key=>costume[key]===outfit[key]);
        const option=button(label,selected,()=>{
          Object.assign(outfit,costume);appearanceChanged();
          pressOnly(items,option);
          preview();
        });
        itemPreview(option,"costume",costume)();
        items.append(option);
      }
      return;
    }
    const key=part.id==="body" ? "body" : part.id+"Color";
    for (const [value,label,defaultColor] of part.items ?? []) {
      const option=button(label,outfit[part.id]===value,()=>{
        outfit[part.id]=value;
        if (value!=="none" && (part.id==="hat" || part.id==="novelty")) {
          outfit[part.id==="hat" ? "novelty" : "hat"]="none";
        }
        if (defaultColor) outfit[key]=defaultColor;
        appearanceChanged();
        pressOnly(items,option);
        for (const swatch of colors.children) swatch.setAttribute("aria-pressed",String(swatch.dataset.color===outfit[key]));
        redrawIcons.forEach(redraw=>redraw());
        preview();
      });
      const redraw=itemPreview(option,part.id,value,defaultColor);
      redrawIcons.push(redraw);
      redraw();
      items.append(option);
    }
    for (const [name,color] of avatarPalette) {
      const swatch=button(name,outfit[key]===color,()=>{
        outfit[key]=color;appearanceChanged();
        pressOnly(colors,swatch);
        redrawIcons.forEach(redraw=>redraw());
        preview();
      });
      swatch.className="color-swatch";
      swatch.dataset.color=color;
      swatch.title=name;
      swatch.style.setProperty("--swatch",color);
      colors.append(swatch);
    }
  }

  for (const part of avatarParts) {
    const tab=button(part.label,part===active,()=>{
      pressOnly(parts,tab);
      showPart(part);
    });
    parts.append(tab);
  }
  showPart(active);
  for (const angle of angles.querySelectorAll("button")) {
    angle.addEventListener("click",()=>{
      facing=Number(angle.dataset.facing);
      pressOnly(angles,angle);
      preview();
    });
  }
  motion.addEventListener("click",()=>{
    moving=!moving;
    motion.setAttribute("aria-pressed",String(moving));
    preview();
  });
  new ResizeObserver(()=>preview()).observe(canvas);
  window.addEventListener("resize",()=>preview());
  return {
    outfit,
    setVisible(visible) {
      editor.hidden=!visible;
      preview();
    }
  };
}

function drawCrawlingAvatar(ctx,x,y,facing,phase,scale,outfit,shadow=false,terrain=null){
  ctx.save();ctx.translate(x,y);ctx.scale((facing||1)*scale,scale);ctx.lineCap='round';ctx.lineJoin='round';
  if(terrain)ctx.rotate(terrain.angle*(facing||1));
  function groundContact(localX){
    if(!terrain)return -1;
    const angle=terrain.angle,sx=terrain.scaleX||1,sy=terrain.scaleY||1,dir=facing||1;
    let localY=0;
    for(let iteration=0;iteration<3;iteration++){
      const worldX=terrain.x+scale*sx*(dir*localX*Math.cos(angle)-localY*Math.sin(angle));
      const samples=terrain.samples;let ground=null;
      for(let i=0;i<samples.length-1;i++){const a=samples[i],b=samples[i+1];if(worldX>=a.x&&worldX<=b.x&&a.y!==null&&b.y!==null){ground=a.y+(b.y-a.y)*(worldX-a.x)/(b.x-a.x);break;}}
      if(ground===null)return -1;
      localY=editorClamp(((ground-terrain.y)/(scale*sy)-dir*localX*Math.sin(angle))/Math.max(.15,Math.cos(angle)),-12,16);
    }
    return localY-1;
  }
  const skin=shadow?'#9c6ed2':outfit.body,pants=shadow?skin:outfit.pants&&outfit.pants!=='none'?outfit.pantsColor:skin;
  function line(points,color,width){ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);if(shadow){ctx.strokeStyle='#e2baff';ctx.lineWidth=width+1.5;ctx.stroke();}ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
  function limb(index,far){
    const swing=Math.sin(phase+index*Math.PI),lift=Math.max(0,swing)*1.6;
    ctx.save();if(far)ctx.globalAlpha*=.7;
    const handX=13+swing*3,hand=[handX,groundContact(handX)-lift],elbow=[9+swing,(hand[1]-10)*.5];
    const arm=[[5,-10],elbow,hand];
    line(arm,skin,3.8);
    if(!shadow&&outfit.shirt&&outfit.shirt!=='none')drawAvatarSleeve(ctx,arm,outfit);
    const kneeX=-9-swing*3,footX=-17-swing*2,knee=[kneeX,groundContact(kneeX)-lift],foot=[footX,groundContact(footX)-lift];
    line([[-10,-9],knee,foot],pants,4.4);
    if(!shadow&&outfit.pants==='shorts')line([knee,foot],skin,3.5);
    if(!shadow)drawAvatarTrouserDetail(ctx,outfit.pants,avatarDetail(outfit,'pants'),[-10,-9],knee,foot,1);
    if(!shadow&&outfit.shoes&&outfit.shoes!=='none'){
      line([[foot[0]+2,foot[1]],[foot[0]-3,foot[1]]],outfit.shoesColor,4);
      if(['winter','sneakers','skates'].includes(outfit.shoes))line([[foot[0]+2,foot[1]+1.7],[foot[0]-4,foot[1]+1.7]],avatarDetail(outfit,'shoes'),.8);
    }
    ctx.restore();
  }
  limb(1,true);
  line([[-11,-9],[5,-10]],skin,7.5);
  if(!shadow&&outfit.shirt&&outfit.shirt!=='none'){
    ctx.save();ctx.beginPath();ctx.moveTo(-11,-14);ctx.lineTo(5,-14);ctx.lineTo(9,-8);ctx.lineTo(-11,-5);ctx.closePath();ctx.fillStyle=avatarPaint(ctx,outfit.shirtColor,-11,-14,20,9);ctx.fill();ctx.clip();
    const accent=avatarDetail(outfit,'shirt')??'#fff4ed';
    if(['stripes','festive'].includes(outfit.shirt))for(let sx=-8;sx<9;sx+=6)line([[sx,-16],[sx-1,-3]],accent,2);
    if(outfit.shirt==='dots')for(let sx=-7;sx<8;sx+=5)for(let sy=-12;sy<-5;sy+=4){ctx.fillStyle=accent;ctx.beginPath();ctx.arc(sx,sy,.9,0,Math.PI*2);ctx.fill();}
    if(outfit.shirt==='star'||outfit.shirt==='wizard'){ctx.fillStyle=accent;ctx.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,r=i%2?1:2.5;const px=-2+Math.cos(a)*r,py=-10+Math.sin(a)*r;i?ctx.lineTo(px,py):ctx.moveTo(px,py);}ctx.closePath();ctx.fill();}
    if(['denim','tux','chef','hoodie','rain','armor','overalls'].includes(outfit.shirt)){line([[-3,-14],[-3,-5]],accent,.8);for(const sy of [-12,-9,-6]){ctx.fillStyle=accent;ctx.beginPath();ctx.arc(-2,sy,.6,0,Math.PI*2);ctx.fill();}}
    ctx.restore();
  }
  if(!shadow&&outfit.pants&&outfit.pants!=='none'){
    ctx.fillStyle=avatarPaint(ctx,outfit.pantsColor,-15,-13,8,10);ctx.beginPath();ctx.moveTo(-15,-12);ctx.lineTo(-8,-13);ctx.lineTo(-7,-5);ctx.lineTo(-13,-3);ctx.closePath();ctx.fill();
    if(outfit.pants==='stripes')for(const sx of [-13,-10])line([[sx,-11],[sx+1,-5]],avatarDetail(outfit,'pants'),.9);
    if(outfit.pants==='dots'){ctx.fillStyle=avatarDetail(outfit,'pants');for(const sy of [-10,-6]){ctx.beginPath();ctx.arc(-11,sy,.8,0,Math.PI*2);ctx.fill();}}
  }
  limb(0,false);
  if(shadow){
    const {disk}=propBrush(ctx);disk(13,-12,7.9,'#e4bfff');disk(13,-12,6.8,'#9c6ed2');disk(16,-12,.9,'#39264e');
  }else{
    // Head, face, hat and accessories retain their normal proportions.
    ctx.save();ctx.translate(13,14.5+Math.sin(phase*2)*.3);ctx.beginPath();ctx.rect(-26,-65,52,44);ctx.clip();drawAvatar(ctx,0,0,1,0,1,{...outfit,shirt:"none"});ctx.restore();
  }
  ctx.restore();
}
