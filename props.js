"use strict";

const propGroups = [
  ["Pohyb", [
    ["stone","Kamenná plošina","Panáček dopadne a zastaví se na pevné plošině."],
    ["moving","Pohyblivá plošina","Plošina odveze panáčka přes mezeru a vrátí se."],
    ["bridge","Výsuvný most","Díly mostu se postupně vysunou přes propast."],
    ["ladder","Žebřík","Panáček vyšplhá po příčkách na horní plošinu."],
    ["spring","Pružinová trampolína","Deska se stlačí a vymrští panáčka vzhůru."],
    ["lift","Svislý výtah","Výtah vyveze panáčka podél kolejnice."]
  ]],
  ["Spolupráce se stínem", [
    ["switch","Podlahový spínač","Spínač se stlačí a rozsvítí v okamžiku došlapu."],
    ["button","Nástěnné tlačítko","Po stisknutí se rozsvítí kontrolka. V ukázce laseru lze tlačítkem paprsek zapínat a vypínat."],
    ["lever","Páka","Rukojeť se překlopí do zapnuté polohy."],
    ["gate","Mřížová brána","Mříž vyjede do horního rámu a uvolní průchod."],
    ["echo","Stínová plošina","Plošina se pod stínem rozsvítí a stín na ní zůstane stát."],
    ["dual","Dvojitý spínač","Hráč a stín stisknou vlastní tlačítka. Teprve společně rozsvítí oba."],
    ["exit","Východ","Rám se rozzáří a panáček projde do světla."]
  ]],
  ["Překážky", [
    ["crumble","Hroutící se blok","V bloku se objeví prasklina a pak se rozpadne."],
    ["spikes","Podlahové bodáky","Bodáky vyjedou z podlahy a znovu zajedou."],
    ["boulder","Valící se balvan","Balvan se kutálí napříč scénou."],
    ["laser","Laserový paprsek","Paprsek vyjede z vysílače do přijímače. Po vypnutí se stáhne zpět."],
    ["weight","Kyvající se závaží","Závaží se zhoupne pod závěsem."],
    ["fog","Nebezpečná mlha","Mlha se přelévá přes prohlubeň. Ve skleníku na stejném místě bublá toxická tekutina."]
  ]],
  ["Sběr a postup", [
    ["moon","Měsíční sběr","Při sebrání měsíc krátce blikne a na místě se rozptýlí do jisker."],
    ["shard","Stínový střep","Střep se zableskne a při sebrání zmizí."],
    ["key","Klíč","Klíč se otočí a při sebrání se rozsvítí."],
    ["star","Bonusová hvězda","Hvězda při sebrání krátce zazáří a rozptýlí se do jisker."],
    ["checkpoint","Kontrolní bod","Při aktivaci se lucerna rozsvítí a vyšle světelný kruh."],
    ["gear","Ozubené kolo","Kolo se roztočí a při sebrání se zmenší a zmizí."]
  ]]
];

function propBrush(ctx) {
  function box(x,y,w,h,color,r=0) {
    ctx.fillStyle=color;
    ctx.beginPath();
    ctx.roundRect(x,y,w,h,r);
    ctx.fill();
  }
  function disk(x,y,r,color) {
    ctx.fillStyle=color;
    ctx.beginPath();
    ctx.arc(x,y,r,0,Math.PI*2);
    ctx.fill();
  }
  function path(points,color,width) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    if (width) {
      ctx.strokeStyle=color;
      ctx.lineWidth=width;
      ctx.lineCap="round";
      ctx.lineJoin="round";
      ctx.stroke();
    } else {
      ctx.closePath();
      ctx.fillStyle=color;
      ctx.fill();
    }
  }
  function glow(x,y,r,color) {
    const light=ctx.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,color);
    light.addColorStop(1,"transparent");
    box(x-r,y-r,r*2,r*2,light);
  }
  return {box,disk,path,glow};
}

const shadowColors={rim:"#e4bfff",fill:"#9c6ed2",base:"#8254bb",active:"#bf8af0",dark:"#39264e"};

function drawShadowAvatar(ctx,x,y,facing,stride,scale=1,pose) {
  const {disk,path,glow}=propBrush(ctx);
  ctx.save();
  ctx.translate(x,y);
  const climb=pose==="climb"?avatarClimbLimbs(stride):null;
  ctx.scale((climb?1:facing||1)*scale,scale);
  const front=facing===0||Boolean(climb);
  const reachArm=pose?.reach&&avatarReachArm(pose.reach);
  const groundSlide=pose?.motion==="groundSlide"?avatarGroundSlidePose(pose.slideAmount):null;
  const arms=climb?climb.map(limb=>limb.arm):pose?.motion==="fall" ? [[[-3,-18],[-9,-25]],[[3,-18],[9,-24]]] : pose?.motion==="slide" ? [[[-3,-18],[-10,-18]],[[3,-18],[10,-21]]] : reachArm?[reachArm]
    : pose?.motion==="sink" ? avatarSnowArms(front)
    : front ? [[[-1,-18],[-7,-11]],[[1,-18],[7,-11]]] : [[[0,-18],[6,-13]]];
  const bentLegs=groundSlide?.legs||climb||avatarAirLegs(pose?.motion,front);
  const legs=bentLegs?bentLegs.map(limb=>limb.leg):[[[0,-10],[-5+stride,-2]],[[0,-10],[5-stride,-2]]];
  const torso=[[[0,-19],[0,-9]],...(groundSlide?.arms??arms)];
  function drawLimbs(limbs){
    for(const limb of limbs)path(limb,shadowColors.rim,front?4.5:4);
    for(const limb of limbs)path(limb,shadowColors.base,front?2.75:2.4);
  }
  ctx.globalAlpha*=.87;
  glow(0,-20,21,"#a76fea42");
  if(groundSlide){
    drawLimbs(legs);
    transformAvatarSlideTorso(ctx,groundSlide);
    drawLimbs(torso);
  }else drawLimbs([torso[0],...legs,...arms]);
  if(!groundSlide&&reachArm&&(pose.tool||pose.plug)){
    drawAvatarActionTool(ctx,pose,reachArm[2]);
    disk(...reachArm[2],1.6,"#b68be2");
  }
  disk(0,-26.5,7.9,shadowColors.rim);
  disk(0,-26.5,6.8,shadowColors.fill);
  disk(-2.2,-28.3,1.6,"#d1a8ef70");
  if (front) disk(-2.2,-26.3,.9,"#39264e");
  disk(front ? 2.2 : 3,-26.3,.9,"#39264e");
  ctx.restore();
}

function drawPropSetting(ctx,setting,t) {
  const {box,disk,path,glow}=propBrush(ctx);
  const sky=ctx.createLinearGradient(0,0,0,320);
  sky.addColorStop(0,setting==="glasshouse" ? "#183238" : "#16162c");
  sky.addColorStop(1,setting==="glasshouse" ? "#47746c" : setting==="cave" ? "#3d295d" : "#664957");
  box(0,0,600,320,sky);
  if (setting==="rooftops") {
    glow(465,65,57,"#eec78f68");
    disk(465,65,18,"#ffe2ac");
    disk(472,59,15,"#39304b");
    for (let i=0;i<28;i++) disk((i*149+25)%600,18+(i*61)%147,i%5 ? .55 : 1,"#e6d4db78");
    for (let i=0;i<13;i++) {
      const x=i*49-8,y=130+(i*34)%85;
      box(x,y,33,270-y,"#25243a",3);
      if (i%2===0) box(x+8,y+12,3,8,"#cf92665e",1);
    }
  }
  if (setting==="glasshouse") {
    for (let x=10;x<600;x+=98) {
      ctx.beginPath();
      ctx.moveTo(x,258);
      ctx.lineTo(x,100);
      ctx.quadraticCurveTo(x,57,x+47,41);
      ctx.quadraticCurveTo(x+94,57,x+94,100);
      ctx.lineTo(x+94,258);
      ctx.lineWidth=5;
      ctx.strokeStyle="#173a43";
      ctx.stroke();
      path([[x+47,43],[x+47,254]],"#28555b",3);
    }
    for (const y of [114,161,205]) path([[0,y],[600,y]],"#315b614d",3);
    for (let i=0;i<34;i++) {
      const x=(i*41+8)%600,y=30+(i*79)%214;
      if (x<110 || x>475 || y>216) disk(x+Math.sin(t*3+i)*2,y,9+i%9,"#264f46");
    }
    glow(310,91,105,"#b8de9c2c");
  }
  if (setting==="cave") {
    for (let i=0;i<17;i++) {
      const x=i*39;
      path([[x,0],[x+41,0],[x+18,26+(i*47)%74]],i%2 ? "#51376b" : "#352651");
    }
    for (const [x,y] of [[37,253],[91,250],[510,240],[558,248]]) {
      glow(x,y-20,48,"#c785ff55");
      path([[x-12,y],[x-10,y-29],[x,y-43],[x+8,y-27],[x+12,y]],"#ad73d8");
      path([[x,y-43],[x+8,y-27],[x+12,y],[x,y]],"#7049a7");
    }
  }
  for (let i=0;i<22;i++) {
    const x=(i*101+12)%600;
    const y=95+(i*47)%145+Math.sin(t*5+i)*4;
    disk(x,y,.75,setting==="glasshouse" ? "#b8dc9c65" : "#efc8fb40");
  }
}

const propDurations = {
  stone:950,moving:2200,bridge:1050,ladder:1500,spring:1180,lift:1600,
  switch:1100,button:1000,lever:1200,gate:1350,echo:950,dual:1050,exit:1000,
  crumble:1350,spikes:1000,boulder:1400,laser:1450,weight:1700,fog:1900,
  moon:600,shard:560,key:650,star:620,checkpoint:750,gear:620
};

function laserExtent(t) {
  return Math.min(1,Math.max(0,(t-.09)/.14),Math.max(0,(.88-t)/.14));
}

function propFixtures(ctx,palette=null) {
  const {box,disk,path,glow}=propBrush(ctx);
  const gold=palette?.light||"#ffcf83", purple=palette?.base||"#b486e1", light=palette?.light||"#edcaf8", stone=palette?.base||"#524155";
  function bevel(x,y,w,h,top,face,bottom,r=3) {
    if(palette){top=palette.light;face=palette.base;bottom=palette.line;}
    box(x+2,y+4,w,h,"#17132177",r);
    const paint=ctx.createLinearGradient(0,y,0,y+h);
    paint.addColorStop(0,top);
    paint.addColorStop(.21,face);
    paint.addColorStop(1,bottom);
    box(x,y,w,h,paint,r);
    path([[x+3,y+1],[x+w-3,y+1]],"#fff2df64",1);
    if (h>7) path([[x+3,y+h-1],[x+w-3,y+h-1]],"#1b13268c",1);
  }
  function platform(x,y,width,height=24) {
    const wall=ctx.createLinearGradient(0,y,0,y+height);
    wall.addColorStop(0,stone);
    wall.addColorStop(1,"#302636");
    box(x,y,width,height,wall,2);
    for (let row=0;row<(height-3)/16;row++) {
      const rowY=y+6+row*16;
      for (let offset=(row%2 ? 9 : 22);offset<width;offset+=25) {
        path([[x+offset,rowY],[x+offset,Math.min(rowY+16,y+height)]],"#2b2234",1);
      }
      if (rowY+15<y+height) path([[x,rowY+15],[x+width,rowY+15]],"#2b2234",1);
    }
    bevel(x,y,width,5,"#d4b4ba","#a787a2","#69516e",2);
  }
  function mechanical(x,y,w,h=12) {
    const cap=Math.min(8,w/2);
    const radius=Math.min(2,h/2,cap/2);
    bevel(x,y,w,h,"#d1a6bc","#a9829c","#674e6e",radius);
    for (const edge of [x,x+w-cap]) bevel(edge,y,cap,h,"#fff1c4",gold,"#af7448",radius);
  }
  function plate(x,y,isShadow,down,lit=down) {
    const side=isShadow ? shadowColors.dark : "#976140";
    const face=isShadow ? (lit ? shadowColors.active : shadowColors.fill) : (lit ? "#ffce76" : "#bf8b58");
    const capY=y-7+down*5;
    bevel(x-6,y+3,60,8,"#9c7d97","#685369","#37283e",2);
    box(x,capY+3,48,8-down*4,side,2);
    if(isShadow){
      box(x,capY,48,9,shadowColors.rim,3);
      box(x+2,capY+2,44,5,face,2);
      for(const eye of [x+22,x+26])disk(eye,capY+4.5,1.15,side);
    }else{
      bevel(x,capY,48,5,"#fff3c5",face,side,2);
      box(x+8,capY+1,32,1,lit ? "#fff7d9" : "#68526e",.5);
    }
    for (const edge of [x+3,x+43]) disk(edge,y+7,1,lit ? (isShadow ? light : gold) : "#90718c");
    return capY;
  }
  function wallButton(x,y,down,lit) {
    bevel(x,y,36,49,"#a1879b","#624d68","#33293b",4);
    for (const [dx,dy] of [[5,5],[31,5],[5,44],[31,44]]) disk(x+dx,y+dy,1.3,"#bea3af");
    disk(x+18,y+21,11,"#211b2c");
    disk(x+18,y+21+down*2,9-down*2,lit ? "#da8cff" : "#a453ba");
    path([[x+13,y+18+down*2],[x+21,y+17+down*2]],"#f9d5ff",1.3);
    box(x+13,y+36,10,3,lit ? "#dff9aa" : "#726077",1);
  }
  function styledButton(style,down,lit,color) {
    if(color){
      ctx.save();
      styledButton(style,down,lit);
      if(style==="rocker"){
        box(10,lit?9:24,16,13,lit?color:color+"a8",2);
        ctx.fillStyle="#ffffff";ctx.fillText(lit?"ON":"OFF",18,lit?16:31);
      }else{
        disk(18,21+down*2,9,color);
        disk(16,18+down*2,2,lit?"#ffffff":"#ffffff83");
      }
      ctx.restore();
      return;
    }
    if(style!=="red"&&style!=="rocker"&&style!=="amber"){
      wallButton(0,0,down,lit);
      return;
    }
    bevel(0,0,36,49,"#a4a8ba","#505367","#222332",4);
    for(const [x,y] of [[5,5],[31,5],[5,44],[31,44]])disk(x,y,1.3,"#b6baca");
    if(style==="rocker"){
      box(7,7,22,34,"#202331",4);
      const top=lit?9:8,bottom=lit?40:38;
      box(9,top,18,bottom-top,"#333949",3);
      box(9,top,18,14,lit?"#35a46b":"#272c3c",2);
      box(9,bottom-14,18,14,lit?"#272c3c":"#ab515d",2);
      path([[10,24],[26,24]],"#151824",1.3);
      ctx.font="700 6px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.fillStyle=lit?"#edfff3":"#9fa9bc";ctx.fillText("ON",18,16);
      ctx.fillStyle=lit?"#9fa9bc":"#fff1ee";ctx.fillText("OFF",18,32);
      return;
    }
    const red=style==="red",cy=21+down*2;
    disk(18,23,13,"#232433");
    disk(18,cy+2,11,red?"#811f32":"#98541d");
    disk(18,cy,10.5,red?(lit?"#ff4651":"#d52f40"):(lit?"#ffbf51":"#dc9339"));
    disk(18,cy-.9,8.7,red?(lit?"#ff5962":"#ea3a4c"):(lit?"#ffcf70":"#ecaa53"));
    path([[12,cy-3],[15,cy-5],[20,cy-5]],red?"#ffabb2":"#ffedbc",1.6);
    box(12,37,12,3,lit?"#baffba":"#343a48",1.5);
  }
  function lever(x,y,position) {
    bevel(x-32,y-3,64,15,"#a4899b","#6d556c","#423349",4);
    const angle=-.8+1.6*position;
    const grip=[x+36*Math.sin(angle),y-36*Math.cos(angle)];
    path([[x,y],grip],gold,6);
    disk(grip[0],grip[1],7,"#c39059");
    disk(grip[0]-.8,grip[1]-.9,6,gold);
    disk(grip[0]-2,grip[1]-2,1.8,"#fff0c1");
    return grip;
  }
  function gate(x,bottom,open) {
    const top=bottom-116;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x-53,top+4,106,112);
    ctx.clip();
    for (let dx=-39;dx<=39;dx+=15) bevel(x+dx,top+8-82*open,6,104,"#ffe7b0",gold,"#9c634b",2);
    bevel(x-47,bottom-9-82*open,94,6,"#d4a675","#b48869","#6c4450",1);
    ctx.restore();
    for (const dx of [-53,45]) bevel(x+dx,top,8,116,"#bfa3ad","#79647e","#4d3b53",2);
    bevel(x-55,top,110,10,"#d1b3b8","#a98ba2","#654f6d",2);
  }
  function laser(left,right,y,beam,materialHousing) {
    const end=left+(right-left)*beam;
    for (const [x,isEmitter] of [[left-19,true],[right,false]]) {
      const painted=materialHousing?.(x,y-17,isEmitter);
      if(painted){
        if(isEmitter?beam>0:beam>.98)glow(isEmitter?x+17:x,y,12,"#ff80687a");
        continue;
      }
      if(!materialHousing)bevel(x,y-17,18,34,"#c4a5b1","#79657d","#41354d",3);
      box(x+3,y-12,3,24,"#a98b9e",1);
      const lensX=isEmitter ? x+17 : x;
      disk(lensX,y,6,"#5a394f");
      disk(lensX,y,4,(isEmitter ? beam>0 : beam>.98) ? "#ffb2a1" : "#845667");
      for (const screw of [y-13,y+13]) disk(x+8,screw,1.15,"#c7a6ab");
    }
    if (beam>0) {
      glow(left,y,19,"#fa7a7c7a");
      path([[left,y],[end,y]],"#ed6c7970",10);
      path([[left,y],[end,y]],"#fa7f87",4);
      path([[left,y],[end,y]],"#ffe7d0",1.45);
      disk(end,y,2.1,"#ffe7d0");
      if (beam>.98) glow(right,y,16,"#fa7a7c60");
    }
  }
  return {bevel,platform,mechanical,plate,wallButton,styledButton,lever,gate,laser};
}

function propReach(actorX,actorY,facing,scale,targetX,targetY,amount) {
  const dx=(targetX-actorX)*facing/scale;
  const dy=(targetY-actorY)/scale;
  return {reach:[7+(Math.max(-7,Math.min(28,dx))-7)*amount,-14+(Math.max(-32,Math.min(-8,dy))+14)*amount]};
}

function renderProp(ctx,id,setting,t,beamOverride=null) {
  const {box,disk,path,glow}=propBrush(ctx);
  const purple="#b486e1", light="#edcaf8", gold="#ffcf83", stone="#524155";
  const progress=(from,to)=>Math.max(0,Math.min(1,(t-from)/(to-from)));
  const ease=(from,to)=>{
    const p=progress(from,to);
    return p*p*(3-2*p);
  };
  const arc=Math.sin(t*Math.PI);
  const player=(x,y,direction=0,stride=0)=>drawAvatar(ctx,x,y,direction,stride,1.35,baseAvatar);
  const shadow=(x,y,direction=0,stride=0)=>drawShadowAvatar(ctx,x,y,direction,stride,1.35);
  const {bevel,platform,mechanical,plate,wallButton,lever,gate,laser}=propFixtures(ctx);
  function sparkles(x,y,p) {
    for (let i=0;i<9;i++) {
      const angle=i*Math.PI*2/9;
      ctx.globalAlpha=1-p;
      disk(x+Math.cos(angle)*(9+p*36),y+Math.sin(angle)*(9+p*36),2.6*(1-p)+.35,gold);
    }
    ctx.globalAlpha=1;
  }
  drawPropSetting(ctx,setting,t);
  if (id==="bridge") {
    platform(0,255,194,65);
    platform(406,255,194,65);
  } else {
    platform(0,255,600,65);
  }
  if (id==="stone") {
    platform(227,195,146,34);
    player(300,106+89*ease(.08,.75));
  }
  if (id==="moving") {
    const x=150+196*arc;
    path([[139,218],[455,218]],"#e2b0db50",2);
    mechanical(x,209,94);
    player(x+47,209);
  }
  if (id==="bridge") {
    for (let i=0;i<7;i++) {
      const p=ease(.05+i*.1,.24+i*.1);
      const x=193+i*30;
      box(x,255+(1-p)*26,29,12,i===0 || i===6 ? gold : "#a586a0",2);
    }
  }
  if (id==="ladder" || id==="lift") {
    const x=id==="ladder" ? 280 : 291;
    for (const rail of [x,x+32]) bevel(rail,94,5,161,"#d1b3d2","#a68da9","#68546c",2);
    for (let y=106;y<252;y+=12) bevel(x+4,y,25,4,"#a98ba5",stone,"#34273d",1);
    const y=247-139*ease(.08,.89);
    if (id==="lift") {
      mechanical(259,y,94);
      player(306,y);
    } else {
      platform(306,104,121,18);
      const climb=progress(.08,.82);
      const step=Math.sin(143*(1-ease(.08,.82))*Math.PI/20);
      if (climb<1) drawAvatar(ctx,299,247-143*ease(.08,.82),0,step*4,1.35,baseAvatar,"climb");
      else player(299+25*ease(.82,1),104,t<1 ? 1 : 0,Math.sin(t*45)*3);
    }
  }
  if (id==="spring") {
    const drop=progress(0,.27);
    const squeeze=ease(.27,.39)-ease(.39,.48);
    const deck=220+squeeze*15;
    bevel(248,246,104,7,"#947990","#5a455d","#35263d",2);
    const coils=[];
    for (let i=0;i<8;i++) coils.push([i%2 ? 327 : 273,245-(245-deck-6)*i/7]);
    path(coils,"#3d2f50",6);
    path(coils,"#bfa3d6",3);
    bevel(250,deck,100,8,"#e8c1f5","#af79c7","#684581",3);
    const launch=progress(.43,1);
    const actorY=t<.27 ? 154+66*drop*drop : t<.43 ? deck : deck-111*4*launch*(1-launch);
    ctx.save();
    ctx.translate(300,actorY);
    ctx.scale(1+squeeze*.12,1-squeeze*.18);
    player(0,0,t>=.43 && t<1 ? 1 : 0);
    ctx.restore();
    if (t>.4 && t<.61) {
      const p=progress(.4,.61);
      for (const dx of [-17,17]) path([[300+dx,deck-4],[300+dx*1.35,deck-12-p*12]],"#ffe3fac0",1.2);
    }
  }
  if (id==="switch") {
    const contact=.38;
    const walk=progress(.02,.50);
    const down=ease(contact,.43);
    const capY=plate(274,242,true,down,t>=contact);
    const x=182+116*walk;
    const floor=255+(capY-255)*ease(.31,contact);
    shadow(x,floor,walk<1 ? 1 : 0,walk<1 ? Math.sin(t*42)*3 : 0);
  }
  if (id==="button") {
    const approach=ease(.01,.37), contact=.55;
    const reach=ease(.37,contact)-ease(.65,.94);
    const down=ease(contact,.62)-ease(.68,.81);
    const x=203+55*approach;
    path([[290,110],[290,255]],"#55445b",11);
    path([[288,111],[288,253]],"#99809870",2);
    wallButton(272,201,down,t>=contact);
    const pose=reach>0 ? propReach(x,255,1,1.35,282,222+down*2,reach) : undefined;
    drawAvatar(ctx,x,255,1,approach<1 ? Math.sin(t*46)*3 : 0,1.35,baseAvatar,pose);
  }
  if (id==="lever") {
    const approach=ease(.01,.37), reach=ease(.37,.52)-ease(.79,.99);
    const position=ease(.52,.78);
    const grip=lever(308,240,position);
    const x=218+42*approach+position*52;
    const pose=reach>0 ? propReach(x,255,1,1.35,...grip,reach) : undefined;
    drawAvatar(ctx,x,255,1,approach<1 || (position>0 && position<1) ? Math.sin(t*44)*3 : 0,1.35,baseAvatar,pose);
  }
  if (id==="gate") {
    const open=ease(.27,.63);
    gate(300,255,open);
    const x=203+81*ease(0,.27)+117*ease(.62,1);
    player(x,255,1,(t<.27 || t>.62) ? Math.sin(t*44)*3 : 0);
  }
  if (id==="echo") {
    const p=ease(.22,.62);
    glow(300,216,76,"#b787f06b");
    box(221,211,158,17,p>.5 ? "#9764d1" : "#624675",3);
    ctx.save();
    ctx.setLineDash([6,4]);
    path([[225,212],[376,212],[376,226],[225,226],[225,212]],light,1.5);
    ctx.restore();
    shadow(300,134+77*p);
  }
  if (id==="dual") {
    const a=ease(.15,.55),b=ease(.3,.75),lit=ease(.74,.92);
    plate(214,242,false,a,lit);
    plate(336,242,true,b,lit);
    player(165+72*a,249,a<1 ? 1 : 0,a<1 ? Math.sin(t*35)*3 : 0);
    shadow(435-74*b,249,b<1 ? -1 : 0,b<1 ? Math.sin(t*36)*3 : 0);
    if (lit>.05) glow(300,229,75,"#fbd79467");
  }
  if (id==="exit") {
    const p=ease(.15,.83),x=225+85*p;
    glow(301,201,57+22*p,"#ffd6908c");
    const portal=ctx.createLinearGradient(0,160,0,253);
    portal.addColorStop(0,"#38304e");
    portal.addColorStop(1,"#c18a57");
    box(277,157,48,96,portal,2);
    path([[277,253],[277,157],[325,157],[325,253]],"#ffdb98",5);
    path([[279,249],[279,159],[323,159]],"#fff3c8",1);
    path([[268,253],[334,253]],"#997d78",4);
    ctx.save();
    ctx.globalAlpha=1-ease(.68,.94);
    player(x,253,1,p<1 ? Math.sin(t*48)*3 : 0);
    ctx.restore();
  }
  if (id==="crumble") {
    const impact=.26, breakPoint=.53;
    const falling=progress(breakPoint,.93);
    const shake=t>=impact && t<breakPoint ? Math.sin(t*155)*1.8*progress(impact,breakPoint) : 0;
    ctx.save();
    ctx.translate(shake,0);
    if (t<breakPoint) {
      platform(251,187,98,36);
      if (t>=impact) {
        const crack=[[307,190],[299,198],[306,205],[296,213],[295,224]];
        path(crack.slice(0,2+Math.floor(progress(impact,breakPoint)*3)), "#241c32",2);
        if (t>.42) path([[303,204],[319,208],[328,215]],"#271f34",1.4);
      }
    } else {
      for (let i=0;i<8;i++) {
        const dx=(i-3.5)*16*falling;
        const x=258+i*12+dx;
        const y=Math.min(248,197+(i%2)*10+58*falling*falling);
        ctx.save();
        ctx.translate(x,y);
        ctx.rotate(falling*(i%2 ? 1 : -1)*(i%3+1));
        path([[-7,-3],[-3,-7],[6,-4],[8,2],[-1,6],[-7,3]],i%2 ? "#936f88" : stone);
        path([[-7,-3],[-3,-7],[6,-4]],"#d0a6b0",1);
        ctx.restore();
      }
      for (let i=0;i<9;i++) {
        ctx.globalAlpha=(1-falling)*.56;
        disk(258+i*10+(i-4)*falling*10,215+falling*14-(i%3)*5,3+falling*5,"#c4a0b3");
      }
      ctx.globalAlpha=1;
    }
    ctx.restore();
    const fall=progress(breakPoint,.88);
    player(300,t<impact ? 137+50*Math.pow(progress(0,impact),2) : 187+68*fall*fall);
  }
  if (id==="spikes") {
    const height=25*(1-ease(.05,.23)+ease(.23,.48)-ease(.75,.97));
    box(225,248,150,7,stone,2);
    for (let i=0;i<8;i++) {
      const x=232+i*17;
      path([[x,249],[x+8,249-height],[x+16,249]],"#ebdce9");
      path([[x+8,249-height],[x+16,249],[x+8,249]],"#ae9ab6");
    }
  }
  if (id==="boulder") {
    ctx.save();
    ctx.translate(150+300*t,220);
    ctx.rotate(t*11);
    const points=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4)*34,Math.sin(i*Math.PI/4)*34]);
    path(points,"#876b83");
    path([[0,0],...points.slice(0,4)],stone);
    path([[0,0],...points.slice(4,7)],"#a47d92");
    ctx.restore();
  }
  if (id==="laser") {
    const beam=beamOverride ?? laserExtent(t);
    wallButton(282,212,beam>0 ? .8 : 0,beam>0);
    path([[187,203],[187,238],[282,238]],"#99809b68",1.5);
    laser(199,402,186,beam);
  }
  if (id==="weight") {
    bevel(266,94,68,12,"#c5a5b6","#8a708b","#57445e",3);
    for (const bolt of [278,322]) disk(bolt,100,2,"#d7b4bd");
    disk(300,108,5,"#c0a1ae");
    ctx.save();
    ctx.translate(300,108);
    ctx.rotate(Math.sin(t*Math.PI*2)*.71);
    path([[1,0],[1,109]],"#3e304d",6);
    path([[0,0],[0,105]],"#b197ae",3);
    path([[-.7,1],[-.7,104]],"#ecd4da",.9);
    bevel(-18,91,36,30,"#d5aebb","#aa839d","#684b6a",3);
    path([[12,94],[17,93],[17,117],[12,120]],"#6d4c6b");
    disk(0,95,2,"#9a7590");
    ctx.restore();
  }
  if (id==="fog") {
    const liquid=setting==="glasshouse";
    const surface=233;
    ctx.save();
    ctx.beginPath();
    ctx.rect(219,180,162,75);
    ctx.clip();
    if (liquid) {
      const color=ctx.createLinearGradient(0,surface,0,255);
      color.addColorStop(0,"#a1cf55");
      color.addColorStop(1,"#416732");
      const wave=Array.from({length:25},(_,i)=>[219+i*7,surface+Math.sin(i*.72-t*12)*2]);
      path([...wave,[387,255],[219,255]],color);
      path(wave,"#d9ef8a",1.8);
      for (let i=0;i<9;i++) {
        const life=(t*1.65+i*.29)%1;
        const x=227+i*17+Math.sin(life*6+i)*2;
        const y=250-22*life;
        const r=1.6+i%3*.65;
        disk(x,y,r,"#ddf3999e");
        disk(x-.5,y+.5,r*.62,"#6b994c");
        if (life>.84) disk(x+2,y-3,1,"#f2ffc991");
      }
    } else {
      const fog=ctx.createLinearGradient(0,222,0,255);
      fog.addColorStop(0,"#b686e300");
      fog.addColorStop(1,"#9964cda9");
      box(219,222,162,33,fog);
      for (let i=0;i<16;i++) {
        const x=222+i*10+Math.sin(t*8+i*1.7)*6;
        const y=246-(i%3)*6-Math.sin(t*7+i)*4-arc*7;
        glow(x,y,13+(i%4)*2,"#c293ef7f");
      }
      for (let i=0;i<6;i++) {
        const life=(t+i*.18)%1;
        ctx.globalAlpha=(1-life)*.62;
        disk(233+i*24+Math.sin(t*5+i)*4,230-life*28,1.4+(i%2),"#e4bfff");
      }
      ctx.globalAlpha=1;
    }
    ctx.restore();
    platform(205,226,14,29);
    platform(381,226,14,29);
  }
  if (["moon","shard","key","star","gear"].includes(id)) {
    const p=progress(.28,.78), y=184+1.25*Math.sin(t*10);
    ctx.save();
    ctx.translate(300,y);
    const pop=1+.22*(ease(.22,.31)-ease(.31,.44))-.88*p;
    ctx.scale(pop,pop);
    ctx.globalAlpha=1-p;
    glow(0,0,33,id==="shard" ? "#b65fee8c" : "#ffca8376");
    if (id==="moon") {
      disk(0,0,18,gold);
      disk(7,-7,14,setting==="glasshouse" ? "#395b59" : "#443653");
    }
    if (id==="shard") {
      path([[0,-25],[13,0],[0,23],[-13,0]],purple);
      path([[0,-25],[13,0],[0,0]],light);
      path([[0,0],[13,0],[0,23]],"#9257c9");
    }
    if (id==="key") {
      ctx.scale(.68+.32*Math.cos(t*Math.PI*2),1);
      disk(-15,0,10,gold);
      disk(-15,0,5,"#48384e");
      box(-7,-3,31,6,gold,2);
      for (const x of [12,20]) box(x,2,4,7,gold,1);
    }
    if (id==="star" || id==="gear") {
      ctx.rotate(id==="gear" ? t*7 : t*.6);
      const points=Array.from({length:id==="star" ? 10 : 24},(_,i)=>{
        const count=id==="star" ? 10 : 24;
        const radius=id==="star" ? (i%2 ? 10 : 22) : (i%3===0 ? 23 : 17);
        const angle=i*Math.PI*2/count-Math.PI/2;
        return [Math.cos(angle)*radius,Math.sin(angle)*radius];
      });
      path(points,id==="star" ? gold : "#d49572");
      if (id==="gear") disk(0,0,8,"#49374e");
    }
    ctx.restore();
    if (t>.28 && t<.98) sparkles(300,184,progress(.28,.98));
  }
  if (id==="checkpoint") {
    const p=ease(.14,.74);
    if (p>0) glow(300,208,37+31*p,"#ffcf748a");
    box(281,187,38,57,stone,4);
    box(287,193,26,43,p>.4 ? gold : "#876774",2);
    box(298,193,4,43,stone);
    path([[279,187],[300,170],[321,187]],"#a4848b");
    disk(300,168,4,gold);
    box(274,242,52,7,stone,2);
    if (p>0 && p<1) sparkles(300,208,p);
  }
}

function setupPropLab(section) {
  const groups=section.querySelector(".prop-groups");
  const options=section.querySelector(".prop-options");
  const setting=section.querySelector("#prop-setting");
  const name=section.querySelector("#prop-name");
  const description=section.querySelector("#prop-description");
  const play=section.querySelector("#prop-play");
  const laserToggle=section.querySelector("#laser-toggle");
  const canvas=section.querySelector("#prop-preview");
  const ctx=canvas.getContext("2d");
  let active=propGroups[0][1][0];
  let frame=0, start=null, progress=0;
  let beam=null, beamTarget=0, beamStart=0;

  function draw() {
    if (section.hidden) return;
    syncCanvasPixels(canvas,ctx,600,320);
    renderProp(ctx,active[0],setting.value,progress,beam);
  }

  function tick(now) {
    start ??= now;
    progress=Math.min(1,(now-start)/(beam===null ? propDurations[active[0]] : 170));
    if (beam!==null) beam=beamStart+(beamTarget-beamStart)*progress;
    draw();
    frame=progress<1 ? requestAnimationFrame(tick) : 0;
  }

  function reset() {
    cancelAnimationFrame(frame);
    frame=0;
    start=null;
    progress=0;
    beam=null;
    beamTarget=0;
    laserToggle.setAttribute("aria-pressed","false");
    laserToggle.textContent="Zapnout laser";
    draw();
  }

  function toggle(group,button) {
    for (const child of group.children) child.setAttribute("aria-pressed",String(child===button));
  }

  function makeButton(text,action) {
    const button=document.createElement("button");
    button.type="button";
    button.textContent=text;
    button.setAttribute("aria-pressed","false");
    button.addEventListener("click",()=>action(button));
    return button;
  }

  function select(prop,button) {
    active=prop;
    laserToggle.hidden=prop[0]!=="laser";
    name.textContent=prop[0]==="fog" && setting.value==="glasshouse" ? "Toxická tekutina" : prop[1];
    description.textContent=prop[0]==="fog" && setting.value==="glasshouse" ? "Toxická hladina bublá mezi kamennými okraji." : prop[2];
    canvas.setAttribute("aria-label",prop[1]+" v prostředí "+setting.selectedOptions[0].textContent);
    toggle(options,button);
    reset();
  }

  for (const [label,props] of propGroups) {
    groups.append(makeButton(label,button=>{
      toggle(groups,button);
      options.replaceChildren(...props.map(prop=>makeButton(prop[1],option=>select(prop,option))));
      select(props[0],options.firstElementChild);
    }));
  }
  groups.firstElementChild.click();
  setting.addEventListener("change",()=>select(active,options.querySelector('[aria-pressed="true"]')));
  play.addEventListener("click",()=>{
    reset();
    frame=requestAnimationFrame(tick);
  });
  laserToggle.addEventListener("click",()=>{
    if (active[0]!=="laser") return;
    cancelAnimationFrame(frame);
    beamStart=beam ?? laserExtent(progress);
    beamTarget=(beam===null ? beamStart>.5 : beamTarget===1) ? 0 : 1;
    beam=beamStart;
    start=null;
    laserToggle.setAttribute("aria-pressed",String(beamTarget===1));
    laserToggle.textContent=beamTarget===1 ? "Vypnout laser" : "Zapnout laser";
    frame=requestAnimationFrame(tick);
  });
  new ResizeObserver(draw).observe(canvas);
  window.addEventListener("resize",draw);
  return {
    setVisible(visible) {
      section.hidden=!visible;
      reset();
    }
  };
}

function drawEditorPillarArt(ctx,object,material){
  const style=object.assetStyle;
  if(!editorPillarStyles.some(([id])=>id===style))return;
  ctx.save();
  editorBlockMaterialFrame(ctx,object);
  ctx.scale(object.w/80,object.h/200);
  const {box,path,disk}=propBrush(ctx);
  const shade=ctx.createLinearGradient(0,0,80,0);
  shade.addColorStop(0,"#15101e88");shade.addColorStop(.24,"#ffffff16");
  shade.addColorStop(.55,"#ffffff07");shade.addColorStop(1,"#16111b9c");
  box(0,0,80,200,shade);
  if(style==="steel"){
    box(2,0,13,200,material.line);box(65,0,13,200,material.line);
    path([[16,3],[16,197]],material.light,2);
    for(let y=13;y<193;y+=24)for(const x of [8,72]){
      disk(x,y,3.8,"#1d202d");disk(x-1,y-1,1.4,"#cabec3");
    }
  }else if(style==="timber"){
    for(const y of [15,168]){
      box(0,y,80,15,"#393342",2);path([[1,y+2],[79,y+2]],"#8b7b76",2);
      for(const x of [9,40,71])disk(x,y+8,2.4,"#c9b5a0");
    }
    path([[22,38],[20,104],[24,158]],"#c687514d",2);
  }else{
    for(const [y,h] of [[0,12],[13,7],[176,8],[186,14]]){
      box(0,y,80,h,y===13||y===176?material.line:material.base,1);
      path([[2,y+2],[78,y+2]],material.light,1.8);
    }
    if(style!=="brickPier")for(const x of [19,28,40,52,61]){
      path([[x,25],[x,171]],"#130f2470",3);
      path([[x+2,29],[x+2,166]],"#ffffff3c",1);
    }
    if(style==="marble"){
      path([[13,75],[24,65],[32,69],[44,56],[57,53]],"#77556866",2);
      path([[23,164],[38,147],[49,150],[60,137]],"#77556866",2);
    }
  }
  ctx.restore();
}

function drawEditorBotanicalArt(ctx,o,tree,time){
  const {box,disk,path}=propBrush(ctx);
  const leaf=o.decorColor||tree.color;
  const dark="#263b40",wood=tree.art==="sequoia"?"#a15e4b":"#865840";
  ctx.save();ctx.scale(o.w/120,o.h/160);
  const stroke=(points,color,width)=>path(points,color,width);
  const crown=(x,y,r,palette=leaf)=>{
    disk(x+2,y+3,r+1,dark);disk(x,y,r,palette);
    ctx.save();ctx.globalAlpha*=.25;disk(x-r*.26,y-r*.27,r*.58,"#fff5b0");ctx.restore();
  };
  if(tree.art==="cactus"){
    stroke([[61,151],[61,25]],"#235342",26);stroke([[61,151],[61,25]],leaf,21);
    for(const [x,y,t] of [[32,80,49],[89,102,70]]){
      stroke([[x,t],[x,y],[61,y+16]],"#235342",17);
      stroke([[x,t],[x,y],[61,y+16]],leaf,13);
    }
    for(let y=36;y<147;y+=14)for(const x of [53,64])stroke([[x,y],[x-3,y-3]],"#dadd98",1.3);
    for(const [x,y] of [[62,20],[89,64]]){disk(x,y,6,"#ef928a");disk(x+1,y-2,2,"#fff1a7");}
  }else if(tree.art==="agave"){
    for(const [x,y] of [[8,115],[14,75],[34,42],[52,27],[70,48],[94,75],[112,106],[102,138]]){
      path([[60,156],[x,y],[x+7,y+24],[64,154]],dark);
      path([[60,153],[x,y],[x+10,y+29],[64,153]],leaf);
      stroke([[60,151],[x+3,y+11]],"#acd3aa",1.1);
    }
  }else if(tree.art==="palm"){
    stroke([[59,151],[63,110],[62,74],[53,48]],"#52362b",15);
    stroke([[58,150],[61,108],[60,73],[52,48]],"#bc8b62",10);
    for(let y=64;y<148;y+=11)stroke([[56,y],[65,y-2]],"#6d4a3d",1.7);
    for(const [x,y,k] of [[9,40,21],[14,67,24],[23,23,37],[50,15,51],[97,25,71],[110,45,79],[103,70,78]]){
      path([[53,46],[k,y-8],[x,y],[k+3,y+5]],dark);
      path([[53,44],[k,y-8],[x,y],[k+2,y+2]],leaf);
      stroke([[53,45],[k,y-3],[x,y]],"#a5ad5d",1.1);
    }
    disk(54,48,4.4,"#80563a");disk(49,51,3.6,"#a97645");
  }else if(tree.art==="fir"||tree.art==="christmas"||tree.art==="sequoia"){
    box(52,100,16,56,wood,3);
    const layers=tree.art==="sequoia"?[[32,40],[58,49],[88,55],[114,57]]:[[28,32],[56,44],[85,51],[111,56]];
    for(const [y,w] of layers.slice().reverse()){
      path([[60,y-23],[60+w,y+26],[69,y+23],[60,y+28],[51,y+23],[60-w,y+26]],dark);
      path([[60,y-23],[60+w-4,y+22],[70,y+20],[59,y+25],[54,y+20],[64-w,y+22]],leaf);
      stroke([[60-w*.57,y+16],[59,y-10]],"#abc99372",2);
      if(tree.art==="christmas"){
        stroke([[61-w*.62,y+12],[56,y+20],[60+w*.58,y+10]],"#ffd080",1.6);
        for(const [x,dy,c] of [[48,9,"#f87379"],[66,12,"#ffd477"],[72,6,"#9fcbff"]])disk(x+(y%3),y+dy,3,c);
      }
    }
    if(tree.art==="christmas")path(Array.from({length:10},(_,i)=>{
      const a=i*Math.PI/5-Math.PI/2,r=i%2?3:7;return [60+Math.cos(a)*r,11+Math.sin(a)*r];
    }),"#ffdc8d");
  }else{
    stroke([[58,153],[61,105],[48,61]],"#533947",12);
    stroke([[58,152],[61,105],[47,59]],wood,7);
    stroke([[60,104],[76,68],[89,55]],wood,6);
    const airy=tree.art==="sapling";
    const groups=airy?[[48,52,16],[70,48,18],[59,32,20]]:[[22,55,18],[36,41,20],[54,37,24],[77,39,22],[96,53,18],[38,59,18],[77,64,18]];
    for(const [x,y,r] of groups){
      crown(x,y,r);
      if(tree.art==="willow")for(let i=-1;i<=1;i++)stroke([[x+i*6,y+5],[x+i*7,y+21],[x+i*7+Math.sin(time+i)*1.5,y+31]],leaf,3);
      if(tree.art==="sakura")for(const [dx,dy] of [[-8,-2],[4,-7],[6,5]]){
        disk(x+dx,y+dy,2.5,"#ffd4dd");disk(x+dx,y+dy,1,"#f19d91");
      }
    }
  }
  ctx.restore();
}

function drawEditorChestArt(ctx,o,s,time){
  const {box,path,disk}=propBrush(ctx);
  const colors={
    wood:["#8d503c","#d99b60","#684049","#efbd74"],
    copper:["#9c5038","#db996a","#573b44","#f1b58b"],
    silver:["#637387","#b7cfda","#394759","#e6e9eb"],
    gold:["#9b6829","#e7ad52","#654423","#ffe08a"],
    iron:["#514759","#9a849c","#302d3d","#cbbccc"]
  };
  const [base,light,dark,metal]=colors[o.assetStyle]||colors.wood;
  ctx.save();ctx.scale(o.w/100,o.h/70);
  const open=s.opened?editorClamp((time-s.usedAt)/.32,0,1):0;
  box(4,26,92,44,dark,6);box(8,31,84,35,base,4);
  for(const x of [16,77]){
    box(x,28,7,36,light,2);disk(x+3.5,50,1.8,metal);
  }
  path([[11,55],[13,61],[89,61]],"#1b132c77",2);
  box(12,21,76,15,"#25192c",4);
  const lidY=19*open,lidHeight=23-9*open;
  box(3,14-lidY+Math.max(0,lidY-10),94,lidHeight,dark,8);
  box(6,15-lidY+Math.max(0,lidY-10),88,lidHeight-5,light,7);
  path([[13,20-lidY+Math.max(0,lidY-10)],[86,20-lidY+Math.max(0,lidY-10)]],metal,2);
  if(open<.5){
    box(42,27,16,15,metal,3);disk(50,33,2.1,dark);
    if(o.chestLocked)path([[50,32],[50,37]],dark,2);
  }
  ctx.restore();
}

// Use the original contour as the actual texture fill, not a second skin.
function editorConstructionMaterialFill(ctx,o,id,x,y,w,h,contour){
  ctx.save();
  ctx.beginPath();contour();ctx.clip();
  if(!editorPaintMaterial(ctx,o,id,[x,y,x+w,y+h])){
    ctx.fillStyle=editorMaterialPalette(ctx,id).base;
    ctx.fillRect(x,y,w,h);
  }
  ctx.restore();
}

function drawEditorBarrelArt(ctx,o){
  const {box,path,disk}=propBrush(ctx);
  const original=o.assetStyle==="barrelSteel"?["#455969","#8ca3a9","#abb8bc"]:
    o.assetStyle==="barrelCopper"?["#70413a","#bf735a","#e6a184"]:["#654032","#ae7449","#877280"];
  // Explicit palette only; legacy theme and default appearance are untouched.
  const colors=Object.hasOwn(editorMaterials,o.artPalette)?editorMaterials[o.artPalette]:null;
  const palette=colors?[colors.line,colors.base,colors.light]:original;
  const material=editorConstructionMaterial(o),sx=o.w/70,sy=o.h/100;
  const body=[[12,9],[58,9],[65,27],[65,78],[58,100],[12,100],[5,78],[5,27]];
  if(material){
    editorConstructionMaterialFill(ctx,o,material,5*sx,9*sy,60*sx,91*sy,()=>{
      ctx.moveTo(body[0][0]*sx,body[0][1]*sy);
      for(const [x,y] of body.slice(1))ctx.lineTo(x*sx,y*sy);
      ctx.closePath();
    });
  }
  ctx.save();ctx.scale(sx,sy);
  if(!material){
    const fill=ctx.createLinearGradient(9,0,61,0);
    fill.addColorStop(0,palette[0]);fill.addColorStop(.36,palette[1]);fill.addColorStop(1,palette[0]);
    path(body,fill);
  }
  if(o.assetStyle==="barrelWood")for(const x of [20,32,44,55])path([[x,17],[x-2,48],[x,86]],"#53312d",1.8);
  for(const y of [21,71]){
    box(7,y,56,9,palette[2],4);path([[11,y+2],[58,y+2]],"#ffffff66",1.3);
    for(const x of [15,34,55])disk(x,y+5,1.6,"#402d36");
  }
  if(material){
    ctx.restore();
    editorConstructionMaterialFill(ctx,o,material,12*sx,3*sy,46*sx,14*sy,()=>{
      ctx.ellipse(35*sx,10*sy,23*sx,7*sy,0,0,Math.PI*2);
    });
  }else{
    ctx.beginPath();ctx.ellipse(35,10,23,7,0,0,Math.PI*2);ctx.fillStyle=palette[1];ctx.fill();
    ctx.restore();
  }
}

function drawEditorGemArt(ctx,o){
  const {path}=propBrush(ctx);
  ctx.save();ctx.scale(o.w/42,o.h/36);
  path([[3,11],[10,3],[32,3],[39,11],[21,34]],"#113b66");
  path([[5,12],[11,5],[31,5],[37,12],[21,31]],"#63cbea");
  path([[11,5],[31,5],[26,12],[16,12]],"#ddf9ff");
  path([[5,12],[16,12],[21,31]],"#55acd8");
  path([[26,12],[37,12],[21,31]],"#267eb5");
  path([[16,12],[26,12],[21,31]],"#b5f6fd");
  ctx.restore();
}

function editorWalkwayDeck(o,state){
  const width=o.w*editorClamp(state?.value??1,0,1);
  const thickness=Math.max(4,Math.min(o.h*.38,10));
  const points=[];
  if(width<1)return {width,thickness,points};
  const pitch=o.w/Math.max(3,Math.round(o.w/18));
  const flex=o.bridgeFlex??16;
  const height=x=>{
    const at=x/o.w;
    const weight=(state?.bridgeFoot??[]).reduce((sum,foot)=>sum+Math.max(0,1-Math.abs(at-foot)*3),0);
    return Math.sin(at*Math.PI)*Math.min(o.h*.65,flex*.25+flex*.65*weight);
  };
  for(let x=0;x<width-1e-8;x+=pitch)points.push([x,height(x)]);
  points.push([width,height(width)]);
  return {width,thickness,points};
}

function drawEditorWalkwayArt(ctx,o,s){
  const {box,path,disk}=propBrush(ctx);
  const material=editorConstructionMaterial(o);
  const {width,thickness:plank,points}=editorWalkwayDeck(o,s);
  if(!points.length)return;
  const colors=Object.hasOwn(editorMaterials,o.artPalette)?editorMaterials[o.artPalette]:null;
  const rail=Math.min(23,o.h*.65);
  const rope=y=>points.map(([x,top])=>[x,top+y]);
  path(rope(-rail),"#5d4942",4);
  path(rope(-rail),"#ccaa77",1.7);
  for(let i=0;i<points.length-1;i++){
    const [x,y]=points[i], [right,topRight]=points[i+1];
    const span=right-x,w=Math.max(1,span-1);
    ctx.save();
    ctx.transform(1,(topRight-y)/span,0,1,x,y);
    box(0,0,w,plank,colors?.line||"#663f37",2);
    if(material)editorConstructionMaterialFill(ctx,o,material,0,0,w,plank*.66,()=>ctx.roundRect(0,0,w,plank*.66,2));
    else box(0,0,w,plank*.66,o.motionArt?motionColor(o):(colors?.base||"#af825c"),2);
    const art=o.motionArt&&motionImage(o);
    if(art?.naturalWidth)ctx.drawImage(art,art.naturalWidth*.28,0,art.naturalWidth*.42,art.naturalHeight,0,0,w,plank);
    disk(w*.22,plank*.31,1.1,"#493c3c");
    if(i%2===0)path([[2,3],[2,-rail]],"#a78a65",1.3);
    ctx.restore();
  }
  path(rope(plank-1),"#c1966d",2.5);
  for(const [x,top] of [points[0],points.at(-1)]){
    const postX=Math.max(0,Math.min(x+2,width-5)),postY=top-rail-4;
    box(postX,postY,Math.min(5,width),rail+plank+4,colors?.line||"#694838",2);
    box(postX,postY,Math.min(5,width),3,colors?.light||"#dfb387",1);
  }
}

function drawEditorStyledGoalArt(ctx,style){
  const {box,path,disk,glow}=propBrush(ctx);
  glow(0,-51,53,style==="moonGate"?"#b293ed48":"#ffcf9242");
  if(style==="cottage"){
    box(-27,-95,54,95,"#3d292d",4);box(-23,-91,46,91,"#7c4837",4);
    for(const x of [-21,-13,-5,3,11,19])path([[x,-87],[x,0]],"#512e30",1.4);
    for(const y of [-81,-28]){box(-22,y,44,5,"#c68b60",2);disk(-17,y+2.5,1.3,"#f2b379");disk(17,y+2.5,1.3,"#f2b379");}
    box(-11,-73,22,22,"#392a3e",8);box(-8,-70,16,16,"#ffd68e",6);disk(15,-40,3,"#edc473");
    return;
  }
  if(style==="apartment"||style==="factory"){
    const factory=style==="factory";
    box(-28,-94,56,94,factory?"#38303e":"#5f6575",2);box(-24,-89,48,89,factory?"#637371":"#b9bac1",2);
    box(-20,-79,19,78,factory?"#41484b":"#797c8b");
    box(1,-79,19,78,factory?"#515c5b":"#9094a0");
    path([[0,-79],[0,-1]],"#262834",2);box(-9,-87,18,6,"#292831",2);
    path([[-3,-82],[0,-86],[3,-82]],"#b8efb0",1.3);
    box(22,-48,5,12,"#30303d",1);disk(24.5,-45,1.5,"#fad688");
    if(factory)for(const x of [-19,-10,-1,8,17])path([[x-2,-7],[x+2,-12]],"#ffd071",2.3);
    return;
  }
  if(style==="arch"||style==="moonGate"){
    const moon=style==="moonGate";
    ctx.beginPath();ctx.moveTo(-26,0);ctx.lineTo(-26,-55);
    ctx.bezierCurveTo(-26,-101,26,-101,26,-55);ctx.lineTo(26,0);ctx.closePath();
    ctx.fillStyle=moon?"#45356f":"#3f303c";ctx.fill();
    ctx.strokeStyle=moon?"#c192f1":"#bf947a";ctx.lineWidth=5;ctx.stroke();
    if(moon){
      for(const [x,y] of [[-8,-59],[7,-46],[-14,-36],[12,-24]])disk(x,y,1.6,"#ebd3ff");
      ctx.beginPath();ctx.moveTo(6,-72);ctx.bezierCurveTo(-24,-76,-13,-40,8,-49);ctx.bezierCurveTo(-6,-51,-11,-64,6,-72);
      ctx.fillStyle="#ffe19c";ctx.fill();
    }else{
      for(const y of [-54,-40,-26,-12]){box(-26,y,8,2,"#6e5360");box(18,y,8,2,"#6e5360");}
      for(const x of [-10,-5,0,5,10])path([[x,-60],[x,0]],"#9f775e",1.6);
    }
    return;
  }
  if(style==="greenhouse"){
    box(-27,-94,54,94,"#37575a",6);box(-22,-88,44,88,"#7ec4ba",4);
    for(const x of [-7,7])path([[x,-86],[x,0]],"#486f6e",2);
    for(const y of [-71,-48,-24])path([[-21,y],[21,y]],"#496f73",2);
    path([[-19,-68],[9,-88],[15,-87],[-19,-61]],"#d7fff5");disk(14,-39,2.8,"#fce598");
    return;
  }
  box(-28,-94,56,94,"#323344",4);box(-23,-89,46,89,"#737388",3);
  box(-19,-84,38,82,"#565873",2);
  for(const x of [-19,19])for(const y of [-83,-9])disk(x,y,2,"#e8c884");
  disk(0,-48,10,"#303348");disk(0,-48,6,"#a6a6b0");
  path([[-7,-48],[7,-48]],"#e8bd80",2);path([[0,-56],[0,-40]],"#e8bd80",2);
}

const editorPaintedProps=new Map();
const editorPaintedPropFiles=new Set(["backArch", "backBench", "backBooks", "backBottle", "backCabinet", "backCandle", "backClock", "backCurtain", "backDesk", "backLantern", "backNeon", "backPanels", "backPeg", "backPendant", "backPicture", "backPlanks", "backPlant", "backPlaster", "backRail", "backRoundWindow", "backSconce", "backShelf", "backShutters", "backSpot", "backStone", "backStool", "backTable", "backTiles", "backVent", "backWall", "backWindow", "boulder", "checkpoint-crystal", "checkpoint-flag", "checkpoint-lantern", "checkpoint-original", "checkpoint-runestone", "fog-puff", "girder", "goal-cottage", "goal-factory", "goal-moonGate", "laser-receiver", "laser-source", "lava-cooled", "lava-hot", "outAppleTree", "outArch", "outBarrelPier", "outBeehive", "outBench", "outBikeRack", "outBin", "outBirch", "outBirdBath", "outBirdhouse", "outBollard", "outBramble", "outBranch", "outBrokenPillar", "outBrokenWall", "outBunting", "outBusShelter", "outBush", "outCampRing", "outCampTent", "outCanoe", "outCart", "outCoffeeKiosk", "outCypress", "outDrinkTable", "outFarmStall", "outFence", "outFenceGate", "outFern", "outFestivalBanner", "outFlowerKiosk", "outFlowers", "outFootbridge", "outFountain", "outFrostBirches", "outFrostHedge", "outFrostLog", "outFrostOak", "outFrostPineTall", "outFrostPines", "outFrostRocks", "outFrozenBasin", "outFruitCrates", "outGardenLantern", "outGardenSwing", "outGardenTools", "outGazebo", "outGreenhouse", "outHarvestBasket", "outHay", "outHedge", "outIcicles", "outIcyReeds", "outIronFence", "outIvy", "outJuniper", "outLamp", "outLampDouble", "outLampModern", "outLattice", "outLavender", "outLeaves", "outLilyPads", "outLog", "outLogPile", "outMailbox", "outMaple", "outMarketAwning", "outMushrooms", "outNoticeBoard", "outOak", "outObelisk", "outParasol", "outParkSeat", "outPicnic", "outPine", "outPlanter", "outPotStack", "outPumpkins", "outRaisedBed", "outRecycle", "outReeds", "outRiverBoulder", "outRiverDock", "outRock", "outRockStack", "outRopeCoil", "outRoseTrellis", "outRubble", "outSandbags", "outScarecrow", "outSkis", "outSled", "outSnowBench", "outSnowBridge", "outSnowDrifts", "outSnowFence", "outSnowLamp", "outSnowPlanter", "outSnowPost", "outSnowShovel", "outSnowStall", "outSnowWell", "outSnowbank", "outSnowman", "outStatue", "outStoneArch", "outStoneTrough", "outStones", "outStreetBarrier", "outStreetClock", "outStringLights", "outStump", "outSunflowers", "outTallGrass", "outTerrace", "outTicketBooth", "outTrafficCone", "outTrailMarker", "outWall", "outWateringCan", "outWaypost", "outWell", "outWheelbarrow", "outWillow", "outWoodCrates", "pendulum", "pendulum-mount", "rivetedBackdrop", "sign-bracket", "sign-hanging", "sign-post", "sign-wall", "spike-base", "spike-tooth", "thorn-vine", "tree-agave", "tree-cactus", "tree-christmas", "tree-fir", "tree-palm", "tree-sakura", "tree-sapling", "tree-sequoia", "tree-stump", "tree-willow"]);
const editorExistingPropArt={"outSnowFence": "vesnice-zasnezeny-plot", "outSnowBridge": "vesnice-drevena-lavka", "outSnowStall": "vesnice-trzni-stanek", "outSnowPost": "vesnice-rozcestnik"};

function editorPaintedPropKey(o){
  if(o.type==="backPanels"&&o.propMaterial==="rivetedSteel")return "rivetedBackdrop";
  if(o.type==="tree")return "tree-"+(o.treeKind||"oak");
  if(o.type==="hint")return "sign-"+(o.signStyle||"post");
  if(o.type==="checkpoint")return "checkpoint-"+(o.checkpointSkin||"original");
  if(o.type==="laser")return "laser-source";
  if(o.type==="spikes")return "spike-base";
  if(o.type==="weight")return "pendulum";
  if(o.type==="vine")return "thorn-vine";
  if(o.type==="lava")return "lava-hot";
  if(o.type==="fog")return "fog-puff";
  return o.type;
}

function editorHasPaintedProp(o){
  const kind=editorPaintedPropKey(o);
  const key=editorPaintedPropAliases[kind]||kind;
  return key==="backDoor"||Object.hasOwn(editorExistingPropArt,key)||editorPaintedPropFiles.has(key);
}

function editorPaintedPropImage(key){
  const alias=editorPaintedPropAliases[key];
  if(alias)key=alias;
  if(Object.hasOwn(editorExistingPropArt,key))return typeof editorTerrainSpriteImage==="function"?editorTerrainSpriteImage(editorExistingPropArt[key]):null;
  if(typeof Image!=="function")return null;
  if(key==="backDoor"&&typeof rewardView==="function")return rewardView({caseArt:"doorSingle"});
  if(!editorPaintedPropFiles.has(key))return null;
  if(!editorPaintedProps.has(key)){
    const image=new Image();
    image.decoding="async";
    image.src="/panacek-editor/assets/painted-props/"+key+".webp";
    editorPaintedProps.set(key,image);
  }
  return (typeof SceneArt!=="undefined"?SceneArt.watch(editorPaintedProps.get(key)):editorPaintedProps.get(key));
}

const editorHazardArtCache=new Map();
function editorHazardImage(o,key,setting){return null;
  if(typeof Image!=="function"||o.propArtwork==="original")return null;
  const skin=editorHazardSkin(o,setting);
  if(skin==="archive")return null;
  const id=skin+"-"+key;
  if(!editorHazardArtCache.has(id)){
    const image=new Image();image.decoding="async";image.src="/panacek-editor/assets/hazards-hd/"+id+".webp";
    editorHazardArtCache.set(id,image);
  }
  return (typeof SceneArt!=="undefined"?SceneArt.watch(editorHazardArtCache.get(id)):editorHazardArtCache.get(id));
}
function editorHazardArtReady(o,key){
  const image=editorHazardImage(o,key);
  return image?.naturalWidth?image:null;
}
function editorDrawHazardStrip(ctx,o,key,x,y,w,h){
  const image=editorHazardArtReady(o,key);
  if(!image||w<=0||h<=0)return false;
  const width=Math.max(2,h*image.naturalWidth/image.naturalHeight);
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
  const count=Math.max(1,Math.round(w/width)),step=w/count;
  for(let i=0;i<count;i++)ctx.drawImage(image,x+i*step,y,step+.1,h);
  ctx.restore();return true;
}
function editorDrawFlowingLava(ctx,o,time){
  const image=editorHazardArtReady(o,"lava-hot");
  if(!image)return false;
  ctx.save();ctx.beginPath();ctx.rect(0,0,o.w,o.h);ctx.clip();
  const tile=Math.max(80,o.h*image.naturalWidth/image.naturalHeight);
  // Mirror alternating tiles for seamless scrolling without stretching to level width.
  const shift=((time*18)%(tile*2)+tile*2)%(tile*2);
  for(let i=-1;i<Math.ceil((o.w+shift)/tile)+1;i++){
    const x=i*tile-shift;
    ctx.save();ctx.translate(x+(i%2!==0?tile:0),0);ctx.scale(i%2!==0?-1:1,1);
    ctx.drawImage(image,0,0,tile+.5,o.h);ctx.restore();
  }
  const glow=ctx.createLinearGradient(0,0,0,o.h);
  glow.addColorStop(0,"#ffcf6a55");glow.addColorStop(.21,"#ff641c12");glow.addColorStop(1,"#390c2077");
  ctx.fillStyle=glow;ctx.fillRect(0,0,o.w,o.h);
  // Rising bubbles with brief surface flashes, varied by location and time.
  for(let i=0;i<Math.min(96,Math.ceil(o.w/26));i++){
    const phase=(time*.52+i*.618)%1,x=(i*29+Math.sin(phase*5+i)*6)%o.w;
    const r=(1.6+i%3)*Math.min(1.7,o.h/48),y=o.h*(.92-phase*.85);
    ctx.globalAlpha=Math.sin(phase*Math.PI)*.68;
    ctx.fillStyle="#ffb63d";ctx.beginPath();ctx.ellipse(x,y,r,r*.65,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#fff1aa";ctx.beginPath();ctx.ellipse(x-r*.25,y-r*.2,r*.46,r*.25,0,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();return true;
}

function editorDrawPaintedProp(ctx,o,x=0,y=0,w=o.w,h=o.h,{fit=true,key=editorPaintedPropKey(o)}={}){
  if(o.propArtwork==="original")return false;
  const image=editorPaintedHazardTypes.has(o.type)&&key!=="lava-cooled"?editorHazardArtReady(o,key)||editorPaintedPropImage(key):editorPaintedPropImage(key);
  if(!image?.naturalWidth)return (typeof SceneArt!=="undefined"&&SceneArt.waiting(image));
  if(fit){
    const scale=Math.min(w/image.naturalWidth,h/image.naturalHeight);
    const width=image.naturalWidth*scale,height=image.naturalHeight*scale;
    ctx.drawImage(image,x+(w-width)/2,y+h-height,width,height);
  }else ctx.drawImage(image,x,y,w,h);
  return true;
}

const editorPaintedPropAliases={outPalm:"tree-palm",outCactus:"tree-cactus","tree-oak":"outOak","tree-spruce":"outPine","tree-birch":"outBirch"};
const editorPaintedGoalKeys={cottage:"goal-cottage",apartment:"doorSlide",factory:"goal-factory",
  arch:"doorCastle",greenhouse:"doorDouble",vault:"caseSafe",moonGate:"goal-moonGate"};
function editorPaintedGoalImage(goal){
  if(/^(winter|spring|summer|autumn)-(cottage|double|elevator|grille|technical|fairy)$/.test(goal.goalStyle)){
    const key="goal-"+goal.goalStyle;
    editorPaintedPropFiles.add(key);
    return editorPaintedPropImage(key);
  }
  const key=editorPaintedGoalKeys[goal.goalStyle];
  if(goal.propArtwork==="original"||!key)return null;
  return editorPaintedPropImage(key)||(typeof rewardView==="function"?rewardView({caseArt:key}):null);
}
