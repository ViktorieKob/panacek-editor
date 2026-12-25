"use strict";

const gameAudio=(()=>{
  const clips={};
  const add=(id,label,category,kind,...parameters)=>clips[id]={label,category,kind,parameters};
  const sample=(id,label,category)=>add(id,label,category,"sample");
  for(let i=1;i<=3;i++)sample("step-walk-"+i,"Panáček · běžný krok "+i,"Kroky");
  const surfaces={
    metal:["Kovový plech",.21,200,.22],iron:["Pevná ocel",.15,390,.17],
    wood:["Dřevo",.16,115,.32],stone:["Kámen a beton",.13,180,.55],
    brick:["Cihla",.14,155,.63],glass:["Sklo a krystal",.24,620,.17],
    ice:["Led",.20,420,.58],snow:["Sníh",.17,64,.78],
    dirt:["Hlína a písek",.15,73,.86],grass:["Tráva a mech",.17,82,.89],
    rubber:["Guma a plast",.11,100,.37],slime:["Sliz",.18,61,.19]
  };
  for(const [id,[label,length,pitch,grit]] of Object.entries(surfaces)){
    for(let i=1;i<=3;i++)sample("step-"+id+"-"+i,label+" · krok "+i,"Kroky");
    sample("land-"+id,label+" · tvrdý dopad","Dopady");
    add("hit-"+id,label+" · zásah","Rozbíjení","impact",length+.05,pitch*1.22,grit,5);
    add("break-"+id,label+" · rozbití","Rozbíjení","break",length+.4,pitch,grit);
  }
  for(const [id,label,kind,...args] of [
    ["click-on","Tlačítko · stisk","impact",.15,330,.18,2],
    ["click-off","Tlačítko · uvolnění","impact",.12,242,.23,5],
    ["metal-start","Mechanismus · rozjezd","sweep",.38,70,126,.38],
    ["metal-stop","Mechanismus · doraz","break",.29,135,.25],
    ["motor","Motor · jízda","loop",43,.24],
    ["rattle","Kovový řetěz","loop",69,.50],
    ["scrape","Tření a tažení","loop",0,.66],
    ["creak","Dřevěné zavrzání","sweep",.48,140,80,.57],
    ["spring","Odraz pružiny","sweep",.41,125,55,.07],
    ["lock","Zámek · odemknutí","break",.29,435,.11],
    ["denied","Zámek · odmítnutí","tone",.22,170,155,.06],
    ["timer","Časovač · tikání","loop",0,.2,"tick"],
    ["air","Proud vzduchu","loop",0,.5],
    ["shock","Elektrické cvaknutí","sweep",.17,310,95,.64],
    ["electric","Elektrické hučení","loop",59,.12],
    ["chute","Klapka shozu","break",.24,196,.46],
    ["flash","Odhalení a přepnutí","tone",.34,345,660,.06],
    ["portal","Průchod portálem","tone",.48,270,910,.12],
    ["splash","Šplouchnutí","break",.46,63,.74],
    ["water","Proud vody","loop",0,.7,"water"],
    ["hot","Syčení a pára","sweep",.64,100,61,.9],
    ["bubbles","Bublání lávy","loop",39,.69,"water"],
    ["frost","Zamrznutí","break",.52,460,.48],
    ["bell-low","Zvonek hluboký","tone",.95,543,540,.01],
    ["bell-high","Zvonek vysoký","tone",.95,1218,1215,.01],
    ["bell","Přenosný zvonek","tone",.95,813,810,.01],
    ["rope","Napnutí lana","sweep",.32,118,180,.55],
    ["swing","Švih nebo hod","sweep",.21,120,295,.83],
    ["pickup","Sebrání předmětu","tone",.23,490,840,.04],
    ["key","Sebrání klíče","break",.29,490,.04],
    ["star","Sebrání hvězdy","tone",.42,660,1320,.04],
    ["shard","Sebrání stínového střepu","tone",.44,310,740,.07],
    ["stomp","Těžké dupnutí","impact",.29,63,.54,4],
    ["warning","Nádech nepřítele","sweep",.33,71,128,.34],
    ["hurt","Zásah Panáčka","sweep",.25,242,88,.23],
    ["hint","Zobrazení nápovědy","tone",.23,480,580,.04],
    ["checkpoint","Kontrolní bod","tone",.51,440,990,.03],
    ["win","Dokončení levelu","tone",.89,523,1046,.01]
  ])add(id,label,["loop"].includes(kind)?"Smyčky":"Efekty",kind,...args);
  add("rain","Déšť venku","Prostředí","loop",0,.70,"rain");
  add("rain-roof","Tlumený déšť pod střechou","Prostředí","loop",0,.38,"rain");
  add("rain-metal","Déšť bubnující na plech","Prostředí","loop",0,.68,"metal-rain");
  add("wind","Vítr","Prostředí","loop",0,.42,"wind");
  add("blizzard","Vánice","Prostředí","loop",0,.62,"wind");
  add("clock","Tikání hodin","Prostředí","loop",0,.2,"tick");
  sample("lever-on","Páka · zapnutí","Efekty");
  sample("lever-off","Páka · vypnutí","Efekty");
  sample("switch-on","Vypínač ON/OFF · zapnutí","Efekty");
  sample("switch-off","Vypínač ON/OFF · vypnutí","Efekty");
  sample("music-rooftops","Tiché střechy · noční klavír","Hudba");
  sample("music-waterworks","Pod hladinou · industriální rytmus","Hudba");
  sample("music-winter","Sníh v noci · zimní valčík","Hudba");

  const materialGroups={
    metal:["metal","diamondPlate","copper","rust","graphiteCargo","ochreCargo","cargoPatchwork","waterworksSteel","blueCargo","rivetedSteel","navyArmor","bronzeForge","verdigrisArmor","graphiteTread"],
    iron:["carbon"],wood:["wood","birch","walnut","waterworksWood","honeyPlanks","roughPlanks","timberAndSlate","cork"],
    brick:["brick","pastelBrick","coralBrick","crackedRedStone","ivyBrick","burntTerracotta"],
    glass:["glass","crystal","ceramic"],ice:["ice"],snow:["snow"],dirt:["sand","soil"],
    grass:["grass","moss","shrub","grassCobble"],rubber:["rubber","plastic"],slime:["slime"]
  };
  function material(o){
    const type=o?.type,behavior=o?.behavior;
    if(type==="snowGlobe")return "glass";
    if(["snow","ice","slime"].includes(behavior))return behavior;
    if(["slime","mossGrip","metalWeight"].includes(type))return {slime:"slime",mossGrip:"grass",metalWeight:"metal"}[type];
    const id=o?.propMaterial||(o?.material==="auto"?o?.surfaceBaseMaterial:o?.material);
    return Object.keys(materialGroups).find(group=>materialGroups[group].includes(id))||(["crate","tree"].includes(type)?"wood":
      ["moving","lift","echo","oneWay","rotating","dropBlock"].includes(type)?"metal":type==="ladder"||type==="bridge"?"wood":"stone");
  }
  const defaultSteps=material=>material==="metal"||material==="iron"?"walk":material;
  const descriptions={
    step:"Krok",land:"Dopad",slide:"Skluz / posouvání",hit:"Zásah",break:"Rozbití",crack:"Začátek rozpadu",
    on:"Zapnutí / sepnutí",off:"Vypnutí / uvolnění",moveOn:"Rozjezd",move:"Pohyb · smyčka",moveOff:"Zastavení",
    unlock:"Odemknutí",denied:"Odmítnutí použití",use:"Použití",enter:"Vstup",exit:"Výstup",
    ambient:"Zvuk v blízkosti · smyčka",collect:"Sebrání",attack:"Útok",windup:"Příprava útoku",defeat:"Porážka",
    impact:"Náraz",attach:"Připojení",detach:"Odpojení",freeze:"Zamrznutí",thaw:"Rozmrznutí",
    steam:"Syčení",grow:"Dokončení růstu",fire:"Výstřel nebo hod",activate:"Aktivace",finish:"Dokončení",jump:"Skok",
    hurt:"Zásah postavy",warning:"Výstraha"
  };
  const events={};
  const types=(items,settings)=>items.split(" ").forEach(type=>events[type]=settings);
  const onOff={on:"click-on",off:"click-off"};
  const movement={moveOn:"metal-start",move:"motor",moveOff:"metal-stop"};
  types("moving lift echo rotating bridge dropBlock",{...movement,impact:"metal-stop",step:"step-metal-1",land:"land-metal"});
  types("block oneWay",{step:"step-stone-1",land:"land-stone",slide:"scrape"});
  types("crumble",{step:"step-stone-1",land:"land-stone",crack:"creak",break:"break-stone",hit:"hit-stone"});
  types("crate metalWeight",{slide:"scrape",impact:"stomp",hit:"hit-wood",break:"break-wood"});
  types("snowGlobe",{hit:"hit-glass",break:"break-glass"});
  types("ladder",{step:"step-wood-1",enter:"rope"});
  types("rope",{collect:"pickup",enter:"rope",exit:"click-off",step:"rope"});
  types("ropePost",{attach:"rope"});
  types("spring",{use:"spring",step:"step-metal-1",land:"land-metal"});
  types("button shadowSwitch dual",onOff);
  const switchSounds={on:"switch-on",off:"switch-off"};
  types("switch",switchSounds);
  types("lever",{on:"lever-on",off:"lever-off"});
  types("timedButton",{...onOff,ambient:"timer"});
  types("gate shadowGate",{...movement,...onOff,enter:"portal"});
  types("keyGate",{...movement,unlock:"lock",denied:"denied"});
  types("portal",{enter:"portal",exit:"flash"});
  types("beacon shadowModePad light",{activate:"flash"});
  types("spikes",{...onOff,hit:"hurt"});
  types("laser",{on:"shock",off:"click-off",ambient:"electric",hit:"shock"});
  types("weight",{move:"air",impact:"stomp"});
  types("boulder",{...movement,move:"rattle",impact:"stomp",break:"break-stone"});
  types("fog vine",{hit:"hurt"});
  types("wind updraft",{ambient:"wind"});
  types("slime mossGrip",{step:"step-slime-1",land:"land-slime"});
  types("dropChute",{use:"chute"});
  types("water waterTank",{enter:"splash",exit:"splash",ambient:"water",freeze:"frost",thaw:"break-ice",...movement});
  types("lava",{ambient:"bubbles",steam:"hot",hit:"hot"});
  types("waterTap waterHose",{...onOff,attach:"lock",detach:"click-off",ambient:"water",steam:"hot"});
  types("waterSplitter",{use:"lock",ambient:"water"});
  types("waterWheel",{...movement,move:"water"});
  types("socket cableInput",{attach:"lock",detach:"click-off",denied:"denied",ambient:"electric"});
  types("powerRouter",{use:"lock",ambient:"electric"});
  types("powerBranch beamSensor listener massScale",onOff);
  types("magnet",{attach:"metal-start",detach:"metal-stop",ambient:"electric"});
  types("fan",{...movement,move:"air"});
  types("airDuct",{use:"lock",ambient:"air"});
  types("beamSource",{on:"shock",off:"click-off"});
  types("mirror",{use:"lock"});
  types("winch",{...movement,move:"rattle",attach:"lock",detach:"click-off"});
  types("ropeEye",{attach:"click-on",detach:"click-off"});
  types("bell",{use:"bell"});
  types("freezer",{...onOff,ambient:"air",freeze:"frost"});
  types("planter",{use:"pickup",grow:"flash"});
  types("checkpoint",{activate:"checkpoint"});
  types("hint",{activate:"hint"});
  types("throwStone sword hammer axe pickaxe",{collect:"pickup",fire:"swing"});
  types("chainsaw",{collect:"pickup",on:"metal-start",move:"motor",off:"metal-stop"});
  types("tree",{hit:"hit-wood",break:"break-wood",denied:"denied"});
  types("magicWand",{collect:"shard",fire:"flash"});
  types("battery moon gear seed cable",{collect:"pickup"});
  types("star",{collect:"star"});types("shard",{collect:"shard"});types("key",{collect:"key"});
  types("enemyEmber",{step:"step-stone-1",windup:"warning",attack:"hot",defeat:"hot",hit:"hit-stone"});
  types("enemyThrower",{step:"step-grass-1",windup:"warning",attack:"swing",defeat:"break-wood",hit:"hit-wood"});
  types("enemyRoller",{step:"step-stone-1",windup:"warning",attack:"rattle",defeat:"break-stone",hit:"hit-stone"});
  types("enemySpring",{step:"step-metal-1",windup:"warning",attack:"spring",impact:"stomp",defeat:"metal-stop",hit:"hit-metal"});
  types("start",{jump:"swing",hurt:"hurt",activate:"checkpoint"});
  types("goal",{finish:"win",denied:"denied"});
  const catalogFor=o=>{
    const base=o.type==="bell"&&["low","high"].includes(o.bellPitch)?{use:"bell-"+o.bellPitch}:o.type==="button"&&o.buttonSkin==="rocker"?switchSounds:events[o.type];
    const extra=o.breakable||o.breakOnSignal||o.breakOnStep||o.behavior==="fragile"?{hit:"hit-stone",break:"break-stone",...(o.breakOnStep||o.behavior==="fragile"?{crack:"creak"}:{})}:null;
    const decor=/^(back|out|cableHook|cableRing|cableClip|cablePulley|girder)/.test(o.type);
    return base||extra?{...base,...extra}:decor?{ambient:o.type==="backClock"?"clock":o.type==="outFountain"?"water":null}: {use:null};
  };

  const cleanVolume=(value,fallback)=>Number.isFinite(value)?Math.min(1,Math.max(0,value)):fallback;
  const settingsKey="stiny-audio-mix";
  let mix={effects:80,ambient:65,weather:17,music:36};
  try{mix={...mix,...JSON.parse(localStorage.getItem(settingsKey)||"{}")};}catch{}
  function setVolume(channel,value){
    if(!Object.hasOwn(mix,channel)||!Number.isFinite(value))return;
    mix[channel]=Math.min(100,Math.max(0,value));
    try{localStorage.setItem(settingsKey,JSON.stringify(mix));}catch{}
  }
  let ctx,master;
  const cache=new Map(),loops=new Map();
  let active=null,preview=null,token=0;
  function unlock(){
    const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
    if(!Audio)return;
    try{
      if(!ctx){
        ctx=new Audio();
        master=ctx.createDynamicsCompressor();
        master.threshold.value=-16;master.ratio.value=4;master.connect(ctx.destination);
      }
      if(ctx.state==="suspended")ctx.resume().catch(()=>{});
    }catch{}
  }
  if(typeof document!=="undefined"){
    for(const event of ["pointerdown","click","keydown"])document.addEventListener(event,unlock,{capture:true,passive:true});
    document.addEventListener("visibilitychange",()=>{if(document.hidden){stop();stopPreview();}});
  }

  function build(clip){
    const [a,b,c,d]=clip.parameters,kind=clip.kind;
    const loop=kind==="loop";
    const length=loop?4:a;
    const rate=22050,count=Math.round(rate*length);
    const buffer=ctx.createBuffer(1,count,rate),out=buffer.getChannelData(0);
    const wave=(hz,t)=>Math.sin(Math.PI*2*hz*t);
    let low=0,mid=0,seed=1433455+(b||0)*133+(d||0)*23;
    let drop=0;
    for(let i=0;i<count;i++){
      const t=i/rate,p=t/length;
      seed=(Math.imul(seed,1664525)+1013904223)|0;
      const noise=seed/2147483648;
      low+=(noise-low)*.042;mid+=(noise-mid)*.20;
      const grit=.45*(noise-mid)+.55*(mid-low);
      let value;
      if(kind==="impact"){
        const env=Math.exp(-p*8)*Math.min(1,t*1200);
        const ring=(wave(b,t)*.45+wave(b*1.56,t)*.20+wave(b*2.69,t)*.15);
        value=env*(ring*(1-c)+grit*c*1.9+low*.7);
      }else if(kind==="break"){
        const crackles=(Math.max(0,noise-.68)*Math.exp(-p*4)*(.55+.45*wave(31,t)));
        value=(grit*c+low*.9)*Math.exp(-p*7)+crackles+wave(b,t)*(.35-.21*c)*Math.exp(-p*11);
      }else if(kind==="sweep"){
        const phase=b*t+(c-b)*t*p/2;
        value=(wave(1,phase)*(.52-d*.44)+grit*d+low*d*.5)*Math.sin(Math.PI*p)*Math.exp(-p*2.3);
      }else if(kind==="tone"){
        const phase=b*t+(c-b)*t*p/2;
        value=(wave(1,phase)*.36+wave(1,phase*2.05)*.12+wave(1,phase*3.1)*.07)*Math.min(1,t*140)*Math.exp(-p*5);
      }else{
        if(noise>.996)drop=1;drop*=c==="metal-rain"?.94:.90;
        const pulse=.68+.18*wave(.5,t)+.12*wave(.75,t);
        if(c==="tick")value=(wave(1270,t)*.12+grit*.6)*Math.exp(-(t%.5)*74);
        else if(c==="rain"||c==="metal-rain")value=mid*.44+grit*.22+drop*(c==="metal-rain"?wave(970,t)*.4:grit*.9);
        else if(c==="water")value=low*.72+mid*.28+drop*wave(300,t)*.27;
        else if(c==="wind")value=(low+.19*mid)*pulse;
        else value=(b*mid+(a?wave(a,t)*.31+wave(a*2,t)*.07:low*.45))*pulse;
      }
      out[i]=Math.max(-1,Math.min(1,value*Math.min(1,i/180,(count-1-i)/180)));
    }
    if(loop){
      const overlap=560;
      for(let i=0;i<overlap;i++){
        const w=i/overlap,blend=out[i]*w+out[count-overlap+i]*(1-w);
        out[i]=blend;
      }
    }
    return buffer;
  }
  async function checkClip(clip){
    unlock();
    if(!ctx)return false;
    return Boolean(await load(clip.id,{soundClips:[clip]}));
  }
  function load(id,level){
    if(clips[id]){
      if(!cache.has(id)){
        const clip=clips[id];
        const ready=clip.kind==="sample"?fetch("/panacek-editor/assets/audio/"+id+".mp3?v=3")
          .then(response=>{
            if(!response.ok)throw Error("Zvuk není dostupný");
            return response.arrayBuffer();
          }).then(data=>ctx.decodeAudioData(data)).catch(()=>{cache.delete(id);return null;}):Promise.resolve(build(clip));
        cache.set(id,ready);
      }
      return cache.get(id);
    }
    const custom=customSounds(level).find(clip=>clip.id===id);
    if(!custom)return Promise.resolve(null);
    if(!cache.has(custom)){
      const encoded=custom.data.split(",")[1];
      try{
        const data=Uint8Array.from(atob(encoded),char=>char.charCodeAt(0));
        cache.set(custom,ctx.decodeAudioData(data.buffer).catch(()=>null));
      }catch{return Promise.resolve(null);}
    }
    return cache.get(custom);
  }
  function startSample(buffer,volume,pan=0,loop=false,bus="effects"){
    const node=ctx.createBufferSource(),gain=ctx.createGain(),panner=ctx.createStereoPanner?.();
    node.buffer=buffer;node.loop=loop;
    gain.gain.value=volume;
    if(panner){panner.pan.value=pan;node.connect(panner);panner.connect(gain);}
    else node.connect(gain);
    gain.connect(master||ctx.destination);
    node.onended=()=>{node.disconnect();panner?.disconnect();gain.disconnect();};
    node.start();
    return {node,gain,panner,bus};
  }
  const fade=(source,seconds=.14)=>{
    if(!source?.node)return;
    const time=ctx.currentTime;
    source.gain.gain.cancelScheduledValues(time);
    source.gain.gain.setTargetAtTime(0,time,seconds/3);
    try{source.node.stop(time+seconds);}catch{}
  };
  function stopPreview(){fade(preview,.06);preview=null;token++;}
  async function audition(id,level){
    stopPreview();unlock();const request=token;
    if(!ctx)return;
    await ctx.resume().catch(()=>{});
    const buffer=await load(id,level);
    if(request!==token||!buffer||ctx.state!=="running")return;
    preview=startSample(buffer,clips[id]?.category==="Hudba"?.28:.65);
  }
  function one(id,level,volume,pan){
    if(!id||!ctx||ctx.state!=="running"||volume<.008||!mix.effects)return;
    const scene=active,requestedAt=ctx.currentTime;
    load(id,level).then(buffer=>{
      if(buffer&&scene===active&&ctx.state==="running"&&ctx.currentTime-requestedAt<.33)
        startSample(buffer,volume*.75*mix.effects/100,pan,false);
    });
  }
  function mixLoop(key,id,level,volume,pan,bus,seen){
    if(!id||volume<.01)return;
    const scaled=volume*mix[bus]/100;
    if(scaled<.008)return;
    seen.add(key);
    let playing=loops.get(key);
    if(!playing||playing.id!==id){
      fade(playing);
      playing={id,volume:scaled,pan};
      loops.set(key,playing);
      load(id,level).then(buffer=>{
        if(!buffer||loops.get(key)!==playing||ctx.state!=="running")return;
        Object.assign(playing,startSample(buffer,0,playing.pan,true,bus));
      });
    }
    playing.volume=scaled;playing.pan=pan;
    playing.gain?.gain.setTargetAtTime(scaled,ctx.currentTime,.075);
    playing.panner?.pan.setTargetAtTime(pan,ctx.currentTime,.10);
  }
  function clearLoops(){for(const source of loops.values())fade(source);loops.clear();}
  function stop(){clearLoops();active=null;}

  function customSounds(level){
    return Array.isArray(level?.soundClips)?level.soundClips.filter(c=>c&&typeof c.id==="string"&&typeof c.label==="string"&&typeof c.data==="string"&&/^data:audio\/[a-z\d.+-]+;base64,/i.test(c.data)):[];
  }
  const valid=(id,level)=>Boolean(clips[id]||customSounds(level).some(clip=>clip.id===id));
  function soundChoice(o,event,group){
    return o?.sounds?.[event]||(event==="ambient"?null:group?.sounds?.[event]);
  }
  function selected(o,event,id,level,group){
    const choice=soundChoice(o,event,group);
    const clip=choice==="auto"?id:choice;
    return clip&&clip!=="off"&&valid(clip,level)?clip:null;
  }
  function measure(o,p,actor,group){
    if(!p)return [1,0];
    const px=Math.min(p.x+p.w,Math.max(p.x,actor.x)),py=Math.min(p.y+p.h,Math.max(p.y,actor.y-24));
    const dx=px-actor.x,dy=py-(actor.y-24);
    const reach=Number.isFinite(o.soundRadius)?Math.max(0,o.soundRadius):Number.isFinite(group?.soundRadius)?group.soundRadius:420;
    const attenuation=reach?Math.max(0,1-Math.hypot(dx,dy)/reach)**1.55:1;
    return [attenuation,reach?Math.max(-.84,Math.min(.84,dx/Math.max(150,reach*.68))):0];
  }
  function snapshot(run,o,s,config){
    const type=o.type;
    const motion=Object.hasOwn(config,"move")||["crate","metalWeight"].includes(type);
    const position=motion||s.enemy||s.hosePose?run.objectAt(o):o;
    return {position,pressed:s.pressed,active:s.active,toggled:s.toggled,used:s.usedAt,hit:s.hitAt,broken:s.brokenAt,
      gone:s.brokenAt!=null&&typeof editorBlockGone==="function"?editorBlockGone(o,s,run.time):s.brokenAt!=null,
      collected:s.collectedAt,unlocked:s.unlockedWith,phase:s.enemy?.phase,dead:s.enemy?.deadAt,firing:s.freeStream||s.flowing,
      branch:s.branch??o.startBranch,link:s.cableLink?.item,holder:s.holder,carrier:s.carrier,ring:s.ringAt,cooled:s.cooled,
      tap:s.tapId,frozen:s.freezeUntil>run.time,spinning:s.spinning,fill:s.fill,rope:s.ropeMode,eye:s.eyeId,
      tether:s.boundRopePost,angle:s.mirrorAngle??o.mirrorAngle,direction:s.direction??o.direction,
      planted:s.planted,heard:s.heardUntil,activeWater:s.hasFlow,itemFalling:s.falling,velocity:s.boulderVy||s.fallVy||0,
      powered:s.powered,field:s.enemy?.hitAt};
  }
  function update(run,paused=false){
    if(!run||!ctx||ctx.state!=="running"||document.hidden){if(active)stop();return;}
    if(paused){clearLoops();return;}
    if(active?.run!==run||run.time<active.time){
      stop();
      active={run,time:run.time,x:run.actor.x,y:run.actor.y,objects:new Map(),step:0,walk:0,weatherAt:-1,
        list:[...run.level.blocks,...run.level.objects].filter(o=>o.enabled),controlled:run.controlled};
      active.groupByMember=new Map();
      active.groupAudio=[];
      const byId=new Map(active.list.map(o=>[o.id,o]));
      for(const group of run.level.groups||[]){
        for(const id of group.members)active.groupByMember.set(id,group);
        if(group.sounds?.ambient&&group.sounds.ambient!=="off"){
          const members=group.members.map(id=>byId.get(id)).filter(Boolean);
          if(members.length)active.groupAudio.push({group,members});
        }
      }
      active.tracked=active.list.filter(o=>Object.keys(o.sounds||{}).length||
        Object.keys(active.groupByMember.get(o.id)?.sounds||{}).length);
      active.config=new Map(active.tracked.map(o=>[o.id,catalogFor(o)]));
    }
    const session=active,{level,actor}=run;
    const seen=new Set(),dt=Math.max(0,run.time-session.time);
    if(level.sound?.enabled===false){clearLoops();session.time=run.time;return;}
    function play(o,event,id,amount=1,p=o){
      const group=session.groupByMember.get(o.id);
      const [volume,pan]=measure(o,p,actor,group);
      const gain=cleanVolume(o.soundVolume,1)*cleanVolume(group?.soundVolume,1);
      one(selected(o,event,id,level,group),level,amount*volume*gain,pan);
    }
    function loop(o,event,id,gain,p=o,bus="effects"){
      const group=session.groupByMember.get(o.id);
      const [volume,pan]=measure(o,p,actor,group);
      const strength=cleanVolume(o.soundVolume,1)*cleanVolume(group?.soundVolume,1);
      mixLoop(o.id+"-"+event,selected(o,event,id,level,group),level,gain*volume*strength,pan,bus,seen);
    }
    for(const {group,members} of session.groupAudio){
      const id=group.sounds.ambient;
      if(!valid(id,level))continue;
      let volume=0,pan=0;
      for(const member of members){
        if(!member.enabled||member.sounds?.ambient||session.objects.get(member.id)?.gone)continue;
        const [near,side]=measure(group,run.objectAt(member),actor);
        if(near>volume){volume=near;pan=side;}
      }
      mixLoop("group-"+group.id,id,level,.32*volume*cleanVolume(group.soundVolume,1),pan,"ambient",seen);
    }
    for(const o of session.tracked){
      const s=run.states.get(o.id);
      if(!s||!o.enabled)continue;
      const config=session.config.get(o.id),old=session.objects.get(o.id),next=snapshot(run,o,s,config),p=next.position;
      const shifted=old&&dt>0&&Math.hypot(p.x-old.position.x,p.y-old.position.y)>.12;
      const moved=old&&(shifted||Math.abs((p.angle||0)-(old.position.angle||0))>.12||
        o.type==="weight"&&next.active||o.type==="waterWheel"&&next.spinning||
        o.type==="winch"&&next.rope||o.type==="fan"&&next.active||
        o.type==="bridge"&&Math.abs((s.value||0)-(old.extension||0))>.001||
        o.type==="waterTank"&&o.hasFloat&&Math.abs(next.fill-old.fill)>.002);
      next.extension=s.value;
      next.moved=moved?run.time:old?.moved??-Infinity;
      const moving=run.time-next.moved<.13&&next.broken==null;
      next.moving=moving;
      const event=(key,fallback=config[key],gain=1)=>{if(Object.hasOwn(config,key)||o.sounds?.[key])play(o,key,fallback,gain,p);};
      const soundLoop=(key,id=config[key],gain=.36)=>{if(id||o.sounds?.[key])loop(o,key,id,gain,p);};
      if(old){
        if(next.broken!=null&&next.broken!==old.broken&&!next.gone)event("crack","creak",.45);
        if(next.gone&&!old.gone)event("break","break-"+material(o));
        else if(next.hit>old.hit)event("hit","hit-"+material(o),.72);
        if(next.collected!=null&&next.collected!==old.collected)event("collect");
        if(next.pressed!==old.pressed||next.toggled!==old.toggled||
          ["laser","gate","shadowGate","spikes","freezer","beamSource"].includes(o.type)&&next.active!==old.active){
          const on=["laser","gate","shadowGate","spikes","freezer","beamSource"].includes(o.type)?next.active:next.pressed||next.toggled;
          event(on?"on":"off",undefined,.65);
          if(o.type==="checkpoint"&&next.pressed)event("activate");
          if(o.type==="shadowModePad"&&next.pressed)event("activate");
        }
        if(next.used>old.used&&["spring","dropChute"].includes(o.type))event("use");
        if(next.unlocked&&!old.unlocked)event("unlock");
        if(moving&&!old.moving)event("moveOn",undefined,.68);
        if(!moving&&old.moving)event("moveOff",undefined,.64);
        if(old.velocity>140&&next.velocity<=0||o.type==="dropBlock"&&old.moving&&!moving&&next.extension>.9)
          event("impact","land-"+material(o));
        if(next.branch!==old.branch||next.angle!==old.angle||next.direction!==old.direction||
          next.ring!==old.ring||next.planted&&!old.planted)event("use");
        if(next.link!==old.link||next.tap!==old.tap||next.eye!==old.eye||next.carrier!==old.carrier||next.tether!==old.tether){
          const attached=next.link||next.tap||next.eye||next.tether||next.carrier!=null;
          event(attached?"attach":"detach");
        }
        if(next.firing!==old.firing)event(next.firing?"on":"off");
        if(next.frozen!==old.frozen)event(next.frozen?"freeze":"thaw");
        if(next.cooled&&!old.cooled)event("steam");
        if(next.phase!==old.phase&&next.phase){
          if(next.phase==="windup")event("windup");
          else if(next.phase==="impact")event("impact");
          else if(next.phase!=="walk")event("attack");
        }
        if(next.dead!=null&&next.dead!==old.dead)event("defeat");
        if(next.field!==old.field)event("hit");
        if(o.type==="planter"&&next.pressed&&!old.pressed)event("grow");
      }
      if(moving){soundLoop("move");if(["crate","metalWeight"].includes(o.type))soundLoop("slide");}
      const ambient=o.type==="laser"||["wind","updraft","airDuct","lava","freezer"].includes(o.type)?next.active&&!next.cooled:
        ["waterTap","waterHose"].includes(o.type)?next.firing:
        o.type==="timedButton"?next.pressed:
        o.type==="waterSplitter"?next.activeWater:
        o.type==="waterTank"?Math.abs((next.fill??0)-(old?.fill??next.fill??0))>.003:
        o.type==="water"?true:
        ["cableInput","socket"].includes(o.type)?next.toggled:
        o.type==="powerRouter"?next.powered:
        o.type==="magnet"?next.active&&o.mounted||next.carrier!=null:true;
      if(ambient&&(config.ambient||o.sounds?.ambient))loop(o,"ambient",config.ambient,.32,p,"ambient");
      session.objects.set(o.id,next);
    }
    const saw=run.action?.kind==="saw"&&run.action.stoppedAt===undefined
      ?level.objects.find(o=>o.id===run.action.toolId):null;
    if(session.saw&&session.saw!==saw)play(session.saw,"off","metal-stop",.64,null);
    if(saw&&saw!==session.saw)play(saw,"on","metal-start",.62,null);
    if(saw)loop(saw,"move","motor",.5,null);
    session.saw=saw;
    if(session.time!==run.time){
      const distance=session.controlled===run.controlled?Math.hypot(actor.x-session.x,actor.y-session.y):0;
      const surface=actor.ropeClimb?level.objects.find(o=>o.id===actor.ropeClimb.id):
        run.surface||actor.surface;
      const m=material(surface);
      const stepType=defaultSteps(m);
      const surfaceGroup=session.groupByMember.get(surface?.id);
      if(soundChoice(surface,"step",surfaceGroup)==="auto"&&stepType!==session.preloadedSteps){
        session.preloadedSteps=stepType;
        for(let i=1;i<=3;i++)load("step-"+stepType+"-"+i,level);
      }
      if(soundChoice(surface,"land",surfaceGroup)==="auto"&&m!==session.preloadedLanding){
        session.preloadedLanding=m;
        load("land-"+m,level);
      }
      const walking=actor.grounded&&Math.abs(actor.vx||0)>10&&Math.abs(actor.x-session.x)>.4&&
        !["slide","groundSlide"].includes(actor.motion);
      if((walking||actor.climbing||actor.ropeClimb)&&distance<65){
        const stride=actor.crouch?44:actor.climbing||actor.ropeClimb?48:68;
        if(!session.walking)session.walk=Math.max(session.walk,stride*.55);
        session.walk+=distance;
        if(session.walk>=stride&&run.time-(session.lastStep??-Infinity)>=.20){
          session.walk-=stride;session.lastStep=run.time;
          const clip=actor.ropeClimb?"rope":"step-"+stepType+"-"+(session.step++%3+1);
          const accent=session.step%2?.94:1;
          play(surface||{},"step",clip,(actor.crouch?.43:run.controlled===1?.48:.76)*accent,null);
        }
      }else if(!actor.grounded||distance>=65)session.walk=0;
      session.walking=walking||Boolean(actor.climbing||actor.ropeClimb);
      if(actor.grounded&&!session.grounded&&session.vy>80)play(surface||{},"land","land-"+m,Math.min(1,session.vy/350),null);
      if(!actor.grounded&&session.grounded&&actor.vy<-120)play(level.start||{},"jump","swing",.45,null);
      if(actor.groundSlide?.until>run.time&&surface)loop(surface,"slide","scrape",.21);
      const water=run.waterAt?.(actor)||run.zoneAt?.(actor,"water")||run.zoneAt?.(actor,"waterTank");
      if(Boolean(water)!==Boolean(session.water))play(water||session.water||{},water?"enter":"exit","splash",.65,null);
      if(actor.ropeClimb?.id!==session.rope&&session.time>0){
        const id=actor.ropeClimb?.id||session.rope,rope=level.objects.find(o=>o.id===id);
        play(rope||{},actor.ropeClimb?"enter":"exit",actor.ropeClimb?"rope":"click-off",.62,null);
      }
      if(run.action?.start!==session.action&&["wand","throw","break"].includes(run.action?.kind)){
        const key=run.action.kind==="wand"?"magicWand":run.action.kind==="throw"?"throwStone":run.action.tool;
        const tool=run.lastCollectedOfType?.(key);
        play(tool||{},"fire",key==="magicWand"?"flash":"swing",.62,null);
      }
      if(run.deaths>(session.deaths??0)){
        const death=run.elementDeath?.kind;
        const source=session.list.find(o=>o.type===death&&measure(o,o,actor)[0]>.4);
        if(source)play(source,"hit",death==="water"?"splash":death==="lava"||death==="scald"?"hot":"hurt",1,null);
        else if(level.start?.sounds?.hurt)play(level.start,"hurt","hurt",1,null);
        else one("hurt",level,1,0);
      }
      if(session.controlled!==run.controlled){
        const device=session.list.find(o=>["beacon","shadowModePad","light"].includes(o.type)&&measure({...o,soundRadius:80},o,actor)[0]>.6);
        play(device||{},"activate","flash",.63,null);
      }
      if(actor.portalLock&&!session.portal&&distance>70&&session.controlled===run.controlled){
        const findPortal=(x,y)=>level.objects.filter(o=>o.enabled&&o.type==="portal").sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];
        play(findPortal(session.x,session.y)||{},"enter","portal",.60,null);
        play(findPortal(actor.x,actor.y)||{},"exit","flash",.47,null);
      }
      if(run.activeHint&&run.activeHint!==session.hint){
        const hint=typeof run.activeHint==="object"?run.activeHint:session.list.find(o=>o.type==="hint"&&measure({...o,soundRadius:110},o,actor)[0]>.55);
        play(hint||{},"activate","hint",.34,null);
      }
      if(run.accessFeedback&&run.accessFeedback.start!==session.access){
        const device=session.list.find(o=>["keyGate","socket","cableInput"].includes(o.type)&&measure({...o,soundRadius:85},o,actor)[0]>.55);
        play(device||{},"denied","denied",.58,null);
      }
      if(run.soundDenied&&run.soundDenied!==session.denied){
        const device=session.list.find(o=>o.id===run.soundDenied.id);
        play(device||{},"denied","denied",.58,null);
      }
      if(run.won&&!session.won)play(level.goal||{},"finish","win",1,null);
      Object.assign(session,{time:run.time,x:actor.x,y:actor.y,vy:actor.vy,grounded:actor.grounded,controlled:run.controlled,
        water,rope:actor.ropeClimb?.id,action:run.action?.start,deaths:run.deaths,portal:actor.portalLock,hint:run.activeHint,access:run.accessFeedback?.start,denied:run.soundDenied,won:run.won});
    }
    if(run.time>=session.weatherAt){
      session.weatherAt=run.time+.11;
      session.roof=session.list.find(o=>actor.x>=o.x&&actor.x<=o.x+o.w&&o.y+o.h<actor.y-50&&!o.weatherPassThrough&&
        run.states.get(o.id)?.brokenAt==null&&["block","bridge","moving","oneWay","lift"].includes(o.type));
    }
    if(!run.won){
      const localWeather=(level.weather||[]).filter(effect=>effect.enabled&&(!effect.area||
        actor.x>=effect.area.x&&actor.x<=effect.area.x+effect.area.w&&actor.y>=effect.area.y&&actor.y<=effect.area.y+effect.area.h));
      const localReplacement=localWeather.some(effect=>effect.area&&effect.replace);
      for(const effect of localWeather){
        if(!effect.area&&localReplacement||!effect.enabled||effect.sound==="off"||!["rain","wind","blizzard","snow"].includes(effect.type)&&!effect.sound)continue;
        const roof=effect.shelter?session.roof:null;
        const fallback=effect.type==="rain"?roof?(material(roof)==="metal"?"rain-metal":"rain-roof"):"rain":
          effect.type==="snow"?null:effect.type;
        const id=valid(effect.sound,level)?effect.sound:fallback;
        mixLoop("weather-"+effect.id,id,level,(effect.intensity??50)/100*(roof?.26:.48),0,"weather",seen);
      }
      if(valid(level.sound?.music,level))mixLoop("music",level.sound.music,level,.82,0,"music",seen);
    }
    for(const [key,source] of loops)if(!seen.has(key)){fade(source,key==="music"?.65:.16);loops.delete(key);}
  }
  function eventDefault(o,key,value){
    const type=material(o);
    return key==="step"?(o.type==="rope"?"rope":"step-"+defaultSteps(type)+"-1"):key==="land"?"land-"+type:
      key==="break"?"break-"+type:key==="hit"&&["block","crumble","crate","metalWeight","snowGlobe"].includes(o.type)?"hit-"+type:value;
  }
  function choices(level,category){
    return [...Object.entries(clips).filter(([,clip])=>!category||[category].flat().includes(clip.category))
      .map(([id,clip])=>[id,clip.category+" · "+clip.label]),...customSounds(level).map(clip=>[clip.id,"Vlastní · "+clip.label])];
  }
  return {update,stop,unlock,setVolume,mix,audition,stopPreview,choices,clips,customSounds,catalogFor,descriptions,checkClip,eventDefault};
})();
