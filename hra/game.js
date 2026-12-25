"use strict";
// Safari can ignore viewport zoom limits in a regular browser tab.
for(const type of ["gesturestart","gesturechange"]){
  document.addEventListener(type,event=>event.preventDefault(),{passive:false});
}
document.addEventListener("wheel",event=>{
  if(event.ctrlKey||event.metaKey)event.preventDefault();
},{passive:false});

document.addEventListener("keydown",event=>{
  if((event.ctrlKey||event.metaKey)&&["+", "=", "-", "0"].includes(event.key))event.preventDefault();
});

const byId=id=>document.getElementById(id);
const gameArtGate=typeof SceneArt!=="undefined"?SceneArt.gate(byId("world")):null;
function read(key){try{return JSON.parse(localStorage.getItem(key))||{};}catch{return {};}}
const outfit={...baseAvatar,shirt:"stripes",shirtColor:"#be484f"};
const settings=read("stiny-settings");
function remember(key,data){try{localStorage.setItem(key,JSON.stringify(data));}catch{}}
const groups=[["Hlava",["cap"]],["Trup",["shirt"]],["Nohy",["pants"]],["Boty",["boots"]],["Doplňky",["scarf","watch"]]];
const rig=EditorPuppetV82;
let activeOutfitTab=0,shadowTab=false,wardrobeReady=false,previewRevision=0,profileLoaded=false;
const materials=ShadowMaterials.presets;
const catalog=rig.options();
const defaultPainted=()=>({shirt:{id:"shirt-striped",colors:["#ed6878","#f8e9ca"]}});
const legacyMap={hat:{cap:"cap-classic",cowboy:"hat-felt",wizard:"hat-wizard",top:"hat-felt",beanie:"cap-classic"},novelty:{frog:"hat-frog",duck:"hat-duck",bunny:"hat-bunny-ears",crown:"crown-royal",cone:"hat-traffic-cone"},shirt:{stripes:"shirt-striped",plain:"shirt-striped",dots:"shirt-striped",star:"shirt-sun",festive:"shirt-knit-sweater",hoodie:"shirt-hoodie",denim:"shirt-quilted-jacket",tux:"shirt-blazer"},pants:{jeans:"pants-denim",plain:"pants-joggers",shorts:"pants-green",stripes:"pants-loose"},shoes:{boots:"shoes-wellies",winter:"shoes-wellies",skates:"shoes-ice-skates",slippers:"shoes-slides",plain:"shoes-high"},neck:{scarf:"scarf-knit",bow:"bow-meadow"}};
function legacyPainted(saved){
 const result={};for(const [key,part] of [["hat","cap"],["novelty","cap"],["shirt","shirt"],["pants","pants"],["shoes","boots"],["neck","scarf"]]){
  const id=legacyMap[key]?.[saved[key]];if(id)result[part]={id,colors:[saved[key+"Color"]]};}
 return result;
}
let paintedOutfit=defaultPainted(),shadowMaterial="original";
function button(label,click){const b=document.createElement("button");b.textContent=label;b.onclick=click;return b;}
let closetFacing=0;
function portrait(){
 if(!wardrobeReady)return;
 const c=byId("doll"),ctx=c.getContext("2d"),density=Math.min(3,Math.max(2,window.devicePixelRatio||1)),stage=c.parentElement;
 const w=stage.clientWidth||210,h=stage.clientHeight||230;
 c.width=Math.round(w*density);c.height=Math.round(h*density);ctx.scale(density,density);
 rig.wardrobeStage(ctx,w,h,shadowTab,shadowMaterial,closetFacing);
 c.setAttribute("aria-label",(shadowTab?"Stín":"Panáček")+" "+({"-1":"zleva",0:"zepředu",1:"zprava",2:"zezadu"}[closetFacing]));
}
const closetViews=byId("doll-views");
closetViews.addEventListener("click",event=>{const b=event.target.closest("button[data-facing]");if(!b)return;closetFacing=Number(b.dataset.facing);for(const view of closetViews.children)view.setAttribute("aria-pressed",String(view===b));portrait()});
if(typeof ResizeObserver!=="undefined")new ResizeObserver(()=>{if(!byId("closet").hidden)portrait()}).observe(byId("doll").parentElement);
async function applyPainted(){
 for(const part of groups.flatMap(g=>g[1])){
  const entry=paintedOutfit[part];await rig.choose(part,entry?.id);
  if(entry)entry.colors?.forEach((value,i)=>rig.color(entry.id,i,value));
 }
 rig.setShadowMaterial(shadowMaterial);
}
function paletteButtons(part){
 const entry=rig.appearance(part);if(!entry?.colors)return [];
 return [avatarPalette,avatarDetailPalette].map((palette,i)=>{
  const row=document.createElement("div");row.className="wardrobe-colors";const label=document.createElement("small");label.textContent=i?"Detail":"Hlavní";row.append(label);
  palette.forEach(([name,color])=>{const b=button("",()=>{rig.color(entry.id,i,color);const v=rig.appearance(part);paintedOutfit[part]={id:v.id,colors:v.colors.slice()};portrait();showItems(activeOutfitTab);saveOutfit()});b.style.background=color;b.title=name;b.setAttribute("aria-label",name);b.setAttribute("aria-pressed",String(entry.colors[i]===color));row.append(b)});return row;
 });
}
function showItems(index){
 activeOutfitTab=index;const revision=++previewRevision;
 const parts=byId("parts"),options=byId("options"),palette=byId("wardrobe-palette");
 byId("puppet-tab").setAttribute("aria-pressed",String(!shadowTab));byId("shadow-tab").setAttribute("aria-pressed",String(shadowTab));parts.hidden=shadowTab;palette.hidden=shadowTab;byId("remove-item").hidden=shadowTab;byId("save-outfit").textContent=shadowTab?"Uložit stín":"Uložit outfit";
 if(!wardrobeReady){options.textContent="Načítám nové malované prvky…";return}
 if(shadowTab){
  options.replaceChildren(...materials.map(p=>{const b=button(p.name,()=>{shadowMaterial=p.id;rig.setShadowMaterial(p.id);portrait();showItems(index);saveOutfit()});b.setAttribute("aria-pressed",String(p.id===shadowMaterial));
  const c=document.createElement("canvas");c.width=140;c.height=140;rig.wardrobePreview(c.getContext("2d"),70,129,2.7,true,p.id);b.prepend(c);return b;}));return;
 }
 const keys=groups[index][1];
 for(const tab of parts.children)tab.setAttribute("aria-pressed",String(Number(tab.dataset.part)===index));
 const active=keys.find(k=>paintedOutfit[k]);palette.replaceChildren(...(active?paletteButtons(active):[]));
 options.replaceChildren(...catalog.filter(item=>keys.includes(item.part)).map(item=>{
  const b=button(item.name,async()=>{if(!await rig.choose(item.part,item.id))return;const state=rig.appearance(item.part);paintedOutfit[item.part]={id:item.id,colors:state.colors.slice()};portrait();showItems(index);saveOutfit()});
  b.setAttribute("aria-pressed",String(paintedOutfit[item.part]?.id===item.id));rig.wardrobeThumbnail(item.id).then(img=>{if(img&&revision===previewRevision&&b.isConnected)b.prepend(img)}).catch(()=>{});return b;
 }));
 byId("remove-item").onclick=async()=>{for(const key of keys){await rig.choose(key,null);delete paintedOutfit[key]}portrait();showItems(index);saveOutfit()};
}
byId("parts").append(...groups.map(([label],index)=>{const tab=button(label,()=>{byId("options").scrollTop=0;showItems(index);});tab.dataset.part=index;return tab;}));
byId("puppet-tab").onclick=()=>{shadowTab=false;showItems(activeOutfitTab);portrait()};
byId("shadow-tab").onclick=()=>{shadowTab=true;showItems(activeOutfitTab);portrait()};
showItems(0);
async function profileRequest(url,data){
  const response=await fetch(url,data===undefined?{cache:"no-store"}:{
    method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)
  });
  if(!response.ok)throw new Error("Uložení profilu se nezdařilo.");
  return response.json();
}
let outfitQueue=Promise.resolve(),outfitRevision=0;
function saveOutfit(){
  const status=byId("outfit-status");
  if(!profileLoaded){status.textContent="Profil ještě není načten; změna se neuložila.";return;}
  const revision=++outfitRevision,snapshot={...outfit,paintedOutfit:JSON.parse(JSON.stringify(paintedOutfit)),shadowMaterial};
  status.textContent="Ukládám…";
  outfitQueue=outfitQueue.then(async()=>{
    try{
      await profileRequest("/api/appearance",snapshot);
      if(revision===outfitRevision)status.textContent="Uloženo do profilu";
    }catch{
      if(revision===outfitRevision)status.textContent="Uložení selhalo. Zkus to znovu.";
    }
  });
}
byId("save-outfit").onclick=saveOutfit;
Promise.all([rig.prepareFirst(),profileRequest("/api/appearance").then(saved=>{profileLoaded=true;return saved}).catch(()=>null)]).then(async([_,saved])=>{
 if(saved){Object.assign(outfit,saved);paintedOutfit=saved.paintedOutfit??legacyPainted(saved);shadowMaterial=materials.some(p=>p.id===saved.shadowMaterial)?saved.shadowMaterial:"original";}
 await applyPainted();wardrobeReady=true;portrait();showItems(activeOutfitTab);
 const warm=()=>rig.warm();if(typeof requestIdleCallback==="function")requestIdleCallback(warm,{timeout:1800});else setTimeout(warm,100);
 if(!profileLoaded)byId("outfit-status").textContent="Profil nedostupný – změny zůstávají jen v náhledu.";
}).catch(error=>{console.error(error);byId("outfit-status").textContent="Nové prvky se nepodařilo načíst.";});
const motion=byId("motion");
motion.checked=Boolean(settings.motion);
document.body.classList.toggle("reduce",motion.checked);
motion.onchange=()=>{
  settings.motion=motion.checked;
  document.body.classList.toggle("reduce",motion.checked);
  remember("stiny-settings",settings);
};
const effects=byId("effects");
effects.value=settings.effects??80;
effects.oninput=()=>{byId("volume").textContent=effects.value+" %";settings.effects=Number(effects.value);gameAudio.setVolume("effects",settings.effects);remember("stiny-settings",settings);};
effects.oninput();
for(const channel of ["ambient","weather","music"]){
  const input=byId("sound-"+channel),text=byId("sound-"+channel+"-value");
  input.value=gameAudio.mix[channel];
  input.oninput=()=>{text.value=input.value+" %";gameAudio.setVolume(channel,Number(input.value));};
  input.oninput();
}
let audio;
document.addEventListener("click",event=>{
  if(!event.target.closest("button")||!Number(effects.value))return;
  const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
  audio??=new Audio();audio.resume().catch(()=>{});
  const tone=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime;
  tone.frequency.setValueAtTime(420,now);tone.frequency.exponentialRampToValueAtTime(580,now+.065);
  gain.gain.setValueAtTime(Number(effects.value)*.0004,now);gain.gain.exponentialRampToValueAtTime(.0001,now+.09);
  tone.connect(gain);gain.connect(audio.destination);tone.start();tone.stop(now+.1);
});
const mapScroll=byId("map-scroll"),mapTrack=byId("map-track");
const releasesUrl="/panacek-editor/hra/api/releases";
const mapWorldPicker=byId("map-world");
const mapBackgrounds=["rooftops","waterworks","glasshouse","factory","cave","rainCity","harbor","winterStation","magicForest","observatory"];
let mapWorld=1,mapReleases=[],mapCompleted=new Map(),mapProgressKnown=false;
const trainingRequired=()=>!read("stiny-first-tutorial").completed&&mapCompleted.size===0;
const numberOnMap=(world,slot)=>(world-1)*10+slot;
const worldName=world=>world===1?"Svět 1 · Noční střechy":"Svět "+world;
const levelAt=(world,slot)=>readReleases("?world="+world+"&slot="+slot);
async function readReleases(query=""){
  const response=await fetch(releasesUrl+query,{credentials:"include",cache:"no-store"});
  if(!response.ok)throw new Error("Vydané levely se nepodařilo načíst. Zkus mapu otevřít znovu.");
  return response.json();
}
async function refreshReleasedLevels(){
  const status=byId("map-status");
  status.hidden=true;
  try{
    const [rows,progress]=await Promise.all([
      readReleases("?world=all"),profileRequest("/panacek-editor/hra/api/progress?ratings=1").catch(()=>null)
    ]);
    mapReleases=rows;
    if(progress){mapProgressKnown=true;mapCompleted=new Map(progress.map(row=>[row.level_id,row.stars]));}
    const worlds=[...new Set([1,...rows.map(row=>row.world)])].sort((a,b)=>a-b);
    mapWorldPicker.replaceChildren(...worlds.map(world=>new Option(worldName(world),String(world))));
    mapWorldPicker.hidden=worlds.length===1;
    updateMapWorld(worlds.includes(mapWorld)?mapWorld:1,false);
  }catch{
    status.textContent="Vydané levely se nepodařilo načíst.";
    status.hidden=false;
  }
}
function updateMapWorld(world,resetScroll=true){
  mapWorld=world;mapWorldPicker.value=String(world);
  mapTrack.classList.toggle("map-with-training",world===1);
  trainingNode.hidden=world!==1;
  const needsTraining=trainingRequired();
  trainingNode.classList.toggle("map-training-needed",needsTraining);
  trainingNode.setAttribute("aria-label",needsTraining?"0 · Výcvik ovládání · začni tady":"0 · Výcvik ovládání");
  trainingNode.querySelector("small").textContent=needsTraining?"Začni tady":"Výcvik";
  byId("map").querySelector(".map-board").style.setProperty("--map-background","url(/panacek-editor/assets/backgrounds/"+mapBackgrounds[world-1]+".webp)");
  for(const [i,node] of mapNodes.entries()){
    const slot=i+1,number=numberOnMap(world,slot);
    const row=mapReleases.find(item=>item.world===world&&item.slot===slot);
    node.firstChild.textContent=String(number);
    node.querySelector(".map-lock").hidden=Boolean(row)&&!needsTraining;
    const done=Boolean(row&&mapCompleted.has(row.level_id));
    const rating=row?mapCompleted.get(row.level_id):null;
    const rated=Number.isInteger(rating);
    const stars=node.querySelector(".map-stars");
    stars.hidden=!rated;
    for(const [index,star] of Array.from(stars.children).entries())star.classList.toggle("earned",index<rating);
    node.querySelector(".map-completed").hidden=!done||rated;
    node.setAttribute("aria-label",row?number+" · "+row.name+(done?" · dokončeno":"")+(rated?" · "+rating+" ze 3 hvězd":""):"Level "+number+" – zamčeno");
    node.title=row?.name||"";
    if(resetScroll)node.setAttribute("aria-pressed",String(i===0&&!needsTraining));
  }
  worldGate.disabled=!mapReleases.some(row=>row.world>world);
  if(resetScroll)mapScroll.scrollLeft=0;
}
mapWorldPicker.onchange=()=>updateMapWorld(Number(mapWorldPicker.value));
const lock='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M8 11V8a4 4 0 0 1 8 0v3"/><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M12 14v3"/></svg>';
const mapNodes=Array.from({length:10},(_,i)=>{
  const title="Level "+(i+1);
  const node=button(i+1,async()=>{
    if(suppressMapClick)return;
    mapNodes.forEach(item=>item.setAttribute("aria-pressed",String(item===node)));
    const world=mapWorld;
    if(!mapReleases.some(row=>row.world===world&&row.slot===i+1))return;
    const status=byId("map-status");
    try{
      node.disabled=true;
      if(!mapProgressKnown&&!read("stiny-first-tutorial").completed){
        const progress=await profileRequest("/panacek-editor/hra/api/progress");
        mapProgressKnown=true;
        for(const id of progress)if(!mapCompleted.has(id))mapCompleted.set(id,null);
      }
      if(byId("map").hidden||mapWorld!==world)return;
      if(trainingRequired()){startFirstTutorial();return;}
      const snapshot=await levelAt(world,i+1);
      if(!byId("map").hidden&&mapWorld===world)start(world,i+1,snapshot);
    }catch{
      status.textContent="Level už není dostupný nebo se ho nepodařilo načíst.";
      status.hidden=false;
    }finally{node.disabled=false;}
  });
  node.className="map-node";
  node.setAttribute("aria-label",title+" – zamčeno");
  node.setAttribute("aria-pressed",String(i===0));
  const badge=document.createElement("span");badge.className="map-lock";badge.innerHTML=lock;node.append(badge);
  const done=document.createElement("span");done.className="map-lock map-completed";done.hidden=true;done.setAttribute("aria-hidden","true");done.textContent="✓";node.append(done);
  const stars=document.createElement("span");stars.className="map-stars";stars.hidden=true;stars.setAttribute("aria-hidden","true");
  stars.innerHTML=Array.from({length:3},()=>'<svg viewBox="0 0 100 100"><path d="'+completionStarPath+'"/></svg>').join("");
  node.append(stars);
  return node;
});
const worldGate=button("",()=>{
  if(suppressMapClick)return;
  const next=mapReleases.find(row=>row.world>mapWorld);
  if(next)updateMapWorld(next.world);
});
worldGate.className="map-world-gate";
worldGate.disabled=true;
worldGate.setAttribute("aria-label","Brána do dalšího světa");
const trainingNode=button("0",()=>{
  if(!suppressMapClick)startFirstTutorial();
});
trainingNode.className="map-node map-training-node";
const trainingLabel=document.createElement("small");
trainingLabel.textContent="Výcvik";trainingNode.append(trainingLabel);
mapTrack.append(trainingNode,...mapNodes,worldGate);
updateMapWorld(1,false);
const prev=byId("map-prev"),next=byId("map-next");
function mapArrows(){
  prev.disabled=mapScroll.scrollLeft<=1;
  next.disabled=mapScroll.scrollLeft+mapScroll.clientWidth>=mapScroll.scrollWidth-1;
}
const pageMap=direction=>mapScroll.scrollBy({left:direction*mapScroll.clientWidth*.8,behavior:settings.motion?"instant":"smooth"});
prev.onclick=()=>pageMap(-1);next.onclick=()=>pageMap(1);
mapScroll.addEventListener("scroll",mapArrows,{passive:true});
new ResizeObserver(mapArrows).observe(mapScroll);
let mapDrag,suppressMapClick=false;
function mapAxis(event){
  const sideways=matchMedia("(orientation: portrait) and (pointer: coarse)").matches;
  return sideways?event.clientY:event.clientX;
}
mapScroll.addEventListener("pointerdown",event=>{
  if(!event.isPrimary||event.button!==0)return;
  suppressMapClick=false;
  mapDrag={id:event.pointerId,start:mapAxis(event),left:mapScroll.scrollLeft};
});
mapScroll.addEventListener("pointermove",event=>{
  if(mapDrag?.id!==event.pointerId)return;
  const shift=mapAxis(event)-mapDrag.start;
  if(!suppressMapClick&&Math.abs(shift)<7)return;
  if(!suppressMapClick)mapScroll.setPointerCapture(event.pointerId);
  suppressMapClick=true;
  mapScroll.scrollLeft=mapDrag.left-shift;
});
function endMapDrag(event){
  if(mapDrag?.id!==event.pointerId)return;
  mapDrag=null;
  setTimeout(()=>{if(!mapDrag)suppressMapClick=false;},0);
}
mapScroll.addEventListener("pointerup",endMapDrag);
mapScroll.addEventListener("pointercancel",endMapDrag);
mapScroll.addEventListener("pointerleave",event=>{if(!suppressMapClick)endMapDrag(event);});
let run=null,levelId,levelWorld,releasedSnapshot,pressed={},jump=false,slidePressed=false,use=false,switchPressed=false,climbPressed=false,anchorPressed=false,throwPressed=false,wandPressed=false,frame=0,last=0;
const playScreen=byId("play"),overviewButton=byId("level-overview");
let firstTutorialSession=null;
const trainingPreview=new URLSearchParams(location.search).get("nacvik")==="editor"&&window.parent!==window;
let previewTrainingSource=null;
const trainingCard=byId("first-tutorial-card");
const trainingKeys={left:"←",right:"→",up:"↑ / mezerník",down:"↓",slide:"Shift",
  climb:"W",switch:"Q",anchor:"T",use:"E",dropHose:"R",throw:"F",wand:"S",
  overview:"M",pause:"Esc",resume:"Esc"};
let highlightedTrainingControls=[];

function trainingControl(action){
  if(action==="overview")return overviewButton;
  if(action==="pause")return pauseButton;
  if(action==="resume")return byId("pause-continue");
  if(action==="checkpoint")return byId("pause-checkpoint");
  if(action==="gear"||action==="collectibles")return playScreen.querySelector('[data-pocket="'+action+'"]');
  return playScreen.querySelector('[data-key="'+action+'"]');
}
function paintTrainingLesson(){
  for(const control of highlightedTrainingControls)control.classList.remove("training-highlight");
  const lesson=firstTutorialSession?.steps[firstTutorialSession.index];
  trainingCard.hidden=!lesson;
  highlightedTrainingControls=[];
  if(!lesson)return;
  const mobile=signTouchViewport.matches;
  const key=byId("first-tutorial-key");
  const actions=[lesson.action,lesson.also].filter(Boolean);
  key.textContent=actions.map(action=>trainingKeys[action]).filter(Boolean).map(value=>value).join(" + ");
  key.hidden=mobile||!key.textContent;
  byId("first-tutorial-title").textContent=lesson.name;
  byId("first-tutorial-text").textContent=lesson.text;
  const hudActions=new Set(["pause","resume","checkpoint","gear","collectibles","overview"]);
  highlightedTrainingControls=actions.filter(action=>mobile||hudActions.has(action)).map(trainingControl).filter(Boolean);
  if(!key.hidden)highlightedTrainingControls.push(key);
  for(const control of highlightedTrainingControls)control.classList.add("training-highlight");
}
function trainingEvent(event){
  if(firstTutorialSession&&advanceFirstTutorial(firstTutorialSession,event))paintTrainingLesson();
}
async function startFirstTutorial(){
  const navigation=++playNavigation;
  let source=firstTutorialSession?.source;
  if(!source){
    try{
      const response=await fetch(releasesUrl+"?tutorial=1",{credentials:"include",cache:"no-store",signal:AbortSignal.timeout(6000)});
      if(response.ok){
        const published=await response.json();
        if(!trainingProblem(published.level))source=published;
      }
    }catch{}
  }
  if(navigation!==playNavigation)return;
  playFirstTutorial(source??{level:firstTutorialLevel(),name:"Výcvik Panáčka a Stínu"});
}
function reportLevelCompatibility(error){
  if(error.code!=="LEVEL_UNSUPPORTED")throw error;
  const status=byId(!byId("home").hidden?"continue-status":!byId("map").hidden?"map-status":"checkpoint-sync");
  status.textContent=error.message;status.hidden=false;
}
function playFirstTutorial(source){
  let level;
  try{level=editorNormalizeLevel(source.level);}catch(error){reportLevelCompatibility(error);return;}
  ++playNavigation;
  show("play");
  levelId=0;levelWorld=1;releasedSnapshot=null;
  run=new EditorLevelRuntime(level);
  firstTutorialSession={run,index:0,goalX:run.level.goal.x,steps:run.level.training.steps,source};
  run.level.goal.x=-200;
  prepareFirstTutorial(firstTutorialSession);
  last=0;
  clearPlayInput();
  activeCheckpoint=null;savedCheckpointId=null;
  byId("end").hidden=true;byId("progress-status").hidden=true;byId("save-progress").hidden=true;
  byId("checkpoint-sync").textContent="";
  switchNotice.hidden=true;
  updateEditorSignCard(playSign,null);
  updatePlayPockets();
  paintTrainingLesson();
  byId("world").focus({preventScroll:true});
  frame=requestAnimationFrame(draw);
}
for(const button of document.querySelectorAll("[data-first-tutorial]"))button.onclick=startFirstTutorial;
if(trainingPreview){
  window.addEventListener("message",event=>{
    if(event.source!==window.parent||event.origin!==location.origin||event.data?.type!=="stiny-training-draft")return;
    if(trainingProblem(event.data.level))return;
    previewTrainingSource={level:event.data.level,name:event.data.name};
    playFirstTutorial(previewTrainingSource);
  });
  window.parent.postMessage({type:"stiny-training-ready"},location.origin);
}

let overview=false;
const playPocket=byId("play-pocket"),pocketButtons=[...playScreen.querySelectorAll("[data-pocket]")];
const pocketBackground=[byId("world"),playScreen.querySelector(".hud"),playScreen.querySelector(".touch")];
let pocketState;
function clearPlayInput(){
  pressed={};jump=false;slidePressed=false;use=false;switchPressed=false;climbPressed=false;anchorPressed=false;throwPressed=false;wandPressed=false;
  last=0;
}
function updatePlayPockets(){
  if(pocketState?.run===run&&pocketState.collected===run.collected.size&&pocketState.spent===run.spentPower.size&&pocketState.matchUsage===run.matchUsage)return;
  const groups=gameInventory(run);
  pocketState={run,collected:run.collected.size,spent:run.spentPower.size,matchUsage:run.matchUsage};
  for(const button of pocketButtons){
    renderGamePocket(button,groups[button.dataset.pocket],run.level.setting);
  }
}
function openPlayPocket(group){
  if(!run||overview||!byId("end").hidden)return;
  clearPlayInput();
  const gear=group==="gear",items=gameInventory(run)[group];
  byId("play-pocket-title").textContent=gear?"Pomůcky":"Sběratelské předměty";
  const empty=byId("play-pocket-empty");
  empty.hidden=items.length>0;
  empty.textContent=gear?"Zatím nemáš žádné vybavení.":"V tomto levelu zatím nemáš žádné sběratelské předměty.";
  renderGameInventory(byId("play-pocket-items"),items,run.level.setting,()=>{
    playPocket.close();
    throwPressed=true;
  });
  playPocket.show();
  trainingEvent(group);
  for(const element of pocketBackground)element.inert=true;
  byId("close-pocket").focus({preventScroll:true});
}
for(const button of pocketButtons)button.onclick=()=>openPlayPocket(button.dataset.pocket);
byId("close-pocket").onclick=()=>playPocket.close();
playPocket.addEventListener("close",()=>{
  for(const element of pocketBackground)element.inert=false;
  if(run)byId("world").focus({preventScroll:true});
});
const pausePanel=byId("pause-panel"),pauseButton=byId("pause-button");
const pauseBackground=[...pocketBackground,pauseButton];
let savedCheckpointId=null,activeCheckpoint=null,closetFromPause=false;
const checkpointStorage=(()=>{try{return window.localStorage;}catch{return null;}})();

let playNavigation=0,checkpointQueue=Promise.resolve();

async function accountCheckpoint(snapshot,method="GET",body,importLocal=false){
  const search=new URLSearchParams({id:snapshot.id,revision:snapshot.revision});
  if(importLocal)search.set("import","1");
  const response=await fetch("/panacek-editor/hra/api/checkpoint?"+search,{
    method,body,cache:"no-store",signal:AbortSignal.timeout(6000),
    ...(body?{headers:{"Content-Type":"application/json"}}:{})
  });
  if(!response.ok)throw new Error("Checkpoint: "+response.status);
  return response.json();
}
function updateAccountCheckpoint(snapshot,method,body){
  const current=run,status=byId("checkpoint-sync");
  status.textContent=method==="PUT"?"Ukládám checkpoint k účtu…":"";
  checkpointQueue=checkpointQueue.then(async()=>{
    try{
      await accountCheckpoint(snapshot,method,body);
      if(run===current&&method==="PUT")status.textContent="Checkpoint uložený k účtu.";
      return true;
    }catch{
      if(run===current)status.textContent=method==="PUT"?
        "Checkpoint se nepodařilo uložit k účtu.":"Checkpoint se nepodařilo smazat z účtu.";
      return false;
    }
  });
  return checkpointQueue;
}
async function loadAccountCheckpoint(snapshot){
  const local=readGameCheckpoint(checkpointStorage,snapshot);
  try{
    await checkpointQueue;
    let saved=await accountCheckpoint(snapshot);
    if(!saved.exists&&local&&JSON.parse(local).revision===snapshot.revision){
      const imported=await accountCheckpoint(snapshot,"PUT",local,true);
      if(imported.saved)return {value:local,synced:true};
      saved=await accountCheckpoint(snapshot);
    }
    if(saved.checkpoint)cacheGameCheckpoint(checkpointStorage,snapshot,saved.checkpoint);
    else clearGameCheckpoint(checkpointStorage,snapshot);
    return {value:saved.checkpoint,synced:true};
  }catch{return {value:local,synced:false};}
}

function showRestartConfirmation(active){
  byId("pause-actions").hidden=active;
  byId("pause-confirm").hidden=!active;
  byId(active?"pause-restart-no":"pause-continue").focus({preventScroll:true});
}
function resumePlay(){
  pausePanel.close();
  trainingEvent("resume");
  clearPlayInput();
  for(const element of pauseBackground)element.inert=false;
  byId("world").focus({preventScroll:true});
}
pauseButton.onclick=()=>{
  if(!run||playPocket.open||pausePanel.open||!byId("end").hidden)return;
  clearPlayInput();
  pausePanel.show();
  for(const element of pauseBackground)element.inert=true;
  byId("pause-checkpoint").disabled=!(firstTutorialSession?run.checkpointId:activeCheckpoint);
  showRestartConfirmation(false);
  trainingEvent("pause");
};
byId("pause-checkpoint").onclick=rewindCheckpoint;
byId("result-checkpoint").onclick=rewindCheckpoint;
byId("pause-continue").onclick=resumePlay;
byId("pause-restart").onclick=()=>showRestartConfirmation(true);
byId("pause-restart-no").onclick=()=>showRestartConfirmation(false);
byId("pause-restart-yes").onclick=()=>firstTutorialSession?startFirstTutorial():start(levelWorld,levelId,releasedSnapshot,true);
byId("pause-map").onclick=()=>show("map");
byId("pause-home").onclick=()=>show("home");
byId("pause-closet").onclick=()=>{
  closetFromPause=true;
  cancelAnimationFrame(frame);
  playScreen.hidden=true;
  byId("closet").hidden=false;
  byId("closet-back").focus({preventScroll:true});
};
function setLevelOverview(active){
  overview=active;
  playScreen.classList.toggle("show-level-overview",active);
  overviewButton.setAttribute("aria-pressed",String(active));
  overviewButton.textContent=active?"Zpět ke hře":"Celý level";
  clearPlayInput();
}
overviewButton.onclick=()=>{
  if(!run||!byId("end").hidden)return;
  setLevelOverview(!overview);
  trainingEvent(overview?"overview":"overview-back");
  if(!overview)byId("world").focus({preventScroll:true});
};
function show(screen){
  if(screen==="play")gameArtGate?.cover();
  if(previewTrainingSource&&screen!=="play"){
    window.parent.postMessage({type:"stiny-training-close"},location.origin);
    return;
  }
  if(screen!=="play")gameAudio.stop();
  playNavigation++;
  if(playPocket.open)playPocket.close();
  if(pausePanel.open)pausePanel.close();
  for(const element of pauseBackground)element.inert=false;
  closetFromPause=false;
  cancelAnimationFrame(frame);
  if(pausePanel.open)resumePlay();
  run=null;pocketState=null;firstTutorialSession=null;paintTrainingLesson();setLevelOverview(false);
  for(const s of byId("shell").children)s.hidden=s.id!==screen;
  if(screen==="map")refreshReleasedLevels();
  if(screen==="control-layout")openControlLayout();
}
document.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>show(b.dataset.go));
byId("closet-back").onclick=()=>{
  if(!closetFromPause){show("home");return;}
  closetFromPause=false;
  byId("closet").hidden=true;
  playScreen.hidden=false;
  byId("pause-continue").focus({preventScroll:true});
  frame=requestAnimationFrame(draw);
};
const continueGame=byId("continue-game"),continueStatus=byId("continue-status");
continueGame.onclick=async()=>{
  continueGame.disabled=true;
  continueStatus.hidden=true;
  try{
    const [rows,progress]=await Promise.all([
      readReleases("?world=all"),profileRequest("/panacek-editor/hra/api/progress")
    ]);
    if(byId("home").hidden)return;
    const completed=new Set(progress);
    const current=rows.find(row=>!completed.has(row.level_id));
    if(!progress.length&&!read("stiny-first-tutorial").completed){
      startFirstTutorial();
      return;
    }
    if(!current){
      continueStatus.textContent=rows.length?"Všechny vydané levely máš dokončené.":"Zatím není vydaný žádný level.";
      continueStatus.hidden=false;
      return;
    }
    const snapshot=await levelAt(current.world,current.slot);
    if(byId("home").hidden)return;
    mapReleases=rows;
    start(current.world,current.slot,snapshot);
  }catch{
    continueStatus.textContent="Postup nebo level se nepodařilo načíst. Zkus to znovu.";
    continueStatus.hidden=false;
  }finally{continueGame.disabled=false;}
};
async function start(world,id,snapshot,fromBeginning=false){
  // Validate before deleting a checkpoint, navigating or starting a runtime.
  const navigation=++playNavigation;
  let level;
  try{level=editorNormalizeLevel(snapshot.level);}catch(error){reportLevelCompatibility(error);return;}
  let saved;
  if(fromBeginning){
    if(!await updateAccountCheckpoint(snapshot,"DELETE"))return;
    clearGameCheckpoint(checkpointStorage,snapshot);
  }else saved=await loadAccountCheckpoint(snapshot);
  if(navigation!==playNavigation)return;
  mapWorld=levelWorld=world;
  show("play");levelId=id;releasedSnapshot=snapshot;last=0;jump=false;slidePressed=false;use=false;switchPressed=false;climbPressed=false;anchorPressed=false;byId("end").hidden=true;byId("progress-status").hidden=true;byId("save-progress").hidden=true;
  switchNotice.hidden=true;
  updateEditorSignCard(playSign,null);
  run=new EditorLevelRuntime(level);
  const resumed=restoreGameCheckpoint(saved?.value,snapshot,run);
  byId("checkpoint-sync").textContent=resumed?
    (saved.synced?"Checkpoint uložený k účtu.":"Checkpoint načtený z tohoto zařízení."):"";
  savedCheckpointId=run.checkpointId??null;
  activeCheckpoint=resumed?saved.value:null;
  updatePlayPockets();byId("world").focus({preventScroll:true});frame=requestAnimationFrame(draw);
}
function rewindCheckpoint(){
  if(firstTutorialSession&&run?.checkpointId){
    const spawn={...run.spawn};
    run.switchCharacter(true);
    run.teleportForTest(spawn);
    Object.assign(run.actors[1],{x:run.actor.x+48,y:run.actor.y,renderY:run.actor.y,grounded:true,vx:0,vy:0,ropeClimb:null,surface:null});
    trainingEvent("checkpoint");
    resumePlay();
    return;
  }

  if(!activeCheckpoint||!releasedSnapshot||!run||run.won)return;
  let restored;
  try{restored=new EditorLevelRuntime(editorNormalizeLevel(releasedSnapshot.level));}catch(error){reportLevelCompatibility(error);return;}
  if(!restoreGameCheckpoint(activeCheckpoint,releasedSnapshot,restored))return;
  const ended=!byId("end").hidden;
  run=restored;
  byId("end").hidden=true;
  last=0;
  if(pausePanel.open)resumePlay();
  else{
    clearPlayInput();
    byId("world").focus({preventScroll:true});
  }
  updateEditorSignCard(playSign,null);
  updatePlayPockets();
  if(ended)frame=requestAnimationFrame(draw);
}
byId("retry").onclick=()=>firstTutorialSession?startFirstTutorial():start(levelWorld,levelId,releasedSnapshot,Boolean(activeCheckpoint&&!run?.won));
function control(key,active){
  if((overview||playPocket.open||pausePanel.open)&&active)return;
  pressed[key]=active;if(active&&key==="up")jump=true;if(active&&key==="slide")slidePressed=true;if(active&&key==="use")use=true;if(active&&key==="switch")switchPressed=true;if(active&&key==="climb")climbPressed=true;if(active&&key==="anchor")anchorPressed=true;if(active&&key==="dropHose")run?.dropHose();if(active&&key==="throw")throwPressed=true;if(active&&key==="wand")wandPressed=true;
}
byId("desktop-slide").onclick=()=>{
  if(!run||overview||!byId("end").hidden)return;
  slidePressed=true;
  byId("world").focus({preventScroll:true});
};
const anchorButton=byId("play").querySelector('[data-key="anchor"]');
const signTouchViewport=matchMedia("(pointer: coarse)");
signTouchViewport.addEventListener("change",paintTrainingLesson);
const wandButton=byId("play").querySelector('[data-key="wand"]');
const useButton=byId("play").querySelector('[data-key="use"]');
const hoseButton=byId("play").querySelector('[data-key="dropHose"]');
const throwButton=byId("play").querySelector('[data-key="throw"]');
const ropeButton=byId("play").querySelector('[data-key="climb"]');
const switchButton=byId("play").querySelector('[data-key="switch"]');
const switchNotice=byId("switch-notice"),playSign=byId("play-sign");
let switchNoticeTimer;
const canSwitch=()=>run?.level.shadow&&run.level.companionMode==="switch";
const keys={ArrowLeft:"left",ArrowRight:"right",ArrowUp:"up",Space:"up",ArrowDown:"down",ShiftLeft:"slide",ShiftRight:"slide",KeyE:"use",KeyQ:"switch",KeyW:"climb",KeyT:"anchor",KeyR:"dropHose",KeyF:"throw",KeyS:"wand"};
window.addEventListener("keydown",e=>{
  if(playPocket.open){
    if(e.code==="Escape"){e.preventDefault();playPocket.close();}
    return;
  }
  if(closetFromPause)return;
  if(!run||!byId("end").hidden)return;
  if(e.code==="Escape"){
    e.preventDefault();
    if(e.repeat)return;
    if(pausePanel.open){
      if(byId("pause-confirm").hidden)resumePlay();
      else showRestartConfirmation(false);
    }else if(overview)overviewButton.click();
    else pauseButton.click();
    return;
  }
  if(pausePanel.open)return;
  if(e.code==="KeyM"&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
    e.preventDefault();
    if(!e.repeat)overviewButton.click();
    return;
  }
  if(keys[e.code]&&!e.target.closest("input,textarea,select,[contenteditable]")&&
    (e.code!=="Space"||!e.target.closest("button"))){
    e.preventDefault();
    if(!e.repeat)control(keys[e.code],true);
  }
});
window.addEventListener("keyup",e=>{if(keys[e.code])control(keys[e.code],false);});
window.addEventListener("blur",clearPlayInput);
document.addEventListener("visibilitychange",()=>{
  if(document.hidden)clearPlayInput();
  else last=0;
});
for(const event of ["selectstart","contextmenu"]){
  byId("shell").addEventListener(event,e=>e.preventDefault());
}
document.querySelectorAll("[data-key]").forEach(b=>{
  b.onpointerdown=e=>{
    e.preventDefault();
    if(b.disabled)return;
    if(b===switchButton&&!canSwitch()){
      switchNotice.textContent=run?.level.shadow?"Stín teď opakuje pohyb.":"Stín v této části ještě není aktivní.";
      switchNotice.hidden=false;
      clearTimeout(switchNoticeTimer);
      switchNoticeTimer=setTimeout(()=>{switchNotice.hidden=true;},2200);
      return;
    }
    b.setPointerCapture(e.pointerId);
    control(b.dataset.key,true);
  };
  b.onlostpointercapture=()=>control(b.dataset.key,false);
});
const playControls=byId("play").querySelector(".touch");
gameControlArt.apply(playControls);
const layoutPreview=byId("layout-preview");
const layoutSize=byId("layout-size");
const layoutAvailableOnly=byId("layout-available-only");
for(const button of playControls.querySelectorAll("[data-key]")){
  const slot=document.createElement("span");
  slot.className="control-slot";
  button.replaceWith(slot);
  slot.append(button);
}
layoutPreview.innerHTML=playControls.innerHTML;
for(const button of layoutPreview.querySelectorAll("[data-key]"))button.hidden=false;
anchorButton.hidden=true;
let savedLayout=read("stiny-touch-layout"),draftLayout={},selectedControl=null;
let sharedTouchPreferences=sanitizeStinyTouchPreferences(null);
let personalTouchLayout=false;
try{personalTouchLayout=localStorage.getItem("stiny-touch-layout")!==null;}catch{}
fetch("/api/disconnected/api/touch-defaults",{credentials:"omit"})
  .then(response=>response.ok?response.json():null)
  .then(result=>{
    if(!result?.preferences)return;
    sharedTouchPreferences=sanitizeStinyTouchPreferences(result.preferences);
    if(personalTouchLayout)return;
    savedLayout=structuredClone(sharedTouchPreferences.layout);
    settings.touchAvailableOnly=sharedTouchPreferences.availableOnly;
    applyControlLayout(playControls,savedLayout);
  }).catch(()=>{});

function applyControlLayout(container,layout){
  for(const button of container.querySelectorAll("[data-key]")){
    const entry=layout[button.dataset.key]||{};
    button.classList.toggle("positioned",Number.isFinite(entry.x)&&Number.isFinite(entry.y));
    button.style.setProperty("--x",(entry.x??0)*100+"%");
    button.style.setProperty("--y",(entry.y??0)*100+"%");
    button.style.width=button.style.height=entry.size?entry.size+"px":"";
    button.style.setProperty("--radius","calc("+(entry.size?entry.size+"px":"var(--default-control-size)")+" / 2 + 4px)");
  }
}
const touchActions=new WeakMap();
const useArtwork={
  chest:["chest","Otevřít truhlu"],
  waterTap:["tap","Ovládat kohoutek"],lever:["lever","Přepnout páku"],
  button:["button","Stisknout tlačítko"],timedButton:["button","Stisknout tlačítko"],
  keyGate:["key","Použít klíč"],cableInput:["plug","Připojit kabel"],socket:["plug","Použít zásuvku"],
  waterHose:["hose","Zvednout hadici"],ropePost:["rope","Přivázat lano"]
};

function touchActionsFor(runtime){
  let actions=touchActions.get(runtime);
  if(!actions){
    const objects=runtime.level.objects.filter(object=>object.enabled);
    const types=new Set(objects.map(object=>object.type));
    const use=objects.some(o=>o.type==="rope"&&o.ropePostId&&!o.ropePrebound)||runtime.level.blocks.some(b=>b.enabled&&(b.roleHide||b.roleStorage&&b.roleOpen||editorCarryEnabled(b)))||objects.some(object=>editorUseControllers.has(object.type)||object.type==="keyGate"||editorCarryEnabled(object)||
      editorFireStyle(object)&&object.fireIgniters?.length)||
      [...runtime.level.blocks,...objects.filter(object=>editorBreakableTypes.has(object.type))]
        .some(object=>object.enabled&&!object.breakOnSignal&&editorBreakInputs(object).some(method=>Object.hasOwn(editorToolNames,method)));
    actions={types,use,lastChecked:-Infinity,target:null,kind:"hand",label:"Použít"};
    touchActions.set(runtime,actions);
  }
  return actions;
}

function updateTouchAvailability(){
  const showUnavailable=!settings.touchAvailableOnly;
  const actions=touchActionsFor(run);
  anchorButton.disabled=!updateEditorShadowAnchorControl(anchorButton,run);
  ropeButton.disabled=!updateEditorRopeButton(ropeButton,run);
  for(const [button,type,available] of [
    [hoseButton,"waterHose",Boolean(run.heldHose())],
    [throwButton,"throwStone",Boolean(run.lastCollectedOfType("throwStone"))],
    [wandButton,"magicWand",Boolean(run.lastCollectedOfType("magicWand"))]
  ]){
    button.disabled=!available;
    button.hidden=!actions.types.has(type)||!available&&!showUnavailable;
  }
  switchButton.hidden=!canSwitch();
  if(actions.use&&run.time-actions.lastChecked>=.1){
    const target=run.useTarget();
    actions.lastChecked=run.time;
    actions.target=target;
    if(target?.cancelAction){[actions.kind,actions.label]=["hand","Přerušit akci"];}
    else if(target?.ropeAnchor){[actions.kind,actions.label]=["rope",run.spentPower.has(target.linked.id)?"Rozvázat lano":"Přivázat lano"];}
    else if(target?.carryAction){[actions.kind,actions.label]=["hand",target.carryAction==="lower"?"Položit bednu":"Zvednout bednu"];}
    else if(target?.breakTarget){
      const tool=editorBreakInputs(target.o).find(method=>run.tools.has(method));
      [actions.kind,actions.label]=[tool==="chainsaw"?"saw":"tool","Použít nářadí"];
    }else if(target&&editorFireStyle(target.o)){
      [actions.kind,actions.label]=["fire","Zapálit oheň"];
    }else{
      [actions.kind,actions.label]=useArtwork[target?.o.type]??["hand","Použít"];
    }
  }
  useButton.hidden=!actions.use||!showUnavailable&&!actions.target;
  const label=globalThis.gameText?.(actions.label)??actions.label;
  if(useButton.dataset.useIcon!==actions.kind){
    useButton.dataset.useIcon=actions.kind;
    useButton.innerHTML=gameControlArt.useGlyph(actions.kind);
  }
  if(useButton.getAttribute("aria-label")!==label){
    useButton.setAttribute("aria-label",label);
    useButton.title=label+" (E)";
  }
}

function selectControl(button){
  selectedControl=button;
  for(const option of layoutPreview.querySelectorAll("[data-key]")){
    option.setAttribute("aria-pressed",String(option===button));
  }
  layoutSize.disabled=!button;
  if(button)layoutSize.value=button.offsetWidth;
}
function openControlLayout(){
  controlDrag=null;
  draftLayout=structuredClone(savedLayout);
  layoutAvailableOnly.checked=Boolean(settings.touchAvailableOnly);
  applyControlLayout(layoutPreview,draftLayout);
  selectControl(null);
}
function layoutPoint(clientX,clientY){
  const area=layoutPreview.getBoundingClientRect();
  if(matchMedia("(orientation: portrait) and (pointer: coarse)").matches){
    return [(clientY-area.top)/area.height,(area.right-clientX)/area.width];
  }
  return [(clientX-area.left)/area.width,(clientY-area.top)/area.height];
}
let controlDrag=null;
layoutPreview.addEventListener("pointerdown",event=>{
  const button=event.target.closest("[data-key]");
  if(!button||controlDrag)return;
  selectControl(button);
  const rect=button.getBoundingClientRect();
  const [x,y]=layoutPoint(rect.left+rect.width/2,rect.top+rect.height/2);
  const [px,py]=layoutPoint(event.clientX,event.clientY);
  controlDrag={id:event.pointerId,key:button.dataset.key,dx:x-px,dy:y-py};
  button.setPointerCapture(event.pointerId);
});
layoutPreview.addEventListener("pointermove",event=>{
  if(controlDrag?.id!==event.pointerId)return;
  const [x,y]=layoutPoint(event.clientX,event.clientY);
  const {key,dx,dy}=controlDrag;
  draftLayout[key]={...draftLayout[key],x:Math.min(1,Math.max(0,x+dx)),y:Math.min(1,Math.max(0,y+dy))};
  applyControlLayout(layoutPreview,draftLayout);
});
layoutPreview.addEventListener("lostpointercapture",event=>{
  if(controlDrag?.id===event.pointerId)controlDrag=null;
});
layoutPreview.addEventListener("click",event=>{
  const button=event.target.closest("[data-key]");
  if(button)selectControl(button);
});
layoutSize.oninput=()=>{
  const key=selectedControl.dataset.key;
  draftLayout[key]={...draftLayout[key],size:Number(layoutSize.value)};
  applyControlLayout(layoutPreview,draftLayout);
};
byId("layout-reset").onclick=()=>{
  draftLayout=structuredClone(sharedTouchPreferences.layout);
  layoutAvailableOnly.checked=sharedTouchPreferences.availableOnly;
  applyControlLayout(layoutPreview,draftLayout);
  selectControl(selectedControl);
};
byId("layout-save").onclick=()=>{
  personalTouchLayout=true;
  savedLayout=draftLayout;
  settings.touchAvailableOnly=layoutAvailableOnly.checked;
  remember("stiny-settings",settings);
  remember("stiny-touch-layout",savedLayout);
  applyControlLayout(playControls,savedLayout);
  show("settings");
};
applyControlLayout(playControls,savedLayout);
async function saveCompletion(id,stars){
  const status=byId("progress-status"),retry=byId("save-progress"),finishedRun=run;
  status.hidden=false;status.textContent="Ukládám postup…";retry.hidden=true;
  try{
    await profileRequest("/panacek-editor/hra/api/progress",{id,stars});
    if(run===finishedRun)status.textContent="Postup uložen do profilu.";
  }catch{
    if(run!==finishedRun)return;
    status.textContent="Postup se nepodařilo uložit.";
    retry.hidden=false;retry.onclick=()=>saveCompletion(id,stars);
  }
}
function showResult(){
  const stats=run.completionStats(),won=run.won;
  if(firstTutorialSession){
    const card=byId("end"),next=byId("next-level");
    renderCompletion(card,stats,won,firstTutorialSession.source.name,run.level.rating);
    card.classList.toggle("result-won",won);
    if(won&&!trainingPreview)remember("stiny-first-tutorial",{completed:true});
    next.textContent=trainingPreview?"Zpět do editoru":"Přejít k levelu 1";
    next.hidden=!won;next.onclick=()=>{show("map");if(!trainingPreview)updateMapWorld(1);};
    byId("retry").hidden=false;
    byId("result-checkpoint").hidden=true;
    card.hidden=false;byId("result-title").focus();
    return;
  }
  const card=byId("end"),heading=byId("result-title"),next=byId("next-level");
  renderCompletion(card,stats,won,numberOnMap(levelWorld,levelId)+" · "+releasedSnapshot.name,run.level.rating);
  card.classList.toggle("result-won",won);
  const upcoming=mapReleases.find(row=>row.world>levelWorld||row.world===levelWorld&&row.slot>levelId);
  next.textContent="Další level";
  next.hidden=!won||!upcoming;
  next.onclick=async()=>{
    const finished=run;next.disabled=true;
    try{const snapshot=await levelAt(upcoming.world,upcoming.slot);if(run===finished)start(upcoming.world,upcoming.slot,snapshot);}
    catch{if(run===finished)show("map");}
    finally{next.disabled=false;}
  };
  byId("result-checkpoint").hidden=won||!activeCheckpoint;
  card.hidden=false;heading.focus();
  if(won&&releasedSnapshot?.id){
    clearGameCheckpoint(checkpointStorage,releasedSnapshot);
    updateAccountCheckpoint(releasedSnapshot,"DELETE");
    saveCompletion(releasedSnapshot.id,completionStars(stats,run.level.rating));
  }
}

function frameLevelOverview(level,width,height){
  const inset=Math.min(12,width*.04,height*.04);
  const top=Math.min(70,height*.32);
  const scale=Math.min((width-2*inset)/level.width,(height-top-inset)/level.height);
  const mapWidth=level.width*scale,mapHeight=level.height*scale;
  return {scale,mapWidth,mapHeight,left:(width-mapWidth)/2,top:top+(height-top-inset-mapHeight)/2};
}
function drawLevelOverview(ctx,width,height){
  const {scale,mapWidth,mapHeight,left,top}=frameLevelOverview(run.level,width,height);
  ctx.fillStyle="#171426";ctx.fillRect(0,0,width,height);
  ctx.save();ctx.translate(left,top);
  ctx.beginPath();ctx.rect(0,0,mapWidth,mapHeight);ctx.clip();
  drawLevelBackground(ctx,mapWidth,mapHeight,{x:0,y:0,scale},run.level.setting,scale,run.level);
  ctx.save();ctx.scale(scale,scale);
  drawEditorRuntime(ctx,run,outfit,Boolean(settings.motion));
  const effectsView={x:0,y:0,w:run.level.width,h:run.level.height};
  drawEditorWeather(ctx,run.level,effectsView,run.time,{runtime:run,quiet:true});
  drawEditorLighting(ctx,run.level,effectsView,run.time,{runtime:run});
  ctx.restore();
  const focus=run.cameraActor;
  const x=Math.min(mapWidth-4,Math.max(4,focus.x*scale));
  const y=Math.min(mapHeight-4,Math.max(4,(focus.y-run.level.start.h*.55)*scale));
  ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);
  ctx.fillStyle="#ffe19b";ctx.fill();ctx.strokeStyle="#2b2132";ctx.lineWidth=2;ctx.stroke();
  ctx.restore();
  ctx.strokeStyle="#7e6a8c";ctx.lineWidth=1;ctx.strokeRect(left,top,mapWidth,mapHeight);
}

const playRenderBudget=createGameRenderBudget();
function draw(now){
  if(playPocket.open||pausePanel.open){globalThis.GamePerf?.pause();playRenderBudget(run,now,false,false,1);last=0;gameAudio.update(run,true);frame=requestAnimationFrame(draw);return;}
  const canvas=byId("world"),w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h){globalThis.GamePerf?.pause();last=0;frame=requestAnimationFrame(draw);return;}
  const perf=globalThis.GamePerf;perf?.begin(now,overview?"overview":!gameArtGate||gameArtGate.ready(run)?"game":"loading",run);
  // Use device pixels for sharp edges, while bounding the backing buffer on large displays.
  const nativeDensity=Math.min(window.devicePixelRatio||1,4096/Math.max(w,h),Math.sqrt(4_000_000/(w*h)));
  const density=playRenderBudget(run,now,signTouchViewport.matches,!overview&&(!gameArtGate||gameArtGate.ready(run)),nativeDensity);
  const width=Math.max(1,Math.floor(w*density)),height=Math.max(1,Math.floor(h*density));
  if(canvas.width!==width)canvas.width=width;
  if(canvas.height!==height)canvas.height=height;
  const ctx=canvas.getContext("2d");
  ctx.setTransform(width/w,0,0,height/h,0,0);
  perf?.mark("setup");
  if(overview){
    last=0;
    gameAudio.update(run,true);
    gameArtGate?.begin(run);
    drawLevelOverview(ctx,w,h);
    gameArtGate?.end();perf?.mark("world");perf?.end(density,width,height);
    frame=requestAnimationFrame(draw);
    return;
  }
  const artReady=!gameArtGate||gameArtGate.ready(run);
  const cue=run.cameraResult,lesson=firstTutorialSession?.steps[firstTutorialSession.index];
  const trainingShot=lesson?.rule==="camera"&&cue?.id===lesson.target&&run.time<cue.start+cue.duration;
  if(artReady)stepGameFrame(run,last?(now-last)/1000:0,trainingShot?{left:false,right:false,up:false,down:false}:{
    left:Boolean(pressed.left),right:Boolean(pressed.right),up:Boolean(pressed.up),down:Boolean(pressed.down),
    jumpHeld:Boolean(pressed.up)
  },trainingShot?{}:{jumpPressed:jump,slidePressed,usePressed:use,switchPressed,climbPressed,anchorPressed,throwPressed,wandPressed});
  perf?.mark("physics");
  if(firstTutorialSession){
    trainingEvent();
  }
  if(!firstTutorialSession&&run.checkpointId&&savedCheckpointId!==run.checkpointId&&!run.elementDeath){
    const checkpoint=encodeGameCheckpoint(releasedSnapshot,run);
    if(checkpoint){
      savedCheckpointId=run.checkpointId;
      activeCheckpoint=checkpoint;
      cacheGameCheckpoint(checkpointStorage,releasedSnapshot,checkpoint);
      updateAccountCheckpoint(releasedSnapshot,"PUT",checkpoint);
    }
  }
  last=artReady?now:0;jump=false;slidePressed=false;use=false;switchPressed=false;climbPressed=false;anchorPressed=false;throwPressed=false;wandPressed=false;
  gameAudio.update(run,!artReady);
  updateTouchAvailability();
  switchButton.setAttribute("aria-pressed",String(run.controlled===1));
  perf?.mark("controls");
  const baseScale=Math.min(1.5,h/385);
  const focus=settings.motion&&!firstTutorialSession&&!run.cameraResult?.temperature?run.cameraActor:editorCameraResult(run,run.cameraActor,w/baseScale,h/baseScale);
  const fallSpace=run.elementDeath?.kind==="fall"&&run.elementDeath.age<.95?180:0;
  const camera=editorFramePlayCamera(run.level,focus,w,h,baseScale*(focus.zoomFactor??1),fallSpace),{scale}=camera;
  gameArtGate?.begin(run);
  perf?.mark("camera");
  drawLevelBackground(ctx,w,h,camera,run.level.setting,scale,run.level);perf?.mark("background");
  ctx.save();ctx.scale(scale,scale);ctx.translate(-camera.x,-camera.y);
  const effectsView={x:camera.x,y:camera.y,w:w/scale,h:h/scale};
  drawEditorRuntime(ctx,run,outfit,Boolean(settings.motion),effectsView);perf?.mark("world");
  drawEditorWeather(ctx,run.level,effectsView,run.time,{runtime:run,quiet:Boolean(settings.motion)});perf?.mark("weather");
  drawEditorLighting(ctx,run.level,effectsView,run.time,{runtime:run});perf?.mark("lighting");
  ctx.restore();
  drawEditorTemperatureCue(ctx,run,w,h);
  drawEditorDeathFade(ctx,run,w,h);
  drawEditorAccessFeedback(ctx,run,w,h);
  gameArtGate?.end();perf?.mark("overlay");
  byId("lives").textContent="♥".repeat(run.lives)+"♡".repeat(editorLifeCount-run.lives);
  updatePlayPockets();
  const elementStatus=byId("element-status");
  const elementText=run.breathLimit>0?"Dech "+Math.ceil(Math.max(0,run.breathLimit-run.breath))+" s":
    run.elementNotice?.until>run.time?run.elementNotice.text:
    run.interactionNotice?.until>run.time?run.interactionNotice.text:"";
  if(elementStatus.textContent!==elementText)elementStatus.textContent=elementText;
  elementStatus.hidden=!elementText;
  updateEditorSignCard(playSign,firstTutorialSession?null:run,{platform:signTouchViewport.matches?"mobile":"desktop",controls:playScreen});
  perf?.end(density,width,height);
  if(!run.elementDeath&&(run.won||run.lost)){gameAudio.update(run,true);showResult();return;}
  frame=requestAnimationFrame(draw);
}
