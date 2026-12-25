"use strict";

const freeTriggers = [
  ["button","Nástěnné tlačítko",148], ["lever","Páka",238],
  ["plate","Podlahový spínač",323], ["shadow","Stínový spínač",399],
  ["dual","Dvojitý spínač",472]
];

const freeTargets = [
  ["gate","Brána"], ["laser","Laser"], ["bridge","Most"], ["moving","Pohyblivá plošina"], ["lift","Výtah"], ["exit","Východ"]
];

const freeExtras = [
  ["echo","Stín"], ["ladder","Žebřík"], ["spring","Trampolína"], ["stone","Kamenná plošina"],
  ["crumble","Hroutící se blok"], ["spikes","Bodáky"], ["boulder","Balvan"],
  ["weight","Kyvající se závaží"], ["fog","Mlha / toxická tekutina"], ["checkpoint","Kontrolní bod"],
  ["moon","Měsíc"], ["shard","Stínový střep"], ["key","Klíč"], ["star","Hvězda"], ["gear","Ozubené kolo"]
];

function setupFreePlay(section,outfit) {
  const width=900, height=380, floor=284, scale=1.95;
  const canvas=section.querySelector("#free-canvas");
  const ctx=canvas.getContext("2d");
  const setting=section.querySelector("#free-setting");
  const status=section.querySelector("#free-status");
  const {box,disk,path,glow}=propBrush(ctx);
  const {platform,mechanical,bevel,plate,wallButton,lever,gate,laser}=propFixtures(ctx);
  const toggles=new Map();
  const links=new Map();
  const keys=new Map();
  const triggerInputs={button:false,lever:false,plate:false,shadow:false,dual:false};
  const devices=Object.fromEntries(freeTargets.map(([id])=>[id,0]));
  const collectibles=[
    {x:370,y:254,kind:"moon"},{x:567,y:219,kind:"shard"},
    {x:694,y:249,kind:"key"},{x:805,y:233,kind:"star"},{x:854,y:263,kind:"gear"}
  ];
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const moveToward=(current,target,step)=>current+clamp(target-current,-step,step);
  let frame=0, last=0, time=0, actor, echo, history, action, won, grounded, startX, death;
  let collected, effects, crumbleAt, animationTime, riding;

  function say(message) {
    if (status.textContent!==message) status.textContent=message;
  }
  function enabled(id) {
    return toggles.get(id).checked;
  }
  function flag(id) {
    const source=links.get(id).value;
    if (source==="always") return true;
    if (source==="none") return false;
    const inverse=source.startsWith("!");
    const trigger=inverse ? source.slice(1) : source;
    return Object.hasOwn(triggerInputs,trigger) && enabled(trigger) &&
      (inverse ? !triggerInputs[trigger] : triggerInputs[trigger]);
  }
  function putOptions() {
    for (const [id,select] of links) {
      const current=select.value || (id==="gate" ? "button" : "always");
      select.replaceChildren(new Option("Zapnutý", "always"),new Option("Vypnutý", "none"));
      for (const [trigger,label] of freeTriggers) select.add(new Option(label,trigger));
      const inversions=document.createElement("optgroup");
      inversions.label="Vypne při aktivaci";
      for (const [trigger,label] of freeTriggers) inversions.append(new Option(label,"!"+trigger));
      select.append(inversions);
      select.value=current;
      for (const option of select.options) {
        const trigger=option.value.replace(/^!/,"");
        if (toggles.has(trigger)) option.disabled=!enabled(trigger);
      }
    }
  }
  function checkbox(parent,id,label,checked) {
    const row=document.createElement("label");
    const input=document.createElement("input");
    input.type="checkbox";
    input.checked=checked;
    row.append(input,document.createTextNode(label));
    parent.append(row);
    toggles.set(id,input);
    return input;
  }

  for (const [id,label] of freeTriggers) {
    checkbox(section.querySelector("#free-triggers"),id,label,id==="button")
      .addEventListener("change",()=>{
        triggerInputs[id]=false;
        putOptions();
        if (id==="shadow" || id==="dual") toggles.get("echo").checked=true;
      });
  }
  for (const [id,label] of freeTargets) {
    const row=document.createElement("div");
    row.className="free-link";
    checkbox(row,id,label,id==="gate");
    const select=document.createElement("select");
    select.setAttribute("aria-label","Spouštěč: "+label);
    row.append(select);
    links.set(id,select);
    section.querySelector("#free-targets").append(row);
    select.addEventListener("change",()=>{
      toggles.get(id).checked=true;
      const inverse=select.value.startsWith("!");
      say(label+" · "+(inverse ? "vypne: " : "")+select.selectedOptions[0].textContent);
    });
  }
  for (const [id,label] of freeExtras) checkbox(section.querySelector("#free-extras"),id,label,id==="echo");
  putOptions();
  section.querySelector(".free-config").addEventListener("change",()=>{won=false;});

  function reset() {
    keys.clear();
    time=0;
    last=0;
    startX=58;
    death=null;
    actor={x:startX,y:floor,vy:0,facing:1};
    echo=null;
    history=[];
    action=null;
    won=false;
    grounded=true;
    crumbleAt=Infinity;
    collected=new Set();
    effects=[];
    animationTime=0;
    riding=null;
    for (const id of Object.keys(triggerInputs)) triggerInputs[id]=false;
    for (const id of Object.keys(devices)) devices[id]=0;
    say("Přijdi k tlačítku nebo páce a stiskni E.");
  }

  function manualPosition(id) {
    return id==="button" ? 148 : 238;
  }
  function tryUse() {
    if (action || won) return;
    const target=["button","lever"]
      .filter(id=>enabled(id) && Math.abs(actor.x-manualPosition(id))<=47 && actor.y>floor-38)
      .sort((a,b)=>Math.abs(actor.x-manualPosition(a))-Math.abs(actor.x-manualPosition(b)))[0];
    if (!target) {
      say("Přijdi blíž k tlačítku nebo páce.");
      return;
    }
    const position=manualPosition(target);
    actor.facing=actor.x<=position ? 1 : -1;
    action={id:target,start:time,applied:false,from:Number(triggerInputs[target]),facing:actor.facing};
  }

  function poseForUse() {
    if (!action) return grounded?undefined:{motion:actor.vy>60?"fall":"jump"};
    const elapsed=time-action.start;
    const x=manualPosition(action.id);
    const reach=clamp(Math.min(elapsed/.13,(.46-elapsed)/.17),0,1);
    let point=[x, floor-38];
    if (action.id==="lever") {
      const angle=-.8+1.6*animationTime;
      point=[x+36*Math.sin(angle),floor-15-36*Math.cos(angle)];
    }
    return propReach(actor.x,actor.y,action.facing,scale,...point,reach);
  }

  function startInput(id,control) {
    if (keys.has(id)) return;
    keys.set(id,control);
    if (control==="use") tryUse();
    if ((control==="jump" || (control==="climb" && !(enabled("ladder") && Math.abs(actor.x-615)<21))) && grounded && !won) {
      actor.vy=-400;
      grounded=false;
      riding=null;
    }
  }

  const bindings={ArrowLeft:"left",KeyA:"left",ArrowRight:"right",KeyD:"right",Space:"jump",KeyW:"jump",ArrowUp:"climb",ArrowDown:"down",KeyE:"use"};
  window.addEventListener("keydown",event=>{
    if (section.hidden || event.target.closest?.("input,select,button")) return;
    if (event.code==="KeyR") reset();
    if (!bindings[event.code]) return;
    event.preventDefault();
    startInput(event.code,bindings[event.code]);
  });
  window.addEventListener("keyup",event=>keys.delete(event.code));
  window.addEventListener("blur",()=>keys.clear());
  for (const button of section.querySelectorAll("[data-free-action]")) {
    button.addEventListener("pointerdown",event=>{
      if (event.button!==0) return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      startInput(event.pointerId,button.dataset.freeAction);
    });
    for (const type of ["pointerup","pointercancel","lostpointercapture"]) {
      button.addEventListener(type,event=>keys.delete(event.pointerId));
    }
    button.addEventListener("click",event=>{
      if (event.detail!==0) return;
      startInput("accessibility",button.dataset.freeAction);
      keys.delete("accessibility");
    });
  }
  section.querySelector("#free-reset").addEventListener("click",reset);

  function respawn(reason,kind) {
    death={kind,actor:{...actor,y:kind==="fall"?Math.min(actor.y,height-6):actor.y},age:0};
    actor={x:startX,y:floor,vy:0,facing:1};
    history=[];
    echo=null;
    action=null;
    grounded=true;
    riding=null;
    crumbleAt=Infinity;
    say(reason);
  }

  function update(dt) {
    if(death){
      death.age+=dt;
      if(death.age>=1.28)death=null;
      return;
    }
    const priorMoving=movingX();
    const priorLift=liftY();
    time+=dt;
    if (won) return;
    if (riding==="moving" && enabled("moving")) actor.x+=movingX()-priorMoving;
    if (riding==="lift" && enabled("lift")) actor.y+=liftY()-priorLift;
    riding=null;
    const held=[...keys.values()];
    const direction=Number(held.includes("right"))-Number(held.includes("left"));
    const oldX=actor.x;
    const oldY=actor.y;
    const crouching=held.includes("down") && grounded && !(enabled("ladder") && Math.abs(actor.x-615)<21);
    const nextX=clamp(oldX+direction*(crouching ? 95 : 202)*dt,15,885);
    if (direction && !action) actor.facing=direction;
    const doorway=545;
    if (!action && (!enabled("gate") || devices.gate>.86 || actor.y<167 ||
      Math.sign(oldX-doorway)===Math.sign(nextX-doorway))) actor.x=nextX;
    const nearLadder=enabled("ladder") && Math.abs(actor.x-615)<21;
    const climb=Number(held.includes("down"))-Number(held.includes("climb"));
    if (nearLadder && (climb || actor.climbing && !direction)) {
      actor.climbing=true;actor.x=615;
      actor.vy=0;
      actor.y=clamp(actor.y+climb*100*dt,170,floor);
      grounded=actor.y===floor;
    } else {
      actor.climbing=false;
      actor.vy+=1040*dt;
      actor.y+=actor.vy*dt;
      grounded=false;
      const surfaces=[];
      if (!enabled("bridge") || actor.x<720 || actor.x>794 || devices.bridge>.83) surfaces.push(floor);
      if (enabled("stone") && actor.x>616 && actor.x<680) surfaces.push(170);
      if (enabled("ladder") && actor.x>=616 && actor.x<=679) surfaces.push(170);
      if (enabled("moving") && Math.abs(actor.x-movingX())<35) surfaces.push(204);
      if (enabled("lift") && Math.abs(actor.x-687)<30) surfaces.push(liftY());
      if (enabled("spring") && Math.abs(actor.x-352)<19) surfaces.push(259);
      if (enabled("crumble") && actor.x>424 && actor.x<485 && time<crumbleAt) surfaces.push(216);
      for (const y of surfaces.sort((a,b)=>a-b)) {
        if (actor.vy>=0 && oldY<=y+3 && actor.y>=y) {
          actor.y=y;
          actor.vy=0;
          grounded=true;
          if (enabled("moving") && y===204) riding="moving";
          if (enabled("lift") && y===liftY()) riding="lift";
          if (y===259) {
            actor.vy=-545;
            grounded=false;
          }
          if (y===216 && time<crumbleAt-.42) crumbleAt=time+.42;
          break;
        }
      }
    }

    history.push({t:time,x:actor.x,y:actor.y,facing:actor.facing,direction:action ? 0 : direction,grounded,vy:actor.vy,pose:poseForUse()});
    const echoTime=time-2;
    while (history.length>1 && history[1].t<=echoTime) history.shift();
    echo=enabled("echo") && history[0].t<=echoTime ? history[0] : null;
    const standing=(person,x)=>Boolean(person && person.grounded!==false && Math.abs(person.x-x)<23 && person.y>=floor-5 && person.y<=floor+2);
    triggerInputs.plate=enabled("plate") && standing({...actor,grounded},323);
    triggerInputs.shadow=enabled("shadow") && standing(echo,399);
    triggerInputs.dual=enabled("dual") && standing({...actor,grounded},454) && standing(echo,488);

    if (action) {
      const elapsed=time-action.start;
      if (elapsed>=.13 && !action.applied) {
        triggerInputs[action.id]=!Boolean(action.from);
        action.applied=true;
        const info=freeTriggers.find(([id])=>id===action.id);
        say(info[1]+(triggerInputs[action.id] ? " zapnuto." : " vypnuto."));
      }
      if (elapsed>=.46) action=null;
    }
    animationTime=moveToward(animationTime,Number(triggerInputs.lever),dt*6);
    for (const [id] of freeTargets) {
      devices[id]=moveToward(devices[id],Number(enabled(id) && flag(id)),dt*(id==="laser" ? 5.9 : 2.8));
    }

    const hitLaser=enabled("laser") && actor.x>576 && actor.x<576+106*devices.laser &&
      actor.y>250 && actor.y-36<250;
    if (hitLaser) respawn("Zásah laserem. Ovladač může paprsek vypnout.","laser");
    else if (enabled("spikes") && Math.abs(actor.x-705)<12 && actor.y>=floor-6) respawn("Pozor na bodáky. Zkus je přeskočit.","spikes");
    else if (enabled("fog") && actor.x>802 && actor.x<836 && actor.y>=floor-4) respawn(setting.value==="glasshouse" ? "Pozor na toxickou hladinu." : "Pozor na nebezpečnou mlhu.","fog");
    else if (enabled("boulder") && Math.hypot(actor.x-boulderX(),actor.y-18-(floor-18))<25) respawn("Pozor na valící se balvan.","boulder");
    else if (enabled("weight")) {
      const [x,y]=weightPosition();
      if (Math.hypot(actor.x-x,actor.y-24-y)<21) respawn("Pozor na kyvadlo. Počkej na volný průchod.","weight");
    }
    if (!death && actor.y>height+10) respawn("Pád. Aktivuj most nebo mezeru přeskoč.","fall");
    if(death)return;

    if (enabled("checkpoint") && Math.abs(actor.x-516)<12 && grounded && startX!==516) {
      startX=516;
      say("Kontrolní bod aktivován.");
    }
    for (const item of collectibles) {
      if (enabled(item.kind) && !collected.has(item) && Math.hypot(actor.x-item.x,actor.y-21-item.y)<23) {
        collected.add(item);
        effects.push({x:item.x,y:item.y,at:time});
        const active=collectibles.filter(entry=>enabled(entry.kind));
        say("Sebráno "+active.filter(entry=>collected.has(entry)).length+" / "+active.length+".");
      }
    }
    effects=effects.filter(effect=>time-effect.at<.28);
    if (enabled("exit") && devices.exit>.85 && actor.x>861 && grounded) {
      won=true;
      say("Cíl! Uprav kombinaci nebo restartuj a zkus další.");
    }
  }

  function movingX() {
    return 620+Math.sin(time*1.6)*39*devices.moving;
  }

  function liftY() {
    return 267-(.5-.5*Math.cos(time*2.9))*104*devices.lift;
  }

  function boulderX() {
    return 732+(time*57)%118;
  }
  function weightPosition() {
    const angle=Math.sin(time*2.7)*.8;
    return [735+83*Math.sin(angle),166+83*Math.cos(angle)];
  }

  function draw() {
    syncCanvasPixels(canvas,ctx,width,height);
    ctx.save();
    ctx.scale(1.5,height/320);
    drawPropSetting(ctx,setting.value,time*.35);
    ctx.restore();
    if (enabled("bridge")) {
      platform(0,floor,720,96);
      platform(794,floor,106,96);
      for (let i=0;i<5;i++) {
        const part=clamp(devices.bridge*5-i,0,1);
        if (part>0) mechanical(720+i*14.8,floor,14.8*part);
      }
    } else {
      platform(0,floor,width,96);
    }

    if (enabled("stone") || enabled("ladder")) platform(616,170,64,15);
    if (enabled("ladder")) {
      for (const x of [600,627]) bevel(x,166,4,118,"#d1b3d2","#a68da9","#68546c");
      for (let y=175;y<floor;y+=10) bevel(604,y,23,3,"#ab91ab","#68546c","#4e3b58");
    }
    if (enabled("moving")) mechanical(movingX()-35,204,70);
    if (enabled("lift")) {
      for (const x of [675,697]) bevel(x,151,4,133,"#ceb5cd","#7d6485","#4f3a5b");
      mechanical(657,liftY(),60);
    }
    if (enabled("spring")) {
      const bend=actor.vy<-400 && Math.abs(actor.x-352)<19 ? 4 : 0;
      path([[337,280],[367,273],[337,267],[367,263+bend]],"#e1b4f7",4);
      bevel(332,259,40,7,"#efd1fb","#af79c7","#684581");
    }
    if (enabled("crumble")) {
      if (time<crumbleAt) {
        platform(424,216,61,19);
        if (Number.isFinite(crumbleAt)) path([[453,218],[449,224],[458,229],[453,235]],"#201b2b",1.3);
      } else {
        const fall=clamp((time-crumbleAt)/.35,0,1);
        for (let i=0;i<5;i++) box(425+i*12+(i-2)*fall*5,218+fall*fall*59+i%2*4,7,5,"#a0859a",1);
      }
    }
    if (enabled("boulder")) {
      const x=boulderX();
      ctx.save();
      ctx.translate(x,floor-16);
      ctx.rotate(time*3.1);
      const points=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4)*16,Math.sin(i*Math.PI/4)*16]);
      path(points,"#91788d");
      path([[0,0],...points.slice(0,4)],"#604b67");
      path([[0,0],...points.slice(4,7)],"#ac8799");
      ctx.restore();
    }
    if (enabled("weight")) {
      const [x,y]=weightPosition();
      bevel(718,159,34,8,"#c5a5b6","#8a708b","#57445e");
      path([[735,166],[x,y]],"#b197ae",3);
      bevel(x-12,y-8,24,17,"#d5aebb","#aa839d","#684b6a");
    }
    if (enabled("spikes")) for (let i=0;i<3;i++) path([[692+i*9,floor],[697+i*9,floor-11],[702+i*9,floor]],"#eee0ef");
    if (enabled("fog")) {
      const liquid=setting.value==="glasshouse";
      const tint=liquid ? "#8ab94b" : "#b17bdd";
      box(802,274,34,10,tint,3);
      for (let i=0;i<5;i++) {
        const p=(time*(liquid ? 2 : 1.1)+i*.23)%1;
        ctx.globalAlpha=1-p;
        disk(805+i*6,277-p*(liquid ? 12 : 18),liquid ? 2.1 : 5,tint);
      }
      ctx.globalAlpha=1;
    }
    if (enabled("button")) {
      bevel(143,216,10,68,"#9c8093","#68536e","#4f4057");
      wallButton(130,225,action?.id==="button" ? .8 : 0,triggerInputs.button);
    }
    if (enabled("lever")) lever(238,floor-15,animationTime);
    if (enabled("plate")) plate(299,271,false,Number(triggerInputs.plate));
    if (enabled("shadow")) plate(375,271,true,Number(triggerInputs.shadow));
    if (enabled("dual")) {
      plate(430,271,false,Number(triggerInputs.dual));
      plate(464,264,true,Number(triggerInputs.dual));
    }
    if (enabled("gate")) {
      ctx.save();
      ctx.translate(545,floor);
      ctx.scale(.68,.73);
      gate(0,0,devices.gate);
      ctx.restore();
    }
    if (enabled("laser")) laser(576,682,250,devices.laser);
    if (enabled("exit")) {
      if (devices.exit>.05) glow(868,252,42*devices.exit,"#fbd48cb2");
      path([[856,floor],[856,227],[881,227],[881,floor]],devices.exit>.85 ? "#ffd794" : "#968093",3);
    }
    if (enabled("checkpoint")) {
      if (startX===516) glow(516,260,34,"#f9d38caa");
      bevel(509,255,14,24,"#bca18d", startX===516 ? "#ffd28c" : "#715b76","#40324b");
      path([[506,255],[516,246],[526,255]],"#8b7187");
    }
    for (const item of collectibles) if (enabled(item.kind) && !collected.has(item)) drawPickup(item);
    for (const fx of effects) {
      const p=(time-fx.at)/.28;
      ctx.globalAlpha=1-p;
      for (let i=0;i<6;i++) {
        const angle=i*Math.PI/3;
        disk(fx.x+Math.cos(angle)*p*19,fx.y+Math.sin(angle)*p*19,1.3,"#ffe2a8");
      }
      ctx.globalAlpha=1;
    }
    if(death&&death.age<.95){
      drawEditorDeath(ctx,death,outfit,{w:40*scale/1.9,h:80*scale/1.9});
      drawEditorDeathFade(ctx,{elementDeath:death},width,height);
      return;
    }
    const held=[...keys.values()];
    const stride=grounded && (held.includes("left") || held.includes("right")) ? Math.sin(time*23)*4 : 0;
    const climbing=Boolean(actor.climbing);
    const crouching=held.includes("down") && grounded && !climbing && !(enabled("ladder") && Math.abs(actor.x-615)<21);
    if(typeof EditorPuppetV82!=="undefined"&&EditorPuppetV82.ready()){
      const visual=(a,t,dir,climb,crouch,shadow,pose)=>{ctx.save();ctx.translate(a.x,a.y);ctx.scale(scale/1.9,scale/1.9);ctx.translate(-a.x,-a.y);EditorPuppetV82.drawLive(ctx,{time:t},{...a,vx:dir?230:0,walkPhase:t*27.6,climbing:climb,crouch}, {stateKey:shadow?history:actor,actionPose:pose},shadow);ctx.restore()};
      if(echo)visual(echo,echo.t,echo.direction,false,false,true,echo.pose);
      visual({...actor,grounded},time,held.includes("left")||held.includes("right"),climbing,crouching,false,poseForUse());
    }else{
      if(echo)drawShadowAvatar(ctx,echo.x,echo.y,echo.pose ? echo.facing : echo.direction || 0,echo.direction ? Math.sin(echo.t*23)*4 : 0,scale,echo.pose);
      ctx.save();
      if(crouching){ctx.translate(actor.x,actor.y);ctx.scale(1.12,.65);ctx.translate(-actor.x,-actor.y)}
      drawAvatar(ctx,actor.x,actor.y,action ? action.facing : stride || !grounded ? actor.facing : 0,climbing ? Math.sin((actor.y-170)*Math.PI/20)*4 : stride,scale,outfit,climbing ? "climb" : poseForUse());
      ctx.restore();
    }
    if(death)drawEditorDeathFade(ctx,{elementDeath:death},width,height);
  }

  function drawPickup({x,y,kind}) {
    glow(x,y,17,kind==="shard" ? "#b987ee91" : "#f6ca7b91");
    if (kind==="shard") path([[x,y-8],[x+5,y],[x,y+8],[x-5,y]],"#c994f3");
    else if (kind==="moon") {
      disk(x,y,6,"#ffe0a2");
      disk(x+2.7,y-2.7,4.7,"#725773");
    } else if (kind==="key") {
      disk(x-4,y,4,"#ffe0a2");
      disk(x-4,y,1.9,"#594464");
      path([[x,y],[x+7,y],[x+7,y+3]],"#ffe0a2",2);
    } else {
      const points=Array.from({length:10},(_,i)=>{
        const angle=i*Math.PI/5-Math.PI/2,r=i%2 ? 3.2 : 7;
        return [x+Math.cos(angle)*r,y+Math.sin(angle)*r];
      });
      path(points,kind==="gear" ? "#d49a72" : "#ffe0a2");
      if (kind==="gear") disk(x,y,2,"#40304b");
    }
  }

  function tick(now) {
    if (section.hidden) return;
    const dt=last ? clamp((now-last)/1000,0,.033) : 0;
    last=now;
    update(dt);
    draw();
    frame=requestAnimationFrame(tick);
  }

  reset();
  return {
    setVisible(visible) {
      section.hidden=!visible;
      cancelAnimationFrame(frame);
      keys.clear();
      last=0;
      if (visible) {
        canvas.focus({preventScroll:true});
        frame=requestAnimationFrame(tick);
      }
    }
  };
}
