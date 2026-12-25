"use strict";

const editorGroundSlideDuration=.48;
const editorGroundSlideCooldown=.20;
const editorJumpGrace=.085;
const editorJumpBuffer=.105;

// Presentation only: cache a chosen locomotion pose for each actor and
// simulation instant, and record that exact choice in delayed-shadow history.
// This also avoids a second zone scan when rendering the same simulation step.
const editorPuppetFrameCache=new WeakMap();
function editorPuppetFrame(runtime,a){
  if(typeof EditorPuppetV82!=="undefined")EditorPuppetV82.prepareLevelMotions?.(runtime.level);
  const cached=editorPuppetFrameCache.get(a),signature=[runtime.time,a.x,a.y,a.vx,a.vy,a.grounded,a.crouch,a.climbing,a.motion,a.walkPhase,a.facing,a.landedAt,a.lavaFlinchAt,a.ropeClimb?.at,a.groundSlide?.until,a.crawlTerrain?.angle];
  if(cached?.runtime===runtime&&signature.every((v,i)=>v===cached.signature[i]))return cached.frame;
  const burnAge=runtime.time-(a.lavaFlinchAt??-100),flinch=burnAge>=0&&burnAge<.36;
  const waterZone=runtime.zoneAt(a,"water",32),water=Boolean(waterZone);
  const contact=a.grounded&&(runtime.zoneAt(a,"slime")?"slime":runtime.zoneAt(a,"mossGrip")?"moss":null);
  const motion=flinch?"burn":water&&!a.grounded?"swim":contact||a.motion;
  const puppetPose=typeof EditorPuppetV82!=="undefined"?EditorPuppetV82.selectPose(runtime,a,{motion,flinch,contact,water,swimSpeed:waterZone?.swimSpeed}):null;
  const frame={burnAge,flinch,water,contact,motion,puppetPose};editorPuppetFrameCache.set(a,{runtime,signature,frame});return frame;
}



function editorWeightGeometry(o,motion){
  const angle=Math.sin(editorSwingClock(o,motion)*2*Math.PI/o.period)*o.swing*Math.PI/180;
  const end=[o.w/2+Math.sin(angle)*(o.h-24),12+Math.cos(angle)*(o.h-24)];
  const size=editorWeightHead(o),top=-size.h*10/22;
  const head=[[-size.w/2,top],[size.w/2,top],[size.w/2,top+size.h],[-size.w/2,top+size.h]].map(([x,y])=>{
    const p=editorWorldPoint(o,end[0]+x*Math.cos(angle)+y*Math.sin(angle),end[1]-x*Math.sin(angle)+y*Math.cos(angle));
    return [p.x,p.y];
  });
  return {angle,end,head};
}
function editorWeightHits(o,fromMotion,toMotion,actor,previous,body){
  const from=editorWeightGeometry(o,fromMotion),to=editorWeightGeometry(o,toMotion);
  const maxAngularSpeed=Math.abs(o.swing)*Math.PI/180*2*Math.PI/Math.max(.05,o.period);
  const distance=maxAngularSpeed*Math.abs(toMotion-fromMotion)*Math.max(1,o.h-24+Math.hypot(editorWeightHead(o).w,editorWeightHead(o).h)/2)+Math.hypot(actor.x-previous.x,actor.y-previous.y);
  const steps=Math.max(1,Math.min(1024,Math.ceil(distance/5)));
  for(let i=0;i<=steps;i++){
    const t=i/steps,p={x:previous.x+(actor.x-previous.x)*t,y:previous.y+(actor.y-previous.y)*t,halfWidth:actor.halfWidth,bodyAngle:actor.bodyAngle};
    if(editorBlockContact(p,body,editorWeightGeometry(o,fromMotion+(toMotion-fromMotion)*t).head))return true;
  }
  return false;
}

const editorCrateMovingDecks=new Set(["moving","lift","bridge","rotating","dropBlock"]);
function editorCrateDeckContact(crate,deck){
  const body=editorObjectBounds(crate),surface=editorObjectBounds(deck);
  const left=Math.max(body.x,surface.x),right=Math.min(body.x+body.w,surface.x+surface.w);
  if(right-left<=.02)return null;
  let contact=null;
  // A corrected deck may be narrower than its artwork or have internal peaks.
  // Include its actual polygon vertices within the crate's support interval.
  const samples=[left,right];
  if(editorStudioNativeFunctionalEligible(deck)&&editorStudioFunctionalMode(deck)==="solid"){
    for(const polygon of editorBlockPolygons(deck))for(const [x] of polygon)if(x>left&&x<right)samples.push(x);
  }
  for(const x of samples){
    const edge=editorSurfaceEdge(deck,x);
    if(edge&&(!contact||edge.y<contact.y))contact={x,y:edge.y};
  }
  return contact;
}

function editorCooperativeCap(o,index,pressed){
  const count=o.type==="dual"?2:1;
  if(o.controlArt)return {left:(index+.03)*o.w/count,right:(index+.97)*o.w/count,top:pressed?.30*o.h:0};
  if(editorPropMaterial(o.type,o.propMaterial)){
    const width=o.w/count,inset=Math.min(width*.15,8);
    return {left:index*width+inset,right:(index+1)*width-inset,top:o.h*(pressed?.45:.06)};
  }
  const scale=Math.min(o.w/(60*count),o.h/18);
  const left=(o.w-60*count*scale)/2+(index*60+6)*scale;
  return {left,right:left+48*scale,top:o.h-18*scale+(pressed?5:0)*scale};
}

function editorCanFrameResult(o){
  return editorControllers.has(o.type)||editorUseControllers.has(o.type)||o.type==="keyGate"||
    Boolean(editorFireStyle(o)&&o.fireIgniters?.length);
}

function editorCameraArea(value,level){
  if(!value||![value.x,value.y,value.w,value.h].every(Number.isFinite))return null;
  const x=editorClamp(value.x,0,level.width),y=editorClamp(value.y,0,level.height);
  const endX=editorClamp(value.x+value.w,0,level.width),endY=editorClamp(value.y+value.h,0,level.height);
  return endX-x>=20&&endY-y>=20?{x,y,w:endX-x,h:endY-y}:null;
}

function editorFramePlayCamera(level,focus,width,height,scale,fallSpace=0,anchor=.72){
  if(focus.cameraMix>0){
    const xAnchor=.4+.1*focus.cameraMix;
    const yAnchor=anchor+(.5-anchor)*focus.cameraMix;
    return {scale,
      x:editorClamp(focus.x-width/scale*xAnchor,0,Math.max(0,level.width-width/scale)),
      y:editorClamp(focus.y-height/scale*yAnchor,0,Math.max(0,level.height-height/scale))};
  }
  let defaultTop=focus.y-height/scale*anchor;
  if(Number.isFinite(focus.actualY)){
    const visible=height/scale,body=(level.start?.h??80);
    // Only move the held camera if its true actor would leave the view.
    const bottom=focus.actualY-visible+12,top=focus.actualY-body-12;
    if(bottom<=top)defaultTop=editorClamp(defaultTop,bottom,top);
  }
  const overview=!fallSpace&&Array.isArray(level.cameraOverviews)&&level.cameraOverviews.find(view=>
    focus.x>view.from&&focus.x<view.to&&focus.y>=view.minFeetY&&focus.y<=view.maxFeetY&&
    view.right>view.left&&view.bottom>view.top
  );
  if(overview){
    const targetScale=Math.min(scale,width/(overview.right-overview.left),height/(overview.bottom-overview.top));
    const fade=editorClamp(Math.min(focus.x-overview.from,overview.to-focus.x)/48,0,1);
    const mix=fade*fade*(3-2*fade);
    const zoom=scale+(targetScale-scale)*mix;
    const targetX=(overview.left+overview.right-width/targetScale)/2;
    const targetY=(overview.top+overview.bottom-height/targetScale)/2;
    const x=focus.x-width/scale*.4;
    return {
      scale:zoom,
      x:editorClamp(x+(targetX-x)*mix,0,Math.max(0,level.width-width/zoom)),
      y:editorClamp(defaultTop+(targetY-defaultTop)*mix,0,Math.max(0,level.height-height/zoom))
    };
  }

  let amount=0,targetTop=defaultTop,targetScale=scale;
  if(!fallSpace){
    for(const zone of level.objects){
      if(!zone.enabled||zone.type!=="lava"||!zone.cameraLookDown)continue;
      const depth=zone.y-focus.y;
      if(depth<20||depth>340)continue;
      const sideDistance=Math.max(0,zone.x-focus.x,focus.x-zone.x-zone.w);
      const near=editorClamp((260-sideDistance)/135,0,1)*editorClamp((depth-20)/65,0,1);
      const weight=near*near*(3-2*near);
      if(weight<=amount)continue;
      amount=weight;
      targetScale=Math.min(scale,height/(depth+214));
      targetTop=Math.max(defaultTop,zone.y+82-height/targetScale);
    }
  }
  const zoom=scale+(targetScale-scale)*amount;
  const top=defaultTop+(targetTop-defaultTop)*amount;
  return {scale:zoom,
    x:editorClamp(focus.x-width/zoom*.4,0,Math.max(0,level.width-width/zoom)),
    y:editorClamp(top,0,Math.max(0,level.height+fallSpace-height/zoom))};
}

function editorCoveredSocket(level,states,object,time){
  if(object.type!=="cableInput"||!object.coverCrate)return false;
  const crate=level.objects.find(o=>o.id===object.coverCrate&&o.enabled&&o.type==="crate");
  return Boolean(crate&&!editorBlockGone(crate,states.get(crate.id),time));
}

function editorCablePort(object){
  const socket=paintedElectricSockets[object.controlSkin]?.[object.controlArt==="wire1"?"source":object.controlArt==="wire2"?"input":""];
  if(socket)return editorWorldPoint(object,object.w*socket[0]/100,object.h*socket[1]/100);
  return editorWorldPoint(object,object.w/2,object.h*(object.controlArt==="wire1"?.59:object.controlArt==="wire2"?.58:.43));
}

const editorThrowGravity=760;
const editorLifeCount=3;

function editorThrowPosition(shot,time){
  return {x:shot.x+shot.vx*time,y:shot.y+shot.vy*time+editorThrowGravity*time*time/2};
}

function drawEditorThrowStone(ctx,x,y,r,material){
  const {path}=propBrush(ctx);
  const points=[[x-r,y],[x-r*.63,y-r*.77],[x+r*.18,y-r],[x+r*.83,y-r*.47],[x+r,y+r*.39],[x+r*.35,y+r*.8],[x-r*.64,y+r*.67]];
  const palette=editorMaterialPalette(ctx,editorPropMaterial("throwStone",material));
  path(points,palette?.base??"#aab9cf");
  if(palette){
    ctx.save();editorOutlinePath(ctx,[points]);ctx.clip();
    editorFillAtlasMaterial(ctx,material,x-r,y-r,x+r,y+r);
    path([[x-r,y],[x+r*.32,y+r*.12],[x+r*.83,y-r*.47]],palette.light,Math.max(1,r*.14));
    ctx.restore();
  }else path([[x-r,y],[x+r*.32,y+r*.12],...points.slice(3)],"#657991");
}

const editorPressedPlateTops={
  basalt:.31,birch:.35,brick:.35,carbon:.43,ceramic:.35,cobblestone:.38,concrete:.48,copper:.41,
  cork:.35,crackedSandstone:.37,crystal:.37,diamondPlate:.38,glass:.34,ice:.52,lava:.35,metal:.40,
  moss:.32,plastic:.42,rubber:.38,rust:.38,sand:.35,snow:.42,soil:.38,walnut:.38,wood:.40
};

function editorEnemyState(o){
  return {x:o.x+o.w/2,y:o.y+o.h,vy:0,dir:o.enemyDirection==="left"?-1:1,grounded:false,
    stride:0,phase:"walk",age:0,readyAt:0,hopAt:null,deadAt:null};
}
function editorEnemyBox(o,e){
  const half=o.w*(e.phase==="roll"?.32:.39);
  return {left:e.x-half,right:e.x+half,top:e.y-o.h*.90,bottom:e.y};
}
function editorEnemyFloor(terrain,x,from,to){
  let floor=Infinity;
  for(const {polygon} of terrain){
    for(let i=0;i<polygon.length;i++){
      const [ax,ay]=polygon[i],[bx,by]=polygon[(i+1)%polygon.length];
      if(ax===bx||x<Math.min(ax,bx)||x>Math.max(ax,bx))continue;
      const y=ay+(by-ay)*(x-ax)/(bx-ax);
      if(y>=from-.1&&y<=to&&y<floor)floor=y;
    }
  }
  return floor;
}
function editorEnemyRay(terrain,x,y,dir,range){
  for(let distance=0;distance<=range;distance+=3){
    if(terrain.some(piece=>piece.o.type!=="oneWay"&&insidePolygon({x:x+dir*distance,y},piece.polygon)))return distance;
  }
  return range;
}
function editorEnemyHit(runtime,o,method){
  const e=runtime.states.get(o.id)?.enemy;
  if(!e||e.deadAt!==null||!o.enabled||!o.enemyDefeats.includes(method))return false;
  e.deadAt=runtime.time;
  e.defeat=method;
  runtime.notice=editorEnemyKinds[o.type].label+" zneškodněn.";
  return true;
}
function editorEnemyAt(runtime,point){
  return runtime.enemies.find(o=>{
    const e=runtime.states.get(o.id).enemy;
    if(e.deadAt!==null)return false;
    const b=editorEnemyBox(o,e);
    return point.x>=b.left&&point.x<=b.right&&point.y>=b.top&&point.y<=b.bottom;
  });
}
function editorEnemyCrush(runtime,from,to){
  if(!runtime.enemies.length)return;
  const before=editorObjectBounds(from),after=editorObjectBounds(to);
  if(after.y+after.h<=before.y+before.h)return;
  for(const o of runtime.enemies){
    const e=runtime.states.get(o.id).enemy,b=editorEnemyBox(o,e);
    if(before.y+before.h<=b.top+2&&after.y+after.h>=b.top&&after.x<b.right&&after.x+after.w>b.left)
      editorEnemyHit(runtime,o,"crush");
  }
}
function advanceEditorEnemies(runtime,dt){
  if(!runtime.enemies.length)return;
  const terrain=runtime.solids(false),hero=runtime.actors[0];
  const obstacle=point=>terrain.some(piece=>piece.o.type!=="oneWay"&&insidePolygon(point,piece.polygon));
  for(const shot of runtime.enemyShots){
    const dx=shot.vx*dt,dy=shot.vy*dt;
    const samples=Math.max(1,Math.ceil(Math.hypot(dx,dy)/3));
    for(let i=0;i<samples&&!shot.spent;i++){
      shot.x+=dx/samples;shot.y+=dy/samples;
      if(obstacle(shot))shot.spent=true;
      else if(!runtime.testInvulnerable&&runtime.controlled===0&&runtime.time>=runtime.protectedUntil&&editorEnemyTouchesHero(runtime,hero,{
        left:shot.x-7,right:shot.x+7,top:shot.y-7,bottom:shot.y+7
      })){
        shot.spent=true;runtime.die("Zasáhlo tě Mrštičovo semeno.","impact",hero);return;
      }
    }
    shot.vy+=480*dt;
    shot.life-=dt;
  }
  runtime.enemyShots=runtime.enemyShots.filter(shot=>!shot.spent&&shot.life>0);

  for(const o of runtime.enemies){
    const e=runtime.states.get(o.id).enemy;
    if(e.deadAt!==null)continue;
    e.previousY=e.y;
    e.age+=dt*o.enemyAttackSpeed;
    const dx=hero.x-e.x,dy=hero.y-e.y;
    const center=o.x+o.w/2,startDir=o.enemyDirection==="left"?-1:1;
    const limit=editorClamp(center+startDir*o.enemyPatrol,o.w/2,runtime.level.width-o.w/2);
    const finish=()=>{
      e.phase="walk";e.age=0;e.readyAt=runtime.time+o.enemyAttackDelay;e.flame=0;e.impact=0;
    };
    if(e.phase==="walk"&&o.enemyAttack&&e.grounded&&runtime.time>=e.readyAt&&
      Math.abs(dx)<=o.enemyAttackRange&&Math.abs(dy)<o.h+55&&
      editorEnemyRay(terrain,e.x,e.y-o.h*.55,Math.sign(dx)||e.dir,Math.abs(dx))>=Math.abs(dx)){
      e.dir=Math.sign(dx)||e.dir;e.phase="windup";e.age=0;
    }
    if(e.phase==="windup"&&e.age>=.38){
      e.age=0;e.attackX=e.x;
      if(o.type==="enemyEmber")e.phase="fire";
      if(o.type==="enemyThrower"){
        e.phase="throw";
        const x=e.x+e.dir*o.w*.24,y=e.y-o.h*.59;
        const vx=e.dir*290*o.enemyAttackSpeed,flight=editorClamp(Math.abs(hero.x-x)/Math.abs(vx),.12,2.5);
        runtime.enemyShots.push({x,y,vx,hazardSkin:editorHazardSkin(o,runtime.level.setting),vy:(hero.y-34-y)/flight-240*flight,life:flight+.22});
      }
      if(o.type==="enemyRoller")e.phase="roll";
      if(o.type==="enemySpring"){e.phase="leap";e.vy=-410;e.grounded=false;}
    }
    if(e.phase==="fire"){
      e.flame=editorEnemyRay(terrain,e.x,e.y-o.h*.58,e.dir,o.enemyAttackRange);
      if(e.age>.52)finish();
    }
    if(e.phase==="throw"&&e.age>.32)finish();
    if(e.phase==="impact"&&e.age>.34)finish();
    let speed=e.phase==="roll"?Math.max(145,o.enemySpeed*3)*o.enemyAttackSpeed:
      e.phase==="leap"?Math.max(85,o.enemySpeed*2)*o.enemyAttackSpeed:
      e.phase==="walk"&&o.enemyPatrol?o.enemySpeed:0;
    if(e.phase==="walk"&&speed&&e.grounded){
      const look=e.x+e.dir*Math.max(3,speed*dt);
      const left=Math.min(center,limit),right=Math.max(center,limit);
      if(look<left-.01)e.dir=1;
      else if(look>right+.01)e.dir=-1;
      else if(!Number.isFinite(editorEnemyFloor(terrain,look,e.y-13,e.y+19)))e.dir*=-1;
    }
    if(e.phase==="roll"||e.phase==="leap"){
      speed=Math.min(speed,Math.max(0,o.enemyAttackRange-Math.abs(e.x-e.attackX))/dt);
      if(e.phase==="roll"&&speed===0)finish();
    }
    const nx=editorClamp(e.x+e.dir*speed*dt,o.w*.35,runtime.level.width-o.w*.35);
    const wall=obstacle({x:nx+e.dir*o.w*.32,y:e.y-o.h*.5});
    if(speed&&!wall){
      e.stride+=Math.abs(nx-e.x)*.12;e.x=nx;
    }else if(speed&&wall){
      if(e.phase==="roll")finish();
      if(e.phase==="walk")e.dir*=-1;
    }
    if(o.enemyHop>0&&e.phase==="walk"&&e.grounded){
      e.hopAt??=runtime.time+o.enemyHop;
      if(runtime.time>=e.hopAt){
        e.vy=o.type==="enemySpring"?-330:-245;e.grounded=false;e.hopAt=runtime.time+o.enemyHop;
      }
    }
    e.vy=Math.min(720,e.vy+990*dt);
    const nextY=e.y+e.vy*dt;
    const floor=e.vy>=0?editorEnemyFloor(terrain,e.x,e.y-(e.grounded?14:0),nextY+(e.grounded?13:0)):Infinity;
    e.grounded=Number.isFinite(floor);
    if(e.grounded){
      e.y=floor;e.vy=0;
      if(e.phase==="leap"){
        e.phase="impact";e.age=0;
        e.impact=Math.min(62,o.enemyAttackRange*.42);
      }
    }else e.y=nextY;
    if(e.y>runtime.level.height+o.h){
      e.deadAt=runtime.time-2;
    }
  }
}
function editorEnemyTouchesHero(runtime,hero,b){
  const height=(hero.crouch?40:64)*runtime.level.start.h/80;
  return hero.x+hero.halfWidth>b.left&&hero.x-hero.halfWidth<b.right&&hero.y>b.top&&hero.y-height<b.bottom;
}
function checkEditorEnemyContact(runtime,hero,previousY,downward){
  if(runtime.controlled!==0)return false;
  for(const o of runtime.enemies){
    const e=runtime.states.get(o.id).enemy;
    if(e.deadAt!==null)continue;
    const b=editorEnemyBox(o,e);
    const above=previousY<=(e.previousY??e.y)-o.h*.9+4;
    if(downward&&above&&hero.y>=b.top&&hero.x+hero.halfWidth>b.left&&hero.x-hero.halfWidth<b.right&&
      editorEnemyHit(runtime,o,"stomp")){
      hero.y=b.top;hero.renderY=b.top;hero.vy=-285;hero.grounded=false;runtime.surface=null;continue;
    }
    if(runtime.testInvulnerable||runtime.time<runtime.protectedUntil)continue;
    const mouth=e.x+e.dir*o.w*.30,end=e.x+e.dir*(e.flame||0),fireY=e.y-o.h*.58;
    const fire=e.phase==="fire"&&Math.abs(end-e.x)>o.w*.30&&editorEnemyTouchesHero(runtime,hero,
      {left:Math.min(mouth,end),right:Math.max(mouth,end),top:fireY-10,bottom:fireY+10});
    const impact=e.phase==="impact"&&hero.y>=e.y-13&&editorEnemyTouchesHero(runtime,hero,
      {left:e.x-e.impact,right:e.x+e.impact,top:e.y-14,bottom:e.y+5});
    if(fire||impact||editorEnemyTouchesHero(runtime,hero,b)){
      const message=fire?"Zasáhl tě Žhavíkův plamen.":impact?"Srazilo tě Pružiníkovo dupnutí.":"Zasáhl tě "+editorEnemyKinds[o.type].label+".";
      runtime.die(message,"impact",hero);return true;
    }
  }
  return false;
}

// A jump-through platform catches feet crossing its upper edge on the way down.
function editorJumpThroughContact(actor,previousFeet,polygon,offsetY=0){
  if(actor.vy<0)return null;
  let top=Infinity;
  for(let i=0;i<polygon.length;i++){
    const [x,y]=polygon[i],[right,bottom]=polygon[(i+1)%polygon.length];
    const width=right-x;
    if(width<=.001||actor.x+actor.halfWidth<=x||actor.x-actor.halfWidth>=right)continue;
    const slope=(bottom-y)/width;
    const at=editorClamp(actor.x-(actor.crouch?0:Math.sign(slope)*actor.halfWidth),x,right);
    const edge=y+(at-x)*slope+offsetY;
    if(previousFeet<=edge+.5&&actor.y>=edge)top=Math.min(top,edge);
  }
  return Number.isFinite(top)?{x:0,y:top-actor.y,nx:0,ny:-1}:null;
}
// Use the complete foot span and sample the surface at BOTH horizontal
// positions. This prevents a one-way ramp treating uphill travel as entry
// from below, and retains downhill support without snapping up from below.
// Actor support only. Never feed walk lines into the visual mask, picking,
// crate physics or the artwork polygon used for lighting.
function editorWalkPathPoints(o){
  if(!editorValidWalkPath(o.walkPath))return null;
  const points=[];
  for(const p of o.walkPath){
    const world=editorWorldPoint(o,p.x*o.w,p.y*o.h);
    points.push([world.x,world.y]);
  }
  return points;
}
function editorWalkPathDecks(points){
  // The landing solver reads left-to-right edges. A rotated path can fold
  // back over itself, so split it at each change of horizontal direction.
  const decks=[];
  let run=[],direction=0;
  function flush(){
    if(run.length<2)return;
    if(direction<0)run.reverse();
    decks.push([...run,...run.slice().reverse().map(([x,y])=>[x,y+1])]);
  }
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b[0]-a[0],sign=Math.abs(dx)<.001?0:Math.sign(dx);
    if(sign!==direction){flush();run=[a];direction=sign;}
    if(sign)run.push(b);
  }
  flush();
  return decks;
}

function editorWalkableTopHeight(actor,x,polygon){
  let top=Infinity;
  for(let i=0;i<polygon.length;i++){
    const [left,y]=polygon[i],[right,bottom]=polygon[(i+1)%polygon.length];
    const width=right-left;
    if(width<=.001||x+actor.halfWidth<=left||x-actor.halfWidth>=right)continue;
    const slope=(bottom-y)/width;
    const at=editorClamp(x-(actor.crouch?0:Math.sign(slope)*actor.halfWidth),left,right);
    top=Math.min(top,y+(at-left)*slope);
  }
  return top;
}
function editorWalkableTopContact(actor,previousFeet,previousX,polygon,grounded,priorSurface,source){
  if(actor.vy<0)return null;
  const before=editorWalkableTopHeight(actor,previousX,polygon);
  const next=editorWalkableTopHeight(actor,actor.x,polygon);
  if(!Number.isFinite(next))return null;
  // A separate upper route can only be acquired airborne, or by continuing
  // from another upper route. An overlapping lower floor is never a ramp up.
  if(source.topLandingOnly&&!Array.isArray(source.walkPath)&&grounded&&priorSurface&&priorSurface.id!==source.id&&!priorSurface.topLandingOnly&&
    !editorPaintedBridgeProfile(source))return null;
  if(previousFeet>(Number.isFinite(before)?before:next)+.5)return null;
  const follows=grounded&&Number.isFinite(before)&&Math.abs(previousFeet-before)<=.75&&
    next-previousFeet<=Math.max(3,Math.abs(actor.x-previousX)*3+2);
  return actor.y>=next||follows?{x:0,y:next-actor.y,nx:0,ny:-1}:null;
}


// Recover only unambiguous snapped joints in the play copy. Keep explicit
// links, deliberate gaps, disabled parts and splitter settings intact.
function recoverPipeJoints(level){
  const all=new Map(level.objects.map(o=>[o.id,o]));
  const used=new Set(level.objects.flatMap(o=>pipePorts(o).map(k=>o[k])));
  const free=level.objects.filter(o=>o.enabled&&pipeKind(o)&&!used.has(o.id));
  const candidates=new Map();
  for(const src of level.objects){
    if(!src.enabled||!(pipeFeed(src)||pipeKind(src))||pipeKind(src)==="end"||all.has(src.pipeTarget))continue;
    const matches=free.filter(dst=>{
      if(src===dst)return false;
      const a=pipeSeat(src,"pipeTarget",dst),b=pipeIn(dst);
      const dot=a.u.x*a.v.x+a.u.y*a.v.y;
      return dot>=-.01&&Math.hypot(a.x-b.x,a.y-b.y)<=pipeJointTolerance;
    });
    if(matches.length!==1)continue;
    const dst=matches[0];
    candidates.set(dst,candidates.has(dst)?null:src);
  }
  for(const [dst,src] of candidates){
    if(!src)continue;
    const seen=new Set([src]);
    let node=dst;
    while(node&&pipeKind(node)&&!seen.has(node)){
      seen.add(node);node=all.get(node.pipeTarget);
    }
    if(!node||!seen.has(node))src.pipeTarget=dst.id;
  }
}
// Runtime definitions are cloned on start and replaced by resumeAfterEdit.
// Index only immutable types; enabled, geometry, surfaces and state are read
// live. Keep original order (including water tanks mixed with water zones).
const editorRuntimeTypeIndex=new WeakMap();
const editorSolidCandidateTypes=new Set(["block","crumble","crate","chest","metalWeight","massScale","snowGlobe","oneWay","bell","magnet","lava","tree","switch","shadowSwitch","dual","water","waterTank","moving","lift","bridge","echo","spring","gate","keyGate","shadowGate","rotating","dropBlock"]);
const editorNoZoneCandidates=Object.freeze([]);
const editorActorContactTypes=new Set(["hint","shadowModePad","rope","checkpoint","beacon","vine","laser","spikes","fog","boulder","weight"]);
function editorRuntimeCandidates(runtime){
  const level=runtime.level,old=editorRuntimeTypeIndex.get(runtime);
  if(old&&old.blocks===level.blocks&&old.objects===level.objects&&old.blockCount===level.blocks.length&&old.objectCount===level.objects.length)return old;
  const zones=new Map(),solids=[...level.blocks];
  const add=(type,o)=>{let list=zones.get(type);if(!list)zones.set(type,list=[]);list.push(o);};
  for(const o of level.objects){
    add(o.type,o);if(o.type==="waterTank")add("water",o);
    if(editorSolidCandidateTypes.has(o.type)||editorCarryLoose(level,o))solids.push(o);
  }
  const walkPaths=[...level.blocks,...level.objects].filter(o=>Array.isArray(o.walkPath));
  const index={walkPaths,blocks:level.blocks,objects:level.objects,blockCount:level.blocks.length,objectCount:level.objects.length,zones,solids};
  editorRuntimeTypeIndex.set(runtime,index);return index;
}

class EditorLevelRuntime {
  constructor(level,testStart=null) {
    this.actorPassages=new WeakMap();
    this.level=editorClone(level);
    recoverPipeJoints(this.level);
    this.level.blocks=this.level.blocks.map(o=>editorStyledObject(o,level));this.level.objects=this.level.objects.map(o=>editorStyledObject(o,level));
    editorSyncCoatings(this.level);
    // Runtime-only compatibility alias for the canonical crateJourney animation.
    // The saved definition and native bell's portable property remain untouched.
    for(const o of [...this.level.objects,...this.level.blocks])if(o.carryEnabled!==undefined)o.carryableCrate=editorCarryLoose(this.level,o);

    const start={...level.start,...testStart};
    this.time=0;this.deaths=0;this.protectedUntil=0;this.goalMissing=0;this.actor={...start,vy:0,facing:1,grounded:false,crouch:false};
    this.actor.halfWidth=12*level.start.w/40;
    this.spawn={...start,halfWidth:this.actor.halfWidth};this.won=false;this.goalOpening=null;this.notice="Dojdi do cíle. E používá tlačítka a páky.";
    this.states=new Map([...level.blocks,...level.objects].map(o=>[o.id,{
      value:0,pressed:false,toggled:false,brokenAt:null,usedAt:-100,motion:0,collectedAt:null,active:false,sink:0,hits:0,hitAt:-100,breakDelay:null
    }]));
    for(const o of this.level.objects){
      const state=this.states.get(o.id);
      if(o.type==="dropBlock")state.dropTimingSeed=Math.random();
      if(o.type==="waterTap")state.toggled=o.tapStartsOpen;
      if(o.type==="waterTank"){state.fill=o.initialFill;state.heat=o.initialFill>0&&o.waterTemperature==="warm"?1:0;state.warm=state.heat===1;}
    }
    this.enemies=this.level.objects.filter(o=>o.enabled&&editorEnemyKinds[o.type]);
    for(const o of this.enemies)this.states.get(o.id).enemy=editorEnemyState(o);
    const stepMembers=new Set((this.level.groups||[]).filter(group=>group.breakOnStep).flatMap(group=>group.members));
    this.stepCollapseObjects=this.level.objects.filter(o=>o.enabled&&(editorCollapsesOnStep(o)||stepMembers.has(o.id)));
    this.enemyShots=[];
    this.burns=0;this.breath=0;this.breathLimit=0;this.elementNotice=null;
    this.signals=new Map();this.history=[];this.echo=null;this.events=[];this.eventIndex=0;
    this.controlled=0;this.switchedAt=0;this.shadowAnchored=false;this.actors=[this.actor,editorInitialCompanion(this.actor,this.level)];
    this.wandReveals=new Map();this.wandReadyAt=0;this.wandWave=null;
    this.action=null;this.tools=new Set();this.collected=new Set();this.pickupCards=[];this.spentPower=new Set();this.cable=null;this.surface=null;this.shot=null;
  }
  resumeAfterEdit(level,original,testStart) {
    const next=new EditorLevelRuntime(level,testStart);
    const previousObjects=new Map([...this.level.blocks,...this.level.objects].map(o=>[o.id,o]));
    const retained=new Map([...next.level.blocks,...next.level.objects].filter(o=>o.enabled&&previousObjects.get(o.id)?.type===o.type).map(o=>[o.id,o]));
    Object.assign(next,{time:this.time,deaths:this.deaths,protectedUntil:this.protectedUntil,burns:this.burns,breath:this.breath,breathLimit:this.breathLimit,elementNotice:this.elementNotice,switchedAt:this.switchedAt,spawn:{...this.spawn,halfWidth:next.actor.halfWidth}});
    if(this.elementDeath)next.elementDeath=editorClone(this.elementDeath);
    for(const id of retained.keys()){
      if(!this.states.get(id))continue;
      const state=editorClone(this.states.get(id)),old=previousObjects.get(id),changed=retained.get(id);
      if(state.enemy&&(old.x!==changed.x||old.y!==changed.y||old.enemyDirection!==changed.enemyDirection))
        state.enemy=editorEnemyState(changed);
      if(state.carrier!=null&&editorCarryEnabled(old)){
        const safe=state.crateSafe;state.carrier=null;state.offsetX=safe?safe.x-changed.x:0;state.offsetY=safe?safe.y-changed.y:0;if(state.released){state.itemX=changed.x;state.itemY=changed.y;state.carryPlaced=true;state.falling=false;}
        delete state.crateSafe;delete state.crateLiftAt;delete state.crateLiftFrom;
      }
      next.states.set(id,state);
      if(state.stepCollapsed&&changed.type!=="block")changed.enabled=false;
    }
    next.enemies=next.enemies.filter(o=>o.enabled);
    const retainIds=ids=>new Set([...ids].filter(id=>retained.has(id)));
    next.collected=retainIds(this.collected);
    next.pickupCards=this.pickupCards.filter(card=>next.collected.has(card.id));
    next.spentPower=retainIds(this.spentPower);
    next.tools=new Set([...next.collected].map(id=>retained.get(id).type).filter(type=>editorTools.has(type)));
    next.signals=new Map([...this.signals].filter(([id])=>retained.has(id)));
    const oldDefinitions=new Map(original.objects.map(o=>[o.id,JSON.stringify(o)]));
    const newDefinitions=new Map(level.objects.map(o=>[o.id,JSON.stringify(o)]));
    const validCable=c=>[c.source,c.item,c.cableInputId].filter(Boolean).every(id=>
      retained.has(id)&&oldDefinitions.get(id)===newDefinitions.get(id));
    for(const o of next.level.objects){
      const state=next.states.get(o.id);
      if(o.type==="keyGate"&&state.unlockedWith){
        const key=retained.get(state.unlockedWith);
        if(!key||!next.collected.has(key.id)||!editorKeyFitsGate(key,o)){
          delete state.unlockedWith;state.active=false;state.value=0;
        }
      }
      if(!state.cableLink)continue;
      if(!validCable(state.cableLink)||oldDefinitions.get(o.id)!==newDefinitions.get(o.id)){
        next.spentPower.delete(state.cableLink.item);
        delete state.cableLink;state.toggled=false;next.signals.delete(o.id);
      }
    }
    for(const state of next.states.values()){
      state.cableOccupied=false;
    }
    for(const state of next.states.values())if(state.cableLink)next.states.get(state.cableLink.source).cableOccupied=true;
    const actorsCompatible=["shadow","shadowFollow","shadowAnchor","companionMode"].every(key=>original[key]===level[key]);
    if(actorsCompatible){
      next.level.companionMode=this.level.companionMode;
      if(original.shadowDelay===level.shadowDelay)next.level.shadowDelay=this.level.shadowDelay;
      next.controlled=next.level.shadow&&next.level.companionMode==="switch"?this.controlled:0;
      next.history=this.history;
      next.shadowAnchored=this.shadowAnchored;
      next.events=this.events.filter(e=>retained.has(e.id));
      next.eventIndex=this.events.slice(0,this.eventIndex).filter(e=>retained.has(e.id)).length;
    }
    if(this.cable&&validCable(this.cable)&&(actorsCompatible||this.cable.carrier===0)){
      next.cable={...this.cable};
      next.states.get(next.cable.source).cableOccupied=true;
    }
    const place=(actor,forShadow=false)=>{
      const solids=next.actorSolids(next.solids(forShadow)).filter(piece=>piece.o.type!=="oneWay"&&(!piece.o.brushStroke||piece.o.brushCollision==="block")&&!(piece.o.passBelow&&piece.o.passFromLeft&&piece.o.passFromRight));
      const height=(actor.crouch?40:64)*level.start.h/80;
      const valid=({x,y})=>x>=actor.halfWidth&&x<=level.width-actor.halfWidth&&y>=0&&y<=level.height&&
        !solids.some(({polygon})=>editorBlockContact({...actor,x,y},height,polygon));
      if(valid(actor))return true;
      const x=editorClamp(actor.x,actor.halfWidth,level.width-actor.halfWidth),y=editorClamp(actor.y,0,level.height);
      const points=[{x,y}];
      for(let d=10;d<=160;d+=10)points.push({x,y:y-d},{x:x-d,y},{x:x+d,y},{x,y:y+d});
      const safe=points.find(valid);
      if(!safe)return false;
      Object.assign(actor,safe,{renderY:safe.y,vx:0,vy:0,grounded:false});
      return true;
    };
    next.actors=next.actors.map((fallback,i)=>{
      const actor={...(i===0||actorsCompatible?this.actors[i]:fallback),halfWidth:next.actor.halfWidth,surface:null,pose:null};
      return place(actor,i===1)?actor:null;
    });
    next.actor=next.actors[next.controlled];
    if(!next.actor||!next.actors[0])return null;
    if(!next.actors[1])next.actors[1]={...next.actors[0],surface:null,grounded:false};
    if(!place(next.spawn))next.spawn={...(testStart||level.start),halfWidth:next.actor.halfWidth};
    next.echo=null;
    next.notice="Pokračuješ v rozehraném testu.";
    return next;
  }
  teleportForTest(point){
    const held=this.carriedCrate();if(held)this.releaseCarriedCrate(held,this.states.get(held.id).crateSafe);
    this.releaseCable();
    const position=editorTestPosition(this.level,point);
    Object.assign(this.actor,position,{vx:0,vy:0,renderY:position.y,cameraFollowY:position.y,stairCameraY:null,stairWalkUntil:null,grounded:false,crouch:false,climbing:false,ladderExitId:null,iceSurface:null,iceMomentum:false});
    this.spawn={...position,halfWidth:this.actor.halfWidth};this.surface=null;this.action=null;this.shadowAnchored=false;
    this.history=[];this.echo=null;this.events=[];this.eventIndex=0;this.won=false;this.goalOpening=null;
    this.notice="Zkušební pozice změněna. Uložený start zůstává stejný.";
    return position;
  }
  switchCharacter(forceMain=false) {
    if(this.level.companionMode!=="switch"||!this.level.shadow||this.won)return;
    if(forceMain&&this.controlled===0)return;
    const held=this.carriedCrate();if(held)this.releaseCarriedCrate(held,this.states.get(held.id).crateSafe);
    if(this.level.shadowFollow)this.history=[];
    this.actor.surface=this.surface;this.actor.pose=this.cablePose();this.actor.direction=0;
    this.actors[this.controlled]=this.actor;
    this.controlled=forceMain?0:1-this.controlled;
    this.interactionNotice=null;this.accessFeedback=null;
    this.actor=this.actors[this.controlled];this.actor.vx=0;
    this.surface=this.actor.surface||null;this.action=null;this.switchedAt=this.time;
    this.notice="Q přepne postavu. E používá tlačítka a páky.";
  }
  get canAnchorShadow(){
    const {shadow,companionMode,shadowFollow,shadowAnchor}=this.level;
    return shadow&&companionMode==="switch"&&shadowFollow&&shadowAnchor;
  }
  toggleShadowAnchor(){
    if(!this.canAnchorShadow||this.won||this.lost||this.elementDeath)return;
    const shadow=this.actors[1];
    if(!this.shadowAnchored&&!shadow.grounded){
      this.notice="Stín můžeš ukotvit, až bude stát na zemi.";
    }else if(this.shadowAnchored){
      this.shadowAnchored=false;
      this.notice="Stín zase následuje panáčka.";
    }else{
      if(this.controlled===1)this.switchCharacter(true);
      this.shadowAnchored=true;
      Object.assign(shadow,{vx:0,vy:0,direction:0,motion:shadow.climbing?"climb":"walk"});
      this.notice="Stín je ukotvený. T ho přivolá.";
    }
    this.interactionNotice={text:this.notice,until:this.time+2.5};
  }
  lastCollectedOfType(type){
    let held=null;
    for(const item of this.level.objects){
      if(item.type!==type||!this.collected.has(item.id))continue;
      if(!held||this.states.get(item.id).collectedAt>=this.states.get(held.id).collectedAt)held=item;
    }
    return held;
  }
  startWand(){
    const wand=this.lastCollectedOfType("magicWand");
    if(!wand||this.action||this.time<this.wandReadyAt||this.cable||this.actor.crouch||this.actor.climbing)return;
    const [range,duration,cooldown]=editorWandFields.map(spec=>editorWandValue(wand,spec));
    this.action={kind:"wand",toolArt:wand.toolArt,toolId:wand.id,start:this.time,applied:false,range,duration};
    this.wandReadyAt=this.time+cooldown;
  }
  castWand(action){
    const origin={x:this.actor.x,y:this.actor.y-38*this.level.start.h/80};
    this.wandWave={...origin,range:action.range,start:this.time};
    const markers=["start","goal"].map(id=>({...this.level[id],id}));
    for(const source of [...this.level.blocks,...this.level.objects,...markers]){
      if(source.wandHidden!==true||source.enabled===false)continue;
      const marker=source.id==="start"||source.id==="goal";
      const shape=marker?editorMarkerRect(source):this.states.get(source.id)?.hosePose??this.objectAt(source);
      if(!editorPointInBlock(origin,shape)&&(editorNearestBlockPoint(shape,origin)?.distance??Infinity)>action.range)continue;
      const previous=this.wandReveals.get(source.id);
      this.wandReveals.set(source.id,{start:previous?.until>this.time?previous.start:this.time,until:this.time+action.duration});
    }
  }
  wandOpacity(object){
    const reveal=this.wandReveals.get(object.id);
    if(!reveal)return 0;
    return editorClamp(Math.min((this.time-reveal.start)/.18,(reveal.until-this.time)/.28),0,1);
  }
  elementOpacity(object,groupOpacities){
    return editorVisibilityOpacity(object,groupOpacities,this.wandOpacity(object));
  }
  startThrow(){
    if(this.action||this.shot||this.controlled===1||this.cable||this.actor.crouch||this.actor.climbing)return;
    const stone=this.lastCollectedOfType("throwStone");
    if(!stone){
      this.notice="Nejdřív seber kamínek na házení.";return;
    }
    const actor=this.actor;
    const origin={x:actor.x,y:actor.y-38*this.level.start.h/80};
    const targets=this.solids(false).map(piece=>piece.o).filter(o=>!o.breakOnSignal&&editorBreakInputs(o).includes("throwStone"))
      .map(o=>({point:editorWorldPoint(o,o.w/2,o.h/2),id:o.id}))
      .concat(this.enemies.filter(o=>o.enemyDefeats.includes("stone")).flatMap(o=>{
        const e=this.states.get(o.id).enemy;
        return e.deadAt===null?[{id:o.id,point:{x:e.x,y:e.y-o.h*.5}}]:[];
      }))
      .map(target=>({...target,distance:Math.hypot(target.point.x-origin.x,target.point.y-origin.y)}))
      .filter(({point,distance})=>distance<=390&&(point.x-origin.x)*actor.facing>=-36)
      .sort((a,b)=>a.distance-b.distance);
    this.action={kind:"throw",start:this.time,applied:false,point:targets[0]?.point,targetId:targets[0]?.id,toolArt:stone.toolArt,material:stone.propMaterial};
  }
  launchThrow(){
    const actor=this.actor,action=this.action;
    const origin=editorCableHand(actor,this.currentPose(),this.level.start);
    const target=action.point;
    const flight=target?editorClamp(Math.hypot(target.x-origin.x,target.y-origin.y)/430,.23,.9):0;
    this.shot={...origin,age:0,targetId:action.targetId,toolArt:action.toolArt,material:action.material,
      vx:target?(target.x-origin.x)/flight:actor.facing*385,
      vy:target?(target.y-origin.y)/flight-editorThrowGravity*flight/2:-315};
  }
  advanceThrow(dt){
    const shot=this.shot;
    if(!shot)return;
    const duration=Math.min(.03,dt),solid=this.solids(false);
    const steps=Math.max(1,Math.ceil(duration*(Math.abs(shot.vx)+Math.abs(shot.vy+editorThrowGravity*shot.age))/4));
    for(let i=1;i<=steps;i++){
      const point=editorThrowPosition(shot,shot.age+duration*i/steps);
      const hit=solid.find(({polygon})=>insidePolygon(point,polygon));
      const enemy=!hit&&editorEnemyAt(this,point);
      if(enemy){
        editorEnemyHit(this,enemy,"stone");
        this.throwImpact={...point,time:this.time};this.shot=null;return;
      }
      if(hit){
        const impact={x:point.x,y:point.y,time:this.time};
        this.throwImpact=impact;
        this.damageBlock(hit.source.id,"throw");
        this.shot=null;return;
      }
    }
    shot.age+=duration;
    const point=editorThrowPosition(shot,shot.age);
    if(shot.age>2||point.x<0||point.x>this.level.width||point.y>this.level.height+30)this.shot=null;
  }
  damageBlock(id,kind,fromShadow=false,tool=this.action?.tool){
    const o=[...this.level.blocks,...this.level.objects.filter(o=>o.doorArt||o.type==="crumble"||o.type==="snowGlobe"||o.type==="crate"||o.type==="tree")].find(b=>b.id===id),s=this.states.get(id);
    if(!o?.enabled||o.breakOnSignal||!s||s.brokenAt!==null||this.time-(s.hitAt??-100)<.2)return false;
    const methods=editorBreakInputs(o);
    if(kind==="jump"&&!methods.includes("jump"))return false;
    if(kind==="throw"&&(!methods.includes("throwStone")||Array.isArray(o.breakInputs)&&this.denyOperator(o,fromShadow)))return false;
    if(kind==="tool"&&!editorToolDamageAllowed(this,o,tool))return false;
    s.hits=(s.hits||0)+1;s.hitAt=this.time;
    const limit=editorClamp(Number(o.durability)||2,1,20);
    this.notice=(fromShadow?"Stín: ":"")+(o.name||"Blok")+" · zásah "+s.hits+" / "+limit;
    if(s.hits>=limit){
      const position=this.objectAt(o);
      this.releaseContents(position);
      s.brokenAt=this.time;s.breakDelay=0;
      if(o.type==="tree")s.fallDirection=(position.x+position.w/2>=this.actor.x?1:-1)*(o.flipX?-1:1);
      this.notice=(o.type==="tree"?"Pokáceno: ":"Rozbito: ")+(o.name|| (o.type==="tree"?editorTreeKind(o).label:"blok"));
    }
    return true;
  }
  showInteractionNotice(text){
    this.notice=text;
    this.interactionNotice={text,until:this.time+4};
  }
  rejectAccess(text){
    this.notice=text;
    this.accessFeedback={text,start:this.time,until:this.time+2.35};
  }
  denyOperator(o,shadow,quiet=false){
    if(editorOperatorAllows(o,shadow))return false;
    if(!quiet){
      this.soundDenied={id:o.id,time:this.time};
      if(o.operatorSilent!==true)this.showInteractionNotice(editorMachineAccessNotice(this,o));
    }
    return true;
  }
  keyForGate(gate){
    return this.level.objects.find(key=>this.collected.has(key.id)&&editorKeyFitsGate(key,gate));
  }
  useKeyGate(gate,contact=false){
    const state=this.states.get(gate.id);
    if(state.unlockedWith)return;
    const shadow=this.controlled===1;
    if(contact&&state.operatorContactAt===this.time)return;
    if(contact&&!editorOperatorAllows(gate,shadow)){
      const previous=state.operatorContactAt??-Infinity;
      state.operatorContactAt=this.time;
      this.denyOperator(gate,shadow,this.time-previous<=.1);
      return;
    }
    if(this.denyOperator(gate,shadow))return;
    const key=this.keyForGate(gate);
    if(key){
      state.unlockedWith=key.id;state.usedAt=this.time;
      if(typeof EditorPuppetV82!=="undefined")EditorPuppetV82.recordAccessContact?.(this,this.actor,gate,key);
      this.accessFeedback=null;
      this.showInteractionNotice("Brána odemčena.");
      return;
    }
    if(gate.doorArt&&(!contact||this.time-state.usedAt>.65))state.usedAt=this.time;
    const hasKey=this.level.objects.some(item=>item.type==="key"&&this.collected.has(item.id));
    if(!contact||hasKey&&!this.accessFeedback)this.rejectAccess(hasKey?"Tenhle klíč sem nepasuje.":"Nejdřív seber klíč.");
  }
  snowCover(o,point=editorSnowContactPoint(o)){
    return editorSnowCover(this.level,point,this.states,this.time,surface=>this.objectAt(surface));
  }
  snowBlocksUse(o){
    return o.snowMode==="blocked"&&Boolean(this.snowCover(this.objectAt(o)));
  }
  standingOnSnow(person,cover){
    const edge=person&&cover&&editorSurfaceEdge(cover,person.x);
    if(!edge)return false;
    const support=edge.y-(person.crouch?0:Math.abs(edge.slope)*(person.halfWidth||12));
    const sink=this.states.get(cover.id)?.sink||0;
    return person.y>=support-7&&person.y<=support+sink+8;
  }
  springUnderSnow(person){
    for(const source of this.level.objects){
      if(source.type!=="spring"||!source.enabled||source.snowMode==="blocked")continue;
      const o=this.objectAt(source),plate=editorSurfaceHostGeometry(o);
      const edge=editorSurfaceEdge(plate,person.x);
      if(!edge)continue;
      const cover=this.snowCover(o,{x:person.x,y:edge.y+.5});
      if(cover&&this.standingOnSnow(person,cover))return o;
    }
  }
  springFromGround(person){
    for(const source of this.level.objects){
      if(source.type!=="spring"||!source.enabled)continue;
      const o=this.objectAt(source),edge=editorSurfaceEdge(editorSurfaceHostGeometry(o),person.x);
      if(!edge||person.y<edge.y-1||person.y>o.y+o.h+2||this.snowCover(o))continue;
      return o;
    }
  }
  launchSpring(o,actor,cover){
    const percent=Number.isFinite(o.snowJumpHeight)?editorClamp(o.snowJumpHeight,1,100):50;
    actor.vy=-o.power*(cover?Math.sqrt(percent/100):1);
    actor.grounded=false;actor.springAt=this.time;actor.shortJumpPending=false;
    actor.jumpGroundAt=actor.jumpQueuedUntil=-Infinity;
    this.states.get(o.id).usedAt=this.time;this.surface=null;
  }
  matchRemaining(item){
    return Math.max(0,editorMatchCount(item)-(this.states.get(item.id)?.matchesUsed??0));
  }
  fireIgniter(candle){
    const allowed=candle.fireIgniters||[];
    return this.level.objects.find(item=>item.enabled&&item.type==="lighter"&&allowed.includes(item.type)&&
      this.collected.has(item.id)&&(!candle.fireIgniterId||candle.fireIgniterId===item.id))||
      this.level.objects.find(item=>item.enabled&&item.type==="matches"&&allowed.includes(item.type)&&
        this.collected.has(item.id)&&(!candle.fireIgniterId||candle.fireIgniterId===item.id)&&this.matchRemaining(item)>0);
  }
  firePoint(source){
    const pose=this.objectAt(source);
    return editorFirePoint(typeof editorLampPose==="function"?editorLampPose(pose,this):pose);
  }
  fireWick(candle){
    const source=this.objectAt(candle),o=typeof editorLampPose==="function"?editorLampPose(source,this):source,style=editorFireStyle(o);
    return editorWorldPoint(o,o.w*style.x/100,o.h*style.y/100);
  }
  canBlowFire(candle){
    const state=this.states.get(candle.id);
    return Boolean(editorFireStyle(candle)?.wax&&state?.active&&state.value>.04&&state.fireExtinguishedAt==null);
  }
  fireReach(candle,p){
    const sx=this.level.start.w/40,sy=this.level.start.h/80,dx=Math.abs(p.x-this.actor.x)/sx,dy=(p.y-this.actor.y)/sy;
    return dx<=70&&dy>=-105&&dy<=12&&Math.hypot(dx,dy+43)<=82;
  }
  canLightFire(candle){
    const state=this.states.get(candle.id);
    return editorFireStyle(candle)&&!state.active&&!state.value&&
      (state.fireExtinguishedAt!=null||!(state.fireLit??(candle.fireStartsLit!==false)))&&
      (candle.fireIgniters?.length??0)>0;
  }
  extinguishFire(candle,state=this.states.get(candle.id)){
    if(state.fireExtinguishedAt!=null)return;
    Object.assign(state,{active:false,value:0,fireLit:false,fireExtinguishedAt:this.time});
  }
  lightFire(candle){
    if(!this.canLightFire(candle))return;
    if(!editorSignal(candle,this.time,this.signals)){
      this.rejectAccess("Oheň čeká na zapnutí ovladačem.");return;
    }
    const point=this.firePoint(candle);
    const pool=this.zoneAt(point,"water",0);
    if(candle.fireWater!==false&&pool&&(!candle.fireWaterSourceId||candle.fireWaterSourceId===pool.id)&&
       !(this.states.get(pool.id).freezeUntil>this.time)){
      this.rejectAccess("Pod vodou oheň nezapálíš.");return;
    }
    const item=this.fireIgniter(candle);
    if(!item){
      const labels=editorIgniterChoices.filter(([key])=>candle.fireIgniters.includes(key)).map(([,label])=>label.toLocaleLowerCase("cs"));
      this.rejectAccess("Potřebuješ "+labels.join(" nebo ")+".");return;
    }
    const state=this.states.get(candle.id);
    Object.assign(state,{fireLit:true,fireExtinguishedAt:null,fireIgnitedAt:this.time,usedAt:this.time});
    if(item.type==="matches"){
      const held=this.states.get(item.id);
      held.matchesUsed=(held.matchesUsed??0)+1;
      this.matchUsage=(this.matchUsage??0)+1;
      if(!this.matchRemaining(item))this.spentPower.add(item.id);
    }
    this.notice="Oheň zapálený.";
  }
  roleTarget(){
    const actor=this.actor;
    let nearest=null,distance=48;
    for(const source of this.level.blocks){
      if(!source.enabled||!(source.roleHide||source.roleStorage&&source.roleOpen))continue;
      const state=this.states.get(source.id);
      if(state.brokenAt!==null||state.roleOpened&&!source.roleHide)continue;
      const o=this.objectAt(source),point=editorLocalPoint(o,{x:actor.x,y:actor.y-26});
      const d=Math.hypot(point.x-editorClamp(point.x,0,o.w),point.y-editorClamp(point.y,0,o.h));
      if(d<distance){nearest={o,state};distance=d;}
    }
    return nearest;
  }
  // Explicit opt-in; legacy levels retain their original interaction timing and physics.
  carryableCrates(){return this._carryableCrates??=[...this.level.objects,...this.level.blocks].filter(o=>editorCarryLoose(this.level,o));}
  carriedCrate(){
    return this.carryableCrates().find(o=>o.enabled&&this.states.get(o.id)?.carrier===this.controlled);
  }
  crateCarryPose(source,actor=this.actor,lower=0){
    const sx=this.level.start.w/40,sy=this.level.start.h/80,dir=actor.facing===-1?-1:1;
    return {...source,x:actor.x+dir*(actor.halfWidth+3*sx+source.w/2)-source.w/2,y:actor.y-source.h-20*sy*(1-lower)};
  }
  crateCarryClear(source,pose){
    if(pose.x<0||pose.x+pose.w>this.level.width||pose.y<0||pose.y+pose.h>this.level.height)return false;
    const body={x:pose.x+pose.w/2,y:pose.y+pose.h,halfWidth:pose.w/2,bodyAngle:0};
    return !this.solids(false).some(other=>{
      if(other.source.id===source.id||other.o.type==="oneWay")return false;
      const contact=editorBlockContact(body,pose.h,other.polygon);if(!contact)return false;
      const o=other.o;
      return !(contact.ny>.35?o.passBelow:contact.ny<-.35?o.passAbove:contact.nx<0?o.passFromLeft:o.passFromRight);
    });
  }
  releaseCarriedCrate(source,pose){
    const s=this.states.get(source.id);if(!s||s.carrier==null)return;
    const actor=this.actors[s.carrier];pose=pose||this.unattachedPose(source);
    s.carrier=null;s.offsetX=pose.x-source.x;s.offsetY=pose.y-source.y;s.fallSpeed=0;s.fallDistance=0;s.carryPlaced=true;s.falling=false;if(s.released){s.itemX=source.x;s.itemY=source.y;}
    delete s.crateLiftFrom;delete s.crateLiftAt;delete s.crateSafe;
    if(actor===this.actor&&typeof EditorPuppetV82!=="undefined")EditorPuppetV82.recordPortableContact?.(this,actor,source,"putdown");
  }
  // E is the existing Use input on desktop and touchscreen. No separate mobile button.
  useCarryCrate(){
    const actor=this.actor,held=this.carriedCrate();
    if(held){
      const pose=this.crateCarryPose(held,actor,1);
      if(!actor.grounded||!this.crateCarryClear(held,pose)){this.notice="Předmět lze položit na volné místo na zemi.";return true;}
      this.action={id:held.id,start:this.time,applied:false,point:{x:pose.x+pose.w/2,y:pose.y+pose.h*.5},kind:"crateLower"};
      return true;
    }
    const candidate=this.crateUseTarget();
    if(!candidate){
      const blocked=[...this.level.objects,...this.level.blocks].find(o=>o.enabled&&editorCarryEnabled(o)&&editorCarryBlocked(this.level,o)&&Math.abs(o.x+o.w/2-actor.x)<=o.w/2+actor.halfWidth+14&&Math.abs(o.y+o.h-actor.y)<=12);
      if(blocked)this.notice="Připevněný mechanismus, zónu nebo pohyblivý objekt nelze zvednout jako volný předmět.";
      return false;
    }
    const {o,p}=candidate;if(this.denyOperator(o,false))return true;
    actor.facing=p.x+p.w/2>=actor.x?1:-1;
    const dest=this.crateCarryPose(o,actor);
    if(!this.crateCarryClear(o,dest)){this.notice="Předmět se nevejde před panáčka – brání mu pevná překážka.";return true;}
    this.action={id:o.id,start:this.time,applied:false,point:{x:p.x+p.w/2,y:p.y+p.h*.5},kind:"crateLift"};
    return true;
  }
  crateUseTarget(){
    const actor=this.actor;
    if(!this.carryableCrates().length||!actor.grounded||actor.crouch||actor.climbing||actor.ropeClimb||this.cable||this.heldHose()||this.controlled!==0)return null;
    const candidates=this.carryableCrates().filter(o=>o.enabled&&!(o.angle%360)&&!editorGroupMotionHost(this.level,o)&&!editorHasRoute(o)&&
      this.states.get(o.id)?.carrier==null&&this.states.get(o.id)?.brokenAt===null&&this.states.get(o.id)?.collectedAt===null&&!this.states.get(o.id)?.suspended&&!editorRevealing(this.states.get(o.id),this.time)&&!editorItemCover(this.level,o,this.states,this.time,x=>this.objectAt(x)))
      .map(o=>({o,p:this.objectAt(o)})).filter(({p})=>Math.abs(p.y+p.h-actor.y)<=8&&Math.abs(p.x+p.w/2-actor.x)<=p.w/2+actor.halfWidth+14)
      .sort((a,b)=>Math.abs(a.p.x+a.p.w/2-actor.x)-Math.abs(b.p.x+b.p.w/2-actor.x));
    return candidates[0]??null;
  }
  advanceCrateCarry(action){
    const source=this.carryableCrates().find(o=>o.id===action.id&&o.enabled),s=source&&this.states.get(source.id);
    if(!source||s.brokenAt!==null){this.action=null;return;}
    const age=this.time-action.start;
    if(action.kind==="crateLift"&&!action.applied&&age>=.30){
      const from=this.objectAt(source),to=this.crateCarryPose(source);
      if(!this.actor.grounded||s.carrier!=null||!this.crateCarryClear(source,to)){this.action=null;return;}
      s.carrier=this.controlled;s.falling=false;s.crateLiftFrom={x:from.x,y:from.y};s.crateLiftAt=this.time;
      s.crateSafe=from;s.fallSpeed=0;s.fallDistance=0;
      action.applied=true;
      if(typeof EditorPuppetV82!=="undefined")EditorPuppetV82.recordPortableContact?.(this,this.actor,source,"pickup");
      this.notice="Předmět zvednut. Použít ho položí.";
    }else if(action.kind==="crateLower"&&!action.applied&&age>=.48){
      const pose=this.crateCarryPose(source,this.actor,1);
      if(s.carrier===this.controlled&&this.actor.grounded&&this.crateCarryClear(source,pose)){
        this.releaseCarriedCrate(source,pose);this.notice="Předmět položen.";
      }else this.notice="Předmět nelze položit sem.";
      action.applied=true;
    }
    if(age>=.70)this.action=null;
  }
  updateCarriedCrate(actor,previous){
    const source=this.carriedCrate();if(!source)return;
    const state=this.states.get(source.id),pose=this.unattachedPose(source);
    if(actor.crouch||actor.climbing||actor.ropeClimb||!this.crateCarryClear(source,pose)){
      // Falling/portal/blocked routes may not teleport the load through solid terrain.
      const safe=state.crateSafe||pose;
      this.releaseCarriedCrate(source,safe);
      if(this.action?.id===source.id)this.action=null;
      this.notice="Předmět odložen: překážka nebo neslučitelný pohyb.";
    }else state.crateSafe={...pose};
  }
  use() {
    if(this.action||this.won)return;
    if(this.useCarryCrate())return;
    this.interactionNotice=null;
    if(this.actor.roleHidden){delete this.actor.roleHidden;this.notice="Venku ze skrýše.";return;}
    if(editorUseLinkedAnchor(this))return;
    const role=this.roleTarget();
    if(role){
      const {o,state}=role;
      if(this.denyOperator(o,this.controlled===1))return;
      if(o.roleStorage&&o.roleOpen&&!state.roleOpened){
        this.releaseContents({...o,type:"chest"});state.roleOpened=true;this.notice="Schránka otevřena.";return;
      }
      if(o.roleHide){this.actor.roleHidden=o.id;this.notice="Ve skrýši · pohybem nebo použitím ven.";return;}
    }
    const heldHose=this.heldHose();
    const available=this.level.objects.filter(o=>o.enabled&&(!pipeKind(o)||pipeKind(o)==="stop")&&!(o.lockKind&&o.controlArt&&this.states.get(o.id).solved)&&(o.type==="chest"?!this.states.get(o.id).opened:this.wireUse(o)||editorUseControllers.has(o.type)||
      o.doorArt&&(o.lockKind||o.mode==="manual"&&!o.doorSource)&&this.states.get(o.id).brokenAt===null||o.type==="keyGate"&&!this.states.get(o.id).active&&this.states.get(o.id).brokenAt===null||this.canLightFire(o)||this.canBlowFire(o))&&!this.snowBlocksUse(o)&&!editorCoveredSocket(this.level,this.states,o,this.time)&&
      (o.type!=="waterHose"||!heldHose&&this.states.get(o.id).holder==null&&this.states.get(o.id).hosePose))
      .map(o=>{
        const placed=o.type==="waterHose"?this.states.get(o.id).hosePose??o:this.objectAt(o);
        if(o.type==="magnet"&&magnetArt.has(o.assetStyle)){
          const owner=this.states.get(o.id).carrier;
          if(owner===this.controlled)return {o,p:{x:this.actor.x+(this.actor.facing||1),y:this.actor.y-22}};
          if(owner!=null||o.mounted&&!this.wireUse(o))return {o,p:null};
        }
        if(this.wireUse(o))return {o,p:editorCablePort(placed)};
        if(o.doorArt||o.type==="keyGate")return {o,p:editorNearestBlockPoint(placed,{x:this.actor.x,y:this.actor.y-30})};
        if(o.type==="magnet"&&o.mounted){
          const center=editorMachinePoint(placed),hand=this.actor.y-30;
          // An overhead magnet can be inspected from directly below its housing.
          if(hand>=center.y&&hand<=center.y+placed.h/2+150)return {o,p:{x:center.x,y:hand}};
        }
        if(editorFireStyle(o))return {o,p:this.canBlowFire(o)?this.firePoint(o):this.fireWick(o)};
        return {o,p:editorWorldPoint(placed,placed.w/2,o.type!=="lever"?placed.h*.43:placed.h*.35)};
      })
      .filter(({o,p})=>p&&(editorFireStyle(o)?this.fireReach(o,this.fireWick(o)):Math.hypot(p.x-this.actor.x,p.y-(this.actor.y-30))<
        (o.type==="keyGate"?42:o.type==="cableInput"||o.type==="socket"&&o.socketMode==="cable"?48:70)))
      .sort((a,b)=>Math.hypot(a.p.x-this.actor.x,a.p.y-this.actor.y)-Math.hypot(b.p.x-this.actor.x,b.p.y-this.actor.y));
    if(available[0]?.o.doorArt&&editorAllowedBreakTool(this,available[0].o))available.length=0;
    if(!available.length){
      const chest={x:this.actor.x,y:this.actor.y-28*this.level.start.h/80};
      const targets=[...this.level.blocks,...this.level.objects.filter(o=>o.type==="crumble"||o.type==="tree"||Array.isArray(o.breakInputs)&&(o.doorArt||editorBreakableTypes.has(o.type)))]
        .filter(o=>o.enabled&&editorBreakInputs(o).some(method=>method!=="fall"&&method!=="step")&&!o.breakOnSignal&&this.states.get(o.id).brokenAt===null)
        .map(o=>({o,p:this.toolTargetPoint(o,chest)})).filter(t=>t.p&&t.p.distance<85).sort((a,b)=>a.p.distance-b.p.distance);
      if(targets.length){
        const {o,p}=targets[0];
        if(this.denyOperator(o,this.controlled===1))return;
        const methods=editorBreakInputs(o);
        const allowed=editorAllowedBreakTool(this,o);
        if(!allowed){
          this.notice=methods.map(method=>editorMissingToolNotice(this.level,method)).filter(Boolean).join(" ");return;
        }
        const {type:tool}=allowed;
        const held=allowed.item??this.lastCollectedOfType(tool);
        this.actor.facing=p.x>=this.actor.x?1:-1;
        const sawing=tool==="chainsaw";
        this.action={id:o.id,start:this.time,applied:false,point:p,kind:sawing?"saw":"break",
          tool,toolId:held?.id,toolArt:held?.workshop?undefined:held?.toolArt,toolMaterial:held?.propMaterial};
        if(sawing)this.action.nextCut=this.time+.27;
        if(tool==="hammer"&&o.cancelableAction===true)this.action.commitDelay=.56;
        return;
      }
      this.notice="Přijdi blíž k ovladači nebo rozbitnému bloku.";return;
    }
    const {o,p}=available[0];
    if(this.denyOperator(o,this.controlled===1))return;
    this.actor.facing=p.x>=this.actor.x?1:-1;
    const cableItem=(o.type==="cableInput"||o.id===this.cable?.cableInputId)&&this.cable?.carrier===this.controlled&&
      editorCableFits(this.cable,o)?this.cable:
      o.type==="socket"&&o.socketMode==="cable"&&this.states.get(o.id).toggled&&!this.cable?this.availableCable(o):null;
    const blowing=this.canBlowFire(o);
    const fireTool=editorFireStyle(o)&&!blowing?this.fireIgniter(o):null;
    const compatibleItems=o.type==="socket"?this.level.objects.filter(item=>this.collected.has(item.id)&&!this.spentPower.has(item.id)&&editorPowerItemFitsSocket(item,o)):[];
    const pickup=o.type==="keyGate"||o.type==="chest"&&o.chestLocked?this.keyForGate(o):
      o.type==="planter"&&!this.states.get(o.id).planted?gardenSeed(this,o):
      !cableItem&&!this.states.get(o.id)?.toggled?(compatibleItems.find(item=>item.batterySocketId===o.id)||compatibleItems[0]):null;
    this.action={pickup:pickup?.toolArt?{type:pickup.type,toolArt:pickup.toolArt}:null,id:o.id,start:this.time,applied:false,point:p,kind:blowing?"blow":fireTool?"ignite":cableItem?"plug":undefined,
      tool:fireTool?.type,toolArt:fireTool?.toolArt,toolId:fireTool?.id,cableColor:cableItem?.cableColor,cableArt:cableItem?.toolArt,cableMaterial:cableItem?.propMaterial};
    if(o.type==="lever"&&o.cancelableAction===true&&!this.action.kind)this.action.commitDelay=.56;
  }
  toolTargetPoint(source,chest){
    const object=this.objectAt(source);
    return editorNearestBlockPoint(object.type==="tree"?editorTreeTrunk(object):object,chest);
  }
  advanceSaw(){
    const action=this.action,source=this.level.blocks.find(o=>o.id===action.id)||this.level.objects.find(o=>o.id===action.id);
    const state=this.states.get(action.id),actor=this.actor;
    if(action.stoppedAt!==undefined){
      if(this.time-action.stoppedAt>=.18)this.action=null;
      return;
    }
    const point=source?.enabled&&state?.brokenAt===null&&this.toolTargetPoint(source,{x:actor.x,y:actor.y-28*this.level.start.h/80});
    if(!point||point.distance>=85){
      this.action=null;
      return;
    }
    action.point=point;
    if(this.time>=action.nextCut){
      if(!this.damageBlock(source.id,"tool",this.controlled===1)||state.brokenAt!==null)action.stoppedAt=this.time;
      action.nextCut=this.time+.34;
    }
  }
  applyUse(id,fromShadow=false) {
    const o=this.level.objects.find(entry=>entry.id===id);
    if(!o?.enabled||this.snowBlocksUse(o)||editorCoveredSocket(this.level,this.states,o,this.time))return;
    const replay=fromShadow&&this.level.companionMode==="replay";
    if(this.denyOperator(o,fromShadow,replay))return;
    if(replay&&this.wireUse(o))return;
    if(!replay&&this.wireUse(o)){
      if(o.type==="cable")this.operateWire(o);
      else this.useCableInput(o,this.states.get(id));
      return;
    }
    if(o.doorArt&&!o.lockKind&&this.signals.wired?.has(id)){this.showInteractionNotice("Tyto dveře ovládá elektrické vedení.");return;}
    if(o.lockKind&&lockKinds[o.lockKind]){
      if(replay)return;
      if(!this.states.get(id).solved){openCombination(this,o);return;}
      if(!o.doorArt)return;
    }
    if(o.doorArt&&o.mode==="manual"){
      const state=this.states.get(id);
      if(!this.denyOperator(o,fromShadow,replay)){state.toggled=!state.toggled;state.usedAt=this.time;
        if(!replay&&typeof EditorPuppetV82!=="undefined")EditorPuppetV82.recordAccessContact?.(this,this.actor,o,null);}
      return;
    }
    if(o.type==="keyGate"){
      if(!replay)this.useKeyGate(o);
      return;
    }
    if(editorFireStyle(o)){
      if(!replay)this.lightFire(o);
      return;
    }
    if(!editorUseControllers.has(o.type))return;
    if(o.type==="chest"){
      if(replay)return;
      const chest=this.states.get(id);
      if(chest.opened)return;
      if(o.chestLocked&&!this.keyForGate(o)){
        this.rejectAccess("K otevření potřebuješ správný klíč.");return;
      }
      this.releaseContents(this.objectAt(o));
      Object.assign(chest,{opened:true,usedAt:this.time});
      if(o.chestLocked&&typeof EditorPuppetV82!=="undefined")EditorPuppetV82.recordAccessContact?.(this,this.actor,o,this.keyForGate(o));
      this.notice=o.caseArt?"Úkryt je otevřený.":"Truhla je otevřená.";
      return;
    }
    if(o.type==="ropePost"){
      if(!replay){const previouslyBound=this.level.objects.some(item=>item.type==="rope"&&editorRopePost(this,item)?.id===o.id);editorTieRope(this,o);
        const item=this.level.objects.find(item=>item.type==="rope"&&this.states.get(item.id).boundRopePost===o.id);
        if(item&&this.spentPower.has(item.id)&&!previouslyBound&&typeof EditorPuppetV82!=="undefined")EditorPuppetV82.recordUtilityContact?.(this,this.actor,"tieRope",o,item);
      }
      return;
    }
    const state=this.states.get(id);
    const beforeCarrier=state.carrier,beforeRing=state.ringAt,beforeRopeMode=state.ropeMode,seed=o.type==="planter"&&!state.planted?gardenSeed(this,o):null;
    if(editorMachineUseObject(this,o)){
      if(!replay&&seed&&state.planted&&typeof EditorPuppetV82!=="undefined")EditorPuppetV82.recordUtilityContact?.(this,this.actor,"plantSeed",o,seed);
      if(!replay&&o.type==="winch"&&state.ropeMode!==beforeRopeMode&&typeof EditorPuppetV82!=="undefined")EditorPuppetV82.recordWinchContact?.(this,this.actor,o,beforeRopeMode);
      if(!replay&&o.type==="bell"&&!o.portable&&state.ringAt!==beforeRing&&typeof EditorPuppetV82!=="undefined")EditorPuppetV82.recordControllerContact?.(this,this.actor,o);
      if(!replay&&beforeCarrier!==state.carrier&&typeof EditorPuppetV82!=="undefined"){
        if(state.carrier===this.controlled)EditorPuppetV82.recordPortableContact?.(this,this.actor,o,"pickup");
        else if(beforeCarrier===this.controlled&&state.carrier==null)EditorPuppetV82.recordPortableContact?.(this,this.actor,o,"putdown");
      }
      return;
    }
    if(editorWaterParts.has(o.type)&&fromShadow&&this.level.companionMode==="replay")return;
    if(o.type==="waterHose"){
      if(!state.hosePose||state.holder!=null||this.heldHose())return;
      state.holder=this.controlled;
      this.notice=state.tapId?"Držíš volný konec hadice.":"Hadice sebrána. Přines ji ke kohoutku.";
      return;
    }
    if(o.type==="waterTap"){
      if(pipeKind(o)){
        if(pipeKind(o)==="stop"&& !this.denyOperator(o,fromShadow,replay)){
          state.toggled=!state.toggled;this.notice=state.toggled?"Ventil otevřen.":"Ventil uzavřen.";
          if(!replay&&typeof EditorPuppetV82!=="undefined")EditorPuppetV82.recordControllerContact?.(this,this.actor,o);
        }
        return;
      }
      const carried=this.heldHose();
      const hose=carried||this.level.objects.find(item=>item.enabled&&item.type==="waterHose"&&this.collected.has(item.id)&&
        !this.states.get(item.id).hosePose&&this.states.get(item.id).holder==null);
      if(hose){
        const hoseState=this.states.get(hose.id);
        if(!hoseState.tapId){
          if(this.level.objects.some(other=>other.enabled&&other.type==="waterHose"&&this.states.get(other.id).tapId===o.id)){
            this.notice="Na tomto kohoutku už je připojená hadice.";return;
          }
          if(!this.hoseReaches(hose,o,this.actor)){
            this.notice="Přijdi s hadicí blíž ke kohoutku.";return;
          }
          hoseState.tapId=o.id;
          hoseState.hoseBends=[];
          hoseState.holder=this.controlled;
          if(typeof EditorPuppetV82!=="undefined")EditorPuppetV82.recordUtilityContact?.(this,this.actor,"waterHose",o,hose);
          this.notice="Hadice připojena. Otevři kohoutek a odnes trysku.";
          return;
        }
      }
      if(o.controlArt==="aqua6"||this.signals.wired?.has(o.id)){this.notice=state.waterOpen?"Voda proudí.":"Zkontroluj napájení a spínač.";return;}
      if(o.mode!=="always"){this.notice="Kohoutek je řízený nastaveným spouštěním.";return;}
    }
    if(o.type==="cableInput"){
      if(!replay)this.useCableInput(o,state);
      return;
    }
    if(o.type==="socket"){
      if(replay)return;
      if(wireReady(o))state.toggled=true;
      if(state.toggled){
        if(o.socketMode==="cable")this.useCableSource(o,state);
        return;
      }
      const available=this.level.objects.filter(item=>this.collected.has(item.id)&&!this.spentPower.has(item.id));
      const compatible=available.filter(item=>editorPowerItemFitsSocket(item,o));
      const power=compatible.find(item=>item.batterySocketId===o.id)||compatible[0];
      if(!power){
        const wrongBattery=available.some(item=>item.type==="battery");
        this.rejectAccess(o.powerItem==="shard"?"Sem patří stínový střep.":wrongBattery?"Tahle baterie sem nepasuje.":"Nejdřív seber baterii.");
        return;
      }
      this.accessFeedback=null;
      this.spentPower.add(power.id);state.toggled=true;state.usedAt=this.time;
      if(typeof EditorPuppetV82!=="undefined")EditorPuppetV82.recordUtilityContact?.(this,this.actor,"batteryInsert",o,power);
      this.notice=o.socketMode==="cable"?"Výstup je napájený. Použij ho znovu s kabelem.":"Zásuvka je napájená.";return;
    }
    state.toggled=o.type==="timedButton"||!state.toggled;state.usedAt=this.time;
    if(!replay&&typeof EditorPuppetV82!=="undefined")EditorPuppetV82.recordControllerContact?.(this,this.actor,o);
    if(pipeFeed(o))this.checkTap=state.toggled?o.id:null;
    this.notice=(fromShadow?"Stín: ":"")+(o.name||editorCatalog.find(c=>c.type===o.type)?.label||"Prvek")+(state.toggled?" zapnuto.":" vypnuto.");
  }
  wireUse(o){
    if(this.cable?.carrier===this.controlled&&o.id===this.cable.cableInputId&&wireTarget(o))return true;
    if(o.type==="cable"&&this.states.get(o.id)?.frayed)return true;
    if(!installedWire(o))return false;
    const state=this.states.get(o.id);
    return o.wireMode==="cut"||o.wireMode==="damaged"&&!state.repaired||o.wireMode==="loose"&&!this.cable&&!this.spentPower.has(o.id);
  }
  operateWire(o){
    const s=this.states.get(o.id);
    if(s.frayed){
      if(o.repairHammer&&!this.tools.has("hammer"))return this.showInteractionNotice("K opravě potřebuješ kladivo.");
      s.frayed=false;s.released=false;this.showInteractionNotice("Kabel opraven.");
      if(!installedWire(o)){s.collectedAt=this.time;this.collected.add(o.id);}return;
    }
    if(o.wireMode==="loose"){
      const source=this.level.objects.find(x=>x.id===o.cableSourceId&&x.enabled);
      if(!source||!this.signals.get(source.id))return this.showInteractionNotice("Nejdřív zapni napájení.");
      this.useCableSource(source,this.states.get(source.id),o);return;
    }
    if(o.wireMode==="cut"&&!s.cut){
      s.cut=true;this.showInteractionNotice("Vedení přerušeno.");return;
    }
    if(o.repairHammer&&!this.tools.has("hammer"))return this.showInteractionNotice("K opravě potřebuješ kladivo.");
    s.repaired=true;s.cut=false;this.showInteractionNotice("Vedení opraveno.");
  }
  availableCable(source){
    let longest;
    for(const item of this.level.objects){
      if(item.type!=="cable"||installedWire(item)||!this.collected.has(item.id)||this.spentPower.has(item.id)||!editorCableFits(item,source))continue;
      const priority=Number(item.cableSourceId===source.id),bestPriority=Number(longest?.cableSourceId===source.id);
      if(!longest||priority>bestPriority||(priority===bestPriority&&wireReach(item)>wireReach(longest)))longest=item;
    }
    return longest;
  }
  releaseCable(){
    if(!this.cable)return;
    this.states.get(this.cable.source).cableOccupied=false;
    this.cable=null;
  }
  useCableSource(source,state,loose=null){
    if(this.cable?.source===source.id&&this.cable.carrier===this.controlled){
      const loose=this.level.objects.some(x=>x.id===this.cable.item&&x.wireMode==="loose");this.releaseCable();this.notice=loose?"Volný konec je zpátky na místě.":"Kabel je zpět v inventáři.";return;
    }
    if(state.cableOccupied||this.cable){this.notice="Výstup nebo kabel už se používá.";return;}
    const item=loose||this.availableCable(source);
    if(!item){
      this.notice=this.level.objects.some(x=>x.enabled&&installedWire(x)&&x.cableSourceId===source.id)?"Zdroj je zapnutý. Zkontroluj vedení.":"Potřebuješ kabel určený pro tento výstup a jeho barvu.";return;
    }
    if(source.cableColor&&source.cableColor!==item.cableColor)return this.showInteractionNotice("Barva kabelu nesouhlasí.");
    let length=item.cableLength;
    if(Array.isArray(item.cableRoute)){
      const target=this.level.objects.find(o=>o.id===item.cableInputId&&o.enabled&&wireTarget(o));
      if(item.cableSourceId!==source.id||!target){
        this.notice="Pro vedenou trasu přiřaď ke kabelu výstup i vstup.";return;
      }
      length=Math.max(length,Math.ceil(editorCableDistance([
        editorCablePort(this.objectAt(source)),...item.cableRoute,editorCablePort(this.objectAt(target))
      ])));
    }
    this.cable={source:source.id,item:item.id,length,unlimitedCable:!!item.unlimitedCable,tension:item.tension||"release",carrier:this.controlled,toolArt:item.toolArt,cableColor:item.cableColor,propMaterial:item.propMaterial,cableInputId:item.cableInputId,route:item.cableRoute};
    state.cableOccupied=true;state.usedAt=this.time;
    if(typeof EditorPuppetV82!=="undefined")EditorPuppetV82.recordUtilityContact?.(this,this.actor,"wireConnect",source,item);
    this.notice="První konec zapojen ("+wireLength(this.cable)+"). Dones druhý konec k cíli.";
  }
  useCableInput(input,state){
    if(state.cableLink){
      const link=state.cableLink;
      if(input.patchSource===link.source){
        state.cableLink=null;state.toggled=false;state.usedAt=this.time;
        this.states.get(link.source).cableOccupied=false;
        this.spentPower.delete(link.item);
        if(typeof EditorPuppetV82!=="undefined")EditorPuppetV82.recordUtilityContact?.(this,this.actor,"wireDisconnect",input,this.level.objects.find(o=>o.id===link.item));
        this.showInteractionNotice("Kabel odpojen. Vrať se k výstupu, pokud chceš vyzkoušet jiný vstup.");
      }else this.notice="Stroj je už napájený kabelem.";
      return;
    }
    const cable=this.cable;
    if(!cable||cable.carrier!==this.controlled){this.notice="Přines kabel z napájeného výstupu.";return;}
    if(!editorCableFits(cable,input)){
      this.notice="Tento kabel patří do jiného vstupu nebo má jinou barvu.";return;
    }
    const source=this.level.objects.find(object=>object.id===cable.source);
    const start=editorCablePort(this.objectAt(source)),end=editorCablePort(this.objectAt(input));
    if(!cable.unlimitedCable&&editorCableDistance([start,...(cable.route||[]),end])>cable.length){
      this.notice="Kabel k tomuto vstupu nedosáhne.";return;
    }
    state.cableLink=cable;state.toggled=true;state.usedAt=this.time;
    this.spentPower.add(cable.item);this.cable=null;
    if(typeof EditorPuppetV82!=="undefined")EditorPuppetV82.recordUtilityContact?.(this,this.actor,"wireConnect",input,this.level.objects.find(o=>o.id===cable.item));
    if(input.patchSource===cable.source)this.showInteractionNotice((input.patchFeedback||"Vstup je pod proudem.")+" Opětovným použitím kabel odpojíš.");
    else this.notice="Kabel zapojen. Stroj je napájený.";
  }
  cablePose(){
    if(this.cable?.carrier!==this.controlled)return undefined;
    return {reach:[10,-14+Math.sin((this.actor.walkPhase||0)*.7)*.8],plug:true,cableArt:this.cable.toolArt,cableColor:this.cable.cableColor,cableMaterial:this.cable.propMaterial};
  }
  checkCableLength(actor,oldX=actor.x,oldY=actor.y){
    if(this.cable?.carrier!==this.controlled)return;
    const source=this.level.objects.find(object=>object.id===this.cable.source);
    const start=editorCablePort(this.objectAt(source));
    const cable=this.cable;
    const hand=editorCableHand(actor,this.cablePose(),this.level.start);
    // Keep the carry radius independent of facing and arm animation for a routed cable.
    const end=cable.route||cable.tension==="stop"?{x:actor.x,y:actor.y-this.level.start.h/3}:hand;
    const used=editorCableDistance([start,end]);
    const tolerance=cable.route?12:0;
    if(!cable.unlimitedCable&&used>cable.length+tolerance){
      if(cable.tension==="stop"){
        if(Math.hypot(oldX-start.x,oldY-this.level.start.h/3-start.y)<Math.hypot(actor.x-start.x,actor.y-this.level.start.h/3-start.y)){
          actor.x=oldX;actor.y=oldY;actor.vx=0;actor.vy=0;
        }
        this.notice="Kabel je napnutý. Vrať se k výstupu.";return;
      }
      if(cable.tension==="break"){
        const item=this.level.objects.find(x=>x.id===cable.item);
        const state=this.states.get(cable.item);
        this.releaseCable();this.collected.delete(item.id);state.collectedAt=null;
        state.frayed=true;state.released=true;state.itemX=actor.x-item.w/2;state.itemY=actor.y-item.h;
        this.showInteractionNotice("Kabel se přetrhl. Použij ho na místě pro opravu.");return;
      }
      this.releaseCable();this.notice=`Kabel nedosáhl (${Math.ceil(used)} / ${cable.length} px). Vrátil se do inventáře.`;
      if(this.level.objects.some(x=>x.id===cable.item&&x.wireMode==="loose"))this.notice="Kabel nedosáhl. Volný konec je zpátky na místě.";
    }
  }
  currentPose() {
    if(!this.action)return this.cablePose();
    const action=this.action,elapsed=this.time-action.start;
    if(action.kind==="wand"){
      const swing=editorClamp((elapsed-.04)/.16,0,1),recovery=editorClamp((elapsed-.23)/.25,0,1);
      const arc=swing*swing*(3-2*swing);
      return {reach:[-5+19*arc-8*recovery,-27-Math.sin(arc*Math.PI)*8+6*recovery],
        tool:"magicWand",toolArt:action.toolArt,toolElapsed:elapsed,toolAngle:-1+arc*2.15-recovery*1.1};
    }
    if(action.kind==="throw"){
      const swing=editorClamp((elapsed-.11)/.11,0,1),recoil=editorClamp((elapsed-.22)/.23,0,1);
      const aimY=action.point?editorClamp((action.point.y-this.actor.y)/20,-30,-12):-23;
      return {reach:[-8+22*swing-9*recoil,-28+(aimY+28)*swing+8*recoil]};
    }
    if(action.kind==="saw"){
      const extending=editorClamp(elapsed/.18,0,1);
      const retract=action.stoppedAt===undefined?1:editorClamp(1-(this.time-action.stoppedAt)/.18,0,1);
      const running=action.stoppedAt===undefined;
      return {reach:[5+11*extending*retract,-25+(running?Math.sin(elapsed*80)*.8:0)],
        tool:"chainsaw",toolArt:action.toolArt,toolMaterial:action.toolMaterial,toolAngle:-.16+.15*extending,
        toolChainTime:running?elapsed:0};
    }
    if(action.kind==="ignite"||action.kind==="blow"){
      const p=action.point,dir=this.actor.facing||1,sx=this.level.start.w/40,sy=this.level.start.h/80;
      return {reach:[10,-24],fireAction:action.kind,fireAge:elapsed,tool:action.tool,toolArt:action.toolArt,
        fireTarget:[(p.x-this.actor.x)*dir/sx,(p.y-this.actor.y)/sy]};
    }
    const reach=editorClamp(Math.min(elapsed/(action.kind==="plug"?.24:.14),(.5-elapsed)/.18),0,1);
    const scale=1.9;
    const point=action.point;
    const targetX=this.actor.x+(point.x-this.actor.x)*40/this.level.start.w;
    const targetY=this.actor.y+(point.y-this.actor.y)*80/this.level.start.h;
    const pose=propReach(this.actor.x,this.actor.y,this.actor.facing,scale,targetX,targetY,reach);
    if(action.pickup&&elapsed<.32){
      pose.tool=action.pickup.type;pose.toolArt=action.pickup.toolArt;pose.toolElapsed=elapsed;
      pose.toolAngle=pose.tool==="key"?-1.6+Math.sin(elapsed*10)*.48:pose.tool==="seed"?elapsed*5:1.55;
    }
    if(action.kind==="ignite"){
      pose.tool=action.tool;pose.toolArt=action.toolArt;pose.toolElapsed=elapsed;pose.toolAngle=-.45;
    }
    if(action.kind==="break"){
      const swing=editorClamp((elapsed-.04)/.10,0,1),recovery=editorClamp((elapsed-.14)/.28,0,1);
      const arc=swing*swing*(3-2*swing);
      pose.reach[1]-=Math.sin(Math.PI*arc)*8;
      pose.tool=action.tool;
      pose.toolMaterial=action.toolMaterial;pose.toolArt=action.toolArt;pose.toolElapsed=elapsed;
      pose.toolAngle=-1.05+arc*2.35-recovery*1.5;
    }
    if((action.kind==="plug"&&!action.applied)||this.cable?.carrier===this.controlled){pose.plug=true;pose.cableArt=this.cable?.toolArt??action.cableArt;pose.cableColor=this.cable?.cableColor??action.cableColor;pose.cableMaterial=this.cable?.propMaterial??action.cableMaterial;}
    return pose;
  }
  objectAt(object) {
    // Markers and transient editor poses may have no simulation state.
    if(!this.states.get(object.id))return {...object};
    const motionHost=editorGroupMotionHost(this.level,object);
    if(motionHost){
      const state=this.states.get(object.id);
      if(!state?.released&&state?.carrier==null){
        const local=editorIsBackdrop(object)?object:this.unattachedPose(object);
        return editorGroupMotionPose(local,motionHost,this.objectAt(motionHost));
      }
    }
    return this.unattachedPose(object);
  }
  unattachedPose(object){
    const host=editorSurfaceHost(this.level,object);
    if(host)return editorPositionCoating(object,editorCoatingHostGeometry(object,this.objectAt(host),this.states.get(host.id)));
    const state=this.states.get(object.id);
    if(editorCarryLoose(this.level,object)&&state.carrier!=null){
      const actor=this.actors[state.carrier],action=this.action;
      const lowering=action?.id===object.id&&action.kind==="crateLower"&&!action.applied;
      const q=lowering?editorClamp((this.time-action.start)/.48,0,1):0;
      const pose=this.crateCarryPose(object,actor,q*q*(3-2*q));
      if(state.crateLiftFrom){
        const t=editorClamp((this.time-state.crateLiftAt)/.35,0,1),e=t*t*(3-2*t);
        pose.x=state.crateLiftFrom.x+(pose.x-state.crateLiftFrom.x)*e;pose.y=state.crateLiftFrom.y+(pose.y-state.crateLiftFrom.y)*e;
      }
      return pose;
    }
    const o=editorMachineObject(this,{...object});
    if(state.enemy){o.x=state.enemy.x-o.w/2;o.y=state.enemy.y-o.h;}
    if(o.roleGravity||o.rolePush||editorCarryLoose(this.level,o)&&!["bell","magnet","metalWeight"].includes(o.type)||["crate","moving","lift"].includes(o.type)){o.x+=state.offsetX||0;o.y+=state.offsetY||0;}
    if(state.released){o.x=state.itemX+(editorCarryLoose(this.level,o)&&state.carryPlaced?state.offsetX||0:0);o.y=state.itemY+(editorCarryLoose(this.level,o)&&state.carryPlaced?state.offsetY||0:0);}
    if(o.type==="rotating")o.angle+=Math.sin(editorSwingClock(o,state.motion)*2*Math.PI/o.period)*o.swing;
    if(o.type==="dropBlock"&&!editorHasRoute(o))o.y+=o.travelY*state.value*state.value;
    if(o.type==="moving"&&o.rideRopeId){
      const car=editorRidePose(this,o,state);
      return car?Object.assign(o,car):{...o,rideMissing:true};
    }
    if(editorHasRoute(o)&&!state.released){
      editorAlignShardToGrid(o);
      const terrain=o.type==="boulder"&&o.boulderTerrain;
      const offset=state.route?.offset||editorRouteOffset(o,state.motion,terrain);
      o.x+=offset.x;o.y=terrain?(state.boulderY??o.y):o.y+offset.y;
    }
    return o;
  }
  actorSolids(terrain=this.solids()){
    const {walkPaths:paths,zones}=editorRuntimeCandidates(this);
    const ropes=zones.get("rope");
    if(!paths.length&&!ropes?.length)return terrain;
    const custom=new Set(),decks=[];
    for(const source of ropes||[]){
      if(!source.enabled||!source.ropeEndPostId||!source.ropeWalk||source.roleDecoration)continue;
      const post=editorRopePost(this,source);
      if(!post)continue;
      const line=editorRopeLine(source,post);
      const {start,end,samples}=line;
      const radius=(line.ropeThickness||7)/2;
      const o={...source,passFromLeft:true,passFromRight:true,passBelow:true,passAbove:false};
      // Split the walking surface at steep spans. Keep both sides of a gap independent.
      const points=samples||[[start.x,start.y],[end.x,end.y]];
      let run=[];
      const flush=()=>{
        if(run.length>1)for(const polygon of editorWalkPathDecks(run))
          decks.push({polygon,o,source,walkDeck:true});
        run=[];
      };
      for(let i=1;i<points.length;i++){
        const [x,y]=points[i-1],[nx,ny]=points[i];
        if((line.segments&&!line.segments[i-1].modes.includes("walk"))||Math.abs(nx-x)<.001||Math.abs(ny-y)>Math.abs(nx-x)+1e-8){flush();continue}
        if(!run.length)run.push([x,y-radius]);
        run.push([nx,ny-radius]);
      }
      flush();
    }
    for(const source of paths){
      if(source.type==="rope"&&source.ropeEndPostId)continue;
      const o=this.objectAt(source),points=editorWalkPathPoints(o);
      if(!points)continue;
      custom.add(source.id);
      const state=this.states.get(source.id);
      if(!points.length||!editorLayerActive(this.level,source,this.states,this.time)||
        state?.carrier!=null||state?.collectedAt!=null||editorRevealing(state,this.time))continue;
      // Preserve moving mechanism availability, door access and shadow gates.
      if(["bridge","echo","gate","keyGate","shadowGate"].includes(source.type)&&
         !terrain.some(piece=>piece.source.id===source.id))continue;
      const surface={...o,passFromLeft:true,passFromRight:true,passBelow:true,passAbove:false};
      for(const polygon of editorWalkPathDecks(points))decks.push({polygon,o:surface,source,walkDeck:true});
    }
    return terrain.filter(piece=>!custom.has(piece.source.id)).concat(decks);
  }
  solids(forShadow=this.level.companionMode==="switch"&&this.controlled===1) {
    const result=[];
    for(const source of editorRuntimeCandidates(this).solids) {
      if(!source.enabled||source.roleDecoration&&!editorCarryLoose(this.level,source)||source.coverageGeometry||source.brushStroke&&(!editorBrushIsSolid(source)||!editorLayerActive(this.level,source,this.states,this.time)))continue;
      const state=this.states.get(source.id),o=this.objectAt(source);
      if(o.rideMissing)continue;
      if(editorCarryLoose(this.level,o)){
        if(state.carrier!=null||state.collectedAt!==null||state.falling&&!state.carryPlaced||editorRevealing(state,this.time)||editorItemCover(this.level,source,this.states,this.time,x=>this.objectAt(x)))continue;
        // Generic opted-in objects have their original outline as a physical loose prop.
        if(!["crate","block"].includes(o.type)){
          for(const polygon of editorBlockPolygons(o))result.push({polygon,o,source});
          continue;
        }
      }
      if(state.brokenAt!==null) {
        const age=this.time-state.brokenAt;
        if(age>=editorBreakDelay(o,state))continue;
      }
      if(["block","crumble","crate","chest","metalWeight","massScale","snowGlobe","oneWay"].includes(o.type)||
        (o.type==="bell"&&o.portable||o.type==="magnet"&&!o.mounted)&&state.carrier==null||o.type==="lava"&&state.cooled) {
        for(const polygon of editorBlockPolygons(o.type==="oneWay"&&o.terrainSkin?editorSurfaceHostGeometry(o,state):o))result.push({polygon,o,source});
      } else if(o.type==="tree"&&o.treeSolid){
        const trunk=editorTreeTrunk(o);
        result.push({polygon:editorBlockPolygons(trunk)[0],o:trunk,source});
      } else if(o.type==="switch"&&(o.controlArt||editorPropMaterial(o.type,o.pressureMaterial))){
        // Use the top of the depressed cap, measured in the material artwork.
        const top=o.controlArt?o.h*(o.controlArt==="secret"?.26:.3):o.h*(editorPressedPlateTops[o.pressureMaterial]??.39);
        const polygon=[[0,top],[o.w,top],[o.w,o.h],[0,o.h]].map(([x,y])=>{
          const p=editorWorldPoint(o,x,y);return [p.x,p.y];
        });
        if(Boolean(o.flipX)!==Boolean(o.flipY))polygon.reverse();
        result.push({polygon,o,source});
      } else if(editorBuiltCooperativeSwitches.has(o.type)){
        const pads=o.type==="dual"?[state.leftPressed,state.rightPressed]:[state.pressed];
        for(const [index,pressed] of pads.entries()){
          const {left,right,top}=editorCooperativeCap(o,index,pressed);
          const polygon=[[left,top],[right,top],[right,o.h],[left,o.h]].map(([x,y])=>{
            const p=editorWorldPoint(o,x,y);return [p.x,p.y];
          });
          if(Boolean(o.flipX)!==Boolean(o.flipY))polygon.reverse();
          result.push({polygon,o,source});
        }
      } else if(o.type==="water"||o.type==="waterTank"){
        for(const collider of editorWaterMachineSurfaces(this,o))result.push({
          polygon:editorBlockPolygons(collider)[0],o,source:collider.iceSurface?collider:source
        });
      } else if(["moving","lift","bridge","echo","spring","gate","keyGate","shadowGate","rotating","dropBlock"].includes(o.type)) {
        if(o.doorArt){
          const allowed=forShadow?o.doorAccess!=="hero":o.doorAccess!=="shadow";
          if(allowed&&state.value>=.96)continue;
          const part={...o};
          if(allowed&&["doorLift","doorBars"].includes(o.doorArt))part.h*=1-state.value;
          for(const polygon of editorBlockPolygons(part))result.push({polygon,o,source});
          continue;
        }
        if(forShadow&&["gate","keyGate","shadowGate"].includes(o.type))continue;
        if((o.type==="gate"||o.type==="keyGate")&&state.value>.94)continue;
        if(o.type==="echo"&&!forShadow)continue;
        if(o.type==="bridge"&&!(o.terrainSkin&&editorTerrainSkin(o))&&state.value<(o.assetStyle==="ropeWalkway"?1/o.w:.1))continue;
        let collider={...editorSurfaceHostGeometry(o,state)};
        if(o.type==="gate"||o.type==="keyGate")collider.h=o.h*(1-state.value);
        for(const polygon of editorBlockPolygons(collider))result.push({polygon,o,source});
      }
    }
    return result;
  }
  brushContact(o,person,y){
    if(editorPointInBlock({x:person.x,y},o)||editorPointInBlock({x:person.x,y:y-3},o)||
      editorPointInBlock({x:person.x,y:y+1},o))return true;
    if(!editorBrushIsSolid(o))return false;
    const edge=editorSurfaceEdge(o,person.x);
    if(!edge)return false;
    const sink=o.behavior==="snow"?(this.states.get(o.id)?.sink||0):0;
    const support=edge.y-(person.crouch?0:Math.abs(edge.slope)*(person.halfWidth||12));
    return y>=support-2&&y<=edge.y+sink+2;
  }
  effectAt(person,y=person.y){
    for(const source of this.level.blocks.filter(o=>!o.roleDecoration&&(o.roleSlip||o.roleSink||editorEffectBehaviors.has(o.behavior))).reverse().sort((a,b)=>Number(b.behavior==="snow")-Number(a.behavior==="snow"))){
      if(!editorLayerActive(this.level,source,this.states,this.time))continue;
      const o=this.objectAt(source);if(o.roleSink)o.behavior="snow";else if(o.roleSlip&&!editorEffectBehaviors.has(o.behavior))o.behavior="ice";
      if(o.brushStroke){
        if(this.brushContact(o,person,y))return {o,y,slope:0};
        continue;
      }
      const edge=editorSurfaceEdge(o,person.x);if(!edge)continue;
      const support=edge.y-(person.crouch?0:Math.abs(edge.slope)*(person.halfWidth||12));
      const sink=o.behavior==="snow"?(this.states.get(o.id)?.sink||0):0;
      if(y>=support-7&&y<=support+sink+8)return {o,y:support,slope:edge.slope};
    }
    return null;
  }
  crawlTerrain(person){
    const runtime=this,terrain=this.actorSolids(),span=50*this.level.start.w/40,samples=[];
    function heightAt(x){
      let best=null;
      for(const {polygon} of terrain)for(let i=0;i<polygon.length;i++){
        const a=polygon[i],b=polygon[(i+1)%polygon.length],dx=b[0]-a[0];if(dx<=.001||x<a[0]||x>b[0])continue;
        let y=a[1]+(x-a[0])*(b[1]-a[1])/dx;const effect=runtime.effectAt({...person,x},y);if(effect?.o.behavior==="snow")y+=runtime.states.get(effect.o.id)?.sink||0;const distance=Math.abs(y-person.y);
        if(distance<75&&(!best||distance<best.distance))best={y,distance};
      }
      return best?.y??null;
    }
    for(let i=0;i<=10;i++){const x=person.x-span+span*2*i/10;samples.push({x,y:heightAt(x)});}
    const left=heightAt(person.x-span*.5),right=heightAt(person.x+span*.5);
    const angle=left!==null&&right!==null?editorClamp(Math.atan2(right-left,span),-1.3,1.3):person.bodyAngle||0;
    return {angle,samples,x:person.x,y:person.renderY??person.y,scaleX:this.level.start.w/40,scaleY:this.level.start.h/80};
  }
  effectsAt(person){
    const result={},snow=this.effectAt(person);
    const sink=snow?.o.behavior==="snow"?(this.states.get(snow.o.id)?.sink||0):0;
    for(const source of this.level.blocks.filter(o=>!o.roleDecoration&&(o.roleSlip||o.roleSink||editorEffectBehaviors.has(o.behavior))).reverse().sort((a,b)=>Number(b.behavior==="snow")-Number(a.behavior==="snow"))){
      if(!editorLayerActive(this.level,source,this.states,this.time))continue;
      const o=this.objectAt(source);
      if(o.brushStroke){
        if(!result[o.behavior]&&this.brushContact(o,person,person.y))result[o.behavior]=o;
        continue;
      }
      const edge=editorSurfaceEdge(o,person.x);if(!edge)continue;
      const y=edge.y-(person.crouch?0:Math.abs(edge.slope)*(person.halfWidth||12)),difference=person.y-y;
      if(difference>=-7&&difference<=sink+8){
        result[o.behavior]??=o;
        if(o.roleSlip)result.ice??={...o,behavior:"ice"};
        if(o.roleSink)result.snow??={...o,behavior:"snow"};
      }
    }
    return result;
  }
  advanceControlledRoute(o,state,control,dt) {
    if(o.mode!=="signal"||!editorControlLinks(o).some(link=>link.customRoute)){
      state.route=null;
      return;
    }
    const terrain=o.type==="boulder"&&o.boulderTerrain;
    const route=state.route??={offset:{x:0,y:0},entry:null,time:0,controlId:null};
    if(!state.active||state.brokenAt!==null)return;
    const profile=control.customRoute?control:o;
    if(route.controlId!==control.id||route.time===0){
      route.controlId=control.id;route.entry=route.offset;route.time=0;
    }
    route.time+=dt;
    route.offset=editorRouteOffset(profile,route.time,terrain,route.entry);

  }
  shiftCrate(piece,dx,dy,terrain) {
    const {o,source}=piece;
    const shifted={...o,x:o.x+dx,y:o.y+dy};
    if(shifted.x<0||shifted.x+shifted.w>this.level.width)return false;
    const body={x:shifted.x+o.w/2,y:shifted.y+o.h,halfWidth:o.w/2,bodyAngle:(o.angle||0)*Math.PI/180};
    if(terrain.some(other=>{
      if(other.source.id===o.id||other.o.type==="oneWay")return false;
      const contact=editorBlockContact(body,o.h,other.polygon);if(!contact)return false;
      if(!editorCarryLoose(this.level,o))return true;
      const b=other.o;return !(contact.ny>.35?b.passBelow:contact.ny<-.35?b.passAbove:contact.nx<0?b.passFromLeft:b.passFromRight);
    }))return false;
    Object.assign(o,shifted);
    if(o.rolePush||o.roleGravity||editorCarryLoose(this.level,o)){
      const polygons=editorBlockPolygons(o);
      let i=0;
      for(const part of terrain)if(part.source===source)part.polygon=polygons[i++];
    }else piece.polygon=editorBlockPolygons(o)[0];
    const state=this.states.get(source.id);state.offsetX=o.x-source.x;state.offsetY=o.y-source.y;if(editorCarryLoose(this.level,o)&&state.released){state.itemX=source.x;state.itemY=source.y;state.carryPlaced=true;state.falling=false;}
    return true;
  }
  carryCrates(previousDecks){
    if(!previousDecks.size)return;
    const terrain=this.solids(false);
    for(const piece of terrain){
      const {o}=piece,state=this.states.get(o.id);
      if(o.type!=="crate"&&!(editorCarryLoose(this.level,o))||state.suspended||state.carrier!=null||(state.fallSpeed??0)<0)continue;
      const bounds=editorObjectBounds(o),bottom=bounds.y+bounds.h;
      for(const [id,before] of previousDecks){
        const contact=editorCrateDeckContact(o,before);
        if(!contact||Math.abs(contact.y-bottom)>1)continue;
        const support=terrain.find(candidate=>candidate.source.id===id);
        if(!support)continue;
        const after=editorSurfaceHostGeometry(support.o,this.states.get(id));
        let dx=after.x-before.x;
        if(after.type==="rotating"){
          const local=editorLocalPoint(before,contact);
          dx=editorWorldPoint(after,local.x,local.y).x-contact.x;
        }
        const next=editorCrateDeckContact({...o,x:o.x+dx},after);
        if(next&&this.shiftCrate(piece,dx,next.y-bottom,terrain)){
          state.fallSpeed=0;state.fallDistance=0;
          break;
        }
      }
    }
  }
  crateLanding(crate,travel,terrain){
    if(travel<=0)return null;
    const bounds=editorObjectBounds(crate),bottom=bounds.y+bounds.h;
    let landing=null;
    for(const {o} of terrain){
      if(o.type!=="spring"&&!editorCrateMovingDecks.has(o.type))continue;
      const contact=editorCrateDeckContact(crate,editorSurfaceHostGeometry(o,this.states.get(o.id)));
      if(contact&&contact.y>=bottom-.01&&contact.y<=bottom+travel&&(!landing||contact.y<landing.y)){
        landing={o,y:contact.y,dy:contact.y-bottom};
      }
    }
    return landing;
  }
  zoneAt(actor,type,height=5) {
    const point={x:actor.x,y:actor.y-height};
    return (editorRuntimeCandidates(this).zones.get(type)||editorNoZoneCandidates).find(o=>{
      if(!o.enabled)return false;
      if(type==="water"&&o.type==="waterTank"){
        const fill=this.states.get(o.id)?.fill??0,local=editorLocalPoint(o,point);
        return fill>0&&local.x>=0&&local.x<=o.w&&local.y<=o.h&&local.y>=o.h*(1-fill/100);
      }
      return o.type===type&&(!editorAirflows.has(type)||this.states.get(o.id)?.active)&&editorPointInBlock(point,o);
    });
  }
  isHotWater(water){
    return water?.type==="waterTank"?this.states.get(water.id)?.warm===true:water?.waterTemperature==="warm";
  }
  checkElementHazards(actor,dt,previousFeet){
    if(this.testInvulnerable){
      this.burns=0;this.breath=0;this.breathLimit=0;
      actor.lavaContact=null;actor.lavaHitAt=null;
      return false;
    }
    const hero=this.controlled===0,protectedNow=this.time<this.protectedUntil;
    let lava=null,surface=null;
    if(hero){
      for(const zone of this.level.objects){
        if(!zone.enabled||zone.type!=="lava"||this.states.get(zone.id)?.cooled)continue;
        const bounds=zone.flipX||zone.flipY?{...zone,flipX:false,flipY:false}:zone;
        const feet=editorLocalPoint(bounds,actor);
        const previous=editorLocalPoint(bounds,previousFeet);
        if(previous.y<=0&&feet.y>=0&&feet.y!==previous.y){
          const x=previous.x+(feet.x-previous.x)*(-previous.y/(feet.y-previous.y));
          if(x>=0&&x<=zone.w){lava=zone;surface=editorWorldPoint(bounds,x,0);break;}
        }
        if(feet.x>=0&&feet.x<=zone.w&&feet.y>=-1e-8&&feet.y<=zone.h){
          lava=zone;break;
        }
      }
    }
    const lavaId=lava?.id??null;
    if(lavaId!==actor.lavaContact){
      actor.lavaContact=lavaId;
      actor.lavaHitAt=null;
    }
    if(lava&&!protectedNow){
      const elapsed=this.time-(actor.lavaHitAt??this.time);
      const stuck=actor.lavaHitAt!=null&&elapsed>=.12&&actor.vy>=0;
      const repeat=lava.lavaInterval>0&&elapsed>=lava.lavaInterval;
      if(actor.lavaHitAt==null||stuck||repeat){
        actor.lavaHitAt=this.time;
        this.burns++;
        if(surface){actor.x=surface.x;actor.y=surface.y;actor.renderY=surface.y;}
        const fatal=stuck||this.burns>=lava.lavaHits;
        const text=fatal?"Popálení lávou. Ztrácíš život.":"Popálení lávou · "+this.burns+" / "+lava.lavaHits;
        this.notice=text;
        this.elementNotice={text,until:this.time+2.5};
        actor.lavaFlinchAt=this.time;
        actor.lavaFlinchDirection=-(Math.sign(actor.vx)||actor.facing||1);
        if(fatal){
          this.die(text,"lava",actor);return true;
        }
        actor.vy=-285;
        actor.grounded=false;actor.crouch=false;actor.climbing=false;actor.motion="jump";
        actor.shortJumpPending=false;actor.jumpImpact=false;
        this.surface=null;
      }
    }
    const touchingWater=hero&&!protectedNow?this.zoneAt(actor,"water",1):null;
    const hotJet=hero&&!protectedNow&&editorActorInHotJet(actor,this.level.start,this.hotJets);
    if(this.isHotWater(touchingWater)||hotJet){
      const message="Opařila tě horká voda.";
      this.elementNotice={text:message,until:this.time+2.5};
      this.die(message,"scald",actor);this.elementDeath.scaldDuration=touchingWater?.scaldDuration??1.28;
      return true;
    }
    const headHeight=(actor.crouch?26:56)*this.level.start.h/80;
    const water=hero&&!protectedNow?this.zoneAt(actor,"water",headHeight):null;
    this.breath=water?this.breath+dt:0;
    this.breathLimit=water?.breathTime??0;
    if(water&&this.breath>=this.breathLimit){
      const text="Utopil ses. Ztrácíš život.";
      this.elementNotice={text,until:this.time+2.5};
      const local=editorLocalPoint(water,actor);
      const fill=water.type==="waterTank"?this.states.get(water.id).fill:100;
      const surface=editorWorldPoint(water,editorClamp(local.x,0,water.w),water.h*(1-fill/100));
      this.die(text,"water",actor,surface);return true;
    }
    return false;
  }
  usePortal(actor,previousX,previousY=actor.y) {
    const portals=this.level.objects.filter(o=>o.enabled&&o.type==="portal").map(o=>this.objectAt(o));
    const scale=this.level.start.h/80,probe={x:actor.x,y:actor.y-12*scale};
    const inside=portals.filter(o=>editorPointInBlock(probe,o));
    const entry=inside.find(o=>o.portalTarget&&portals.some(dst=>dst.id===o.portalTarget&&dst!==o))||inside[0];
    if(actor.portalLock){
      const last=portals.find(o=>o.id===actor.portalLock);
      const bounds=last&&editorObjectBounds(last),margin=36*scale;
      const nearby=bounds&&probe.x>=bounds.x-margin&&probe.x<=bounds.x+bounds.w+margin&&
        probe.y>=bounds.y-margin&&probe.y<=bounds.y+bounds.h+margin;
      if(entry||nearby||this.time<(actor.portalReadyAt??0))return false;
      actor.portalLock=false;
    }
    if(!entry)return false;
    const offsets={right:actor.x-previousX,left:previousX-actor.x,down:actor.y-previousY,up:previousY-actor.y};
    if(offsets[entry.portalDirection]<=0)return false;
    const destination=portals.find(o=>o.id===entry.portalTarget&&o.id!==entry.id);
    if(!destination){
      if(this.testInvulnerable&&this.level.groups?.some(g=>g.members.includes(entry.id)))
        this.notice="Portál nemá platný cíl. Ve skupině otevři Vazby a vyber cílový portál.";
      return false;
    }
    const body=(actor.crouch?40:64)*scale,half=actor.halfWidth||12;
    const {x,y,vx,vy,dx,dy}=editorPortalExitPose(destination,actor,body);
    const terrain=this.actorSolids(this.solids(this.controlled===1)).filter(({o})=>o.type!=="oneWay"&&(!o.brushStroke||o.brushCollision==="block"));
    const exit=[0,4,10,20,36,54,76].map(distance=>({x:x+dx*distance,y:y+dy*distance})).find(p=>
      p.x>=half&&p.x<=this.level.width-half&&p.y>=body&&p.y<=this.level.height&&
      !terrain.some(({polygon})=>(editorBlockContact({...actor,...p,bodyAngle:0},body,polygon)?.depth??0)>.05));
    if(!exit){this.notice="Výstup portálu je zablokovaný.";return false;}
    const hose=this.heldHose();
    const tap=hose&&this.level.objects.find(o=>o.id===this.states.get(hose.id).tapId&&o.type==="waterTap"&&o.enabled);
    if(tap&&!this.hoseReaches(hose,tap,{...actor,...exit})){
      this.notice="Připojená hadice portálem nedosáhne. Polož ji klávesou R.";
      return false;
    }
    this.states.get(entry.id).portalPulseAt=this.time;
    this.states.get(destination.id).portalPulseAt=this.time;
    Object.assign(actor,{...exit,vx,vy,renderY:exit.y,cameraFollowY:exit.y,stairCameraY:null,stairWalkUntil:null,grounded:false,portalLock:destination.id,portalReadyAt:this.time+.7,
      portalAt:this.time,portalDuration:destination.portalEffect==="none"?0:destination.portalDuration,
      portalVx:vx,portalVy:vy,climbing:false,ropeClimb:null,plantClimb:null,groundSlide:null,bodyAngle:0,
      jumpImpact:false,shortJumpPending:false,jumpGroundAt:-Infinity,jumpQueuedUntil:-Infinity});
    this.surface=null;
    this.notice="Průchod portálem.";
    return true;
  }
  applyShadowPad(o) {
    if(this.level.shadowFollow){
      this.level.shadowDelay=editorClamp(Number(o.shadowPadDelay)||2,.2,15);
      this.notice="Stín tě teď následuje se zpožděním "+this.level.shadowDelay+" s. Q přepne ovládání.";
      return;
    }
    const mode=o.shadowPadMode==="switch"?"switch":"replay";
    if(mode!==this.level.companionMode){
      this.level.companionMode=mode;
      this.echo=null;
      this.history=[];this.events=[];this.eventIndex=0;
      if(mode==="switch"){
        const companion={...this.actor,x:this.actor.x-22,vx:0,vy:0,pose:null,direction:0,surface:null,portalLock:true};
        this.actors=[this.actor,companion];
      }
    }
    this.level.shadow=true;
    if(mode==="replay")this.level.shadowDelay=editorClamp(Number(o.shadowPadDelay)||2,.2,15);
    this.notice=mode==="switch"?"Stín je samostatný. Přepni na něj pomocí ⇄ nebo Q.":"Stín teď opakuje tvůj pohyb se zpožděním "+this.level.shadowDelay+" s.";
  }
  advanceBoulder(o,state,dt) {
    if(state.brokenAt!==null){
      if(o.respawn>0&&this.time-state.brokenAt>=o.respawn)Object.assign(state,{brokenAt:null,boulderY:o.y,boulderVy:0,motion:0,route:null});
      return;
    }
    const previous=state.boulderY??o.y;
    const velocity=(state.boulderVy||0)+1100*dt;
    const next=previous+velocity*dt;
    const x=o.x+o.w/2+(state.route?.offset||editorRouteOffset(o,state.motion,true)).x;
    const floors=this.level.blocks.filter(b=>b.enabled&&!b.coverageGeometry&&!b.brushStroke&&this.states.get(b.id).brokenAt===null);
    const edge=floors.map(b=>editorSurfaceEdge(b,x)).filter(e=>e&&e.y>=previous+o.h-(Math.abs(e.slope||0)*o.speed*dt+2)&&e.y<=next+o.h).sort((a,b)=>a.y-b.y)[0];
    state.boulderY=edge?edge.y-o.h:next;
    state.boulderVy=edge?0:velocity;
    if(edge&&o.boulderBreak&&velocity>=300)state.brokenAt=this.time;
    if(state.boulderY>this.level.height+o.h)Object.assign(state,{boulderY:o.y,boulderVy:0,motion:0,route:null});
  }
  revealItem(item,state,x,y,delay=0){
    const revealAt=this.time+delay;
    const duration=editorRevealEffects[editorRevealEffect(item)].duration;
    Object.assign(state,{released:true,itemX:editorClamp(x,0,this.level.width-item.w),itemY:y,itemVy:0,falling:true,
      revealAt,revealUntil:revealAt+duration});
  }
  releaseContents(container) {
    let index=0;
    for(const item of this.level.objects){
      if(!item.enabled||!editorCollectors.has(item.type))continue;
      const state=this.states.get(item.id);
      if(state.released||state.collectedAt!==null)continue;
      const linked=item.containerId===container.id;
      if(!linked&&(!editorCoverContains(container,editorWorldPoint(item,item.w/2,item.h/2))||
        editorItemCover(this.level,item,this.states,this.time,o=>this.objectAt(o))?.id!==container.id))continue;
      const offset=index===0?0:Math.ceil(index/2)*(index%2?1:-1)*Math.max(18,Math.min(32,item.w*.8));
      const base=editorWorldPoint(container,editorClamp(container.w/2+offset,0,container.w),container.h);
      const delay=Math.min(.3,index*.10)+(container.type==="tree"?Math.min(.36,container.animation*.42):0);
      if(linked||container.type==="chest"){
        const y=container.type==="chest"?container.y-item.h:base.y-(container.type==="dropChute"?0:item.h);
        this.revealItem(item,state,base.x-item.w/2,y,delay+(container.type==="chest"?.20:0));
        if(container.type==="chest")state.falling=false;
      }
      else {
        const pose=this.objectAt(item);
        this.revealItem(item,state,pose.x,pose.y,delay);
      }
      index++;
    }
  }
  advanceDroppedItems(dt) {
    for(const item of this.level.objects){
      if(!item.enabled||!editorCollectors.has(item.type))continue;
      const state=this.states.get(item.id);
      if(!state.falling||state.collectedAt!==null||editorCarryLoose(this.level,item)&&state.carryPlaced)continue;
      const o=this.objectAt(item),foot=o.y+o.h;
      state.itemVy=Math.min(750,(state.itemVy||0)+1100*dt);
      const nextFoot=foot+state.itemVy*dt,x=o.x+o.w/2;
      const floor=this.level.blocks.filter(b=>!b.roleDecoration&&!b.coverageGeometry&&!b.brushStroke&&editorLayerActive(this.level,b,this.states,this.time))
        .map(b=>editorSurfaceEdge(b.roleGravity||b.rolePush?this.objectAt(b):b,x)?.y).filter(y=>y>=foot-.1&&y<=nextFoot).sort((a,b)=>a-b)[0];
      if(floor!==undefined){state.itemY=floor-o.h;state.itemVy=0;}
      else if(nextFoot>this.level.height+120){state.itemY=this.spawn.y-o.h;state.itemX=this.spawn.x;state.itemVy=0;}
      else state.itemY=nextFoot-o.h;
    }
  }
  collapseOnStep(solid,coating,actor,previousY){
    const host=coating?.surfaceHostId&&editorSurfaceHost(this.level,coating);
    const contacts=[solid,coating,host].filter(Boolean);
    if(actor.y>=previousY-1){
      for(const source of this.stepCollapseObjects){
        if(!source.enabled||contacts.some(o=>o.id===source.id))continue;
        const edge=editorSurfaceEdge(this.objectAt(source),actor.x);
        if(edge&&previousY<=edge.y+2&&actor.y>=edge.y-2)contacts.push(source);
      }
    }
    const groups=this.level.groups||[];
    const ids=new Set();
    for(const contact of contacts){
      const group=groups.find(entry=>entry.members.includes(contact.id));
      if(group?.breakOnStep)for(const id of group.members)ids.add(id);
      if(editorCollapsesOnStep(contact))ids.add(contact.id);
    }
    if(!ids.size)return;
    const broken=[...this.level.blocks,...this.level.objects].filter(o=>ids.has(o.id)&&o.enabled&&this.states.get(o.id).brokenAt===null);
    for(const o of broken)this.releaseContents(this.objectAt(o));
    for(const o of broken){
      const state=this.states.get(o.id);
      Object.assign(state,{brokenAt:this.time,breakDelay:0,stepCollapsed:true});
      if(o.type!=="block")o.enabled=false;
      this.signals.delete(o.id);
    }
    if(broken.some(o=>editorEnemyKinds[o.type]))this.enemies=this.enemies.filter(o=>o.enabled);
  }
  advanceMechanisms(dt,demo=null) {
    for(const block of this.level.blocks){
      const state=this.states.get(block.id);
      if(!block.enabled||!block.breakOnSignal||state.brokenAt!==null||!editorSignal(block,demo?.id===block.id?demo.age:this.time,this.signals))continue;
      this.releaseContents(block);
      state.brokenAt=this.time;state.breakDelay=0;
    }
    for(const o of this.level.objects) {
      const s=this.states.get(o.id);
      const control=editorActiveControl(o,this.signals);
      const randomDelay=o.type==="dropBlock"&&o.mode==="timer"?(s.dropTimingSeed??0)*editorClamp(Number(o.randomStartDelay)||0,0,60):0;
      const clock=demo?.id===o.id?demo.age:this.time-randomDelay;
      const simulate=demo?.id===o.id&&o.enabled&&(o.mode==="off"||o.mode==="signal"&&!editorControlLinks(o).length);
      const wasActive=s.active;
      s.active=o.type==="keyGate"?o.enabled&&Boolean(s.unlockedWith):
        simulate?demo.contact:editorSignal(o,clock,this.signals,control);
      if(o.doorArt){
        if(!this.signals.wired?.has(o.id)){
        if(o.mode==="manual")s.active=!!s.toggled;
        if(o.mode==="near")s.active=this.actors.some((a,i)=>a&&(i===0||this.level.shadow)&&editorOperatorAllows(o,i===1)&&
          Math.abs(a.x-o.x-o.w/2)<o.w/2+55&&a.y>=o.y-15&&a.y<=o.y+o.h+75);
        if(o.doorSource&&o.doorSource!==o.id)s.active=!!this.states.get(o.doorSource)?.active;
        if(o.doorClose>0){
          if(s.active)s.holdUntil=clock+o.doorClose;
          if(!o.doorSource&&o.mode==="manual"&&clock>=s.usedAt+o.doorClose+o.animation)s.toggled=s.active=false;
          if(o.mode==="near"||o.mode==="signal")s.active=s.active||clock<s.holdUntil;
        }
        }
        if(demo?.id===o.id)s.active=demo.contact;
        if(!s.active&&s.value>=.96&&this.actors.some((a,i)=>a&&(i===0||this.level.shadow)&&a.x>o.x-11&&a.x<o.x+o.w+11&&a.y>o.y+1&&a.y<o.y+o.h+55))s.active=true;
        if(!o.enabled)s.active=false;
      }
      if(s.alarmUntil>this.time&&o.enabled)s.active=true;
      const lockedDoor=o.doorArt&&o.lockKind&&!s.solved;
      if(lockedDoor)s.active=false;
      if(editorFireStyle(o)&&!(s.fireLit??(o.fireStartsLit!==false)))s.active=false;
      if(o.type==="rope"&&(s.ropeAngle||s.ropeAngularSpeed)&&!this.actors.some(actor=>actor.ropeClimb?.id===o.id)){
        const post=editorRopePost(this,o);
        if(post){
          const line=editorRopeLine(o,post);
          if(o.enabled&&editorRopeCanSwing(o,line)&&Math.abs(s.ropeAngle)+Math.abs(s.ropeAngularSpeed)>.006)
            Object.assign(s,editorRopeSwingStep(line,s,0,dt));
          else s.ropeAngle=s.ropeAngularSpeed=0;
        }
      }
      if(o.type==="lamp"&&s.active&&!wasActive)s.lightStarted=clock;
      if(o.type==="dropChute"&&s.active&&!s.opened){s.opened=true;s.usedAt=this.time;this.releaseContents(o);}
      if(o.type==="bridge"&&o.bridgeWinchId){
        s.value=o.enabled?editorWinchBridge(this,o):0;
        s.active=s.value>0;
        continue;
      }
      if(o.type==="moving"&&o.rideRopeId){
        if(!editorRidePose(this,o,s)){s.active=false;s.motion=0;}
      }else if(editorHasRoute(o))this.advanceControlledRoute(o,s,control||{id:null},dt);
      const cycle=o.enabled&&!lockedDoor&&!(s.alarmUntil>this.time)?editorAlwaysCycle(o,clock):null;
      const target=Number(s.active&&(o.type!=="lamp"||clock-(s.lightStarted??clock)>=(o.lightDelay||0))),response=dt/Math.max(.05,o.animation);
      if(cycle!=null)s.value=o.inverse?1-cycle:cycle;
      else s.value+=editorClamp(target-s.value,-response,response);
      if(s.active&&s.brokenAt===null)s.motion+=dt;
      if(o.enabled&&o.type==="boulder"&&o.boulderTerrain)this.advanceBoulder(o,s,dt);
    }
  }
  pressureContact(person,o){
    if(!person?.grounded)return false;
    const p=editorLocalPoint(o,{x:person.x,y:person.y});
    const edge=Math.min(3,o.w*.08);
    if(p.x<edge||p.x>o.w-edge)return false;
    return p.y>=-9&&p.y<=o.h+9||o.snowMode==="through"&&this.standingOnSnow(person,this.snowCover(o));
  }
  standing(person,o,offset=.5) {
    if(!person)return false;
    const p=editorLocalPoint(o,{x:person.x,y:person.y});
    if(p.x<=o.w*(offset-.25)||p.x>=o.w*(offset+.25))return false;
    if(o.snowMode==="blocked"&&this.snowCover(o))return false;
    return p.y>=-7&&p.y<=o.h+7||o.snowMode==="through"&&this.standingOnSnow(person,this.snowCover(o));
  }
  cooperativeContact(person,o,index) {
    if(!person?.grounded||this.snowBlocksUse(o))return false;
    const point=editorLocalPoint(o,{x:person.x,y:person.y});
    const cap=editorCooperativeCap(o,index,false),down=editorCooperativeCap(o,index,true);
    const tolerance=Math.min(3,o.h*.12);
    const onCap=point.x>=cap.left&&point.x<=cap.right&&point.y>=cap.top-tolerance&&point.y<=down.top+tolerance;
    return onCap||o.snowMode==="through"&&point.x>=cap.left&&point.x<=cap.right&&
      this.standingOnSnow(person,this.snowCover(o));
  }
  heldHose(){
    return this.level.objects.find(o=>o.enabled&&o.type==="waterHose"&&this.states.get(o.id).holder===this.controlled);
  }
  dropHose(){
    const hose=this.heldHose();
    if(!hose||this.won||this.lost||this.elementDeath)return;
    const state=this.states.get(hose.id),nozzle=this.hoseAtHand(hose,this.actor);
    state.hosePose={...nozzle,y:this.actor.y-nozzle.h};
    state.holder=null;
    this.notice="Tryska položena.";
  }
  hoseAtHand(hose,actor){
    const facing=actor.facing||1,scaleX=this.level.start.w/40,scaleY=this.level.start.h/80;
    const w=Math.min(hose.w,30),h=Math.min(hose.h,14);
    return {...hose,w,h,x:actor.x+facing*13*scaleX-w/2,
      y:actor.y-(actor.crouch?18:32)*scaleY-h/2,angle:0,flipX:facing<0,flipY:false};
  }
  hosePath(hose,tap,pose,obstacles){
    const outlet=editorWaterOutlet(tap),inlet=editorWorldPoint(pose,0,pose.h/2);
    const state=this.states.get(hose.id);
    const nearby=obstacles??editorHoseObstacles(this.solids(false),outlet,hose.hoseLength+48);
    return editorHosePath(outlet,inlet,nearby,state.hoseBends);
  }
  hoseReaches(hose,tap,actor){
    const route=this.hosePath(hose,tap,this.hoseAtHand(hose,actor));
    return Boolean(route&&editorCableDistance(route)<=hose.hoseLength+.001);
  }
  limitHoseReach(actor,previous){
    const hose=this.heldHose();
    if(!hose)return;
    const state=this.states.get(hose.id);
    const tap=this.level.objects.find(o=>o.id===state.tapId&&o.type==="waterTap"&&o.enabled);
    if(!tap)return;
    const obstacles=editorHoseObstacles(this.solids(false),editorWaterOutlet(tap),hose.hoseLength+48);
    const distance=pose=>{
      const route=this.hosePath(hose,tap,this.hoseAtHand(hose,pose),obstacles);
      return route?editorCableDistance(route):Infinity;
    };
    const reaches=person=>{
      const length=distance(person);
      if(length<=hose.hoseLength+.001)return true;
      // Changing stance moves the nozzle even when the feet stay in place.
      return person.crouch&&length<=hose.hoseLength+14*this.level.start.h/80+.001&&
        distance({...person,crouch:false})<=hose.hoseLength+.001;
    };
    if(reaches(actor))return;
    if(actor.facing!==previous.facing&&!reaches({...actor,x:previous.x,y:previous.y})){
      actor.facing=previous.facing;
      if(reaches(actor))return;
    }
    const dx=actor.x-previous.x,dy=actor.y-previous.y;
    let low=0,high=1;
    const origin={...actor,x:previous.x,y:previous.y};
    if(!reaches(origin)){
      // Moving terrain can stretch an already connected hose. Let the player backtrack.
      const oldLength=distance(origin);
      if(oldLength===Infinity||distance(actor)<oldLength)return;
    }else{
      for(let i=0;i<12;i++){
        const t=(low+high)/2;
        if(reaches({...actor,x:previous.x+dx*t,y:previous.y+dy*t}))low=t;
        else high=t;
      }
    }
    actor.x=previous.x+dx*low;
    actor.y=previous.y+dy*low;
    if(dx)actor.vx=0;
    if(dy){
      actor.vy=0;
      actor.grounded=previous.grounded&&Math.abs(actor.y-previous.y)<.05&&Math.abs(actor.x-previous.x)<.05;
      this.surface=actor.grounded?previous.surface:null;
    }
    this.notice="Hadice je napnutá.";
  }
  advanceWater(dt){
    const objects=new Map(this.level.objects.filter(o=>o.enabled&&editorWaterParts.has(o.type)).map(o=>[o.id,o]));
    this.hotJets=[];
    const flames=[];
    for(const source of this.level.objects){
      if(!source.enabled||!editorFireStyle(source))continue;
      const state=this.states.get(source.id);
      if(!state.active||state.value<=.04||state.fireExtinguishedAt!=null)continue;
      const candle=source,point=this.firePoint(source),pool=this.zoneAt(point,"water",0);
      if(candle.fireWater!==false&&pool&&(!candle.fireWaterSourceId||candle.fireWaterSourceId===pool.id)&&
         !(this.states.get(pool.id).freezeUntil>this.time))this.extinguishFire(candle,state);
      else flames.push({candle,point,state,radius:Math.max(3,Math.min(11,candle.w*.23))});
    }
    if(!objects.size&&!flames.length)return;
    const inflows=new Map(),connectedTaps=new Set(),routes=new Map();
    const waterMachines=this.level.objects.filter(o=>o.enabled&&["waterSplitter","waterWheel","planter"].includes(o.type));
    const frozenPools=this.level.objects.filter(o=>o.enabled&&["water","waterTank"].includes(o.type)&&this.states.get(o.id).freezeUntil>this.time);
    for(const device of waterMachines)if(device.type==="waterSplitter")Object.assign(this.states.get(device.id),{hasFlow:false,branchJet:null});
    const tanks=[...objects.values()].filter(o=>o.type==="waterTank");
    const lavaZones=this.level.objects.filter(o=>o.enabled&&o.type==="lava");
    const cooling=new Set(),melting=new Map();
    const meltGroups=new Map(),groupMembers=new Map();
    for(const group of this.level.groups||[])if(group.meltTogether){
      groupMembers.set(group.id,[]);
      for(const id of group.members)meltGroups.set(id,group);
    }
    const meltable=[];
    for(const source of this.level.blocks){
      const group=editorSharedMeltMember(source)?meltGroups.get(source.id):null;
      if(!(group||source.roleCold||editorIceCanMelt(source)||source.meltWithFire===true&&flames.length)||
         !editorLayerActive(this.level,source,this.states,this.time))continue;
      const block=this.objectAt(source);
      if(group)groupMembers.get(group.id).push(block);
      meltable.push({block,water:Boolean(group||editorIceCanMelt(source)),
        coating:block.surfaceVisual==="coating"?editorCoatingPolygons(block):null});
    }
    const solidBlocks=this.level.blocks.filter(b=>b.enabled&&!b.waterPassThrough&&(b.waterPassThrough===false||!editorEffectBehaviors.has(b.behavior)||b.behavior==="ice"&&b.surfaceVisual!=="coating")&&
      !editorBlockGone(b,this.states.get(b.id),this.time)).map(b=>b.roleGravity||b.rolePush?this.objectAt(b):b);
    for(const door of this.level.objects)if(door.enabled&&door.doorArt&&!door.waterPassThrough&&this.states.get(door.id).value<.96&&this.states.get(door.id).brokenAt===null)solidBlocks.push(door);
    let tapSolids;
    // A jet samples each pixel. Build hit geometry once per simulation step.
    const jetShapes=new Map();
    function jetContains(point,obj){
      let polygons=jetShapes.get(obj);
      if(!polygons){
        polygons=editorBlockPolygons(obj);
        jetShapes.set(obj,polygons);
      }
      for(const polygon of polygons)if(insidePolygon(point,polygon))return true;
      return false;
    }
    const decor=solidBlocks.filter(o=>o.roleDecoration);
    const receiveJet=(jet,tap,warm,onDevice,vertical=false,sourceId=tap.id)=>{
      let blockers;
      if(vertical){
        const terrainIds=new Set(solidBlocks.map(block=>block.id));
        tapSolids??=this.solids(false).filter(({source})=>
          terrainIds.has(source.id)||editorBuiltDeckTypes.has(source.type)||["oneWay","crate","metalWeight"].includes(source.type));
        const x=jet(0).x;
        blockers=tapSolids.filter(({polygon})=>
          polygon.some(([left])=>left<=x)&&polygon.some(([right])=>right>=x)).map(({polygon})=>({
            polygon,top:Math.min(...polygon.map(([,y])=>y)),bottom:Math.max(...polygon.map(([,y])=>y))
          }));
      }
      const start=jet(0),end=jet(1);
      const samples=Math.max(40,Math.ceil((jet.distance??Math.hypot(end.x-start.x,end.y-start.y))/(vertical?1:2)));
      for(let i=0;i<=samples;i++){
        const fraction=i/samples,point=jet(fraction);
        const device=waterMachines.find(o=>jetContains(point,o));
        if(device){
          editorMachineWet(this,device,tap.waterRate,warm,dt,routes);
          onDevice?.(device);
          return fraction;
        }
        const frozen=frozenPools.find(o=>editorWaterMachineSurfaces(this,o).some(b=>b.iceSurface&&jetContains(point,b)));
        if(frozen){
          if(warm)this.states.get(frozen.id).freezeUntil=0;
          return fraction;
        }
        if(meltable.length){
          const target=meltable.find(({block,coating,water})=>(warm?water:block.roleCold)&&(coating?
            coating.some(polygon=>insidePolygon(point,polygon)):jetContains(point,block)));
          if(target){melting.set(target.block,point);if(!target.block.waterPassThrough)return fraction;}
        }
        const hitSolid=vertical
          ?blockers.some(({polygon,top,bottom})=>point.y>=top&&point.y<=bottom&&insidePolygon(point,polygon))
          :solidBlocks.some(b=>jetContains(point,b));
        if(hitSolid||vertical&&decor.some(b=>jetContains(point,b)))return fraction;
        for(const flame of flames){
          if(flame.candle.fireWater!==false&&flame.state.fireExtinguishedAt==null&&(!flame.candle.fireWaterSourceId||
             flame.candle.fireWaterSourceId===sourceId||flame.candle.fireWaterSourceId===tap.id)&&
             Math.abs(point.x-flame.point.x)<=flame.radius&&Math.abs(point.y-flame.point.y)<=flame.radius)
            this.extinguishFire(flame.candle,flame.state);
        }
        const enemy=this.enemies.length&&editorEnemyAt(this,point);
        if(enemy&&editorEnemyHit(this,enemy,"water"))return fraction;
        const lava=lavaZones.find(o=>jetContains(point,o));
        if(lava){
          if(lava.waterCanCool&&!this.states.get(lava.id).cooled){
            const state=this.states.get(lava.id);
            if(this.time-(state.steamAt??-100)>.25)this.steamStartedAt=this.time;
            state.steamAt=this.time;
            state.steamPoint=editorLocalPoint(lava,point);
            cooling.add(lava);
          }
          return fraction;
        }
        const tank=tanks.find(o=>jetContains(point,o));
        if(!tank)continue;
        const inflow=inflows.get(tank.id)||{rate:0,warm:false};
        inflow.rate+=tap.waterRate;
        if(warm)inflow.hotRate=(inflow.hotRate||0)+tap.waterRate;
        inflows.set(tank.id,inflow);
        if(vertical)this.states.get(tap.id).streamTank=tank.id;
        return fraction;
      }
      return 1;
    };
    const spray=(jet,tap,warm,onDevice,vertical=false,sourceId=tap.id)=>{
      if(vertical)this.states.get(tap.id).streamTank=null;
      const limit=receiveJet(jet,tap,warm,onDevice,vertical,sourceId);
      if(warm&&tap.hotJetHazard)this.hotJets.push({jet,limit});
      return limit;
    };
    for(const tap of objects.values()){
      if(tap.type!=="waterTap")continue;
      const state=this.states.get(tap.id);
      if(pipeKind(tap)){Object.assign(state,{waterOpen:false,freeStream:false,pipedTo:null,warm:false});continue;}
      state.warm=editorWaterIsHot(tap,this.signals);
      const powered=this.signals.wired?.has(tap.id);
      state.waterOpen=tap.controlArt==="aqua6"?Boolean(powered?this.signals.wired.get(tap.id):tap.mode!=="always"&&state.active):
        state.active&&(powered||tap.mode!=="always"||state.toggled);
      if(tap.pipeValve&&!this.signals.get(tap.pipeValve))state.waterOpen=false;
    }
    for(const hose of objects.values()){
      if(hose.type!=="waterHose")continue;
      const state=this.states.get(hose.id);
      if(state.holder!=null){
        const holder=state.holder===this.controlled?this.actor:this.actors[state.holder];
        state.hosePose=this.hoseAtHand(hose,holder);
      }
      const tap=objects.get(state.tapId);
      const source=tap?.type==="waterTap"?this.states.get(tap.id):null;
      state.flowing=false;state.jetLimit=1;
      if(!source||!state.hosePose)continue;
      const route=this.hosePath(hose,tap,state.hosePose);
      state.hosePath=route;
      if(route)state.hoseBends=route.slice(1,-1);
      connectedTaps.add(tap.id);
      state.flowing=Boolean(route&&source.waterOpen&&tap.waterRate>0);
      state.warm=source.warm;
      if(state.flowing)state.jetLimit=spray(editorWaterJet(hose,state.hosePose),tap,state.warm,null,false,hose.id);
    }
    const plumbing=new Map([...objects,...waterMachines.map(o=>[o.id,o])]);
    const send=(start,rate,warm,origin)=>{
      const visited=new Set();
      let next=start;
      while(next&&!visited.has(next)){
        visited.add(next);
        const part=plumbing.get(next);if(!part?.enabled)return;
        const s=this.states.get(next);
        if(pipeKind(part)){
          if(pipeKind(part)==="stop"&&!s.toggled)return;
          if(part.pipeValve&&!this.signals.get(part.pipeValve))return;
          s.waterOpen=true;s.warm=warm;
          if(part.pipeTarget&&pipeKind(part)!=="end"){
            s.pipedTo=part.pipeTarget;next=part.pipeTarget;continue;
          }
          s.freeStream=true;
          s.jetLimit=spray(editorTapJet(part,this.level.height),{...part,waterRate:rate,hotJetHazard:origin.hotJetHazard},warm,null,true,origin.id);
          return;
        }
        if(part.type==="waterSplitter"){
          if(this.time<(s.switchUntil??0))return;
          const key=(s.branch??part.startBranch)==="a"?"branchA":"branchB";
          s.hasFlow=true;s.warm=warm;next=part[key];
          if(next&&!plumbing.has(next)){
            const target=editorMachineFind(this,next);
            if(target)receiveJet(()=>editorMachinePoint(target),{id:part.id,waterRate:rate},warm);
          }else if(!next){
            const a=pipeOut(part,key),jet=t=>({x:a.x,y:a.y+Math.max(0,this.level.height-a.y)*t});
            const limit=spray(jet,{...part,waterRate:rate,hotJetHazard:origin.hotJetHazard},warm,null,true,origin.id);
            s.branchJet=[a,jet(limit),warm];
          }
          continue;
        }
        if(part.type==="waterTank"){
          if(s.freezeUntil>this.time)return;
          const total=inflows.get(next)||{rate:0};
          total.rate+=rate;if(warm)total.hotRate=(total.hotRate||0)+rate;
          inflows.set(next,total);
        }else editorMachineWet(this,part,rate,warm,dt,routes);
        return;
      }
    };
    for(const tap of objects.values()){
      if(tap.type!=="waterTap"||pipeKind(tap))continue;
      const state=this.states.get(tap.id);
      state.freeStream=state.waterOpen&&tap.waterRate>0&&!connectedTaps.has(tap.id);
      state.pipedTo=null;
      if(tap.pipeTarget&&!connectedTaps.has(tap.id)){
        if(state.freeStream){state.pipedTo=tap.pipeTarget;send(tap.pipeTarget,tap.waterRate,state.warm,tap);}
        state.freeStream=false;continue;
      }
      if(state.freeStream)state.jetLimit=spray(editorTapJet(tap,this.level.height),tap,state.warm,device=>{
        if(device.type==="waterSplitter"&&device.inletTap===tap.id)state.pipedTo=device.id;
      },true);
    }
    for(const [id,flow] of routes){
      const o=editorMachineFind(this,id),s=this.states.get(id);
      if(o.controlArt==="aqua3"||pipeKind(editorMachineFind(this,(s.branch??o.startBranch)==="a"?o.branchA:o.branchB))){
        send(id,flow.rate,flow.hotRate>=flow.rate*.35,o);continue;
      }
      if(this.time<(s.switchUntil??0))continue;
      const upper=(s.branch??o.startBranch)==="a";
      s.hasFlow=true;
      const outlet=o.controlArt==="aqua3"?editorWorldPoint(o,o.w*(upper?.14:.86),o.h*.91):editorWorldPoint(o,o.w*.85,o.h*(upper?.2:.8));
      const target=editorMachineFind(this,upper?o.branchA:o.branchB);
      const warm=flow.hotRate>=flow.rate*.35;
      if(target){
        const point=editorMachinePoint(target);
        s.branchJet=[outlet,point,warm];
        if(["waterWheel","planter"].includes(target.type))editorMachineWet(this,target,flow.rate,warm,dt,new Map());
        else receiveJet(()=>point,{id:o.id,waterRate:flow.rate},warm);
      }else{
        const end={x:outlet.x,y:outlet.y+100},jet=t=>editorMachinePos(outlet,end,t);
        s.branchJet=[outlet,jet(receiveJet(jet,{id:o.id,waterRate:flow.rate},warm)),warm];
      }
    }
    if(this.checkTap){
      const id=this.checkTap,src=objects.get(id),seen=new Set();
      this.checkTap=null;
      let part=src,issue="";
      if(src?.waterRate===0)issue="Průtok kohoutku je nastavený na nulu.";
      else if(connectedTaps.has(id))issue="Voda je přesměrovaná do hadice.";
      while(part&&!issue){
        if(seen.has(part.id)){issue="Potrubí vede do uzavřené smyčky.";break;}
        seen.add(part.id);
        const st=this.states.get(part.id);
        if(part.type==="waterSplitter"){
          part=plumbing.get(part[(st.branch??part.startBranch)==="a"?"branchA":"branchB"]);continue;
        }
        if(part.type!=="waterTap")break;
        if(!st.waterOpen){issue=pipeKind(part)==="stop"?"Otevři ventil na trase.":"Přívod vody je uzavřený.";break;}
        if(st.freeStream){
          if(st.jetLimit===0&&!st.streamTank)issue="Výtok je zablokovaný přímo u ústí.";
          else if(st.streamTank)this.notice="Voda teče do nádrže.";
          break;
        }
        const last=part;
        part=plumbing.get(part.pipeTarget);
        if(!part){
          const p=pipeOut(last);
          issue="Chybí spoj za dílem „"+(last.name||last.assetStyle)+"“ ("+Math.round(p.x)+", "+Math.round(p.y)+").";
        }
      }
      if(issue)this.notice=issue;
    }
    const flameHeated=new Set();
    for(const {block,coating} of meltable){
      if(block.meltWithFire!==true||melting.has(block))continue;
      for(const {candle,point,state} of flames){
        if(state.fireExtinguishedAt!=null)continue;
        // The size of the flame determines its local heat. Lamp settings only affect the light.
        const heat=editorClamp(Math.max(candle.w,candle.h)*.9,16,85);
        const local=editorLocalPoint(block,point);
        const lowerEdge=coating?Math.min(block.h,block.coatingThickness||6):block.h;
        const x=editorClamp(local.x,0,block.w),y=editorClamp(local.y,0,lowerEdge);
        if(Math.hypot(local.x-x,local.y-y)>heat)continue;
        melting.set(block,editorWorldPoint(block,x,y));
        flameHeated.add(block);
        break;
      }
    }
    const heatedGroups=new Set();
    for(const [block,point] of melting){
      const state=this.states.get(block.id);
      if(state.brokenAt!==null)continue;
      state.meltSteam={...point,time:this.time};
      const group=editorSharedMeltMember(block)?meltGroups.get(block.id):null;
      if(group&&heatedGroups.has(group.id))continue;
      if(group)heatedGroups.add(group.id);
      const members=(group?groupMembers.get(group.id):[block]).filter(o=>this.states.get(o.id).brokenAt===null);
      const progress=members.reduce((value,o)=>Math.max(value,this.states.get(o.id).melt||0),0)+dt;
      for(const o of members)this.states.get(o.id).melt=progress;
      if(progress<editorMeltDuration(group?group.meltTime:block.meltTime))continue;
      for(const o of members)this.releaseContents(o);
      for(const o of members){
        const memberState=this.states.get(o.id);
        memberState.brokenAt=this.time;
        memberState.breakDelay=0;
        memberState.meltSteam={...(melting.get(o)||editorWorldPoint(o,o.w/2,0)),time:this.time};
      }
      if(flameHeated.has(block))
        this.showInteractionNotice(group?"Oheň roztavil led a sníh ve skupině.":"Oheň roztavil blok.");
      else if(block.roleCold||block.roleArtwork)this.notice="Voda rozpustila prvek.";
      else this.notice=group?"Horká voda rozpustila celou skupinu.":
        block.behavior==="snow"||block.material==="snow"?"Horká voda rozpustila sníh.":"Horká voda rozpustila led.";
    }
    for(const lava of cooling){
      const state=this.states.get(lava.id);
      state.cooling=(state.cooling||0)+dt;
      if(state.cooling>=lava.coolingTime){
        state.cooled=true;
        this.notice="Láva zchladla na pevnou plošinu.";
      }
    }
    for(const tank of objects.values()){
      if(tank.type!=="waterTank")continue;
      const state=this.states.get(tank.id),inflow=inflows.get(tank.id);
      const previousFill=state.fill??tank.initialFill;
      const drain=(tank.drainSource?Boolean(this.signals.get(tank.drainSource)):!inflow)?tank.drainRate:0;
      state.fill=editorClamp(previousFill+dt*((inflow?.rate||0)*tank.fillMultiplier-drain),0,100);
      if(Math.abs(state.fill-100)<1e-8)state.fill=100;
      if(state.fill<1e-8)state.fill=0;
      if(inflow){
        const volume=previousFill+inflow.rate*dt*tank.fillMultiplier;
        state.heat=volume>0?((state.heat??0)*previousFill+(inflow.hotRate||0)*dt*tank.fillMultiplier)/volume:0;
      }
      if(state.fill===0)state.heat=0;
      state.warm=(state.heat??0)>=.35;
      const full=state.fill>=tank.fillThreshold;
      state.pressed=full;
      this.signals.set(tank.id,full);
    }
  }
  completionStats(){
    const items=new Map();
    const total={collected:0,available:0},required={collected:0,available:0};
    for(const object of this.level.objects){
      if((!object.enabled&&!this.states.get(object.id)?.stepCollapsed)||!editorCollectors.has(object.type)||object.type==="rope"&&object.ropePrebound)continue;
      const key=object.type==="collectible"?ratingItemKey(object):object.type;
      const item=items.get(key)||{type:key,collected:0,available:0,...(object.type==="collectible"?{label:object.name||"Sběratelský předmět"}:{})};
      const found=Number(this.collected.has(object.id));
      for(const row of object.required?[item,total,required]:[item,total]){
        row.available++;row.collected+=found;
      }
      items.set(key,item);
    }
    return {duration:this.time,deaths:this.deaths,total,required,stars:items.get("star")||{collected:0,available:0},items:[...items.values()]};
  }
  get lives(){return Math.max(0,editorLifeCount-this.deaths);}
  get lost(){return this.lives===0;}
  die(text,kind="impact",actor=this.actor,surface){
    if(this.won||this.lost||this.elementDeath||actor.roleHidden&&kind==="impact")return;
    if(this.testInvulnerable){
      if(kind!=="fall")return;
      text="Nesmrtelnost · návrat na start nebo kontrolní bod.";
    }else{
      this.elementDeath={kind,actor:{...actor},surface,age:0};
      // PS-c246d280: source death clip + explicit respawn phase; game rules stay authoritative.
      const sourceDuration=typeof EditorPuppetV82!=="undefined"&&EditorPuppetV82.ready()&&EditorPuppetV82.deathRuntimeVisualDuration(kind);
      if(Number.isFinite(sourceDuration)&&sourceDuration>0){
        this.elementDeath.visualDuration=sourceDuration;
        EditorPuppetV82.deathRuntimePrepare(kind).catch(console.warn);
        EditorPuppetV82.deathRuntimePrepare("respawn").catch(console.warn);
      }
      this.deaths++;
    }
    for(const o of this.level.objects){
      // Preserve completed knots across checkpoint respawns. Return loose
      // ends to the bag so that a remote first knot cannot block another rope.
      if(o.type==="rope"&&o.ropeEndPostId&&!o.ropePrebound){
        const knot=this.states.get(o.id);
        if(knot?.boundRopePost&&!knot.secondKnotTied)knot.boundRopePost=null;
      }
      if(o.type!=="waterHose")continue;
      const state=this.states.get(o.id);
      if(state.holder!=null){
        state.holder=null;state.tapId=null;state.hosePose=null;state.hoseBends=[];state.hosePath=null;state.flowing=false;
      }
    }
    const held=this.carriedCrate();if(held)this.releaseCarriedCrate(held,this.states.get(held.id).crateSafe);
    this.burns=0;this.breath=0;this.breathLimit=0;this.accessFeedback=null;
    this.releaseCable();
    if(this.lost){this.notice="Došly ti životy. Zkus level znovu.";return;}
    this.protectedUntil=this.time+.9;
    this.actor={...this.spawn,vy:0,facing:1,grounded:false,crouch:false};
    this.history=[];this.echo=null;this.events=[];this.eventIndex=0;this.action=null;this.surface=null;
    this.shot=null;this.throwImpact=null;this.wandReveals.clear();this.wandWave=null;this.wandReadyAt=this.time;
    this.controlled=0;this.shadowAnchored=false;this.actors=[this.actor,editorInitialCompanion(this.actor,this.level)];
    this.notice=text;
  }
  get cameraActor(){
    const death=this.elementDeath;
    if(!death||editorDeathVisualAge(death)>=.95){
      const actor=this.actor;
      const y=actor.stairCameraY??actor.cameraFollowY??actor.y;
      return y===actor.y?actor:{...actor,y,actualY:actor.y};
    }
    if(death.visualDuration)return death.actor;
    if(death.kind==="water")return editorDrowningPose(death,this.level.start);
    if(death.kind==="fall")return {x:death.actor.x,y:death.actor.y+180*death.age*death.age};
    return death.actor;
  }
  step(dt,input) {
    if(this.lockDialog)return;
    if(this.elementDeath){
      this.elementDeath.age+=dt;
      if(this.elementDeath.age>=editorDeathTotalDuration(this.elementDeath,this.lost)){
        if(this.lost)this.elementDeathScene=this.elementDeath;
        this.elementDeath=null;
      }
      return;
    }
    if(this.won||this.lost)return;
    if(this.goalOpening){
      this.goalOpening.age=Math.min(this.goalOpening.duration,this.goalOpening.age+dt);
      if(this.goalOpening.age>=this.goalOpening.duration){this.won=true;this.notice="Level dokončen!";}
      return;
    }
    const priorDeaths=this.deaths;
    this.time+=dt;
    if(input.switchPressed)this.switchCharacter();
    if(input.climbPressed)editorToggleRopeGrip(this);
    if(input.anchorPressed)this.toggleShadowAnchor();
    if(input.dropHosePressed)this.dropHose();
    if(this.controlled===1&&this.level.returnAfter>0&&this.time-this.switchedAt>=this.level.returnAfter)this.switchCharacter(true);
    if(this.accessFeedback?.until<=this.time)this.accessFeedback=null;
    const actor=this.actor;
    const previousX=actor.x,previousY=actor.y,previousFacing=actor.facing,previousGrounded=actor.grounded,previousSurface=this.surface;
    const oldPositions=new Map(this.level.objects.filter(o=>["moving","lift","echo","rotating","dropBlock"].includes(o.type)||o.type==="waterTank"&&o.hasFloat).map(o=>[o.id,o.type==="waterTank"?editorMachineBody(this,o):this.objectAt(o)]));
    const previousCrateDecks=new Map();
    if(this.level.objects.some(o=>o.enabled&&o.type==="crate")){
      for(const o of this.level.objects){
        if(!o.enabled||!editorCrateMovingDecks.has(o.type))continue;
        const state=this.states.get(o.id);
        if(o.type==="bridge"&&!(o.terrainSkin&&editorTerrainSkin(o))&&state.value<(o.assetStyle==="ropeWalkway"?1/o.w:.1))continue;
        previousCrateDecks.set(o.id,editorSurfaceHostGeometry(oldPositions.get(o.id)||this.objectAt(o),state));
      }
    }
    const oldWeightMotions=new Map(this.level.objects.filter(o=>o.type==="weight").map(o=>[o.id,this.states.get(o.id).motion]));
    for(const o of this.level.objects){
      if(!o.enabled||o.type!=="bridge"||o.assetStyle!=="ropeWalkway")continue;
      const state=this.states.get(o.id),deck=editorSurfaceHostGeometry(o,state);
      state.bridgeFoot=this.actors.filter((person,index)=>(index===0||this.level.shadow)&&person.grounded)
        .filter(person=>{
          const edge=editorSurfaceEdge(deck,person.x);
          return edge&&Math.abs(edge.y-person.y)<=Math.max(7,(person.halfWidth||12)*Math.abs(edge.slope)+2);
        })
        .map(person=>editorLocalPoint(o,person).x/o.w);
    }
    this.advanceMechanisms(dt);
    this.advanceWater(dt);
    advanceEditorMachines(this,dt);
    this.carryCrates(previousCrateDecks);
    for(const rope of editorRuntimeCandidates(this).zones.get("rope")||[]){
      if(rope.ropeEndPostId&&!rope.ropePrebound)this.states.get(rope.id).rideOccupied=editorRideLoaded(this,rope);
    }
    this.advanceDroppedItems(dt);
    this.advanceThrow(dt);
    advanceEditorEnemies(this,dt);
    if(this.deaths!==priorDeaths)return;
    for(const o of this.level.blocks) {
      const s=this.states.get(o.id);
      if(s.brokenAt!==null&&o.respawn>0&&this.time>s.brokenAt+editorBreakDelay(o,s)+editorDebrisDuration(o)+o.respawn){s.brokenAt=null;s.hits=0;s.breakDelay=null;}
    }
    for(const o of this.level.objects) {
      const s=this.states.get(o.id);
      if(o.type!=="boulder"&&s.brokenAt!==null&&o.respawn>0&&this.time>s.brokenAt+editorBreakDelay(o,s)+editorDebrisDuration(o)+o.respawn){s.brokenAt=null;s.hits=0;s.breakDelay=null;}
    }
    if(this.level.shadow&&this.level.companionMode==="switch"){
      const parked=this.actors[1-this.controlled];
      const support=parked.surface&&(editorSurfaceHost(this.level,parked.surface)||parked.surface);
      const previousSupport=support&&oldPositions.get(support.id);
      if(parked.grounded&&previousSupport&&["moving","lift","echo","rotating"].includes(support.type)){
        const next=this.objectAt(support);
        const local=editorLocalPoint(previousSupport,parked);
        const point=editorWorldPoint(next,local.x,local.y);
        Object.assign(parked,point,{renderY:point.y});
      }else{
        for(const tank of this.level.objects){
          if(!tank.enabled||tank.type!=="waterTank"||!tank.hasFloat)continue;
          const old=oldPositions.get(tank.id);
          if(!old||Math.abs(parked.y-old.y)>2||parked.x<old.x||parked.x>old.x+old.w)continue;
          parked.y+=editorMachineBody(this,tank).y-old.y;
          parked.renderY=parked.y;
          break;
        }
      }
    }
    const supportId=this.surface?.surfaceHostId||this.surface?.id;
    if(oldPositions.has(supportId)) {
      const o=this.level.objects.find(o=>o.id===supportId);
      const old=oldPositions.get(o.id),next=o.type==="waterTank"?editorMachineBody(this,o):this.objectAt(o);
      if(o.type==="rotating"){
        const local=editorLocalPoint(old,actor),carried=editorWorldPoint(next,local.x,local.y);
        actor.x=carried.x;actor.y=carried.y;
      }else{
        actor.x+=next.x-old.x;actor.y+=next.y-old.y;
      }
    }

    if(actor.vy>=0){const effect=this.effectAt(actor);if(effect)this.surface=effect.o;}
    for(const o of this.level.blocks)if(o.behavior==="snow"||o.roleSink){
      const s=this.states.get(o.id),contact=this.surface?.id===o.id&&actor.vy>=0;
      s.sink=editorClamp((s.sink||0)+(contact?o.sinkSpeed:-o.snowRecovery)*dt,0,editorSnowDepth(o));
    }
    if(input.wandPressed){
      if(!this.action&&Boolean(input.left)!==Boolean(input.right))actor.facing=input.left?-1:1;
      this.startWand();
    }
    if(input.throwPressed){
      if(!this.action&&Boolean(input.left)!==Boolean(input.right))actor.facing=input.left?-1:1;
      this.startThrow();
    }
    if(actor.roleHidden&&(input.left||input.right||input.jumpPressed||this.roleTarget()?.o.id!==actor.roleHidden))delete actor.roleHidden;
    if(input.usePressed&&this.action?.commitDelay&&!this.action.applied&&this.action.cancelAt==null){
      this.action.cancelAt=this.time;this.action.cancelFrom=this.time-this.action.start;
      this.notice=this.action.kind==="break"?"Úder přerušen.": "Páka nesepnuta.";
    }else if(!handle35(this,input)&&input.usePressed)this.use();
    if(this.action?.cancelAt!=null){
      if(this.time-this.action.cancelAt>=.35)this.action=null;
    }else if(this.action?.kind==="crateLift"||this.action?.kind==="crateLower")this.advanceCrateCarry(this.action);
    else if(this.action?.kind==="saw")this.advanceSaw();
    else if(this.action) {
      const elapsed=this.time-this.action.start;
      if(elapsed>=(this.action.commitDelay??(this.action.kind==="throw"?.22:this.action.kind==="plug"?.24:this.action.kind==="wand"?.18:this.action.kind==="ignite"?.68:this.action.kind==="blow"?.42:.14))&&!this.action.applied) {
        if(this.action.kind==="throw")this.launchThrow();
        else if(this.action.kind==="wand")this.castWand(this.action);
        else if(this.action.kind==="ignite"||this.action.kind==="blow"){
          const candle=this.level.objects.find(o=>o.id===this.action.id);
          if(candle&&this.fireReach(candle,this.fireWick(candle))){
            if(this.action.kind==="ignite")this.lightFire(candle);
            else if(this.canBlowFire(candle))this.extinguishFire(candle);
          }
        }
        else if(this.action.kind==="break"){
          this.damageBlock(this.action.id,"tool");
        }else{
          this.applyUse(this.action.id,this.controlled===1);
          if(this.level.companionMode==="replay")this.events.push({time:this.time,id:this.action.id});
        }
        this.action.applied=true;
      }
      if(elapsed>=(this.action.commitDelay?this.action.commitDelay+.36:(this.action.kind==="ignite"?1.05:this.action.kind==="blow"?.78:.5)))this.action=null;
    }
    let direction=Number(input.right)-Number(input.left);
    if(this.action)direction=0;
    const wasClimbing=actor.climbing;
    const verticalInput=input.up||input.down;
    if(!direction)actor.ladderExitId=null;
    let plantGrip=null;
    let ropeGrip=editorRopeGrip(this,actor);
    // Up doubles as jump on touch. Preserve vertical climbing at a junction.
    const heldLine=ropeGrip?.line;
    const hangingSpan=heldLine?.fixedEnds&&(heldLine.segments
      ? [Math.floor(ropeGrip.at*heldLine.segments.length),Math.ceil(ropeGrip.at*heldLine.segments.length)-1]
        .filter(i=>heldLine.segments[i]).every(i=>editorRopeGripMode(heldLine,i)!=="climb")
      : Math.abs(heldLine.x)>=Math.abs(heldLine.y));
    let lift=ropeGrip&&actor.ropeClimb.lift;
    const swingJump=ropeGrip&&!this.action&&input.slidePressed&&editorRopeCanSwing(ropeGrip.rope,heldLine);
    const ropeJump=swingJump||lift||hangingSpan&&!this.action&&(input.jumpPressed||input.down&&!direction);
    if(swingJump){
      editorReleaseRopeGrip(this,actor);
      actor.vy=Math.min(0,actor.vy)-220;
      actor.jumpQueuedUntil=actor.jumpGroundAt=-Infinity;
      actor.grounded=false;
      ropeGrip=null;
    }else if(ropeJump){
      const target=(lift||input.up)?editorRopePullTarget(this,actor,ropeGrip):null;
      if(target&&(!lift||lift.elapsed+dt<.36)){
        lift={elapsed:(lift?.elapsed||0)+dt,fromY:lift?.fromY??actor.y,targetY:target.y};
      }else if(target||!lift&&!input.up){
        editorReleaseRopeGrip(this,actor);
        ropeGrip=null;
        actor.jumpQueuedUntil=actor.jumpGroundAt=-Infinity;
        actor.grounded=false;
        actor.vy=target?0:-220;
        if(target)Object.assign(actor,target,{vx:0});
      }else{
        lift=null;this.showInteractionNotice("Tady se na lano nelze vytáhnout.");
      }
    }
    const retainedLadder=wasClimbing&&!actor.ropeClimb&&(!direction||verticalInput)?actor.ladderGripId:null;
    const ladder=(verticalInput||retainedLadder)&&!ropeJump&&!ropeGrip?this.level.objects.filter(o=>o.enabled&&(o.type==="ladder"&&editorLadderClimbEnabled(o)||o.type==="planter"))
      .map(o=>o.type==="planter"?editorMachineLadder(this,o):this.objectAt(o))
      .sort((a,b)=>Number(b?.id===retainedLadder)-Number(a?.id===retainedLadder))
      .find(o=>{
        if(!o||o.id===actor.ladderExitId||!verticalInput&&o.id!==retainedLadder)return false;
        if(o.id===retainedLadder&&!o.plantRoute){
          // A held vertical input protects the grip along the shaft, but
          // at the last rung a deliberate horizontal input must release it.
          const localY=Number.isFinite(actor.ladderGripY)?actor.ladderGripY:editorLocalPoint(o,actor).y;
          if(localY<=1&&direction){actor.ladderExitId=o.id;return false;}
          return true;
        }
        if(o.plantRoute){
          const prior=actor.plantClimb?.id===o.id?actor.plantClimb.at:null;
          const feet=editorPlantGrip(o.plantRoute,actor,prior);
          const top=feet.at>=o.plantRoute.length-1&&feet.distance<=Math.min(o.w/2,24);
          if(top&&direction){
            if(wasClimbing)actor.ladderExitId=o.id;
            return false;
          }
          const hands=editorPlantGrip(o.plantRoute,{x:actor.x,y:actor.y-20},prior);
          if(feet.distance<=Math.min(o.w/2,24)&&(prior!==null||top&&input.down)||hands.distance<=Math.min(o.w/2,24)){
            plantGrip=feet.at;return true;
          }
          return false;
        }
        const feet=editorLocalPoint(o,actor);
        const feetOnRungs=feet.x>=0&&feet.x<=o.w&&feet.y>=-1&&feet.y<=o.h+1;
        const atTop=feetOnRungs&&feet.y<=1;
        if(atTop&&direction){
          if(wasClimbing)actor.ladderExitId=o.id;
          return false;
        }
        // Keep the grip to the last rung even after the contact point above the feet leaves it.
        if(feetOnRungs&&(wasClimbing||input.down&&atTop))return true;
        const grip=editorLocalPoint(o,{x:actor.x,y:actor.y-20});
        return grip.x>=0&&grip.x<=o.w&&grip.y>=0&&grip.y<=o.h;
      }):null;
    const climbing=Boolean(ladder||ropeGrip);
    actor.climbing=climbing;
    actor.ladderGripId=ladder?.id??null;
    if(!ladder||ladder.plantRoute)actor.ladderGripY=null;
    if(!ropeGrip){
      if(actor.ropeClimb)editorReleaseRopeGrip(this,actor);
      else actor.ropeClimb=null;
    }
    if(!ladder?.plantRoute)actor.plantClimb=null;
    if(direction)actor.facing=direction;
    const wasGrounded=actor.grounded,fallSpeed=actor.vy;
    const swimming=Boolean(this.zoneAt(actor,"water",24));
    if(climbing||swimming)actor.jumpGroundAt=actor.jumpQueuedUntil=-Infinity;
    else{
      if(wasGrounded)actor.jumpGroundAt=this.time;
      if(input.jumpPressed&&!ropeJump)actor.jumpQueuedUntil=this.time+editorJumpBuffer;
    }
    const jumpReady=!climbing&&(swimming?input.jumpPressed&&wasGrounded:
      this.time<=(actor.jumpQueuedUntil??-Infinity)&&(wasGrounded||
        actor.vy>=0&&this.time-(actor.jumpGroundAt??-Infinity)<=editorJumpGrace));
    const canSlide=wasGrounded&&!swingJump&&!climbing&&!this.action&&!jumpReady&&!input.jumpPressed&&!swimming;
    if(!canSlide||this.time>=actor.groundSlide?.until)actor.groundSlide=null;
    if(input.slidePressed&&canSlide&&!actor.groundSlide&&this.time>=(actor.slideReadyAt??0)){
      actor.groundSlide={direction:direction||actor.facing||1,until:this.time+editorGroundSlideDuration};
      actor.slideReadyAt=actor.groundSlide.until+editorGroundSlideCooldown;
    }
    const slide=actor.groundSlide;
    if(slide)direction=actor.facing=slide.direction;
    const crushBody=(actor.crouch?40:64)*this.level.start.h/80;
    const canCrush=this.controlled===0&&this.time>=this.protectedUntil;
    function crushes(from,to){
      if(!canCrush)return false;
      const head=actor.y-crushBody;
      const before=editorObjectBounds(from),after=editorObjectBounds(to);
      const oldBottom=before.y+before.h,newBottom=after.y+after.h;
      return newBottom>oldBottom&&oldBottom<=head+1&&newBottom>=head&&
        after.x<actor.x+actor.halfWidth&&after.x+after.w>actor.x-actor.halfWidth;
    }
    for(const o of this.level.objects){
      if(o.type!=="dropBlock"||!o.enabled)continue;
      const before=oldPositions.get(o.id),after=this.objectAt(o);
      if(before)editorEnemyCrush(this,before,after);
      if(!Array.isArray(o.walkPath)&&!o.passBelow&&!this.testInvulnerable&&before&&crushes(before,after)){this.die("Přimáčkla tě padající plošina.","dropBlock",actor);return;}
    }
    let climbedStair=false,lowStepSnap=0;
    let releaseHosts=actor.ropeReleaseHosts??(actor.ropeReleaseHost?[actor.ropeReleaseHost]:[]);
    delete actor.ropeReleaseHost;
    const wantsCrouch=Boolean(slide||input.down&&!climbing&&!ropeJump);
    // Keep the crouched shape when the player releases down under a low ceiling.
    const overhead=!wantsCrouch&&actor.crouch&&this.actorSolids().some(({polygon,o})=>{
      if(o.brushStroke&&o.brushCollision!=="block"||o.passBelow||this.actorPassages.get(actor)?.has(o.id)||
        releaseHosts.includes(o.id)||actor.ropeClimb?.frontHosts?.includes(o.id))return false;
      const c=editorBlockContact({...actor,bodyAngle:0,halfWidth:12*this.level.start.w/40},64*this.level.start.h/80,polygon);return c&&c.depth>.05&&c.ny>0;
    });
    actor.crouch=wantsCrouch||overhead;
    actor.halfWidth=(slide?19:actor.crouch?34:12)*this.level.start.w/40;
    actor.bodyAngle=actor.crouch?this.crawlTerrain(actor).angle:0;
    if(jumpReady){
      actor.jumpGroundAt=actor.jumpQueuedUntil=-Infinity;
      const buried=wasGrounded&&this.springUnderSnow(actor);
      const spring=buried||wasGrounded&&this.springFromGround(actor);
      if(spring)this.launchSpring(spring,actor,Boolean(buried));
      else {
        actor.jumpImpact=true;actor.shortJumpPending=true;actor.jumpStarted=this.time;
        actor.vy=-(this.zoneAt(actor,"slime")?.slimeJump??450);actor.grounded=false;this.surface=null;
      }
    }
    if(actor.shortJumpPending&&input.jumpHeld===false){
      const releaseSpeed=210+130*editorClamp((this.time-(actor.jumpStarted??this.time))/.14,0,1);
      if(!actor.grounded&&actor.vy< -releaseSpeed)actor.vy=-releaseSpeed;
      actor.shortJumpPending=false;
    }
    if(climbing) {
      this.actorPassages.delete(actor);
      const vertical=Number(input.down)-Number(input.up);
      let world;
      if(ropeGrip){
        const {rope,line}=ropeGrip;
        const swing=editorRopeCanSwing(rope,line),state=this.states.get(rope.id);
        const pump=Number(Boolean(input.right))-Number(Boolean(input.left));
        const direction=lift?0:swing?Math.sign(vertical):editorRopeDirection(line,input,ropeGrip.at);
        const nextSwing=swing?editorRopeSwingStep(line,state,pump,dt):null;
        const rolling=actor.ropeClimb.slideVelocity||0;
        const toggle=input.slidePressed&&!this.action&&line.fixedEnds;
        let glide=!lift&&(toggle?!rolling:rolling)?editorRopeSlideStep(line,ropeGrip.at,rolling,dt):null;
        if(toggle&&!rolling&&!glide&&!lift)this.showInteractionNotice("Sjezd vyžaduje klesající úsek s povoleným skluzem.");
        let at=glide?glide.at:editorRopeGripAdvance(line,ropeGrip.at,direction*rope.ropeSpeed*dt,input);
        world=editorRopeClimbPosition(this,rope,line,at,actor,nextSwing?.ropeAngle);
        if(world&&nextSwing)Object.assign(state,nextSwing);
        if(!world||world.supported)glide=null;
        const blockedDown=!world&&direction>0;
        if(!world){
          at=ropeGrip.at;
          world={x:actor.x,y:actor.y,supported:actor.ropeClimb?.supported,slope:actor.ropeClimb?.slope,
            frontHosts:actor.ropeClimb?.frontHosts};
          if(nextSwing)state.ropeAngularSpeed=0;
        }
        if(lift){
          const u=editorClamp(lift.elapsed/.36,0,1);
          world.y=lift.fromY+(lift.targetY-lift.fromY)*u*u*(3-2*u);
        }
        state.ropeTailAt=at;
        state.ropeTailTime=this.time;
        const motionInput=world.supported&&!direction?0:Number(Math.abs(at-ropeGrip.at)>.00001);
        state.ropeTailSpeed=(state.ropeTailSpeed||0)+(motionInput-(state.ropeTailSpeed||0))*Math.min(1,dt*12);
        const arm=editorRopeSwingLine(line,state.ropeAngle);
        const speed=swing&&!world.supported?(state.ropeAngularSpeed||0)*at:0;
        const traverse=Boolean(rope.ropeEndPostId&&!world.supported&&(line.segments?["hang","slide"].includes(editorRopeGripMode(line,Math.min(line.segments.length-1,Math.floor(at*line.segments.length)))):Math.abs(line.x)>=Math.abs(line.y)));
        const travel=(actor.ropeClimb?.travel||0)+(traverse?Math.hypot(world.x-actor.x,world.y-actor.y):0);
        const hands=traverse?editorTraverseHands(line,at,this.level.start.h/80).map(p=>({
          x:(p.x-world.x)*40/this.level.start.w,y:(p.y-world.y)*80/this.level.start.h,holding:p.holding
        })):null;
        actor.ropeClimb={id:rope.id,at,traverse,travel,hands,...(lift?{lift}:{}),supported:world.supported,slope:world.slope,frontHosts:world.frontHosts,blockedDown,
          ...(glide?.velocity?{slideVelocity:glide.velocity}:{}),
          swingVx:glide?glide.vx:arm.y*speed,swingVy:glide?glide.vy:-arm.x*speed,swingPump:swing&& !world.supported?pump:0,
          swingLean:swing&&!world.supported?state.ropeAngle||0:0};
        delete actor.ropeReleaseHosts;
        actor.ropeLaunchUntil=0;
        actor.climbStride=Math.sin((traverse?travel:at*line.length)*Math.PI/14)*4;
      }else if(ladder.plantRoute){
        const at=editorClamp(plantGrip-vertical*130*dt,0,ladder.plantRoute.length);
        actor.plantClimb={id:ladder.id,at};
        actor.climbStride=Math.sin(at*Math.PI/20)*4;
        world=editorPlantPointAt(ladder.plantRoute,at);
      }else{
        const p=editorLocalPoint(ladder,actor);
        if(ladder.id===retainedLadder&&Number.isFinite(actor.ladderGripY))p.y=actor.ladderGripY;
        p.y=editorClamp(p.y+vertical*100*dt,0,ladder.h);
        actor.ladderGripY=p.y;
        actor.climbStride=Math.sin(p.y*Math.PI/20)*4;
        world=editorWorldPoint(ladder,ladder.w/2,p.y);
      }
      actor.x=world.x;actor.y=world.y;actor.vx=0;actor.vy=0;actor.grounded=false;
      actor.iceSurface=null;actor.iceMomentum=false;actor.shortJumpPending=false;
      this.surface=null;
    } else {
      const body=(actor.crouch?40:64)*this.level.start.h/80;
      const slideTime=slide?editorClamp((slide.until-this.time)/editorGroundSlideDuration,0,1):0;
      let speed=slide?255+165*slideTime:actor.crouch?100:230;
      const effects=this.effectsAt(actor),ground=this.surface;
      const surface=effects.ice||(ground?.iceSurface&&this.states.get(ground.id).freezeUntil<=this.time?null:ground);
      const liquid=this.zoneAt(actor,"water",body*.5)||this.zoneAt(actor,"water");
      const water=this.isHotWater(liquid)?null:liquid;
      if(water)speed*=water.waterSpeed/100;
      const slime=this.zoneAt(actor,"slime");
      if(slime)speed*=slime.slimeSpeed/100;
      const moss=this.zoneAt(actor,"mossGrip");
      if(moss)speed*=moss.mossSpeed;
      if(effects.boost)speed*=effects.boost.speedFactor;
      if(effects.slow)speed*=Math.min(1,effects.slow.speedFactor);
      if(effects.snow)speed*=effects.snow.snowSpeed;
      if(!slide&&!jumpReady&&!input.jumpPressed&&!water&&!slime&&surface?.behavior!=="ice"&&!effects.conveyor&&typeof EditorPuppetV82!=="undefined"&&EditorPuppetV82.plateApproachSpeed)
        speed=EditorPuppetV82.plateApproachSpeed(this,actor,direction,speed);
      if(slide){
        actor.vx=direction*speed;actor.iceMomentum=surface?.behavior==="ice";
        actor.iceSurface=actor.iceMomentum?surface.id:null;
      }else if(surface?.behavior==="ice") {
        const slip=editorClamp(surface.slipperiness/100,0,1),edge=editorSurfaceEdge(surface,actor.x),slope=edge?.slope||0;
        if(actor.iceSurface!==surface.id){actor.iceSurface=surface.id;actor.driftDirection=Math.sign(actor.vx||actor.facing||1);if(input.allowIdleDrift!==false&&Math.abs(actor.vx||0)<1&&Math.abs(slope)<.02)actor.vx=surface.iceDrift*actor.driftDirection;}
        const gravity=1100*slope/(1+slope*slope)*surface.slopeForce*slip;
        if(Math.abs(slope)>.001){
          const downhill=Math.sign(slope),braking=direction===-downhill,control=surface.iceControl/100;
          actor.vx=downhill*Math.max(0,(actor.vx||0)*downhill);
          const acceleration=Math.abs(gravity)*(braking?1-.85*control:1)+(direction===downhill?control*150:0);
          actor.vx+=downhill*acceleration*dt;
          actor.vx*=Math.exp(-dt*(.03+(1-slip)*2.5+(braking?control*4:0)));
        }else{
          actor.vx=(actor.vx||0)+direction*surface.iceControl*12*dt;
          if(!direction&&input.allowIdleDrift!==false)actor.vx+=(surface.iceDrift*actor.driftDirection-actor.vx)*.4*dt;
          actor.vx*=Math.exp(-dt*(.03+(1-slip)*2.5));
        }
        actor.vx=editorClamp(actor.vx,-surface.iceMaxSpeed,surface.iceMaxSpeed);actor.iceMomentum=true;if(!direction&&Math.abs(actor.vx)>15)actor.facing=Math.sign(actor.vx);
      } else if(!wasGrounded&&actor.iceMomentum){actor.vx=(actor.vx||0)+direction*120*dt;}
      else if(!wasGrounded&&this.time<(actor.ropeLaunchUntil||0)&&!water){
        actor.vx=editorClamp(actor.vx*Math.exp(-dt*.5)+direction*150*dt,-470,470);
      }else {actor.vx=direction*speed;actor.iceSurface=null;actor.iceMomentum=false;}
      if(water){
        const swim=input.jumpHeld||input.jumpPressed||input.up?-water.swimSpeed:input.down?water.swimSpeed:water.swimSpeed*.45;
        actor.vy+=(swim-110-actor.vy)*(1-Math.exp(-10*dt));
      }
      const flow=this.zoneAt(actor,"wind",body*.5)||this.zoneAt(actor,"updraft",body*.5)
        ||this.zoneAt(actor,"wind")||this.zoneAt(actor,"updraft")||editorMachineAir(this,actor);
      if(flow){
        const [x,y]=editorFlowVector(flow);
        const center=editorWorldPoint(flow,flow.w/2,flow.h/2);
        const toward=editorWorldPoint(flow,flow.w/2+x,flow.h/2+y);
        const vertical=toward.y-center.y;
        actor.vx+=(toward.x-center.x)*flow.zoneStrength;
        if(Math.abs(vertical)>.01){
          const target=vertical*flow.zoneStrength-110;
          actor.vy+=(target-actor.vy)*(1-Math.exp(-10*dt));
        }
      }
      if(effects.conveyor)actor.vx+=(effects.conveyor.flipX?-1:1)*effects.conveyor.beltSpeed;
      actor.grounded=false;
      const terrain=this.solids();
      this.surface=null;
      let passages=this.actorPassages.get(actor);
      for(let sub=0;sub<3;sub++) {
        const previousFeet=actor.y,previousSubX=actor.x;
        const priorSupport=this.surface||(sub===0?previousSurface:null),priorGrounded=wasGrounded||actor.grounded;
        let overlappingPassages;
        for(let i=terrain.length-1;i>=0;i--){
          const piece=terrain[i];
          if(!piece.o.roleGravity&&!(editorCarryLoose(this.level,piece.o))&&!["crate","metalWeight","magnet","bell"].includes(piece.o.type))continue;
          if((piece.o.roleGravity||editorCarryLoose(this.level,piece.o))&&terrain.findIndex(t=>t.source===piece.source)!==i)continue;
          const state=this.states.get(piece.o.id);
          if(state.suspended||state.carrier!=null||piece.o.type==="magnet"&&piece.o.mounted)continue;
          state.fallSpeed=Math.min(750,(state.fallSpeed||0)+1100*dt/3);
          const fall=state.fallSpeed*dt/3;
          const before={...piece.o};
          const landing=(piece.o.type==="crate"||piece.o.roleGravity||editorCarryLoose(this.level,piece.o))?this.crateLanding(piece.o,fall,terrain):null;
          const landed=landing&&this.shiftCrate(piece,0,landing.dy,terrain);
          const falling=!landed&&this.shiftCrate(piece,0,fall,terrain);
          if((landed||falling)&&state.fallSpeed>=85)editorEnemyCrush(this,before,piece.o);
          if(falling){
            if(!this.testInvulnerable&&state.fallSpeed>=85&&crushes(before,piece.o)){
              this.die("Přimáčkla tě padající bedna.","crate",actor);return;
            }
            state.fallDistance=fall>0?(state.fallDistance||0)+fall:0;
          }else{
            const spring=landed&&landing.o.type==="spring"?landing.o:null;
            const cover=spring&&this.snowCover(spring);
            if(spring&&(!cover||spring.snowMode!=="blocked")){
              state.fallSpeed=-spring.power*(cover?Math.sqrt((spring.snowJumpHeight??50)/100):1);
              this.states.get(spring.id).usedAt=this.time;
            }else{
              if((piece.o.type==="crate"||piece.o.roleGravity)&&editorBreakInputs(piece.o).includes("fall")&&
                (state.fallDistance||0)+(landed?landing.dy:0)>=Math.max(1,piece.o.dropHeight||60)){
                this.releaseContents(piece.o);
                state.brokenAt=this.time;state.breakDelay=0;
                terrain.splice(i,1);
              }
              state.fallSpeed=0;
            }
            state.fallDistance=0;
          }
        }
        const actorTerrain=this.actorSolids(terrain);
        actor.x=editorClamp(actor.x+actor.vx*dt/3,12,this.level.width-12);
        actor.vy+=editorActorGravity*dt/3;actor.y+=actor.vy*dt/3;
        for(let iteration=0;iteration<3;iteration++) {
          let changed=false;
          for(const piece of actorTerrain) {
            const {polygon,o,source}=piece;
            if(releaseHosts.includes(source.id))continue;
            if(piece.walkDeck){
              const contact=editorWalkableTopContact(actor,previousFeet,previousSubX,polygon,priorGrounded,priorSupport,source);
              if(contact&&!(this.surface&&this.surface.id!==source.id&&contact.y>0)){
                actor.y+=contact.y;actor.grounded=true;actor.vy=0;this.surface=source;changed=true;
              }
              continue;
            }
            if(o.brushStroke&&o.brushCollision!=="block"){
              if(o.passAbove)continue;
              const sink=o.behavior==="snow"?(this.states.get(source.id).sink||0):0;
              const contact=editorJumpThroughContact(actor,previousFeet,polygon,sink);
              if(contact){
                actor.y+=contact.y;actor.grounded=true;actor.vy=0;this.surface=o;changed=true;
              }
              continue;
            }
            const topOnly=o.passBelow&&o.passFromLeft&&o.passFromRight;
            if(topOnly&&o.passAbove)continue;
            const customSurface=editorStudioFunctionalMode(o)==="surface";
            const stableTop=source.topLandingOnly===true||o.shape==="roundedHill"||customSurface||!!editorPaintedBridgeProfile(o);
            let c=topOnly?(stableTop?editorWalkableTopContact(actor,previousFeet,previousSubX,polygon,priorGrounded,priorSupport,source):editorJumpThroughContact(actor,previousFeet,polygon)):editorBlockContact(actor,body,polygon);
            // Enter a higher tread only from its side while walking on a supporting surface.
            if(customSurface&&o.type==="oneWay"&&!o.passAbove){
              const upper=editorWalkableTopContact(actor,previousFeet,previousSubX,polygon,priorGrounded,priorSupport,source);
              if(upper)c=upper;
            }
            if(!c&&topOnly&&!source.topLandingOnly&&source.shape==="steps"&&!source.flipY&&!(source.angle%360)&&
              (wasGrounded||actor.grounded)&&actor.vy>=0&&direction&&!actor.climbing){
              const contact=editorBlockContact(actor,body,polygon);
              if(contact?.ny===0&&contact.nx*direction<0)c=contact;
            }
            if(!c)continue;
            if(!topOnly&&(o.passBelow||o.passFromLeft||o.passFromRight||o.passAbove)){
              const passesContact=c.ny>.35?o.passBelow:c.ny<-.35?o.passAbove:c.nx<0?o.passFromLeft:o.passFromRight;
              // Once admitted, finish passing through the same object even if the contact normal changes.
              if(passesContact||passages?.has(source.id)||overlappingPassages?.has(source.id)){
                (overlappingPassages??=new Set()).add(source.id);
                continue;
              }
            }
            if(o.type==="keyGate"&&direction*c.nx<0){
              this.useKeyGate(o,true);
            }
            if(o.type==="spring"){
              const edge=editorSurfaceEdge(editorSurfaceHostGeometry(o),actor.x);
              if(!edge||previousFeet>edge.y+1||actor.vy<0||c.ny>=-.35)continue;
            }
            if(o.type==="oneWay"){
              const direction=(o.boardDirection==="left"?-1:1)*(o.flipX?-1:1);
              if(c.ny>0||(c.ny===0&&actor.vx*direction>0)||(c.ny<0&&previousFeet>(customSurface?editorWalkableTopHeight(actor,previousSubX,polygon):(o.terrainSkin?editorSurfaceEdge(editorSurfaceHostGeometry(o),actor.x)?.y??o.y:o.y))+1))continue;
            }
            if(o.rolePush&&c.ny===0&&direction*c.nx<0&&editorOperatorAllows(o,this.controlled===1)){
              const dx=-c.x*(1-editorClamp(o.roleResistance||0,0,95)/100);
              if(this.shiftCrate(piece,dx,0,terrain)){actor.x+=c.x+dx;changed=true;if(typeof EditorPuppetV82!=="undefined")EditorPuppetV82.recordPushContact?.(this,actor,source,direction);continue;}
            }
            if((o.type==="crate"||o.type==="metalWeight")&&c.ny===0){
              if(o.characterPush!==false&&direction*c.nx<0&&this.shiftCrate(piece,-c.x,0,terrain)){changed=true;if(typeof EditorPuppetV82!=="undefined")EditorPuppetV82.recordPushContact?.(this,actor,source,direction);continue;}
              if(slide&&slide.direction*c.nx<-.65)actor.groundSlide=null;
              actor.x+=c.x;changed=true;continue;
            }
            const soft=this.effectAt(actor),sourceEdge=soft?.o.behavior==="snow"&&!soft.o.brushStroke?editorSurfaceEdge(soft.o.surfaceHostId===source.id?soft.o:source,actor.x):null;
            if(sourceEdge&&Math.abs(sourceEdge.y-(actor.crouch?0:Math.abs(sourceEdge.slope)*(actor.halfWidth||12))-soft.y)<8){
              if(actor.vy<0)continue;
              c={x:0,y:soft.y+(this.states.get(soft.o.id).sink||0)-actor.y,nx:0,ny:-1,depth:c.depth};
            }
            if(c.ny<-.35&&actor.vy>=0){
              const effect=this.effectAt(actor,actor.y+c.y);
              if(effect?.o.behavior==="snow"){
                const target=effect.y+(this.states.get(effect.o.id).sink||0);
                c.x=0;c.y=target-actor.y;
              }
            }
            let top=Math.min(...polygon.map(p=>p[1]));
            if(this.surface?.behavior==="snow"&&(this.surface.surfaceHostId===source.id||["x","y","w","h","shape","angle","flipX","flipY"].every(k=>source[k]===this.surface[k])))top+=this.states.get(this.surface.id).sink||0;
            const riser=actor.y-top;
            const ascendingStair=source.shape==="steps"&&!source.flipY&&(source.angle||0)%360===0&&
              (wasGrounded||actor.grounded)&&Boolean(direction)&&c.nx*direction<0;
            const stepLimit=ascendingStair?Math.max(21,source.h/editorStairCount(source.h)+1):21;
            if(o.type!=="oneWay"&&!o.passAbove&&c.ny===0&&riser>0&&riser<=stepLimit&&actor.vy>=0) {
              if(riser>21&&terrain.some(piece=>{
                const contact=editorBlockContact({...actor,y:top},body,piece.polygon);
                return contact?.ny>.35;
              })){
                actor.x+=c.x;changed=true;continue;
              }
              climbedStair||=ascendingStair;
              actor.y=top;actor.vy=0;actor.grounded=true;this.surface=source;changed=true;continue;
            }
            if(slide&&slide.direction*c.nx<-.65&&Math.abs(c.ny)<.35)actor.groundSlide=null;
            actor.x+=c.x;actor.y+=c.y;
            if(c.ny<-.35&&actor.vy>=0) {actor.grounded=true;actor.vy=0;this.surface=source;}
            if(c.ny>.35&&actor.vy<0){
              actor.lastCeilingHit={id:source.id,time:this.time};
              actor.vy=0;
              if(source.breakable)this.damageBlock(source.id,"jump",this.level.companionMode==="switch"&&actor===this.actors[1]);
            }
            changed=true;
          }
          if(!changed)break;
        }
        passages=overlappingPassages;
        if(releaseHosts.length){
          releaseHosts=releaseHosts.filter(id=>editorRopeReleaseOverlaps(actor,body,terrain,id));
          actor.ropeReleaseHosts=releaseHosts;
        }
      }
      if(passages)this.actorPassages.set(actor,passages);
      else this.actorPassages.delete(actor);
      if(!actor.grounded&&wasGrounded&&actor.vy>=0){
        let nearest=null;
        for(const {polygon,source,o,walkDeck} of this.actorSolids(terrain)){
          if(walkDeck||releaseHosts.includes(source.id)||source.type==="spring"||o.brushStroke&&o.brushCollision!=="block"||
            o.passAbove||o.passBelow&&o.passFromLeft&&o.passFromRight&&source.shape!=="steps"&&previousSurface?.shape!=="steps"||passages?.has(source.id))continue;
          for(let index=0;index<polygon.length;index++){
            const a=polygon[index],b=polygon[(index+1)%polygon.length],dx=b[0]-a[0];
            if(dx<=.001||actor.x<Math.min(a[0],b[0])||actor.x>Math.max(a[0],b[0]))continue;
            const slope=(b[1]-a[1])/dx;
            let y=a[1]+(actor.x-a[0])*slope-(actor.crouch?0:Math.abs(slope)*actor.halfWidth);
            const effect=this.effectAt(actor,y);if(effect?.o.behavior==="snow")y+=this.states.get(effect.o.id).sink||0;
            const distance=y-actor.y,limit=Math.max(24,...[source,previousSurface].map(b=>b?.shape==="steps"?b.h/editorStairCount(b.h)+1:0),Math.abs(actor.x-previousX)*Math.abs(slope)+4);
            if(distance>=-.2&&distance<=limit&&(!nearest||distance<nearest.distance))nearest={y,distance,source:effect?.o||source};
          }
        }
        if(nearest){lowStepSnap=nearest.y-previousY;actor.y=nearest.y;actor.vy=0;actor.grounded=true;this.surface=nearest.source;}
      }
      const directSpring=this.surface?.type==="spring"?this.surface:null;
      const spring=actor.grounded&&(directSpring||this.springUnderSnow(actor));
      const solid=actor.grounded?this.surface:null,effect=actor.grounded?this.effectAt(actor)?.o:null;
      if(!wasGrounded&&solid?.type==="echo")this.states.get(solid.id).echoAt=this.time;
      if(effect)this.surface=effect;
      if(this.level.companionMode!=="switch"||this.controlled===0)this.collapseOnStep(solid,effect,actor,previousY);
      if(this.surface) {
        const s=this.states.get(this.surface.id);
        if(!wasGrounded&&fallSpeed>90&&this.surface.type==="snowGlobe"&&!actor.jumpImpact)this.damageBlock(this.surface.id,"jump");
        if(!wasGrounded&&actor.jumpImpact){this.damageBlock(this.surface.id,"jump");actor.jumpImpact=false;}
        if(s.brokenAt===null&&(this.surface.behavior==="fragile"||this.surface.type==="crumble")&&editorBreakInputs(this.surface).includes("step")){
          this.releaseContents(this.objectAt(this.surface));
          s.brokenAt=this.time;
        }
        if(!spring&&this.surface.behavior==="bounce") {
          actor.vy=-this.surface.power;actor.grounded=false;s.usedAt=this.time;this.surface=null;
        }
      }
      if(spring){
        const cover=this.snowCover(spring);
        if(!cover||spring.snowMode!=="blocked")this.launchSpring(spring,actor,cover||!directSpring);
      }
    }

    this.limitHoseReach(actor,{x:previousX,y:previousY,facing:previousFacing,grounded:previousGrounded,surface:previousSurface});
    if(this.carriedCrate())this.updateCarriedCrate(actor,{x:previousX,y:previousY});
    if(checkEditorEnemyContact(this,actor,previousY,actor.y>previousY&&actor.vy>=0))return;
    if(actor.grounded&&!wasGrounded&&fallSpeed>240)actor.landedAt=this.time;
    actor.walkPhase=(actor.walkPhase||0)+Math.abs(actor.x-previousX)*.12;
    if(!actor.grounded)actor.groundSlide=null;
    const snowContact=actor.grounded&&this.surface?.behavior==="snow"?this.effectAt(actor):null;
    const snowDepth=snowContact?.o.brushStroke?this.states.get(snowContact.o.id)?.sink:
      snowContact?actor.y-snowContact.y:0;
    const sinking=snowDepth>=12*this.level.start.h/80;
    actor.motion=actor.climbing?"climb":!actor.grounded?(actor.vy>60?"fall":"jump"):actor.groundSlide?"groundSlide":(this.surface?.behavior==="ice"||this.effectsAt(actor).ice)&&Math.abs(actor.vx)>15?"slide":sinking?"sink":"walk";
    if(wasGrounded&&!jumpReady&&!climbing&&!swimming&&direction&&actor.vy>=0&&typeof EditorPuppetV82!=="undefined"){
      const drop=actor.grounded&&lowStepSnap>0?actor.y-previousY:0;
      if(drop>0||!actor.grounded)EditorPuppetV82.recordLowStepDeparture?.(this,actor,previousY,direction,drop);
    }
    const steppedUp=actor.grounded&&previousY-actor.y>1&&(climbedStair||previousY-actor.y<=22);
    const stairContact=(wasGrounded||actor.grounded)&&direction&&
      (previousSurface?.shape==="steps"||this.surface?.shape==="steps");
    if(jumpReady||climbing||swimming||Math.abs(previousY-actor.y)>64){
      actor.stairCameraY=null;
      actor.stairWalkUntil=null;
    }else{
      if(steppedUp||stairContact)actor.stairWalkUntil=this.time+.20;
      const smoothing=actor.stairCameraY!=null||actor.stairWalkUntil!=null;
      if(smoothing){
        const followedY=actor.stairCameraY??previousY;
        const blendedY=followedY+(actor.y-followedY)*(1-Math.exp(-dt*10));
        actor.stairCameraY=this.time>=(actor.stairWalkUntil??0)&&Math.abs(blendedY-actor.y)<.2?null:blendedY;
      }
    }
    // Camera anchor is independent of sprite position/physics. A normal
    // jump leaves the world at the last supporting floor height; only a
    // genuine change of floor, deep fall, or long climb moves that anchor.
    let cameraY=actor.cameraFollowY??previousY;
    if(climbing||swimming||Math.abs(previousY-actor.y)>64)cameraY=actor.y;
    else if(actor.stairCameraY!=null)cameraY=actor.stairCameraY;
    else if(actor.grounded){
      cameraY+=(actor.y-cameraY)*(1-Math.exp(-dt*12));
      if(Math.abs(cameraY-actor.y)<.2)cameraY=actor.y;
    }else{
      if(wasGrounded)cameraY=previousY;
      const scale=this.level.start.h/80,dy=actor.y-cameraY;
      const overflow=dy>85*scale?dy-85*scale:dy< -125*scale?dy+125*scale:0;
      cameraY+=overflow*(1-Math.exp(-dt*14));
    }
    actor.cameraFollowY=cameraY;
    const renderY=actor.renderY??previousY;
    if(actor.stairCameraY!=null)actor.renderY=renderY+(actor.y-renderY)*(1-Math.exp(-dt*22));
    else actor.renderY=actor.y;
    actor.crawlTerrain=actor.crouch?this.crawlTerrain(actor):null;
    actor.ropeBalance=null;
    if(actor.grounded&&this.surface?.type==="rope"&&!actor.crouch&&!actor.climbing&&!this.action){
      const rope=this.surface,post=editorRopePost(this,rope);
      if(post){
        const line=editorRopeLine(rope,post),at=editorRopeProjection(line,{x:actor.x,y:actor.y+(line.ropeThickness||7)/2});
        const left=editorRopeAlong(line,editorRopeAdvance(line,at,-6)),right=editorRopeAlong(line,editorRopeAdvance(line,at,6));
        actor.ropeBalance={slope:editorClamp((right.y-left.y)/(right.x-left.x||1),-1,1),phase:actor.walkPhase||0,moving:Math.abs(actor.vx)>1};
      }
    }
    const pose={...this.currentPose(),motion:actor.motion};
    // Presentation-only data for shadow replay: do not overwrite its physics.
    const visual={ropeBalance:actor.ropeBalance,vx:actor.vx,vy:actor.vy,landedAt:actor.landedAt,
      ropeClimb:actor.ropeClimb?{...actor.ropeClimb}:null,
      groundSlide:actor.groundSlide?{...actor.groundSlide}:null,
      action:this.action?{...this.action}:null};
    if(this.level.shadow&&(this.level.companionMode!=="switch"||this.level.shadowFollow&&this.controlled===0)&&typeof EditorPuppetV82!=="undefined"){
      const frame=editorPuppetFrame(this,actor);visual.puppetPose={...frame.puppetPose};visual.puppetMotion=frame.motion;visual.puppetFlinch=frame.flinch;
    }
    if(this.level.companionMode==="switch") {
      Object.assign(actor,{direction,pose,time:this.time,surface:this.surface});
      this.actors[this.controlled]=actor;
      this.echo=this.level.shadow?this.actors[1-this.controlled]:null;
    } else {
    this.history.push({time:this.time,x:actor.x,y:actor.y,facing:actor.facing,
      direction,crouch:actor.crouch,climbing,ladderGripId:actor.ladderGripId,climbStride:actor.climbStride,pose:pose.plug?{motion:actor.motion}:pose,renderY:actor.renderY,walkPhase:actor.walkPhase,motion:actor.motion,crawlTerrain:actor.crawlTerrain,grounded:actor.grounded,visual});
    const echoTime=this.time-this.level.shadowDelay;
    while(this.history.length>1&&this.history[1].time<=echoTime)this.history.shift();
    this.echo=this.level.shadow&&this.history[0]?.time<=echoTime?this.history[0]:null;
    while(this.eventIndex<this.events.length&&this.events[this.eventIndex].time<=echoTime) {
      const e=this.events[this.eventIndex++];
      if(this.level.shadow)this.applyUse(e.id,true);
    }
    }
    this.usePortal(actor,previousX,previousY);
    const heldAfterPortal=this.carriedCrate();if(heldAfterPortal&&Math.hypot(actor.x-previousX,actor.y-previousY)>70)this.releaseCarriedCrate(heldAfterPortal,this.states.get(heldAfterPortal.id).crateSafe);
    this.checkCableLength(actor,previousX,previousY);
    if(this.level.shadow&&this.level.shadowFollow&&this.controlled===0&&this.level.companionMode==="switch"){
      this.history.push({
        time:this.time,x:actor.x,y:actor.y,renderY:actor.renderY,facing:actor.facing,
        direction,crouch:actor.crouch,crawlTerrain:actor.crawlTerrain,climbing:actor.climbing,ladderGripId:actor.ladderGripId,
        climbStride:actor.climbStride,walkPhase:actor.walkPhase,grounded:actor.grounded,motion:actor.motion,pose:{motion:actor.motion},visual
      });
      const echoTime=this.time-this.level.shadowDelay;
      while(this.history.length>1&&this.history[1].time<=echoTime)this.history.shift();
      if(!this.shadowAnchored&&this.history[0].time<=echoTime){
        Object.assign(this.actors[1],this.history[0],{vx:0,vy:0,surface:null,portalLock:true});
      }
    }
    const inLight=Boolean(this.zoneAt(actor,"light"));
    const enteredLight=inLight&&!actor.inLight;
    actor.inLight=inLight;
    if(this.controlled===1&&enteredLight){
      this.switchCharacter(true);
      this.notice="Jasný paprsek přepnul ovládání na panáčka.";
      return;
    }
    const hero=this.level.companionMode==="switch"?this.actors[0]:actor;
    const shadow=this.level.companionMode==="switch"?this.actors[1]:this.echo;
    const shadowPerson=this.level.shadow&&shadow&&!this.zoneAt(shadow,"light")?shadow:null;
    const signals=new Map();
    for(const o of this.level.objects)if(o.enabled&&editorControllers.has(o.type)) {
      let value=wireReady(o)||this.states.get(o.id).toggled;
      if(o.type==="waterTank")value=this.states.get(o.id).fill>=o.fillThreshold;
      if(o.type==="timedButton")value=this.time-this.states.get(o.id).usedAt<o.pulseDuration;
      const pressure=editorPressureOperators.has(o.type);
      const operator=pressure?editorOperator(o):null;
      const contact=(person,side)=>o.type==="switch"?this.pressureContact(person,o):
        this.cooperativeContact(person,o,o.type==="dual"&&side>.5?1:0);
      const heroContact=pressure&&contact(hero,.25);
      const shadowContact=pressure&&contact(shadowPerson,.75);
      if(o.type==="switch")value=(operator!=="shadow"&&heroContact)||(operator!=="hero"&&shadowContact)||
        this.level.objects.some(crate=>{
          if(!["crate","metalWeight"].includes(crate.type)||!crate.enabled||editorBlockGone(crate,this.states.get(crate.id),this.time))return false;
          const body=this.objectAt(crate);
          const contact=editorLocalPoint(o,{x:editorClamp(o.x+o.w/2,body.x,body.x+body.w),y:body.y+body.h});
          return contact.x>0&&contact.x<o.w&&contact.y>=-7&&contact.y<=o.h+7;
        });
      if(o.type==="switch"){
        const state=this.states.get(o.id);
        if(value)state.lastPressureContact=this.time;
        value||=this.time-(state.lastPressureContact??-Infinity)<.10;
      }
      if(o.type==="shadowSwitch")value=(operator!=="shadow"&&heroContact)||(operator!=="hero"&&shadowContact);
      if(o.type==="dual"){
        const state=this.states.get(o.id);
        if(o.controlArt){
          if(!!state.leftPressed!==(operator!=="shadow"&&!!heroContact))state.leftAt=this.time;
          if(!!state.rightPressed!==(operator!=="hero"&&!!shadowContact))state.rightAt=this.time;
        }
        state.leftPressed=operator!=="shadow"&&heroContact;
        state.rightPressed=operator!=="hero"&&shadowContact;
        value=operator==="hero"?state.leftPressed:operator==="shadow"?state.rightPressed:state.leftPressed&&state.rightPressed;
      }
      if(pressure){
        const controlledShadow=this.controlled===1;
        const denied=(controlledShadow?shadowContact:heroContact)&&
          !editorOperatorAllows(o,controlledShadow)&&!this.snowBlocksUse(o);
        const state=this.states.get(o.id);
        if(denied&&!state.operatorContact)this.denyOperator(o,controlledShadow);
        state.operatorContact=denied;
      }
      value=editorMachineSignal(this,o,hero,shadowPerson)??value;
      if(["switch","shadowSwitch","dual"].includes(o.type)&&this.snowBlocksUse(o))value=false;
      if(o.controlArt&&Boolean(value)!==this.states.get(o.id).pressed)this.states.get(o.id).controlAt=this.time;
      signals.set(o.id,value);this.states.get(o.id).pressed=Boolean(value);
      if(o.type==="switch"&&value&&(this.controlled===1?shadowContact:heroContact)&&editorOperatorAllows(o,this.controlled===1)&&editorPressureMotionEnabled(o)&&typeof EditorPuppetV82!=="undefined")EditorPuppetV82.recordPlateContact?.(this,this.actor,o);
    }
    if(this.cameraResult&&(input.jumpPressed||input.switchPressed))this.cameraResult=null;
    for(const controller of this.level.objects){
      if(!controller.enabled||controller.lookAtResult===false||!editorCanFrameResult(controller))continue;
      const temperatureTap=controller.type==="lever"&&this.level.objects.find(o=>
        o.enabled&&o.type==="waterTap"&&o.waterTemperature==="mixed"&&o.hotWaterSource===controller.id);
      if(!controller.lookAtResult&&!temperatureTap)continue;
      const state=this.states.get(controller.id);
      const signalChanged=this.signals.has(controller.id)&&Boolean(this.signals.get(controller.id))!==Boolean(signals.get(controller.id));
      const used=state.usedAt===this.time&&state.resultShotUsedAt!==state.usedAt;
      if(!signalChanged&&!used)continue;
      if(used)state.resultShotUsedAt=state.usedAt;
      if(controller.type==="timedButton"&&!signals.get(controller.id))continue;
      const area=editorCameraArea(controller.lookArea,this.level);
      const targets=[...this.level.objects,...this.level.blocks].filter(o=>o.enabled&&o.id!==controller.id);
      const linked=targets.filter(o=>editorControlLinks(o).some(link=>link.id===controller.id));
      const related=[controller.carriedTarget,controller.ropeTarget,controller.metalTarget,controller.freezeTarget,controller.airOutlet];
      const target=targets.find(o=>o.id===controller.lookTarget)||temperatureTap||
        linked.find(o=>editorSignal(o,this.time,this.signals)!==editorSignal(o,this.time,signals))||linked[0]||
        targets.find(o=>related.includes(o.id))||controller;
      this.cameraResult={id:target.id,area,start:this.time,
        duration:Number.isFinite(controller.lookDuration)?editorClamp(controller.lookDuration,.65,8):temperatureTap?2.45:1.6,
        zoom:Number.isFinite(controller.lookZoom)?editorClamp(controller.lookZoom,.5,3):temperatureTap?2.8:1,
        temperature:temperatureTap?(signals.get(controller.id)?"warm":"cold"):undefined};
    }
    wireTargets(this,signals);this.signals=signals;
    this.activeHint=null;
    let nearestHint=Infinity,hintOpacities;

    for(const original of this.level.objects) {
      // Only these objects can mutate state in this contact pass. Fire danger
      // is a live property and is never excluded by type.
      if(!original.enabled||!original.fireDanger&&original.electricDanger!==true&&!editorCollectors.has(original.type)&&!editorActorContactTypes.has(original.type))continue;
      const o=this.objectAt(original),s=this.states.get(o.id);
      if(editorCarryLoose(this.level,o)&&s.carrier!=null)continue;
      const p=editorLocalPoint(o,{x:actor.x,y:actor.y-25});
      const within=p.x>-10&&p.x<o.w+10&&p.y>-25&&p.y<o.h+25;
      const cover=editorItemCover(this.level,o,this.states,this.time,surface=>this.objectAt(surface)),center=editorWorldPoint(o,o.w/2,o.h/2);
      const reachesSnow=cover?.behavior==="snow"&&cover.id!==o.containerId&&actor.y>=center.y&&
        Math.abs(actor.x-center.x)<(actor.halfWidth||12)+o.w/2;
      const canReach=!cover||reachesSnow;
      const collectible=!installedWire(o)&&!s.frayed&&editorCollectors.has(o.type)&&(o.type!=="rope"||!o.ropePrebound);
      if(collectible&&!s.released&&s.collectedAt===null){
        const uncovered=s.hadCover&&!cover;
        // A linked item is only released by its container. An unlinked item can be dug out of snow.
        const dugOut=within&&reachesSnow;
        if(uncovered||dugOut){
          this.revealItem(o,s,o.x,o.y);
          // Surface snow is still solid after discovery, so the uncovered item stays within reach.
          if(dugOut)s.falling=false;
        }else if(cover)s.hadCover=true;
      }
      if(collectible&&!editorCarryLoose(this.level,o)&&!input.previewKeepRewards&&!editorRevealing(s,this.time)&&(!this.level.shadowFollow||this.controlled===0)&&within&&canReach&&s.collectedAt===null) {
        s.collectedAt=this.time;this.collected.add(o.id);if(typeof EditorPuppetV82!=="undefined")EditorPuppetV82.recordSmallPickup?.(this,actor,original,o);if(editorTools.has(o.type))this.tools.add(o.type);this.notice="Sebráno: "+(o.name||editorToolNames[o.type]||({magicWand:"Kouzelná hůlka",matches:"Sirky",lighter:"Zapalovač"})[o.type]||o.type);
        if(o.pickupInfoEnabled===true&&editorPickupInfoTypes.has(o.type)){
          this.pickupCards.push({
            id:o.id,title:o.name||editorCatalog.find(item=>item.type===o.type)?.label||o.type,
            message:typeof o.pickupInfoText==="string"?o.pickupInfoText:""
          });
        }
      }
      if(o.type==="hint"){
        const distance=editorHintDistance(o,actor);
        if(distance<nearestHint&&this.elementOpacity(o,hintOpacities??=editorGroupOpacities(this.level))>0){
          this.activeHint=o;nearestHint=distance;
        }
      }
      if(o.type==="shadowModePad"&&this.controlled===0){
        const contact=actor.grounded&&this.standing(actor,o);
        if(contact&&!s.pressed)this.applyShadowPad(o);
        s.pressed=contact;
      }
      if(o.type==="rope"&&this.collected.has(o.id)&&s.collectedAt===this.time)
        this.showInteractionNotice("Lano je v batohu. U kotvy zvol Použít nebo stiskni E.");
      if(o.type==="checkpoint"&&within&&(!this.level.shadowFollow||this.controlled===0)) {
        this.checkpointId=o.id;
        this.spawn={x:o.x+o.w/2,y:o.y+o.h,halfWidth:actor.halfWidth};
        if(!s.pressed)s.usedAt=this.time;
        if(!s.regrouped&&o.regroup&&this.controlled===0&&this.level.shadow&&this.level.companionMode==="switch"){
          s.regrouped=true;
          this.shadowAnchored=false;
          if(this.level.shadowFollow)this.history=[];
          const companion=this.actors[1];
          Object.assign(companion,{x:this.spawn.x-26,y:this.spawn.y,renderY:this.spawn.y,cameraFollowY:this.spawn.y,stairCameraY:null,stairWalkUntil:null,vx:0,vy:0,grounded:false,surface:null,portalLock:true,crouch:false,climbing:false,ladderExitId:null,pose:null,direction:0});
        }
        s.pressed=true;
      }
      if(o.type==="beacon"&&this.level.companionMode==="switch"&&this.level.shadow){
        const touched=within&&!actor.beaconContact?.has(o.id);
        actor.beaconContact??=new Set();
        if(within)actor.beaconContact.add(o.id);else actor.beaconContact.delete(o.id);
        if(touched){
          const other=this.actors[1-this.controlled];
          other.beaconContact??=new Set();other.beaconContact.add(o.id);
          this.switchCharacter();return;
        }
      }
      if(o.electricDanger===true&&["socket","cableInput"].includes(o.type)){
        const live=o.type==="socket"?Boolean(wireReady(o)||s.toggled):Boolean(this.signals.wired?.get(o.id));
        if(live&&!s.electricLive)s.electricAt=this.time;
        s.electricLive=live;
        if(live&&this.time-(s.electricAt??this.time)>=.25&&!this.testInvulnerable&&this.controlled===0&&this.time>=this.protectedUntil&&!actor.roleHidden){
          const port=editorCablePort(o),radius=Math.max(6,Math.min(16,o.w*.20,o.h*.20));
          const half=actor.halfWidth||12,height=(actor.crouch?40:64)*this.level.start.h/80;
          const dx=Math.max(0,Math.abs(port.x-actor.x)-half),dy=Math.max(0,actor.y-height-port.y,port.y-actor.y);
          if(Math.hypot(dx,dy)<radius){this.die("Zasáhl tě elektrický výboj.","electric",actor);return;}
        }
      }
      if(this.testInvulnerable||!s.active||this.controlled===1||this.time<this.protectedUntil)continue;
      let danger=false;
      if(o.fireDanger&&s.value>.04&&s.fireExtinguishedAt==null&&!actor.roleHidden){
        const fire=editorFireStyle(o);
        if(fire){
          const pose=typeof editorLampPose==="function"?editorLampPose(o,this):o;
          const bodyHeight=(actor.crouch?40:64)*this.level.start.h/80;
          const half=actor.halfWidth||12;
          const corners=[[-half,0],[half,0],[-half,-bodyHeight],[half,-bodyHeight]].map(([x,y])=>
            editorLocalPoint(pose,{x:actor.x+x,y:actor.y+y}));
          const x=fire.x*o.w/100,y=fire.y*o.h/100;
          const radius=Math.min(o.w*.23,fire.flame*o.w*.0034);
          danger=Math.min(...corners.map(p=>p.x))<x+radius&&Math.max(...corners.map(p=>p.x))>x-radius&&
            Math.min(...corners.map(p=>p.y))<y&&Math.max(...corners.map(p=>p.y))>y-fire.flame*o.h*.008;
        }
      }
      if(o.type==="vine")danger=editorPointInBlock({x:actor.x,y:actor.y-8},o);
      if(o.type==="laser")danger=p.x>=18&&p.x<=18+(o.w-36)*s.value&&Math.abs(p.y-o.h/2)<20;
      if(o.type==="spikes")danger=!o.decorOnly&&within&&s.value>.65;
      if(o.type==="fog")danger=within&&s.value>.2;
      if(o.type==="boulder")danger=within&&s.brokenAt===null;
      if(o.type==="weight")danger=editorWeightHits(o,oldWeightMotions.get(o.id)||0,s.motion,actor,{x:previousX,y:previousY},(actor.crouch?40:64)*this.level.start.h/80);
      if(danger){
        this.activeHint=null;
        const messages={vine:"Zachytily tě trny liány.",laser:"Zasáhl tě laser.",spikes:"Dopadl jsi na bodáky.",
          fog:"Ztratil ses v nebezpečné mlze.",boulder:"Přimáčkl tě balvan.",weight:"Srazilo tě kyvadlo."};
        this.die(o.fireDanger?"Popálil tě oheň.":messages[o.type]||"Zásah překážkou. Zkus to znovu.",o.fireDanger?"fire":o.type,actor);
        return;
      }
    }
    if(this.deaths===priorDeaths&&this.checkElementHazards(actor,dt,{x:previousX,y:previousY}))return;
    if(this.deaths===priorDeaths&&actor.y>this.level.height+6){this.activeHint=null;this.die("Pád. Návrat na start nebo kontrolní bod.","fall",actor);return;}
    this.goalMissing=0;this.goalMessage="";
    const goal=this.level.goal,finisher=this.actor;
    const bodyHeight=(finisher.crouch?40:64)*this.level.start.h/80;
    const atGoal=Math.abs(finisher.x-goal.x)<=goal.w/2+(finisher.halfWidth||12)&&
      finisher.y>=goal.y-goal.h&&finisher.y-bodyHeight<=goal.y+4;
    if(!atGoal||this.deaths!==priorDeaths)return;
    if(this.controlled===1){
      this.goalMessage="Cíl musí projít panáček. Přepni na něj pomocí Q nebo ⇄.";
      return;
    }
    const missing=this.level.objects.filter(o=>o.enabled&&o.required&&!installedWire(o)&&editorCollectors.has(o.type)&&(o.type!=="rope"||!o.ropePrebound)&&!this.collected.has(o.id));
    this.goalMissing=missing.length;
    if(missing.length){
      const names=[...new Set(missing.map(o=>o.name||editorCatalog.find(item=>item.type===o.type)?.label||o.type))];
      this.goalMessage="Cíl je zatím zamčený. Chybí "+missing.length+" povinných předmětů: "+names.slice(0,3).join(", ")+(names.length>3?"…":".");
      return;
    }
    if(editorSeasonalGoal(goal.goalStyle)){
      this.goalOpening={age:0,duration:1.05};
      this.notice="Cíl se otevírá…";
      return;
    }
    this.won=true;
    this.notice="Level dokončen!";
  }
}

function drawEditorOutdoorDesign(ctx,o,{form,detail,snow}){
  const {box,disk,path,glow}=propBrush(ctx);
  const c=o.decorColor||editorOutdoorColors[o.type],ink="#303342",wood="#765849",green="#688766";
  const ice="#91bfd6",paper="#f2dec1",gold="#ecc68a",snowBlue="#9db8d3";
  const snowy=snow||o.theme==="snow";
  const line=(points,fill=ink,w=3)=>path(points,fill,w);
  const edge=(x,y,w)=>{
    if(!snowy)return;
    const points=[[x,y+1],[x+w*.15,y-2],[x+w*.39,y],[x+w*.62,y-2.8],[x+w*.88,y-1],[x+w,y+1]];
    line(points,snowBlue,5);line(points.map(([px,py])=>[px,py-2]),"#e6f3fa",4);
  };
  const beam=(x,y,w,h,fill=c,r=3)=>{
    box(x,y,w,h,ink,r);
    box(x+1.3,y+1.3,w-2.6,h-2.6,fill,Math.max(0,r-1.3));
  };
  const oval=(x,y,rx,ry,fill)=>{
    ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();
  };
  const polygon=(points,fill)=>{
    path(points,fill);line([...points,points[0]],ink,1.8);
  };
  const fruit=(x,y,r,fill)=>{
    disk(x,y,r,fill);disk(x-r*.28,y-r*.28,r*.23,"#ffffff55");
  };
  const wheels=(centers,y,r)=>{
    for(const x of centers){disk(x,y,r,ink);disk(x,y,r*.68,wood);disk(x,y,r*.23,gold);}
  };
  const roof=(y,peak,fill=c)=>{
    polygon([[5,y],[29,peak],[71,peak],[95,y]],fill);
    edge(11,y-1,78);
    line([[13,y-4],[87,y-4]],"#f1d8b15c",1.3);
  };
  const trunk=(x,top,bottom,width,fill=wood)=>{
    polygon([[x-width/2,bottom],[x-width*.3,top],[x+width*.24,top],[x+width/2,bottom]],fill);
    line([[x+width*.17,top+7],[x+width*.22,bottom-3]],"#ffffff33",1.4);
  };

  switch(form){
    case "tree":{
      const bare=detail===6, birches=detail===5, palm=detail===3, cactus=detail===4;
      if(cactus){
        line([[50,94],[50,24]],ink,17);line([[50,94],[50,24]],c,13);
        for(const [side,y] of [[-1,52],[1,63]]){
          const branch=[[50,y+16],[50+side*22,y+12],[50+side*26,y-11]];
          line(branch,ink,12);line(branch,c,8);
        }
        line([[47,34],[47,83]],"#b6ca8d",1.2);
        fruit(54,22,4,"#ce8a9e");
        break;
      }
      for(const x of birches?[36,59]:[50])trunk(x,bare?32:43,96,palm?9:birches?8:13,birches?c:wood);
      if(bare||birches){
        for(const [x,y,tx,ty] of [[47,65,21,34],[47,47,37,18],[52,61,83,29],[52,40,65,13],[60,66,79,51]]){
          line([[x,y],[(x+tx)/2,ty+10],[tx,ty]],birches?"#817668":c,birches?3:4);
          edge(tx,ty,Math.min(11,Math.abs(tx-x)*.34));
        }
        if(birches)for(const x of [36,59])for(const y of [59,70,80,87])line([[x-3,y],[x+3,y-1]],ink,1.2);
      }else if(palm){
        for(const [x,y] of [[8,32],[17,18],[39,9],[64,9],[82,21],[94,40]]){
          polygon([[49,30],[(x+50)/2,y-9],[x,y],[x+4,y+12]],c);
        }
        for(const x of [45,51,57])fruit(x,36,4,wood);
      }else{
        const clusters=detail===1?[[29,43,20],[37,25,18],[59,20,20],[74,36,22],[56,49,22]]:
          [[24,44,16],[39,30,20],[61,30,21],[77,45,17],[53,48,23]];
        for(const [x,y,r] of clusters){
          disk(x,y,r,detail===1?"#82544b":green);
          disk(x-2,y-3,r*.85,c);
        }
        if(detail===2)for(const [x,y] of [[27,42],[41,27],[63,41],[73,50],[55,52]])fruit(x,y,3.8,"#d87868");
      }
      break;
    }
    case "conifer":{
      const locations=detail===5?[[32,.63],[65,.84]]:[[50,1]];
      for(const [x,s] of locations){
        trunk(x,59,96,10*s);
        for(let i=0;i<detail-(detail===5?2:0);i++){
          const base=88-i*14*s,top=base-(detail===2?39:45)*s,span=(detail===3?28:43)*s-i*4;
          polygon([[x,top],[x+span,base],[x,base-3],[x-span,base]],c);
          edge(x-span*.52,base-9,span*1.04);
        }
      }
      break;
    }
    case "growth":{
      if(detail===4){
        line([[9,83],[40,73],[64,52],[91,41]],wood,7);
        line([[38,74],[31,51],[20,42]],wood,4);
        line([[63,55],[70,32],[86,19]],wood,4);
        break;
      }
      if(detail===9){
        box(7,44,86,46,c,12);
        for(const x of [17,35,53,70,84]){disk(x,48,12,c);edge(x-8,43,16);}
        break;
      }
      for(let i=0;i<detail;i++){
        const x=13+i*74/Math.max(1,detail-1),y=18+(i*19+detail*7)%46;
        const root=detail===8?28+i*8:50+(i-detail/2)*3;
        line([[root,94],[(root+x)/2,y+26],[x,y]],c,2.7);
        polygon([[x,y],[x-8,y+18],[x+2,y+13]],c);
        if(detail===5||detail===8)polygon([[x+2,y+18],[x+11,y+12],[x+8,y+25]],green);
        if(detail===6)fruit(x,y+3,2.8,"#514261");
        edge(x-4,y+2,8);
      }
      break;
    }
    case "flowers":
      oval(50,91,46,6,wood);
      for(let i=0;i<detail;i++){
        const x=13+i*74/Math.max(1,detail-1),y=23+(i*19)%39;
        line([[x,y],[x-2,91]],green,2.8);
        path([[x-4,y+20],[x-12,y+12],[x-9,y+28]],green);
        if(detail===7){
          for(let petal=0;petal<4;petal++)oval(x+(petal%2?2:-2),y+petal*4,4,3,c);
        }else{
          for(let petal=0;petal<8;petal++){
            const angle=petal*Math.PI/4;
            disk(x+Math.cos(angle)*8,y+Math.sin(angle)*8,4,c);
          }
          disk(x,y,5,wood);
        }
      }
      break;
    case "lamp":{
      const short=detail===1, arms=detail===2?[24,76]:[detail===3?75:50];
      const y=short?39:24;
      beam(42,short?62:42,16,short?32:50,c);
      beam(30,90,40,7,ink);
      for(const x of arms){
        if(x!==50)line([[50,51],[50,y-10],[x,y-10],[x,y]],c,4);
        glow(x,y,27,"#ffd98b59");
        polygon([[x-15,y-9],[x+15,y-9],[x+11,y+14],[x-11,y+14]],gold);
        line([[x,y-7],[x,y+13]],ink,1.5);
        polygon([[x-19,y-8],[x,y-18],[x+19,y-8]],c);
        edge(x-15,y-10,30);
      }
      break;
    }
    case "seat":
      for(const x of [18,79])line([[x,59],[x-3,93]],wood,6);
      if(detail!==2){
        beam(12,21,76,28,c);
        line([[18,33],[82,33]],wood,2);
        edge(14,22,72);
      }else{
        beam(22,28,21,20,ice);beam(55,20,13,28,gold);beam(72,32,14,16,paper);
      }
      beam(detail===3?3:9,53,detail===3?94:82,15,c);
      edge(11,55,78);
      break;
    case "shelter":
      if(detail===5){
        polygon([[5,93],[51,17],[96,93]],c);
        polygon([[32,93],[51,39],[70,93]],ink);
        line([[51,18],[51,91]],paper,1);
        break;
      }
      for(const x of [13,81])beam(x,29,6,65,wood);
      if(detail===2||detail===3){
        box(21,33,58,50,detail===3?"#9ac7ba99":"#76a0bd88",2);
        for(const x of [30,51,71])line([[x,33],[x,84]],c,2);
        if(detail===2)beam(27,71,46,9,wood);
        else line([[18,33],[50,13],[82,33]],c,4);
      }else if(detail===4){
        line([[35,29],[35,72]],ink,2);line([[64,29],[64,72]],ink,2);
        beam(29,70,42,10,c);
      }else{
        oval(50,73,28,7,c);
        polygon([[22,73],[78,73],[75,94],[25,94]],c);
        oval(50,72,19,4,ink);edge(25,70,50);
      }
      roof(31,13,detail===3?"#8db4ac":c);
      break;
    case "post":
      beam(44,34,11,62,wood);
      if(detail===3){
        disk(50,31,24,c);disk(50,31,19,paper);
        line([[50,18],[50,31],[60,36]],ink,2.5);
      }else if(detail===4){
        beam(26,24,49,38,c,8);line([[35,38],[66,38]],ink,3);
      }else if(detail===5){
        beam(15,18,70,51,c);
        for(const [x,y] of [[23,26],[46,30],[59,24]])box(x,y,13,23,paper,1);
      }else if(detail===6){
        beam(27,27,46,43,c);roof(29,10,wood);disk(50,44,7,ink);line([[50,49],[50,57]],wood,3);
      }else{
        polygon([[15,27],[68,27],[86,39],[68,50],[15,50]],c);
        polygon([[85,53],[34,53],[16,64],[34,73],[85,73]],c);
        line([[31,37],[61,37]],paper,1.4);edge(17,28,55);
      }
      break;
    case "stall":{
      if(detail!==4){
        beam(13,36,74,57,c);
        box(20,41,60,27,ink,2);
        if(detail===3){
          for(const [x,y] of [[32,56],[50,52],[67,58]]){beam(x-5,y,10,11,wood);fruit(x,y-4,5,gold);}
        }else if(detail===2){
          for(const x of [36,59]){box(x-4,55,8,10,paper,2);line([[x-2,51],[x+2,47]],"#f0e2d295",1);}
        }else {
          for(const x of [31,50,70])fruit(x,61,4,detail===5?paper:gold);
        }
        beam(9,65,82,8,wood);
      }
      polygon([[8,40],[20,17],[80,17],[92,40]],c);
      for(let i=0;i<4;i++){
        const x=21+i*16;
        path([[x,18],[x+7,18],[x+6,40],[x-4,40]],detail===2?"#dfbfa7":paper);
      }
      edge(20,17,60);
      break;
    }
    case "container":{
      if(detail===3){
        for(const [x,fill] of [[8,c],[37,"#668d76"],[66,"#bc9e6d"]]){
          beam(x,39,26,52,fill);beam(x-1,34,28,8,ink);box(x+7,55,12,8,paper,1);
          edge(x+1,36,24);
        }
      }else if(detail===4){
        beam(7,57,86,34,c);
        for(const x of [19,37,55,74]){line([[x,59],[x,38]],green,3);disk(x,36,6,green);}
        line([[12,69],[87,69]],wood,2);
      }else if(detail===5){
        beam(21,35,57,58,c);
        for(const y of [48,61,74])line([[24,y],[75,y]],wood,2);
        beam(35,79,30,8,ink);roof(36,21,c);
      }else{
        for(let i=0;i<3;i++){
          const y=38+i*17,w=65-i*9;
          polygon([[50-w/2,y],[50+w/2,y],[50+w*.36,y+23],[50-w*.36,y+23]],c);
          line([[50-w/2,y+3],[50+w/2,y+3]],paper,1.2);
          if(i===0)edge(50-w/2,y,w);
        }
      }
      break;
    }
    case "marker":
      beam(10,83,80,12,wood);
      polygon([[20,83],[44,14],[56,14],[80,83]],c);
      polygon([[35,43],[65,43],[70,56],[30,56]],paper);
      break;
    case "fence":{
      if(detail===5){
        for(const x of [14,33,66,85])beam(x,51,5,45,wood);
        beam(6,43,88,16,c);
        for(const x of [19,36,52,69,85])line([[x,44],[x,58]],wood,2);
        edge(6,44,88);
      }else{
        for(const y of [43,69])beam(5,y,90,6,wood);
        const count=detail===3?4:detail===4?8:6;
        for(let i=0;i<count;i++){
          const x=12+i*76/(count-1),top=detail===2?27-i%3*3:26;
          polygon([[x-3,92],[x-3,top],[x,top-5],[x+3,top],[x+3,92]],c);
          if(detail===4)fruit(x,(i*11)%27+38,3.5,"#db8da3");
          if(detail===3)box(x-3,57,6,11,paper,1);
          edge(x-3,top,6);
        }
      }
      break;
    }
    case "tool":
      if(detail===1){
        beam(23,39,51,48,c,8);line([[23,47],[10,36],[7,62],[24,67]],c,4);
        line([[71,65],[89,39],[95,43]],c,8);disk(51,40,8,ink);
      }else if(detail===2){
        wheels([35],81,12);
        polygon([[14,35],[75,35],[61,69],[32,69]],c);
        line([[62,62],[88,46],[96,46]],wood,4);
      }else{
        line([[28,11],[43,72]],wood,5);line([[73,12],[62,84]],wood,5);
        polygon([[24,67],[47,62],[50,81],[42,92],[28,86]],c);
        line([[49,81],[76,85]],c,4);
        for(const x of [51,58,65,72])line([[x,83],[x,92]],c,2);
      }
      break;
    case "water":
      if(detail===3){
        polygon([[3,47],[23,35],[77,35],[97,47],[80,72],[20,72]],c);
        polygon([[15,48],[26,43],[74,43],[85,48],[73,61],[27,61]],ink);
        line([[26,62],[75,28]],gold,3);
      }else if(detail===2){
        oval(50,76,44,14,ice);
        for(const [x,y] of [[22,65],[45,72],[67,61],[78,73]]){
          oval(x,y,13,6,c);line([[x,y],[x+10,y-4]],green,1);
        }
        fruit(47,62,6,"#d8a9c1");
      }else if(detail===4){
        polygon([[7,52],[93,52],[83,90],[17,90]],c);
        oval(50,52,43,10,ink);oval(50,52,36,6,ice);
        edge(10,51,80);
      }else{
        beam(38,78,24,12,c);beam(45,53,10,27,c);
        oval(50,52,34,8,c);oval(50,50,27,5,ice);
        edge(20,51,60);
      }
      break;
    case "rock":{
      const count=detail===1?4:detail===2?1:detail===3?7:5;
      for(let i=0;i<count;i++){
        const x=detail===1?50:detail===2?50:14+i*72/(count-1);
        const y=detail===1?83-i*15:detail===2?58:77+(i*11)%12;
        const r=detail===1?16-i*2:detail===2?40:8+(i*7)%11;
        polygon([[x-r,y+r*.3],[x-r*.7,y-r*.37],[x+r*.1,y-r*.68],[x+r*.75,y-r*.37],[x+r,y+r*.3]],c);
        edge(x-r*.59,y-r*.38,r*1.2);
      }
      if(detail===3)for(const x of [39,51,61])line([[x-4,80],[x+7,68]],wood,2.8);
      break;
    }
    case "supply":{
      if(detail===3){
        for(const [x,y] of [[50,77],[48,67],[52,57]]){
          oval(x,y,32,13,c);oval(x,y,22,6,wood);
        }
      }else if(detail===5){
        for(const [x,y] of [[14,81],[39,81],[65,81],[86,81],[27,61],[53,61],[76,61],[49,42]]){
          oval(x,y,13,9,c);line([[x-6,y+2],[x+6,y+2]],wood,1.2);
        }
      }else if(detail===1){
        for(const [x,y] of [[28,77],[50,77],[72,77],[39,56],[61,56],[50,35]]){
          disk(x,y,12,wood);disk(x,y,9,c);disk(x,y,4,gold);
          edge(x-6,y-9,12);
        }
      }else{
        const positions=detail===2?[[13,38],[54,25]]:detail===4?[[13,54],[54,54],[32,20]]:[[7,52],[52,52]];
        for(const [x,y] of positions){
          const width=detail===6?40:34,height=detail===2?56:33;
          beam(x,y,width,height,c,detail===2?9:3);
          if(detail===2)for(const band of [12,40])line([[x+1,y+band],[x+width-1,y+band]],ink,3);
          else line([[x+3,y+height-4],[x+width-3,y+4]],wood,3);
          if(detail===6)for(let i=0;i<4;i++)fruit(x+5+i*9,y+2,4,i%2?gold:"#b9695c");
        }
      }
      break;
    }
    case "ruin":{
      if(detail===2){
        for(const x of [16,68])beam(x,45,16,49,c);
        polygon([[12,53],[22,28],[38,16],[62,16],[78,28],[88,53],[70,53],[59,35],[41,35],[30,53]],c);
        line([[26,34],[36,42]],wood,1.8);line([[72,34],[63,42]],wood,1.8);
      }else if(detail===3||detail===6){
        for(let i=0;i<4;i++){
          const x=5+i*21,y=35+(detail===3?(i%3)*13:i*12);
          beam(x,y,23,93-y,c);
          for(let py=y+10;py<91;py+=12)line([[x+1,py],[x+22,py]],wood,1);
        }
      }else {
        beam(22,86,56,10,c);
        if(detail===1)polygon([[33,85],[35,26],[46,20],[61,30],[64,85]],c);
        else if(detail===4)polygon([[34,86],[39,27],[50,9],[62,27],[67,86]],c);
        else {polygon([[32,85],[40,58],[30,50],[45,38],[60,42],[65,61],[70,85]],c);disk(50,31,11,c);}
        line([[47,48],[43,59],[52,73]],"#ddd0cd82",2);
      }
      break;
    }
    case "harvest":
      if(detail===1){
        for(const [x,y,r] of [[24,70,15],[51,60,22],[77,73,13]]){
          oval(x,y,r,r*.75,c);oval(x,y,r*.57,r*.74,"#cf8d51");line([[x,y-r*.69],[x+3,y-r]],green,3);
        }
      }else if(detail===2){
        for(const [x,y,r] of [[35,48,9],[49,43,12],[62,48,9]])fruit(x,y,r,gold);
        polygon([[19,53],[81,53],[71,89],[29,89]],c);
        for(let y=60;y<84;y+=6)line([[30,y],[70,y]],wood,1.3);
      }else{
        line([[50,28],[50,95]],wood,5);line([[17,47],[83,47]],wood,4);
        polygon([[36,39],[65,39],[77,52],[61,58],[64,75],[37,75],[41,57],[24,53]],c);
        disk(50,28,11,paper);line([[37,24],[63,24]],wood,4);beam(42,12,16,11,wood);
      }
      break;
    case "festival":
      if(detail<=2){
        const curve=Array.from({length:11},(_,i)=>[3+i*9.4,19+Math.sin(i*Math.PI/10)*28]);
        line(curve,ink,2.5);
        for(let i=1;i<10;i++){
          const [x,y]=curve[i];
          if(detail===1)polygon([[x-4,y],[x+5,y],[x+2,y+17]],i%2?c:gold);
          else {glow(x,y+7,9,"#fbd79461");disk(x,y+6,3,i%2?c:gold);}
        }
      }else if(detail===3){
        beam(48,34,4,61,wood);polygon([[4,49],[34,24],[50,18],[66,24],[96,49]],c);
        line([[23,47],[50,20],[77,47]],paper,1.5);
      }else{
        for(const x of [9,85])beam(x,25,6,71,wood);
        beam(10,20,80,27,c);
        line([[23,30],[77,30]],gold,2);
        for(const x of [18,82])fruit(x,48,3,gold);
      }
      break;
    case "winter":{
      if(detail===1||detail===2){
        const h=detail===1?39:59;
        polygon([[3,89],[15,76],[29,85-h*.55],[53,86-h],[75,92-h*.52],[94,78],[98,90]],snowBlue);
        path([[4,86],[16,74],[29,82-h*.55],[53,83-h],[76,89-h*.52],[94,75],[83,86],[28,88]],"#e8f4fc");
      }else if(detail===3){
        beam(4,17,92,9,snowBlue);
        for(let i=0;i<9;i++){
          const x=8+i*10,h=19+(i*23)%49;
          polygon([[x,22],[x+7,22],[x+3,22+h]],i%2?ice:"#e2f5fc");
        }
      }else if(detail===4){
        oval(50,68,46,23,snowBlue);oval(50,65,40,17,ice);
        line([[22,69],[36,61],[54,64],[67,54]],"#e2f5fc",2);
        line([[45,72],[57,70],[74,73]],"#e2f5fc",1.5);
      }else if(detail===5){
        disk(50,76,20,"#c5deec");disk(50,50,16,"#dfedf5");disk(50,31,13,"#e7f2f8");
        line([[39,41],[61,41],[63,55]],c,4);
        disk(45,30,1.8,ink);disk(54,30,1.8,ink);
        path([[48,34],[66,35],[48,38]],"#d68954");beam(39,12,22,8,ink);
      }else if(detail===6){
        line([[9,72],[18,85],[79,85],[91,74]],ink,5);
        for(const x of [27,68])line([[x,85],[x,53]],wood,4);
        beam(11,47,77,12,c);edge(12,48,74);
      }else if(detail===7){
        oval(45,91,36,6,snowBlue);edge(13,88,64);
        line([[25,89],[38,24],[42,13]],c,7);
        line([[57,90],[55,25],[51,13]],gold,7);
        line([[72,91],[69,43],[65,27]],ink,2.7);
        line([[17,90],[22,24],[21,23]],ink,2.7);
      }else if(detail===8){
        // Paint the drift in two layers so the front bank hides the blade's cutting edge.
        ctx.beginPath();ctx.moveTo(2,95);
        ctx.bezierCurveTo(13,91,16,85,24,80);
        ctx.bezierCurveTo(31,74,46,74,51,70);
        ctx.bezierCurveTo(63,62,74,74,80,79);
        ctx.bezierCurveTo(87,84,94,83,98,95);
        ctx.quadraticCurveTo(98,99,87,99);ctx.lineTo(13,99);
        ctx.quadraticCurveTo(4,99,2,95);ctx.closePath();
        ctx.fillStyle="#a5bdd6";ctx.fill();
        ctx.strokeStyle="#536b88";ctx.lineWidth=1.6;ctx.stroke();

        line([[35,22],[58,68]],"#3a2f38",8);
        line([[35,22],[58,68]],"#c58c56",5);
        line([[34,23],[56,65]],"#efb980",1.3);
        ctx.save();ctx.translate(33,16);ctx.rotate(-.30);
        ctx.beginPath();ctx.moveTo(0,10);
        ctx.bezierCurveTo(-8,9,-14,4,-14,-4);
        ctx.quadraticCurveTo(-14,-9,-8,-9);ctx.lineTo(8,-9);
        ctx.quadraticCurveTo(14,-9,14,-4);
        ctx.bezierCurveTo(14,4,8,9,0,10);ctx.closePath();
        ctx.strokeStyle=ink;ctx.lineWidth=6.5;ctx.stroke();
        ctx.strokeStyle="#d37862";ctx.lineWidth=3.8;ctx.stroke();
        line([[-9,-10],[8,-10]],"#ef9a7d",1.5);
        ctx.restore();

        polygon([[44,67],[51,62],[62,60],[76,62],[83,79],[75,85],[54,87],[47,83]],c);
        path([[46,69],[59,66],[74,65],[80,78],[71,82],[52,84]],"#2e496566");
        line([[46,68],[52,64],[62,62],[75,64]],"#dae9f4",1.5);
        line([[58,65],[62,75]],"#deeff777",2.5);
        line([[57,64],[60,70]],ink,6);
        line([[57,64],[60,70]],"#71869a",3.3);
        disk(60,70,.85,"#e3eff7");

        ctx.beginPath();ctx.moveTo(2,95);
        ctx.bezierCurveTo(16,87,28,93,41,85);
        ctx.bezierCurveTo(48,79,56,82,63,79);
        ctx.bezierCurveTo(73,75,82,82,88,85);
        ctx.quadraticCurveTo(96,87,99,95);
        ctx.quadraticCurveTo(99,99,89,99);ctx.lineTo(13,99);
        ctx.quadraticCurveTo(4,99,2,95);ctx.closePath();
        const drift=ctx.createLinearGradient(0,77,0,100);
        drift.addColorStop(0,"#f8fcff");drift.addColorStop(.55,"#e3eff9");drift.addColorStop(1,"#a4bdd8");
        ctx.fillStyle=drift;ctx.fill();
        ctx.strokeStyle="#7188a4";ctx.lineWidth=1.2;ctx.stroke();
        line([[15,94],[27,94],[41,90]],"#c1d5e8",1.2);
        line([[71,86],[78,87],[84,90]],"#c1d5e8",1.2);
      }
      break;
    }
  }
}

function drawEditorOutdoorProp(ctx,o,time,interactiveTree=false){
  if(!interactiveTree&&editorHasPaintedProp(o)){
    ctx.save();ctx.globalAlpha*=(o.opacity??100)/100;
    const painted=editorDrawPaintedProp(ctx,o);
    ctx.restore();if(painted)return;
  }
  const {box,disk,path,glow}=propBrush(ctx);
  const color=o.decorColor||editorOutdoorColors[o.type];
  const ink="#292c36",wood="#78533e",metal="#4d5966",stone="#636c7a";
  const snow=o.theme==="snow",dry=o.theme==="sand";
  const foliageColor=["outBush","outPlanter"].includes(o.type)?"#648b59":color;
  const leaves=snow?"#759288":dry?"#9b955f":foliageColor;
  const leafShade=snow?"#47656b":dry?"#696d48":"#3e6650";
  const pale=snow?"#e2eef2":"#d6b788";
  const line=(points,fill=ink,width=4)=>path(points,fill,width);
  const slab=(x,y,w,h,fill=color,r=3)=>{
    box(x,y,w,h,ink,r);
    box(x+1.6,y+1.6,w-3.2,h-3.2,fill,Math.max(0,r-1.6));
    line([[x+4,y+3],[x+w-4,y+3]],"#ffffff30",1.3);
  };
  const oval=(x,y,rx,ry,fill)=>{
    ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();
  };
  const canopy=(clusters)=>{
    for(const [x,y,r] of clusters)disk(x,y,r,leafShade);
    for(const [x,y,r] of clusters){
      disk(x-2,y-2,r*.86,leaves);
      oval(x-r*.22,y-r*.33,r*.39,r*.17,snow?"#e2eef2":"#ffffff30");
    }
  };
  const petal=(x,y,r,fill)=>{
    for(let i=0;i<5;i++){
      const a=i*Math.PI*2/5;
      disk(x+Math.cos(a)*r*.73,y+Math.sin(a)*r*.73,r*.56,fill);
    }
    disk(x,y,r*.44,"#f7d787");
  };
  const masonry=(x,y,w,h)=>{
    slab(x,y,w,h,color,5);
    for(let row=1;row<=3;row++){
      const py=y+h*row/4,offset=row%2?7:17;
      line([[x+2,py],[x+w-2,py]],stone,1.8);
      for(let px=x+offset;px<x+w-5;px+=22)line([[px,py],[px,py+h/4-2]],stone,1.4);
    }
  };

  ctx.save();
  ctx.scale(o.w/100,o.h/100);
  ctx.globalAlpha*=(o.opacity??100)/100;
  const type=o.type,design=interactiveTree?null:editorOutdoorDesigns.get(type);
  if(design){
    drawEditorOutdoorDesign(ctx,o,design);
    ctx.restore();
    return;
  }
  switch(type){
    case "outOak":
    case "outBirch":
    case "outWillow": {
      const narrow=type==="outBirch",willow=type==="outWillow";
      const trunk=narrow?"#ddd6ba":wood;
      const base=interactiveTree?100:97;
      const outline=[[41,base],[46,66],[39,52],[47,50],[53,63],[62,52],[66,55],[56,72],[61,base]];
      path(outline,trunk);
      if(interactiveTree&&o.propMaterial){
        ctx.save();ctx.clip();editorPaintMaterial(ctx,o,o.propMaterial,[39,50,66,100]);ctx.restore();
      }
      line([[49,95],[51,70],[48,59]],narrow?"#696268":"#b58b60",2);
      if(narrow)for(const y of [65,73,83,91])line([[46,y],[51,y-1]],"#5b555c",1.5);
      canopy(narrow?[[35,46,16],[47,27,19],[58,12,10],[65,44,15],[53,50,16]]:
        willow?[[20,40,17],[34,26,22],[55,21,21],[74,28,21],[82,44,15],[51,42,22]]:
        [[23,44,17],[30,27,20],[50,19,19],[70,26,21],[78,43,17],[52,42,25]]);
      if(willow)for(const [x,y] of [[15,68],[25,74],[36,61],[65,62],[76,77],[86,69]]){
        line([[x+5,37],[x,y-9],[x-3,y]],leaves,4);
        line([[x+6,42],[x+2,y-3]],leafShade,1.4);
      }
      break;
    }
    case "outPine":
      slab(44,61,12,interactiveTree?39:36,wood);
      if(interactiveTree&&o.propMaterial)drawEditorMaterialPanel(ctx,o,o.propMaterial,44,74,12,26,2);
      for(const [top,bottom,half] of [[32,86,44],[17,67,35],[4,47,24]]){
        path([[50,top],[50+half,bottom],[50,bottom-5],[50-half,bottom]],leafShade);
        path([[50,top+3],[50+half-5,bottom-5],[50,bottom-11],[50-half+5,bottom-5]],leaves);
        if(snow)path([[50,top+4],[50+half*.58,bottom-15],[50,bottom-23],[50-half*.61,bottom-14]],pale);
        else line([[50-half*.55,bottom-8],[50,bottom-17],[50+half*.48,bottom-10]],"#c6deac50",2);
      }
      break;
    case "outHedge":
    case "outBush": {
      const hedge=type==="outHedge";
      oval(50,91,46,6,"#252e3d60");
      if(hedge)box(7,44,86,45,leafShade,8);
      canopy(hedge?[[19,52,16],[37,47,19],[58,48,20],[78,51,17]]:
        [[21,66,17],[38,54,23],[61,54,21],[78,67,16],[50,72,21]]);
      if(!hedge)for(const [x,y] of [[26,58],[38,42],[53,65],[68,47],[77,65]])petal(x,y,4.2,color);
      break;
    }
    case "outReeds":
      for(const [x,y] of [[17,36],[28,19],[42,49],[54,13],[66,28],[81,48]]){
        line([[51,95],[x+6,y+27],[x,y]],leaves,3);
        oval(x,y+3,3,9,"#a47b50");
        path([[x+4,y+35],[x+18,y+28],[x+11,y+46]],leafShade);
      }
      break;
    case "outFlowers":
      oval(50,91,46,7,wood);
      for(const [x,y] of [[16,49],[27,29],[40,53],[51,19],[64,39],[78,24],[86,49]]){
        line([[x,y],[x-4,91]],leafShade,3);
        petal(x,y,7,color);
      }
      break;
    case "outBench":
      line([[23,54],[18,96],[27,96]],metal,7);
      line([[79,54],[83,96],[91,96]],metal,7);
      line([[16,57],[16,23]],metal,6);line([[84,57],[84,23]],metal,6);
      slab(11,24,78,11);slab(11,39,78,10);slab(7,55,86,13);
      line([[11,51],[11,64],[20,70]],metal,4);line([[89,51],[89,64],[80,70]],metal,4);
      break;
    case "outLamp":
      glow(50,23,32,"#ffcf7e58");
      slab(33,91,34,8,color);slab(44,44,12,48,color);
      path([[30,14],[70,14],[65,35],[35,35]],"#ffdc95");
      line([[30,14],[35,35],[65,35],[70,14],[30,14]],ink,2.4);
      line([[50,15],[50,35]],color,2);
      path([[25,15],[50,4],[75,15]],color);disk(50,5,3.8,ink);
      slab(37,34,26,7,color);
      break;
    case "outFountain":
      slab(26,83,48,12,color);slab(45,34,10,49,color);
      oval(50,73,44,11,ink);oval(50,71,40,8,color);oval(50,70,34,5,"#79c6d3");
      path([[8,74],[18,85],[82,85],[92,74],[78,78],[22,78]],color);
      oval(50,41,20,6,color);oval(50,39,16,3.5,"#8ad6e6");
      line([[50,37],[49,22],[37,14],[28,18],[22,35]],"#a6e4ed",2.3);
      line([[50,37],[52,22],[63,14],[72,18],[78,35]],"#a6e4ed",2.3);
      for(const x of [22,33,67,78])disk(x,41+(time*29+x)%24,1.4,"#bfedf3");
      break;
    case "outBin":
      path([[22,25],[78,25],[72,92],[28,92]],color);
      for(const x of [32,43,54,65])line([[x,36],[x+1,85]],metal,3);
      slab(17,21,66,9,metal);slab(35,12,30,7,color);
      box(36,41,28,11,ink,3);slab(24,87,52,9,color);
      break;
    case "outPlanter":
      canopy([[35,48,13],[52,40,18],[68,48,13]]);
      for(const [x,y] of [[34,39],[51,28],[67,40]])petal(x,y,4.8,"#f3bb91");
      path([[16,58],[84,58],[72,92],[28,92]],color);
      slab(11,53,78,11);line([[32,73],[68,73]],"#ffffff42",2);
      break;
    case "outPicnic":
      line([[29,42],[14,95]],wood,7);line([[71,42],[86,95]],wood,7);
      line([[26,89],[74,55]],wood,5);line([[13,68],[88,68]],wood,6);
      slab(13,31,74,14);slab(4,61,21,9);slab(75,61,21,9);
      break;
    case "outGazebo":
      for(const x of [13,43,79])slab(x,36,6,56,wood);
      for(const x of [20,48,62,73])line([[x,68],[x,88]],wood,2.5);
      line([[16,68],[85,68]],color,5);slab(5,89,90,8,wood);
      path([[3,38],[30,10],[70,10],[97,38]],color);
      line([[3,38],[30,10],[70,10],[97,38],[3,38]],ink,2.8);
      line([[23,32],[77,32]],"#f4c38b80",2);
      break;
    case "outBikeRack":
      slab(7,85,86,8,stone);
      for(const x of [20,40,60,80]){
        line([[x-7,86],[x-7,38],[x-3,26],[x+3,26],[x+7,38],[x+7,86]],ink,5);
        line([[x-7,80],[x-7,38],[x-3,26],[x+3,26],[x+7,38],[x+7,80]],color,2.7);
      }
      break;
    case "outFence":
    case "outIronFence": {
      const iron=type==="outIronFence";
      for(const y of [39,69])slab(3,y,94,iron?4:8,iron?metal:wood);
      for(const x of [9,25,41,57,73,89]){
        const half=iron?2.2:4.7;
        path([[x-half,92],[x-half,23],[x,14],[x+half,23],[x+half,92]],color);
        line([[x-half,90],[x-half,26],[x,16]],iron?"#b6c1cb80":"#ebc39775",1.2);
        if(!iron)for(const y of [43,74])disk(x,y,1.4,ink);
      }
      break;
    }
    case "outWall":
      masonry(3,28,94,66);slab(1,21,98,12,color);
      break;
    case "outBollard":
      slab(16,87,68,10,stone);slab(27,21,46,68,color,7);
      oval(50,22,23,7,color);box(29,48,42,10,pale,2);
      break;
    case "outWaypost":
      slab(44,23,9,73,wood);
      path([[12,21],[68,21],[86,32],[68,43],[12,43]],color);
      path([[88,49],[33,49],[15,59],[33,70],[88,70]],color);
      for(const [x,y] of [[46,33],[51,59]])disk(x,y,2,ink);
      break;
    case "outFootbridge":
      for(const x of [8,30,70,92])line([[x,36],[x,80]],wood,4);
      line([[6,40],[29,27],[50,22],[71,27],[94,40]],color,5);
      line([[4,82],[24,72],[50,66],[75,72],[96,82]],wood,10);
      line([[4,79],[24,69],[50,63],[75,69],[96,79]],color,5);
      break;
    case "outStones":
    case "outRock": {
      const rocks=type==="outStones"?[[19,67,15],[42,55,12],[66,69,15],[86,58,11]]:[[22,70,20],[56,53,30],[80,73,16]];
      for(const [x,y,r] of rocks){
        path([[x-r,y+r*.6],[x-r*.7,y-r*.3],[x+r*.15,y-r],[x+r*.8,y-r*.3],[x+r,y+r*.6]],color);
        path([[x-r,y+r*.6],[x+r*.15,y-r*.15],[x+r*.8,y-r*.3],[x+r,y+r*.6]],stone);
        if(snow)line([[x-r*.65,y-r*.29],[x+r*.12,y-r*.9],[x+r*.73,y-r*.32]],pale,3);
      }
      break;
    }
    case "outArch":
      for(const x of [12,81])slab(x,40,7,54,color);
      line([[15,45],[20,26],[32,14],[50,8],[68,14],[80,26],[84,45]],color,7);
      line([[19,53],[41,47],[41,90],[19,92]],wood,3);
      line([[80,53],[59,47],[59,90],[80,92]],wood,3);
      for(const [x,y] of [[18,31],[29,19],[42,13],[58,13],[73,21],[81,33]])disk(x,y,4,"#b6ba77");
      break;
    case "outLog":
      slab(12,44,70,45,color,10);
      for(const y of [52,65,77])line([[18,y],[64,y+Math.sin(y)*3]],wood,2.4);
      oval(81,66,13,22,wood);oval(81,66,10,18,pale);oval(81,66,6,12,color);
      break;
    case "outStump":
      path([[23,36],[76,36],[88,93],[57,88],[48,97],[15,91]],color);
      oval(50,42,28,12,wood);oval(50,40,23,10,pale);oval(50,40,13,5.5,color);
      for(const x of [27,43,63,73])line([[x,56],[x+3,83]],wood,2.2);
      break;
    case "outLeaves":
      oval(51,85,43,8,"#6e563f");
      for(const [x,y] of [[16,71],[29,60],[41,64],[51,40],[66,65],[76,53],[87,78],[50,73]]){
        path([[x-8,y+5],[x-1,y-9],[x+11,y-6],[x+8,y+6]],color);
        line([[x-4,y+4],[x+6,y-5]],"#844d3b",1.5);
      }
      break;
    case "outMushrooms":
      for(const [x,y,w] of [[25,51,18],[54,26,24],[80,59,15]]){
        box(x-3,y,6,92-y,"#e7d8b8",2);
        oval(x,y,w,w*.46,color);
        for(const ox of [-.43,.2,.48])disk(x+w*ox,y-2,w*.09,pale);
      }
      break;
    case "outHay":
      slab(10,32,76,57,color,11);oval(79,60,14,28,color);
      for(let y=39;y<83;y+=6)line([[14,y],[65,y+3]],"#ede0a070",1.7);
      for(const x of [29,57])line([[x,34],[x,87]],"#8e684d",2.4);
      oval(80,60,8,20,"#9f774b");oval(80,60,5,13,color);
      break;
    case "outCart":
      for(const x of [27,70]){
        disk(x,77,13,ink);disk(x,77,9,wood);disk(x,77,3,pale);
      }
      line([[67,55],[86,38],[97,37]],wood,4);
      path([[10,35],[78,35],[67,68],[22,68]],color);
      line([[11,38],[78,38]],pale,3);
      for(const y of [47,57])line([[18,y],[72,y]],wood,2);
      break;
    case "outWell":
      masonry(18,56,64,39);
      oval(50,58,35,7,color);oval(50,56,27,4,"#324854");
      for(const x of [22,73])slab(x,25,5,52,wood);
      line([[29,43],[70,43]],wood,3);line([[54,43],[54,61]],pale,1.7);
      path([[11,30],[28,10],[72,10],[89,30]],"#875e59");
      line([[11,30],[28,10],[72,10],[89,30],[11,30]],ink,2.5);
      break;
  }
  ctx.restore();
}

function drawEditorBackdrop(ctx,o,palette){
  const {box,disk,path,glow}=propBrush(ctx);
  const facility=o.theme==="waterworks";
  const material=editorPropMaterial(o.type,o.propMaterial),surface=editorMaterialPalette(ctx,material);
  const color=o.decorColor||editorBackdropColor(o.type);
  const dark=facility?"#17272d":"#302438",trim=facility?"#6f8884":"#e5c8de",light="#ffdf94";
  ctx.globalAlpha*=(o.opacity??(editorBackdropWalls.has(o.type)?55:100))/100;
  if(editorHasPaintedProp(o)&&editorDrawPaintedProp(ctx,o,0,0,o.w,o.h,{fit:!editorBackdropWalls.has(o.type)}))return;
  if(facility&&["backPendant","backLantern","backSconce","backNeon","backSpot"].includes(o.type)){
    if(!surface){drawWaterworksLamp(ctx,o);return;}
    glow(o.w/2,o.h*.66,o.w*1.58,"#f2bd6d52");
  }
  if(editorBackdropWalls.has(o.type)){
    if(surface)drawEditorMaterialPanel(ctx,o,material,0,0,o.w,o.h,2);
    else box(0,0,o.w,o.h,color,2);
    if(facility&&!surface){
      const wash=ctx.createLinearGradient(0,0,0,o.h);
      wash.addColorStop(0,"#111c234a");wash.addColorStop(.4,"#63817b16");wash.addColorStop(1,"#16252c70");
      box(0,0,o.w,o.h,wash);
      for(let y=44;y<o.h;y+=44){
        path([[0,y],[o.w,y]],"#14262b80",1);
        for(let x=(y/44)%2?66:0;x<o.w;x+=132){
          path([[x,y-44],[x,y]],"#14262b88",1);
          if(x+5<o.w)disk(x+5,y-6,1,"#78908b66");
        }
      }
      return;
    }
    ctx.save();ctx.beginPath();ctx.rect(0,0,o.w,o.h);ctx.clip();
    const tile=o.type==="backTiles",stone=o.type==="backStone",panels=o.type==="backPanels";
    const seam=surface?surface.line+"85":dark,highlight=surface?surface.light+"80":trim;
    const row=tile?20:stone?30:panels?40:20,cell=tile?20:stone?60:panels?60:40;
    if(o.type==="backPlanks"){
      for(let x=20;x<o.w;x+=20){
        path([[x,0],[x,o.h]],seam,1.4);
        path([[x-8,8],[x-11,o.h*.54],[x-7,o.h-8]],"#ffffff24",1.3);
      }
    }else if(o.type==="backPlaster"){
      for(let x=30;x<o.w;x+=70)path([[x,12],[x-8,29],[x,44],[x-6,52]],"#25182b50",1);
    }else{
      for(let y=0;y<o.h;y+=row){
        path([[0,y+.5],[o.w,y+.5]],seam,1);
        for(let x=(!tile&&!panels&&Math.round(y/row)%2)?cell/2:0;x<o.w;x+=cell){
          path([[x,y],[x,y+row]],seam,1);
          if(panels)for(const dy of [5,row-5])disk(x+5,y+dy,1.5,highlight);
          if(stone)path([[x+7,y+6],[x+cell*.55,y+4]],"#ffffff30",1.5);
        }
      }
    }
    box(0,0,o.w,2,surface?.light??palette.light,1);ctx.restore();return;
  }
  const sx=o.w/100,sy=o.h/100;
  ctx.scale(sx,sy);
  const panel=(x,y,w,h,r=3)=>{
    ctx.save();ctx.scale(1/sx,1/sy);
    drawEditorMaterialPanel(ctx,o,material,x*sx,y*sy,w*sx,h*sy,r*Math.min(sx,sy));
    ctx.restore();
  };
  const rect=(x,y,w,h,fill=color,r=3)=>box(x,y,w,h,fill,r);
  const line=(points,fill=dark,width=4)=>path(points,fill,width);
  const shapedPanel=(points,x,y,w,h)=>{
    ctx.save();ctx.beginPath();ctx.moveTo(...points[0]);
    for(const point of points.slice(1))ctx.lineTo(...point);
    ctx.closePath();ctx.clip();panel(x,y,w,h,0);ctx.restore();
    line([...points,points[0]],surface.line,2);
  };
  switch(o.type){
    case "backTable":
    case "backBench":
    case "backStool":
    case "backDesk": {
      const bench=o.type==="backBench",stool=o.type==="backStool",desk=o.type==="backDesk";
      const top=bench?37:16,left=stool?24:12,right=stool?65:76;
      if(surface){
        panel(left,top,10,94-top);panel(right,top,10,94-top);
        if(bench){
          panel(15,9,7,top-9);panel(78,9,7,top-9);
          panel(12,6,76,11);panel(12,20,76,9);
        }
        if(stool)panel(26,69,46,7);
        panel(5,top,90,bench?20:14);
        line([[8,top+3],[92,top+3]],surface.light,2);
        if(desk){
          panel(62,31,25,51);
          for(const y of [36,57]){
            panel(65,y,19,17);
            rect(71,y+7,7,3,trim,1);
          }
        }
        break;
      }
      rect(left,top,10,94-top,dark);rect(right,top,10,94-top,dark);
      rect(5,top,90,bench?20:14);line([[8,top+2],[92,top+2]],trim,2);
      if(bench)line([[16,top],[16,8],[83,8],[83,top]],color,8);
      if(stool)line([[29,73],[71,73]],color,6);
      if(desk){rect(62,31,25,51);rect(67,36,15,16,dark);rect(67,57,15,18,dark);disk(74,44,2,trim);disk(74,65,2,trim);}
      break;
    }
    case "backShelf":
      if(surface){
        line([[15,51],[15,88],[35,52]],surface.line,7);
        line([[65,52],[85,88],[85,52]],surface.line,7);
        panel(4,26,92,25);
        line([[8,30],[92,30]],surface.light,2);
        disk(15,65,2,trim);disk(85,65,2,trim);
      }else {
        rect(4,26,92,25);
        line([[15,51],[15,88],[35,52]],dark,7);
        line([[65,52],[85,88],[85,52]],dark,7);
      }
      break;
    case "backCabinet":
      rect(9,4,82,92,surface?.line??dark,5);
      if(surface){
        panel(14,9,34,81);panel(52,9,34,81);
        for(const x of [18,56])line([[x,16],[x+24,16]],surface.light,2);
      }else {rect(14,9,34,81);rect(52,9,34,81);}
      disk(42,53,3,trim);disk(58,53,3,trim);break;
    case "cableHook":
    case "cableRing":
    case "cableClip":
    case "cablePulley":
    case "backPeg":
    case "backRail": {
      const rail=o.type==="backRail";
      if(surface){
        if(rail){
          panel(5,22,90,35,6);
          line([[10,28],[90,28]],surface.light,2);
        }else panel(12,21,76,51,9);
      }else rect(12,21,76,51,dark,9);
      for(const x of [24,76]){
        disk(x,34,4,trim);
        if(surface)line([[x-2,34],[x+2,34]],surface.line,1.3);
      }
      const hardware=surface?.light??color;
      const edge=surface?.line??dark;
      if(o.type==="cableRing"){
        if(surface)disk(50,63,31,edge);
        disk(50,63,29,hardware);disk(50,63,18,dark);
        if(surface){
          ctx.beginPath();ctx.arc(50,63,24,Math.PI,Math.PI*1.65);
          ctx.strokeStyle=surface.base;ctx.lineWidth=2;ctx.stroke();
        }
      }else if(o.type==="cablePulley"){
        disk(50,63,32,edge);
        disk(50,63,27,hardware);
        disk(50,63,19,dark);
        disk(50,63,8,trim);
      }else if(o.type==="cableClip"){
        const clip=[[34,67],[34,56],[40,48],[60,48],[66,56],[66,67]];
        if(surface)line(clip,edge,14);
        line(clip,hardware,10);
      }else if(rail){
        for(const x of [30,50,70]){
          const hook=[[x,43],[x,75],[x+6,68]];
          if(surface)line(hook,edge,8);
          line(hook,hardware,5);
        }
      }else if(o.type==="backPeg"){
        if(surface)line([[39,55],[61,54]],edge,18);
        line([[39,55],[61,54]],hardware,14);disk(65,54,10,trim);
      }else {
        const hook=[[35,34],[35,52],[43,64],[56,64],[67,54],[70,44]];
        if(surface)line(hook,edge,16);
        line(hook,hardware,12);
      }
      break;
    }
    case "backWindow":
    case "backShutters":
      if(surface){
        panel(10,8,80,82,4);
        rect(19,17,62,64,"#37526b",2);
        for(const x of [30,60])line([[x,36],[x+9,24]],"#a6d9e982",2);
        line([[50,17],[50,81]],surface.line,6);line([[19,49],[81,49]],surface.line,6);
        if(o.type==="backShutters")for(const x of [2,76]){
          panel(x,8,22,82);
          for(const y of [26,44,62,80]){
            line([[x+3,y],[x+19,y]],surface.line,2);
            line([[x+4,y-2],[x+18,y-2]],surface.light,1);
          }
        }
      }else {
        rect(10,8,80,82,dark);rect(16,14,68,70,color);
        line([[50,14],[50,83]],dark,5);line([[16,48],[84,48]],dark,5);
        if(o.type==="backShutters")for(const x of [2,76]){
          rect(x,8,22,82,color);for(const y of [26,44,62,80])line([[x+3,y],[x+19,y]],dark,2);
        }
      }
      break;
    case "backRoundWindow":
      if(surface){
        ctx.save();ctx.beginPath();ctx.arc(50,50,44,0,Math.PI*2);ctx.clip();
        panel(6,6,88,88,0);ctx.restore();
        disk(50,50,34,surface.line);disk(50,50,31,"#37526b");
        line([[29,42],[40,28]],"#a6d9e982",2);
      }else {disk(50,50,44,dark);disk(50,50,36,color);}
      const inset=surface?19:17;
      line([[inset,50],[100-inset,50]],surface?.line??dark,4);
      line([[50,inset],[50,100-inset]],surface?.line??dark,4);break;
    case "backDoor":
    case "backArch": {
      const arch=o.type==="backArch";
      rect(10,3,80,94,surface?.line??dark,arch?[35,35,3,3]:3);
      if(surface){
        ctx.save();
        ctx.beginPath();ctx.roundRect(17,9,66,88,arch?[29,29,2,2]:2);ctx.clip();
        panel(17,9,66,88,0);
        const start=arch?34:22;
        for(const x of [31,47,63])line([[x,start],[x,96]],surface.line+"85",1.5);
        for(const y of [38,75])line([[21,y],[79,y]],surface.light+"b0",2.4);
        ctx.restore();
        disk(70,58,6,surface.line);
      }else {
        rect(17,9,66,88,color,arch?[29,29,2,2]:2);
        for(const x of [31,47,63])line([[x,30],[x,96]],"#00000038",1.5);
      }
      disk(70,58,4,light);break;
    }
    case "backVent":
      if(surface){
        panel(4,6,92,88,6);
        rect(12,16,76,68,dark,3);
        for(const y of [22,40,58,76]){
          panel(16,y,68,7,1);
          line([[18,y+1],[82,y+1]],surface.light,1.4);
        }
        for(const x of [9,91])for(const y of [13,87])disk(x,y,2,trim);
      }else {
        rect(4,6,92,88,dark);rect(9,11,82,78);
        for(const y of [24,42,60,78])line([[16,y],[84,y]],dark,5);
      }
      break;
    case "backSconce":
      if(surface){
        panel(10,24,16,63);disk(18,31,2,trim);disk(18,80,2,trim);
        line([[18,65],[67,65],[67,48]],surface.light,8);
        shapedPanel([[46,49],[56,20],[78,20],[88,49]],46,20,42,29);
        line([[49,48],[85,48]],light,4);
      }else {
        rect(10,24,16,63,dark);line([[18,65],[67,65],[67,48]],color,8);
        line([[46,49],[56,20],[78,20],[88,49],[46,49]],light,6);
      }
      break;
    case "backLantern":
      line([[40,18],[45,7],[55,7],[60,18]],surface?.light??color,6);
      if(surface)panel(25,18,50,70,5);
      else rect(25,18,50,70,dark);
      rect(33,28,34,49,light);
      line([[50,28],[50,77]],surface?.line??color,5);break;
    case "backPendant":
      line([[50,0],[50,52]],dark,6);disk(50,65,16,light);
      if(surface)shapedPanel([[14,66],[31,43],[69,43],[86,66]],14,43,72,23);
      else path([[14,66],[31,43],[69,43],[86,66]],color);
      break;
    case "backNeon":
      if(surface){
        panel(3,27,94,46,9);
        rect(10,39,80,22,surface.line,8);
        line([[17,50],[83,50]],"#a6e2fc",6);
        line([[19,50],[81,50]],"#eafaff",2);
      }else {
        rect(3,27,94,46,dark,12);rect(9,36,82,28,color,10);
        line([[17,50],[83,50]],trim,5);
      }
      break;
    case "backCandle":
      rect(25,37,50,55,surface?"#eee0ce":color);
      path([[50,6],[66,23],[59,36],[40,36],[35,24]],light);
      if(surface)panel(12,83,76,13,3);
      else rect(12,87,76,9,dark);
      break;
    case "backSpot":
      line([[23,54],[18,87],[57,87]],dark,7);
      if(surface){
        shapedPanel([[20,30],[61,23],[76,56],[39,73]],20,23,56,50);
        panel(12,85,51,9,2);
      }else path([[20,30],[61,23],[76,56],[39,73]],color);
      line([[62,25],[76,55]],light,7);break;
    case "backPlant":
      if(surface){
        shapedPanel([[22,65],[78,65],[69,95],[31,95]],22,65,56,30);
        panel(20,62,60,8);
      }else path([[22,65],[78,65],[69,95],[31,95]],color);
      line([[50,67],[45,22],[51,8]],"#82a363",5);
      path([[47,53],[13,33],[16,22],[37,28]],"#77a365");path([[47,44],[63,16],[87,12],[79,32]],"#99bb72");break;
    case "backClock":
      if(surface){
        ctx.save();ctx.beginPath();ctx.arc(50,50,44,0,Math.PI*2);ctx.clip();
        panel(6,6,88,88,0);ctx.restore();
        disk(50,50,36,surface.line);disk(50,50,32,"#f1e4ce");
        for(const [x,y] of [[50,22],[78,50],[50,78],[22,50]])disk(x,y,1.8,dark);
      }else {disk(50,50,44,color);disk(50,50,35,trim);}
      line([[50,26],[50,50],[66,59]],dark,3);disk(50,50,3,dark);break;
    case "backPicture":
      if(surface)panel(4,7,92,86);
      else rect(4,7,92,86,color);
      rect(12,16,76,68,dark);path([[12,79],[42,38],[59,64],[74,47],[88,79]],"#9072a6");disk(69,32,8,light);break;
    case "backBottle":
      if(surface){
        rect(36,20,28,23,"#567f86");rect(23,36,54,58,"#456d79",12);
        line([[31,46],[31,61]],"#a7dadd",3);
        panel(37,7,26,17);
        panel(23,64,54,15,2);
        line([[27,68],[73,68]],surface.light,2);
      }else {
        rect(38,7,24,22,dark);rect(36,20,28,23,color);
        rect(23,36,54,58,color,12);rect(24,58,52,21,trim);
      }
      break;
    case "backBooks":
      if(surface){
        for(const [x,y,w] of [[8,70,83],[17,45,77],[4,20,81]]){
          panel(x,y,w,21);
          rect(x+10,y+5,w-13,11,"#e9dcc7",2);
          line([[x+14,y+10],[x+w-6,y+10]],"#9c806c",1);
          line([[x+5,y+5],[x+5,y+16]],surface.light,2);
        }
      }else {
        rect(8,70,83,21,color);rect(17,45,77,20,trim);rect(4,20,81,20,color);
        for(const y of [30,55,80])line([[23,y],[75,y]],dark,2);
      }
      break;
    case "backCurtain":
      if(surface){
        ctx.save();ctx.beginPath();ctx.roundRect(7,11,86,80,[4,4,13,13]);ctx.clip();
        panel(7,11,86,80,0);
        for(const x of [22,40,59,78]){
          line([[x,16],[x+1,84]],surface.line+"85",3);
          line([[x+4,18],[x+5,82]],surface.light+"70",2);
        }
        ctx.restore();
      }else {
        rect(7,11,86,80,color,[4,4,13,13]);
        for(const x of [22,40,59,78])line([[x,16],[x+1,84]],"#00000038",3);
      }
      line([[2,9],[98,9]],dark,5);break;
  }
}

const editorPropImages=new Map();
function editorPropImage(type,id,active){
  const url=editorPropMaterialImage(type,id,active);
  let img=editorPropImages.get(url);
  if(!img){
    img=new Image();
    img.src=url;
    editorPropImages.set(url,img);
  }
  return (typeof SceneArt!=="undefined"?SceneArt.watch(img):img);
}
function drawEditorMaterialProp(ctx,o,active){
  const id=editorPropMaterial(o.type,o.type==="switch"?o.pressureMaterial:o.propMaterial);
  if(!id||typeof Image==="undefined")return false;
  const front=editorPropImage(o.type,id,active);
  // Load both positions up front so the first press cannot flash the legacy artwork.
  const other=editorPropImage(o.type,id,!active);
  const loaded=img=>img.complete&&img.naturalWidth;
  const image=loaded(front)?front:loaded(other)?other:null;
  if(!image)return (typeof SceneArt!=="undefined"&&SceneArt.waiting(front))||(typeof SceneArt!=="undefined"&&SceneArt.waiting(other));
  ctx.drawImage(editorTintedImage(image,editorMaterialTints.get(ctx)),0,0,o.w,o.h);
  return true;
}

function drawEditorMaterialPanel(ctx,o,material,x,y,w,h,curve){
  const palette=editorMaterialPalette(ctx,material);
  const r=Math.min(curve,w/2,h/2);
  ctx.save();
  ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.clip();
  ctx.fillStyle=palette.base;ctx.fillRect(x,y,w,h);
  editorPaintMaterial(ctx,o,material,[x,y,x+w,y+h]);
  const bevel=ctx.createLinearGradient(0,y,0,y+h);
  bevel.addColorStop(0,"#fff8e970");bevel.addColorStop(.28,"#ffffff00");
  bevel.addColorStop(1,"#20142f83");
  ctx.fillStyle=bevel;ctx.fillRect(x,y,w,h);
  ctx.restore();
  ctx.beginPath();ctx.roundRect(x,y,w,h,r);
  ctx.strokeStyle=palette.line;ctx.lineWidth=Math.min(1.5,h*.25);ctx.stroke();
}

function drawEditorBuiltPlatform(ctx,o,material){
  const {box,disk,path}=propBrush(ctx);
  const palette=editorMaterialPalette(ctx,material),{w,h}=o;
  const edge=Math.min(17,w*.19);
  const deck=h*.57;
  const lower=h-Math.min(4,h*.12);
  ctx.save();
  clipEditorRoundedRect(ctx,0,0,w,h,o);
  box(edge/2,deck*.65,w-edge,lower-deck*.65,palette.line,Math.min(4,h*.16));
  box(edge*.75,deck,w-edge*1.5,Math.min(5,h*.19),"#60536b",2);
  box(edge*.75,lower-Math.min(4,h*.16),w-edge*1.5,Math.min(4,h*.16),"#34283d",2);
  const bays=Math.max(1,Math.ceil((w-2*edge)/64));
  for(let i=0;i<bays;i++){
    const a=edge+(w-2*edge)*i/bays,b=edge+(w-2*edge)*(i+1)/bays;
    path([[a,deck],[a+(b-a)*.52,lower-2],[b,deck]],"#88738e",Math.min(h*.11,3.8));
    disk((a+b)/2,lower-2,Math.min(2.4,h*.11),"#c89e68");
  }
  drawEditorMaterialPanel(ctx,o,material,0,0,w,deck,Math.min(4,deck*.22));
  for(const x of [0,w-edge]){
    box(x,deck*.12,edge,Math.min(h*.76,deck+4),palette.line,Math.min(4,edge*.22));
    box(x+1,deck*.14+1,edge-2,Math.min(h*.76,deck+4)-2,palette.light,Math.min(3,edge*.18));
    const r=Math.min(2.5,h*.10,edge*.19);
    disk(x+edge/2,deck*.57+r,r,palette.line);
    disk(x+edge/2-.45,deck*.57+r-.55,r*.57,"#e3cfb1");
  }
  ctx.restore();
}

function drawEditorBuiltLift(ctx,o,material){
  const {box,disk,path}=propBrush(ctx);
  const palette=editorMaterialPalette(ctx,material);
  const deck=editorMotionDeckHeight(o);
  const railWidth=Math.min(8,o.w*.12);
  const left=o.w*.18,right=o.w*.82-railWidth;
  for(const x of [left,right]){
    box(x,deck*.65,railWidth,o.h-deck*.65,palette.line,2);
    box(x+railWidth*.24,deck*.82,railWidth*.30,o.h-deck*.82,palette.light,1);
  }
  const span=o.h-deck;
  const braces=Math.max(1,Math.ceil(span/48));
  for(let i=0;i<braces;i++){
    const a=deck+span*i/braces,b=deck+span*(i+1)/braces;
    const [x0,x1]=i%2?[right,left+railWidth]:[left+railWidth,right];
    path([[x0,a+2],[x1,b-2]],palette.line,Math.min(5,railWidth*.65));
    path([[x0,a+2],[x1,b-2]],palette.base,Math.min(2,railWidth*.30));
    disk(x1,b-2,Math.min(2,railWidth*.32),"#c69965");
  }
  box(left,o.h-Math.min(5,span),right-left+railWidth,Math.min(5,span),palette.line,2);
  drawEditorBuiltPlatform(ctx,{...o,h:deck},material);
}

function drawEditorBuiltBridge(ctx,o,material,extension){
  const {box,disk}=propBrush(ctx);
  const palette=editorMaterialPalette(ctx,material);
  const width=Math.max(1,o.w*editorClamp(extension,0,1));
  // Reveal the fixed-scale deck instead of compressing every bay as it retracts.
  ctx.save();
  ctx.beginPath();ctx.rect(0,0,width,o.h);ctx.clip();
  drawEditorBuiltPlatform(ctx,o,material);
  ctx.restore();
  if(width<o.w){
    const nose=Math.min(width,12),height=Math.min(o.h,o.h*.76);
    box(width-nose,0,nose,height,palette.line,2);
    if(nose>=4){
      box(width-nose+1,1,nose-2,Math.max(1,height-2),palette.light,1);
      const r=Math.min(2,nose/4,height/5);
      disk(width-nose/2,height*.58,r,palette.line);
    }
  }
}

function drawEditorBuiltSpring(ctx,o,material,compression){
  const {box,disk,path}=propBrush(ctx);
  const {w,h}=o, palette=editorMaterialPalette(ctx,material);
  const rim=h*.25, foot=h*.16;
  const inset=Math.min(12,w*.13);
  const upper=compression*h*.30+rim*.82,lower=h-foot*.83;
  box(inset*.65,lower,w-inset*1.3,foot*.72,palette.line,Math.min(3,foot*.3));
  const count=Math.max(2,Math.ceil(w/40));
  for(let i=0;i<count;i++){
    const x=inset+(w-2*inset)*i/(count-1);
    const r=Math.min(6,w/(count*4),h*.10);
    const coil=Array.from({length:11},(_,n)=>[x+(n===0||n===10?0:n%2?r:-r),upper+(lower-upper)*n/10]);
    path(coil,palette.line,Math.min(4,h*.13));
    path(coil,"#d4c3db",Math.min(1.6,h*.065));
  }
  for(const x of [inset*.2,w-inset*.2-Math.min(w*.23,18)]){
    drawEditorMaterialPanel(ctx,o,material,x,h-foot,Math.min(w*.23,18),foot,3);
  }
  const padY=compression*h*.30;
  drawEditorMaterialPanel(ctx,o,material,0,padY,w,rim,Math.min(rim*.4,inset));
  const matInset=Math.min(7,w*.10);
  box(matInset,padY+rim*.14,w-2*matInset,rim*.46,palette.line,rim*.18);
  const sag=compression*rim*.22;
  ctx.beginPath();ctx.moveTo(matInset+2,padY+rim*.30);
  ctx.quadraticCurveTo(w/2,padY+rim*.19+sag,w-matInset-2,padY+rim*.30);
  ctx.strokeStyle=palette.light;ctx.lineWidth=Math.min(1.6,rim*.18);ctx.stroke();
  for(let x=matInset+5;x<w-matInset-3;x+=Math.max(14,w/34)){
    disk(x,padY+rim*.72,Math.min(1.55,rim*.13),palette.light);
  }
}

function drawEditorBuiltCrate(ctx,o,material){
  const {box,disk,path}=propBrush(ctx);
  const palette=editorMaterialPalette(ctx,material),{w,h}=o;
  const trim=Math.min(9,w*.15,h*.15),x=w/2,y=h/2;
  drawEditorMaterialPanel(ctx,o,material,0,0,w,h,4);
  for(const px of [0,w-trim])box(px,0,trim,h,palette.line,0);
  for(const py of [0,h-trim])box(0,py,w,trim,palette.line,0);
  for(const [a,b] of [[trim,w-trim],[w-trim,trim]]){
    const brace=[[a,trim],[b,h-trim]];
    path(brace,palette.line,trim*.85);
    path(brace,palette.light,trim*.42);
  }
  for(const px of [trim*.55,w-trim*.55])for(const py of [trim*.55,h-trim*.55]){
    disk(px,py,trim*.23,palette.light);
  }
  if(o.cargoStencil==="down"){
    const r=Math.min(11,w*.23,h*.23);
    box(x-r,y-r,2*r,2*r,palette.line,r*.25);
    path([[x,y-r*.55],[x,y+r*.48]],"#edd197",r*.20);
    path([[x-r*.45,y+r*.08],[x,y+r*.54],[x+r*.45,y+r*.08]],"#edd197",r*.20);
  }
}

function drawEditorBuiltChute(ctx,o,material,opening){
  const {box,disk,path}=propBrush(ctx);
  const palette=editorMaterialPalette(ctx,material),{w,h}=o;
  const x=w*.16,y=h*.23,openingWidth=w*.68,openingHeight=h*.65;
  drawEditorMaterialPanel(ctx,o,material,0,0,w,h,Math.min(5,h*.13));
  box(x,y,openingWidth,openingHeight,"#252033",Math.min(4,h*.09));
  const doorHeight=openingHeight*(1-opening*.85);
  drawEditorMaterialPanel(ctx,o,material,x,y,openingWidth,doorHeight,Math.min(3,h*.08));
  const markY=y+doorHeight*.65,markSize=Math.min(w*.12,doorHeight*.22);
  path([[w/2-markSize,markY-markSize*.4],[w/2,markY+markSize*.45],[w/2+markSize,markY-markSize*.4]],"#ffe1a3",Math.min(2,markSize*.35));
  for(const px of [w*.08,w*.92])disk(px,h*.15,Math.min(2,h*.046),opening>.5?"#91e6cb":palette.light);
}

function drawEditorBuiltCooperativeSwitch(ctx,o,material,pads){
  const {box,disk}=propBrush(ctx);
  const palette=editorMaterialPalette(ctx,material),{w,h}=o;
  const dual=o.type==="dual",panelWidth=dual?w/2:w;
  const inset=Math.min(panelWidth*.15,8);
  const rim=Math.min(h*.18,5);
  drawEditorMaterialPanel(ctx,o,material,0,h*.53,w,h*.47,rim);
  for(let i=0;i<(dual?2:1);i++){
    const x=i*panelWidth,center=x+panelWidth/2;
    const pressed=pads[i],{top}=editorCooperativeCap(o,i,pressed);
    const shadow=!dual||i===1;
    const ink=shadow?shadowColors.rim:"#f3cf96";
    box(x+inset,top+h*.2,panelWidth-2*inset,h*.28,palette.line,rim);
    drawEditorMaterialPanel(ctx,o,material,x+inset,top,panelWidth-2*inset,h*.35,rim);
    const r=Math.min(panelWidth*.12,h*.125);
    disk(center,top+h*.175,r,palette.line);
    disk(center,top+h*.175,r*.74,ink);
    for(const eye of [center-r*.24,center+r*.24])disk(eye,top+h*.175,r*.11,palette.line);
    disk(center,h*.88,Math.min(2.5,h*.072),pressed?"#c5f8ac":palette.light);
  }
}

function drawEditorBuiltWallButton(ctx,o,material,pressed,active,remaining){
  const {box,disk}=propBrush(ctx);
  const {w,h}=o,palette=editorMaterialPalette(ctx,material);
  const unit=Math.min(w,h);
  drawEditorMaterialPanel(ctx,o,material,0,0,w,h,Math.min(5,unit*.12));
  const x=w*.16,y=h*.23,capWidth=w*.68,capHeight=h*.5,stroke=unit*.06;
  box(x,y,capWidth,capHeight,palette.line,unit*.12);
  const inset=stroke*(pressed?2.45:1.35);
  const glowColor=active?"#c5f8ac":"#ecb078";
  drawEditorMaterialPanel(ctx,o,material,x+inset,y+inset,capWidth-2*inset,capHeight-2*inset,unit*.09);
  box(x+capWidth*.27,y+capHeight*.45,capWidth*.46,stroke*.8,glowColor,stroke*.4);
  for(const screw of [w*.19,w*.81])disk(screw,h*.12,unit*.045,palette.light);
  if(o.type==="timedButton"){
    box(w*.2,h*.82,w*.6,h*.08,palette.line,unit*.045);
    if(remaining>0)box(w*.2,h*.82,w*.6*remaining,h*.08,glowColor,unit*.045);
  }else{
    disk(w/2,h*.86,unit*.064,palette.line);
    disk(w/2,h*.86,unit*.035,glowColor);
  }
}

function drawEditorBuiltEchoPlatform(ctx,o,material){
  const {disk,path}=propBrush(ctx);
  drawEditorBuiltPlatform(ctx,o,material);
  const x=o.w/2,y=o.h*.54,r=Math.min(8,o.h*.35,o.w*.15);
  disk(x,y,r,shadowColors.dark);
  disk(x,y,r*.79,shadowColors.rim);
  disk(x,y,r*.62,shadowColors.fill);
  for(const eye of [x-r*.24,x+r*.24])disk(eye,y,r*.13,shadowColors.dark);
  const inset=Math.min(7,o.w*.14);
  path([[inset,Math.min(2,o.h*.14)],[o.w-inset,Math.min(2,o.h*.14)]],shadowColors.rim,Math.min(2,o.h*.12));
}

function drawEditorBuiltRotatingPlatform(ctx,o,material){
  const {disk,path}=propBrush(ctx);
  const palette=editorMaterialPalette(ctx,material);
  drawEditorBuiltPlatform(ctx,o,material);
  const x=o.w/2,y=o.h/2,r=Math.min(11,o.h*.43,o.w*.23);
  disk(x,y,r,palette.line);
  disk(x,y,r*.76,palette.light);
  disk(x,y,r*.56,palette.base);
  path([[x-r*.36,y],[x+r*.36,y]],palette.line,Math.min(2,r*.20));
}

function drawEditorBuiltGirder(ctx,o,material){
  const {disk}=propBrush(ctx);
  const palette=editorMaterialPalette(ctx,material),{w,h}=o;
  const rail=Math.min(9,h*.19,w*.18);
  const left=rail,right=w-rail,top=rail,bottom=h-rail;
  for(const [x0,x1] of [[left,right],[right,left]]){
    ctx.save();ctx.translate(x0,top);ctx.rotate(Math.atan2(bottom-top,x1-x0));
    drawEditorMaterialPanel(ctx,o,material,0,-rail/2,Math.hypot(x1-x0,bottom-top),rail,1.5);
    ctx.restore();
  }
  for(const y of [0,h-rail]){
    drawEditorMaterialPanel(ctx,o,material,0,y,w,rail,2);
    for(const x of [rail,w-rail]){
      disk(x,y+rail/2,rail*.24,palette.line);
      disk(x,y+rail/2,rail*.12,palette.light);
    }
  }
}

function drawEditorBuiltSpikes(ctx,o,material,extension){
  const {path,disk}=propBrush(ctx);
  const palette=editorMaterialPalette(ctx,material),{w,h}=o;
  const rail=Math.min(8,h*.28),base=h-rail,tip=base*(1-editorClamp(extension,0,1));
  const count=Math.max(1,Math.round(w/19)),pitch=w/count;
  if(base-tip>.05){
    ctx.save();
    ctx.beginPath();
    for(let i=0;i<count;i++){
      const left=i*pitch,right=left+pitch;
      ctx.moveTo(left+pitch*.08,base+rail*.2);
      ctx.lineTo((left+right)/2,tip);
      ctx.lineTo(right-pitch*.08,base+rail*.2);
      ctx.closePath();
    }
    ctx.clip();
    drawEditorMaterialPanel(ctx,o,material,0,0,w,h,0);
    for(let i=0;i<count;i++){
      const x=(i+.5)*pitch;
      path([[x,tip],[x,base+rail*.2],[x+pitch*.42,base+rail*.2]],palette.line);
      path([[x,tip],[x-pitch*.38,base]],palette.light,Math.min(1.5,pitch*.08));
    }
    ctx.restore();
  }
  drawEditorMaterialPanel(ctx,o,material,0,base,w,rail,Math.min(3,rail*.4));
  for(let i=0;i<count;i++)disk((i+.5)*pitch,base+rail*.52,Math.min(1.6,rail*.22),palette.line);
}

function drawEditorBuiltDropBlock(ctx,o,material){
  const {box,disk,path}=propBrush(ctx);
  const palette=editorMaterialPalette(ctx,material),{w,h}=o;
  const band=Math.min(7,h*.20),fallback=Math.min(4,h*.17);
  ctx.save();
  if(Array.isArray(o.cornerRadii)){
    clipEditorRoundedRect(ctx,0,0,w,h,o);
    drawEditorMaterialPanel(ctx,o,material,0,0,w,h,0);
  }else{
    drawEditorMaterialPanel(ctx,o,material,0,0,w,h,editorCornerRadius(o.cornerRadius)||fallback);
    clipEditorRoundedRect(ctx,0,0,w,h,o,fallback);
  }
  box(0,0,w,band,palette.line,0);
  box(0,h-band,w,band,palette.line,0);
  const bays=Math.max(1,Math.round(w/48));
  for(let i=0;i<bays;i++){
    const x=(i+.5)*w/bays,y=h*.49;
    const size=Math.min(7,w/bays*.22,h*.19);
    const points=[[x-size,y-size*.5],[x,y+size*.5],[x+size,y-size*.5]];
    path(points,"#20162e",Math.min(5,size));
    path(points,"#f0bd72",Math.min(2.5,size*.55));
    disk(x,h-band/2,Math.min(1.7,band*.24),palette.light);
  }
  ctx.restore();
}

function drawEditorBuiltLadder(ctx,o,material){
  const {disk}=propBrush(ctx);
  const {w,h}=o,palette=editorMaterialPalette(ctx,material);
  const rail=Math.min(9,w*.2);
  const count=Math.max(1,Math.round(h/20));
  const rung=Math.min(6,h/count*.38);
  for(const x of [0,w-rail]){
    drawEditorMaterialPanel(ctx,o,material,x,0,rail,h,2);
  }
  for(let i=0;i<count;i++){
    const y=h*(i+.5)/count;
    drawEditorMaterialPanel(ctx,o,material,rail*.5,y-rung/2,w-rail,rung,2);
    for(const x of [rail*.5,w-rail*.5]){
      const r=Math.min(1.7,rail*.23,rung*.28);
      disk(x,y,r,palette.line);
      disk(x-.25,y-.25,r*.53,palette.light);
    }
  }
}

function drawEditorBuiltOneWay(ctx,o,material){
  const {path}=propBrush(ctx);
  drawEditorBuiltPlatform(ctx,o,material);
  const direction=o.boardDirection==="left"?-1:1;
  const count=Math.max(1,Math.floor(o.w/28));
  const size=Math.min(4.5,o.h*.15,o.w/count*.19);
  const y=o.h*.28;
  for(let i=0;i<count;i++){
    const x=o.w*(i+.5)/count;
    const points=[[x-direction*size,y-size],[x+direction*size,y],[x-direction*size,y+size]];
    path(points,"#221b2c",Math.min(4,size));
    path(points,"#f9dfa2",Math.min(2,size*.54));
  }
}

function drawEditorBuiltGate(ctx,o,material,opening){
  const {box,disk,path}=propBrush(ctx);
  const palette=editorMaterialPalette(ctx,material),{w,h}=o;
  const visibleHeight=h*(1-editorClamp(opening,0,1));
  const rim=Math.min(8,w*.17,h*.13);
  const accent=o.type==="keyGate"?"#edbd68":o.type==="shadowGate"?shadowColors.rim:palette.light;
  if(o.type!=="shadowGate"){
    for(const x of [0,w-rim*.45])box(x,0,rim*.45,h,palette.line,1);
    box(0,0,w,rim*.65,palette.line,2);
  }
  if(visibleHeight<=h*.06)return;
  ctx.save();
  ctx.beginPath();ctx.rect(0,0,w,visibleHeight);ctx.clip();
  ctx.translate(0,visibleHeight-h);
  drawEditorMaterialPanel(ctx,o,material,0,0,w,h,Math.min(editorCornerRadius(o.cornerRadius)||4,w/2,h/2));
  clipEditorRoundedRect(ctx,0,0,w,h,o,4);
  for(const x of [0,w-rim]){
    box(x,0,rim,h,palette.line,0);
    box(x+rim*.22,0,rim*.23,h,accent,0);
  }
  for(const y of [0,h-rim]){
    box(0,y,w,rim,palette.line,0);
    box(rim,y+rim*.23,w-2*rim,rim*.22,palette.light,0);
  }
  if(material==="blueCargo"){
    const shaft=Math.min(w*.05,5);
    box(w/2-shaft*.36,rim,shaft*.72,h-2*rim,palette.line,1);
    for(const x of [w*.23,w*.77]){
      box(x-shaft/2,rim,shaft,h-2*rim,palette.line,shaft*.4);
      box(x-shaft*.27,rim+1,shaft*.47,h-2*rim-2,palette.light,shaft*.18);
      for(const y of [rim,h-rim-shaft]){
        box(x-shaft*.85,y,shaft*1.7,shaft,palette.base,shaft*.24);
        disk(x,y+shaft*.5,shaft*.21,palette.light);
      }
      const handleY=h*.72;
      const arm=x<w/2?1:-1;
      path([[x,handleY],[x+arm*w*.13,handleY+shaft*.76]],palette.line,shaft);
      path([[x,handleY-1],[x+arm*w*.12,handleY+shaft*.65-1]],palette.light,shaft*.40);
    }
    for(const x of [rim*.5,w-rim*.5])for(const y of [rim*.5,h-rim*.5])
      disk(x,y,rim*.23,accent);
  }else{
    const spans=Math.max(1,Math.ceil(h/50));
    for(let i=1;i<spans;i++){
      const y=h*i/spans;
      path([[rim,y],[w-rim,y]],palette.line,Math.min(2,rim*.32));
      for(const x of [rim*.55,w-rim*.55])disk(x,y,rim*.23,accent);
    }
  }
  if(o.type!=="gate"){
    const x=w/2,y=h/2,r=Math.min(11,w*.23,h*.19);
    disk(x,y,r,palette.line);disk(x,y,r*.79,accent);
    if(o.type==="keyGate"){
      disk(x,y-r*.18,r*.25,"#39283a");
      box(x-r*.11,y-r*.05,r*.22,r*.47,"#39283a",0);
    }else{
      disk(x,y,r*.57,shadowColors.fill);
      for(const eye of [x-r*.24,x+r*.24])disk(eye,y,r*.12,shadowColors.dark);
    }
  }
  ctx.restore();
}

function drawEditorBuiltReward(ctx,o,material){
  const {w,h}=o,x=w/2,y=h/2,size=Math.min(w,h);
  const palette=editorMaterialPalette(ctx,material);
  ctx.beginPath();
  if(o.type==="moon"){
    const r=size*.43;
    ctx.arc(x,y,r,.28*Math.PI,1.7*Math.PI);
    ctx.quadraticCurveTo(x-r*.22,y,x+Math.cos(.28*Math.PI)*r,y+Math.sin(.28*Math.PI)*r);
    ctx.closePath();
  }else if(o.type==="key"){
    const center=w*.24,r=size*.34,band=size*.17;
    ctx.arc(center,y,r,0,Math.PI*2);
    ctx.moveTo(center+r*.51,y);
    ctx.arc(center,y,r*.51,0,Math.PI*2,true);
    const start=center+r*.88,end=w*.91;
    ctx.moveTo(start,y-band/2);ctx.lineTo(end,y-band/2);ctx.lineTo(end,y+band*1.25);
    ctx.lineTo(end-band,y+band*1.25);ctx.lineTo(end-band,y+band/2);ctx.lineTo(start,y+band/2);ctx.closePath();
  }else if(o.type==="shard"){
    ctx.moveTo(x,1);ctx.lineTo(w-1,y);ctx.lineTo(x,h-1);ctx.lineTo(1,y);ctx.closePath();
  }else{
    const star=o.type==="star",count=star?10:32;
    for(let i=0;i<count;i++){
      const angle=i*Math.PI*2/count-Math.PI/2;
      const r=size*(star?(i%2?.24:.46):(i%4<2?.46:.37));
      const px=x+Math.cos(angle)*r,py=y+Math.sin(angle)*r;
      if(i)ctx.lineTo(px,py);else ctx.moveTo(px,py);
    }
    ctx.closePath();
    if(!star){
      const hole=size*.15;
      ctx.moveTo(x+hole,y);ctx.arc(x,y,hole,0,Math.PI*2,true);
    }
  }
  ctx.save();ctx.clip();
  ctx.fillStyle=palette.base;ctx.fillRect(0,0,w,h);
  editorFillAtlasMaterial(ctx,material,0,0,w,h);
  ctx.strokeStyle=palette.light;ctx.lineWidth=Math.min(3,size*.12);ctx.stroke();
  if(o.type==="shard"){
    const {path}=propBrush(ctx);
    path([[x,1],[x,y],[1,y]],palette.light,1);
    path([[x,y],[x,h-1]],palette.line,1);
  }
  ctx.restore();
}

const editorEnemyArtwork={
  emberBody:[40,59,345,226],jaw:[433,154,195,90],emberLeg:[702,99,149,167],tail:[988,134,234,99],
  throwerBody:[46,340,296,277],arm:[417,389,162,191],throwerLeg:[708,389,153,175],seed:[1017,393,164,171],
  rollerBody:[15,673,406,220],rollerLeg:[455,718,157,153],ball:[682,678,224,224],fragment:[989,705,201,171],
  springBody:[28,973,324,204],coil:[438,991,168,176],foot:[702,1043,187,104],bolt:[1058,1032,95,113]
};
const editorEnemyAtlas=typeof Image==="function"?new Image():null;
if(editorEnemyAtlas)editorEnemyAtlas.src="/panacek-editor/assets/enemies/parts.webp?v=1";
// These areas cover the armor or fabric and leave the eyes, mouths and hardware visible.
const editorEnemyMaterialAreas={
  emberBody:[[0,0],[.96,0],[.85,.54],[.6,.47],[.46,.65],[0,.65]],
  throwerBody:[[0,0],[1,0],[.79,.32],[.56,.52],[.66,.68],[.93,.74],[.85,1],[.53,1],[.41,.63],[0,.53]],
  rollerBody:[[0,0],[.8,0],[.78,.57],[.66,.72],[.48,.76],[0,.88]],
  springBody:[[0,0],[.73,0],[.66,.23],[.62,.65],[.42,.51],[.19,.82],[0,.88]],
  ball:null,fragment:null,foot:null
};
const editorEnemyMaterialSprites=new Map();

function editorEnemyMaterialSprite(id,material,tint){
  if(!material||!Object.hasOwn(editorEnemyMaterialAreas,id)||typeof document==="undefined")return null;
  const key=id+":"+material+":"+(tint||"");
  if(editorEnemyMaterialSprites.has(key))return editorEnemyMaterialSprites.get(key);
  const texture=editorMaterialImages.get(material)?.image;
  if(texture&&(!texture.complete||!texture.naturalWidth))return null;
  const crop=editorEnemyArtwork[id],ratio=1;
  const sprite=document.createElement("canvas");
  sprite.width=Math.ceil(crop[2]*ratio);
  sprite.height=Math.ceil(crop[3]*ratio);
  const {width:w,height:h}=sprite,paint=sprite.getContext("2d");
  paint.drawImage(editorEnemyAtlas,...crop,0,0,w,h);
  paint.save();
  const area=editorEnemyMaterialAreas[id];
  if(area){
    paint.beginPath();paint.moveTo(area[0][0]*w,area[0][1]*h);
    for(const [x,y] of area.slice(1))paint.lineTo(x*w,y*h);
    paint.closePath();paint.clip();
  }
  paint.globalCompositeOperation="source-atop";
  paint.globalAlpha=.58;
  paint.fillStyle=editorAtlasMaterials[material].base;paint.fillRect(0,0,w,h);
  paint.globalCompositeOperation="soft-light";
  paint.globalAlpha=.72;
  // Limit the texture pass to the sprite alpha as well as the selected area.
  const painted=editorFillAtlasMaterial(paint,material,0,0,w,h,tint);
  paint.restore();
  if(!painted)return null;
  paint.globalCompositeOperation="destination-in";
  paint.drawImage(editorEnemyAtlas,...crop,0,0,w,h);
  if(editorEnemyMaterialSprites.size>=96)editorEnemyMaterialSprites.delete(editorEnemyMaterialSprites.keys().next().value);
  editorEnemyMaterialSprites.set(key,sprite);
  return sprite;
}

function editorEnemyPart(ctx,id,x,y,w,h,angle=0,pivotX=.5,pivotY=.5,shaded=false,material="",skin="archive"){
  const image=skin!=="archive"?editorHazardArtReady({type:"enemyEmber",hazardSkin:skin},"enemy-"+id):null;
  if(!image&&!editorEnemyAtlas?.naturalWidth)return;
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);
  if(shaded)ctx.filter="brightness(70%)";
  const sprite=image||editorEnemyMaterialSprite(id,material,editorMaterialTints.get(ctx));
  if(sprite)ctx.drawImage(sprite,-w*pivotX,-h*pivotY,w,h);
  else ctx.drawImage(editorEnemyAtlas,...editorEnemyArtwork[id],-w*pivotX,-h*pivotY,w,h);
  ctx.restore();
}
function drawEditorEnemy(ctx,o,state,time){
  const e=state?.enemy||{...editorEnemyState(o),grounded:true};
  const death=e.deadAt===null?0:Math.max(.001,(time-e.deadAt)/.86);
  if(death>=1)return;
  const phase=e.phase;
  const stride=e.grounded?Math.sin(e.stride):-.42;
  const gait=phase==="walk"?stride:0;
  const idle=e.grounded&&phase==="walk"?Math.abs(gait)*2:0;
  const warning=phase==="windup"?editorClamp(e.age/.38,0,1):0;
  ctx.save();
  ctx.globalAlpha*=editorMotionOpacity(o)/100;
  if(!o.enabled)ctx.globalAlpha*=.25;
  ctx.translate(e.x,e.y);
  ctx.scale(e.dir*o.w/100,o.h/100);
  if(death)ctx.globalAlpha*=1-Math.max(0,death-.35)/.65;
  if(warning){
    ctx.fillStyle="#ffcf77";
    ctx.beginPath();ctx.arc(0,-105-warning*3,2+warning*2,0,Math.PI*2);ctx.fill();
  }
  const material=editorPropMaterial(o.type,o.propMaterial);
  const part=(id,x,y,w,h,angle=0,px=.5,py=.5,shaded=false)=>
    editorEnemyPart(ctx,id,x,y,w,h,angle,px,py,shaded,material,editorHazardSkin(o));
  switch(o.type){
    case "enemyEmber": {
      const flatten=death?1-death*.65:1;
      ctx.scale(1+death*.18,flatten);
      const jaw=phase==="fire"?.55:warning*.34;
      part("tail",-25,-48-idle,35,27,gait*.27,.88,.52);
      part("emberLeg",21,-37,19,37,gait*-.38,.52,.15,true);
      part("emberLeg",-18,-37,18,37,gait*.38,.60,.15,true);
      part("emberBody",9,-59-idle+warning*3,78,72);
      part("jaw",22,-54-idle,29,25,jaw+(death?death*.7:0),.13,.23);
      part("emberLeg",-21,-35,19,42,gait*-.4,.62,.18);
      part("emberLeg",17,-35,19,42,gait*.4,.66,.18);
      if(!death&&e.flame>o.w*.31){
        const length=e.flame*100/o.w-31,width=9+Math.sin(time*38)*2;
        ctx.fillStyle="#ee632b";ctx.beginPath();
        ctx.moveTo(31,-58);ctx.quadraticCurveTo(45+length/2,-67-width,31+length,-58);
        ctx.quadraticCurveTo(44+length/2,-48+width,31,-53);ctx.fill();
        ctx.fillStyle="#ffd56c";ctx.beginPath();
        ctx.moveTo(31,-56);ctx.quadraticCurveTo(34+length/2,-64-width*.5,31+length*.87,-57);
        ctx.quadraticCurveTo(31+length*.45,-48,31,-56);ctx.fill();
      }
      if(death){
        for(let i=0;i<5;i++){
          ctx.fillStyle=i%2?"#98b5bf":"#dce4df";
          ctx.beginPath();ctx.arc(34+i*3+Math.sin(i+death*5)*7,-32-i*4-death*90,2+i*.85+death*4,0,Math.PI*2);ctx.fill();
        }
      }
      break;
    }
    case "enemyThrower": {
      if(death){ctx.translate(-death*40,-Math.sin(Math.PI*death)*31);ctx.rotate(-death*1.65);}
      const armAngle=phase==="throw"?-1.42+e.age*2:warning*.74;
      part("throwerLeg",10,-31,21,34,.5*gait,.72,.10,true);
      part("arm",-5,-54,19,32,-.35-gait*.30,.63,.1,true);
      part("throwerLeg",-7,-31,23,35,-.52*gait,.72,.10);
      part("throwerBody",-6,-59-idle,69,72,phase==="throw"?.13:0);
      part("arm",5,-51-idle,26,34,armAngle-gait*.24,.62,.13);
      if(phase!=="throw"&&!death)
        part("seed",24-warning*9,-29-warning*24,21,20,warning*.5);
      if(death)part("seed",18+death*42,-27-Math.sin(death*Math.PI)*42,17,17,death*7);
      break;
    }
    case "enemyRoller":
      if(death){
        for(let i=0;i<6;i++){
          const dx=(i-2.5)*12;
          part("fragment",dx*(1+death*2),-25-Math.sin(Math.PI*death)*(28+6*(i%3)),25-i,26-i,(i-2.5)*death*2);
        }
      }else if(phase==="roll"){
        const diameter=Math.min(67,94*o.h/o.w);
        part("ball",0,-46,diameter,92,e.stride*.48);
      }else{
        const tuck=warning*15;
        part("rollerLeg",24,-29-tuck,19,31,gait*.45,.55,.13,true);
        part("rollerLeg",-21,-29-tuck,18,31,-gait*.42,.55,.13,true);
        part("rollerBody",0,-51-idle+tuck*.45,98,87,warning*.14);
        part("rollerLeg",-19,-26-tuck,20,30,gait*.42,.55,.13);
        part("rollerLeg",18,-26-tuck,20,30,-gait*.45,.55,.13);
      }
      break;
    case "enemySpring": {
      const compressed=phase==="impact"?.68*(1-Math.min(1,e.age/.34)):warning*.45;
      const stretch=e.grounded?1-compressed:phase==="leap"?1.24:1.04;
      const height=41*stretch;
      if(death){
        part("springBody",death*23,-57+death*20,75,47,death*1.8);
        part("coil",-death*31,-35,38,28,death*3);
        part("foot",-20-death*29,-6,36,19,-death*.9);
        part("foot",22+death*22,-6,36,19,death);
        for(let i=0;i<3;i++)part("bolt",(i-1)*death*100,-32-Math.sin(death*Math.PI)*(45+i*13),8,12,death*11);
      }else{
        part("foot",-18,-8+gait*5,37,19,gait*.38);
        part("foot",20,-8-gait*5,37,19,-gait*.38);
        part("coil",0,-10-height/2,36,height);
        part("springBody",0,-height-30-idle,75,51);
        if(phase==="impact"){
          ctx.strokeStyle="#e8c89b";ctx.lineWidth=2;
          for(const direction of [-1,1]){
            ctx.beginPath();ctx.ellipse(0,-2,(e.impact||16)*100/o.w*Math.min(1,.26+e.age*2),4,0,direction<0?Math.PI*.65:0,direction<0?Math.PI:Math.PI*.35);ctx.stroke();
          }
        }
      }
      break;
    }
  }
  ctx.restore();
}

function drawEditorControlMark(ctx,o){
  const kind=editorControlMark(o.controlMark);
  if(!kind)return;
  const {disk,path}=propBrush(ctx);
  const position=editorWorldPoint(o,o.w/2,Math.min(o.h*.25,16));
  const size=editorClamp(Math.min(o.w,o.h)*.23,5,11),color=o.controlMarkColor||"#ffe09c";
  ctx.save();
  ctx.globalAlpha*=editorMotionOpacity(o)/100*(o.enabled===false?.25:1);
  ctx.translate(position.x,position.y);
  disk(0,0,size+3,"#242033");
  if(kind==="circle")disk(0,0,size*.68,color);
  else{
    const points=kind==="square"?[[-.64,-.64],[.64,-.64],[.64,.64],[-.64,.64]]:
      kind==="diamond"?[[0,-.87],[.78,0],[0,.87],[-.78,0]]:
      kind==="triangle"?[[0,-.86],[.8,.59],[-.8,.59]]:
      kind==="star"?Array.from({length:10},(_,i)=>[Math.cos(i*Math.PI/5-Math.PI/2)*(i%2?.42:.88),
        Math.sin(i*Math.PI/5-Math.PI/2)*(i%2?.42:.88)]):
      [[-.22,-.8],[.22,-.8],[.22,-.22],[.8,-.22],[.8,.22],[.22,.22],[.22,.8],[-.22,.8],[-.22,.22],[-.8,.22],[-.8,-.22],[-.22,-.22]];
    path(points.map(([x,y])=>[x*size,y*size]),color);
  }
  ctx.restore();
}

function drawEditorProp(ctx,object,state,time,setting,editing){
  if(object.visualMaterial)object={...object,propMaterial:object.visualMaterial};
  const tint=editorMaterialTint(object.materialTint);
  if(!tint)drawEditorPropArtwork(ctx,object,state,time,setting,editing);
  else{
    const previous=editorMaterialTints.get(ctx);
    editorMaterialTints.set(ctx,tint);
    try{
      drawEditorPropArtwork(ctx,object,state,time,setting,editing);
    }finally{
      if(previous)editorMaterialTints.set(ctx,previous);
      else editorMaterialTints.delete(ctx);
    }
  }
  if(object.controlMark&&(!state||!editorBlockGone(object,state,time)))drawEditorControlMark(ctx,object);
  if(object.electricDanger===true&&["socket","cableInput"].includes(object.type)){
    const p=editorCablePort(object),r=Math.max(7,Math.min(17,object.w*.22,object.h*.22)),on=state?.electricLive===true;
    ctx.save();ctx.translate(p.x,p.y);ctx.strokeStyle=on?"#fff1a0":"#d5a74d";ctx.lineWidth=on?2:1.2;
    ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();
    ctx.fillStyle=on?"#ffed82":"#d8a54e";ctx.beginPath();ctx.moveTo(2,-r*.78);ctx.lineTo(-r*.45,1);ctx.lineTo(-1,1);ctx.lineTo(-2,r*.78);ctx.lineTo(r*.45,-1);ctx.lineTo(1,-1);ctx.closePath();ctx.fill();ctx.restore();
  }
}
function drawEditorWinterControl(ctx,o,state,time){
  if(typeof editorTerrainSpriteImage!=="function")return false;
  const isValve=o.type==="lever"&&o.assetStyle==="voda-led-ventil";
  if(!isValve&&(o.type!=="waterTap"||o.assetStyle!=="voda-led-kohoutek"))return false;
  const image=editorTerrainSpriteImage(o.assetStyle);
  if(!image?.complete||!image.naturalWidth)return false;
  ctx.drawImage(image,0,0,o.w,o.h);
  if(isValve){
    const progress=editorClamp((time-state.usedAt)/.35,0,1);
    const angle=(state.toggled?progress:1-progress)*Math.PI/2;
    const x=o.w*.3375,y=o.h*.45,radius=Math.min(o.w,o.h)*.14;
    ctx.save();
    ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.clip();
    ctx.translate(x,y);ctx.rotate(angle);
    ctx.drawImage(image,-x,-y,o.w,o.h);
    ctx.restore();
  }
  return true;
}

// New Studio assignments keep a catalog reference, never executable code or
// a nested level object. Draw the original skin with the live instance pose.
const editorStudioLookTemplates=new Map();
function editorDrawStudioLook(ctx,o,state,time,setting,editing){
  const key=o.studioLook;
  if(!key||typeof key!=="string"||key.length>200||typeof editorCatalog==="undefined")return false;
  let template=editorStudioLookTemplates.get(key);
  if(!template){
    const item=editorCatalog.find(c=>c.id===key);
    if(!item||item.type==="start"||item.type==="goal")return false;
    template=editorObjectDefaults(item);
    editorStudioLookTemplates.set(key,template);
  }
  if(!editing&&(state?.collectedAt!=null||state&&editorBlockGone(o,state,time)))return true;
  const {x,y,w,h,angle,flipX,flipY,enabled,opacity,id}=o;
  const sample={...template,x,y,w,h,angle,flipX,flipY,enabled,id};
  if(opacity!=null)sample.opacity=opacity;
  if(o.studioLookMaterial&&Object.hasOwn(editorFloorMaterials,o.studioLookMaterial)){
    if(o.studioLookField==="toolArt")sample.toolArt=o.studioLookMaterial;
    else sample.motionArt=o.studioLookMaterial;
  }
  if(sample.type==="block")drawEditorBlock(ctx,sample,[]);
  else drawEditorPropArtwork(ctx,sample,null,time||0,setting||"city",true);
  return true;
}
function drawEditorPropArtwork(ctx,object,state,time,setting,editing) {
  if(object.studioLook&&editorDrawStudioLook(ctx,object,state,time,setting,editing))return;
  if(object.studioArt){
    if(!editing&&(state?.collectedAt!=null||state&&editorBlockGone(object,state,time))||object.type==="lamp"&&!object.lightBody)return;
    ctx.save();ctx.globalAlpha*=editorMotionOpacity(object)/100*(object.enabled===false?.25:1);
    editorStudioArtDraw(ctx,object);ctx.restore();return;
  }
  if(object.workshop&&typeof workshopDraw==="function"){
    if(!editing&&(state?.collectedAt!=null||state&&editorBlockGone(object,state,time)))return;
    workshopDraw(ctx,object,time);return;
  }
  if(editorPaintedHazardTypes.has(object.type))object={...object,hazardSkin:editorHazardSkin(object,setting)};
  if(editorEnemyKinds[object.type]){drawEditorEnemy(ctx,object,state,time);return;}
  const {box,disk,path,glow}=propBrush(ctx);
  const palette=editorMaterials[object.theme]||editorMaterials.stone;
  const {bevel,plate,styledButton,gate,laser,mechanical}=propFixtures(ctx,palette);
  const o=object;
  const facility=o.theme==="waterworks";
  const s=state||{value:o.mode==="off"?0:1,pressed:false,toggled:false,usedAt:-100,collectedAt:null,motion:time,brokenAt:null};
  ctx.save();
  if(o.enabled===false)ctx.globalAlpha*=.25;
  ctx.globalAlpha*=editorMotionOpacity(o)/100;
  ctx.translate(o.x+o.w/2,o.y+o.h/2);ctx.rotate(o.angle*Math.PI/180);
  ctx.scale(o.flipX?-1:1,o.flipY?-1:1);ctx.translate(-o.w/2,-o.h/2);
  const originalAlpha=ctx.globalAlpha;
  const radii=editorCornerRadii(o);
  if(o.type==="crate"&&!o.caseArt)clipEditorRoundedRect(ctx,1,1,o.w-2,o.h-2,o);
  if(o.type==="oneWay")clipEditorRoundedRect(ctx,0,0,o.w,o.h,o);
  if(o.controlArt&&(o.pipeLook&&paintPipeLook(ctx,o,s,time,editing)||drawControlArt(ctx,o,s,time))||o.doorArt&&drawDoorArt(ctx,o,s,time,!state)||o.caseArt&&drawCaseArt(ctx,o,s,time)||o.motionArt&&motionDraw(ctx,o,s,time,editing)||o.terrainSkin&&editorDrawTerrainSkin(ctx,o,editing?null:s,time)){
    // The full-size skin is clipped to the extended span at runtime.
  }else if(o.type==="chest"){
    drawEditorChestArt(ctx,o,s,time);
  }else if(o.type==="crate"&&o.assetStyle?.startsWith("barrel")){
    drawEditorBarrelArt(ctx,o);
  }else if(o.type==="bridge"&&o.assetStyle==="ropeWalkway"){
    drawEditorWalkwayArt(ctx,o,s);
  }else if(o.type==="lamp"){
    if(typeof drawEditorLamp==="function")drawEditorLamp(ctx,o,state?state.value:Number(o.mode!=="off"&&o.mode!=="signal"),time,state);
  }else if(o.type==="darkZone"){
    // Darkness itself is composited over the scene after props and actors.
  }else if(o.type==="tree"){
    drawEditorTree(ctx,o,s,time);
  } else if(editorOutdoorProps.has(o.type)){
    drawEditorOutdoorProp(ctx,o,time);
  } else if(editorBackdropProps.has(o.type)){
    drawEditorBackdrop(ctx,o,palette);
  } else if(drawEditorWinterControl(ctx,o,s,time)){
    // Winter controls share the behavior of their standard counterparts.
  } else if(o.type==="waterHose"&&o.toolArt&&!s.hosePose&&typeof paintTool==="function"&&paintTool(ctx,o,0,0,o.w,o.h,o.toolDemoTime??-1)){
    // Coiled pickup. An attached hose keeps its physical nozzle.
  } else if(editorWaterParts.has(o.type)){
    drawEditorWaterPart(ctx,o,s,time,editing);
  } else if(editorMachineTypes.has(o.type)&&o.type!=="seed"){
    drawEditorMachine(ctx,o,s,time);
  } else if(o.type==="rope"||o.type==="ropePost"){
    if(o.type==="ropePost"||!o.ropePrebound&&(editing||s.collectedAt===null))drawEditorRopeProp(ctx,o);
  } else if(editorCollectors.has(o.type)) {
    const age=s.collectedAt===null?null:time-s.collectedAt;
    if(age!==null&&age>.3){ctx.restore();return;}
    const x=o.w/2,y=o.h/2;
    if(age!==null) {
      for(let i=0;i<8;i++) {
        const a=i*Math.PI/4,p=age/.3;
        ctx.globalAlpha=originalAlpha*(1-p);
        disk(x+Math.cos(a)*p*30,y+Math.sin(a)*p*30,2,"#ffe3a2");
      }
      ctx.restore();return;
    }
    glow(x,y,Math.max(o.w,o.h),"#ffd68a48");
    if(o.toolArt&&(["seed","throwStone","key","battery"].includes(o.type)||typeof rewardKind==="function"&&rewardKind(o))&&typeof paintTool==="function"&&paintTool(ctx,o,0,0,o.w,o.h,o.toolDemoTime??(!editing&&typeof rewardKind==="function"&&rewardKind(o)&&o.type!=="cable"?time:-1))){}
    else if(o.type==="seed"){drawEditorMachine(ctx,o,s,time);}
    else if(editorTools.has(o.type)||editorIgniters.has(o.type)){if(!o.toolArt||typeof paintTool!=="function"||!paintTool(ctx,o,0,0,o.w,o.h,o.toolDemoTime??-1))drawEditorTool(ctx,o.type,0,0,o.w,o.h,o.propMaterial);}
    else if(o.type==="magicWand"){if(!o.toolArt||typeof paintTool!=="function"||!paintTool(ctx,o,0,0,o.w,o.h,o.toolDemoTime??-1))drawEditorWand(ctx,0,0,o.w,o.h,time);}
    else if(o.type==="throwStone")drawEditorThrowStone(ctx,x,y,Math.min(o.w,o.h)*.39,o.propMaterial);
    else if(o.type==="battery"||o.type==="cable")drawEditorPuzzleProp(ctx,o,s,time);
    else if(editorPropMaterial(o.type,o.propMaterial))drawEditorBuiltReward(ctx,o,o.propMaterial);
    else if(o.type==="moon") {
      // Draw a crescent directly so its cutout remains transparent over every background.
      ctx.fillStyle="#ffe0a2";ctx.beginPath();
      ctx.arc(x,y,Math.min(o.w,o.h)*.4,.28*Math.PI,1.7*Math.PI);
      ctx.quadraticCurveTo(x-3,y,x+Math.cos(.28*Math.PI)*o.w*.4,y+Math.sin(.28*Math.PI)*o.h*.4);
      ctx.fill();
    } else if(o.type==="key") {
      ctx.strokeStyle="#ffe0a2";ctx.lineWidth=3;ctx.beginPath();ctx.arc(o.w*.25,y,o.h*.3,0,Math.PI*2);ctx.stroke();
      path([[o.w*.4,y],[o.w*.85,y],[o.w*.85,y+o.h*.2]],"#ffe0a2",3);
    } else if(o.type==="diamond")drawEditorGemArt(ctx,o);
    else if(o.type==="shard") {
      path([[x,0],[o.w,y],[x,o.h],[0,y]],"#b980e9");path([[x,0],[x,y],[0,y]],"#e6bfff");
    } else {
      const count=o.type==="star"?10:24;
      const points=Array.from({length:count},(_,i)=>{
        const a=i*Math.PI*2/count-Math.PI/2,r=(i%2?.24:.48)*Math.min(o.w,o.h);
        return [x+Math.cos(a)*r,y+Math.sin(a)*r];
      });
      path(points,o.type==="star"?"#ffe0a2":"#c88c72");
      if(o.type==="gear")disk(x,y,Math.min(o.w,o.h)*.15,"#302337");
    }
  } else if((o.type==="switch"&&drawEditorMaterialProp(ctx,o,s.pressed))||
    (o.type==="lever"&&drawEditorMaterialProp(ctx,o,s.toggled))) {
    // The sprite is drawn in the same footprint for both positions.
  } else if(editorBuiltCooperativeSwitches.has(o.type)&&editorPropMaterial(o.type,o.propMaterial)){
    drawEditorBuiltCooperativeSwitch(ctx,o,o.propMaterial,o.type==="dual"?[s.leftPressed??s.pressed,s.rightPressed??s.pressed]:[s.pressed]);
  } else if(["switch","shadowSwitch","dual"].includes(o.type)) {
    const width=o.type==="dual"?120:60,height=18;
    const scale=Math.min(o.w/width,o.h/height);
    ctx.translate((o.w-width*scale)/2,o.h-height*scale);
    ctx.scale(scale,scale);
    const left=Number(s.leftPressed??s.pressed),right=Number(s.rightPressed??s.pressed);
    plate(6,7,o.type==="shadowSwitch",left);
    if(o.type==="dual")plate(66,7,true,right);
    if(o.controlColor){
      bevel(9,left?10:7,40,4,"#fff0d9",o.controlColor,"#443042",1);
      if(o.type==="dual")bevel(69,right?10:7,40,4,"#fff0d9",o.controlColor,"#443042",1);
    }
  } else if(o.type==="ladder") {
    if(editorPropMaterial(o.type,o.propMaterial))drawEditorBuiltLadder(ctx,o,o.propMaterial);
    else{
      for(const x of [2,o.w-7])bevel(x,0,5,o.h,palette.light,palette.base,palette.line);
      for(let y=10;y<o.h-4;y+=20)bevel(6,y,o.w-12,5,palette.light,palette.base,palette.line);
    }
  } else if(editorBuiltWallButtons.has(o.type)) {
    const timed=o.type==="timedButton",remaining=editorClamp(1-(time-s.usedAt)/o.pulseDuration,0,1);
    const pressed=time-s.usedAt<.2,active=timed?remaining>0:s.toggled;
    if(editorPropMaterial(o.type,o.propMaterial)){
      drawEditorBuiltWallButton(ctx,o,o.propMaterial,pressed,active,remaining);
      if(timed){
        ctx.fillStyle="#ffe2a1";ctx.font="bold "+Math.min(14,o.w*.33)+"px system-ui";ctx.textAlign="center";
        ctx.fillText(Math.ceil(remaining*o.pulseDuration)||"◷",o.w/2,-4);
      }
    }else{
      const scale=Math.min(o.w/36,o.h/49);
      ctx.translate((o.w-36*scale)/2,(o.h-49*scale)/2);ctx.scale(scale,scale);
      styledButton(o.buttonSkin,pressed?1:0,active,o.controlColor);
      if(timed){
        const seconds=Math.ceil(remaining*o.pulseDuration);
        ctx.fillStyle="#ffe2a1";ctx.font="bold 14px system-ui";ctx.textAlign="center";
        ctx.fillText(seconds||"◷",18,-4);
      }
    }
  } else if(o.type==="lever") {
    const scale=Math.min(o.w,o.h)/60;
    ctx.translate((o.w-60*scale)/2,o.h-60*scale);ctx.scale(scale,scale);
    const gripX=s.toggled?45:15,gripY=16,grip=o.controlColor||(facility?"#cb9b55":"#d66a4d");
    bevel(3,44,54,16,"#a4a8ba","#505367","#222332",4);
    disk(30,44,9,"#272432");
    path([[30,43],[gripX,gripY]],"#2e2839",9);
    path([[30,41],[gripX,gripY]],"#c5c6cf",5);
    bevel(gripX-8,gripY-7,16,13,"#fff0d9",grip,"#422938",3);
    disk(49,52,2.4,s.toggled?"#a8efa1":"#6c6074");
  } else if(editorBuiltGateTypes.has(o.type)&&editorPropMaterial(o.type,o.propMaterial)){
    drawEditorBuiltGate(ctx,o,o.propMaterial,o.type==="shadowGate"||!state?0:s.value);
  } else if(o.type==="oneWay"&&editorPropMaterial(o.type,o.propMaterial)){
    drawEditorBuiltOneWay(ctx,o,o.propMaterial);
  } else if(o.type==="crate"&&editorPropMaterial(o.type,o.propMaterial)){
    drawEditorBuiltCrate(ctx,o,o.propMaterial);
  } else if(o.type==="dropChute"&&editorPropMaterial(o.type,o.propMaterial)){
    const opening=s.opened?editorClamp((time-s.usedAt)/.18,0,1):0;
    drawEditorBuiltChute(ctx,o,o.propMaterial,opening);
  } else if(o.type==="portal"||o.type==="beacon"||o.type==="shadowGate"||o.type==="keyGate"||editorPuzzleProps.has(o.type)||editorZones.has(o.type)){
    drawEditorExpansion(ctx,o,s,time,editing);
  } else if(o.type==="gate") {
    ctx.scale(o.w/110,o.h/116);gate(55,116,s.value);
  } else if(o.type==="laser") {
    const material=editorPropMaterial(o.type,o.propMaterial);
    const housing=(x,y,emitter)=>{
      if(editorDrawPaintedProp(ctx,o,x,y,18,34,{fit:false,key:emitter?"laser-source":"laser-receiver"}))return true;
      if(material)drawEditorMaterialPanel(ctx,o,material,x,y,18,34,3);
      else bevel(x,y,18,34,"#c4a5b1","#79657d","#41354d",3);
      return false;
    };
    laser(18,o.w-18,o.h/2,s.value,housing);
  } else if(editorBuiltDeckTypes.has(o.type)&&editorPropMaterial(o.type,o.propMaterial)) {
    if(o.type==="lift")drawEditorBuiltLift(ctx,o,o.propMaterial);
    else if(o.type==="bridge")drawEditorBuiltBridge(ctx,o,o.propMaterial,s.value);
    else if(o.type==="rotating")drawEditorBuiltRotatingPlatform(ctx,o,o.propMaterial);
    else if(o.type==="dropBlock")drawEditorBuiltDropBlock(ctx,o,o.propMaterial);
    else if(o.type==="echo")drawEditorBuiltEchoPlatform(ctx,o,o.propMaterial);
    else drawEditorBuiltPlatform(ctx,o,o.propMaterial);
  } else if(["moving","lift","bridge","echo","rotating","dropBlock"].includes(o.type)) {
    const width=o.type==="bridge"?Math.max(1,o.w*s.value):o.w;
    const deckHeight=editorMotionDeckHeight(o);
    if(o.type==="echo") {
      clipEditorRoundedRect(ctx,0,0,width,o.h,o);
      box(0,0,width,o.h,shadowColors.rim,Math.min(4,o.h/2,width/2));
      if(width>4&&o.h>4)box(2,2,width-4,o.h-4,shadowColors.fill,2);
      if(width>=20&&o.h>=10){
        for(const x of [width/2-3,width/2+3])disk(x,o.h/2,1.5,shadowColors.dark);
      }
    } else {
      if(o.type==="lift") {
        for(const x of [o.w*.35,o.w*.65])bevel(x,0,4,o.h,"#c9add1","#8d7395","#44324f");
      }
      clipEditorRoundedRect(ctx,0,0,width,deckHeight,o);
      if(facility)drawWaterworksGirder(ctx,{w:width,h:deckHeight});
      else mechanical(0,0,width,deckHeight);
    }
  } else if(o.type==="spring") {
    const age=time-s.usedAt;
    const compression=editorClamp(1-age/.22,0,1)*o.h*.4;
    if(age>=0&&age<.28){
      ctx.save();ctx.globalAlpha*=1-age/.28;
      for(const dir of [-1,1]){
        const edge=dir<0?0:o.w;
        path([[edge,o.h*.55],[edge+dir*(8+age*34),o.h*.3-age*10]],"#ffd69a",2);
      }
      ctx.restore();
    }
    if(editorPropMaterial("spring",o.propMaterial)){
      drawEditorBuiltSpring(ctx,o,o.propMaterial,compression/Math.max(1,o.h*.4));
    }else{
      bevel(0,o.h-7,o.w,7,facility?palette.light:"#b497bf",facility?palette.base:"#60466e",facility?palette.line:"#382740");
      const points=Array.from({length:8},(_,i)=>[o.w*(i%2?.8:.2),o.h-8-(o.h-19-compression)*i/7]);
      path(points,facility?"#8eaaa8":"#d4b0e8",3);
      bevel(0,compression,o.w,9,facility?"#edcc91":"#f2ceff",facility?"#ae8651":"#b37bc9",facility?"#3e3430":"#5d3977");
    }
  } else if(o.type==="spikes") {
    const raised=o.decorOnly?1:s.value;
    const base=editorHazardArtReady(o,"spike-base")||editorPaintedPropImage("spike-base"),spike=editorHazardArtReady(o,"spike-tooth")||editorPaintedPropImage("spike-tooth");
    if(o.propArtwork!=="original"&&base?.naturalWidth&&spike?.naturalWidth){
      const baseHeight=Math.min(8,o.h*.28),height=Math.max(0,(o.h-baseHeight)*raised);
      const n=Math.max(1,Math.floor(o.w/18)),step=o.w/n;
      ctx.save();ctx.beginPath();ctx.rect(0,0,o.w,o.h-baseHeight);ctx.clip();
      for(let i=0;i<n&&height>0;i++)ctx.drawImage(spike,i*step+step*.15,o.h-baseHeight-height,step*.7,o.h-baseHeight);
      ctx.restore();
      if(!editorDrawHazardStrip(ctx,o,"spike-base",0,o.h-baseHeight,o.w,baseHeight))ctx.drawImage(base,0,o.h-baseHeight,o.w,baseHeight);
    }else if(editorPropMaterial(o.type,o.propMaterial))drawEditorBuiltSpikes(ctx,o,o.propMaterial,raised);
    else{
      bevel(0,o.h-5,o.w,5,"#a184a0","#57415f","#302536");
      for(let x=0;x<o.w-5;x+=18)path([[x,o.h-5],[x+8,o.h-5-(o.h-5)*raised],[Math.min(o.w,x+16),o.h-5]],o.decorOnly?"#a8a2b3":"#e7dce9");
    }
  } else if(o.type==="weight") {
    const {angle,end}=editorWeightGeometry(o,s.motion);
    if(o.propArtwork==="original"){
      bevel(o.w/2-20,0,40,9,"#c9a9b5","#8a6c85","#4e384f");
      path([[o.w/2,9],end],"#c4a0b6",3);
    }else{
      const rod=[[o.w/2,9],end];
      path(rod,"#4b3023",4);
      path(rod,"#c49b58",1.8);
      if(!editorDrawPaintedProp(ctx,o,o.w/2-20,-4,40,15,{fit:false,key:"pendulum-mount"}))
        bevel(o.w/2-20,0,40,9,"#d4ac66","#937046","#4a3324");
    }
    ctx.save();ctx.translate(...end);ctx.rotate(-angle);
    const head=editorWeightHead(o),top=-head.h*10/22;
    if(!editorDrawPaintedProp(ctx,o,-head.w/2,top,head.w,head.h,{fit:false}))bevel(-head.w/2,top,head.w,head.h,"#d4acbc","#9c7691","#573e61");
    ctx.restore();
  } else if(o.type==="dropChute") {
    bevel(0,0,o.w,o.h,palette.light,palette.base,palette.line,4);
    box(o.w*.18,o.h*.2,o.w*.64,o.h*.57,"#252033",4);
    path([[o.w*.32,o.h*.42],[o.w*.5,o.h*.65],[o.w*.68,o.h*.42]],s.opened?"#91e6cb":"#ffe1a3",3);
  } else if(o.type==="shadowModePad") {
    const material=editorPropMaterial(o.type,o.propMaterial);
    if(material){
      drawEditorMaterialPanel(ctx,o,material,0,0,o.w,o.h,4);
      const inset=Math.min(3,o.w*.12,o.h*.12);
      const marks=editorMaterialPalette(ctx,material);
      box(inset,o.h*.78,o.w-2*inset,o.h*.11,s.pressed?shadowColors.active:marks.line,inset);
      for(const x of [o.w*.14,o.w*.86])disk(x,o.h*.44,Math.min(2,o.h*.11),marks.light);
    }else{
      box(0,0,o.w,o.h,shadowColors.rim,4);
      box(2,2,o.w-4,o.h-4,s.pressed?shadowColors.active:shadowColors.base,3);
    }
    const x=o.w/2,y=o.h/2,r=Math.min(o.w,o.h)*.23;
    disk(x-r*1.1,y,r,shadowColors.rim);
    disk(x+r*1.1,y,r,o.shadowPadMode==="switch"?"#ffe1a3":shadowColors.fill);
  } else if(["girder","rivetedBackdrop"].includes(o.type)&&editorDrawPaintedProp(ctx,o)) {
    // The painted image is decorative and uses the existing object bounds.
  } else if(o.type==="girder"&&editorPropMaterial(o.type,o.propMaterial)) {
    drawEditorBuiltGirder(ctx,o,o.propMaterial);
  } else if(o.type==="girder"&&facility) {
    drawWaterworksGirder(ctx,o);
  } else if(o.type==="girder") {
    path([[4,4],[o.w-4,o.h-4],[o.w-4,4],[4,o.h-4]],palette.line,7);
    path([[4,4],[o.w-4,o.h-4],[o.w-4,4],[4,o.h-4]],palette.base,4);
    for(const x of [4,o.w-4])for(const y of [4,o.h-4])disk(x,y,2,palette.light);
  } else if(o.type==="boulder") {
    const material=editorPropMaterial(o.type,o.propMaterial);
    const rockPalette=editorMaterialPalette(ctx,material)||palette;
    if(s.brokenAt!==null){
      const age=time-s.brokenAt;
      if(age<.55){
        ctx.globalAlpha*=1-age/.55;
        for(let i=0;i<9;i++){
          const x=o.w/2+(i-4)*age*25,y=o.h*.78-age*(45+i%3*35)+age*age*230,r=3+i%4;
          path([[x-r,y],[x,y-r],[x+r,y+r],[x-r,y+r]],rockPalette.light);
        }
      }
    }else{
      ctx.save();ctx.translate(o.w/2,o.h/2);ctx.rotate(s.motion*o.speed/Math.max(1,o.w/2));
      const icePlug=o.assetStyle==="voda-led-ledova-zatka"&&typeof editorTerrainSpriteImage==="function"
        ? editorTerrainSpriteImage(o.assetStyle):null;
      if(icePlug?.complete&&icePlug.naturalWidth){
        ctx.drawImage(icePlug,-o.w/2,-o.h/2,o.w,o.h);
      }else if(!editorDrawPaintedProp(ctx,o,-o.w/2,-o.h/2,o.w,o.h,{fit:false})){
        const points=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4)*o.w*.48,Math.sin(i*Math.PI/4)*o.h*.48]);
        if(radii.some(Boolean)||material){
          const legacy=!Array.isArray(o.cornerRadii);
          const outline=editorRoundPolygon(points,(x,y)=>legacy?
            (o.cornerMode==="top"&&y>1e-5||o.cornerMode==="bottom"&&y< -1e-5?0:editorCornerRadius(o.cornerRadius)):
            radii[editorCornerIndex(x>=0,y>=0)]);
          editorOutlinePath(ctx,[outline]);ctx.clip();
        }
        path(points,rockPalette.base);
        if(material){
          editorFillAtlasMaterial(ctx,material,-o.w/2,-o.h/2,o.w/2,o.h/2);
          path([[0,0],...points.slice(0,4)],rockPalette.line,Math.min(2,o.w*.04));
          path([[0,0],...points.slice(4,7)],rockPalette.light,Math.min(1.2,o.w*.03));
        }else path([[0,0],...points.slice(0,4)],rockPalette.line);
      }
      ctx.restore();
    }
  } else if(o.type==="fog") {
    const material=editorPropMaterial(o.type,o.propMaterial);
    ctx.save();ctx.beginPath();ctx.rect(0,0,o.w,o.h);ctx.clip();ctx.globalAlpha*=s.value;
    const toxic=["glasshouse","magicForest","ruins"].includes(setting),color=toxic?"#9ac556":"#b77fdc";
    if(toxic) {
      box(0,o.h*.55,o.w,o.h*.45,"#688b3b");
      const wave=Array.from({length:30},(_,i)=>[i*o.w/29,o.h*.55+Math.sin(i*.7-time*4)*2]);
      path([...wave,[o.w,o.h],[0,o.h]],"#8db94a");path(wave,"#d3e991",1);
    }
    drawEditorZoneTexture(ctx,o,material,o.h*(toxic?.55:.72),.27);
    for(let i=0;i<14;i++) {
      const p=(time*(toxic?1:.4)+i*.17)%1,x=(i+.5)*o.w/14+Math.sin(time+i)*3,y=o.h-p*o.h*.8;
      if(toxic)disk(x,y,1.6+i%3,color);
      else {
        const size=20+i%3*9;
        ctx.save();ctx.globalAlpha*=Math.sin(p*Math.PI)*.65;
        if(!editorDrawPaintedProp(ctx,o,x-size/2,y-size/2,size,size,{key:"fog-puff"}))glow(x,y,9+i%3*3,"#b77fdc77");
        ctx.restore();
      }
    }
    ctx.restore();
    if(material){
      const width=Math.min(o.w*.2,8);
      for(const x of [0,o.w-width])drawEditorMaterialPanel(ctx,o,material,x,o.h*.4,width,o.h*.6,2);
    }else{
      bevel(0,o.h*.4,8,o.h*.6,"#b29bab","#7b627e","#3f314a");
      bevel(o.w-8,o.h*.4,8,o.h*.6,"#b29bab","#7b627e","#3f314a");
    }
  } else if(o.type==="checkpoint") {
    if(s.pressed){
      glow(o.w/2,o.h/2,o.h,"#ffd28788");
      const age=time-s.usedAt;
      if(age>=0&&age<.55){
        ctx.save();ctx.globalAlpha*=1-age/.55;
        glow(o.w/2,o.h/2,o.h*(1+age),"#ffe39da0");
        for(let i=0;i<6;i++){
          const angle=i*Math.PI/3,radius=12+age*45;
          disk(o.w/2+Math.cos(angle)*radius,o.h/2+Math.sin(angle)*radius,2,"#fff0b5");
        }
        ctx.restore();
      }
    }
    ctx.save();
    if(!s.pressed&&["lantern","crystal"].includes(o.checkpointSkin))ctx.filter="brightness(58%) saturate(75%)";
    const checkpointImage=editorDrawPaintedProp(ctx,o);
    ctx.restore();
    if(checkpointImage){ctx.restore();return;}
    if(drawEditorCheckpointSkin(ctx,o,s.pressed)){ctx.restore();return;}
    const material=editorPropMaterial(o.type,o.propMaterial);
    if(material){
      const trim=editorMaterialPalette(ctx,material);
      drawEditorMaterialPanel(ctx,o,material,o.w*.15,o.h*.15,o.w*.70,o.h*.78,4);
      drawEditorMaterialPanel(ctx,o,material,0,o.h*.86,o.w,o.h*.13,3);
      path([[o.w*.11,o.h*.20],[o.w/2,o.h*.025],[o.w*.89,o.h*.20]],trim.light,Math.min(3,o.w*.07));
      const light=Math.min(o.w*.19,o.h*.16);
      disk(o.w/2,o.h*.38,light,trim.line);
      disk(o.w/2,o.h*.38,light*.65,s.pressed?"#ffe09a":"#7e647a");
      disk(o.w/2,o.h*.72,Math.min(2.5,o.w*.055),trim.light);
      ctx.restore();return;
    }
    if(facility){
      bevel(6,2,o.w-12,o.h-6,"#819592","#344a4f","#192a30",4);
      box(12,o.h*.18,o.w-24,o.h*.37,"#1b2c31",2);
      disk(o.w*.5,o.h*.36,4,s.pressed?"#fbe2a4":"#b98d52");
      path([[3,o.h-3],[o.w-3,o.h-3]],"#7d8f8b",4);
      ctx.restore();return;
    }
    bevel(6,15,o.w-12,o.h-20,"#c3a78a",s.pressed?"#ffd38b":"#67536b","#392b42");
    path([[2,15],[o.w/2,0],[o.w-2,15]],"#9c7d91");path([[0,o.h-3],[o.w,o.h-3]],"#a68c94",4);
  }
  ctx.restore();
}

function drawEditorLavaFlinch(ctx,actor,age){
  const progress=editorClamp(age/.36,0,1),jump=Math.sin(Math.PI*progress);
  const direction=actor.lavaFlinchDirection;
  const {disk,glow}=propBrush(ctx);
  ctx.save();
  ctx.globalAlpha*=1-progress;
  glow(actor.x,actor.y-5,24,"#ff723b72");
  for(let i=0;i<6;i++){
    const vx=(i-2.5)*15;
    disk(actor.x+vx*age,actor.y-3-(25+i%3*13)*age+45*age*age,1.3+i%2*.7,i%2?"#ff8b42":"#ffe695");
  }
  ctx.restore();
  ctx.translate(actor.x+direction*9*jump,actor.y);
  ctx.rotate(direction*.17*jump);
  ctx.translate(-actor.x,-actor.y);
}

function editorDrawPuppetAvatar(ctx,x,y,facing,stride,scale,outfit,pose){
  if(typeof EditorPuppetV82!=="undefined"){EditorPuppetV82.drawStatic(ctx,x,y,facing,scale,pose);return;}
  drawAvatar(ctx,x,y,facing,stride,scale,outfit,pose);
}
function drawEditorLavaDeath(ctx,death,outfit,start){
  const {actor,age}=death;
  const {disk,glow}=propBrush(ctx);
  const char=editorClamp(age/.24,0,1);
  const dissolve=editorClamp((age-.22)/.48,0,1);
  const feet=actor.renderY??actor.y;
  ctx.save();
  ctx.translate(actor.x,feet);
  ctx.scale(start.w/40,start.h/80);
  if(dissolve<1){
    const darkOutfit={...outfit,body:"#25212a"};
    for(const key of Object.keys(outfit))if(key.endsWith("Color"))darkOutfit[key]="#302b35";
    ctx.save();ctx.globalAlpha*=1-dissolve;
    if(char<1){
      ctx.save();ctx.globalAlpha*=1-char;
      editorDrawPuppetAvatar(ctx,0,0,actor.facing,0,1.9,outfit,{motion:"burn"});
      ctx.restore();
    }
    ctx.globalAlpha*=char;
    ctx.filter="grayscale(1) brightness(.42)";
    ctx.scale(1+dissolve*.1,1-dissolve*.16);
    editorDrawPuppetAvatar(ctx,0,0,actor.facing,0,1.9,darkOutfit,{motion:"burn"});
    ctx.restore();
  }
  for(let i=0;i<22;i++){
    const t=(age-i*.019)/.58;
    if(t<=0||t>=1)continue;
    const spread=Math.sin(i*2.4),lift=t*(22+i%5*7);
    const x=spread*(5+t*24)+(i%3-1)*3,y=-8-i%6*7-lift;
    ctx.save();ctx.globalAlpha*=(1-t)*Math.min(1,t*6);
    if(i%3===0)disk(x,y,1+i%2*.6,i%2?"#bcb3bd":"#ffa257");
    else glow(x,y,7+t*16,i%2?"#a29aa58c":"#504857a1");
    ctx.restore();
  }
  ctx.restore();
}

function editorDrowningPose(death,start){
  const {actor,age,surface}=death;
  const t=editorClamp((age-.12)/.74,0,1),rise=t*t*(3-2*t);
  const direction=actor.facing||1,head=actor.y-34*start.h/80;
  return {x:actor.x+(surface.x-actor.x)*rise+direction*8*rise,
    y:head+(surface.y+3-head)*rise,rise,direction};
}

function drawEditorDrowning(ctx,death,outfit,start){
  const {actor,age,surface}=death;
  const {disk,path}=propBrush(ctx);
  const turn=editorClamp(age/.36,0,1);
  const {x,y,rise,direction}=editorDrowningPose(death,start);
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(-direction*Math.PI/2*turn*turn*(3-2*turn));
  ctx.scale(start.w/40,start.h/80);
  editorDrawPuppetAvatar(ctx,0,34,actor.facing,0,1.9,outfit,{motion:"fall"});
  ctx.restore();
  for(let i=0;i<7;i++){
    const phase=(age+i*.112)%1;
    ctx.save();ctx.globalAlpha*=Math.sin(phase*Math.PI)*.68;
    disk(x+Math.sin(i*2+phase*6)*12,y-i*3-phase*22,1.4+i%3*.65,"#b8eeff");
    ctx.restore();
  }
  if(rise>.8){
    ctx.save();ctx.globalAlpha*=(rise-.8)*2.8;
    path([[x-31,surface.y+3],[x-11,surface.y+1],[x+10,surface.y+1],[x+31,surface.y+3]],"#b8eeff",1.3);
    ctx.restore();
  }
}

function drawEditorBreath(ctx,actor,runtime){
  if(!(runtime.breathLimit>0))return;
  const {box,glow,disk}=propBrush(ctx);
  const fraction=editorClamp(1-runtime.breath/runtime.breathLimit,0,1);
  const height=(actor.crouch?45:88)*runtime.level.start.h/80;
  const x=actor.x-23,y=actor.y-height;
  const critical=fraction<=.25;
  ctx.save();
  if(critical)glow(actor.x,y+3,23,"#ff6c635a");
  box(x-1,y-1,48,8,"#d1f6ff",4);
  box(x,y,46,6,"#172b41",3);
  if(fraction>0)box(x+1,y+1,44*fraction,4,critical?"#ff8e86":"#85eaff",2);
  const mouth=actor.y-(actor.crouch?22:47)*runtime.level.start.h/80;
  for(let i=0;i<3;i++){
    const phase=(runtime.breath*1.7+i/3)%1;
    ctx.globalAlpha=Math.sin(phase*Math.PI)*.85;
    disk(actor.x+actor.facing*8+Math.sin(phase*7+i)*4,mouth-phase*27,1.6+i*.6,"#c0f6ff");
  }
  ctx.restore();
}

function drawEditorFatalImpact(ctx,death,outfit,start){
  const {actor,age,kind}=death;
  const {disk,path,glow}=propBrush(ctx);
  const crush=kind==="crate"||kind==="boulder"||kind==="dropBlock";
  const progress=editorClamp(age/.65,0,1),ease=1-(1-progress)**3,fade=1-editorClamp((age-.48)/.25,0,1);
  const direction=actor.facing||1;
  let x=actor.x,y=actor.renderY??actor.y,angle=0;
  if(kind==="fall"){
    x+=direction*19*age;y+=180*age*age;angle=direction*age*7;
  }else if(kind==="weight"){
    x-=direction*76*ease;y-=Math.sin(progress*Math.PI)*29;angle=-direction*ease*4.5;
  }else if(kind==="spikes"){
    y-=Math.sin(progress*Math.PI)*12;angle=-direction*.45*ease;
  }else if(kind==="vine"){
    angle=direction*Math.sin(age*20)*(1-progress)*.19;
  }else if(kind==="fog"){
    y+=18*ease;angle=direction*.36*ease;
  }
  ctx.save();ctx.translate(x,y);ctx.scale(start.w/40,start.h/80);
  if(crush){
    const stone=kind==="boulder",wood=kind==="crate";
    const compression=editorClamp(age/(stone ? .21 : wood ? .12 : .08),0,1);
    ctx.save();ctx.globalAlpha*=fade;
    if(stone)ctx.translate(-direction*compression*17,0);
    if(wood)ctx.rotate(Math.sin(age*32)*(1-compression)*.14);
    ctx.scale(1+compression*(stone ? .67 : .43),1-compression*.85);
    editorDrawPuppetAvatar(ctx,0,0,actor.facing,0,1.9,outfit,{motion:"fall"});
    ctx.restore();
    for(let i=0;i<11;i++){
      const drift=(i-5)*progress*8,py=-3-Math.sin(progress*Math.PI)*(5+i%4*5);
      ctx.save();ctx.globalAlpha*=1-progress;
      if(stone)path([[drift-2,py],[drift+1,py-4],[drift+4,py]],"#a6a4b5");
      else if(wood)path([[drift-3,py+1],[drift+2,py-3]],"#bf9364",2.4);
      else disk(drift,py,2+i%3,"#a4cedb");
      ctx.restore();
    }
  }else{
    ctx.save();
    ctx.globalAlpha*=fade*(kind==="laser"&&age<.22&&Math.floor(age*36)%2 ? .38 : 1);
    ctx.translate(0,-29);ctx.rotate(angle);
    editorDrawPuppetAvatar(ctx,0,29,actor.facing,0,1.9,outfit,{motion:"fall"});
    ctx.restore();
    ctx.save();ctx.globalAlpha*=1-progress;
    if(kind==="laser"){
      glow(0,-28,39,"#ff4a9e80");
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4,r=7+37*progress;
        path([[Math.cos(a)*r,-28+Math.sin(a)*r],[Math.cos(a)*(r+9),-28+Math.sin(a)*(r+9)]],"#ffafd0",1.6);
      }
    }else if(kind==="vine"){
      for(let i=0;i<3;i++){
        const h=-8-i*11*ease;
        path([[-15,h],[0,h+4],[15,h-2]],"#83bd67",3);
        path([[-6,h+1],[-3,h-5],[1,h+3]],"#b6d685");
      }
    }else if(kind==="fog"){
      for(let i=0;i<6;i++)glow(Math.sin(i*3+age)*23,4-i*5-progress*15,12+progress*14,"#a783c395");
    }else if(kind==="spikes"){
      for(const side of [-1,1])path([[side*4,-4],[side*(11+12*progress),-10-14*progress]],"#ffd4af",1.4);
    }else if(kind==="weight"){
      for(let i=0;i<3;i++)path([[direction*(11+i*5),-31-i*5],[direction*(26+i*7),-34-i*6]],"#f9d3a9",1.5);
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawEditorScald(ctx,death,outfit,start){
  const {actor,age}=death,{disk,glow}=propBrush(ctx);
  const progress=editorClamp(age/.85,0,1);
  ctx.save();
  ctx.translate(actor.x,actor.renderY??actor.y);
  ctx.scale(start.w/40,start.h/80);
  const recoil=Math.sin(Math.min(1,age/.52)*Math.PI);
  ctx.save();
  ctx.translate(-(actor.facing||1)*20*progress,-23*recoil);
  ctx.rotate(-.27*recoil*(actor.facing||1));
  ctx.globalAlpha=1-editorClamp((age-.52)/.36,0,1);
  editorDrawPuppetAvatar(ctx,0,0,actor.facing,0,1.9,outfit,{motion:"burn"});
  ctx.restore();
  for(let i=0;i<9;i++){
    const rise=(progress+i/9)%1;
    ctx.globalAlpha=(1-rise)*Math.sin(Math.PI*progress);
    glow(Math.sin(i*2.39+rise*2)*28,-12-rise*77,12+rise*15,"#ffeee6b0");
    disk(Math.cos(i*2.39)*40*progress,-8-44*recoil,2,"#ffbe99");
  }
  ctx.restore();
}

function editorDeathTotalDuration(death,lost){
  return death.visualDuration?death.visualDuration+(lost?0:.95):(death.scaldDuration??(lost?.95:1.28));
}
function editorDeathVisualAge(death){
  if(death.visualDuration)return death.age<death.visualDuration?death.age/death.visualDuration*.95:.95+(death.age-death.visualDuration)/.95*.33;
  return death.scaldDuration?death.age*1.28/death.scaldDuration:death.age;
}
function drawEditorDeath(ctx,death,outfit,start){
  if(death.visualDuration&&typeof EditorPuppetV82!=="undefined"){
    const a=death.actor,progress=editorClamp(death.age/death.visualDuration,0,1);
    if(EditorPuppetV82.deathRuntimePaint(ctx,death.kind,progress,a.x,a.renderY??a.y,start,a.facing,death.surface?.y))return;
    // A cold atlas may still be loading; keep the new actor rather than play old death.
    if(EditorPuppetV82.drawStatic(ctx,a.x,a.renderY??a.y,a.facing,1.9,{}))return;
    death={...death,age:editorDeathVisualAge(death)};
  }
  if(death.scaldDuration)death={...death,age:editorDeathVisualAge(death)};
  const draw=death.kind==="scald"?drawEditorScald:death.kind==="water"?drawEditorDrowning:death.kind==="lava"?drawEditorLavaDeath:drawEditorFatalImpact;
  draw(ctx,death,outfit,start);
}

function drawEditorAccessFeedback(ctx,runtime,width,height){
  const feedback=runtime.accessFeedback;
  if(!feedback||runtime.time>=feedback.until||runtime.elementDeath)return;
  ctx.save();
  ctx.globalAlpha=Math.min(1,(feedback.until-runtime.time)/.22);
  const size=Math.max(9,Math.min(16,width/23));
  ctx.font="650 "+size+"px system-ui";
  const boxWidth=Math.min(width-20,ctx.measureText(feedback.text).width+57);
  const x=(width-boxWidth)/2,y=Math.min(61,height*.19);
  const h=size+22;
  const {box,disk,path}=propBrush(ctx);
  box(x,y,boxWidth,h,"#241c34",10);
  ctx.strokeStyle="#f1ae93";ctx.lineWidth=1.5;ctx.beginPath();ctx.roundRect(x,y,boxWidth,h,10);ctx.stroke();
  const mark=x+22,middle=y+h/2;
  disk(mark,middle,9,"#ad5e65");
  path([[mark-3,middle-3],[mark+3,middle+3]],"#fff2df",1.7);
  path([[mark+3,middle-3],[mark-3,middle+3]],"#fff2df",1.7);
  ctx.fillStyle="#fff2df";ctx.textAlign="left";ctx.textBaseline="middle";
  ctx.fillText(feedback.text,x+38,middle,Math.max(1,boxWidth-48));
  ctx.restore();
}

function drawEditorDeathFade(ctx,runtime,width,height){
  const death=runtime.elementDeath;
  if(!death||runtime.lost)return;
  const age=editorDeathVisualAge(death);
  if(death.visualDuration)return; // new clips include their own disappearance/reassembly
  const amount=age<.95?editorClamp((age-.70)/.25,0,1):editorClamp((1.28-age)/.33,0,1);
  if(!amount)return;
  ctx.save();ctx.globalAlpha=amount*amount*(3-2*amount);
  ctx.fillStyle="#15111e";ctx.fillRect(0,0,width,height);ctx.restore();
}

function drawEditorSwimmer(ctx,actor,outfit,phase){
  const facing=actor.facing||1;
  const height=actor.crouch?38:64;
  const pitch=editorClamp((actor.vy||0)/900,-.24,.24);
  ctx.save();
  ctx.translate(actor.x,actor.y-height*.55);
  ctx.rotate(facing*(Math.PI/2+pitch)+Math.sin(phase*2)*.035);
  editorDrawPuppetAvatar(ctx,0,32,facing,0,1.9,outfit,{motion:"swim",phase});
  ctx.restore();
}

function updateEditorShadowAnchorControl(button,runtime){
  button.hidden=!runtime.canAnchorShadow;
  if(button.hidden)return;
  const anchored=runtime.shadowAnchored,label=anchored?"Přivolat stín":"Ukotvit stín";
  if(button.getAttribute("aria-label")!==label) {
    button.setAttribute("aria-label",label);button.title=label+" (T)";
    button.setAttribute("aria-pressed",String(anchored));
  }
}

function drawEditorGroundSlide(ctx,actor,outfit,shadow,pose,y=actor.renderY??actor.y){
  const facing=actor.facing||1;
  const slidePose={...pose,reach:null,motion:"groundSlide"};
  const {path}=propBrush(ctx);
  for(let i=0;i<3;i++){
    const x=actor.x-facing*(17+i*6);
    path([[x,y-2-i*2],[x-facing*(11+i*3),y-1-i*2]],shadow?"#dbbeff70":"#ecddc68c",1.3);
  }
  if(shadow)drawShadowAvatar(ctx,actor.x,y,facing,0,1.9,slidePose);
  else drawAvatar(ctx,actor.x,y,facing,0,1.9,outfit,slidePose);
}

// Runtime owns a cloned, normalized definition. Rebuild on a new level or
// array; editor edits create a fresh runtime. Only static geometry is cached.
const runtimePaintOrder=new WeakMap();
function editorPaintFixedPose(level,o){
 return !o.surfaceHostId&&!o.motionParentId&&!o.roleGravity&&!o.rolePush&&!editorCarryEnabled(o)&&!editorHasRoute(o)&&
   !editorGroupMotionHost(level,o);
}
function editorPaintFixedState(state){return state&&!state.released&&!state.enemy&&state.carrier==null;}
function editorOutsidePaintView(bounds,view,margin){
 return bounds.x+bounds.w<view.x-margin||bounds.x>view.x+view.w+margin||
   bounds.y+bounds.h<view.y-margin||bounds.y>view.y+view.h+margin;
}
// These paths affect only the draw order. A hole shows the actor in front
// of the original artwork, while transparent pixels stay transparent.
function editorActorVisualPaths(o){
  return Array.isArray(o.visualPaths)&&typeof editorValidVisualPaths==="function"&&
    editorValidVisualPaths(o.visualPaths)?o.visualPaths:null;
}
function editorPaintVisualRegion(ctx,o,front,draw){
  const paths=editorActorVisualPaths(o);
  if(!paths?.length){
    if(front===(paths===null&&editorOverActor(o)))draw();
    return;
  }
  ctx.save();
  try{
    ctx.beginPath();
    if(!front){
      // Invert the mask against the entire viewport. Sprite overhangs,
      // camera zoom and light effects need not fit the editable rectangle.
      ctx.save();
      ctx.resetTransform();
      ctx.rect(-1,-1,ctx.canvas.width+2,ctx.canvas.height+2);
      ctx.restore();
    }
    for(const points of paths){
      for(let i=0;i<points.length;i++){
        const point=editorWorldPoint(o,points[i].x*o.w,points[i].y*o.h);
        if(i===0)ctx.moveTo(point.x,point.y);else ctx.lineTo(point.x,point.y);
      }
      ctx.closePath();
    }
    ctx.clip("evenodd");
    ctx.beginPath();
    draw();
  }finally{ctx.restore();}
}
function editorRuntimePaintPlan(runtime){
 const level=runtime.level,old=runtimePaintOrder.get(runtime);
 if(old&&old.level===level&&old.blocks===level.blocks&&old.objects===level.objects&&old.b===level.blocks.length&&old.o===level.objects.length)return old;
 const order=editorRenderOrder(level),back=[],middle=[],front=[],bounds=new Map(),fixedSnow=new Set();
 for(const o of order){
   const paths=editorActorVisualPaths(o);
   if(paths===null&&editorOverActor(o))front.push(o);
   else{
     (editorRenderLayer(o,level)<=10?back:middle).push(o);
     if(paths?.length)front.push(o);
   }
   const backdrop=editorIsBackdrop(o)&&!o.visualEffect;
   const terrain=o.type==="block"&&o.behavior==="solid"&&!o.surfaceHostId&&
     !o.brushStroke&&!o.coverageGeometry&&!o.visualEffect&&!o.assetStyle;
   const snow=o.type==="block"&&editorIsSnowSurface(o);
   if((backdrop||terrain||snow)&&editorPaintFixedPose(level,o)){
     if(backdrop||terrain)bounds.set(o,{bounds:editorObjectBounds(o),margin:backdrop?160:24});
     if(snow)fixedSnow.add(o);
   }
 }
 const plan={level,blocks:level.blocks,objects:level.objects,b:level.blocks.length,o:level.objects.length,order,back,middle,front,bounds,fixedSnow,snow:null};
 runtimePaintOrder.set(runtime,plan);return plan;
}
function editorRuntimePaintOrder(runtime){return editorRuntimePaintPlan(runtime).order;}
function editorRuntimeSnowJoins(runtime,activeTerrain,plan){
 const sources=activeTerrain.filter(editorIsSnowSurface);
 // A moving coating or gravity/route-linked snow keeps the original live path.
 const fixed=sources.every(o=>plan.fixedSnow.has(o)&&editorPaintFixedState(runtime.states.get(o.id)));
 const old=plan.snow;
 if(fixed&&old&&old.sources.length===sources.length&&sources.every((o,i)=>o===old.sources[i]))return old.joins;
 const joins=editorSnowJoins(sources.map(o=>runtime.objectAt(o)),o=>editorRenderLayer(o,runtime.level));
 plan.snow=fixed?{sources,joins}:null;return joins;
}
// Prefer the trailing (left) side at the start of left-to-right levels.
// Close to a boundary shorten the gap before considering the opposite side.
function editorCompanionSideX(actor,level,side,gap){
  const scale=level.start.w/40,margin=Math.max(actor.halfWidth||12,26*scale);
  const left=Math.max(0,actor.x-margin),right=Math.max(0,level.width-margin-actor.x);
  const preferred=side<0?left:right,opposite=side<0?right:left;
  const minimum=32*scale;
  if(preferred<minimum&&opposite>preferred)side=-side;
  return Math.max(margin,Math.min(level.width-margin,actor.x+side*gap));
}
function editorInitialCompanion(actor,level){
  return {...actor,x:editorCompanionSideX(actor,level,-1,60*level.start.w/40)};
}
// Only the visual companion is separated; collision, buttons and replay stay at their real coordinates.
function editorCompanionParked(runtime){
  const level=runtime.level;
  return level.companionMode==="switch"&&(!level.shadowFollow||
    runtime.controlled===1||runtime.shadowAnchored||
    runtime.switchedAt>0&&runtime.time-runtime.switchedAt<level.shadowDelay);
}
function editorVisibleCompanion(runtime){
  const level=runtime.level,hero=runtime.actor;
  if(!level.shadow||!hero)return null;
  const switched=level.companionMode==="switch",other=switched?runtime.actors?.[1-runtime.controlled]:null;
  let echo=switched?other:runtime.echo;
  const parked=switched&&editorCompanionParked(runtime);
  const idleStart=!echo||switched&&!echo.motion&&!echo.visual&&!echo.pose&&!echo.climbing;
  if(!echo){
    // Replay has no history yet. Show the waiting start pose immediately,
    // but do not insert it into the physical echo or trigger mechanisms.
    const start=runtime.spawn||level.start;
    echo={x:start.x,y:start.y,renderY:start.y,facing:1,halfWidth:hero.halfWidth};
  }
  // A start marker can be a few pixels above its surface. The inactive
  // companion has no gravity step yet; don't render a hovering/falling pose
  // when the hero has just settled onto the same nearby ground.
  const spawn=runtime.spawn||level.start,yGap=Math.abs(echo.y-hero.y);
  const initialDrop=echo.time!=null&&echo.time<=.45&&Math.abs(echo.x-spawn.x)<2&&
    !echo.direction&&(echo.visual?.vy??0)>=0&&echo.visual?.puppetPose?.id==="fall";
  if(idleStart||initialDrop&&hero.grounded&&yGap<=24*level.start.h/80){
    const sameStartGround=hero.grounded&&Math.abs(echo.x-hero.x)<=80*level.start.w/40&&yGap<=24*level.start.h/80;
    const y=sameStartGround&&(!parked||runtime.switchedAt===0&&runtime.time<=.45)?hero.y:echo.y;
    echo={...echo,y,renderY:y,grounded:true,vx:0,vy:0,direction:0,motion:"walk",pose:null,visual:null};
  }
  // A parked actor stays at its real world coordinates, even when the
  // controlled actor walks or jumps through its silhouette. Only the
  // automatic follower may use the separation presentation.
  if(parked&&echo){
    if(echo.grounded&&!echo.climbing&&!echo.ropeClimb)
      return {...echo,vx:0,vy:0,direction:0,motion:"walk",visual:null};
    return echo;
  }
  // Keep the true location when on different platforms or actively interacting.
  if(echo.climbing||echo.ropeClimb||echo.pose?.reach||echo.pose?.plug||
     hero.climbing||hero.ropeClimb||Math.abs((echo.renderY??echo.y)-(hero.renderY??hero.y))>18*level.start.h/80)return echo;
  const gap=54*level.start.w/40,dx=echo.x-hero.x;
  if(Math.abs(dx)>=gap)return echo;
  // At coincident positions use a consistent side, with room at world edges.
  const side=dx<-1?-1:dx>1?1:(idleStart||hero.facing!==-1?-1:1);
  const x=editorCompanionSideX(hero,level,side,gap);
  return {...echo,x};
}

// The deck, back rail and near rail share one local coordinate system.
// Rail posts and the transparent arch must never become solid rectangles.
const paintedBridgeProfiles = {
  snowBridge:{url:"/panacek-editor/assets/painted/zasnezeny-most.webp",deck:[
    [0,.56],[.17,.56],[.21,.55],[.25,.515],[.30,.45],[.35,.403],[.40,.37],[.45,.348],[.50,.34],
    [.55,.348],[.60,.37],[.65,.403],[.70,.45],[.75,.515],[.79,.55],[.83,.56],[1,.56]
  ]},
  snowWalk:{url:"/panacek-editor/assets/painted/zasnezena-lavka.webp",deck:[[0,.56],[1,.56]]}
};
function editorPaintedBridgeProfile(o){
  return o.type==="block" && (o.paintedSurface==="snowWalk"||o.paintedSurface==="snowBridge")
    ?paintedBridgeProfiles[o.paintedSurface]:null;
}
function editorPaintedBridgePolygons(o){
  const profile=editorPaintedBridgeProfile(o);
  if(!profile)return null;
  const top=profile.deck.map(([x,y])=>[x*o.w,y*o.h]);
  const bottom=top.map(([x,y])=>[x,y+o.h*.09]).reverse();
  return editorTransformBlockPolygons(o,[[...top,...bottom]]);
}
function drawPaintedBridge(ctx,o,pass="both"){
  const profile=editorPaintedBridgeProfile(o);
  if(!profile)return false;
  if(!profile.image&&typeof Image!=="undefined"){
    profile.image=new Image();
    profile.image.src=profile.url;
  }
  if(profile.image&&typeof SceneArt!=="undefined")SceneArt.watch(profile.image);
  const {w,h}=o,deck=profile.deck,image=profile.image;
  const trace=(offset)=>{
    for(const [x,y] of deck)ctx.lineTo(x*w,y*h+offset);
  };
  ctx.save();
  ctx.translate(o.x+w/2,o.y+h/2);
  ctx.rotate((o.angle||0)*Math.PI/180);
  ctx.scale(o.flipX?-1:1,o.flipY?-1:1);
  ctx.translate(-w/2,-h/2);
  // Crop only the transparent side margins so abutting decks meet.
  const margin=o.paintedSurface==="snowWalk"?.044:.043;
  const paint=()=>{
    if(image?.complete&&image.naturalWidth){
      const cut=image.naturalWidth*margin;
      ctx.drawImage(image,cut,0,image.naturalWidth-2*cut,image.naturalHeight,0,0,w,h);
    }else{
      // Keep the walkable strip visible while the texture is loading.
      ctx.strokeStyle=o.paintedSurface==="snowWalk"?"#935a32":"#7f7981";
      ctx.lineWidth=h*.09;ctx.beginPath();trace(h*.045);ctx.stroke();
      ctx.strokeStyle="#faf9ff";ctx.lineWidth=h*.028;ctx.beginPath();trace(0);ctx.stroke();
      ctx.lineWidth=h*.032;ctx.beginPath();trace(-h*.2);ctx.stroke();
    }
  };
  if(pass!=="front"){
    // The distant rail uses the same PNG shifted a little up and back.
    ctx.save();ctx.globalAlpha*=.78;
    ctx.beginPath();trace(0);ctx.lineTo(w,-h*.1);ctx.lineTo(0,-h*.1);ctx.closePath();ctx.clip();
    ctx.translate(.014*w,-.05*h);ctx.scale(.972,1);paint();ctx.restore();
    // Body of the bridge and underside, behind the actors.
    ctx.save();ctx.beginPath();trace(h*.04-.7);ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.closePath();ctx.clip();
    paint();ctx.restore();
  }
  if(pass!=="back"){
    ctx.beginPath();trace(h*.04);ctx.lineTo(w,0);ctx.lineTo(0,0);ctx.closePath();ctx.clip();
    paint();
  }
  ctx.restore();
  return true;
}

function drawEditorRuntime(ctx,runtime,outfit,quietEffects=false,view=null) {
  const nearRails=[];
  const visual=(source,object,state=null,marker,placement)=>{
    if(source.visualEffect)drawEditorVisualEffect(ctx,object,runtime.time,{
      source,state,marker,placement,quiet:quietEffects,setting:runtime.level.setting
    });
  };
  const groupOpacities=editorGroupOpacities(runtime.level);
  const opacity=object=>runtime.elementOpacity(object,groupOpacities);
  const plan=editorRuntimePaintPlan(runtime);
  const activeTerrain=runtime.level.blocks.filter(o=>editorLayerActive(runtime.level,o,runtime.states,runtime.time));
  const snowJoins=editorRuntimeSnowJoins(runtime,activeTerrain,plan);
  const rimIndex=plan.rimIndex=editorTerrainRimIndex(activeTerrain,plan.rimIndex);
  const perf=globalThis.GamePerf;
  const drawTerrain=source=>{
    if(!editorLayerActive(runtime.level,source,runtime.states,runtime.time,{includeDebris:true}))return;
    const state=runtime.states.get(source.id);
    if(!state.meltSteam||state.brokenAt===null){
      const o=runtime.objectAt(source);
      if(view&&state.brokenAt===null&&!state.meltSteam&&o.behavior==="solid"&&!o.surfaceHostId&&
        !o.brushStroke&&!o.coverageGeometry&&!o.visualEffect&&!o.assetStyle){
        const bounds=editorObjectBounds(o),margin=24;
        if(bounds.x+bounds.w<view.x-margin||bounds.x>view.x+view.w+margin||
          bounds.y+bounds.h<view.y-margin||bounds.y>view.y+view.h+margin)return;
      }
      const showEffect=!editorBlockGone(o,state,runtime.time);
      if(showEffect)visual(source,o,state);
      if(showEffect&&editorPaintedBridgeProfile(o)&&source.actorBehind===undefined&&
        !editorOverActor(source)&&editorActorVisualPaths(o)===null){
        drawPaintedBridge(ctx,o,"back");
        nearRails.push({o,alpha:opacity(source)});
      }else drawEditorDestructible(ctx,o,rimIndex,state,runtime.time,snowJoins.get(source.id));
      if(showEffect)visual(source,o,state,undefined,"surface");
    }
    if(state.meltSteam&&runtime.time-state.meltSteam.time<.5){
      const {x,y,time}=state.meltSteam,{glow}=propBrush(ctx);
      ctx.save();
      const opacity=ctx.globalAlpha;
      for(let i=0;i<5;i++){
        const rise=(runtime.time*1.6+i*.21)%1;
        ctx.globalAlpha=opacity*Math.sin(rise*Math.PI)*(.5-(runtime.time-time));
        glow(x+Math.sin(i*5+rise*3)*13,y-4-rise*28,9+rise*10,"#e8faffc0");
      }
      ctx.restore();
    }
  };
  const drawObjectBody=source=>{
    if(installedWire(source)&&(source.wireMode==="fixed"||source.wireMode==="loose"&&(runtime.cable?.item===source.id||runtime.spentPower.has(source.id))||source.wireMode==="damaged"&&runtime.states.get(source.id)?.repaired))return;
    if(source.type==="block"){drawTerrain(source);return;}
    if(!source.enabled){
      const state=runtime.states.get(source.id);
      if(state?.stepCollapsed&&runtime.time-state.brokenAt<1){
        const o=runtime.objectAt(source);
        drawEditorDebris(ctx,{...o,material:editorPropMaterial(o.type,o.propMaterial)||"stone"},runtime.time-state.brokenAt,1);
      }
      return;
    }
    if(editorIsBackdrop(source)){
      const pose=runtime.objectAt(source);
      if(view&&!source.visualEffect){
        const bounds=editorObjectBounds(pose),margin=160;
        if(bounds.x+bounds.w<view.x-margin||bounds.x>view.x+view.w+margin||bounds.y+bounds.h<view.y-margin||bounds.y>view.y+view.h+margin)return;
      }
      visual(source,pose);
      drawEditorProp(ctx,pose,null,runtime.time,runtime.level.setting,false);
      visual(source,pose,null,undefined,"surface");
      return;
    }
    if(editorCoveredSocket(runtime.level,runtime.states,source,runtime.time))return;
    const at=runtime.objectAt(source),state=runtime.states.get(at.id);
    if(at.rideMissing)return;
    const o=at.type==="lamp"&&typeof editorLampPose==="function"?editorLampPose(at,runtime):at;
    if(editorRevealing(state,runtime.time)||o.hideInSnow&&!state.released&&runtime.snowCover(o))return;
    if(o.type==="waterHose"&&(state.hosePose||runtime.collected.has(o.id)))return;
    if(editorCollectors.has(o.type)&&state.collectedAt===null&&editorItemCover(runtime.level,o,runtime.states,runtime.time,surface=>runtime.objectAt(surface)))return;
    const showEffect=state.collectedAt===null&&state.enemy?.deadAt==null&&!editorBlockGone(o,state,runtime.time);
    if(showEffect)visual(source,o,state);
    if((o.doorArt||o.type==="crate")&&editorBlockGone(o,state,runtime.time)){
      const crate={...o,material:editorPropMaterial(o.type,o.propMaterial)||"wood"};
      drawEditorDebris(ctx,crate,runtime.time-state.brokenAt,editorDebrisDuration(crate));
    }else if(o.type==="crumble"||o.type==="snowGlobe") {
      drawEditorDestructible(ctx,o,[],state,runtime.time);
    } else {
      const poseState=runtime.activeHint?.id===o.id?{...state,reading:true}:state;
      drawEditorProp(ctx,o,poseState,runtime.time,runtime.level.setting,false);
    }
    if(showEffect)visual(source,o,state,undefined,"surface");
  };
  const drawObject=(source,front=false)=>{
    // Same existing viewport margins, but before opacity, copying and pose
    // calculation. A disabled/broken/released/animated object uses the old path.
    const fixed=view&&plan.bounds.get(source),state=fixed&&runtime.states.get(source.id);
    if(fixed&&source.enabled&&editorPaintFixedState(state)&&state.brokenAt===null&&!state.meltSteam&&
      editorOutsidePaintView(fixed.bounds,view,fixed.margin))return;
    const began=perf?.stamp();
    editorPaintOpacity(ctx,opacity(source),()=>{
      const local={...source,opacity:100};
      if(source.visualPaths?.length&&editorActorVisualPaths(source)){
        const at=runtime.objectAt(local);
        const pose=at.type==="lamp"&&typeof editorLampPose==="function"?editorLampPose(at,runtime):at;
        editorPaintVisualRegion(ctx,pose,front,()=>drawObjectBody(local));
      }else drawObjectBody(local);
    });
    if(perf)perf.count(source.type==="block"?"worldTerrain":"worldProps",perf.stamp()-began);
  };
  preparePipeFrame(ctx,runtime.level.objects,false);
  for(const source of plan.back)drawObject(source);
  {const began=perf?.stamp();drawEditorDuctConnections(ctx,runtime,opacity);if(perf)perf.count("worldMechanisms",perf.stamp()-began);}
  for(const source of plan.middle)drawObject(source);
  const drawForeground=()=>{
    for(const {source,pose} of carriers)editorPaintOpacity(ctx,opacity(source),()=>editorDrawRide(ctx,pose,true));
    for(const {o,alpha} of nearRails)editorPaintOpacity(ctx,alpha,()=>drawPaintedBridge(ctx,o,"front"));
    for(const source of plan.front)drawObject(source,true);
  };
  {const began=perf?.stamp();drawEditorWaterLines(ctx,runtime.level.objects,runtime.states,runtime.time,runtime.level.height,opacity);if(perf)perf.count("worldMechanisms",perf.stamp()-began);}
  {const began=perf?.stamp();drawEditorMachineEffects(ctx,runtime,opacity);if(perf)perf.count("worldMechanisms",perf.stamp()-began);}
  for(const seed of runtime.enemyShots)
    editorEnemyPart(ctx,"seed",seed.x,seed.y,16,16,runtime.time*8,.5,.5,false,"",seed.hazardSkin||"archive");
  const shot=runtime.shot,strike=runtime.throwImpact;
  if(shot){
    const {path}=propBrush(ctx),p=editorThrowPosition(shot,shot.age),tail=editorThrowPosition(shot,Math.max(0,shot.age-.055));
    path([[tail.x,tail.y],[p.x,p.y]],"#d9e8ff90",2);
    if(!shot.toolArt||!paintTool(ctx,{type:"throwStone",toolArt:shot.toolArt},p.x-7,p.y-7,14,14,shot.age))drawEditorThrowStone(ctx,p.x,p.y,6,shot.material);
  }
  if(strike&&runtime.time-strike.time<.22){
    const {path}=propBrush(ctx),phase=(runtime.time-strike.time)/.22;
    ctx.save();ctx.globalAlpha*=1-phase;
    for(let i=0;i<6;i++){
      const angle=i*Math.PI/3,r=5+phase*18;
      path([[strike.x+Math.cos(angle)*r,strike.y+Math.sin(angle)*r],[strike.x+Math.cos(angle)*(r+5),strike.y+Math.sin(angle)*(r+5)]],"#ffe1a3",2);
    }
    ctx.restore();
  }
  if(runtime.action?.kind==="throw"&&!runtime.action.applied){
    // New renderer owns the held stone; keep only the original fallback
    // while it is unavailable. The physics projectile above is unchanged.
    if(typeof EditorPuppetV82==="undefined"||!EditorPuppetV82.ready()||runtime.actor.climbing||runtime.actor.crouch){
      const hand=editorCableHand(runtime.actor,runtime.currentPose(),runtime.level.start,true);
      if(!runtime.action.toolArt||!paintTool(ctx,{type:"throwStone",toolArt:runtime.action.toolArt},hand.x-6,hand.y-6,12,12))drawEditorThrowStone(ctx,hand.x,hand.y,5,runtime.action.material);
    }
    if(runtime.action.point){
      const {x,y}=runtime.action.point;
      propBrush(ctx).path([[x-8,y],[x,y-8],[x+8,y],[x,y+8],[x-8,y]],"#fff2ac",1.5);
    }
  }
  {const began=perf?.stamp();drawEditorCables(ctx,runtime,opacity);if(perf)perf.count("worldMechanisms",perf.stamp()-began);}
  {const began=perf?.stamp();drawEditorRopes(ctx,runtime,opacity);if(perf)perf.count("worldMechanisms",perf.stamp()-began);}
  const carriers=[];
  for(const source of runtime.level.objects){
    if(source.type!=="moving"||!source.rideRopeId||!source.enabled)continue;
    const pose=runtime.objectAt(source);
    if(!pose.ride)continue;
    carriers.push({source,pose});
    editorPaintOpacity(ctx,opacity(source),()=>editorDrawRide(ctx,pose,false));
  }
  const goal={...runtime.level.goal,id:"goal"},start={...runtime.level.start,id:"start"};
  editorPaintOpacity(ctx,opacity(goal),()=>{
    visual(goal,goal,null,"goal");
    drawEditorGoal(ctx,goal,runtime.goalOpening?Math.min(1,runtime.goalOpening.age/runtime.goalOpening.duration):0);
    visual(goal,goal,null,"goal","surface");
  });
  if(start.wandHidden===true||Number.isFinite(start.opacity))editorPaintOpacity(ctx,opacity(start),()=>{
    const {path}=propBrush(ctx);
    path([[start.x-9,start.y],[start.x-9,start.y-39],[start.x+15,start.y-33],[start.x-9,start.y-25]],"#ffe1a3",2);
  });
  const actorBegan=perf?.stamp();
  const echo=editorVisibleCompanion(runtime);
  if(echo) {
    ctx.save();ctx.translate(echo.x,echo.y);ctx.scale(runtime.level.start.w/40,runtime.level.start.h/80);ctx.translate(-echo.x,-echo.y);
    if(typeof EditorPuppetV82!=="undefined"){
      ctx.translate(0,(echo.renderY??echo.y)-echo.y);
      const recorded=echo.visual&&!editorCompanionParked(runtime)&&(runtime.level.companionMode!=="switch"||runtime.level.shadowFollow&&runtime.controlled===0)?echo.visual:null;
      const replay=recorded?{...echo,...recorded}:echo;
      const replayMotion=recorded?.puppetMotion??echo.motion;
      EditorPuppetV82.drawLive(ctx,{time:recorded?echo.time:runtime.time,level:runtime.level,states:runtime.states,objectAt:object=>runtime.objectAt(object),action:recorded?.action},replay,{motion:replayMotion,actionPose:recorded?.puppetFlinch?{motion:replayMotion}:echo.pose,stateKey:editorCompanionParked(runtime)?runtime.actors[1-runtime.controlled]:runtime,recordedPose:recorded?.puppetPose},!(runtime.level.companionMode==="switch"&&runtime.controlled===1));
    }else if(echo.motion==="groundSlide")drawEditorGroundSlide(ctx,echo,outfit,!(runtime.level.companionMode==="switch"&&runtime.controlled===1),echo.pose);
    else if(echo.crouch)drawCrawlingAvatar(ctx,echo.x,echo.renderY??echo.y,echo.facing,echo.direction?echo.walkPhase||0:0,1.9,outfit,!(runtime.level.companionMode==="switch"&&runtime.controlled===1),echo.crawlTerrain);
    else if(runtime.level.companionMode==="switch"&&runtime.controlled===1)drawAvatar(ctx,echo.x,echo.renderY??echo.y,echo.pose?.plug?echo.facing:0,echo.climbing?echo.climbStride:0,1.9,outfit,echo.climbing?"climb":echo.pose);
    else drawShadowAvatar(ctx,echo.x,echo.renderY??echo.y,echo.pose?.reach?echo.facing:echo.direction||!echo.grounded?echo.facing:0,echo.climbing?echo.climbStride:echo.grounded&&echo.motion!=="slide"?Math.sin(echo.walkPhase||0)*4:0,1.9,echo.climbing?"climb":echo.pose);ctx.restore();
  }
  const a=runtime.actor;
  const {burnAge,flinch,water,contact,motion,puppetPose}=editorPuppetFrame(runtime,a);
  const accessAge=runtime.time-(runtime.accessFeedback?.start??-100);
  const headShake=accessAge>=0&&accessAge<.8?Math.sin(accessAge*23)*(1-accessAge/.8):0;
  const actionPose=flinch?{motion}:{...runtime.currentPose(),motion,headShake,phase:water?runtime.time*9:a.walkPhase||0};
  if(actionPose.tool&&runtime.action?.toolId){
    actionPose.toolArtwork=runtime.level.objects.find(o=>o.id===runtime.action.toolId)?.workshop;
  }
  const death=runtime.elementDeath??runtime.elementDeathScene;
  if(death&&(editorDeathVisualAge(death)<.95||runtime.lost)){
    drawEditorDeath(ctx,death,outfit,runtime.level.start);
    if(perf)perf.count("worldActors",perf.stamp()-actorBegan);
    drawForeground();
    return;
  }
  if(death?.visualDuration&&!runtime.lost&&death.age>=death.visualDuration&&typeof EditorPuppetV82!=="undefined"&&
     EditorPuppetV82.deathRuntimePaint(ctx,"respawn",editorClamp((death.age-death.visualDuration)/.95,0,1),a.x,a.renderY??a.y,runtime.level.start,a.facing)){
    if(perf)perf.count("worldActors",perf.stamp()-actorBegan);
    drawForeground();return;
  }
  const launchAge=runtime.time-(a.springAt??-100);
  if(!a.grounded&&launchAge<.28){
    const {path}=propBrush(ctx);
    for(let i=0;i<3;i++){
      const offset=(i-1)*11;
      path([[a.x+offset,a.y-7],[a.x+offset-a.vx*.028,a.y+11+i*3]],"#e2b9f4",2);
    }
  }
  ctx.save();
  ctx.translate(a.x,a.y);ctx.scale(runtime.level.start.w/40,runtime.level.start.h/80);ctx.translate(-a.x,-a.y);
  ctx.translate(0,(a.renderY??a.y)-a.y);
  const portalAge=runtime.time-(a.portalAt??-100);
  if(!quietEffects&&portalAge>=0&&portalAge<a.portalDuration){
    const progress=editorClamp(portalAge/(a.portalDuration*.55),0,1),reveal=1-progress;
    ctx.globalAlpha*=.25+.75*progress;
    ctx.translate(a.x-(a.portalVx||0)*.05*reveal,a.y-(a.portalVy||0)*.08*reveal);
    ctx.scale(1-.24*reveal,1-.28*reveal);ctx.translate(-a.x,-a.y);
  }
  if(runtime.level.shadow&&runtime.level.companionMode==="switch"){
    const {path}=propBrush(ctx);
    const age=runtime.time-runtime.switchedAt,radius=19+Math.max(0,1-age/.35)*8;
    const ring=Array.from({length:25},(_,i)=>[a.x+Math.cos(i*Math.PI/12)*radius,a.y+Math.sin(i*Math.PI/12)*5]);
    path(ring,runtime.controlled===1?"#d89cff":"#ffe1a3",2);
  }
  const impact=runtime.time-(a.landedAt??-100);
  if(a.grounded&&impact<.23){
    const {disk}=propBrush(ctx),phase=impact/.23;
    ctx.save();ctx.globalAlpha*=1-phase;
    for(const direction of [-1,1])for(let i=0;i<3;i++){
      disk(a.x+direction*(13+i*5+phase*14),a.y-2-i-phase*5,2.4-i*.4,"#e7d2ef");
    }
    ctx.restore();
    if(!(typeof EditorPuppetV82!=="undefined"&&EditorPuppetV82.ready())){ctx.translate(a.x,a.y);ctx.scale(1+.1*(1-phase),1-.12*(1-phase));ctx.translate(-a.x,-a.y);}
  }
  if(flinch)drawEditorLavaFlinch(ctx,a,burnAge);
  else if(water&&!a.grounded){
    const {disk}=propBrush(ctx);
    const phase=runtime.time*1.35%1;
    ctx.save();ctx.globalAlpha*=1-phase;
    disk(a.x+6+a.facing*6,a.y-48-phase*20,2+phase,"#b8eeff");
    ctx.restore();
  }else if(contact&&a.crouch){
    const {path}=propBrush(ctx);
    path([[a.x-21,a.y],[a.x-10,a.y-3],[a.x+12,a.y-2],[a.x+21,a.y]],contact==="slime"?"#8bd368":"#69894f",3);
  }
  if(a.roleHidden)ctx.globalAlpha*=.15;
  if(a.motion==="slide"&&!(typeof EditorPuppetV82!=="undefined"&&EditorPuppetV82.ready())) {ctx.translate(a.x,a.y);ctx.rotate(a.facing*.13);ctx.translate(-a.x,-a.y);}

  if(typeof EditorPuppetV82!=="undefined"){EditorPuppetV82.drawLive(ctx,runtime,a,{motion,actionPose,flinch,contact,water,recordedPose:puppetPose},runtime.level.companionMode==="switch"&&runtime.controlled===1)}
  else if(motion==="swim"&&runtime.controlled===0&&!a.ropeClimb)drawEditorSwimmer(ctx,a,outfit,actionPose.phase);
  else if(a.groundSlide&&a.motion==="groundSlide"&&!flinch){
    const timeLeft=a.groundSlide.until-runtime.time;
    const slideAmount=editorClamp(Math.min(timeLeft/.11,(editorGroundSlideDuration-timeLeft)/.08),0,1);
    drawEditorGroundSlide(ctx,a,outfit,runtime.level.companionMode==="switch"&&runtime.controlled===1,{...actionPose,slideAmount},a.y);
  }
  else if(a.crouch&&!flinch)drawCrawlingAvatar(ctx,a.x,a.y,a.facing,Math.abs(a.vx||0)>1?a.walkPhase||0:0,1.9,outfit,runtime.level.companionMode==="switch"&&runtime.controlled===1,a.crawlTerrain);
  else if(runtime.level.companionMode==="switch"&&runtime.controlled===1)drawShadowAvatar(ctx,a.x,a.y,actionPose?.reach||Math.abs(a.vx||0)>1?a.facing:0,a.climbing?a.climbStride:a.grounded?Math.sin(a.walkPhase||0)*4:0,1.9,a.climbing?"climb":actionPose||{motion:a.motion});
  else drawAvatar(ctx,a.x,a.y,actionPose?.reach||Math.abs(a.vx||0)>1||!a.grounded?a.facing:0,
    a.climbing?a.climbStride:a.grounded&&a.motion!=="slide"?Math.sin(a.walkPhase||0)*(a.motion==="sink"?2:4):0,1.9,outfit,a.ropeClimb?{ropeClimb:a.ropeClimb}:a.climbing?"climb":actionPose||{motion:a.motion});
  ctx.restore();
  if(runtime.action?.kind==="wand"&&!actionPose.toolArt&&runtime.controlled===1&&actionPose.reach){
    const hand=editorCableHand(a,actionPose,runtime.level.start,true);
    ctx.save();ctx.translate(hand.x,hand.y);ctx.rotate(actionPose.toolAngle);
    drawEditorWand(ctx,-9,-18,18,22,runtime.time);ctx.restore();
  }
  drawEditorSnowCover(ctx,runtime,outfit);
  if(!quietEffects&&motion==="sink"&&!a.crouch&&Math.abs(a.vx||0)>1&&runtime.surface?.behavior==="snow"){
    const sy=runtime.level.start.h/80,sx=runtime.level.start.w/40;
    const depth=Math.min(26*sy,runtime.states.get(runtime.surface.id)?.sink||0);
    const {disk}=propBrush(ctx);
    ctx.save();
    const opacity=ctx.globalAlpha;
    for(let j=0;j<7;j++){
      const t=((a.walkPhase||0)/Math.PI+j*.163)%1;
      const x=a.x-(a.facing||1)*(4+t*(10+j))*sx;
      const y=(a.renderY??a.y)-depth-(3+j)*sy*Math.sin(t*Math.PI);
      ctx.globalAlpha=opacity*(1-t);disk(x,y,(1+j%3*.48)*sy,"#f7fdff");
    }
    ctx.restore();
  }
  drawEditorBreath(ctx,a,runtime);
  if(perf)perf.count("worldActors",perf.stamp()-actorBegan);
  drawForeground();
  drawEditorWandWave(ctx,runtime);
  for(const item of runtime.level.objects){
    const state=runtime.states.get(item.id);
    if(!item.enabled||state?.collectedAt!=null||!editorRevealing(state,runtime.time)||runtime.time<state.revealAt)continue;
    editorPaintOpacity(ctx,opacity(item),()=>drawEditorRewardReveal(ctx,{...runtime.objectAt(item),opacity:100},
      runtime.time-state.revealAt,runtime.level.setting));
  }
}
// Only the inner door leaf moves; the painted stone/wood/metal frame stays fixed.
function drawSeasonalGoal(ctx,goal,style,progress){
  const image=editorPaintedGoalImage(goal);
  if(!image?.naturalWidth)return;
  const iw=image.naturalWidth,ih=image.naturalHeight,scale=Math.min(goal.w/iw,goal.h/ih);
  const w=iw*scale,h=ih*scale,x=goal.x-w/2,y=goal.y-h;
  ctx.save();
  ctx.drawImage(image,x,y,w,h);
  const p=Math.max(0,Math.min(1,progress||0));
  if(!p){ctx.restore();return;}
  const t=p*p*(3-2*p);
  const aperture=editorGoalApertures[style.id]||editorGoalApertures[style.type];
  const [l,top,r,bottom,arch]=aperture,ax=x+l*w,ay=y+top*h,aw=(r-l)*w,ah=(bottom-top)*h;
  ctx.beginPath();
  if(arch){
    ctx.moveTo(ax,ay+ah);ctx.lineTo(ax,ay+ah*arch);
    ctx.bezierCurveTo(ax,ay+ah*arch*.18,ax+aw*.16,ay,ax+aw*.5,ay);
    ctx.bezierCurveTo(ax+aw*.84,ay,ax+aw,ay+ah*arch*.18,ax+aw,ay+ah*arch);
    ctx.lineTo(ax+aw,ay+ah);ctx.closePath();
  }else ctx.rect(ax,ay,aw,ah);
  ctx.clip();
  const shade=ctx.createLinearGradient(0,ay,0,ay+ah);
  shade.addColorStop(0,"#202a34");shade.addColorStop(.7,"#303a3e");shade.addColorStop(1,"#70716a");
  ctx.fillStyle=shade;ctx.fillRect(ax,ay,aw,ah);
  const leaf=(f,size,dx,dy,dw=aw*size,dh=ah)=>{if(dw>0&&dh>0)ctx.drawImage(image,(l+(r-l)*f)*iw,top*ih,(r-l)*size*iw,(bottom-top)*ih,dx,dy,dw,dh);};
  if(style.animation==="split"){
    leaf(0,.5,ax-aw*.5*t,ay);leaf(.5,.5,ax+aw*.5*(1+t),ay);
  }else if(style.animation==="slide"){
    leaf(0,.5,ax-aw*.5*t,ay);leaf(.5,.5,ax+aw*.5*(1+t),ay);
  }else if(style.animation==="lift"){
    leaf(0,1,ax,ay-ah*t);
  }else if(style.animation==="swing"){
    leaf(0,1,ax,ay,aw*Math.max(.045,Math.cos(t*Math.PI/2)),ah);
  }
  ctx.restore();
}
const editorGoalApertures={
  cottage:[.19,.17,.81,.97,.22],double:[.19,.18,.81,.96,.20],
  elevator:[.20,.17,.80,.96,0],grille:[.20,.18,.80,.96,.23],
  technical:[.20,.16,.80,.96,0],fairy:[.20,.17,.80,.96,.24],
  "winter-cottage":[.17,.16,.83,.98,.20],
  "winter-double":[.18,.19,.82,.96,.19],
  "winter-grille":[.23,.20,.77,.94,.24],
  "autumn-grille":[.21,.17,.79,.92,.19],
  "autumn-fairy":[.18,.19,.82,.96,.24],
  "spring-double":[.18,.18,.82,.96,.22],
  "summer-cottage":[.19,.17,.81,.98,.23]
};
function drawEditorGoal(ctx,goal,progress=0) {
  const seasonal=editorSeasonalGoal(goal.goalStyle);
  if(seasonal){drawSeasonalGoal(ctx,goal,seasonal,progress);return;}
  ctx.save();ctx.translate(goal.x,goal.y);ctx.scale((goal.w||60)/60,(goal.h||100)/100);
  if(goal.goalStyle&&goal.goalStyle!=="outline"){
    const image=editorPaintedGoalImage(goal);
    if(image?.naturalWidth){
      const scale=Math.min(60/image.naturalWidth,100/image.naturalHeight);
      const w=image.naturalWidth*scale,h=image.naturalHeight*scale;
      ctx.drawImage(image,-w/2,-h,w,h);ctx.restore();return;
    }
    drawEditorStyledGoalArt(ctx,goal.goalStyle);
    ctx.restore();
    return;
  }
  ctx.translate(-goal.x,-goal.y);
  const {box,path,glow}=propBrush(ctx);
  glow(goal.x,goal.y-45,56,"#fbd28737");
  const paint=ctx.createLinearGradient(0,goal.y-90,0,goal.y);
  paint.addColorStop(0,"#ffd78b10");paint.addColorStop(1,"#ffd78b55");
  box(goal.x-23,goal.y-90,46,90,paint);
  path([[goal.x-25,goal.y],[goal.x-25,goal.y-92],[goal.x+25,goal.y-92],[goal.x+25,goal.y]],"#ffdc8d",4);
  ctx.restore();
}
function editorDebrisDuration(o){
  return Math.max(Number(o.animation)||0,editorWoodMaterials.has(o.material)?1.25:1);
}

function drawEditorDebris(ctx,o,age,duration){
  const t=editorClamp(age/Math.max(.15,duration),0,1);
  if(t>=1)return;
  if(o.caseArt||o.doorArt){
    const img=rewardView(o);
    if(img.complete){
      ctx.save();ctx.translate(o.x+o.w/2,o.y+o.h/2);ctx.rotate(o.angle*Math.PI/180);
      ctx.scale(o.flipX?-1:1,o.flipY?-1:1);ctx.globalAlpha*=1-t*t;
      for(let j=0;j<3;j++)for(let i=0;i<4;i++){
        const w=o.w/4,h=o.h/3,a=img.width/4,b=img.height/3;
        ctx.save();ctx.translate((i-1.5)*w*(1+1.6*t),(j-1)*h+o.h*t*(2*t-1-.35*Math.sin(3*i+j)));
        ctx.rotate((i+j)%2?t*4:-t*5);ctx.drawImage(img,i*a,j*b,a,b,-w/2,-h/2,w,h);ctx.restore();
      }
      ctx.restore();return;
    }
  }
  const {path,disk}=propBrush(ctx);
  const material=editorRenderMaterial(o);
  const palette=(o.type==="crate"&&(editorAtlasMaterials[o.propMaterial]||editorMaterials[o.theme]))||
    (o.type==="crumble"&&editorMaterialPalette(ctx,material))||editorMaterials[material]||editorMaterials.stone;
  const ice=o.behavior==="ice",crystal=o.material==="crystal",wood=editorWoodMaterials.has(o.material);
  const tint=crystal?"#e2baff":ice?"#b5efff":wood&&o.type!=="crate"?"#d3a776":palette.light;
  const alpha=ctx.globalAlpha*editorMotionOpacity(o)/100;
  const fade=alpha*(1-Math.pow(t,3));
  const center=editorWorldPoint(o,o.w/2,o.h/2);
  ctx.save();
  if(t<.35){
    ctx.globalAlpha=alpha*(1-t/.35)*.75;
    ctx.strokeStyle=tint;ctx.lineWidth=2;
    ctx.beginPath();ctx.ellipse(center.x,center.y,o.w*.35+t*110,o.h*.35+t*85,0,0,Math.PI*2);ctx.stroke();
  }
  for(let i=0;i<24;i++){
    const angle=i*2.39996,reach=(12+i%5*7)*t;
    const x=center.x+Math.cos(angle)*(o.w*.24+reach);
    const y=center.y+Math.sin(angle)*(o.h*.24+reach)-t*18+t*t*55;
    ctx.globalAlpha=fade*((ice||crystal) ? .8 : .26);
    disk(x,y,ice||crystal?1.4+i%3*.6:2+t*(wood?3:7),tint);
    if((ice||crystal)&&i%3===0)path([[x-4,y],[x+4,y],[x,y+4],[x,y-4]],"#f2fcff",1);
  }
  for(let i=0;i<15;i++){
    const column=i%5,row=Math.floor(i/5);
    const p=editorWorldPoint(o,(column+.5)*o.w/5,(row+.5)*o.h/3);
    if(!editorPointInBlock(p,o))continue;
    const size=editorClamp(o.w/11,4,16)*(0.65+i%4*.18);
    ctx.save();ctx.globalAlpha=fade;
    ctx.translate(p.x+(column-2)*t*(35+i%3*6),p.y-t*(55+i%4*16)+t*t*(wood?140:175));
    ctx.rotate((o.angle||0)*Math.PI/180+(i%2?1:-1)*t*(1+i%4));
    if(crystal){
      path([[0,-size*1.35],[size*.6,0],[0,size],[-size*.6,0]],palette.base);
      path([[0,-size*1.35],[0,size],[-size*.6,0]],tint);
    }else if(ice){
      path([[-size,-size*.3],[size*.3,-size],[size*.8,size*.6],[-size*.25,size*.35]],i%2?tint:palette.base);
      path([[-size,-size*.3],[size*.3,-size],[-size*.25,size*.35]],"#e9fcff");
    }else if(wood){
      path([[-size*1.35,-3],[size,-4],[size*1.45,0],[size*.8,4],[-size,3]],i%2?palette.base:tint);
      path([[-size,0],[size,0]],palette.line,1);
    }else{
      path([[-size,-1],[-size*.5,-size*.7],[size*.4,-size*.85],[size,size*.15],[size*.3,size*.7],[-size*.7,size*.5]],palette.base);
      path([[-size,-1],[-size*.5,-size*.7],[size*.4,-size*.85],[size*.6,-size*.25]],tint);
    }
    ctx.restore();
  }
  ctx.restore();
}

// Editor-only playback: uses the game's device state machine without moving the editor camera or changing map data.
class EditorAnimationPreview extends EditorLevelRuntime {
  constructor(level){
    super(level);
    this.testInvulnerable=true;this.overrides=new Map();this.demoId=null;this.demoStart=0;this.demoRewardIds=new Set();
  }
  sync(level){
    const previous=new Map([...this.level.blocks,...this.level.objects].map(o=>[o.id,o]));
    this.level={...level,blocks:level.blocks.map(o=>editorStyledObject(o,level)),objects:level.objects.map(o=>editorStyledObject(o,level))};
    this.level.objects=this.level.objects.map(o=>pipeKind(o)||pipeFeed(o)?{...o}:o);
    recoverPipeJoints(this.level);
    const ids=new Set();
    for(const o of [...this.level.blocks,...this.level.objects]){
      const old=previous.get(o.id),state=this.states.get(o.id);
      if(old&&state&&editorHasRoute(o)){
        const leg=p=>Math.max(1,Math.hypot(p.travelX,p.travelY))/Math.max(1,p.speed)+p.pause;
        if(old.speed!==o.speed||old.pause!==o.pause||old.travelX!==o.travelX||old.travelY!==o.travelY)state.motion=state.motion/leg(old)*leg(o);
      }
      ids.add(o.id);if(!this.states.has(o.id))this.states.set(o.id,{value:0,pressed:false,toggled:false,brokenAt:null,usedAt:-100,motion:0,collectedAt:null,active:false,sink:0,hits:0,hitAt:-100,breakDelay:null});
    }
    for(const id of this.states.keys())if(!ids.has(id)){this.states.delete(id);this.overrides.delete(id);}
    this.enemies=this.level.objects.filter(o=>o.enabled&&editorEnemyKinds[o.type]);
    for(const o of this.enemies){
      const state=this.states.get(o.id),old=previous.get(o.id);
      if(!state.enemy||old?.type!==o.type||old.x!==o.x||old.y!==o.y||old.w!==o.w||old.h!==o.h||
         old.enemyDirection!==o.enemyDirection||old.enemyPatrol!==o.enemyPatrol)state.enemy=editorEnemyState(o);
    }
  }
  demonstrate(id){
    this.demoId=id;this.demoStart=this.time;this.demoRuntime=null;this.demoSignature=null;this.demoRewardIds.clear();
    const fresh=new EditorLevelRuntime(this.level).states.get(id);
    if(fresh)this.states.set(id,fresh);
    this.overrides.delete(id);
  }
  prepareDemo(o){
    const rewards=editorIsContainer(o)?this.level.objects.filter(item=>item.enabled&&editorCollectors.has(item.type)&&
      (item.containerId===o.id||editorCoverContains(o,editorWorldPoint(item,item.w/2,item.h/2))&&
        editorItemCover(this.level,item)?.id===o.id)):[];
    const tools=editorBreakInputs(o).map(method=>editorBreakToolOption(this.level,method)).filter(Boolean);
    const exactTools=tools.flatMap(({item})=>item&&!rewards.some(reward=>reward.id===item.id)?[item]:[]);
    const signature=JSON.stringify([o,rewards,exactTools]);
    const length=o.type==="tree"?o.durability*.34+o.animation+1.4:4;
    if(this.demoSignature===signature&&this.demoRuntime){
      const lastReveal=Math.max(0,...rewards.map(item=>this.demoRuntime.states.get(item.id)?.revealUntil??0));
      const keepRewardOnScreen=lastReveal>0&&this.demoRuntime.time<lastReveal+1.2;
      if(keepRewardOnScreen||this.time-this.demoStarted<length&&
        this.demoRuntime.actor.x<o.x+o.w+20&&this.demoRuntime.actor.y<o.y+o.h+150)return;
    }
    this.demoSignature=signature;this.demoStarted=this.time;
    this.demoRewardIds=new Set(rewards.map(item=>item.id));
    const floor={...editorObjectDefaults(editorCatalog[0]),id:"preview-floor",x:Math.max(0,o.x-100),y:o.y+o.h,w:o.w+200,h:100};
    const start={x:o.type==="tree"?Math.max(20,o.x+o.w/2-editorTreeTrunk(o).w/2-26):o.x+(o.type==="block"?Math.min(20,o.w/2):o.w/2),
      y:["ladder","tree"].includes(o.type)?o.y+o.h:o.y,w:this.level.start.w,h:this.level.start.h};
    const tested={...o,operator:"both"};
    const blocks=o.type==="block"?(rewards.length?[tested,floor]:[tested]):[floor];
    const objects=o.type==="block"?[...rewards,...exactTools]:[tested,...rewards,...exactTools];
    this.demoRuntime=new EditorLevelRuntime({...this.level,width:Math.max(this.level.width,o.x+o.w+500),
      height:Math.max(this.level.height,o.y+o.h+500),start,goal:{x:1e6,y:1e6,w:60,h:100},
      shadow:false,companionMode:"replay",groups:[],blocks,objects});
    for(const {type,item} of tools){
      this.demoRuntime.tools.add(type);
      if(item){
        this.demoRuntime.collected.add(item.id);
        const state=this.demoRuntime.states.get(item.id);
        if(state)state.collectedAt=0;
      }
    }
  }
  drawDemoRewards(ctx){
    const r=this.demoRuntime;
    if(!r)return;
    for(const source of r.level.objects){
      if(!this.demoRewardIds.has(source.id))continue;
      const state=r.states.get(source.id);
      if(!state?.released||r.time<state.revealAt)continue;
      const item=r.objectAt(source);
      if(editorRevealing(state,r.time))drawEditorRewardReveal(ctx,item,r.time-state.revealAt,r.level.setting);
      else drawEditorProp(ctx,item,null,r.time,r.level.setting,true);
    }
  }
  drawDemo(ctx,outfit){
    if(!this.demoRuntime)return;
    const r=this.demoRuntime,a=r.actor;
    ctx.save();ctx.translate(a.x,a.renderY??a.y);ctx.scale(r.level.start.w/40,r.level.start.h/80);
    if(a.motion==="slide")ctx.rotate(a.facing*.13);
    if(typeof EditorPuppetV82!=="undefined"){ctx.translate(-a.x,-a.y);EditorPuppetV82.drawLive(ctx,r,a,{motion:a.motion,actionPose:r.currentPose()});}
    else drawAvatar(ctx,0,0,r.action||a.vx?a.facing:0,a.climbing?a.climbStride:a.grounded?Math.sin(a.walkPhase||0)*4:0,1.9,outfit,a.climbing?"climb":{...r.currentPose(),motion:a.motion});ctx.restore();drawEditorSnowCover(ctx,r);
  }
  advance(dt,selectedId){
    this.time+=dt;
    const age=this.time-this.demoStart;
    const phase=age%3,contact=phase>.35&&phase<1.65;
    const demo=[...this.level.blocks,...this.level.objects].find(o=>o.id===this.demoId);
    const demoLink=demo?.mode==="signal"?editorControlLinks(demo).find(link=>!this.overrides.has(link.id)):null;
    const selected=this.level.objects.find(o=>o.id===selectedId&&o.enabled&&o.mode==="signal");
    const selectedLink=selected&&editorControlLinks(selected).find(link=>link.action!=="off"&&!this.overrides.has(link.id));
    this.signals=new Map();
    for(const o of this.level.objects)if(editorControllers.has(o.type)){
      const state=this.states.get(o.id),active=o.enabled&&(this.overrides.has(o.id)?this.overrides.get(o.id):((this.demoId===o.id||demoLink?.id===o.id)&&contact||selectedLink?.id===o.id));
      if(o.controlArt&&!!active!==!!state.pressed)state.controlAt=state.leftAt=state.rightAt=this.time;
      if(active&&!state.pressed)state.usedAt=this.time;
      state.pressed=active;state.toggled=active;this.signals.set(o.id,active);
    }
    wireTargets(this,this.signals);
    if(demo?.enabled&&demo.type==="portal"){
      const pulse=this.time-age%2;
      this.states.get(demo.id).portalPulseAt=pulse;
      const target=this.states.get(demo.portalTarget);
      if(target&&demo.portalTarget!==demo.id)target.portalPulseAt=pulse;
    }
    if(demo?.enabled&&editorFireStyle(demo)){
      const state=this.states.get(demo.id),cycle=Math.floor(age/4.5),phase=age%4.5;
      if(state.fireDemoCycle!==cycle){
        Object.assign(state,{fireLit:true,fireExtinguishedAt:null,fireDemoCycle:cycle});
      }
      if(phase>=1.15)this.extinguishFire(demo,state);
    }
    this.advanceMechanisms(dt,demo?{id:demo.id,age,contact}:null);
    this.advanceWater(dt);
    advanceEditorMachines(this,dt,demo?{id:demo.id,age,contact}:null);
    if(dt>0){
      advanceEditorEnemies(this,dt);
      // Off-platform patrols restart in preview so the animation stays inspectable.
      for(const o of this.enemies)if(this.states.get(o.id).enemy.deadAt!==null)
        this.states.get(o.id).enemy=editorEnemyState(o);
    }
    for(const o of [...this.level.blocks,...this.level.objects]){
      const state=this.states.get(o.id),demo=o.id===this.demoId;
      state.brokenAt=demo&&(o.behavior==="fragile"||o.type==="crumble")&&phase>.5?this.demoStart+Math.floor((this.time-this.demoStart)/3)*3+.5:null;
      if(demo&&o.type==="spring"&&contact&&phase<.8)state.usedAt=this.time;
      state.collectedAt=demo&&editorCollectors.has(o.type)&&phase>1?this.time-phase+1:null;
      if(o.type==="checkpoint")state.pressed=demo&&contact;
      if(o.behavior==="snow")state.sink=demo?Math.min(editorSnowDepth(o),Math.max(0,phase-.5)*o.sinkSpeed)*(phase<2?1:Math.max(0,3-phase)):0;
    }
    if(demo&&(["block","spring","ladder","tree"].includes(demo.type)||editorIsContainer(demo))){
      this.prepareDemo(demo);
      const age=this.time-this.demoStarted,r=this.demoRuntime,methods=editorBreakInputs(demo);
      const usesTool=methods.some(method=>editorBreakToolOption(this.level,method));
      r.step(dt,{left:false,right:demo.type==="block"&&!demo.breakable&&(demo.behavior!=="ice"||age<1),
        up:demo.type==="ladder",down:false,jumpPressed:methods.includes("jump")&&!usesTool&&r.actor.grounded,
        usePressed:usesTool&&!r.action,previewKeepRewards:true});
      const state=r.states.get(demo.id);
      // A stage-only trigger demonstrates containers whose normal release requires another object.
      if(demo.caseArt&&demo.type==="chest"&&age>.65&&!state.opened){
        Object.assign(state,{opened:true,usedAt:r.time});r.releaseContents(r.objectAt(demo));
      }
      const triggered=["crate","snowGlobe","crumble","dropChute"].includes(demo.type)||demo.breakOnSignal||methods.includes("throwStone")&&!usesTool&&!methods.includes("jump");
      if(demo.caseArt&&demo.breakable&&age>.55*(1+(state.hits||0))&&state.brokenAt===null)r.damageBlock(demo.id,"throw");
      if(triggered&&(!demo.caseArt||!methods.includes("throwStone"))&&age>=.7&&state.brokenAt===null&&!state.opened){
        const source=[...r.level.objects,...r.level.blocks].find(o=>o.id===demo.id);
        r.releaseContents(r.objectAt(source));
        if(demo.type==="dropChute")state.opened=true;
        else Object.assign(state,{brokenAt:r.time,breakDelay:0});
      }
      this.states.set(demo.id,{...state,brokenAt:state.brokenAt===null?null:state.brokenAt+this.demoStarted,
        usedAt:state.usedAt+this.demoStarted,hitAt:state.hitAt+this.demoStarted});
    }else{
      this.demoRuntime=null;
      this.demoRewardIds.clear();
    }
  }
  drawObject(ctx,source,effect,snowJoin){
    if(!this.states.has(source.id))return;
    if(source.id===this.demoId&&editorEnemyKinds[source.type]){
      const age=(this.time-this.demoStart)%5.2;
      const e=editorEnemyState(source);
      e.grounded=true;e.stride=age*8;
      if(age<1.15)e.x+=e.dir*Math.sin(age*Math.PI/1.15)*Math.min(32,source.enemyPatrol);
      else if(age<2.1){
        e.grounded=false;e.y-=Math.sin((age-1.15)/.95*Math.PI)*32;
      }else if(age<2.55){e.phase="windup";e.age=(age-2.1)*.84;}
      else if(age<3.8){
        e.age=age-2.55;
        if(source.type==="enemyEmber"){e.phase="fire";e.flame=source.enemyAttackRange;}
        if(source.type==="enemyThrower"){
          e.phase="throw";
          editorEnemyPart(ctx,"seed",e.x+e.dir*(source.w*.28+source.enemyAttackRange*e.age/.9),
            e.y-source.h*.5-Math.sin(Math.min(1,e.age/.9)*Math.PI)*38,16,16,e.age*8,.5,.5,false,"",editorHazardSkin(source,this.level.setting));
        }
        if(source.type==="enemyRoller"){e.phase="roll";e.x+=e.dir*e.age*Math.min(75,source.enemyAttackRange);}
        if(source.type==="enemySpring"){e.phase=e.age<.95?"leap":"impact";e.y-=Math.sin(Math.min(1,e.age/.95)*Math.PI)*54;e.impact=32;}
      }else e.deadAt=this.time-(age-3.8);
      const object={...source,x:e.x-source.w/2,y:e.y-source.h},state={enemy:e};
      if(e.deadAt===null)effect?.(object,state);
      drawEditorEnemy(ctx,{...source,hazardSkin:editorHazardSkin(source,this.level.setting)},state,this.time);
      if(e.deadAt===null)effect?.(object,state,"surface");
      return;
    }
    if(!editorLayerActive(this.level,source,this.states,this.time,{includeDebris:true}))return;
    const at=this.objectAt(source);
    const o=at.type==="lamp"&&typeof editorLampPose==="function"?editorLampPose(at,this):at;
    const base=this.states.get(source.id),override=this.lightingOverrides?.get(source.id);
    const state=override===undefined?base:{...base,value:Number(override)};
    effect?.(o,state);
    if(source.type==="block"||source.type==="crumble"||source.type==="snowGlobe"){
      drawEditorDestructible(ctx,o,this.level.blocks.filter(b=>editorLayerActive(this.level,b,this.states,this.time)&&b.id!==o.id),state,this.time,snowJoin);
    }else if(source.type==="crate"&&editorBlockGone(o,state,this.time)){
      drawEditorDebris(ctx,{...o,material:editorPropMaterial(o.type,o.propMaterial)||"wood"},
        this.time-state.brokenAt,editorDebrisDuration(o));
    }else drawEditorProp(ctx,o.toolArt&&source.id===this.demoId?{...o,toolDemoTime:this.time-this.demoStart}:o,state,this.time,this.level.setting,true);
    effect?.(o,state,"surface");
  }
}

function drawEditorMotionGuides(ctx,o,zoom,controllerLabel=()=>"") {
  const {path,disk}=propBrush(ctx);
  const startColor='#ffe0a0',endColor='#8be1d2';
  function label(text,x,y,color){ctx.font=(12/zoom)+'px system-ui';ctx.lineWidth=3/zoom;ctx.strokeStyle='#211c30';ctx.strokeText(text,x,y);ctx.fillStyle=color;ctx.fillText(text,x,y);}
  function outline(object,text,color){
    const polygons=editorBlockPolygons({...object,shape:'rect'}),points=polygons.flat(),left=Math.min(...points.map(p=>p[0])),top=Math.min(...points.map(p=>p[1]));
    ctx.save();ctx.setLineDash([6/zoom,4/zoom]);
    for(const polygon of polygons)path([...polygon,polygon[0]],color,1.5/zoom);
    ctx.restore();label(text,left,top-9/zoom,color);
  }
  ctx.save();
  if(editorHasRoute(o)){
    const points=editorRoutePoints(o,o.type==="boulder"&&o.boulderTerrain);
    const end=points.at(-1);
    const destination={...o,x:o.x+end.x,y:o.y+end.y};
    const a=editorWorldPoint(o,o.w/2,o.h/2),b=editorWorldPoint(destination,o.w/2,o.h/2);
    const gridMotion=editorShardFollowsGrid(o);
    const guide=gridMotion?[points[0],...points.slice(1).flatMap((point,i)=>editorGridLineLeg(points[i],point))]:points;
    const coordinates=route=>route.map(p=>[a.x+p.x,a.y+p.y]);
    path(coordinates(guide),endColor,1/zoom);
    if(o.routeMode==="loop"){
      const closing=gridMotion?[end,...editorGridLineLeg(end,points[0])]:[end,points[0]];
      ctx.setLineDash([5/zoom,4/zoom]);path(coordinates(closing),endColor,1/zoom);ctx.setLineDash([]);
    }
    points.slice(1,-1).forEach((p,i)=>{
      disk(a.x+p.x,a.y+p.y,5/zoom,endColor);
      label(String(i+1),a.x+p.x+7/zoom,a.y+p.y-7/zoom,endColor);
    });
    outline(o,'Start',startColor);outline(destination,'Konec',endColor);
    disk(a.x,a.y,3/zoom,startColor);disk(b.x,b.y,5/zoom,endColor);
    if(o.mode==="signal")for(const link of editorControlLinks(o)){
      if(!link.customRoute||link.action==="off")continue;
      const name=controllerLabel(link.id);
      if(!name)continue;
      const route=editorRoutePoints(link,o.type==="boulder"&&o.boulderTerrain);
      const finish=route.at(-1);
      const guide=link.routeMode==="loop"?[...route,route[0]]:route;
      path(guide.map(point=>[a.x+point.x,a.y+point.y]),'#e4b7f4',1/zoom);
      outline({...o,x:o.x+finish.x,y:o.y+finish.y},name,'#e4b7f4');
    }
    // The full outlines show the physical edges; the dots only mark centers.
  }else if(o.type==="waterHose"){
    const jet=editorWaterJet(o,o);
    const points=o.sprayRoute?.length?o.sprayRoute.map(({x,y})=>editorWorldPoint(o,o.w+x,o.h/2+y)):[jet(1)];
    const guide=o.sprayRoute?.length?[jet(0),...points]:Array.from({length:25},(_,i)=>jet(i/24));
    ctx.setLineDash([6/zoom,4/zoom]);
    path(guide.map(p=>[p.x,p.y]),endColor,2/zoom);
    ctx.setLineDash([]);
    points.forEach((p,i)=>{
      disk(p.x,p.y,5/zoom,endColor);
      label(i===points.length-1?"Dostřik trysky":String(i+1),p.x+8/zoom,p.y-9/zoom,endColor);
    });
  }else if(o.type==="planter"){
    const route=editorPlantRoute(o);
    ctx.setLineDash([6/zoom,4/zoom]);
    path(route.points.map(p=>[p.x,p.y]),endColor,2/zoom);
    ctx.setLineDash([]);
    disk(route.root.x,route.root.y,3/zoom,startColor);
    route.points.slice(1).forEach((p,i)=>{
      disk(p.x,p.y,5/zoom,endColor);
      label(i===route.points.length-2?"Konec růstu":String(i+1),p.x+8/zoom,p.y-9/zoom,endColor);
    });
  }else if(o.type==="spring"){
    const deck=editorSurfaceHostGeometry(o);
    const origin=editorWorldPoint(deck,deck.w/2,0);
    const tiles=editorSpringJumpTiles(o.power);
    const top=origin.y-tiles*editorMapGridSize;
    ctx.setLineDash([5/zoom,4/zoom]);
    path([[origin.x,origin.y],[origin.x,top]],endColor,1/zoom);
    path([[origin.x-20/zoom,top],[origin.x+20/zoom,top]],endColor,1.5/zoom);
    ctx.setLineDash([]);
    label("Odraz · "+tiles.toLocaleString("cs-CZ",{maximumFractionDigits:1})+" polí",origin.x+24/zoom,top,endColor);
  }else if(o.type==='rotating'){
    for(const direction of [-1,1])outline({...o,angle:(o.angle||0)+direction*o.swing},
      direction<0?"Levý náklon":"Pravý náklon",endColor);
  }else if(o.type==='dropBlock'){
    outline(o,"Horní poloha",startColor);
    outline({...o,y:o.y+o.travelY},"Dolní poloha",endColor);
    path([[o.x+o.w/2,o.y+o.h/2],[o.x+o.w/2,o.y+o.h/2+o.travelY]],endColor,1/zoom);
  }else if(o.type==='bridge'){
    outline(o,'Plně vysunutý most',endColor);
    const a=editorWorldPoint(o,0,0),b=editorWorldPoint(o,0,o.h);
    path([[a.x,a.y],[b.x,b.y]],startColor,3/zoom);label('Zasunutý',a.x,a.y-25/zoom,startColor);
  }else if(o.type==='weight'){
    const length=o.h-24,points=[];
    for(let i=0;i<=30;i++){
      const angle=(-o.swing+o.swing*2*i/30)*Math.PI/180;
      const point=editorWorldPoint(o,o.w/2+Math.sin(angle)*length,12+Math.cos(angle)*length);
      points.push([point.x,point.y]);
    }
    ctx.setLineDash([5/zoom,4/zoom]);path(points,endColor,1/zoom);ctx.setLineDash([]);
    for(const [index,angle] of [-o.swing,o.swing].entries()){
      const p=points[index?30:0];outline({x:p[0]-14,y:p[1]-11,w:28,h:22,angle:(o.angle||0)-angle},index?'Pravá mez':'Levá mez',index?endColor:startColor);
    }
  }
  ctx.restore();
}

function drawEditorSnowCover(ctx,runtime){
  if(runtime.surface?.behavior!=="snow"||runtime.surface.actorBehind===true)return;
  const o=runtime.surface,a=runtime.actor,state=runtime.states.get(o.id);
  if(!state?.sink)return;
  const scaleY=runtime.level.start.h/80,halfWidth=25*runtime.level.start.w/40;
  const feet=a.renderY??a.y;
  // Deep snow continues to slow the actor without obscuring the face or torso.
  const coverTop=feet-(a.crouch?10:26)*scaleY;
  ctx.save();ctx.beginPath();
  ctx.rect(a.x-halfWidth,coverTop,halfWidth*2,feet+20*scaleY-coverTop);ctx.clip();
  editorPaintOpacity(ctx,runtime.elementOpacity(o,editorGroupOpacities(runtime.level)),()=>{
    drawEditorBlock(ctx,{...o,opacity:100},[]);
  });
  ctx.restore();
}

function drawEditorWeightHitboxes(ctx,objects,states,actor,body,zoom){
  ctx.save();ctx.lineWidth=1.5/zoom;
  for(const o of objects)if(o.type==="weight"&&o.enabled){
    const polygon=editorWeightGeometry(o,states?.get(o.id)?.motion||0).head;
    ctx.beginPath();ctx.moveTo(...polygon[0]);for(const p of polygon.slice(1))ctx.lineTo(...p);ctx.closePath();
    ctx.fillStyle="#ff557733";ctx.strokeStyle="#ff7799";ctx.fill();ctx.stroke();
  }
  if(actor){ctx.strokeStyle="#8cf2b9";ctx.fillStyle="#8cf2b91a";const polygon=editorActorPolygon(actor,body);ctx.beginPath();ctx.moveTo(...polygon[0]);for(const p of polygon.slice(1))ctx.lineTo(...p);ctx.closePath();ctx.fill();ctx.stroke();}
  ctx.restore();
}

function drawEditorMaterialToolHead(ctx,type,material){
  const palette=editorMaterialPalette(ctx,material);
  if(type==="hammer"){
    drawEditorMaterialPanel(ctx,{shape:"rect"},material,-12,-29,24,11,2);
    return;
  }
  ctx.beginPath();
  if(type==="axe"){
    ctx.moveTo(0,-28);ctx.lineTo(12,-31);ctx.lineTo(17,-27);
    ctx.lineTo(14,-17);ctx.lineTo(1,-19);
  }else{
    ctx.moveTo(-14,-22);ctx.quadraticCurveTo(0,-40,16,-22);
    ctx.quadraticCurveTo(0,-29,-14,-22);
  }
  ctx.closePath();
  ctx.save();ctx.clip();
  ctx.fillStyle=palette.base;ctx.fillRect(-15,-35,33,19);
  editorFillAtlasMaterial(ctx,material,-15,-35,18,-16);
  ctx.strokeStyle=palette.light;ctx.lineWidth=2;ctx.stroke();
  ctx.restore();
}

function drawEditorWand(ctx,x,y,w,h,time=0){
  ctx.save();ctx.translate(x,y);ctx.scale(w/32,h/36);
  const {path,glow,disk}=propBrush(ctx);
  glow(24,9,13,"#bfa3ff70");
  path([[6,30],[22,13]],"#3a214f",6);
  path([[6,29],[22,12]],"#cd91eb",3.5);
  path([[9,25],[13,21]],"#fff2d6",2);
  path([[24,2],[26,7],[31,9],[26,11],[24,16],[22,11],[17,9],[22,7]],"#ffe6a1");
  disk(10,9,1.3+.45*Math.sin(time*5),"#dcbbff");
  disk(28,22,1.4,"#fff4d8");
  ctx.restore();
}

function drawEditorWandWave(ctx,runtime){
  const wave=runtime.wandWave;
  if(!wave)return;
  const phase=(runtime.time-wave.start)/.46;
  if(phase<0||phase>=1)return;
  const radius=Math.max(2,wave.range*(1-Math.pow(1-phase,2)));
  ctx.save();ctx.globalAlpha*=1-phase;
  const {disk}=propBrush(ctx);
  ctx.strokeStyle="#b8a2ff";ctx.lineWidth=4-2*phase;
  ctx.beginPath();ctx.arc(wave.x,wave.y,radius,0,Math.PI*2);ctx.stroke();
  for(let i=0;i<12;i++){
    const angle=i*Math.PI/6+phase*.18;
    disk(wave.x+Math.cos(angle)*radius,wave.y+Math.sin(angle)*radius,2,"#ffebae");
  }
  ctx.restore();
}

function drawEditorRewardReveal(ctx,item,age,setting){
  const type=editorRevealEffect(item),effect=editorRevealEffects[type];
  const p=editorClamp(age/effect.duration,0,1);
  const x=item.x+item.w/2,y=item.y+item.h/2;
  const jump=Math.sin(Math.PI*Math.pow(p,.74)),lift=effect.lift*jump;
  const yLift=y-lift,scale=1+.22*jump;
  const {disk,path,glow}=propBrush(ctx);
  ctx.save();
  if(p<1&&type!=="plain"){
    const magic=type==="magic",bounce=type==="bounce";
    const color=magic?"#d5a5ff":bounce?"#ead2a0":"#ffe096";
    ctx.globalAlpha*=Math.min(1,p*12)*(1-p);
    if(bounce){
      for(let i=0;i<8;i++){
        const d=(i-3.5)*(5+p*10),rise=Math.sin(i*2.7)*7+15*p;
        disk(x+d,y+item.h*.4-rise,2.1+3*p,i%2?"#a98161":"#e6c6a5");
      }
    }else{
      glow(x,yLift,42,magic?"#c890ff86":"#ffd0659c");
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4+(magic?p*6:0),r=(magic?15:11)+25*p;
        const px=x+Math.cos(a)*r,py=yLift+Math.sin(a)*r*(magic?.48:.82),size=3.1+(i%2)*2;
        if(magic&&i%2)disk(px,py,size*.64,color);
        else path([[px-size,py],[px-size*.26,py-size*.26],[px,py-size],[px+size*.26,py-size*.26],
          [px+size,py],[px+size*.26,py+size*.26],[px,py+size],[px-size*.26,py+size*.26]],i%2?"#fff6df":color);
      }
      if(magic){
        ctx.strokeStyle="#c1a0ff";ctx.lineWidth=1.5;
        ctx.beginPath();ctx.ellipse(x,yLift,26+p*12,8+p*3,-.25,p*4,p*4+Math.PI*1.52);ctx.stroke();
      }
    }
  }
  ctx.restore();
  ctx.save();
  ctx.globalAlpha*=.57+.43*Math.min(1,p*13);
  ctx.translate(x,yLift);ctx.scale(scale,scale);ctx.translate(-x,-y);
  drawEditorProp(ctx,item,null,age,setting,true);
  ctx.restore();
}

function drawEditorTree(ctx,o,state,time){
  const {box,disk,path}=propBrush(ctx);
  const age=time-(state.brokenAt??Infinity),duration=editorClamp(Number(o.animation)||.35,.15,3);
  const tree=editorTreeKind(o),thickness=o.w*tree.width;
  if(age>=0&&o.treeStump){
    const x=(o.w-thickness)/2,y=o.h-Math.min(18,o.h*.12),h=o.h-y;
    if(editorDrawPaintedProp(ctx,o,x,y,thickness,h,{fit:false,key:"tree-stump"})){}
    else if(o.propMaterial)drawEditorMaterialPanel(ctx,o,o.propMaterial,x,y,thickness,h,3);
    else box(x,y,thickness,h,tree.art==="outBirch"?"#d3c7ac":"#61402f",3);
    ctx.beginPath();ctx.ellipse(o.w/2,y,thickness*.5,h*.25,0,0,Math.PI*2);ctx.fillStyle="#e3b777";ctx.fill();
    ctx.beginPath();ctx.ellipse(o.w/2,y,thickness*.31,h*.13,0,0,Math.PI*2);ctx.strokeStyle="#a57148";ctx.stroke();
  }
  if(age<duration){
    ctx.save();
    if(age>=0){
      const progress=age/duration;
      ctx.translate(o.w*.5,o.h);ctx.rotate((state.fallDirection||1)*1.48*progress**2);ctx.translate(-o.w*.5,-o.h);
      ctx.globalAlpha*=Math.min(1,(1-progress)*5);
    }
    if(!editorDrawPaintedProp(ctx,o,0,0,o.w,o.h,{fit:false})){
      if(tree.color)drawEditorBotanicalArt(ctx,o,tree,time);
      else drawEditorOutdoorProp(ctx,{...o,type:tree.art,opacity:100},time,true);
    }
    ctx.restore();
  }
  const sinceCut=time-(state.hitAt??-Infinity);
  if(sinceCut>=0&&sinceCut<.28){
    const p=sinceCut/.28,cx=o.w/2,cy=o.h*.88;
    ctx.save();ctx.globalAlpha*=1-p;
    for(let i=0;i<8;i++){
      const side=i%2?1:-1,x=cx+side*(thickness*.24+i*5*p),y=cy-(10+i*3)*p+13*p*p;
      path([[x-3,y],[x+2,y-2],[x+4,y+1],[x,y+3]],i%3?"#dcb26e":"#a8703f");
    }
    disk(cx,cy,1.8,"#ffe0a2");
    ctx.restore();
  }
}

function drawEditorChainsaw(ctx,x,y,w,h,material,chainTime){
  const scale=Math.min(w/66,h/34),{box,path,disk}=propBrush(ctx);
  ctx.save();ctx.translate(x+w/2-33*scale,y+h/2-17*scale);ctx.scale(scale,scale);
  const selected=editorPropMaterial("chainsaw",material);
  box(24,12,40,13,"#26303b",6);
  if(selected)drawEditorMaterialPanel(ctx,{w:40,h:8},selected,25,14,36,8,4);
  else box(25,14,36,8,"#a4b5c3",4);
  path([[30,17],[54,17]],"#e1ebee",1);
  const radius=5.5,length=29,halfArc=Math.PI*radius,loop=2*(length+halfArc);
  for(let i=0;i<18;i++){
    let d=(i*loop/18+chainTime*82)%loop,tx,ty,angle;
    if(d<length){tx=29+d;ty=12.5;angle=0;}
    else if((d-=length)<halfArc){angle=d/radius;tx=58+Math.sin(angle)*radius;ty=18-Math.cos(angle)*radius;}
    else if((d-=halfArc)<length){tx=58-d;ty=23.5;angle=Math.PI;}
    else{angle=Math.PI+(d-length)/radius;tx=29+Math.sin(angle)*radius;ty=18-Math.cos(angle)*radius;}
    ctx.save();ctx.translate(tx,ty);ctx.rotate(angle);
    path([[-2.2,0],[.5,-2.5],[1.8,-1],[1.4,.7]],i%2?"#c5d2d7":"#798b99");
    ctx.restore();
  }
  path([[4,17],[2,9],[5,4],[17,4],[20,10]],"#302736",4);
  box(4,11,25,16,"#472c36",5);box(5,11,23,12,"#e17834",4);box(7,12,16,3,"#ffb86b",2);
  path([[18,8],[24,4],[29,7],[30,15]],"#34313d",3.7);
  for(const rx of [10,14,18])box(rx,17,2,4,"#9f4c38",1);
  disk(24,22,2.4,"#ffde9b");
  ctx.restore();
}

function drawEditorTool(ctx,type,x,y,w,h,material,chainTime=0){
  if(editorIgniters.has(type)){
    const {box,path,disk}=propBrush(ctx);
    ctx.save();ctx.translate(x,y);ctx.scale(w/100,h/100);
    if(type==="matches"){
      box(8,28,69,60,"#923d32",8);box(11,26,64,43,"#efb755",6);
      box(16,54,49,10,"#b06141",3);box(16,79,54,7,"#502b26",2);
      path([[61,51],[89,13]],"#f4d296",8);disk(89,13,8,"#9f3641");
      path([[48,45],[70,13]],"#e1ba7a",6);disk(71,12,6,"#b75d48");
    }else{
      box(26,35,48,57,"#356c81",10);box(31,42,11,39,"#699ca8",4);
      box(27,16,43,24,"#bfc4c0",4);box(30,18,17,5,"#f1e5c7",2);
      box(54,18,13,9,"#3d3b39",3);box(53,31,18,7,"#874e43",2);
    }
    ctx.restore();return;
  }
  if(type==="magicWand"){drawEditorWand(ctx,x,y,w,h);return;}
  if(type==="sword"){const {path}=propBrush(ctx);ctx.save();ctx.translate(x+w/2,y);ctx.scale(h/40,h/40);path([[0,37],[0,23]],"#733924",4);path([[0,27],[0,4]],"#d7efff",6);path([[-7,27],[7,27]],"#ffc24e",3);ctx.restore();return;}
  if(type==="chainsaw"){drawEditorChainsaw(ctx,x,y,w,h,material,chainTime);return;}
  const {box,path}=propBrush(ctx);ctx.save();ctx.translate(x+w/2,y+h*.86);ctx.scale(Math.min(w/36,h/40),Math.min(w/36,h/40));ctx.rotate(-.25);
  path([[0,0],[0,-25]],'#69452f',5);path([[-1,-1],[-1,-24]],'#d6a86c',2);
  const selected=editorPropMaterial(type,material);
  if(selected){drawEditorMaterialToolHead(ctx,type,selected);ctx.restore();return;}
  if(type==='hammer'){box(-12,-29,24,11,'#627b90',2);box(-12,-29,24,3,'#d7e8ef',1);box(8,-28,4,9,'#94acbc',1);}
  if(type==='axe'){path([[0,-28],[12,-31],[17,-27],[14,-17],[1,-19]],'#bcd1dd');path([[14,-29],[17,-27],[14,-17]],'#f0fbff',2);}
  if(type==='pickaxe'){ctx.strokeStyle='#c9dce6';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-14,-22);ctx.quadraticCurveTo(0,-36,16,-22);ctx.stroke();path([[-14,-22],[-10,-29]],'#edfaff',1);}
  ctx.restore();
}
function drawEditorDestructible(ctx,o,blocks,state,time,snowJoin){
  withEditorTerrainOpacity(ctx,o,()=>drawEditorDestructibleSurface(ctx,o,blocks,state,time,snowJoin));
}
function drawEditorDestructibleSurface(ctx,o,blocks,state,time,snowJoin){
  if(editorBlockGone(o,state,time)){drawEditorDebris(ctx,o,time-state.brokenAt-editorBreakDelay(o,state),editorDebrisDuration(o));return;}
  if(o.caseArt){drawEditorProp(ctx,o,state,time,"city",!state);return;}
  if(o.type==="snowGlobe"){drawEditorProp(ctx,o,state,time,"christmas",!state);return;}
  if(o.roleArtwork&&(editorIsBackdrop({type:o.roleArtwork})||["crate","tree","snowGlobe","girder"].includes(o.roleArtwork))){
    drawEditorProp(ctx,{...o,type:o.roleArtwork},state,time,o.roleSetting||"city",!state);
    if(state?.hits)drawEditorDamage(ctx,o,state,time);
    return;
  }
  drawEditorBlockSurface(ctx,o,blocks,snowJoin,time);
  if(o.breakable&&editorWoodMaterials.has(o.material)){
    ctx.save();
    if(editorCornerRadii(o).some(Boolean)){editorOutlinePath(ctx,editorTerrainOutlines(o));ctx.clip();}
    const {path}=propBrush(ctx),points=[[4,4],[o.w-4,4],[o.w-4,o.h-4],[4,o.h-4],[4,4],[o.w-4,o.h-4],[o.w-4,4],[4,o.h-4]].map(([x,y])=>{const p=editorWorldPoint(o,x,y);return [p.x,p.y];});path(points,"#d9b17c",4);
    ctx.restore();
  }
  if(state?.hits)drawEditorDamage(ctx,o,state,time);
}

function drawEditorDamage(ctx,o,state,time){
  const {path}=propBrush(ctx);
  const hits=Math.min(5,state.hits);
  const width=editorClamp(Math.min(o.w,o.h)*.04,1.3,4);
  const mark=(points,color,stroke)=>path(points.map(([x,y])=>{
    const point=editorWorldPoint(o,x*o.w,y*o.h);
    return [point.x,point.y];
  }),color,stroke);
  ctx.save();
  editorOutlinePath(ctx,editorTerrainOutlines(o));ctx.clip();
  if(o.surfaceVisual==="coating"&&editorCornerRadii(o).some(Boolean))clipEditorCoating(ctx,o);
  if(editorWoodMaterials.has(o.material)){
    const opening=[[.19,.47],[.39,.38],[.47,.24],[.57,.39],[.8,.33],[.68,.49],[.84,.56],[.61,.62],[.51,.76],[.41,.63],[.18,.68],[.31,.53]];
    const size=.66+.08*hits;
    const hole=opening.map(([x,y])=>[.5+(x-.5)*size,.5+(y-.5)*size]);
    mark(hole.map(([x,y])=>[.5+(x-.5)*1.17,.5+(y-.5)*1.22]),"#d6a467");
    mark(hole,"#241513");
    mark([[.18,.45],[.42,.51],[.32,.56]],"#f1c891");
    mark([[.77,.68],[.54,.56],[.65,.58]],"#ba7846");
    if(hits>1)mark([[.04,.61],[.22,.58],[.37,.59]],"#74401f",width*.65);
  }else if(o.behavior==="ice"||["glass","ice","snow","crystal"].includes(o.material)){
    const crystal=o.material==="crystal";
    const tint=crystal?"#eac0ff":"#e7fbff";
    const center=[.47,.44];
    const rays=[[.12,.06],[.55,.02],[.91,.16],[.99,.53],[.77,.94],[.27,.91],[.03,.59],[.04,.29]];
    const ring=rays.map(([x,y],index)=>{
      const reach=index%2?.42:.28;
      return [center[0]+(x-center[0])*reach,center[1]+(y-center[1])*reach];
    });
    mark(ring,crystal?"#deabff55":"#dbfaff66");
    mark([...ring,ring[0]],tint,width*.45);
    rays.forEach(([x,y],index)=>{
      const [rx,ry]=ring[index];
      const reach=Math.min(1,.55+hits*.17);
      const end=[center[0]+(x-center[0])*reach,center[1]+(y-center[1])*reach];
      mark([center,[rx,ry],[(rx+end[0])*.5+.025,(ry+end[1])*.5],end],crystal?"#4a2969":"#37647a",width);
      mark([center,[rx,ry],end],tint,width*.48);
    });
    mark([[.43,.44],[.48,.37],[.54,.45],[.47,.5]],"#fff8ff");
  }else{
    const seam=[[.48,.04],[.39,.23],[.48,.36],[.36,.52],[.56,.64],[.46,.92]];
    mark(seam.map(([x,y])=>[x-.014,y+.022]),"#c2a9a0",width*2.35);
    mark(seam,"#221c2a",width*1.35);
    mark([[.48,.36],[.62,.29],[.72,.35],[.86,.23]],"#302638",width*.8);
    mark([[.36,.52],[.24,.42],[.12,.49]],"#302638",width*.75);
    mark([[.39,.23],[.47,.19],[.48,.36]],"#756377");
    mark([[.36,.52],[.47,.48],[.56,.64],[.43,.59]],"#514253");
    if(hits>1)mark([[.56,.64],[.72,.66],[.82,.85]],"#302638",width*.8);
  }
  const impact=Math.max(0,1-(time-(state.hitAt??-100))/.22);
  if(impact>0){
    ctx.globalAlpha*=impact*.7;
    mark([[.39,.43],[.46,.4],[.48,.29],[.52,.41],[.62,.45],[.52,.49],[.5,.57],[.46,.49]],"#fff0cd");
  }
  ctx.restore();
}

function drawEditorStart(ctx,start,outfit){ctx.save();ctx.translate(start.x,start.y);ctx.scale(start.w/40,start.h/80);editorDrawPuppetAvatar(ctx,0,0,0,0,1.9,outfit);ctx.restore();}

function editorWeightClearance(o,level){
  const x=Number.isFinite(o.clearanceX)?o.clearanceX:o.x+o.w/2;
  const candidates=level.blocks.filter(b=>b.enabled&&!b.coverageGeometry).map(b=>editorSurfaceEdge(b,x)).filter(e=>e&&e.y>=o.y+20);
  const y=Number.isFinite(o.clearanceY)?o.clearanceY:candidates.length?Math.min(...candidates.map(e=>e.y)):level.height;
  const scaleX=level.start.w/40,scaleY=level.start.h/80,standingHeight=64*scaleY,crawlHeight=40*scaleY;
  const standing={x,y,halfWidth:12*scaleX},crawling={x,y,halfWidth:34*scaleX};
  let standingHit=false,crawlHit=false;
  for(let i=0;i<64;i++){
    const head=editorWeightGeometry(o,o.period*i/64).head;
    standingHit||=Boolean(editorBlockContact(standing,standingHeight,head));crawlHit||=Boolean(editorBlockContact(crawling,crawlHeight,head));
  }
  return {x,y,standingHeight,crawlHeight,standingHit,crawlHit};
}
function drawEditorWeightClearance(ctx,o,level,outfit,zoom){
  if(o.clearancePreview===false)return;
  const c=editorWeightClearance(o,level),{path,disk}=propBrush(ctx),width=110*level.start.w/40;
  ctx.save();ctx.setLineDash([4/zoom,4/zoom]);
  path([[c.x-width,c.y-c.standingHeight],[c.x+width,c.y-c.standingHeight]],'#89e6bf',1/zoom);
  path([[c.x-width,c.y-c.crawlHeight],[c.x+width,c.y-c.crawlHeight]],'#f5cd80',1/zoom);
  path([[c.x-width,c.y],[c.x+width,c.y]],'#edd9ec',1/zoom);ctx.setLineDash([]);
  ctx.globalAlpha=.35;ctx.save();ctx.translate(c.x-45,c.y);ctx.scale(level.start.w/40,level.start.h/80);editorDrawPuppetAvatar(ctx,0,0,1,0,1.9,outfit);ctx.restore();
  ctx.save();ctx.translate(c.x+45,c.y);ctx.scale(level.start.w/40,level.start.h/80);drawCrawlingAvatar(ctx,0,0,1,0,1.9,outfit);ctx.restore();ctx.globalAlpha=1;
  ctx.font=(12/zoom)+'px system-ui';ctx.lineWidth=3/zoom;ctx.strokeStyle='#211c30';
  for(const [text,y,color] of [["Stoj "+Math.round(c.standingHeight)+" px · "+(c.standingHit?"ZÁSAH":"projde"),c.y-c.standingHeight-5/zoom,c.standingHit?'#ff9da9':'#89e6bf'],["Po čtyřech "+Math.round(c.crawlHeight)+" px · "+(c.crawlHit?"ZÁSAH":"projde"),c.y-c.crawlHeight-5/zoom,c.crawlHit?'#ff9da9':'#f5cd80']]){ctx.strokeText(text,c.x+width+6/zoom,y);ctx.fillStyle=color;ctx.fillText(text,c.x+width+6/zoom,y);}
  disk(c.x,c.y,4/zoom,'#edd9ec');ctx.restore();
}

// The clock is independent of the paused simulation. Keep attempts on this instance.
function enterLock(runtime,o,digit,expired=false){
  const s=runtime.states.get(o.id);
  if(!s||!o.enabled||!Object.hasOwn(lockKinds,o.lockKind)||o.lockBoardId&&!boardForLock(o,runtime.level.objects))return "closed";
  const answer=lockAnswer(runtime,o);
  if(s.solved||s.lockedOut)return "closed";
  const code=(s.entry||"")+digit;
  if(!expired&&code===answer){
    s.solved=true;s.entry="";s.usedAt=runtime.time;
    if(o.type==="chest"){runtime.releaseContents(runtime.objectAt(o));s.opened=true;}
    else s.toggled=true;
    runtime.showInteractionNotice("Odemčeno");
    return "success";
  }
  if(!expired&&code.length<answer.length&&(o.lockKind!=="sequence"||answer.startsWith(code))){
    s.entry=code;return "more";
  }
  s.entry=o.lockReset===false&&!expired?code.slice(0,-1):"";
  s.attempts=(s.attempts||0)+1;
  s.lockedOut=!!(o.lockAttempts&&s.attempts>=o.lockAttempts);
  runtime.soundDenied={id:o.id,time:runtime.time};
  const trap=runtime.states.get(o.lockTrap);
  if(trap)trap.alarmUntil=runtime.time+Math.max(.5,o.alarmSeconds||3);
  runtime.showInteractionNotice(s.lockedOut?"Zámek je zablokovaný.":expired?"Čas vypršel.":"Chybná kombinace.");
  return "error";
}
function openCombination(runtime,o){
  const s=runtime.states.get(o.id);
  if(o.lockBoardId&&!boardForLock(o,runtime.level.objects)){runtime.rejectAccess("Chybí tabulka s řešením.");return;}
  if(s.lockedOut){runtime.rejectAccess("Pokusy vyčerpány. Zkus úroveň znovu.");return;}
  if(runtime.lockDialog||typeof document==="undefined")return;
  const dialog=document.createElement("dialog"),kind=o.lockKind,[title,keys]=lockKinds[kind];
  const answer=lockAnswer(runtime,o);
  runtime.lockDialog=dialog;
  dialog.setAttribute("aria-label",title);
  dialog.style.cssText="margin:auto;box-sizing:border-box;position:fixed;inset:0;width:min(540px,94vw);max-width:none;max-height:96dvh;overflow:auto;padding:clamp(6px,2vmin,18px);color:#fff3ce;background:linear-gradient(145deg,#283953,#111929);border:2px solid #dcb467;border-radius:20px;box-shadow:0 0 0 200vmax #060b19ba;font:600 clamp(13px,4vmin,19px) system-ui;text-align:center;touch-action:manipulation";
  const add=(tag,text,parent=dialog)=>{
    const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;
  };
  add("strong",title);
  const info=add("div","");info.style.cssText="font-size:.8em;color:#a8e7da;margin:4px";
  const screen=add("div","");screen.style.cssText="background:#0b1528;border-radius:10px;padding:5px;margin:6px 0;font-size:1.15em;letter-spacing:2px";
  screen.setAttribute("aria-live","polite");
  const grid=add("div","");grid.style.cssText="display:grid;gap:6px;grid-template-columns:repeat("+(kind==="digits"?5:kind==="sequence"?4:3)+",1fr)";
  const button=(label,fn,parent=grid)=>{
    const el=add("button",label,parent);el.type="button";el.style.cssText="flex:1;min-width:0;padding:4px;border:1px solid #8195ac;border-radius:10px;color:white;background:#344966;font:inherit;min-height:clamp(38px,12vmin,58px);cursor:pointer";
    el.onclick=fn;return el;
  };
  function orient(){
    const rotated=document.body.classList?.contains("mobile-landscape")||
      (document.getElementById?.("shell")&&window.matchMedia("(orientation:portrait) and (pointer:coarse)").matches);
    dialog.style.inset="auto";dialog.style.left="50%";dialog.style.top="50%";
    dialog.style.margin="0";
    dialog.style.transform="translate(-50%,-50%)"+(rotated?" rotate(90deg)":"");
    dialog.style.width=rotated?"min(540px,94dvh)":"min(540px,94dvw)";
    dialog.style.maxHeight=rotated?"96dvw":"96dvh";
  }
  orient();window.addEventListener("resize",orient);
  const linked=boardForLock(o,runtime.level.objects);
  const clue=String(o.lockHint||"").trim()||(linked?"Najdi tabulku v mapě a přečti ji zleva doprava.":o.lockPreview?"":"Zadej pořadí podle stop v mapě.");
  const duration=Math.max(3000,answer.length*650);
  let previewEnd=clue?0:performance.now()+duration;
  const deadline=o.lockTime?(previewEnd||performance.now())+1000*o.lockTime:Infinity;
  let replay;
  if(clue){
    const note=add("div",clue);
    note.style.cssText="font-size:.9em;color:#ffdc91;overflow-wrap:anywhere;margin-top:6px";
  }
  function close(){
    clearInterval(timer);window.removeEventListener("resize",orient);window.removeEventListener("keydown",key,true);
    runtime.lockDialog=null;dialog.close();dialog.remove();
  }
  function update(){
    const showing=performance.now()<previewEnd&&performance.now()<deadline;
    for(const el of grid.children)el.disabled=showing;
    if(replay)replay.disabled=showing;
    if(showing){
      screen.textContent=Array.from(answer,n=>lockGlyph(kind,+n)).join(" ");
      info.textContent="Zapamatuj si pořadí zleva doprava · "+Math.ceil((previewEnd-performance.now())/1000)+" s";
      return;
    }
    screen.textContent=Array.from(answer,(_,i)=>s.entry?.[i]!=null?lockGlyph(kind,+s.entry[i]):"＿").join(" ");
    const left=Math.max(0,Math.ceil((deadline-performance.now())/1000));
    info.textContent=[o.lockTime?left+" s":"",o.lockAttempts?"Zbývá pokusů "+(o.lockAttempts-(s.attempts||0)):"",kind==="sequence"?"Zopakuj pořadí šipek":"Zadej kombinaci"].filter(Boolean).join(" · ");
    if(o.lockTime&&left<=0){enterLock(runtime,o,"",true);close();}
  }
  function press(n){
    if(performance.now()<previewEnd)return;
    if(o.lockTime&&performance.now()>=deadline){update();return;}
    const result=enterLock(runtime,o,String(n));
    if(result==="more")update();else close();
  }
  for(let n=0;n<keys.length;n++){
    const el=button(lockGlyph(kind,n),()=>press(n));
    if(kind==="colors"){el.setAttribute("aria-label",lockNames[n]);el.style.borderColor=lockColors[n];}
  }
  const row=add("div","");row.style.cssText="display:flex;gap:6px;margin-top:8px;font-size:.86em";
  const back=()=>{s.entry=(s.entry||"").slice(0,-1);update();};
  button("⌫ Opravit",back,row);button("Zavřít",()=>{s.entry="";close();},row);
  if(!clue)replay=button("Ukázat znovu",()=>{
    if(performance.now()<previewEnd)return;
    previewEnd=Math.min(deadline,performance.now()+duration);update();
  },row);
  function key(e){
    if(e.key==="Tab"||e.key==="Enter"||e.key===" ")return;
    e.stopImmediatePropagation();e.preventDefault();
    if(e.repeat)return;
    if(e.key==="Escape"){s.entry="";close();return;}
    if(e.key==="Backspace"){back();return;}
    const n=kind==="sequence"?["ArrowUp","ArrowRight","ArrowDown","ArrowLeft"].indexOf(e.key):
      /^\d$/.test(e.key)?Number(e.key)-(kind==="digits"?0:1):-1;
    if(n>=0&&n<keys.length)press(n);
  }
  dialog.oncancel=e=>{e.preventDefault();s.entry="";close();};
  dialog.onkeydown=e=>e.stopPropagation();
  for(const name of ["pointerdown","pointerup","click","touchstart","touchend"])dialog.addEventListener(name,e=>e.stopPropagation());
  (document.fullscreenElement||document.body).append(dialog);
  dialog.showModal();window.addEventListener("keydown",key,true);
  const timer=setInterval(update,200);update();
}
