"use strict";
const editorBackgrounds=[{"id": "cave", "label": "Krystalová jeskyně", "theme": "crystal", "url": "/panacek-editor/assets/backgrounds/cave.webp"}, {"id": "rooftops", "label": "Městské střechy", "theme": "stone", "url": "/panacek-editor/assets/backgrounds/rooftops.webp"}, {"id": "glasshouse", "label": "Opuštěný skleník", "theme": "moss", "url": "/panacek-editor/assets/backgrounds/glasshouse.webp"}, {"id": "factory", "label": "Tovární hala", "theme": "metal", "url": "/panacek-editor/assets/backgrounds/factory.webp"}, {"id": "winterForest", "label": "Zasněžený les", "theme": "snow", "url": "/panacek-editor/assets/backgrounds/winterForest.webp"}, {"id": "observatory", "label": "Hvězdárna", "theme": "crystal", "url": "/panacek-editor/assets/backgrounds/observatory.webp"}, {"id": "rainCity", "label": "Deštivé uličky", "theme": "brick", "url": "/panacek-editor/assets/backgrounds/rainCity.webp"}, {"id": "harbor", "label": "Noční přístav", "theme": "wood", "url": "/panacek-editor/assets/backgrounds/harbor.webp"}, {"id": "magicForest", "label": "Kouzelný les", "theme": "moss", "url": "/panacek-editor/assets/backgrounds/magicForest.webp"}, {"id": "ruins", "label": "Zatopené ruiny", "theme": "ancient", "url": "/panacek-editor/assets/backgrounds/ruins.webp"}, {"id": "metro", "label": "Podzemní dráha", "theme": "metal", "url": "/panacek-editor/assets/backgrounds/metro.webp"}, {"id": "desertCity", "label": "Město za soumraku", "theme": "sand", "url": "/panacek-editor/assets/backgrounds/desertCity.webp"}, {"id": "christmas", "label": "Vánoční vesnička", "theme": "snow", "url": "/panacek-editor/assets/backgrounds/christmas.webp"}, {"id": "winterStation", "label": "Horské nádraží", "theme": "snow", "url": "/panacek-editor/assets/backgrounds/winterStation.webp"}];
editorBackgrounds.push({id:"waterworks",label:"Noční vodárna",theme:"waterworks",url:"/panacek-editor/assets/backgrounds/waterworks.webp"});

editorBackgrounds.push(...[
  ["gothicLibrary","Gotická knihovna","wood"],
  ["operaHouse","Opuštěná opera","brick"],
  ["veniceCanal","Benátský kanál","brick"],
  ["artDecoStation","Nádraží ve stylu art deco","stone"],
  ["waterfallCanyon","Soutěska vodopádů","moss"],
  ["saltFlats","Solná pláň","sand"],
  ["heatherMoor","Vřesoviště s menhiry","moss"],
  ["basaltCoast","Čedičové pobřeží s majákem","stone"],
  ["cableStation","Stanice lanovky ve skále","metal"],
  ["shipbuildingHangar","Zatopená loděnice","metal"],
  ["lunarBase","Měsíční základna","metal"],
  ["aircraftGraveyard","Letecký hřbitov","metal"],
  ["coralPalace","Korálový palác pod hladinou","ancient"],
  ["fungalCavern","Jeskyně světélkujících hub","crystal"],
  ["fossilGallery","Podzemní naleziště fosilií","sand"],
  ["sunkenQuarry","Zatopený lom","stone"],
  ["mountainMonastery","Horský klášter v mlze","ancient"],
  ["autumnVillage","Japonská vesnice na podzim","wood"],
  ["auroraFjord","Fjord pod polární září","snow"],
  ["adobeCanyonCity","Hliněné město v kaňonu","sand"]
].map(([id,label,theme])=>({id,label,theme,panorama:true,url:"/panacek-editor/assets/backgrounds/"+id+".webp?v=345"})));
// Legacy IDs remain valid in saved levels; only the picker hides them.
editorBackgrounds.forEach(bg=>{bg.archived=true;});
const editorBackgroundSeasons=[["winter","Zima"],["spring","Jaro"],["summer","Léto"],["autumn","Podzim"],["archive","Archiv"]];
const editorPaintedBackgrounds=[["painted-winter-01","Alpské údolí","snow","winter"],["painted-winter-02","Historické město","snow","winter"],["painted-winter-03","Zimní přístav","snow","winter"],["painted-winter-04","Zasněžený městský park","snow","winter"],["painted-winter-05","Les v mlze","snow","winter"],["painted-winter-06","Zamrzlé jezero","snow","winter"],["painted-winter-07","Horské nádraží","snow","winter"],["painted-winter-08","Zámek na skále","snow","winter"],["painted-winter-09","Březový háj","snow","winter"],["painted-winter-10","Vysoké hory","snow","winter"],["painted-winter-11","Řeka a mosty","snow","winter"],["painted-winter-12","Zimní farma","snow","winter"],["painted-winter-13","Noční ruiny","snow","winter"],["painted-winter-14","Ledové vodopády","snow","winter"],["painted-winter-15","Zasněžené pláně","snow","winter"],["painted-winter-16","Pobřeží s majákem","snow","winter"],["painted-winter-17","Večerní tržiště","snow","winter"],["painted-winter-18","Polární záře","snow","winter"],["painted-winter-19","Zimní sad","snow","winter"],["painted-winter-20","Mlýnské město","snow","winter"],["painted-spring-01","Rozkvetlé údolí","moss","spring"],["painted-spring-02","Historické město","moss","spring"],["painted-spring-03","Jarní přístav","moss","spring"],["painted-spring-04","Městský park","moss","spring"],["painted-spring-05","Jarní les","moss","spring"],["painted-spring-06","Jezero","moss","spring"],["painted-spring-07","Venkovské nádraží","moss","spring"],["painted-spring-08","Hrad","moss","spring"],["painted-spring-09","Březový háj","moss","spring"],["painted-spring-10","Horské údolí","moss","spring"],["painted-spring-11","Deštivá řeka","moss","spring"],["painted-spring-12","Jarní farma","moss","spring"],["painted-spring-13","Noční ruiny","moss","spring"],["painted-spring-14","Vodopády","moss","spring"],["painted-spring-15","Kvetoucí louky","moss","spring"],["painted-spring-16","Pobřeží s majákem","moss","spring"],["painted-spring-17","Večerní tržiště","moss","spring"],["painted-spring-18","Hvězdná noc","moss","spring"],["painted-spring-19","Jabloňový sad","moss","spring"],["painted-spring-20","Mlýnské město","moss","spring"],["painted-summer-01","Letní pobřeží","moss","summer"],["painted-summer-02","Městské nábřeží","moss","summer"],["painted-summer-03","Levandulová pole","moss","summer"],["painted-summer-04","Borový les","moss","summer"],["painted-summer-05","Horské jezero","moss","summer"],["painted-summer-06","Přístavní město","moss","summer"],["painted-summer-07","Letní bouřka","moss","summer"],["painted-summer-08","Zámecký park","moss","summer"],["painted-summer-09","Skalnaté údolí","moss","summer"],["painted-summer-10","Slunečnicová pole","moss","summer"],["painted-summer-11","Noční promenáda","moss","summer"],["painted-summer-12","Venkovské hospodářství","moss","summer"],["painted-summer-13","Tropický záliv","moss","summer"],["painted-summer-14","Letní vodopády","moss","summer"],["painted-summer-15","Staré město","moss","summer"],["painted-summer-16","Mlha nad mokřady","moss","summer"],["painted-summer-17","Hvězdné hory","moss","summer"],["painted-summer-18","Lesní železnice","moss","summer"],["painted-summer-19","Mořský útes","moss","summer"],["painted-summer-20","Letní louka","moss","summer"],["painted-autumn-01","Zlaté údolí","moss","autumn"],["painted-autumn-02","Město u řeky","moss","autumn"],["painted-autumn-03","Mlžné lesy","moss","autumn"],["painted-autumn-04","Podzimní přístav","moss","autumn"],["painted-autumn-05","Jezero v horách","moss","autumn"],["painted-autumn-06","Deštivý park","moss","autumn"],["painted-autumn-07","Vinice","moss","autumn"],["painted-autumn-08","Hrad a ruiny","moss","autumn"],["painted-autumn-09","Dýňová farma","moss","autumn"],["painted-autumn-10","Noční městečko","moss","autumn"],["painted-autumn-11","Bouře nad poli","moss","autumn"],["painted-autumn-12","Podzimní železnice","moss","autumn"],["painted-autumn-13","Pobřeží s majákem","moss","autumn"],["painted-autumn-14","Jabloňový sad","moss","autumn"],["painted-autumn-15","Vodopády","moss","autumn"],["painted-autumn-16","Hvězdný les","moss","autumn"],["painted-autumn-17","Březový háj","moss","autumn"],["painted-autumn-18","Tržiště","moss","autumn"],["painted-autumn-19","Mokřady","moss","autumn"],["painted-autumn-20","Pozdní podzim","moss","autumn"]].map(([id,label,theme,season])=>({id,label,theme,season,panorama:true,url:"/panacek-editor/assets/backgrounds/"+id+".webp",thumbUrl:"/panacek-editor/assets/backgrounds/thumbs/"+id+".webp"}));
editorBackgrounds.push(...editorPaintedBackgrounds);
const editorBackgroundImages=new Map();
function editorBackgroundImage(entry){
 let image=editorBackgroundImages.get(entry.id);
 if(image){editorBackgroundImages.delete(entry.id);editorBackgroundImages.set(entry.id,image);return (typeof SceneArt!=="undefined"?SceneArt.watch(image):image);}
 image=new Image();image.decoding="async";image.src=entry.url;editorBackgroundImages.set(entry.id,image);
 while(editorBackgroundImages.size>4)editorBackgroundImages.delete(editorBackgroundImages.keys().next().value);
 return (typeof SceneArt!=="undefined"?SceneArt.watch(image):image);
}

function drawWaterworksBackground(ctx,width,height,camera,scale){
  const {box,path}=propBrush(ctx);
  const sky=ctx.createLinearGradient(0,0,0,height);
  sky.addColorStop(0,"#111c22");sky.addColorStop(.59,"#22363b");sky.addColorStop(1,"#15242a");
  box(0,0,width,height,sky);
  const span=380,top=120,offsetX=camera.x*.46,offsetY=(camera.y||0)*.35;
  const start=Math.floor(offsetX/span)*span,end=offsetX+width/scale;
  ctx.save();ctx.scale(scale,scale);ctx.translate(-offsetX,-offsetY);
  for(let x=start;x<end;x+=span){
    ctx.beginPath();ctx.moveTo(x+38,980);ctx.lineTo(x+38,top+151);
    ctx.bezierCurveTo(x+38,top+68,x+106,top,x+190,top);
    ctx.bezierCurveTo(x+274,top,x+342,top+68,x+342,top+151);ctx.lineTo(x+342,980);ctx.closePath();
    const recess=ctx.createLinearGradient(x,top,x+span,top);
    recess.addColorStop(0,"#101a20");recess.addColorStop(.5,"#243b40");recess.addColorStop(1,"#131e25");
    ctx.fillStyle=recess;ctx.fill();ctx.strokeStyle="#2a3d42";ctx.lineWidth=7;ctx.stroke();
    path([[x+14,0],[x+14,980]],"#16272d",21);
    path([[x+27,0],[x+27,980]],"#34484b",2);
    for(const y of [318,342,602,625])path([[x+40,y],[x+340,y]],"#283e43",2);
    box(x+118,top+93,144,106,"#182a30",6);
    box(x+125,top+100,130,92,"#304d50",4);
    for(const dx of [157,190,223])path([[x+dx,top+100],[x+dx,top+192]],"#192f35",4);
    path([[x+125,top+144],[x+255,top+144]],"#192f35",5);
    box(x+122,top+190,136,6,"#3d5354",1);
  }
  ctx.restore();
}

function drawWaterworksLamp(ctx,o){
  const {box,path}=propBrush(ctx),x=o.w/2,y=o.h*.66;
  const light=ctx.createRadialGradient(x,y,0,x,y,o.w*1.58);
  light.addColorStop(0,"#f2bd6d52");light.addColorStop(.44,"#e3a34b29");light.addColorStop(1,"#e3a34b00");
  ctx.fillStyle=light;ctx.fillRect(-o.w,-o.w,o.w*3,o.h+o.w*2);
  if(o.type==="backPendant")path([[x,0],[x,y]],"#1a2529",4);
  box(1,y-7,o.w-2,14,"#19282e",3);
  box(5,y-3,o.w-10,6,"#f9d79b",2);
  for(let x=10;x<o.w-5;x+=9)path([[x,y-6],[x,y+6]],"#755c3f",1.3);
}

function drawWaterworksGirder(ctx,o){
  const {box,path,disk}=propBrush(ctx);
  const length=Math.max(o.w,o.h),thickness=Math.min(o.w,o.h),vertical=o.h>o.w;
  ctx.save();
  if(vertical){ctx.translate(o.w,0);ctx.rotate(Math.PI/2);}
  box(0,0,length,thickness,"#15252c",2);
  if(length<9||thickness<4){ctx.restore();return;}
  box(0,1,length,2,"#53676a",1);
  box(3,thickness*.63,length-6,thickness*.12,"#30454a");
  for(let x=8;x<length-4;x+=Math.max(31,Math.min(96,thickness*2.7))){
    path([[x,5],[x,thickness-4]],"#344a4e",2);
    disk(x+3,thickness*.36,1.3,"#80908a");
  }
  ctx.restore();
}
function drawEditorPanorama(ctx,img,width,height,camera,scale,level){
 const custom=Number.isFinite(level?.backgroundY)&&level.height>0;
 const bandHeight=custom?level.height*scale:height;
 const bandTop=custom?-(camera.y||0)*scale:0;
 const visibleHeight=Math.min(height,bandHeight);
 const aspect=img.naturalWidth/img.naturalHeight;
 const imageHeight=Math.max(width/aspect,visibleHeight);
 const imageWidth=imageHeight*aspect;
 const travel=Math.max(0,(level?.width||0)-width/scale);
 const progress=travel?Math.max(0,Math.min(1,camera.x/travel)):.5;
 const vertical=custom?Math.max(0,Math.min(100,level.backgroundY))/100:.5;
 const extraHeight=Math.max(0,imageHeight-visibleHeight);
 const visibleTop=bandHeight<=height?bandTop:0;

 ctx.save();
 if(custom){
  ctx.fillStyle="#171426";ctx.fillRect(0,0,width,height);
  ctx.beginPath();ctx.rect(0,bandTop,width,bandHeight);ctx.clip();
 }
 ctx.imageSmoothingQuality="high";
 ctx.drawImage(img,-Math.max(0,imageWidth-width)*progress,visibleTop-extraHeight*vertical,imageWidth,imageHeight);
 ctx.restore();
}

function drawLevelBackground(ctx,width,height,camera,setting,scale=1,level=null) {
 const entry=editorBackgrounds.find(b=>b.id===setting)||editorBackgrounds[1];
 const img=entry.id==="waterworks"?null:editorBackgroundImage(entry);
 if(entry.panorama&&img?.complete&&img.naturalWidth){
  drawEditorPanorama(ctx,img,width,height,camera,scale,level);
  return;
 }
 const crop=level?.backgroundY;
 const custom=Number.isFinite(crop)&&level.height>0;
 const mapY=custom?-(camera.y||0)*scale:0;
 const mapHeight=custom?level.height*scale:height;
 const scenicHeight=custom?Math.max(600*scale,mapHeight*1.65):height;
 const top=mapY-(scenicHeight-mapHeight)*(custom?Math.max(0,Math.min(100,crop))/100:0);
 ctx.save();
 if(custom){
  ctx.fillStyle="#171426";ctx.fillRect(0,0,width,height);
  ctx.beginPath();ctx.rect(0,mapY,width,mapHeight);ctx.clip();
  ctx.translate(0,top);
 }
 const backdropCamera=custom?{x:camera.x,y:0}:camera;
 if(setting==="waterworks"){drawWaterworksBackground(ctx,width,scenicHeight,backdropCamera,scale);ctx.restore();return;}
 if(!img.complete||!img.naturalWidth){
  drawProceduralLevelBackground(ctx,width,scenicHeight,backdropCamera,entry.id);ctx.restore();return;
 }
 // One scale preserves the supplied artwork's aspect ratio. Mirrored tiles avoid abrupt seams.
 const tileWidth=img.naturalWidth*scenicHeight/img.naturalHeight,offset=camera.x*.18;
 if(!custom){ctx.beginPath();ctx.rect(0,0,width,height);ctx.clip();}
 for(let i=Math.floor(offset/tileWidth);i*tileWidth-offset<width;i++){
  const x=i*tileWidth-offset;ctx.save();ctx.translate(x,0);
  if(Math.abs(i)%2){ctx.translate(tileWidth,0);ctx.scale(-1,1);}
  ctx.drawImage(img,0,0,tileWidth,scenicHeight);ctx.restore();
 }
 ctx.restore();
}
function editorLevelTheme(level){
  if(level.defaultMaterial==="natural")return "stone";
  return level.defaultMaterial||level.theme||editorBackgrounds.find(b=>b.id===level.setting)?.theme||"stone";
}
const editorThemedProps=new Set([
  "crate","hint","socket","cableInput","oneWay","vine","snowGlobe","keyGate","beacon",
  "switch","shadowSwitch","dual","ladder","button","timedButton","lever","gate","laser",
  "moving","lift","bridge","rotating","dropBlock","spring","spikes","weight","dropChute",
  "girder","boulder","fog","checkpoint","backWall"
]);

// Legacy theme still affects old levels exactly as before. The inspector must
// distinguish the renderer that actually consumes a palette from a fixed skin.
const editorOriginalOutdoorSnow=new Set(["outOak","outBirch","outPine","outWillow","outHedge","outBush","outReeds","outFlowers","outPlanter","outBollard","outStones","outRock","outLog","outStump","outMushrooms","outCart","outWell","outCypress","outJuniper","outTallGrass","outFern","outBramble","outIvy","outLampDouble","outLampModern","outParkSeat","outBusShelter","outFlowerKiosk","outCoffeeKiosk","outRecycle","outStreetBarrier","outRoseTrellis","outPotStack","outGreenhouse","outGardenSwing","outBirdBath","outBirdhouse","outBeehive","outGardenLantern","outLogPile","outRockStack","outRiverBoulder","outRiverDock","outCampRing","outTrailMarker","outRubble","outFenceGate","outLattice","outStoneTrough","outFarmStall","outMarketAwning","outDrinkTable","outTicketBooth"]);
const editorOriginalOutdoorDry=new Set(["outOak","outBirch","outPine","outWillow","outHedge","outBush","outReeds","outFlowers","outPlanter"]);
function editorConstructionPaletteChoice(o){
  return o.type==="crate"&&["barrelWood","barrelSteel","barrelCopper"].includes(o.assetStyle)||
    o.type==="bridge"&&o.assetStyle==="ropeWalkway";
}
// Fixed construction artwork has a separately opted-in surface material.
function editorConstructionMaterialChoice(o){
  return editorConstructionPaletteChoice(o)&&!o.workshop&&!o.terrainSprite&&!o.terrainSkin&&!o.motionArt&&!o.controlArt&&!o.doorArt&&!o.caseArt;
}
function editorConstructionMaterial(o){
  return editorConstructionMaterialChoice(o)&&typeof o.artMaterial==="string"?editorPropMaterial(o.type,o.artMaterial):"";
}
function editorApplyConstructionMaterial(o,value){
  if(!editorConstructionMaterialChoice(o)||typeof value!=="string"||value&&!editorPropMaterial(o.type,value))return false;
  if(value){
    o.artMaterial=value;
    // Keep material-dependent gameplay metadata consistent with an explicit choice.
    o.propMaterial=value;
  }else if(o.artMaterial){
    delete o.artMaterial;
    o.propMaterial="";
  }
  return true;
}
function editorThemeKey(o){return editorConstructionPaletteChoice(o.roleArtwork?{...o,type:o.roleArtwork}:o)?"artPalette":"theme";}
function editorThemeChoicesFor(o){
  // Authored artwork takes precedence; keep its actual material / skin controls.
  if(o.workshop||o.terrainSprite||o.terrainSkin||o.motionArt||o.controlArt||o.doorArt||o.caseArt)return [];
  if(o.roleArtwork)return editorThemeChoicesFor({...o,type:o.roleArtwork,roleArtwork:undefined});
  if(o.type==="block"||o.type==="crumble"){
    const base=o.surfaceVisual==="coating"?(!o.surfaceBaseMaterial||o.surfaceBaseMaterial==="auto")&&(!o.surfaceBaseTheme||o.surfaceBaseTheme==="auto"):
      (o.material==="auto"||!o.material)&&!["ice","snow"].includes(o.behavior);
    return base?editorThemeChoices:[];
  }
  if(editorConstructionPaletteChoice(o))return editorThemeChoices;
  if(editorPropMaterial(o.type,o.propMaterial||o.pressureMaterial))return [];
  if(o.propArtwork!=="original"&&typeof editorHasPaintedProp==="function"&&editorHasPaintedProp(o))return [];
  if(editorOutdoorProps.has(o.type)){
    const snow=editorOriginalOutdoorSnow.has(o.type),dry=editorOriginalOutdoorDry.has(o.type);
    return snow||dry?[["auto","Podle prostředí"],["wood","Běžné prostředí"],...(snow?[["snow","Zimní prostředí"]]:[]),...(dry?[["sand","Suché prostředí"]]:[])]:[];
  }
  if(!editorThemedProps.has(o.type))return [];
  // A fixed material or a picture has its own setting. The archived variants
  // that have no palette-driven geometry must not advertise arbitrary palettes.
  if(o.type==="hint"&&o.signStyle&&o.signStyle!=="post")return [];
  if(o.type==="checkpoint"&&o.checkpointSkin&&o.checkpointSkin!=="original")return [];
  return editorThemeChoices;
}
function editorHasThemeChoice(o){return editorThemeChoicesFor(o).length>0;}
function editorThemeValue(o){
  const key=editorThemeKey(o),value=o[key]||"auto",choices=editorThemeChoicesFor(o);
  return choices.some(([id])=>id===value)?value:(editorOutdoorProps.has(o.type)&&value!=="auto"?"wood":"auto");
}
function editorApplyTheme(o,value){
  if(!editorThemeChoicesFor(o).some(([id])=>id===value))return false;
  const key=editorThemeKey(o);
  if(key==="artPalette"&&value==="auto")delete o[key];else o[key]=value;
  return true;
}
function editorFixedThemeNotice(o){
  return (editorThemedProps.has(o.type)||editorOutdoorProps.has(o.type))&&!editorHasThemeChoice(o);
}

function editorStyledObject(object,level){
  const levelTheme=editorLevelTheme(level);
  const ownTheme=object.theme&&object.theme!=="auto"?object.theme:null;
  const naturalTheme=["crate","keyGate"].includes(object.type)?"wood":object.type==="girder"?"metal":null;
  const levelMaterial=level.defaultMaterial&&level.defaultMaterial!=="natural"?level.defaultMaterial:null;
  const legacyTheme=level.defaultMaterial?null:level.theme;
  const theme=ownTheme||levelMaterial||legacyTheme||naturalTheme||levelTheme;
  const visualMaterial=!ownTheme&&!object.propMaterial&&!object.pressureMaterial&&levelMaterial
    ?editorPropMaterial(object.type,levelMaterial):"";
  const baseTheme=object.surfaceBaseTheme&&object.surfaceBaseTheme!=="auto"?object.surfaceBaseTheme:theme;
  return {...object,theme,visualMaterial,
    material:(!object.material||object.material==="auto")?
      (["ice","snow"].includes(object.behavior)?object.behavior:theme):object.material,
    surfaceBaseMaterial:!object.surfaceBaseMaterial||object.surfaceBaseMaterial==="auto"?baseTheme:object.surfaceBaseMaterial};
}
"use strict";

function drawProceduralLevelBackground(ctx,width,height,camera,setting) {
  const {box,disk,path,glow}=propBrush(ctx);
  const sky=ctx.createLinearGradient(0,0,0,height);
  const colors=setting==="glasshouse"?["#102a30","#375e58"]:setting==="cave"?["#15162c","#403052"]:["#14172c","#654755"];
  sky.addColorStop(0,colors[0]);sky.addColorStop(1,colors[1]);box(0,0,width,height,sky);
  const scale=Math.min(1.5,Math.max(.7,height/600));
  const horizon=height*.55,offset=camera.x*.18;
  if(setting==="rooftops") {
    const moonX=width*.82,moonY=height*.17;
    glow(moonX,moonY,75*scale,"#e7b77c40");
    ctx.fillStyle="#f8dba4";ctx.beginPath();
    ctx.arc(moonX,moonY,22*scale,.28*Math.PI,1.7*Math.PI);
    ctx.quadraticCurveTo(moonX-4*scale,moonY,moonX+Math.cos(.28*Math.PI)*22*scale,moonY+Math.sin(.28*Math.PI)*22*scale);ctx.fill();
    for(let i=0;i<55;i++)disk(((i*137)%1600)/1600*width,20+(i*73)%(Math.max(30,horizon-20)),i%7===0?1:.5,"#ecdce86b");
    for(let layer=0;layer<2;layer++) {
      const stride=82*scale;
      for(let index=Math.floor(offset/stride)-2;index<(width+offset)/stride+2;index++) {
        const x=index*stride-offset*(layer?1:.6);
        const seed=((index*7919)%71+71)%71;
        const top=horizon+(layer?15:-45)*scale+seed*scale;
        box(x,top,(layer?58:70)*scale,height-top+2,layer?"#222239":"#29283f",2);
        if(index%3===0)box(x+12*scale,top+18*scale,3*scale,10*scale,"#bf8e6e5c",1);
      }
    }
  } else if(setting==="glasshouse") {
    const stride=130*scale;
    for(let i=Math.floor(offset/stride)-1;i<(width+offset)/stride+1;i++) {
      const x=i*stride-offset,top=height*.12;
      ctx.strokeStyle="#183c43";ctx.lineWidth=7*scale;ctx.beginPath();ctx.moveTo(x,height);
      ctx.lineTo(x,top+70*scale);ctx.quadraticCurveTo(x,top,x+stride/2,top);
      ctx.quadraticCurveTo(x+stride,top,x+stride,top+70*scale);ctx.lineTo(x+stride,height);ctx.stroke();
      path([[x+stride/2,top],[x+stride/2,height]],"#254f55",3*scale);
    }
    for(let y=height*.3;y<height;y+=70*scale)path([[0,y],[width,y]],"#315b6166",3*scale);
    for(let i=0;i<Math.ceil(width/18);i++)disk(i*20,height-6-(i*47)%45,15+(i%5)*3,"#1d443b");
  } else {
    for(let i=-1;i<width/(55*scale)+1;i++) {
      const x=i*55*scale-offset%55;
      path([[x,0],[x+65*scale,0],[x+28*scale,(40+(i*19+100)%100)*scale]],i%2?"#4c3465":"#302446");
    }
    for(let i=0;i<width/(85*scale)+1;i++) {
      const x=i*85*scale-offset%(85*scale),peak=height-(45+i%3*20)*scale;
      path([[x-18*scale,height],[x-11*scale,peak+15*scale],[x,peak],[x+15*scale,peak+21*scale],[x+23*scale,height]],"#8054a77d");
      path([[x,peak],[x+15*scale,peak+21*scale],[x+23*scale,height],[x,height]],"#51347388");
    }
  }
}

const editorThemeChoices=[["auto","Podle pozadí"],["stone","Městský kámen"],["brick","Teplé cihly"],["wood","Dřevěné konstrukce"],["metal","Industriální kov"],["moss","Mech a příroda"],["crystal","Krystal a magie"],["snow","Sníh a led"],["ancient","Staré ruiny"],["sand","Pískovec"],["waterworks","Vodárenské zdivo"],["waterworksSteel","Vodárenská ocel"],["waterworksWood","Mořené dřevo"]];
