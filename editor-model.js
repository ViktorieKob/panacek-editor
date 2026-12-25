"use strict";

const editorCableColors=[
  ["","Bez označení","#64d5c6"],["red","Červená","#fa6975"],["blue","Modrá","#75b8ff"],
  ["yellow","Žlutá","#ffd46c"],["green","Zelená","#8bda8a"],["purple","Fialová","#caa3ff"]
];

function editorCableColor(id){
  return editorCableColors.find(color=>color[0]===id)||editorCableColors[0];
}

function editorCableFits(item,port){
  const destination=port.type==="socket"||item.cableSourceId===port.id?item.cableSourceId:item.cableInputId;
  const patchMatch=port.type==="cableInput"&&port.patchSource&&(item.source||item.cableSourceId)===port.patchSource;
  return (!destination||destination===port.id)&&(patchMatch||!port.cableColor||port.cableColor===item.cableColor);
}

const editorCableRouteLimit=24;
function installedWire(o){return o.type==="cable"&&["fixed","loose","damaged","cut"].includes(o.wireMode);}
function wireSwitch(o){return ["lever","switch","button","timedButton","dual","shadowSwitch","massScale"].includes(o.type);}
function wireTarget(o){if(pipeKind(o))return false;return o.type==="cableInput"||wireSwitch(o)||editorCanControl(o)&&!["block","keyGate"].includes(o.type);}
function wireSource(o){return editorControllers.has(o.type)&&o.type!=="waterTank";}
function wireLength(o){return o.unlimitedCable?"∞":o.cableLength+" px";}
function wireReach(o){return o.unlimitedCable?Infinity:o.cableLength;}
function wireReady(o){return o.type==="socket"&&o.permanentPower===true;}
function wireTargets(runtime,signals){
  const objects=runtime.level.objects;
  if(!objects.some(o=>o.type==="cable"))return;
  const byId=new Map(objects.map(o=>[o.id,o])),incoming=new Map(),outputs=new Map();
  function link(id,source,wire,closed){
    if(!incoming.has(id))incoming.set(id,[]);
    incoming.get(id).push({source,wire,closed});
  }
  for(const o of objects){
    if(!o.enabled)continue;
    const state=runtime.states.get(o.id);
    if(!state)continue;
    if(wireReady(o))signals.set(o.id,true);
    if(state.cableLink)link(o.id,state.cableLink.source,state.cableLink.item,true);
    if(!installedWire(o)){
      const target=o.type==="cable"&&byId.get(o.cableInputId);
      if(target?.enabled&&target.type!=="cableInput"&&wireTarget(target))link(target.id,null,o.id,false);
      continue;
    }
    state.live=false;
    const a=byId.get(o.cableSourceId),b=byId.get(o.cableInputId);
    if(!b||!b.enabled||!wireTarget(b))continue;
    const closed=o.wireMode==="fixed"||o.wireMode==="cut"&&!state.cut||o.wireMode==="damaged"&&state.repaired;
    link(b.id,a?.id,o.id,closed&&a?.enabled&&wireSource(a)&&(!a.cableColor||a.cableColor===o.cableColor)&&(!b.cableColor||b.cableColor===o.cableColor));
  }
  const visiting=new Set();
  function powered(id){
    if(outputs.has(id))return outputs.get(id);
    const o=byId.get(id);
    if(!o?.enabled||visiting.has(id))return false;
    visiting.add(id);
    let value=!!signals.get(id);
    if(o.type==="powerBranch"){
      const router=byId.get(o.router),r=runtime.states.get(o.router);
      value=!!(router?.enabled&&r&&powered(router.powerSource)&&runtime.time>=(r.switchUntil||0)&&(r.branch??router.startBranch)===o.startBranch);
      if(r)r.powered=powered(router?.powerSource);
    }
    const feed=incoming.get(id);
    if(feed){
      const on=feed.some(edge=>edge.closed&&powered(edge.source));
      value=wireSwitch(o)?on&&value:on;
    }
    visiting.delete(id);outputs.set(id,value);return value;
  }
  signals.wired=new Map();
  for(const [id,edges] of incoming){
    const value=powered(id);signals.wired.set(id,value);
    if(editorControllers.has(byId.get(id).type)){
      signals.set(id,value);runtime.states.get(id).pressed=value;
    }
    for(const edge of edges){
      const state=runtime.states.get(edge.wire);
      if(state&&edge.source)state.live=!!(edge.closed&&powered(edge.source));
    }
  }
  for(const o of objects)if(o.type==="powerBranch"&&o.enabled){
    signals.set(o.id,powered(o.id));runtime.states.get(o.id).pressed=signals.get(o.id);
  }
}
function editorCableDistance(points){
  return points.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p.x-points[i].x,p.y-points[i].y),0);
}

const editorButtonSkins=[
  ["original","Původní tlačítko"],
  ["red","Červené tlačítko"],
  ["rocker","Vypínač ON/OFF"],
  ["amber","Jantarové tlačítko"]
];

const editorBackdropGroups=[
  ["Stěny",[["backWall","Cihlová stěna",240,180],["backStone","Kamenná stěna",240,180],["backPanels","Kovové panely",240,180],["backPlanks","Dřevěné obložení",240,180],["backTiles","Kachličková stěna",200,160],["backPlaster","Omítnutá stěna",240,180]]],
  ["Nábytek",[["backTable","Stůl",100,80],["backBench","Lavice",120,40],["backShelf","Nástěnná police",100,20],["backCabinet","Skříňka",80,120],["backStool","Stolička",40,40],["backDesk","Psací stůl",120,80]]],
  ["Úchyty",[["cableHook","Háček na kabel",20,20],["cableRing","Kroužek na kabel",20,20],["cableClip","Příchytka kabelu",20,20],["cablePulley","Vodicí kladka",40,40],["backPeg","Věšák",20,20],["backRail","Závěsná lišta",100,20]]],
  ["Okna a dveře",[["backWindow","Čtyřdílné okno",100,100],["backRoundWindow","Kulaté okno",80,80],["backDoor","Dřevěné dveře",80,140],["backArch","Obloukové dveře",100,140],["backVent","Větrací mřížka",80,40],["backShutters","Okno s okenicemi",120,80]]],
  ["Světla",[["backSconce","Nástěnná lampa",40,60],["backLantern","Lucerna",40,60],["backPendant","Závěsná lampa",60,80],["backNeon","Světelná trubice",120,20],["backCandle","Svíčka",20,40],["backSpot","Reflektor",60,40]]],
  ["Vybavení",[["backPlant","Květináč",60,80],["backClock","Nástěnné hodiny",60,60],["backPicture","Obraz",80,60],["backBottle","Láhev",20,40],["backBooks","Stoh knih",60,40],["backCurtain","Závěs",80,120]]]
];
const editorOutdoorGroups=[
  ["Zeleň",[
    ["outOak","Rozložitý dub",150,190,"#618b54"],["outBirch","Bříza",100,200,"#a4a85d"],
    ["outPine","Smrk",110,190,"#45766a"],["outWillow","Smuteční vrba",170,190,"#80985a"],
    ["outHedge","Živý plot",160,54,"#608455"],["outBush","Kvetoucí keř",96,63,"#a776ab"],
    ["outReeds","Rákos u vody",75,64,"#879555"],["outFlowers","Záhon květin",115,35,"#e3979e"]
  ]],
  ["Park a náměstí",[
    ["outBench","Parková lavička",130,63,"#ae7646"],["outLamp","Pouliční lampa",62,180,"#4f5c69"],
    ["outFountain","Kašna",125,91,"#8597a8"],["outBin","Odpadkový koš",42,60,"#728688"],
    ["outPlanter","Venkovní květináč",78,66,"#b77559"],["outPicnic","Piknikový stůl",140,70,"#96684a"],
    ["outGazebo","Zahradní altán",180,150,"#8d6563"],["outBikeRack","Stojan na kola",110,42,"#8395a0"]
  ]],
  ["Cesty a oplocení",[
    ["outFence","Dřevěný plot",160,70,"#a88057"],["outIronFence","Kovaný plot",160,85,"#617485"],
    ["outWall","Nízká kamenná zídka",150,55,"#8d8a91"],["outBollard","Patník",27,54,"#8e929e"],
    ["outWaypost","Rozcestník",78,106,"#ac8055"],["outFootbridge","Dřevěná lávka",162,58,"#a87d56"],
    ["outStones","Nášlapné kameny",120,28,"#9295a2"],["outArch","Zahradní branka",104,126,"#849069"]
  ]],
  ["Les a venkov",[
    ["outRock","Skupina balvanů",105,58,"#8a8b9b"],["outLog","Padlý kmen",120,46,"#966848"],
    ["outStump","Pařez",55,42,"#986a4a"],["outLeaves","Hromádka listí",85,29,"#c48f55"],
    ["outMushrooms","Skupina hub",65,43,"#c26571"],["outHay","Balík slámy",65,48,"#c4a166"],
    ["outCart","Zahradní vozík",113,72,"#9f7250"],["outWell","Krytá studna",102,110,"#87939d"]
  ]],
  ["Stromy a porost",[
    ["outMaple","Javor s podzimním listím",145,174,"#c47750","tree",1],
    ["outCypress","Štíhlý cypřiš",63,180,"#49775c","conifer",3],
    ["outJuniper","Jalovec",93,108,"#658967","conifer",2],
    ["outPalm","Palma",121,174,"#728f51","tree",3],
    ["outAppleTree","Jabloň s jablky",131,157,"#748e55","tree",2],
    ["outTallGrass","Trs vysoké trávy",63,49,"#79925a","growth",7],
    ["outFern","Kapradí",74,55,"#75a062","growth",5],
    ["outBramble","Ostružiník",103,68,"#687f52","growth",6],
    ["outLavender","Záhon levandule",116,42,"#a384bd","flowers",7],
    ["outSunflowers","Slunečnice",107,90,"#efbe5e","flowers",4],
    ["outIvy","Břečťan na zdi",85,127,"#648950","growth",8],
    ["outCactus","Rozvětvený kaktus",79,108,"#75956c","tree",4]
  ]],
  ["Ulice a náměstí",[
    ["outLampDouble","Dvouramenná lampa",96,178,"#59677c","lamp",2],
    ["outLampModern","Moderní pouliční světlo",65,166,"#8491a4","lamp",3],
    ["outParkSeat","Kruhová parková lavička",122,56,"#b68b65","seat",3],
    ["outBusShelter","Zastávkový přístřešek",161,118,"#728b9b","shelter",2],
    ["outStreetClock","Pouliční hodiny na sloupu",62,155,"#647487","post",3],
    ["outMailbox","Poštovní schránka na stojanu",51,79,"#ae665b","post",4],
    ["outFlowerKiosk","Květinový stánek",130,113,"#a67184","stall",3],
    ["outCoffeeKiosk","Kávový stánek",132,117,"#805b52","stall",2],
    ["outRecycle","Tři nádoby na tříděný odpad",118,58,"#76888d","container",3],
    ["outStreetBarrier","Přenosná zábrana",117,57,"#cf8e59","fence",3],
    ["outTrafficCone","Dopravní kužel",33,47,"#db8054","marker",1],
    ["outNoticeBoard","Nástěnka s vývěskami",110,94,"#977254","post",5]
  ]],
  ["Zahrada a dvůr",[
    ["outRoseTrellis","Treláž s růžemi",105,128,"#ac688a","fence",4],
    ["outRaisedBed","Vyvýšený záhon",133,44,"#9f7756","container",4],
    ["outWateringCan","Konvička na zalévání",65,46,"#7896aa","tool",1],
    ["outWheelbarrow","Zahradní kolečko",106,61,"#a36d62","tool",2],
    ["outGardenTools","Hrábě a lopata",68,88,"#9a805d","tool",3],
    ["outPotStack","Stoh terakotových květináčů",59,66,"#ba8060","container",2],
    ["outGreenhouse","Malý skleník",163,114,"#8cb3a5","shelter",3],
    ["outGardenSwing","Zahradní houpačka",143,113,"#a6835e","shelter",4],
    ["outBirdBath","Pítko pro ptáky",68,71,"#91a1ac","water",1],
    ["outBirdhouse","Ptačí budka na kůlu",55,107,"#ab805b","post",6],
    ["outBeehive","Včelí úl",76,66,"#c69c61","container",5],
    ["outGardenLantern","Zahradní lucerna",42,58,"#627786","lamp",1]
  ]],
  ["Les, břeh a stezka",[
    ["outLogPile","Hranice dříví",115,63,"#a47450","supply",1],
    ["outBranch","Rozvětvená spadlá větev",119,51,"#937354","growth",4],
    ["outRockStack","Kamenný mužíček",51,72,"#9995a1","rock",1],
    ["outRiverBoulder","Oblý balvan u vody",96,55,"#7c8c96","rock",2],
    ["outLilyPads","Lekníny na hladině",113,30,"#76a179","water",2],
    ["outRiverDock","Dřevěné molo",138,63,"#9f805c","fence",5],
    ["outCanoe","Kánoe na břehu",145,46,"#b37a61","water",3],
    ["outBarrelPier","Sudy na molu",94,61,"#8b745a","supply",2],
    ["outRopeCoil","Svinuté lano",61,33,"#c2a77e","supply",3],
    ["outCampTent","Tábornický stan",133,108,"#a48769","shelter",5],
    ["outCampRing","Kamenné ohniště",74,33,"#a3816b","rock",3],
    ["outTrailMarker","Směrovka na stezce",68,91,"#b18558","post",2]
  ]],
  ["Ruiny a stavby",[
    ["outBrokenPillar","Ulomený kamenný sloup",55,100,"#a5a0a2","ruin",1],
    ["outStoneArch","Kamenný oblouk",128,135,"#918b99","ruin",2],
    ["outBrokenWall","Pobořená zídka",142,82,"#96848a","ruin",3],
    ["outObelisk","Obelisk v ruinách",56,133,"#9a909c","ruin",4],
    ["outStatue","Socha na podstavci",65,106,"#9cabb0","ruin",5],
    ["outRubble","Hromada suti",95,47,"#9b9092","rock",4],
    ["outFenceGate","Ozdobná kovaná brána",143,89,"#637385","fence",2],
    ["outLattice","Dřevěný laťkový plůtek",139,58,"#9b7d63","fence",1],
    ["outTerrace","Kamenné terasové stupně",120,62,"#a0a2ae","ruin",6],
    ["outWoodCrates","Stoh beden",108,72,"#9e7a59","supply",4],
    ["outSandbags","Pytle s pískem",115,55,"#ae986e","supply",5],
    ["outStoneTrough","Kamenný žlab",122,44,"#8b989d","water",4]
  ]],
  ["Trh a slavnosti",[
    ["outFarmStall","Farmářský stánek",146,113,"#aa7253","stall",1],
    ["outMarketAwning","Pruhované zastínění",168,58,"#ad716f","stall",4],
    ["outFruitCrates","Bedýnky s ovocem",111,59,"#b38b58","supply",6],
    ["outPumpkins","Dýně u cesty",103,42,"#cd8750","harvest",1],
    ["outHarvestBasket","Koš s úrodou",73,52,"#b79163","harvest",2],
    ["outScarecrow","Strašák v klobouku",107,121,"#a78160","harvest",3],
    ["outBunting","Girlanda s praporky",160,54,"#b8838c","festival",1],
    ["outStringLights","Řetěz s žárovkami",163,58,"#dbad7b","festival",2],
    ["outParasol","Slunečník",120,121,"#ac7782","festival",3],
    ["outDrinkTable","Stolek s občerstvením",122,71,"#a4826c","seat",2],
    ["outTicketBooth","Pokladna u vstupu",100,110,"#97738a","stall",5],
    ["outFestivalBanner","Průchozí slavnostní brána",151,130,"#a87d91","festival",4]
  ]],
  ["Zima · krajina",[
    ["outFrostPineTall","Vysoký zasněžený smrk",96,205,"#587c76","conifer",4],
    ["outFrostPines","Dvojice zasněžených smrků",152,149,"#527c73","conifer",5],
    ["outFrostBirches","Zasněžené břízy",123,174,"#d4c6b0","tree",5],
    ["outFrostOak","Holý dub pod sněhem",136,162,"#8f766c","tree",6],
    ["outFrostHedge","Živý plot se sněhem",160,56,"#6b8c77","growth",9],
    ["outFrostLog","Zasněžené dřevo",119,62,"#967d69","supply",1],
    ["outFrostRocks","Balvany pod sněhem",119,60,"#7a8b9b","rock",2],
    ["outSnowDrifts","Nafoukané závěje",164,46,"#9fb5cf","winter",1],
    ["outSnowbank","Vysoká sněhová závěj",144,69,"#a7bed3","winter",2],
    ["outIcicles","Rampouchy pod převisem",112,46,"#96c7da","winter",3],
    ["outIcyReeds","Rákos v jinovatce",85,67,"#82958c","growth",7],
    ["outFrozenBasin","Zamrzlá louže",124,36,"#91bfd9","winter",4]
  ],true],
  ["Zima · park a vesnice",[
    ["outSnowBench","Zasněžená parková lavička",135,63,"#957659","seat",1],
    ["outSnowLamp","Pouliční lampa se sněhem",65,159,"#626d80","lamp",4],
    ["outSnowFence","Plot se sněhovou čepicí",151,73,"#9b8672","fence",1],
    ["outSnowBridge","Lávka pod sněhem",142,58,"#8b746e","fence",5],
    ["outSnowWell","Studna se zasněženou střechou",108,113,"#8793a1","shelter",6],
    ["outSnowStall","Zasněžený zimní stánek",141,118,"#8d737b","stall",2],
    ["outSnowPlanter","Květináč se sněhem",78,58,"#ad8375","container",2],
    ["outSnowPost","Rozcestník se sněhem",80,105,"#9c816b","post",2],
    ["outSnowman","Sněhulák se šálou",73,88,"#bb798b","winter",5],
    ["outSled","Dřevěné sáňky",100,48,"#a38267","winter",6],
    ["outSkis","Opřené lyže a hůlky",57,108,"#af747d","winter",7],
    ["outSnowShovel","Lopata v závěji",52,92,"#748fa5","winter",8]
  ],true]
];
const editorOutdoorColors=Object.fromEntries(editorOutdoorGroups.flatMap(([,items])=>items.map(([id,,,,color])=>[id,color])));
const editorOutdoorProps=new Set(Object.keys(editorOutdoorColors));
const editorOutdoorDesigns=new Map(editorOutdoorGroups.flatMap(([,items,snow=false])=>
  items.filter(item=>item[5]).map(([id,,,,,form,detail])=>[id,{form,detail,snow}])));

const editorEnemyKinds={
  enemyEmber:{label:"Žhavík",w:80,h:46,speed:48,range:105,delay:1.9,weakness:"water",attack:"Ohnivý výdech"},
  enemyThrower:{label:"Mrštič",w:60,h:66,speed:57,range:225,delay:2.1,weakness:"stone",attack:"Hod semenem"},
  enemyRoller:{label:"Balvanec",w:82,h:49,speed:43,range:195,delay:2.6,weakness:"crush",attack:"Nájezd v kouli"},
  enemySpring:{label:"Pružiník",w:57,h:63,speed:43,range:115,delay:2.25,weakness:"stomp",attack:"Skok s dupnutím"}
};
const editorEnemyDefeats=[
  ["stomp","Skočit mu na hlavu"],["stone","Trefit ho hozeným kamínkem"],
  ["crush","Shodit na něj těžký předmět"],["water","Zasáhnout ho proudem vody"]
];
function editorEnemyProfile(o){
  const kind=editorEnemyKinds[o.type];
  if(!kind)return {};
  const number=(key,min,max,fallback)=>typeof o[key]==="number"&&Number.isFinite(o[key])?editorClamp(o[key],min,max):fallback;
  const methods=Array.isArray(o.enemyDefeats)?o.enemyDefeats:[kind.weakness];
  return {
    enemyDirection:o.enemyDirection==="left"?"left":"right",
    enemySpeed:number("enemySpeed",0,300,kind.speed),
    enemyPatrol:number("enemyPatrol",0,2000,160),
    enemyHop:number("enemyHop",0,30,0),
    enemyAttack:o.enemyAttack!==false,
    enemyAttackDelay:number("enemyAttackDelay",.2,30,kind.delay),
    enemyAttackSpeed:number("enemyAttackSpeed",.35,3,1),
    enemyAttackRange:number("enemyAttackRange",20,700,kind.range),
    enemyDefeats:editorEnemyDefeats.map(([id])=>id).filter(id=>methods.includes(id))
  };
}

const editorSignStyles=[["post","Na tyči"],["wall","Na zeď"],["hanging","Závěsná"],["bracket","Na bočním držáku"]];
function editorSignStyle(value){
  return editorSignStyles.some(([id])=>id===value)?value:"post";
}
const editorSignCatalog=[
  {id:"hint",label:"Cedule s nápovědou",type:"hint",group:"Cedule",w:30,h:58,signStyle:"post"},
  {id:"hintWall",label:"Nástěnná cedule",type:"hint",group:"Cedule",w:60,h:40,signStyle:"wall"},
  {id:"hintHanging",label:"Závěsná cedule",type:"hint",group:"Cedule",w:60,h:60,signStyle:"hanging"},
  {id:"hintBracket",label:"Vývěsní cedule",type:"hint",group:"Cedule",w:80,h:60,signStyle:"bracket"},
];
const editorPillarStyles=[["doric","Kamenný dórský sloup","fieldstoneWall"],["marble","Mramorový sloup","ceramic"],
  ["steel","Ocelový nosník","rivetedSteel"],["timber","Dřevěný trám","walnut"],["brickPier","Cihlový pilíř","brick"]];
const editorChestStyles=[["wood","Dřevěná truhla"],["copper","Měděná truhla"],["silver","Stříbrná truhla"],
  ["gold","Zlatá truhla"],["iron","Kovaná cestovní truhla"]];
const editorBarrelStyles=[["barrelWood","Dřevěný sud"],["barrelSteel","Ocelový sud"],["barrelCopper","Měděný sud"]];
const editorGoalStyles=[["outline","Světelný rám"],["cottage","Dřevěné dveře"],["apartment","Panelákový výtah"],
  ["factory","Tovární výtah"],["arch","Kamenná brána"],["greenhouse","Prosklené dveře skleníku"],["vault","Trezorové dveře"],["moonGate","Měsíční průchod"]];
// Seasonal painted goal artwork. Old style IDs remain valid for saved levels.
const editorGoalSeasons=[["winter","Zimní"],["spring","Jarní"],["summer","Letní"],["autumn","Podzimní"]];
const editorGoalTypes=[
  ["cottage","Dřevěné dveře","swing",120,140],
  ["double","Dvoukřídlé dveře","split",140,140],
  ["elevator","Výtahové dveře","slide",120,140],
  ["grille","Mřížová brána","lift",120,140],
  ["technical","Technické kovové dveře","slide",120,140],
  ["fairy","Pohádkové dveře","swing",120,140]
];
const editorSeasonalGoals=editorGoalSeasons.flatMap(([season,seasonLabel])=>editorGoalTypes.map(([type,label,animation,w,h])=>({id:season+"-"+type,season,seasonLabel,type,label,animation,w,h})));
const editorSeasonalGoal=id=>editorSeasonalGoals.find(g=>g.id===id);
const editorGoalStyle=value=>editorSeasonalGoal(value)||editorGoalStyles.some(([id])=>id===value)?value:"outline";
const editorTreeKinds={
  oak:{id:"treeOak",label:"Dub k pokácení",art:"outOak",w:148,h:195,top:.55,width:.20},
  spruce:{id:"treeSpruce",label:"Smrk k pokácení",art:"outPine",w:112,h:208,top:.76,width:.13},
  birch:{id:"treeBirch",label:"Bříza k pokácení",art:"outBirch",w:106,h:210,top:.55,width:.16},
  palm:{id:"treePalm",label:"Datlová palma",art:"palm",color:"#43835c",w:156,h:240,top:.25,width:.13},
  cactus:{id:"treeCactus",label:"Rozvětvený kaktus",art:"cactus",color:"#4c985d",w:100,h:140,top:.10,width:.30},
  sakura:{id:"treeSakura",label:"Kvetoucí sakura",art:"sakura",color:"#e99ab3",w:218,h:195,top:.47,width:.13},
  willow:{id:"treeWillow",label:"Smuteční vrba",art:"willow",color:"#729e5d",w:245,h:230,top:.52,width:.15},
  fir:{id:"treeFir",label:"Vysoká jedle",art:"fir",color:"#2d6753",w:124,h:260,top:.70,width:.13},
  christmas:{id:"treeChristmas",label:"Ozdobený vánoční smrk",art:"christmas",color:"#358063",w:124,h:185,top:.73,width:.13},
  sapling:{id:"treeSapling",label:"Mladý listnatý stromek",art:"sapling",color:"#8bbb67",w:74,h:102,top:.46,width:.15},
  sequoia:{id:"treeSequoia",label:"Velká sekvoj",art:"sequoia",color:"#35745b",w:198,h:310,top:.53,width:.20},
  agave:{id:"treeAgave",label:"Nízká agáve",art:"agave",color:"#589c91",w:110,h:64,top:.65,width:.26}
};
function editorTreeKind(o){return editorTreeKinds[o.treeKind]||editorTreeKinds.oak;}
function editorTreeSettings(o){
  return {treeKind:Object.hasOwn(editorTreeKinds,o.treeKind)?o.treeKind:"oak",treeSolid:o.treeSolid!==false,
    treeStump:o.treeStump!==false,breakable:o.breakable!==false,breakMethod:"tool",requiredTool:"chainsaw",
    decorColor:/^#[0-9a-f]{6}$/i.test(o.decorColor)?o.decorColor:"",
    animation:editorClamp(Number(o.animation)||.85,.15,3),
    durability:Math.round(editorClamp(Number(o.durability)||4,1,20)),breakByThrow:false,breakOnSignal:false,breakOnStep:false,behavior:"solid"};
}
function editorTreeTrunk(o){
  const tree=editorTreeKind(o),w=o.w*tree.width,h=o.h*(1-tree.top);
  const center=editorWorldPoint(o,o.w/2,o.h-h/2);
  return {...o,x:center.x-w/2,y:center.y-h/2,w,h,shape:"rect",cornerRadius:0,cornerRadii:null};
}

const editorPaintedLampCatalog=[
  ["winter-post","Zimní sloupová lampa","post",49,116,0.50000,0.29000,0.22193,0.18523,0.55882,0.20455],
  ["winter-hang","Zimní závěsná lucerna","hang",50,114,0.50000,0.81700,0.23770,0.69664,0.53279,0.24221],
  ["winter-floor","Zimní nízká lucerna","floor",64,74,0.50000,0.55000,0.23598,0.39638,0.52570,0.30181],
  ["spring-post","Jarní sloupová lampa","post",62,116,0.50000,0.25700,0.26059,0.15837,0.49364,0.19570],
  ["spring-hang","Jarní závěsná lucerna","hang",58,114,0.50000,0.81200,0.21005,0.69087,0.57306,0.24356],
  ["spring-floor","Jarní nízká lucerna","floor",64,74,0.50000,0.56000,0.25000,0.41788,0.49364,0.28102],
  ["summer-post","Letní sloupová lampa","post",51,116,0.50000,0.24000,0.25197,0.14965,0.48819,0.18097],
  ["summer-hang","Letní závěsná lucerna","hang",53,114,0.50000,0.81800,0.22667,0.72084,0.54933,0.19603],
  ["summer-floor","Letní nízká lucerna","floor",71,74,0.50000,0.52800,0.19298,0.37553,0.61623,0.29325],
  ["autumn-post","Podzimní sloupová lampa","post",52,116,0.50000,0.22200,0.22564,0.12877,0.50256,0.17981],
  ["autumn-hang","Podzimní závěsná lucerna","hang",65,114,0.50000,0.79400,0.19264,0.67901,0.61688,0.23086],
  ["autumn-floor","Podzimní nízká lucerna","floor",67,74,0.50000,0.51000,0.25877,0.35785,0.49342,0.28628],
  ["workshop-post","Dílenská sloupová lampa","post",48,116,0.50000,0.23800,0.22951,0.14773,0.54372,0.17727],
  ["workshop-hang","Dílenská závěsná lucerna","hang",48,114,0.49000,0.81200,0.18333,0.70267,0.61667,0.21138],
  ["workshop-floor","Dílenská nízká lucerna","floor",64,74,0.50000,0.47000,0.19914,0.31793,0.60171,0.30684],
  ["coast-post","Pobřežní sloupová lampa","post",49,116,0.50000,0.23300,0.27446,0.14351,0.42935,0.17566],
  ["coast-hang","Pobřežní závěsná lucerna","hang",55,114,0.50000,0.81600,0.21535,0.70131,0.57178,0.21744],
  ["coast-floor","Pobřežní nízká lucerna","floor",71,74,0.50000,0.48200,0.23840,0.32454,0.51477,0.33469]
].map(([art,label,lampMount,w,h,x,y,glassX,glassY,glassW,glassH])=>({
  id:"painted-"+art,label,lampMount,lampHead:"lantern",w,h,type:"lamp",group:"Osvětlení",
  lampArt:art,lampOrigin:[x,y],lampGlass:[glassX,glassY,glassW,glassH]
}));
const editorPaintedCandleCatalog=[
  ["candleLamp","Mosazný svícen","carry","brass",45,42,42.703,2.594,30],
  ["candlePillar","Vysoká vosková svíčka","carry","pillar",43,57,49.500,1.495,23],
  ["candleTea","Čajová svíčka v plechu","carry","tea",34,25,50.160,5.217,37],
  ["candleJar","Svíčka v květovaném skle","carry","jar",33,42,50.307,18.204,25],
  ["candleWall","Svíčka na nástěnném držáku","wall","wall",34,62,31.642,1.314,23]
].map(([previous,label,lampMount,candleArt,w,h,x,y,flame])=>({
  id:"painted-"+previous,previous,label,lampMount,candleArt,lampHead:"flame",w,h,type:"lamp",group:"Osvětlení",
  fireOrigin:{x,y,flame}
}));
const editorPaintedFireCatalog=[
  ["fireHearth","Kamenný krb","hearth","hearth",101,112,49.597,82.514,34,false],
  ["fireCamp","Kamenné ohniště","ground","ground",101,61,49.431,52.256,84,false],
  ["fireLogs","Hořící polínka","ground","logs",70,51,49.861,56.107,83,false],
  ["fireCauldron","Kotlík nad ohněm","tripod","tripod",103,125,50.000,88.527,26,true],
  ["fireBrazier","Oheň v kovovém koši","ground","brazier",66,78,50.838,20.379,39,false]
].map(([previous,label,lampMount,fireArt,w,h,x,y,flame,fireBehindBody])=>({
  id:"painted-"+previous,previous,label,lampMount,fireArt,lampHead:"flame",w,h,type:"lamp",group:"Osvětlení",
  fireOrigin:{x,y,flame,fireBehindBody}
}));
const editorWorkshopLampCatalog=[
  ["reflector","Směrový dílenský reflektor","wall","flood",83,75,0.75,0.8,[0.5437853107344632, 0.6739811912225705, 0.423728813559322, 0.29310344827586204],53,48,"#ffcf90","steady",300,[[0.55,0.9],[0.57,0.84],[0.65,0.77],[0.76,0.71],[0.88,0.68],[0.94,0.69],[0.96,0.73],[0.93,0.79],[0.85,0.87],[0.72,0.94],[0.62,0.96],[0.56,0.94]]],
  ["beacon","Výstražný maják","floor","alarm",54,63,0.5,0.43,[0.1606425702811245, 0.14162348877374784, 0.6907630522088354, 0.5474956822107081],90,100,"#ff4e53","blink",155,[[0.17,0.68],[0.18,0.43],[0.23,0.31],[0.33,0.2],[0.43,0.15],[0.53,0.15],[0.64,0.18],[0.75,0.25],[0.82,0.37],[0.84,0.67]]],
  ["ceiling","Stropní dílenské světlo","ceiling","flood",78,46,0.5,0.82,[0.04431314623338257, 0.69, 0.9231905465288035, 0.2825],90,125,"#ffe7b5","steady",255,[[0.05,0.8],[0.16,0.74],[0.35,0.71],[0.55,0.7],[0.75,0.72],[0.91,0.75],[0.96,0.8],[0.92,0.86],[0.83,0.91],[0.66,0.95],[0.43,0.96],[0.23,0.93],[0.1,0.87]]]
].map(([art,label,lampMount,lampHead,w,h,x,y,glass,direction,spread,color,effect,range,lensOutline])=>({
  id:"workshop-light-"+art,label,lampMount,lampHead,w,h,type:"lamp",group:"Osvětlení",
  workshopLampArt:art,lampOrigin:[x,y],lampGlass:glass,lensOutline,lightDefaults:{direction,spread,color,effect,range}
}));
const editorLampCatalog=[
  ["parkLantern","Parková lucerna","post","lantern",52,170],
  ["doubleStreet","Dvouramenná pouliční lampa","twin","round",96,178],
  ["streetLed","Silniční LED lampa","post","strip",64,174],
  ["dockFlood","Přístavní reflektor na stožáru","post","flood",58,188],
  ["bollard","Zahradní sloupek","post","square",30,63],
  ["stationGlobe","Nádražní koule","post","round",48,142],
  ["wallLantern","Hranatá nástěnná lucerna","wall","lantern",39,49],
  ["shipRound","Kulaté lodní světlo","wall","round",38,38],
  ["cagedOval","Oválná lampa s mřížkou","wall","cage",54,31],
  ["serviceBox","Hranaté servisní svítidlo","wall","square",52,32],
  ["wallFlood","Nástěnný reflektor","wall","flood",50,39],
  ["alarmLamp","Výstražné světlo","wall","alarm",32,30],
  ["workBell","Dílenský smaltovaný zvon","hang","shade",56,79],
  ["hangingGlobe","Závěsná mléčná koule","hang","round",45,78],
  ["chainLantern","Lucerna na řetězu","hang","lantern",40,91],
  ["fluorescent","Zářivková lišta","ceiling","strip",92,19],
  ["downSpot","Zapuštěné bodové světlo","ceiling","flood",38,22],
  ["chandelier","Lustr se třemi žárovkami","triple","round",103,83],
  ["oilLantern","Olejová lucerna","carry","lantern",33,47],
  ["deskLight","Kloubová stolní lampa","desk","shade",48,53],
  ["floorLight","Stojací lampa se stínidlem","floor","shade",48,144],
  ["hookLamp","Petrolejka na háku","hang","cage",34,72],
  ["candleLamp","Svíčka v mosazném svícnu","carry","flame",32,50],
  ["candlePillar","Vysoká vosková svíčka","carry","flame",25,55],
  ["candleTea","Čajová svíčka","carry","flame",26,28],
  ["candleJar","Svíčka ve skle","carry","flame",31,41],
  ["candleWall","Svíčka na nástěnném držáku","wall","flame",42,60],
  ["fireHearth","Kamenný krb","hearth","flame",125,112],
  ["fireCamp","Ohniště z kamenů","ground","flame",94,71],
  ["fireLogs","Hořící polínka","ground","flame",81,66],
  ["fireCauldron","Kotlík nad ohněm","tripod","flame",110,125],
  ["fireBrazier","Oheň v kovovém koši","ground","flame",75,78],
  ["tripodFlood","Reflektor na stativu","tripod","flood",54,76]
].map(([id,label,lampMount,lampHead,w,h])=>({id,label,lampMount,lampHead,w,h,type:"lamp",group:"Osvětlení"})).concat(editorPaintedLampCatalog,editorPaintedCandleCatalog,editorPaintedFireCatalog,editorWorkshopLampCatalog);
const editorFireStyles={
  candleLamp:{x:50,y:43,wax:"#efdcab",base:"#a7773e",flame:27},
  candlePillar:{x:50,y:30,wax:"#d77566",base:"#946e5d",flame:25},
  candleTea:{x:50,y:63,wax:"#f5e3b1",base:"#89949e",flame:41},
  candleJar:{x:50,y:49,wax:"#dcac87",base:"#649b91",flame:31},
  candleWall:{x:62,y:37,wax:"#ead8aa",base:"#725c53",flame:27},
  fireHearth:{x:50,y:83,base:"#817174",flame:44,range:245},
  fireCamp:{x:50,y:81,base:"#817d76",flame:64,range:215},
  fireLogs:{x:50,y:84,base:"#865741",flame:66,range:185},
  fireCauldron:{x:50,y:88,base:"#505761",flame:37,range:190},
  fireBrazier:{x:50,y:58,base:"#62616a",flame:52,range:195}
};
function editorArchivedLamp(item){
  return item.type==="lamp"&&!item.lampArt&&!item.candleArt&&!item.fireArt&&!item.workshopLampArt;
}
const editorIgniterChoices=[["matches","Sirky"],["lighter","Zapalovač"]];
const editorIgniters=new Set(editorIgniterChoices.map(([type])=>type));
for(const preset of editorPaintedCandleCatalog)
  editorFireStyles[preset.id]={...editorFireStyles[preset.previous],...preset.fireOrigin,candleArt:preset.candleArt};
for(const preset of editorPaintedFireCatalog)
  editorFireStyles[preset.id]={...editorFireStyles[preset.previous],...preset.fireOrigin,fireArt:preset.fireArt};
function editorFireStyle(o){
  return o.type==="lamp"&&Object.hasOwn(editorFireStyles,o.lampStyle)?editorFireStyles[o.lampStyle]:null;
}
function editorFirePoint(o){
  const style=editorFireStyle(o);
  return editorWorldPoint(o,o.w*style.x/100,o.h*(style.y-style.flame*.38)/100);
}
function editorMatchCount(o){
  return Number.isFinite(o.matchCount)?Math.round(editorClamp(o.matchCount,1,99)):5;
}
const editorDarkShapes=[["rect","Obdélník"],["ellipse","Elipsa"],["polygon","Polygon"]];
function editorLightingSettings(o){
  const n=(key,initial,min,max)=>Number.isFinite(o[key])?Math.max(min,Math.min(max,o[key])):initial;
  const color=(key,fallback)=>/^#[0-9a-f]{6}$/i.test(o[key]||"")?o[key]:fallback;
  if(o.type==="darkZone")return {
    darkness:n("darkness",85,0,100),darkFeather:n("darkFeather",18,0,160),darkTint:color("darkTint","#10101d"),
    darkShape:editorDarkShapes.some(([id])=>id===o.darkShape)?o.darkShape:"rect",
    darkPoints:Array.isArray(o.darkPoints)?o.darkPoints.filter(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))
      .slice(0,20).map(p=>p.map(v=>Math.max(0,Math.min(100,v)))):[],
    darkFit:o.darkFit!==false,darkInvert:o.darkInvert!==false
  };
  if(o.type!=="lamp")return {};
  const preset=editorLampCatalog.find(p=>p.id===o.lampStyle)||editorLampCatalog.find(p=>p.id===o.id)||editorLampCatalog[0];
  const directed=["flood","shade","strip"].includes(preset.lampHead);
  const defaults=preset.lightDefaults;
  const fire=editorFireStyle({...o,lampStyle:preset.id});
  return {
    lampStyle:preset.id,lightShape:["round","ellipse","cone","strip"].includes(o.lightShape)?o.lightShape:
      preset.lampHead==="strip"?"strip":directed?"cone":"round",
    lightRange:n("lightRange",defaults?.range??fire?.range??(fire?95:260),18,1250),lightPower:n("lightPower",85,0,100),
    lightSpread:n("lightSpread",defaults?.spread??(directed?65:100),6,175),lightSoft:n("lightSoft",70,0,100),
    lightGlow:n("lightGlow",32,0,100),lightDirection:n("lightDirection",defaults?.direction??90,-360,360),
    lightOffsetX:n("lightOffsetX",0,-2000,2000),lightOffsetY:n("lightOffsetY",0,-2000,2000),
    lightColor:color("lightColor",defaults?.color??(preset.lampHead==="alarm"?"#ff4e53":preset.lampHead==="strip"?"#c5e7ff":"#ffd28c")),
    lampColor:color("lampColor",fire?.base??"#465168"),lightEffect:["steady","pulse","blink","flicker"].includes(o.lightEffect)?o.lightEffect:defaults?.effect??"steady",
    lightPeriod:n("lightPeriod",1.3,.12,20),lightDelay:n("lightDelay",0,0,15),lightShadows:o.lightShadows!==false,lightBody:o.lightBody!==false,
    ...(preset.lampArt&&preset.lampMount==="hang"?{
      lampSwing:n("lampSwing",7,0,35),lampSwingPeriod:n("lampSwingPeriod",3.2,.5,20)
    }:{}),
    lightHostId:typeof o.lightHostId==="string"?o.lightHostId:"",
    ...(fire?{
      fireStartsLit:o.fireStartsLit!==false,fireWater:o.fireWater!==false,fireDanger:(o.fireDanger??o.fireHazard)===true,
      fireIgniters:editorIgniterChoices.map(([key])=>key).filter(key=>Array.isArray(o.fireIgniters)&&o.fireIgniters.includes(key)),
      fireIgniterId:typeof o.fireIgniterId==="string"?o.fireIgniterId:"",
      fireWaterSourceId:typeof o.fireWaterSourceId==="string"?o.fireWaterSourceId:""
    }:{})
  };
}

const editorPortalStyles=[
  ["classic","Klasický ovál"],["runes","Kamenný kruh s runami"],["rift","Prasklina v prostoru"],
  ["machine","Průmyslová komora"],["mirror","Kulaté zrcadlo"],["vines","Kořenová brána"]
];
const editorCustomCollectible={id:"collectible",type:"collectible",label:"Sběratelský předmět",group:"Sběr",w:32,h:32};
const editorCatalog=[
  {id:"rect",label:"Blok",group:"Terén",type:"block",w:160,h:80,shape:"rect"},
  {id:"ramp",label:"Rampa",group:"Terén",type:"block",w:200,h:100,shape:"ramp"},
  {id:"steps",label:"Schody",group:"Terén",type:"block",w:200,h:100,shape:"steps"},
  ...Object.entries(typeof editorFloorMaterials==="undefined"?{}:editorFloorMaterials).flatMap(([material,[name]])=>{
    const base={group:"Terén",type:"block",w:320,h:100,material,shape:"rect"};
    return [
      {...base,id:material,label:"Podlaha · "+name,section:"Podlahy",h:80},
      {...base,id:material+"-stairs",label:"Schody · "+name,section:"Schody",shape:"steps",w:240},
      {...base,id:material+"-up",label:"Kopec nahoru · "+name,section:"Kopce nahoru",shape:"ramp"},
      {...base,id:material+"-down",label:"Kopec dolů · "+name,section:"Kopce dolů",shape:"ramp",flipX:true},
      ...(typeof editorRoundedHillCatalog==="function"?editorRoundedHillCatalog(material):[]),
      ...[["stepStone","Nášlap",100,40],["peak","Špičatý ostrůvek",200,120],
        ["island","Zaoblený ostrůvek",260,120],["ledge","Římsa",220,80],
        ["terrace","Terasa",240,80],["arch","Oblouk",340,200]].map(([landform,title,w,h])=>({
          ...base,id:material+"-"+landform,label:title+" · "+name,landform,w,h,section:"Terénní díly"
        })),
      ...[["plain","Rovný"],["classic","S hlavicí a patkou"],["fluted","Členěný"]].map(([columnStyle,style])=>({
        ...base,id:material+"-"+columnStyle,label:style+" · "+name,section:"Sloupy",columnStyle,w:80,h:200
      }))
    ];
  }),
  ...(typeof editorTerrainSprites==="undefined"?[]:Object.entries(editorTerrainSprites).map(([id,sprite])=>({
    ...(sprite.artMaterial?{material:sprite.artMaterial,section:"Obrázkové rekvizity",artProp:true}:{}),
    id:"terrain-"+id,terrainSprite:id,label:sprite.label,group:"Terén",season:sprite.season,type:"block",w:sprite.w,h:sprite.h,shape:sprite.shape,...(id.startsWith("paint-extra-")?{breakable:!!sprite.breakable,breakMethod:"either",requiredTool:sprite.requiredTool}:{} )
  }))),
  ...editorPillarStyles.map(([style,label,material])=>({id:"pillar-"+style,label,material,type:"block",group:"Terén",
    section:"Sloupy",shape:"rect",w:style==="steel"?60:80,h:220,assetStyle:style,breakable:true,breakMethod:"tool",
    requiredTool:style==="timber"?"axe":style==="steel"?"hammer":"pickaxe"})),
  ...editorChestStyles.map(([style,label])=>({id:"chest-"+style,label,type:"chest",group:"Úkryty",
    section:"Truhly",w:80,h:60,assetStyle:style})),
  ...editorBarrelStyles.map(([style,label])=>({id:style,label,type:"crate",group:"Úkryty",section:"Sudy",
    w:60,h:80,assetStyle:style,breakable:true,breakInputs:[style==="barrelWood"?"axe":"hammer","fall"]})),
  {id:"ropeWalkway",label:"Dřevěná lanová lávka",type:"bridge",group:"Pohyb",w:260,h:32,assetStyle:"ropeWalkway"},
  ...[["coin","Zlatá mince"],["ring","Prsten"],["book","Kniha kouzel"],["potion","Lektvar"],["crown","Koruna"]].map(([rewardKind,label])=>({...editorCustomCollectible,id:"treasure-"+rewardKind,rewardKind,label,collectibleKind:"treasure-"+rewardKind})),
  {id:"diamond",label:"Broušený diamant",type:"diamond",group:"Sběr",w:36,h:30},
  ...editorLampCatalog,
  {id:"matches",type:"matches",label:"Sirky",group:"Nářadí",w:32,h:23},
  {id:"lighter",type:"lighter",label:"Zapalovač",group:"Nářadí",w:21,h:34},
  {id:"darkZone",type:"darkZone",label:"Tma",group:"Osvětlení",w:280,h:180},
  ...[
    ["breakIce","Rozbitný led","ice","ice","either","hammer"],
    ["breakWood","Dřevěná bedna","wood","solid","tool","axe"],
    ["breakStone","Rozbitný kámen","crackedSandstone","solid","tool","pickaxe"],
    ["breakCrystal","Rozbitný krystal","crystal","solid","tool","pickaxe"]
  ].map(([id,label,material,behavior,breakMethod,requiredTool])=>({id,label,material,behavior,breakMethod,requiredTool,breakable:true,group:"Rozbitné",type:"block",w:100,h:100,shape:"rect"})),
  ...[
    ["sword","Meč"],["hammer","Kladivo"],["axe","Sekera"],["pickaxe","Krumpáč"]
  ].map(([id,label])=>({id,label,type:id,group:"Nářadí",w:36,h:40})),
  {id:"chainsaw",label:"Motorová pila",type:"chainsaw",group:"Nářadí",w:62,h:32},
  ...Object.entries(editorTreeKinds).map(([treeKind,{id,label,w,h}])=>({
    id,label,treeKind,type:"tree",w,h,group:editorTreeKinds[treeKind].color?"Rostliny":"Rozbitné",breakable:true,requiredTool:"chainsaw",breakMethod:"tool"
  })),
  ...[
    ["iceCoating","Náledí","ice","auto","coating"],["snowCoating","Sněhová pokrývka","snow","auto","coating"],
    ["iceSurface","Klouzavý povrch","ice","ice"],["snowSurface","Bořivý sníh","snow","snow"],["boostSurface","Zrychlující povrch","boost","metal"],["slowSurface","Zpomalující povrch","slow","moss"],["beltSurface","Dopravní pás","conveyor","metal"]
  ].map(([id,label,behavior,material,surfaceVisual])=>({id,label,behavior,material,surfaceVisual,group:"Povrchy",type:"block",w:200,h:40,shape:"rect"})),
  ...[
    ["moving","Jezdící plošina",120,18],["bridge","Výsuvný most",180,20],
    ["ladder","Žebřík",40,160],["spring","Trampolína",80,40],["lift","Výtah",90,130],
    ["echo","Stínová plošina",140,20],["rotating","Otočná plošina",160,20],["dropBlock","Časovaný padající blok",120,34]
  ].map(([id,label,w,h])=>({id,label,w,h,type:id,group:"Pohyb"})),
  ...[
    ["button","Tlačítko",40,60],["lever","Páka",60,60],["switch","Podlahový spínač",60,20],
    ["shadowSwitch","Stínový spínač",60,20],["dual","Dvojitý spínač",120,20],["gate","Brána",90,116]
  ].map(([id,label,w,h])=>({id,label,w,h,type:id,group:"Spolupráce"})),
  ...editorButtonSkins.slice(1).map(([id,label])=>({
    id:"button-"+id,label,type:"button",group:"Spolupráce",w:40,h:60,buttonSkin:id
  })),
  ...Object.entries(editorEnemyKinds).map(([id,{label,w,h}])=>({id,type:id,label,w,h,group:"Nepřátelé"})),
  ...[
    ["crumble","Hroutící se blok",120,40],["spikes","Bodáky",100,24],
    ["laser","Laser",220,36],["weight","Kyvadlo",100,160],["boulder","Balvan",48,48],
    ["fog","Mlha / tekutina",160,50]
  ].map(([id,label,w,h])=>({id,label,w,h,type:id,group:"Překážky"})),
  ...[
    ["portal","Portál",60,100],["keyGate","Brána na klíč",90,116],
    ["shadowGate","Stínová brána",90,116],["beacon","Přepínací maják",60,64]
  ].map(([id,label,w,h])=>({id,label,w,h,type:id,group:"Portály a přechody"})),
  ...editorPortalStyles.slice(1).map(([portalStyle,label])=>({
    id:"portal-"+portalStyle,type:"portal",label:"Portál · "+label,portalStyle,w:60,h:100,group:"Portály a přechody"
  })),
  {id:"timedButton",label:"Časové tlačítko",type:"timedButton",group:"Spolupráce",w:40,h:60},
  ...[
    ["water","Voda",180,48],["lava","Láva",180,48],["wind","Vítr",200,110],
    ["updraft","Vzestupný proud",140,180],["slime","Lepivý sliz",160,28],["light","Jasný paprsek",120,180]
  ].map(([id,label,w,h])=>({id,label,w,h,type:id,group:"Elementy"})),
  {id:"dropChute",label:"Shoz předmětů",type:"dropChute",group:"Spolupráce",w:74,h:42},
  {id:"crate",label:"Posuvná bedna",type:"crate",group:"Spolupráce",w:60,h:60},
  {id:"socket",label:"Napájecí zásuvka",type:"socket",group:"Spolupráce",w:40,h:56},
  {id:"shadowModePad",label:"Deska proměny stínu",type:"shadowModePad",group:"Spolupráce",w:74,h:18},
  ...editorBackdropGroups.flatMap(([section,items])=>items.map(([id,label,w,h])=>({
    id,label,w,h,type:id,group:"Rekvizity pozadí",section
  }))),
  ...editorOutdoorGroups.flatMap(([section,items])=>items.map(([id,label,w,h])=>({
    id,label,w,h,type:id,group:"Venkovní rekvizity",section
  }))),
  {id:"girder",label:"Ocelová výztuha",type:"girder",group:"Dekorace",w:160,h:84},
  ...editorSignCatalog,
  ...editorSignCatalog.map(({id,...item},index)=>({...item,id:id+"Warning",signWarning:true,
    label:["Výstražná cedule na tyči","Nástěnná výstražná cedule","Závěsná výstražná cedule","Vývěsní výstražná cedule"][index]})),
  {id:"cableSource",label:"Napájecí zdroj s výstupem",type:"socket",group:"Spolupráce",w:48,h:56,socketMode:"cable"},
  {id:"cableInput",label:"Vstup stroje",type:"cableInput",group:"Spolupráce",w:48,h:56},
  {id:"waterTap",label:"Vodovodní kohoutek",type:"waterTap",group:"Vodní okruh",w:60,h:40},
  {id:"waterHose",label:"Hadice s tryskou",type:"waterHose",group:"Vodní okruh",w:40,h:20},
  {id:"waterTank",label:"Plnitelná nádrž / chodba",type:"waterTank",group:"Vodní okruh",w:240,h:120},
  {id:"cable",label:"Kabel",type:"cable",group:"Sběr",w:34,h:30,cableLength:180},
  {id:"oneWay",label:"Jednosměrná deska",type:"oneWay",group:"Pohyb",w:140,h:20},
  {id:"mossGrip",label:"Lepivý mech",type:"mossGrip",group:"Elementy",w:160,h:24},
  {id:"vine",label:"Trnová liána",type:"vine",group:"Překážky",w:120,h:36},
  {id:"magicWand",label:"Kouzelná hůlka",type:"magicWand",group:"Sběr",w:32,h:36,wandRange:220,wandDuration:5,wandCooldown:1},
  {id:"throwStone",label:"Kamínek na házení",type:"throwStone",group:"Sběr",w:26,h:22},
  {id:"snowGlobe",label:"Křehké sněžítko",type:"snowGlobe",group:"Rozbitné",w:60,h:60,breakable:true,breakMethod:"jumps"},
  ...[
    ["battery","Baterie",26,36],["moon","Měsíc",30,30],["shard","Střep",24,36],["key","Klíč",36,20],
    ["star","Hvězda",30,30],["gear","Ozubené kolo",30,30]
  ].map(([id,label,w,h])=>({id,label,w,h,type:id,group:"Sběr"})),
  {id:"rope",label:"Lano",type:"rope",group:"Lana",w:44,h:42},
  {id:"ropePost",label:"Sloup na lano",type:"ropePost",group:"Lana",w:32,h:60},
  ...editorCheckpointSkins.map(([skin,label])=>({id:skin==="original"?"checkpoint":"checkpoint-"+skin,
    label:skin==="original"?"Kontrolní bod":label,type:"checkpoint",group:"Kontrolní body",w:40,h:64,checkpointSkin:skin})),
  ...editorMachineCatalog,
  {id:"floatTank",label:"Nádrž s plovákem",type:"waterTank",group:"Vodní okruh",w:240,h:160,hasFloat:true,initialFill:20},
  {id:"coldTap",label:"Studený kohoutek",type:"waterTap",group:"Vodní okruh",w:60,h:40,waterTemperature:"cold"},
  {id:"hotTap",label:"Horký kohoutek",type:"waterTap",group:"Vodní okruh",w:60,h:40,waterTemperature:"warm",hotJetHazard:true},
  {id:"hotWater",label:"Horká voda · opaření",type:"water",group:"Elementy",w:180,h:60,waterTemperature:"warm"},
  {id:"blueCargoGate",label:"Modrá kontejnerová vrata",group:"Spolupráce",type:"gate",w:92,h:140,propMaterial:"blueCargo",mode:"signal"},
  {id:"rivetedBridge",label:"Nýtovaný výsuvný most",group:"Pohyb",type:"bridge",w:160,h:24,propMaterial:"rivetedSteel",mode:"signal"},
  {id:"armoredLift",label:"Pancéřovaný výtah",group:"Pohyb",type:"lift",w:104,h:144,propMaterial:"navyArmor"},
  {id:"bronzeBreakPanel",label:"Rozbitný bronzový plát",group:"Rozbitné",type:"block",w:100,h:80,material:"bronzeForge",breakable:true,breakMethod:"tool",requiredTool:"hammer"},
  {id:"greenSteelCrate",label:"Posuvná patinovaná bedna",group:"Spolupráce",type:"crate",w:60,h:60,propMaterial:"verdigrisArmor",breakable:true,breakMethod:"tool",requiredTool:"hammer"},
  {id:"treadDeck",label:"Protiskluzová jednosměrná deska",group:"Pohyb",type:"oneWay",w:140,h:20,propMaterial:"graphiteTread"},
  {id:"rivetedBackdrop",label:"Nýtované obložení",group:"Rekvizity pozadí",type:"backPanels",w:200,h:120,propMaterial:"rivetedSteel",opacity:100},
  {id:"navyLever",label:"Modrá průmyslová páka",group:"Spolupráce",type:"lever",w:60,h:60,propMaterial:"navyArmor"},
  {id:"treadSwitch",label:"Protiskluzový podlahový spínač",group:"Spolupráce",type:"switch",w:64,h:24,pressureMaterial:"graphiteTread"}

];
const lockKinds={
 digits:["Číselný zámek","0123456789","1234"],
 signs:["Symbolový zámek","★◆☀☂☾♣","024"],
 colors:["Barevný zámek","●●●●●●","0312"],
 sequence:["Sekvenční mechanismus","↑→↓←","0132"]
};
const lockColors=["#fa5967","#46a6ff","#ffcc39","#53d897","#c08bff","#ff893e"];
const lockNames=["Červená","Modrá","Žlutá","Zelená","Fialová","Oranžová"];
function boardForLock(o,objects){
  return o.lockBoardId&&objects?.find(b=>b.id===o.lockBoardId&&b.type==="lockBoard"&&b.boardKind===o.lockKind);
}
function lockAnswer(runtime,o){return lockCode(boardForLock(o,runtime.level.objects)||o);}
function lockCode(o){
  const [,keys,initial]=lockKinds[o.boardKind||o.lockKind];
  return String(o.lockCode??"").split("").filter(x=>/^[0-9]$/.test(x)&&+x<keys.length).slice(0,10).join("")||initial;
}
function lockGlyph(kind,n){return kind==="colors"?["🔴","🔵","🟡","🟢","🟣","🟠"][n]:lockKinds[kind][1][n];}
const controlDimensions={};
const powerIds=["socket","cableSource","cableInput","powerRouter","powerBranch","cableHook","cableRing","cableClip","cablePulley"];
const pipeParts=[
 ["right","Trubka vodorovná",120,28],["down","Trubka svislá",28,120],
 ["bend","Koleno dolů",68,68],["turn","Koleno do strany",68,68],
 ["stop","Průchozí ventil",96,56],["end","Výpusť potrubí · výtokové hrdlo",42,60]
];
for(const [kind,label,w,h] of pipeParts)editorCatalog.push({id:"aqua-pipe-"+kind,assetStyle:"aqua-pipe-"+kind,label,w,h,type:"waterTap",group:"Vodní okruh",section:"Voda a potrubí"});
for(const [kind,label,temp] of [["cold","studená","cold"],["hot","horká","warm"],["mix","směšovací","mixed"]]){
  const id="aqua-feed-"+kind;
  editorCatalog.push({id,assetStyle:id,label:"Trubka s kohoutkem · "+label,type:"waterTap",group:"Vodní okruh",section:"Voda a potrubí",w:104,h:76,waterTemperature:temp,hotJetHazard:temp==="warm"});
}
function pipeFeed(o){return o?.assetStyle?.startsWith("aqua-feed-");}
function pipeKind(o){return o?.assetStyle?.startsWith("aqua-pipe-")?o.assetStyle.slice(10):"";}
function pipeIn(o){return ["right","bend","stop"].includes(pipeKind(o))?editorWorldPoint(o,0,o.h/2):editorWorldPoint(o,o.w/2,0);}
function pipeOut(o,key){
  if(o.type==="waterSplitter")return editorWorldPoint(o,o.w*(key==="branchA"?.14:.86),o.h*.91);
  if(!pipeKind(o))return editorWaterOutlet(o);
  return ["right","turn","stop"].includes(pipeKind(o))?editorWorldPoint(o,o.w,o.h/2):editorWorldPoint(o,o.w/2,o.h);
}
function pipePorts(o){return o?.type==="waterSplitter"?["branchA","branchB"]:o?.type==="waterTap"&&pipeKind(o)!=="end"?["pipeTarget"]:[];}
const pipeJointTolerance=9;
function pipeSeat(from,key,to){
  const a=pipeOut(from,key);
  function axis(o,right){
    const origin=editorWorldPoint(o,0,0),tip=editorWorldPoint(o,right?1:0,right?0:1);
    return {x:tip.x-origin.x,y:tip.y-origin.y};
  }
  const u=axis(from,pipeFeed(from)||["right","turn","stop"].includes(pipeKind(from)));
  const v=axis(to,["right","bend","stop"].includes(pipeKind(to)));
  const turn=Math.abs(u.x*v.y-u.y*v.x)>.95;
  const r=turn?20:0;
  return {x:a.x+r*(u.x+v.x),y:a.y+r*(u.y+v.y),cx:a.x+r*u.x,cy:a.y+r*u.y,turn,u,v};
}
// Splice only a loose part. Existing routed pieces retain their own links on drag.
function pipeSplice(level,from,key,to,part){
  const k=pipeKind(part),straight=["right","down","stop"].includes(k);
  if(!straight&&!["turn","bend"].includes(k))return false;
  const a=pipeOut(from,key),b=pipeIn(to);
  const draft={...part};
  if(straight){
    const horizontal=pipeFeed(from)||["right","turn","stop"].includes(pipeKind(from));
    const base=editorWorldPoint(from,0,0),tip=editorWorldPoint(from,horizontal?1:0,horizontal?0:1);
    const ux=Math.round(tip.x-base.x),uy=Math.round(tip.y-base.y);
    draft.angle=(Math.round(Math.atan2(uy,ux)*180/Math.PI)+(k==="down"?270:360))%360;
    draft.flipX=draft.flipY=false;
    const reserve=pipeSeat(draft,"pipeTarget",to).turn?20:0;
    const length=(b.x-a.x)*ux+(b.y-a.y)*uy-reserve;
    if(length>=26&&k!=="stop")draft[k==="down"?"h":"w"]=length;
  }
  const seat=pipeSeat(from,key,draft),entry=pipeIn(draft);
  draft.x+=seat.x-entry.x;draft.y+=seat.y-entry.y;
  const next=pipeSeat(draft,"pipeTarget",to),dx=next.x-b.x,dy=next.y-b.y;
  if(Math.hypot(dx,dy)>0.01){
    // Leave room at closed joints, keeping the whole downstream assembly together.
    const byId=new Map(level.objects.map(o=>[o.id,o])),tail=new Set([to]);
    for(const obj of tail){
      if(obj===from||obj===part||editorLayoutLocked(level,obj.id)||level.groups?.some(g=>g.members.includes(obj.id)))return false;
      for(const port of pipePorts(obj)){
        const child=byId.get(obj[port]);
        if(pipeKind(child)||child?.type==="waterSplitter")tail.add(child);
      }
    }
    if([...tail].some(o=>o.x+dx<0||o.y+dy<0||o.x+dx+o.w>level.width||o.y+dy+o.h>level.height))return false;
    for(const obj of tail){obj.x+=dx;obj.y+=dy;}
  }
  Object.assign(part,draft,{pipeTarget:to.id});from[key]=part.id;
  return true;
}
function pipeDropBetween(level,part,radius,pointer){
  if(!part||!["right","down","stop","turn","bend"].includes(pipeKind(part))||part.pipeTarget)return false;
  const objects=level.objects,byId=new Map(objects.map(o=>[o.id,o]));
  const used=new Set(objects.flatMap(o=>pipePorts(o).map(k=>o[k])));
  const free=objects.filter(o=>!used.has(o.id)&&(pipeKind(o)||o.type==="waterSplitter"));
  if(used.has(part.id))return false;
  const center={x:part.x+part.w/2,y:part.y+part.h/2};
  let best=null;
  for(const from of objects)if(from!==part&&from.enabled)for(const key of pipePorts(from)){
    const a=pipeOut(from,key);
    const candidates=from[key]?[byId.get(from[key])]:free;
    for(const to of candidates){
      if(!to?.enabled||to===part||to===from||(!pipeKind(to)&&to.type!=="waterSplitter"))continue;
      const b=pipeIn(to),dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
      if(!from[key]&&(len<25||len>Math.max(part.w,part.h)+2*radius||Math.hypot(pipeIn(part).x-a.x,pipeIn(part).y-a.y)>radius))continue;
      function distance(p){
        const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(len*len||1)));
        const direct=Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);
        if(!from[key]||len<40)return direct;
        const mid=(a.y+b.y)/2;
        const span=(v,l,r)=>Math.max(0,Math.min(l,r)-v,v-Math.max(l,r));
        return Math.min(direct,Math.hypot(p.y-mid,span(p.x,a.x,b.x)),
          Math.hypot(p.x-a.x,span(p.y,a.y,mid)),Math.hypot(p.x-b.x,span(p.y,mid,b.y)));
      }
      const d=Math.min(distance(center),pointer?distance(pointer):Infinity);
      if(d<=(len<3?Math.min(radius,14):radius)&&(!best||d<best.d))best={from,key,to,d};
    }
  }
  return !!best&&pipeSplice(level,best.from,best.key,best.to,part);
}
function pipeJoin(moved,objects,radius,pointer=null){
  if(!moved||(!pipeKind(moved)&&moved.type!=="waterSplitter"&&moved.type!=="waterTap"))return false;
  const accepts=o=>!!pipeKind(o)||o.type==="waterSplitter";
  const used=new Set();
  for(const other of objects)for(const key of pipePorts(other))if(other[key])used.add(other[key]);
  let best=null;
  function check(from,to){
    if(!accepts(to)||(!pipeKind(from)&&!pipeKind(to)&&to.controlArt!=="aqua3"))return;

    for(const key of pipePorts(from)){
      if((used.has(to.id)&&from[key]!==to.id)||(from[key]&&from[key]!==to.id)||pipePorts(to).some(k=>to[k]===from.id))continue;
      const port=pipeOut(from,key),a=pipeSeat(from,key,to),b=pipeIn(to);
      const d=Math.min(Math.hypot(a.x-b.x,a.y-b.y),Math.hypot(port.x-b.x,port.y-b.y),
        pointer&&to===moved?Math.hypot(pointer.x-port.x,pointer.y-port.y):Infinity);
      if(d<=radius&&(!best||d<best.d))best={from,to,key,d,dx:a.x-b.x,dy:a.y-b.y};
    }
  }
  for(const other of objects)if(other!==moved&&other.enabled&&["waterTap","waterSplitter"].includes(other.type)){
    check(other,moved);check(moved,other);
  }
  if(!best)return false;
  const sign=best.to===moved?1:-1;
  moved.x+=sign*best.dx;moved.y+=sign*best.dy;best.from[best.key]=best.to.id;return true;
}
const aquaOld=["waterTap","coldTap","hotTap","waterSplitter","waterWheel","freezer","waterTank","floatTank"];
const aquaSizes=[[334,320],[330,321],[345,322],[345,338],[389,384],[351,217],[348,350],[397,257],[305,295]];
["waterTap","coldTap","hotTap","waterSplitter","waterWheel","freezer","pump","valve","drain"].forEach((key,i)=>{
  const old=editorCatalog.find(x=>x.id===key),controlArt="aqua"+i;
  const [w,h]=controlDimensions[controlArt]=aquaSizes[i],width=[64,64,64,84,108,94,96,76,58][i];
  editorCatalog.push({...old,id:"aqua-"+key,controlArt,label:old?.label||["Elektrické čerpadlo","Uzavírací ventil","Spínač odtoku nádrže"][i-6],
    type:old?.type||(i===6?"waterTap":"lever"),group:"Vodní okruh",section:"Voda a potrubí",w:width,h:Math.round(width*h/w)});
});
for(const key of ["waterTank","floatTank"]){
  const old=editorCatalog.find(x=>x.id===key);
  editorCatalog.push({...old,id:"aqua-"+key,assetStyle:"aqua-"+key,section:"Voda a potrubí"});
}
const wireDimensions=[[318,335],[418,365],[367,361],[381,360],[339,331],[344,274],[342,352],[385,260],[363,363]];
editorCatalog.push(...powerIds.map((id,i)=>{
  const old=editorCatalog.find(x=>x.id===id),controlArt="wire"+i;
  const [w,h]=controlDimensions[controlArt]=wireDimensions[i];
  const width=[60,80,68,84,56,36,32,38,44][i];
  return {...old,id:"electric-"+id,controlArt,group:"Elektřina",section:i<5?"Elektřina":"Kabely a vedení",w:width,h:Math.round(width*h/w)};
}));
editorCatalog.push(...Object.keys(lockKinds).map(boardKind=>{
  const controlArt="board-"+boardKind;
  controlDimensions[controlArt]=[1320,440];
  return {id:controlArt,controlArt,boardKind,type:"lockBoard",label:"Tabulka · "+({digits:"čísla",signs:"symboly",colors:"barvy",sequence:"šipky"})[boardKind],group:"Spolupráce",section:"Zámky a hlavolamy",w:210,h:70};
}));
editorCatalog.push(...Object.entries(lockKinds).map(([lockKind,[label]])=>{
  controlDimensions[lockKind]=[660,660];
  return {id:"lock-"+lockKind,controlArt:lockKind,lockKind,type:"button",label,group:"Spolupráce",section:"Zámky a hlavolamy",w:76,h:76};
}));
editorCatalog.push(...[
 ["hand","Ruční páka","lever",72,72],["wall","Nástěnná páka","lever",64,76],
 ["floor","Podlahová páka","lever",84,72],["wheel","Otočné kolo","lever",68,68],
 ["pull","Tahací provaz","lever",30,108],["slider","Posuvný vypínač","lever",68,60],
 ["rocker","Kolébkový vypínač","lever",56,64],["round","Kulaté tlačítko","button",56,56],
 ["square","Hranaté tlačítko","button",56,56],["timer","Časované tlačítko","timedButton",60,60],
 ["plate","Nášlapná deska","switch",80,30],["mass","Tlaková váha","massScale",108,36],
 ["shade","Stínová deska","shadowSwitch",80,30],["pair","Dvojitá deska","dual",160,30],
 ["secret","Skrytý spínač","switch",84,26]
].map(([controlArt,label,type,w,h])=>{
  controlDimensions[controlArt]=[w*4,h*4];
  return {id:"mechanical-"+controlArt,controlArt,label,type,w,h,group:"Spolupráce",section:"Obrázkové ovladače"};
}));
const editorPaintedControlKinds={
  floor:"podlahová páka",round:"tlačítko",slider:"posuvný vypínač",plate:"nášlapná deska"
};
const editorControlSkins=[
  ["winter","Zimní vesnice","Zimní","Zimní"],
  ["spring","Jarní vesnice","Jarní","Jarní"],
  ["summer","Letní les","Lesní","Lesní"],
  ["autumn","Podzimní vesnice","Podzimní","Podzimní"],
  ["workshop","Hodinářská dílna","Dílenská","Dílenské"],
  ["coast","Pobřeží","Pobřežní","Pobřežní"]
];
const editorControlSkinIds=new Set(editorControlSkins.map(([id])=>id));
editorCatalog.push(...editorControlSkins.flatMap(([skin,,adj,buttonAdj])=>
  Object.entries(editorPaintedControlKinds).map(([controlArt,kind])=>({
    ...editorCatalog.find(item=>item.id==="mechanical-"+controlArt),
    id:skin+"-control-"+controlArt,label:(controlArt==="round"?buttonAdj:
      controlArt==="slider"&&skin==="workshop"?"Dílenský":adj)+" "+kind,controlSkin:skin
  }))));
function editorArchivedControl(item){
  return item.id==="mechanical-"+item.controlArt&&Object.hasOwn(editorPaintedControlKinds,item.controlArt)||
    item.id.startsWith("electric-")&&Object.hasOwn(editorPaintedElectricKinds,item.controlArt);
}
const paintedElectricBatteryPixels={
  winter:[330,592],
  spring:[352,596],
  summer:[338,600],
  autumn:[334,605],
  coast:[333,610],
  workshop:[335,610]
};
const paintedElectricSockets={
  winter:{source:[51,61],input:[50,56],router:[[31,47],[70,47],[50,80]]},
  spring:{source:[50.9,59.0],input:[51.0,54.9],router:[[33.1,46.9],[69.8,46.9],[51.3,78.7]]},
  summer:{source:[51.1,61.1],input:[49.7,58.2],router:[[32.8,47.5],[70.1,48.4],[51.1,79.4]]},
  autumn:{source:[50.7,61.1],input:[50.9,57.1],router:[[33.5,49.7],[69.7,49.3],[50.7,79.5]]},
  coast:{source:[50.1,61.7],input:[51.2,57.4],router:[[32.3,48.6],[70.2,49.0],[50.5,79.9]]},
  workshop:{source:[50.5,58.1],input:[50.7,56.1],router:[[32.0,43.7],[69.7,43.7],[50.3,77.7]]}
};
const paintedElectricDimensions={
  spring:{battery:[352,596],source:[536,645],input:[307,368],router:[734,649]},
  summer:{battery:[338,600],source:[525,635],input:[330,365],router:[713,638]},
  autumn:{battery:[334,605],source:[544,661],input:[322,374],router:[741,667]},
  coast:{battery:[333,610],source:[533,661],input:[325,376],router:[702,651]},
  workshop:{battery:[335,610],source:[511,605],input:[311,348],router:[713,599]}
};
const paintedElectricParts={wire0:"source",wire1:"source",wire2:"input",wire3:"router"};
const editorPaintedElectricKinds={
  wire0:"zásuvka na baterii",wire1:"napájecí zdroj",
  wire2:"kabelový vstup",wire3:"rozvaděč A/B"
};
editorCatalog.push(...editorControlSkins.flatMap(([skin,,adj])=>[
  {...editorCatalog.find(item=>item.id==="battery"),id:skin+"-electric-battery",
    label:adj+" baterie",toolArt:skin+"-battery",
    w:Math.round(45*paintedElectricBatteryPixels[skin][0]/paintedElectricBatteryPixels[skin][1]),h:45},
  ...Object.entries(editorPaintedElectricKinds).map(([controlArt,kind])=>{
    const item=editorCatalog.find(entry=>entry.controlArt===controlArt);
    const pixels=paintedElectricDimensions[skin]?.[paintedElectricParts[controlArt]];
    const h=pixels?Math.round(item.w*pixels[1]/pixels[0]):item.h;
    return {...item,id:skin+"-electric-"+controlArt,h,controlSkin:skin,
      label:(skin==="workshop"&&controlArt!=="wire0"?"Dílenský":adj)+" "+kind};
  })
]));
function editorPaintedBattery(toolArt){
  return editorCatalog.find(item=>item.type==="battery"&&item.toolArt===toolArt&&item.id.endsWith("-electric-battery"));
}
const doorPixels={"doorSingle": [267, 351], "doorDouble": [359, 349], "doorSlide": [947, 960], "doorLift": [372, 351], "doorBars": [316, 344], "doorCastle": [381, 345], "doorHatch": [325, 318], "doorStone": [345, 355], "doorShelf": [355, 370], "doorRock": [353, 347], "caseBox": [351, 366], "caseBarrel": [353, 406], "caseChest": [443, 298], "caseWardrobe": [384, 472], "caseSafe": [410, 430], "caseWall": [435, 381], "caseGold": [610, 589], "caseChestGold": [740, 435], "caseSilver": [610, 589], "caseChestSilver": [740, 435], "doorMagic": [345, 355]};
editorCatalog.push(...Object.entries({Single:"Dubové dveře",Double:"Dvoukřídlé dveře",Slide:"Posuvné dveře",Lift:"Výsuvná brána",Bars:"Padací mříž",Castle:"Hradní brána",Hatch:"Podlahový poklop",Stone:"Tajná kamenná stěna",Shelf:"Tajná knihovna",Rock:"Runový balvan",Magic:"Kouzelná bariéra"}).map(([name,label])=>{
  const doorArt="door"+name,[w,h]=doorPixels[doorArt],height=name==="Hatch"?40:120;
  return {id:"painted-"+doorArt,doorArt,label,group:"Pohyb",type:"gate",w:height*w/h,h:height,mode:"manual"};
}));
editorCatalog.push(...[
  ["caseBox","Dřevěná bedna","crate",68],["caseGold","Zlatá bedna","crate",68],["caseSilver","Stříbrná bedna","crate",68],["caseBarrel","Pobitý sud","crate",80],
  ["caseChest","Dřevěná truhla","chest",62],["caseChestGold","Zlatá truhla","chest",62],["caseChestSilver","Stříbrná truhla","chest",62],["caseWardrobe","Dvoukřídlá skříň","chest",128],
  ["caseSafe","Ocelový trezor","chest",82],["caseWall","Rozbitná kamenná zeď","block",112]
].map(([caseArt,label,type,h])=>({id:"painted-"+caseArt,caseArt,label,type,h,w:h*doorPixels[caseArt][0]/doorPixels[caseArt][1],
  group:"Úkryty",section:"Obrázkové úkryty",...(type==="chest"?{}:{breakable:true,breakInputs:["hammer","axe","pickaxe","throwStone"]})})));
function editorMapObjectType(o){
  const battery=o.type==="battery"&&editorPaintedBattery(o.toolArt);
  if(battery)return {key:battery.id,label:battery.label,group:battery.group};
  if(o.assetStyle?.startsWith("aqua-")){const item=editorCatalog.find(c=>c.id===o.assetStyle);if(item)return {key:item.id,label:item.label,group:item.group};}
  if(o.controlArt){const item=editorCatalog.find(c=>c.controlArt===o.controlArt&&c.controlSkin===o.controlSkin);if(item)return {key:item.id,label:item.label,group:item.group};}
  if(o.doorArt){const item=editorCatalog.find(c=>c.doorArt===o.doorArt);if(item)return {key:item.id,label:item.label,group:item.group};}
  if(o.caseArt){const item=editorCatalog.find(c=>c.caseArt===o.caseArt);if(item)return {key:item.id,label:item.label,group:item.group};}
  if(o.type==="collectible"){const entry=editorCatalog.find(c=>c.rewardKind&&c.rewardKind===o.rewardKind)||editorCustomCollectible;return {key:entry.id,label:entry.label,group:entry.group};}
  if(o.id==="start"||o.id==="goal")return {key:o.id,label:o.id==="start"?"Start":"Cíl",group:"Značky mapy"};
  if(o.terrainSprite?.startsWith("paint-")){
    const entry=editorCatalog.find(c=>c.terrainSprite===o.terrainSprite);
    if(entry)return {key:entry.id,label:entry.label,group:entry.group};
  }
  if(o.brushStroke)return {key:"brush",label:"Tah štětce",group:"Terén"};
  let match;
  if(o.type==="block"&&o.material?.startsWith("floor-"))match=editorCatalog.find(entry=>
    entry.material===o.material&&entry.shape===o.shape&&entry.columnStyle===o.columnStyle&&entry.landform===o.landform&&
    (o.shape!=="ramp"||Boolean(entry.flipX)===Boolean(o.flipX)));
  if(o.assetStyle)match=editorCatalog.find(entry=>entry.type===o.type&&entry.assetStyle===o.assetStyle);
  if(match)return {key:match.id,label:match.label,group:match.group};
  if(o.type==="block"){
    const style=o.surfaceVisual==="coating"?"coating":undefined;
    match=editorCatalog.find(entry=>entry.type==="block"&&entry.behavior===o.behavior&&
      entry.surfaceVisual===style&&entry.group==="Povrchy");
    match??=editorCatalog.find(entry=>o.breakable&&entry.breakable&&entry.type==="block"&&entry.material===o.material);
    match??=editorCatalog.find(entry=>entry.type==="block"&&entry.group==="Terén"&&(entry.shape||"rect")===(o.shape||"rect"));
  }else if(o.type==="checkpoint")match=editorCatalog.find(entry=>entry.type==="checkpoint"&&entry.checkpointSkin===editorCheckpointSkin(o.checkpointSkin));
  else if(o.type==="hint")match=editorCatalog.find(entry=>entry.type==="hint"&&
    entry.signStyle===editorSignStyle(o.signStyle)&&Boolean(entry.signWarning)===(o.signWarning===true));
  else if(o.type==="lamp")match=editorLampCatalog.find(entry=>entry.id===o.lampStyle);
  else if(o.type==="tree")match=editorTreeKind(o);
  else match=editorCatalog.find(entry=>entry.id===o.type)||editorCatalog.find(entry=>entry.type===o.type);
  return match?{key:match.id,label:match.label,group:o.type==="tree"?"Rozbitné":match.group}:{key:o.type,label:o.type,group:"Ostatní"};
}
function editorPaletteGroups(query="",category=""){
  const normalize=text=>text.toLocaleLowerCase("cs").normalize("NFD").replace(/\p{M}/gu,"").trim();
  const search=normalize(query),groups=new Map();
  for(const item of editorCatalog){
    if(category&&item.group!==category)continue;
    if(search&&!normalize(item.label+" "+item.group).includes(search))continue;
    if(!groups.has(item.group))groups.set(item.group,[]);
    groups.get(item.group).push(item);
  }
  return groups;
}
const editorBackdropProps=new Set(editorBackdropGroups.flatMap(([,items])=>items.map(([id])=>id)));
const editorBackdropWalls=new Set(editorBackdropGroups[0][1].map(([id])=>id));
const editorBackdropFixtures=new Set(editorBackdropGroups[2][1].map(([id])=>id));
const editorCableMounts=new Set(["cableHook","cableRing","cableClip","cablePulley"]);
const editorBackdropColor=type=>editorOutdoorColors[type]??(editorBackdropWalls.has(type)?"#786483":
  editorBackdropGroups[1][1].some(([id])=>id===type)?"#a47456":"#ad8abe");
function editorIsBackdrop(o){return editorOutdoorProps.has(o.type)||editorBackdropProps.has(o.type)||o.type==="girder"&&o.background===true;}
function editorBackdropOrder(objects){
  const decorations=objects.filter(editorIsBackdrop);
  return [...decorations.filter(o=>editorBackdropWalls.has(o.type)),...decorations.filter(o=>!editorBackdropWalls.has(o.type))];
}
const editorControlMarks=[["","Bez značky"],["circle","Kruh"],["square","Čtverec"],
  ["triangle","Trojúhelník"],["diamond","Kosočtverec"],["cross","Kříž"],["star","Hvězda"]];
function editorControlMark(value){return editorControlMarks.some(([id])=>id===value)?value:"";}
const editorLayerChoices=[["auto","Automaticky"],["back","Vzadu"],["background","Pozadí"],["terrain","Terén"],["objects","Před terénem"],["front","Nejvyšší vrstva objektů"]];
const editorRenderLayers={back:-10,background:0,terrain:10,objects:20,front:30};
function editorLayerMode(value){
  return editorLayerChoices.some(([id])=>id===value)?value:"auto";
}
function editorRenderLayer(o,level){
  const host=level&&o.renderLayer==="auto"&&editorSurfaceHost(level,o);
  const target=host||o;
  return editorRenderLayers[editorLayerMode(target.renderLayer)]??
    (editorIsBackdrop(target)?0:target.type==="block"?10:20);
}
function editorLayerOrder(value){return Number.isFinite(value)?Math.max(-100,Math.min(100,Math.round(value))):0;}
function editorLayerEntry(o,level){
  const host=o.renderLayer==="auto"&&editorSurfaceHost(level,o);
  const layer=editorRenderLayer(o,level);
  const sequenceFor=item=>item&&(item.renderSequenceLayer===layer||
    item.renderSequenceLayer===undefined&&layer===editorRenderLayers.front)&&
    Number.isSafeInteger(item.renderSequence)&&item.renderSequence>0?item.renderSequence:0;
  return {o,host,layer,depth:editorLayerOrder(o.renderOrder||host?.renderOrder),
    sequence:sequenceFor(o)||sequenceFor(host)};
}
function editorRenderOrder(level){
  const items=[...editorBackdropOrder(level.objects),...editorTerrainOrder(level.blocks),...level.objects.filter(o=>!editorIsBackdrop(o))];
  const positions=new Map(items.map((o,i)=>[o.id,i]));
  const order=items.map(o=>{
    const row=editorLayerEntry(o,level);
    return {...row,position:row.host?positions.get(row.host.id)+.5:positions.get(o.id)};
  });
  return order.sort((a,b)=>a.layer-b.layer||(a.layer===30?(+!!a.o.explicitFront)-(+!!b.o.explicitFront):0)||a.depth-b.depth||a.sequence-b.sequence||a.position-b.position).map(row=>row.o);
}
function editorOverActor(o){return o.actorBehind===true||o.renderLayer==="front"&&o.explicitFront===true&&o.actorBehind!==false;}
function editorPlaceInFront(level,placed,explicit=false){
  let depth=-1,sequence=0;
  for(const o of [...level.blocks,...level.objects]){
    const row=editorLayerEntry(o,level);
    if(row.layer!==editorRenderLayers.front)continue;
    depth=Math.max(depth,row.depth);
    sequence=Math.max(sequence,row.sequence);
  }
  for(const o of placed){
    depth=editorLayerOrder(depth+1);
    o.renderLayer="front";
    if(explicit)o.explicitFront=true;
    o.renderOrder=depth;
    o.renderSequence=++sequence;
    o.renderSequenceLayer=editorRenderLayers.front;
  }
}
function editorStackBounds(object){
  if(object.surfaceVisual==="coating"){
    const points=editorCoatingPolygons(object).flat();
    if(points.length){
      const xs=points.map(([x])=>x),ys=points.map(([,y])=>y);
      const x=Math.min(...xs),y=Math.min(...ys);
      return {x,y,w:Math.max(...xs)-x,h:Math.max(...ys)-y};
    }
  }
  return editorObjectBounds(object);
}
function editorLayerStack(level,objects,position=o=>o){
  const selection=Array.isArray(objects)?objects:[objects];
  const ids=new Set(selection.map(o=>o.id));
  const bounds=selection.map(o=>editorStackBounds(position(o)));
  return editorRenderOrder(level).filter(o=>{
    if(ids.has(o.id))return true;
    const candidate=editorStackBounds(position(o));
    return bounds.some(b=>b.x<candidate.x+candidate.w-1e-6&&candidate.x<b.x+b.w-1e-6&&
      b.y<candidate.y+candidate.h-1e-6&&candidate.y<b.y+b.h-1e-6);
  });
}
function editorLayerStepTarget(stack,objects,direction){
  const ids=new Set((Array.isArray(objects)?objects:[objects]).map(o=>o.id));
  const ordered=direction>0?stack:stack.slice().reverse();
  const first=ordered.findIndex(o=>ids.has(o.id)),last=ordered.findLastIndex(o=>ids.has(o.id));
  if(first<0)return null;
  return ordered[last+1]||ordered.slice(first+1,last).find(o=>!ids.has(o.id))||null;
}
function editorMoveLayerBeside(level,objects,target,direction){
  const ids=new Set((Array.isArray(objects)?objects:[objects]).map(o=>o.id));
  const {layer,depth}=editorLayerEntry(target,level),order=editorRenderOrder(level);
  const moving=order.filter(o=>ids.has(o.id));
  const peers=order.filter(o=>{
    const row=editorLayerEntry(o,level);
    return !ids.has(o.id)&&row.layer===layer&&row.depth===depth;
  });
  const index=peers.indexOf(target);
  if(index<0||!moving.length)return;
  // Preserve the rest of the bucket and the relative order of the moved members.
  peers.splice(index+(direction>0?1:0),0,...moving);
  const mode=Object.keys(editorRenderLayers).find(key=>editorRenderLayers[key]===layer);
  for(const object of moving){
    object.renderLayer=mode;object.explicitFront=!!target.explicitFront;
    object.renderOrder=depth;
  }
  peers.forEach((o,i)=>{
    o.renderSequence=i+1;
    o.renderSequenceLayer=layer;
  });
}
const editorBuiltDeckTypes=new Set(["moving","lift","bridge","rotating","dropBlock","echo"]);
const editorBuiltGateTypes=new Set(["gate","keyGate","shadowGate"]);
const editorOpacityMotionTypes=new Set([...editorBuiltDeckTypes,...editorBuiltGateTypes,
  "block","crumble","boulder","weight","spring","crate","metalWeight","dropChute","magnet","fan","lever"]);
function editorHasMotionOpacity(o){
  return editorOpacityMotionTypes.has(o.type)||Boolean(editorEnemyKinds[o.type])||editorHasRoute(o);
}
function editorMotionOpacity(o){
  return editorHasMotionOpacity(o)&&Number.isFinite(o.opacity)?editorClamp(o.opacity,0,100):100;
}
function editorObjectOpacity(object){
  if(Number.isFinite(object.opacity))return editorClamp(object.opacity,0,100);
  return editorBackdropWalls.has(object.type)?55:100;
}
function editorVisibilityOpacity(object,groupOpacities,reveal=0){
  if(object.wandHidden===true)return reveal;
  return editorObjectOpacity(object)/100*editorMemberOpacity(groupOpacities,object);
}
function editorPaintOpacity(ctx,opacity,draw){
  if(opacity<=0)return;
  if(opacity===1){draw();return;}
  ctx.save();
  ctx.globalAlpha*=opacity;
  draw();
  ctx.restore();
}
const editorWandFields=[
  ["wandRange","Dosah odhalení (px)",220,20,1600,10],
  ["wandDuration","Doba odhalení (s)",5,.5,60,.1],
  ["wandCooldown","Prodleva mezi mávnutími (s)",1,.5,30,.1]
];
function editorWandValue(object,[key,,initial,min,max]){
  return editorClamp(Number.isFinite(object[key])?object[key]:initial,min,max);
}
const editorBuiltClimbingTypes=new Set(["ladder","oneWay"]);
const editorTools=new Set(["hammer","axe","pickaxe","chainsaw","sword"]);
function hasIllustration(o){return !o.workshop&&(!!o.controlArt||illustratedItems.has(o.type)||typeof rewardKind==="function"&&!!rewardKind(o));}
const illustratedItems=new Set([...editorTools,...editorIgniters,"magicWand","key","battery","seed","throwStone"]);
const editorBuiltRewards=new Set(["moon","star","shard","key","gear","battery","throwStone"]);
const editorBuiltHazards=new Set(["snowGlobe","spikes","laser","weight","boulder"]);
const editorBuiltSignsAndPads=new Set(["hint","shadowModePad"]);
const editorBuiltPowerPorts=new Set(["socket","cableInput"]);
const editorBuiltContainers=new Set(["crate","dropChute"]);
const editorBuiltCooperativeSwitches=new Set(["shadowSwitch","dual"]);
const editorBuiltWallButtons=new Set(["button","timedButton"]);
const editorBuiltMachines=new Set([...editorMachineTypes,"waterTap","waterTank"]);
function editorHasBuiltPropMaterial(type){
  return Object.hasOwn(editorEnemyKinds,type)||editorZoneMaterials.has(type)||editorBackdropProps.has(type)||editorBuiltMachines.has(type)||editorBuiltDeckTypes.has(type)||editorBuiltGateTypes.has(type)||editorBuiltClimbingTypes.has(type)||editorBuiltWallButtons.has(type)||editorBuiltCooperativeSwitches.has(type)||editorBuiltContainers.has(type)||type==="tree"||editorBuiltPowerPorts.has(type)||editorBuiltSignsAndPads.has(type)||editorBuiltHazards.has(type)||editorBuiltRewards.has(type)||editorTools.has(type)||["portal","beacon","girder","spring","checkpoint","cable","waterHose","ropePost"].includes(type);
}
function editorPropMaterials(type){
  return Object.entries(editorAtlasMaterials)
    .filter(([id])=>editorPropMaterial(type,id))
    .map(([id,material])=>[id,material.label]);
}
function editorPropMaterial(type,value){
  if((type==="switch"||type==="lever")&&Object.hasOwn(editorWallMaterials,value))return "";
  return (type==="switch"||type==="lever"||editorHasBuiltPropMaterial(type))&&Object.hasOwn(editorAtlasMaterials,value)?value:"";
}
function editorCatalogMaterialCount(item){
  return item.type==="block"||item.type==="crumble"?Object.keys(editorAtlasMaterials).length:editorPropMaterials(item.type).length;
}
function editorPropMaterialImage(type,id,active=false){
  if(type==="switch")return "/panacek-editor/assets/pressure-switches/"+id+"-"+(active?"down":"up")+".webp";
  if(type==="lever")return "/panacek-editor/assets/material-levers/"+id+"-"+(active?"right":"left")+".webp";
}
const editorUseControllers=new Set(["chest","ropePost","waterTap","waterHose","button","timedButton","lever","socket","cableInput",...editorMachineUse]);
const editorZones=new Set(["mossGrip","water","lava","wind","updraft","slime","light"]);
const editorZoneMaterials=new Set([...editorZones,"fog","vine"]);
const editorControllers=new Set(["waterTank","socket","cableInput","timedButton","button","lever","switch","shadowSwitch","dual",...editorMachineSignals]);
const editorToolNames={sword:"Meč",hammer:"Kladivo",axe:"Sekera",pickaxe:"Krumpáč",chainsaw:"Motorová pila"};
const editorBreakChoices=[["jump","Skokem (hlavou nebo nohama)"],...Object.entries(editorToolNames),["throwStone","Hozeným kamenem"]];
const editorBreakableTypes=new Set(["block","crumble","crate","snowGlobe","tree"]);
function editorCollapsesOnStep(o){
  if(!Array.isArray(o.breakInputs))return o.breakOnStep===true;
  return o.breakInputs.includes("step")&&o.behavior!=="fragile"&&o.type!=="crumble";
}
function editorBreakInputs(o){
  if(!o.doorArt&&!editorBreakableTypes.has(o.type))return [];
  if(Array.isArray(o.breakInputs))return o.breakInputs;
  const inputs=[];
  if(o.breakable&&o.breakMethod!=="tool")inputs.push("jump");
  if(o.breakable&&o.breakMethod!=="jumps"&&["block","crumble","tree"].includes(o.type))inputs.push(o.requiredTool);
  if(o.breakByThrow&&!o.breakOnSignal&&(o.breakable||o.type==="crate"))inputs.push("throwStone");
  if(o.type==="crate"&&o.breakOnDrop!==false)inputs.push("fall");
  if(o.breakOnStep||o.behavior==="fragile"||o.type==="crumble")inputs.push("step");
  return inputs;
}
function editorBreakToolOption(level,method){
  if(Object.hasOwn(editorToolNames,method))return {type:method,item:null};
  if(typeof method!=="string"||!method.startsWith("tool:"))return null;
  const item=level.objects.find(o=>o.id===method.slice(5)&&editorTools.has(o.type));
  return item?{type:item.type,item}:null;
}
function editorBreakToolOptions(level,o){return editorBreakInputs(o).map(method=>editorBreakToolOption(level,method)).filter(Boolean);}
function editorAllowedBreakTool(run,o){
  const options=editorBreakToolOptions(run.level,o);
  return options.find(({type,item})=>item&&item.enabled!==false&&run.tools.has(type)&&run.collected.has(item.id)&&!run.spentPower.has(item.id))
    ??options.find(({type,item})=>!item&&run.tools.has(type));
}
function editorToolDamageAllowed(run,o,tool){
  return editorBreakToolOptions(run.level,o).some(({type,item})=>run.tools.has(type)&&(!tool||tool===type)&&
    (!item||item.enabled!==false&&run.collected.has(item.id)&&!run.spentPower.has(item.id)&&(!tool||run.action?.toolId===item.id)));
}
function editorMissingToolNotice(level,method){
  if(method==="throwStone")return "Hoď kamínek (F nebo tlačítko Hodit).";
  if(method==="jump")return "Zkus skok.";
  const option=editorBreakToolOption(level,method);
  return option?"Použij nástroj: "+(option.item?.name||editorToolNames[option.type])+".":typeof method==="string"&&method.startsWith("tool:")?"Chybí přiřazený nástroj.":"";
}


const editorCollectors=new Set(["collectible",...editorIgniters,"magicWand","battery","cable","waterHose","rope","moon","shard","diamond","key","star","gear","throwStone","seed",...editorTools]);
const editorPickupInfoTypes=new Set(["collectible",...editorIgniters,"magicWand","battery","cable","waterHose","rope","key","throwStone","seed",...editorTools]);
const editorAirflows=new Set(["wind","updraft"]);
const editorTimed=new Set([...editorAirflows,...editorMachineControls,"waterTap","laser","bridge","moving","lift","spikes","fog","weight","boulder","gate","echo","rotating","dropBlock","dropChute"]);
const editorCanControl=o=>["lamp","darkZone"].includes(o.type)||editorTimed.has(o.type)||o.type==="block"&&o.breakOnSignal;
const editorIsContainer=o=>o.roleStorage===true||o.type==="tree"||o.type==="chest"||o.type==="crate"||o.type==="dropChute"||o.type==="snowGlobe"||
  o.type==="block"&&(o.breakable||o.breakOnSignal||o.behavior==="fragile")||o.type==="crumble";
const editorClamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const editorClone=value=>JSON.parse(JSON.stringify(value));
const editorFlowDirections=[["right","Doprava"],["left","Doleva"],["up","Nahoru"],["down","Dolů"]];
const editorFlowVectors={right:[1,0],left:[-1,0],up:[0,-1],down:[0,1]};
function editorFlowVector(o){
  const [x,y]=editorFlowVectors[o.flowDirection]||editorFlowVectors[o.type==="updraft"?"up":"right"];
  return [x,y];
}
function editorZoneSettings(o){
  const number=(key,min,max,value)=>typeof o[key]==="number"&&Number.isFinite(o[key])?editorClamp(o[key],min,max):value;
  switch(o.type){
    case "lava":return {lavaHits:Math.round(number("lavaHits",1,10,2)),lavaInterval:number("lavaInterval",0,15,0),waterCanCool:o.waterCanCool!==false,coolingTime:number("coolingTime",.1,15,.8)};
    case "waterTap":return {waterTemperature:["warm","mixed"].includes(o.waterTemperature)?o.waterTemperature:"cold",
      hotWaterSource:typeof o.hotWaterSource==="string"?o.hotWaterSource:"",
      waterRate:number("waterRate",0,200,25),tapStartsOpen:o.tapStartsOpen===true};
    case "waterHose":return {hoseLength:number("hoseLength",40,3000,350),sprayRange:number("sprayRange",20,600,100)};
    case "waterTank":return {...editorZoneSettings({...o,type:"water"}),
      initialFill:number("initialFill",0,100,0),fillThreshold:number("fillThreshold",1,100,80),
      drainRate:number("drainRate",0,100,0),showTankFrame:o.showTankFrame!==false};
    case "water":return {waterTemperature:o.waterTemperature==="warm"?"warm":"cold",breathTime:number("breathTime",.5,60,8),waterSpeed:number("waterSpeed",10,100,55),swimSpeed:number("swimSpeed",40,500,165)};
    case "wind":
    case "updraft":return {showFan:o.showFan===true,zoneStrength:number("zoneStrength",10,650,100),flowDirection:editorFlowDirections.some(([id])=>id===o.flowDirection)?o.flowDirection:o.type==="updraft"?"up":"right"};
    case "slime":return {slimeJump:number("slimeJump",50,450,250),slimeSpeed:number("slimeSpeed",10,100,100)};
    default:return {};
  }
}
const editorWaterParts=new Set(["waterTap","waterHose","waterTank"]);
function editorHoseObstacles(pieces,start,reach){
  return pieces.map(({polygon})=>{
    const normals=polygon.map(([x,y],i)=>{
      const [nx,ny]=polygon[(i+1)%polygon.length],dx=nx-x,dy=ny-y;
      const length=Math.hypot(dx,dy)||1;
      return [dy/length,-dx/length];
    });
    const padded=polygon.map(([x,y],i)=>{
      const a=normals[(i+normals.length-1)%normals.length],b=normals[i];
      const offset=4/Math.max(.25,1+a[0]*b[0]+a[1]*b[1]);
      return [x+(a[0]+b[0])*offset,y+(a[1]+b[1])*offset];
    });
    return {polygon,normals,corners:padded,x0:Math.min(...padded.map(p=>p[0])),
      x1:Math.max(...padded.map(p=>p[0])),y0:Math.min(...padded.map(p=>p[1])),y1:Math.max(...padded.map(p=>p[1]))};
  }).filter(o=>o.x0<=start.x+reach&&o.x1>=start.x-reach&&o.y0<=start.y+reach&&o.y1>=start.y-reach);
}

function editorHoseSegmentClear(a,b,obstacles){
  for(const o of obstacles){
    if(Math.max(a.x,b.x)<o.x0||Math.min(a.x,b.x)>o.x1||
      Math.max(a.y,b.y)<o.y0||Math.min(a.y,b.y)>o.y1)continue;
    let low=0,high=1,insideA=true,insideB=true;
    for(let i=0;i<o.polygon.length;i++){
      const [x,y]=o.polygon[i],[nx,ny]=o.normals[i];
      const from=(a.x-x)*nx+(a.y-y)*ny+.0001,to=(b.x-x)*nx+(b.y-y)*ny+.0001;
      insideA&&=from<0;insideB&&=to<0;
      if(from>=0&&to>=0){low=1;high=0;break;}
      if(from>=0)low=Math.max(low,from/(from-to));
      if(to>=0)high=Math.min(high,from/(from-to));
    }
    // A nozzle or outlet may sit flush within the extra drawing clearance.
    if(!insideA&&!insideB&&high-low>1e-7)return false;
  }
  return true;
}

function editorHosePath(start,end,obstacles,bends=[]){
  const clear=(a,b)=>editorHoseSegmentClear(a,b,obstacles);
  if(clear(start,end))return [start,end];
  const corners=obstacles.flatMap(o=>o.corners);
  const buried=point=>obstacles.some(o=>point.x>o.x0&&point.x<o.x1&&point.y>o.y0&&point.y<o.y1&&
    o.polygon.every(([x,y],i)=>{
      const [nx,ny]=o.normals[i];
      return (point.x-x)*nx+(point.y-y)*ny<-.0001;
    }));
  const retained=[start];
  for(const bend of bends){
    const supported=corners.some(([x,y])=>Math.abs(x-bend.x)<.001&&Math.abs(y-bend.y)<.001);
    if(!supported||buried(bend)||!clear(retained.at(-1),bend))break;
    retained.push(bend);
  }
  // Release the loose end up to the first bend that still keeps it outside an obstacle.
  for(let i=retained.length-2;i>0;i--){
    if(clear(retained[i],end))retained.length=i+1;
  }
  const anchor=retained.at(-1);
  if(clear(anchor,end))return [...retained,end];

  const nodes=[anchor,end];
  for(const [x,y] of corners){
    const point={x,y};
    if(!buried(point))nodes.push(point);
  }
  const distances=nodes.map(()=>Infinity),parents=nodes.map(()=>-1),visited=new Set();
  distances[0]=0;
  while(true){
    let current=-1,best=Infinity;
    for(let i=0;i<nodes.length;i++){
      if(!visited.has(i)&&distances[i]<best){current=i;best=distances[i];}
    }
    if(current<0)return null;
    if(current===1)break;
    visited.add(current);
    const from=nodes[current];
    for(let i=1;i<nodes.length;i++){
      if(visited.has(i))continue;
      const to=nodes[i],distance=best+Math.hypot(from.x-to.x,from.y-to.y);
      if(distance>=distances[i]||!clear(from,to))continue;
      distances[i]=distance;parents[i]=current;
    }
  }
  const route=[];
  for(let i=1;i!==0;i=parents[i])route.push(nodes[i]);
  return [...retained,...route.reverse()];
}

function editorWaterIsHot(tap,signals){
  return tap.waterTemperature==="warm"||tap.waterTemperature==="mixed"&&Boolean(signals.get(tap.hotWaterSource));
}
function editorIceCanMelt(block){
  return block.type==="block"&&(block.meltWithHotWater===true||block.meltWithHotWater!==false&&block.behavior==="ice"&&block.surfaceVisual==="coating");
}
function editorSharedMeltMember(object){
  return object.type==="block"&&(["snow","ice"].includes(object.behavior)||["snow","ice"].includes(object.material));
}
function editorMeltDuration(value){
  return editorClamp(Number(value)||1.2,.1,15);
}

function editorWaterOutlet(o){
  if(pipeFeed(o))return editorWorldPoint(o,o.w,o.h*.76);
  if(pipeKind(o))return pipeOut(o);
  if(o.type==="waterTap"&&o.controlArt?.startsWith("aqua"))return editorWorldPoint(o,o.w*(o.controlArt==="aqua6"?.73:.8),o.h*.96);
  if(o.type==="waterTap"&&o.assetStyle==="voda-led-kohoutek")return editorWorldPoint(o,o.w*.8,o.h*.96);
  return editorWorldPoint(o,o.w*(o.type==="waterTap"?.77:1),o.h*(o.type==="waterTap"?.73:.5));
}
function editorSprayPoints(hose){
  return hose.sprayRoute?.length?hose.sprayRoute:[{x:hose.sprayRange||100,y:36}];
}
function editorWaterJet(hose,pose){
  const origin=editorWaterOutlet(pose);
  if(hose.sprayRoute?.length){
    const points=[origin,...hose.sprayRoute.map(({x,y})=>editorWorldPoint(pose,pose.w+x,pose.h/2+y))];
    const spans=points.slice(1).map((p,i)=>editorMachineDistance(points[i],p));
    const total=spans.reduce((sum,span)=>sum+span,0);
    const jet=t=>{
      let remaining=total*t;
      for(let i=0;i<spans.length;i++){
        const span=spans[i];
        if(span&&remaining<=span)return editorMachinePos(points[i],points[i+1],remaining/span);
        remaining-=span;
      }
      return points.at(-1);
    };
    jet.distance=total;
    return jet;
  }
  const end=editorWorldPoint(pose,pose.w+hose.sprayRange,pose.h/2);
  return t=>({x:origin.x+(end.x-origin.x)*t,y:origin.y+(end.y-origin.y)*t+36*t*t});
}
function editorTapJet(tap,levelBottom){
  const origin=editorWaterOutlet(tap);
  const distance=Math.max(0,levelBottom-origin.y);
  return t=>({x:origin.x,y:origin.y+distance*t});
}
const editorCyclingDevices=new Set(["spikes","laser","fog","gate","bridge","dropBlock"]);
const editorSwingingDevices=new Set(["weight","rotating"]);

function editorAlwaysCycle(o,time){
  if(o.mode!=="always"||!editorCyclingDevices.has(o.type))return null;
  const extended=Math.max(0,o.extendedPause||0),retracted=Math.max(0,o.retractedPause||0);
  if(!extended&&!retracted)return null;
  const movement=Math.max(.05,o.animation);
  const clock=time-(o.initialDelay||0);
  if(clock<0)return 0;
  let phase=clock%(extended+retracted+2*movement);
  if(phase<retracted)return 0;
  phase-=retracted;
  if(phase<movement)return phase/movement;
  phase-=movement;
  return phase<extended?1:Math.max(0,1-(phase-extended)/movement);
}

function editorSwingClock(o,clock){
  const wait=o.mode==="always"?Math.max(0,o.swingPause||0):0;
  if(!wait)return clock;
  const period=Math.max(.05,o.period),quarter=period/4;
  if(clock<quarter)return clock;
  const phase=(clock-quarter)%(period+2*wait);
  if(phase<wait)return quarter;
  if(phase<wait+period/2)return quarter+phase-wait;
  if(phase<2*wait+period/2)return quarter*3;
  return quarter*3+phase-2*wait-period/2;
}

function editorKeyFitsGate(key,gate){
  return key.type==="key"&&(!key.keyGateId||key.keyGateId===gate.id)&&(!gate.requiresKey||gate.requiresKey===key.id);
}
function editorPowerItemFitsSocket(item,socket){
  return item.type===socket.powerItem&&(item.type!=="battery"||!item.batterySocketId||item.batterySocketId===socket.id);
}
const editorSnowCoatingSinkDepth=2;
const editorDefaultTextureScale=25;
const editorPortalEffects=[["pulse","Světelná vlna"],["swirl","Víření"],["shards","Rozlet jisker"],["scan","Průchod paprsku"],["none","Bez efektu"]];
const editorPortalExits=[["auto","Automaticky"],["up","Nahoru"],["down","Dolů"],["left","Doleva"],["right","Doprava"]];
function editorPortalSettings(o){
  const valid=(options,value)=>options.find(([id])=>id===value)?.[0]??options[0][0];
  return {portalStyle:valid(editorPortalStyles,o.portalStyle),portalEffect:valid(editorPortalEffects,o.portalEffect),
    portalExit:valid(editorPortalExits,o.portalExit),
    portalDuration:Number.isFinite(o.portalDuration)?editorClamp(o.portalDuration,.15,1.5):.55,
    portalDirection:["left","right","up","down"].includes(o.portalDirection)?o.portalDirection:"both"};
}
function editorPortalExitPose(o,actor,body){
  const b=editorObjectBounds(o),center=editorWorldPoint(o,o.w/2,o.h/2);
  const automatic=!o.portalExit||o.portalExit==="auto";
  const direction=automatic?(b.w>b.h+.01?"up":"ground"):o.portalExit;
  const half=actor.halfWidth||12;
  if(direction==="up")return {x:center.x,y:b.y,vx:0,vy:-260,dx:0,dy:-1};
  if(direction==="down")return {x:center.x,y:b.y+b.h+body+1,vx:0,vy:130,dx:0,dy:1};
  if(direction==="left"||direction==="right"){
    const sign=direction==="left"?-1:1;
    return {x:(sign<0?b.x:b.x+b.w)+sign*(half+1),y:center.y+body/2,vx:sign*180,vy:0,dx:sign,dy:0};
  }
  return {x:center.x,y:b.y+b.h,vx:actor.vx||0,vy:0,dx:0,dy:-1};
}

const editorHazardSkins=[["auto","Podle prostředí"],["winter","Zima · led a sníh"],["spring","Jaro · mech a měď"],["summer","Léto · dřevo a bronz"],["autumn","Podzim · patina a rez"],["workshop","Dílna · ocel a mosaz"],["coast","Pobřeží · kámen a kování"],["archive","Archiv – původní grafika"]];
const editorPaintedHazardTypes=new Set(["spikes","vine","weight","boulder","lava",...Object.keys(editorEnemyKinds)]);
function editorHazardSkin(o,setting=""){
  const skin=editorHazardSkins.some(([id])=>id===o.hazardSkin)?o.hazardSkin:"auto";
  if(o.propArtwork==="original")return "archive";
  if(skin!=="auto")return skin;
  const scene=(typeof setting==="string"?setting:setting?.id||"")+" "+(o.theme||"");
  if(/winter|snow|frost|ice|zima/i.test(scene))return "winter";
  if(/spring|greenhouse|garden|jaro/i.test(scene))return "spring";
  if(/autumn|harvest|podzim/i.test(scene))return "autumn";
  if(/coast|harbor|shipyard|pier|sea|port/i.test(scene))return "coast";
  if(/workshop|factory|waterworks|station|industrial/i.test(scene))return "workshop";
  return "summer";
}
function editorWeightHead(o){
  return {w:editorClamp(Number.isFinite(o.weightHeadWidth)?o.weightHeadWidth:28,8,400),h:editorClamp(Number.isFinite(o.weightHeadHeight)?o.weightHeadHeight:22,8,400)};
}
for(const item of [...editorCatalog])if(editorPaintedHazardTypes.has(item.type)&&item.id===item.type){
  for(const [skin,label] of editorHazardSkins.slice(1))editorCatalog.push({...item,id:item.id+"-skin-"+skin,label:item.label+" · "+label.split(" · ")[0],hazardSkin:skin,section:label.split(" · ")[0]});
}

// General physical carry is separate from the native bell's portable property.
const editorPressureProfileV1 = {"id":"control.pressure-plate","version":1,"adapter":"native-painted-plate","event":"pressure.contact","animation":"controlPlate","compatibleIds":["winter-control-plate","spring-control-plate","summer-control-plate","autumn-control-plate","workshop-control-plate","coast-control-plate"]};
const editorLadderProfileV1 = {"id":"movement.ladder","version":1,"adapter":"native-ladder","event":"ladder.grip","animation":"ladder","compatibleIds":["ladder"]};
const editorMotionProfiles=[{...editorPressureProfileV1,runtime:"switch"},{...editorLadderProfileV1,runtime:"ladder"}];
function editorMotionProfileValid(p){
 return editorMotionProfiles.some(profile=>!!p&&typeof p==="object"&&!Array.isArray(p)&&Object.keys(p).length===7&&p.id===profile.id&&p.version===profile.version&&p.adapter===profile.adapter&&p.event===profile.event&&p.animation===profile.animation&&profile.compatibleIds.includes(p.assetId)&&typeof p.enabled==="boolean");
}
function editorMotionRowValid(row){
 return !!row?.main&&!row.archived&&editorMotionProfileValid(row.motionProfile)&&row.motionProfile.assetId===row.id&&editorMotionProfiles.some(p=>p.id===row.motionProfile.id&&p.runtime===row.type);
}
function editorPressureProfileValid(p){
 return !!p&&typeof p==="object"&&!Array.isArray(p)&&Object.keys(p).length===7&&p.id===editorPressureProfileV1.id&&p.version===editorPressureProfileV1.version&&p.adapter===editorPressureProfileV1.adapter&&p.event===editorPressureProfileV1.event&&p.animation===editorPressureProfileV1.animation&&editorPressureProfileV1.compatibleIds.includes(p.assetId)&&typeof p.enabled==="boolean";
}
function editorPressureProfileEligible(o){
 return !!o&&o.type==="switch"&&o.controlArt==="plate"&&!o.workshop&&!o.studioArt&&editorPressureProfileV1.compatibleIds.includes(o.controlSkin+"-control-plate");
}
function editorPressureMotionEnabled(o){
 const p=o?.studioMotionProfile;
 return !editorPressureProfileEligible(o)||!editorPressureProfileValid(p)||p.assetId!==o.controlSkin+"-control-plate"||p.enabled;
}
function editorPressureProfileDefault(o,row){
 if(editorPressureProfileEligible(o)&&row?.main&&!row.archived&&row.type==="switch"&&row.id===o.controlSkin+"-control-plate"&&editorPressureProfileValid(row.motionProfile)&&row.motionProfile.assetId===row.id)
  o.studioMotionProfile=structuredClone(row.motionProfile);
 return o;
}
function editorPressureProfileOverride(o,enabled){
 if(!editorPressureProfileEligible(o)||typeof enabled!=="boolean")return null;
 const {id,version,adapter,event,animation}=editorPressureProfileV1;
 return {id,version,adapter,event,animation,assetId:o.controlSkin+"-control-plate",enabled};
}

function editorLadderProfileEligible(o){
 return !!o&&o.type==="ladder"&&!o.workshop&&!o.studioArt&&(!o.studioCatalogId||o.studioCatalogId==="ladder");
}
function editorLadderProfileValid(p){return editorMotionProfileValid(p)&&p.id===editorLadderProfileV1.id&&p.assetId==="ladder";}
function editorLadderClimbEnabled(o){
 const p=o?.studioMotionProfile;
 return !editorLadderProfileEligible(o)||!editorLadderProfileValid(p)||p.enabled;
}
function editorLadderProfileDefault(o,row){
 if(editorLadderProfileEligible(o)&&editorMotionRowValid(row)&&row.type==="ladder"&&row.id==="ladder")o.studioMotionProfile=structuredClone(row.motionProfile);
 return o;
}
function editorLadderProfileOverride(o,enabled){
 if(!editorLadderProfileEligible(o)||typeof enabled!=="boolean")return null;
 const {id,version,adapter,event,animation}=editorLadderProfileV1;
 return {id,version,adapter,event,animation,assetId:"ladder",enabled};
}
function editorMotionProfileDefault(o,row){
 editorPressureProfileDefault(o,row);
 return editorLadderProfileDefault(o,row);
}
const editorHandTypes=Object.freeze({"mechanical-hand": "lever", "mechanical-wall": "lever", "winter-control-floor": "lever", "spring-control-floor": "lever", "summer-control-floor": "lever", "autumn-control-floor": "lever", "workshop-control-floor": "lever", "coast-control-floor": "lever", "mechanical-square": "button", "mechanical-timer": "timedButton", "winter-control-round": "button", "spring-control-round": "button", "summer-control-round": "button", "autumn-control-round": "button", "workshop-control-round": "button", "coast-control-round": "button"});
function editorHandBindingValid(b,id,type){
 const a=b?.anchor,lever=type==="lever";
 return Object.hasOwn(editorHandTypes,id)&&editorHandTypes[id]===type&&
  !!b&&!Array.isArray(b)&&Object.keys(b).length===7&&b.version===1&&b.assetId===id&&
  b.id===(lever?"control.lever":"control.button")&&b.animation===(lever?"controlLever":"controlButton")&&
  b.event==="control.use"&&typeof b.enabled==="boolean"&&!!a&&!Array.isArray(a)&&Object.keys(a).length===2&&
  [a.x,a.y].every(n=>Number.isInteger(n)&&Math.abs(n)<=50);
}
function editorMotionBindingRowValid(row){
 return !!row?.main&&!row.archived&&editorHandBindingValid(row.motionBinding,row.id,row.type);
}
function editorHandId(o){
 if(!o||o.workshop||o.studioArt||o.lockKind||o.boardKind||o.doorArt||o.roleDecoration)return null;
 const id=o.controlSkin?o.controlSkin+"-control-"+o.controlArt:"mechanical-"+o.controlArt;
 return (!o.studioCatalogId||o.studioCatalogId===id)&&Object.hasOwn(editorHandTypes,id)&&editorHandTypes[id]===o.type?id:null;
}
function editorHandBinding(o){
 const b=o?.studioMotionBinding;
 return b&&editorHandBindingValid(b,editorHandId(o),o.type)?b:null;
}
function editorApplyMotionSnapshots(o,row){
 editorMotionProfileDefault(o,row);
 if(editorMotionBindingRowValid(row)&&row.id===editorHandId(o))o.studioMotionBinding=structuredClone(row.motionBinding);
 return o;
}
function editorCarryEnabled(o){return o?.carryEnabled===true||(o?.carryEnabled===undefined&&o?.carryableCrate===true);}
// Zones and actors are not loose props. Keep their original physics intact.
function editorCarryBlocked(level,o){
  return !!(o.surfaceHostId||o.coverageGeometry||o.brushStroke||o.surfaceVisual==="coating"||o.motionParentId||editorGroupMotionHost(level,o)||editorHasRoute(o)||o.mounted||installedWire(o)||o.ropePrebound||o.pipeTarget||o.carriedTarget||editorEnemyKinds[o.type]||editorZones.has(o.type)||["fog","vine","waterTank","weight","boulder","rotating","dropBlock","moving","lift","bridge","echo","ropePost","ropeEye","waterHose","waterTap","pipe","cableInput","socket"].includes(o.type));
}
function editorCarryLoose(level,o){return editorCarryEnabled(o)&&!editorCarryBlocked(level,o);}
function editorCarryDefault(object,row){if(row?.carryEnabled===true)object.carryEnabled=true;return object;}

function editorObjectDefaults(item,{legacyTexture=false}={}) {
  return {id:crypto.randomUUID(),type:item.type,x:0,y:0,w:item.w,h:item.h,shape:item.shape||"rect",cornerRadius:0,cornerMode:"all",renderLayer:"auto",renderOrder:0,snowMode:"auto",snowJumpHeight:50,hideInSnow:false,
    dropHeight:60,breakByThrow:item.type==="snowGlobe",breakable:Boolean(item.breakable),breakMethod:item.breakMethod||"either",requiredTool:item.requiredTool||"hammer",durability:item.type==="snowGlobe"?1:2,angle:0,flipX:item.flipX===true,flipY:false,enabled:true,material:item.material||"auto",theme:"auto",behavior:item.behavior||(item.type==="crumble"?"fragile":"solid"),surfaceVisual:item.surfaceVisual||"solid",surfaceBaseMaterial:"auto",coatingThickness:item.behavior==="snow"?16:6,surfaceVersion:2,slipperiness:85,iceControl:45,iceDrift:60,iceMaxSpeed:700,slopeForce:1,speedFactor:item.behavior==="slow"?.5:1.6,sinkDepth:item.surfaceVisual==="coating"?(item.behavior==="snow"?editorSnowCoatingSinkDepth:16):20,sinkSpeed:18,snowSpeed:.55,snowRecovery:7.2,beltSpeed:100,
    ...(!legacyTexture?{textureScale:editorDefaultTextureScale}:{}),
    ...(item.rewardKind&&!legacyTexture?{rewardKind:item.rewardKind,collectibleKind:item.collectibleKind}:{}),
    ...(item.propMaterial?{propMaterial:item.propMaterial}:{}),
    ...(editorPaintedHazardTypes.has(item.type)?{hazardSkin:item.hazardSkin||"auto",propArtwork:"painted"}:{}),
    ...(item.type==="weight"?{weightHeadWidth:28,weightHeadHeight:22}:{}),
    ...(item.assetStyle?{assetStyle:item.assetStyle}:{}),
    ...(item.terrainSprite?{terrainSprite:item.terrainSprite}:{}),
    ...(item.columnStyle?{columnStyle:item.columnStyle}:{}),
    ...(item.landform?{landform:item.landform}:{}),
    ...(item.breakInputs?{breakInputs:[...item.breakInputs]}:{}),
    ...(item.type==="chest"?{chestLocked:false}:{}),
    ...(item.assetStyle==="ropeWalkway"?{bridgeFlex:16}:{}),
    ...(item.pressureMaterial?{pressureMaterial:item.pressureMaterial}:{}),
    socketMode:item.socketMode||"direct",lineView:"wall",cableLength:item.cableLength||180,cableColor:"",cableSourceId:"",cableInputId:"",
    ...(item.type==="rope"?editorRopeSettings(item):{}),
    ...(item.type==="tree"?editorTreeSettings(item):{}),
    ...(item.type==="matches"?{matchCount:editorMatchCount(item)}:{}),
    ...(item.type==="portal"?editorPortalSettings(item):{}),
    ...editorLightingSettings(item),...editorZoneSettings(item),...editorMachineSettings(item),...editorEnemyProfile(item),
    ...((editorOutdoorProps.has(item.type)||editorBackdropProps.has(item.type))?{opacity:item.opacity??(editorBackdropWalls.has(item.type)?55:100),decorColor:editorBackdropColor(item.type)}:{}),
    ...(item.type==="hint"?{signStyle:editorSignStyle(item.signStyle),signWarning:item.signWarning===true}:{}),
    ...(item.type==="checkpoint"?{checkpointSkin:editorCheckpointSkin(item.checkpointSkin),regroup:false}:{}),
    buttonSkin:item.buttonSkin||"original",controlColor:"",meltTime:1.2,powerItem:"battery",boardDirection:"right",mossSpeed:.42,
    shadowPadMode:"replay",shadowPadDelay:2,portalTarget:"",portalDirection:"both",requiresKey:"",keyGateId:"",batterySocketId:"",pulseDuration:4,zoneStrength:100,
    delay:.35,respawn:0,animation:item.type==="tree"?.85:.35,mode:item.mode??(item.type==="dropBlock"?"timer":item.type==="dropChute"?"signal":"always"),source:"",inverse:false,onTime:2,offTime:2,
    initialDelay:0,extendedPause:0,retractedPause:0,swingPause:0,speed:90,travelX:["moving","echo"].includes(item.type)?160:0,travelY:item.type==="planter"?-160:item.type==="lift"?-120:item.type==="dropBlock"?120:0,
    pause:.3,power:580,swing:38,period:2.4,required:false,
    ...(item.boardKind?{boardKind:item.boardKind,lockCode:lockKinds[item.boardKind][2]}:{}),
    ...(item.lockKind?{lockKind:item.lockKind,lockCode:lockKinds[item.lockKind][2],lockTime:0,lockAttempts:0,lockReset:true,alarmSeconds:3}:{}),
    ...(item.controlArt?{controlArt:item.controlArt,toolArt:"floor-planks"}:{}),
    ...(item.controlSkin?{controlSkin:item.controlSkin}:{}),
    ...(item.toolArt?{toolArt:item.toolArt}:{}),
    ...(item.doorArt?{doorArt:item.doorArt,toolArt:"floor-planks",mode:"manual",doorClose:0,doorAccess:"both",animation:.55,breakInputs:[]}:{}),
    ...(item.caseArt?{caseArt:item.caseArt,toolArt:"floor-planks",durability:3}: {})};
}
const editorRouteModes=[
  ["pingpong","Jezdit tam a zpět"],["loop","Okruh přes start"],
  ["once","Zastavit na konci"],["return","Vrátit se jednou a zastavit"]
];
const editorRoutePointLimit=20;
const editorGridSize=20;
const editorSnapToGrid=value=>Math.round(value/editorGridSize)*editorGridSize;
function editorShardFollowsGrid(o){
  return o.type==="shard"&&o.shardGridMotion===true;
}
function editorAlignShardToGrid(o){
  if(!editorShardFollowsGrid(o))return;
  o.x=editorSnapToGrid(o.x+o.w/2)-o.w/2;
  o.y=editorSnapToGrid(o.y+o.h/2)-o.h/2;
}
function editorGridLineLeg(a,b,verticalFirst=false){
  if(a.x===b.x||a.y===b.y)return [b];
  return [verticalFirst?{x:a.x,y:b.y}:{x:b.x,y:a.y},b];
}
function editorHasRoute(o){
  return editorMovingDevices.has(o.type)||o.type==="dropBlock"&&o.customMotionRoute||editorShardFollowsGrid(o);
}
function editorRoutePoints(o,terrain=false){
  return [{x:0,y:0,pause:0},...(o.routePoints||[]),{x:o.travelX||0,y:o.travelY||0}]
    .map(p=>editorShardFollowsGrid(o)?{...p,x:editorSnapToGrid(p.x),y:editorSnapToGrid(p.y)}:{...p,y:terrain?0:p.y});
}
function editorRouteProfile(o){
  return {
    routeMode:editorRouteModes.some(([key])=>key===o.routeMode)?o.routeMode:"pingpong",
    routeStartDelay:editorClamp(Number(o.routeStartDelay)||0,0,60),
    ...(o.routeStartPause!=null?{routeStartPause:editorClamp(Number(o.routeStartPause)||0,0,60)}:{}),
    routeReturnSpeed:editorClamp(Number(o.routeReturnSpeed)||0,0,800),
    routePoints:Array.isArray(o.routePoints)?o.routePoints
      .filter(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)).slice(0,editorRoutePointLimit)
      .map(p=>({x:p.x,y:p.y,...(p.pause>0?{pause:editorClamp(Number(p.pause),0,60)}:{})})):[]
  };
}
function editorRouteOffset(o,time,terrain=false,entry=null){
  const points=editorRoutePoints(o,terrain);
  const start=points[0],end=points.at(-1),mode=o.routeMode||"pingpong";
  const speed=Math.max(1,o.speed),returnSpeed=o.routeReturnSpeed||speed;
  const endPause=o.pause||0,startPause=o.routeStartPause??endPause;
  const delay=o.routeStartDelay||0;
  let remaining=time-delay;
  if(remaining<=0)return entry||start;

  function itinerary(origin){
    const legs=[];
    function append(a,b,speed,pause,returning=false){
      const destinations=editorShardFollowsGrid(o)?editorGridLineLeg(a,b,returning):[b];
      for(const destination of destinations){
        legs.push({a,b:destination,duration:Math.hypot(destination.x-a.x,destination.y-a.y)/speed,
          pause:destination===b?pause:0});
        a=destination;
      }
    }
    for(let i=1;i<points.length;i++){
      append(i===1?origin:points[i-1],points[i],speed,i===points.length-1?endPause:points[i].pause||0);
    }
    if(mode==="loop")append(end,start,returnSpeed,startPause);
    if(mode==="pingpong"||mode==="return"){
      for(let i=points.length-2;i>=0;i--){
        append(points[i+1],points[i],returnSpeed,i===0?startPause:points[i].pause||0,true);
      }
    }
    return legs;
  }
  const total=legs=>legs.reduce((sum,leg)=>sum+leg.duration+leg.pause,0);
  let legs=itinerary(entry||start);
  const repeats=mode==="pingpong"||mode==="loop";
  const firstDuration=total(legs);
  if(repeats&&remaining>=firstDuration){
    remaining-=firstDuration;
    if(entry)legs=itinerary(start);
    const duration=total(legs);
    if(!duration)return start;
    remaining%=duration;
  }
  for(const {a,b,duration,pause} of legs){
    if(remaining<duration){
      const fraction=remaining/duration;
      return {x:a.x+(b.x-a.x)*fraction,y:a.y+(b.y-a.y)*fraction};
    }
    if(remaining<duration+pause)return b;
    remaining-=duration+pause;
  }
  return mode==="once"?end:start;
}

function editorGroupMotionCarrier(object){
  return Boolean(object&&(editorHasRoute(object)||["rotating","dropBlock","crate"].includes(object.type)));
}
function editorNearbyHosts(level,child){
  const a=editorObjectBounds(child);
  return level.objects.filter(o=>o.enabled!==false&&editorCanAttach(level,child,o)).map(o=>{
    const b=editorObjectBounds(o);
    const gap=Math.hypot(Math.max(0,b.x-a.x-a.w,a.x-b.x-b.w),Math.max(0,b.y-a.y-a.h,a.y-b.y-b.h));
    return {o,gap,center:Math.hypot(a.x+a.w/2-b.x-b.w/2,a.y+a.h/2-b.y-b.h/2)};
  }).sort((a,b)=>a.gap-b.gap||a.center-b.center);
}
function editorCanAttach(level,child,parent){
  if(!parent||!editorGroupMotionCarrier(parent)||child.surfaceHostId)return false;
  const seen=new Set([child.id]);
  for(let p=parent;p;p=p.motionParentId&&level.objects.find(v=>v.id===p.motionParentId)){
    if(seen.has(p.id))return false;
    seen.add(p.id);
  }
  return true;
}
function editorGroupMotionHost(level,object){
  if(object.motionParentId){
    const parent=level.objects.find(o=>o.id===object.motionParentId);
    return editorCanAttach(level,object,parent)?parent:null;
  }
  if(!editorIsBackdrop(object))return null;
  const group=(level.groups||[]).find(entry=>entry.members.includes(object.id));
  const link=group?.motionLinks?.find(entry=>entry.prop===object.id);
  if(!link||!group.members.includes(link.host))return null;
  const host=level.objects.find(o=>o.id===link.host);
  return editorGroupMotionCarrier(host)?host:null;
}
function editorGroupMotionPose(prop,host,movingHost){
  const point=editorLocalPoint(host,{x:prop.x+prop.w/2,y:prop.y+prop.h/2});
  const center=editorWorldPoint(movingHost,point.x,point.y);
  return {...prop,x:center.x-prop.w/2,y:center.y-prop.h/2,
    angle:((prop.angle||0)+(movingHost.angle||0)-(host.angle||0)+360)%360};
}
function editorGroupTransparency(group){
  return Number.isFinite(group?.transparency)?editorClamp(group.transparency,0,100):0;
}
function editorGroupOpacities(level){
  const opacities=new Map();
  for(const group of level.groups||[]){
    const transparency=editorGroupTransparency(group);
    if(!transparency)continue;
    for(const id of group.members)opacities.set(id,1-transparency/100);
  }
  return opacities;
}
function editorMemberOpacity(opacities,object){
  return opacities.get(object.id)??opacities.get(object.surfaceHostId)??1;
}
function editorNormalizeGroups(level){
  const objects=new Map([...level.blocks,...level.objects].map(o=>[o.id,o]));
  const available=new Set(objects.keys());
  const taken=new Set();
  const sources=Array.isArray(level.groups)?level.groups:[];
  level.groups=sources.flatMap(group=>{
    if(!group||typeof group.id!=="string"||!Array.isArray(group.members)||available.has(group.id))return [];
    const members=[...new Set(group.members)].filter(id=>available.has(id)&&!taken.has(id));
    if(members.length<2||taken.has(group.id))return [];
    taken.add(group.id);
    for(const id of members)taken.add(id);
    const linkedProps=new Set();
    const motionLinks=(Array.isArray(group.motionLinks)?group.motionLinks:[]).filter(link=>{
      if(!link||linkedProps.has(link.prop)||!members.includes(link.prop)||!members.includes(link.host)||
        !editorIsBackdrop(objects.get(link.prop))||!editorGroupMotionCarrier(objects.get(link.host)))return false;
      linkedProps.add(link.prop);
      return true;
    }).map(({prop,host})=>({prop,host}));
    return [{id:group.id,name:String(group.name||"Skupina").slice(0,100),members,...(group.gridSnap===true?{gridSnap:true}:{}),breakOnStep:group.breakOnStep===true,editLocked:group.editLocked===true,
      ...(group.sounds&&typeof group.sounds==="object"&&!Array.isArray(group.sounds)?
        {sounds:Object.fromEntries(Object.entries(group.sounds).filter(([key,id])=>/^[a-zA-Z]{2,20}$/.test(key)&&typeof id==="string"&&id.length<=80))}:{}),
      ...(Number.isFinite(group.soundVolume)?{soundVolume:editorClamp(group.soundVolume,0,1)}:{}),
      ...(Number.isFinite(group.soundRadius)?{soundRadius:editorClamp(group.soundRadius,0,2500)}:{}),
      ...(editorGroupTransparency(group)?{transparency:editorGroupTransparency(group)}:{}),
      ...(motionLinks.length?{motionLinks}:{}),...(group.meltTogether===true?{meltTogether:true,meltTime:editorMeltDuration(group.meltTime)}:{})}];
  });
}
function editorRemoveGroupMember(level,groupId,memberId){
  const group=(level.groups||[]).find(entry=>entry.id===groupId);
  if(!group?.members.includes(memberId))return false;
  group.members=group.members.filter(id=>id!==memberId);
  editorNormalizeGroups(level);
  editorSyncCoatings(level);
  return true;
}
function editorLayoutLocked(level,id){
  const groups=level.groups||[];
  const group=groups.find(entry=>entry.id===id||entry.members.includes(id));
  if(group?.editLocked===true)return true;
  const ids=new Set(group?.members||[id]);
  const locked=o=>o.editLocked===true||groups.some(entry=>entry.editLocked===true&&entry.members.includes(o.id));
  return [...level.blocks,...level.objects].some(o=>
    (ids.has(o.id)||ids.has(o.surfaceHostId))&&locked(o));
}

function editorGroupBounds(members){
  const bounds=members.map(editorObjectBounds);
  const x=Math.min(...bounds.map(o=>o.x)),y=Math.min(...bounds.map(o=>o.y));
  return {x,y,w:Math.max(...bounds.map(o=>o.x+o.w))-x,h:Math.max(...bounds.map(o=>o.y+o.h))-y,angle:0};
}
function editorGroupCopy(group,members,level,grid){
  const bounds=editorGroupBounds(members);
  // Move by whole cells so a grid-aligned terrain edge stays aligned, even if a member overhangs.
  const across=Math.ceil((bounds.w-1e-8)/grid)*grid;
  const down=Math.ceil((bounds.h-1e-8)/grid)*grid;
  const fits=({x,y})=>bounds.x+x>=-1e-8&&bounds.y+y>=-1e-8&&
    bounds.x+bounds.w+x<=level.width+1e-8&&bounds.y+bounds.h+y<=level.height+1e-8;
  const offsets=[{x:across,y:0},{x:-across,y:0},{x:0,y:down},{x:0,y:-down},{x:2*grid,y:-2*grid},{x:2*grid,y:0},{x:0,y:0}];
  const offset=offsets.find(fits)||offsets.at(-2);
  const x=bounds.x+offset.x,y=bounds.y+offset.y;
  const ids=new Map(members.map(member=>[member.id,crypto.randomUUID()]));
  const copies=members.map(member=>{
    const copy={...editorClone(member),id:ids.get(member.id),name:(member.name||member.type)+" – kopie"};
    delete copy.editLocked;
    for(const key of ["containerId","lightHostId","fireIgniterId","fireWaterSourceId","lookTarget","motionParentId","surfaceHostId","lockBoardId","lockTrap","doorSource","ropePostId","ropeEndPostId","rideRopeId","bridgeWinchId","cableSourceId","cableInputId","requiresKey","keyGateId","batterySocketId","portalTarget","source"]){
      if(ids.has(copy[key]))copy[key]=ids.get(copy[key]);
    }
    if(member.surfaceHostId&&!ids.has(member.surfaceHostId)){
      delete copy.surfaceHostId;
      delete copy.surfaceRegion;
    }
    if(Array.isArray(copy.controlLinks))copy.controlLinks=copy.controlLinks.map(link=>({...link,id:ids.get(link.id)||link.id}));
    if(Array.isArray(copy.breakInputs))copy.breakInputs=copy.breakInputs.map(method=>{
      const linked=typeof method==="string"&&method.startsWith("tool:")&&ids.get(method.slice(5));
      return linked?"tool:"+linked:method;
    });
    editorGroupTransform(copy,member,bounds,{...bounds,x,y});
    return copy;
  });
  const newGroup={...group,id:crypto.randomUUID(),name:group.name+" – kopie",editLocked:false,members:copies.map(copy=>copy.id)};
  if(group.motionLinks)newGroup.motionLinks=group.motionLinks.filter(link=>ids.has(link.prop)&&ids.has(link.host))
    .map(link=>({prop:ids.get(link.prop),host:ids.get(link.host)}));
  return {copies,group:newGroup};
}

function editorGroupResizeBox(bounds,handle,point,grid){
  // Snap the distance travelled by each handle, keeping the original edge's grid offset.
  const dx=Math.round((point.x-handle.edge.x)/grid)*grid;
  const dy=Math.round((point.y-handle.edge.y)/grid)*grid;
  const minOnPhase=size=>size-Math.max(0,Math.floor((size-grid+1e-8)/grid))*grid;
  const w=Math.max(minOnPhase(bounds.w),bounds.w+handle.sx*dx);
  const h=Math.max(minOnPhase(bounds.h),bounds.h+handle.sy*dy);
  return {
    x:handle.sx<0?bounds.x+bounds.w-w:bounds.x,
    y:handle.sy<0?bounds.y+bounds.h-h:bounds.y,
    w,h
  };
}

function editorGroupTransform(object,original,from,to,key){
  if(!key&&to.w===from.w&&to.h===from.h){
    const dx=to.x-from.x,dy=to.y-from.y;
    object.x=original.x+dx;object.y=original.y+dy;object.w=original.w;object.h=original.h;
    if(Array.isArray(original.cableRoute))object.cableRoute=original.cableRoute.map(p=>({...p,x:p.x+dx,y:p.y+dy}));
    if(original.coverageGeometry&&!object.surfaceHostId)object.coverageGeometry={...original.coverageGeometry,x:original.coverageGeometry.x+dx,y:original.coverageGeometry.y+dy};
    return;
  }
  const sx=to.w/from.w,sy=to.h/from.h,cx=from.x+from.w/2,cy=from.y+from.h/2;
  const point=({x,y})=>key==="angle"?{x:cx-(y-cy),y:cy+(x-cx)}:
    key==="flipX"?{x:2*cx-x,y}:key==="flipY"?{x,y:2*cy-y}:
    {x:to.x+(x-from.x)*sx,y:to.y+(y-from.y)*sy};
  const center=point({x:original.x+original.w/2,y:original.y+original.h/2});
  const sideways=Math.abs(Math.sin((original.angle||0)*Math.PI/180))>.5;
  object.w=original.w*(sideways?sy:sx);
  object.h=original.h*(sideways?sx:sy);
  if(original.terrainSprite?.startsWith("paint-")&&!key){
    const art=editorTerrainSprite(original);
    if(art)editorSizePainting(object,art,Math.abs(sx-1)>=Math.abs(sy-1)?object.w/art.pixels[0]:object.h/art.pixels[1]);
  }
  if(!key&&original.toolArt&&typeof fitPaintedTool==="function"&&(sx!==1||sy!==1))fitPaintedTool(object,(Math.abs(sx-1)>=Math.abs(sy-1))!==sideways?"w":"h");
  else if(!key&&typeof seasonalArt==="function"&&seasonalArt(original)){
    if(sx!==1||sy!==1){
      const axis=(Math.abs(sx-1)>=Math.abs(sy-1))!==sideways?"w":"h";
      seasonalResize(object,original,axis,object[axis]);
    }
  }else if(!key&&(original.motionArt||original.terrainSkin)&&typeof motionFit==="function")
    motionFit(object,Math.abs(sx-1)>=Math.abs(sy-1)?"w":"h");
  object.x=center.x-object.w/2;object.y=center.y-object.h/2;
  if(key==="angle")object.angle=((original.angle||0)+90)%360;
  if(key==="flipX"||key==="flipY"){
    object.angle=(360-(original.angle||0))%360;
    object[key]=!original[key];
  }
  if(Array.isArray(original.cableRoute))object.cableRoute=original.cableRoute.map(point);
  if(original.coverageGeometry&&!object.surfaceHostId){
    object.coverageGeometry={...original.coverageGeometry};
    editorGroupTransform(object.coverageGeometry,original.coverageGeometry,from,to,key);
  }
}
const editorReferenceLabels={
  lightHostId:"Ukotvení světla",fireIgniterId:"Pomůcka k zapálení",fireWaterSourceId:"Zdroj vody pro uhašení",
  lookTarget:"Cíl kamery",surfaceHostId:"Podklad pokrývky",motionParentId:"Připnutí k pohybu",lockBoardId:"Tabulka s řešením",lockTrap:"Past při chybě",doorSource:"Vzorový průchod",ropePostId:"První kotva",rideRopeId:"Nosné lano",bridgeWinchId:"Naviják mostu",ropeEndPostId:"Druhá kotva",
  cableSourceId:"Výstup kabelu",cableInputId:"Vstup kabelu",requiresKey:"Potřebný klíč",keyGateId:"Brána na klíč",
  batterySocketId:"Zásuvka pro baterii",portalTarget:"Cílový portál",patchSource:"Napájení",hotWaterSource:"Ovladač teploty"
};
const editorReverseReferenceLabels={
  lightHostId:"Ukotvené světlo",fireIgniterId:"Zapaluje",fireWaterSourceId:"Hasí",lookTarget:"Ukazuje na něj kamera od",
  surfaceHostId:"Pokrývka",motionParentId:"Připnutí k pohybu",lockBoardId:"Tabulka s řešením",lockTrap:"Past při chybě",doorSource:"Vzorový průchod",ropePostId:"Připojené lano",rideRopeId:"Lanovka",bridgeWinchId:"Ovládaný most",ropeEndPostId:"Konec lana",cableSourceId:"Napájí kabel",cableInputId:"Kabel ke vstupu",
  requiresKey:"Brána na tento klíč",keyGateId:"Přiřazený klíč",batterySocketId:"Přiřazená baterie",
  portalTarget:"Vstupní portál",patchSource:"Napájí",hotWaterSource:"Řídí teplotu prvku"
};
function editorSelectionConnections(level,selectedIds){
  const entities=[{...level.start,id:"start"},{...level.goal,id:"goal"},...level.blocks,...level.objects];
  const known=new Map(entities.map(o=>[o.id,o]));
  const selected=new Set(selectedIds);
  const links=new Map();
  function add(owner,target,relation,from,to=from){
    const internalContent=relation==="content"&&selected.has(owner)&&selected.has(target);
    if(owner===target||!known.has(target)||!internalContent&&selected.has(owner)===selected.has(target))return;
    const outgoing=!internalContent&&selected.has(owner),id=outgoing?target:owner;
    const label=outgoing?from:to;
    links.set(relation+":"+id+":"+label,{id,relation,label});
  }
  for(const object of entities){
    if(object.containerId)add(object.id,object.containerId,"content","Schováno v","Uvnitř");
    for(const {id} of editorControlLinks(object))add(object.id,id,"signal","Ovládá ho","Ovládá");
    for(const [key,label] of Object.entries(editorReferenceLabels)){
      const target=object[key];
      if(key==="keyGateId"&&known.get(target)?.requiresKey===object.id)continue;
      if(target)add(object.id,target,"link",label,editorReverseReferenceLabels[key]);
    }
    for(const field of (machineConfig[object.type]||[])){
      if(field.targets&&object[field.key]&&!Object.hasOwn(editorReferenceLabels,field.key))
        add(object.id,object[field.key],"link",field.label);
    }
  }
  for(const group of level.groups||[])for(const {prop,host} of group.motionLinks||[])
    add(prop,host,"link","Sleduje pohyb","Nese při pohybu");
  return [...links.values()];
}

function editorRemapPresetLinks(object,ids){
  const wasAttached=Boolean(object.surfaceHostId);
  const keys=["containerId","lightHostId","fireIgniterId","fireWaterSourceId","lookTarget","motionParentId","surfaceHostId","lockBoardId","lockTrap","doorSource","ropePostId","ropeEndPostId","rideRopeId","bridgeWinchId","cableSourceId","cableInputId","requiresKey","keyGateId",
    "batterySocketId","portalTarget","source","patchSource",
    ...(machineConfig[object.type]||[]).filter(field=>field.targets).map(field=>field.key)];
  for(const key of new Set(keys)){
    if(object[key])object[key]=ids.get(object[key])||"";
  }
  if(Array.isArray(object.controlLinks)){
    object.controlLinks=object.controlLinks.filter(link=>ids.has(link.id)).map(link=>({...link,id:ids.get(link.id)}));
  }
  if(Array.isArray(object.breakInputs)&&object.breakInputs.some(method=>typeof method==="string"&&method.startsWith("tool:"))){
    object.breakInputs=object.breakInputs.flatMap(method=>{
      if(typeof method!=="string"||!method.startsWith("tool:"))return [method];
      const linked=ids.get(method.slice(5));
      // Keep an unresolved named tool visible and fail closed; never silently broaden the requirement.
      return linked?["tool:"+linked]:[method];
    });
    object.breakable=object.breakInputs.length>0;
  }
  if(wasAttached&&!object.surfaceHostId){
    delete object.coverageGeometry;
    delete object.surfaceRegion;
    delete object.brushAnchor;
    delete object.brushGroupAnchor;
  }
}
function editorObjectPreset(level,object,group){
  const order=editorRenderOrder(level),ids=new Set(group?.members||[object.id]);
  let size;
  do{
    size=ids.size;
    for(const entry of order)
      if(ids.has(entry.surfaceHostId)||ids.has(entry.containerId))ids.add(entry.id);
  }while(ids.size>size);
  const localIds=new Map([...ids].map(id=>[id,id]));
  // Keep references to existing peers when reusing an assembly in the same map.
  if(group)for(const peer of order)localIds.set(peer.id,peer.id);
  const objects=order.filter(o=>ids.has(o.id)).map(o=>{
    const saved=editorStyledObject(editorClone(o),level);
    editorRemapPresetLinks(saved,localIds);
    return saved;
  });
  return {objects,group:group?editorClone(group):null,root:object.id,setting:level.setting};
}
// Match separately inserted assemblies by original portal id, never by distance.
function editorResolvePresetPortals(level){
  const portals=level.objects.filter(o=>o.type==="portal");
  for(const entry of portals){
    if(!entry.pendingPortalTarget||entry.portalTarget)continue;
    const matches=portals.filter(o=>o!==entry&&o.presetPortalOrigin===entry.pendingPortalTarget);
    if(matches.length===1){
      entry.portalTarget=matches[0].id;
      delete entry.pendingPortalTarget;
    }
  }
}
function editorPlaceObjectPreset(preset,point,level){
  editorAssertKnownObjects(preset.objects,true);
  const bounds=editorGroupBounds(preset.objects);
  if(bounds.w>level.width||bounds.h>level.height)return null;
  const to={...bounds,x:editorClamp(point.x,0,level.width-bounds.w),y:editorClamp(point.y,0,level.height-bounds.h)};
  const ids=new Map(preset.objects.map(o=>[o.id,crypto.randomUUID()]));
  if(preset.group)for(const peer of [...level.blocks,...level.objects]){
    if(!ids.has(peer.id))ids.set(peer.id,peer.id);
  }
  const objects=preset.objects.map(original=>{
    const object={...editorClone(original),id:ids.get(original.id)};
    editorRemapPresetLinks(object,ids);
    if(preset.group&&object.type==="portal"){
      object.presetPortalOrigin=original.id;
      if(original.portalTarget&&!object.portalTarget)object.pendingPortalTarget=original.portalTarget;
    }
    editorGroupTransform(object,original,bounds,to);
    if(Number.isFinite(object.clearanceX)&&Number.isFinite(object.clearanceY)){
      object.clearanceX+=to.x-bounds.x;
      object.clearanceY+=to.y-bounds.y;
    }
    return object;
  });
  const group=preset.group?{...editorClone(preset.group),id:crypto.randomUUID(),
    members:preset.group.members.map(id=>ids.get(id)),
    motionLinks:(preset.group.motionLinks||[]).filter(link=>ids.has(link.prop)&&ids.has(link.host))
      .map(({prop,host})=>({prop:ids.get(prop),host:ids.get(host)}))}:null;
  return {objects,group,selected:group?.id||ids.get(preset.root)||objects[0].id};
}

// Reject incompatible data before normalization or any destructive side effects.
function editorAssertKnownObjects(objects,allowBlock=false){
  if(objects==null)return;
  if(!Array.isArray(objects))throw Object.assign(new Error("Neplatný seznam objektů. Data nebyla změněna."),{code:"LEVEL_UNSUPPORTED"});
  const known=new Set(editorCatalog.map(c=>c.type));known.add("collectible");
  if(allowBlock)known.add("block");
  const unsupported=[...new Set(objects.filter(o=>!o||!known.has(o.type)).map(o=>typeof o?.type==="string"?o.type.slice(0,80):"(bez typu)"))];
  if(objects.some(o=>o&&(o.boardKind&&!Object.hasOwn(lockKinds,o.boardKind)||o.lockKind&&!Object.hasOwn(lockKinds,o.lockKind))))throw Object.assign(new Error("Level obsahuje neznámý typ kombinačního zámku. Data nebyla změněna."),{code:"LEVEL_UNSUPPORTED"});
  if(unsupported.length)throw Object.assign(new Error("Tato verze nepodporuje některé prvky: "+unsupported.slice(0,8).join(", ")+(unsupported.length>8?"…":"")+". Použij kompatibilní verzi editoru nebo hry. Data nebyla změněna."),{code:"LEVEL_UNSUPPORTED"});
}
function editorAssertLevelCompatibility(raw){
  if(!raw||typeof raw!=="object"||Array.isArray(raw))throw Object.assign(new Error("Neplatný formát levelu. Data nebyla změněna."),{code:"LEVEL_UNSUPPORTED"});
  if(Number(raw.version)>1)throw Object.assign(new Error("Level má novější formát. Použij kompatibilní verzi editoru nebo hry. Data nebyla změněna."),{code:"LEVEL_UNSUPPORTED"});
  editorAssertKnownObjects(raw.objects);
  if(raw.blocks!=null){
    if(!Array.isArray(raw.blocks)||raw.blocks.some(b=>!b||(b.type!=null&&b.type!=="block")))throw Object.assign(new Error("Level obsahuje neznámý typ terénu. Data nebyla změněna."),{code:"LEVEL_UNSUPPORTED"});
  }
}

// Retain the exact previous draft, without parsing or rewriting it.
function editorArchiveDraft(storage,raw){
  try{
    const prefix="stiny-editor-recovery:";
    const existing=Object.keys(storage).find(key=>key.startsWith(prefix)&&storage.getItem(key)===raw);
    if(existing)return existing;
    const key=prefix+crypto.randomUUID();
    storage.setItem(key,raw);
    return storage.getItem(key)===raw?key:null;
  }catch{return null;}
}

// Optional per-instance geometry. Coordinates are fractions of the original
// local bounds. Missing = native geometry; empty = explicitly disabled.
function editorPlanePoint(p){
  return p && Number.isFinite(p.x) && Number.isFinite(p.y) &&
    p.x>=0 && p.x<=1 && p.y>=0 && p.y<=1;
}
function editorValidWalkPath(path){
  return Array.isArray(path) && path.length!==1 && path.length<=64 &&
    path.every((p,i)=>editorPlanePoint(p)&&(!i||p.x>path[i-1].x));
}
function editorValidVisualPaths(paths){
  return Array.isArray(paths)&&paths.length<=8&&paths.every(ring=>{
    if(!Array.isArray(ring)||ring.length<3||ring.length>64||!ring.every(editorPlanePoint))return false;
    const area=ring.reduce((sum,p,i)=>{
      const q=ring[(i+1)%ring.length];
      return sum+p.x*q.y-q.x*p.y;
    },0);
    return Math.abs(area)>1e-10;
  });
}
function editorNormalizePlanes(o){
  if(o.actorBehind!==undefined&&typeof o.actorBehind!=="boolean")delete o.actorBehind;
  const point=({x,y})=>({x,y});
  if(o.walkPath!==undefined){
    if(editorValidWalkPath(o.walkPath))o.walkPath=o.walkPath.map(point);
    else delete o.walkPath;
  }
  if(o.visualPaths!==undefined){
    if(editorValidVisualPaths(o.visualPaths))o.visualPaths=o.visualPaths.map(path=>path.map(point));
    else delete o.visualPaths;
  }
}

function editorNormalizeLevel(raw) {
  editorAssertLevelCompatibility(raw);
  const level=editorClone(raw);
  level.version=1;level.width=editorClamp(Number(level.width)||3200,400,12000);
  level.height=editorClamp(Number(level.height)||800,300,3000);
  if(level.weather!==undefined&&typeof editorWeatherSettings==="function")level.weather=editorWeatherSettings(level.weather,level);
  level.setting=editorBackgrounds.some(b=>b.id===level.setting)?level.setting:"rooftops";
  if(Number.isFinite(level.backgroundY))level.backgroundY=editorClamp(level.backgroundY,0,100);
  else delete level.backgroundY;
  if(level.defaultMaterial!=="natural"&&!Object.hasOwn(editorAtlasMaterials,level.defaultMaterial))delete level.defaultMaterial;
  level.companionMode=level.companionMode==="switch"?"switch":"replay";level.returnAfter=editorClamp(Number(level.returnAfter)||0,0,120);
  level.shadow=level.shadow!==false;level.shadowDelay=editorClamp(Number(level.shadowDelay)||2,.2,15);
  level.shadowAnchor=level.shadowAnchor===true;
  // Earlier copies of the shipyard starter only supported melting its seal with hot water.
  const legacyShipyardSeal=level.setting==="shipbuildingHangar"&&
    level.objects?.some(o=>o.id==="safety-fire"&&o.type==="lamp"&&o.lampStyle==="fireCamp")&&
    level.objects.some(o=>o.id==="mix-tap"&&o.type==="waterTap");
  level.blocks=(level.blocks||[]).map(b=>({...editorObjectDefaults(editorCatalog[0],{legacyTexture:true}),...b,...editorSurfaceMigration(b),cornerRadius:editorCornerRadius(b.cornerRadius),cornerMode:editorCornerMode(b.cornerMode),renderLayer:editorLayerMode(b.renderLayer),renderOrder:editorLayerOrder(b.renderOrder),type:"block",enabled:b.enabled!==false,
    ...(legacyShipyardSeal&&b.id==="ice-wall"&&b.material==="ice"&&b.meltWithFire===undefined?{meltWithFire:true}:{}),
    ...(b.behavior==="snow"&&b.surfaceVisual==="coating"&&b.sinkDepth==null?{sinkDepth:editorSnowCoatingSinkDepth}:{})}));
  level.objects=(level.objects||[]).map(o=>{
    const standardType=o.type==="crate"||o.type==="bridge";
    const standardObject=standardType?editorCatalog.find(c=>c.id===o.type):null;
    const standardVariant=standardType&&o.assetStyle?editorCatalog.find(c=>c.type===o.type&&c.assetStyle===o.assetStyle):null;
    const paintedContainer=o.type==="chest"&&o.caseArt&&editorCatalog.find(c=>c.type===o.type&&c.caseArt===o.caseArt);
    const item=paintedContainer||standardVariant||standardObject||((o.assetStyle&&editorCatalog.find(c=>c.type===o.type&&c.assetStyle===o.assetStyle))||editorCatalog.find(c=>c.type===o.type)||editorCustomCollectible);
    const props={...editorObjectDefaults(item,{legacyTexture:true}),...o,...editorSurfaceMigration(o),...editorLightingSettings(o),...editorZoneSettings(o),...editorMachineSettings(o),...editorEnemyProfile(o),cornerRadius:editorCornerRadius(o.cornerRadius),cornerMode:editorCornerMode(o.cornerMode),renderLayer:editorLayerMode(o.renderLayer),renderOrder:editorLayerOrder(o.renderOrder)};
    if(editorPaintedHazardTypes.has(o.type))props.hazardSkin=editorHazardSkins.some(([id])=>id===o.hazardSkin)?o.hazardSkin:"auto";
    if(o.type==="weight"){const head=editorWeightHead(o);props.weightHeadWidth=head.w;props.weightHeadHeight=head.h;}
    if(o.type==="crate"&&o.breakOnDrop===false&&!Array.isArray(o.breakInputs)&&Array.isArray(props.breakInputs))
      props.breakInputs=props.breakInputs.filter(method=>method!=="fall");
    if(editorCollectors.has(o.type)&&o.revealEffect!==undefined)props.revealEffect=editorRevealEffect(o);
    if(o.type==="portal")Object.assign(props,editorPortalSettings(o));
    if(o.type==="matches")props.matchCount=editorMatchCount(o);
    if(o.type==="rope")Object.assign(props,editorRopeSettings(o));
    if(o.type!=="moving"||typeof o.rideRopeId!=="string")delete props.rideRopeId;
    if(o.type!=="bridge"||typeof o.bridgeWinchId!=="string")delete props.bridgeWinchId;
    if(props.rideRopeId){
      props.rideKind=editorRideKinds.some(([k])=>k===o.rideKind)?o.rideKind:"cabin";
      props.rideDrop=editorClamp(Number(o.rideDrop)||120,94,600);
    }
    if(o.type==="tree")Object.assign(props,editorTreeSettings(o));
    if(o.type==="chest")props.chestLocked=o.chestLocked===true;
    if(o.type==="bridge"&&!o.assetStyle&&(o.motionArt||o.terrainSkin))delete props.assetStyle;
    if(o.assetStyle==="ropeWalkway")props.bridgeFlex=editorClamp(Number.isFinite(o.bridgeFlex)?o.bridgeFlex:16,0,40);
    if(o.type==="hint"){
      props.signStyle=editorSignStyle(o.signStyle);
      props.signWarning=o.signWarning===true;
      const area=editorHintArea(o.hintArea);
      if(area)props.hintArea=area;
      else delete props.hintArea;
    }
    if(o.type==="checkpoint")props.checkpointSkin=editorCheckpointSkin(o.checkpointSkin);
    if(o.controlMark!==undefined)props.controlMark=editorControlMark(o.controlMark);
    if(o.controlMarkColor!==undefined)props.controlMarkColor=/^#[0-9a-f]{6}$/i.test(o.controlMarkColor)?o.controlMarkColor:"#ffe09c";
    if(o.type==="switch")props.pressureMaterial=editorPropMaterial(o.type,o.pressureMaterial);
    if(o.type==="lever"||editorHasBuiltPropMaterial(o.type))props.propMaterial=editorPropMaterial(o.type,o.propMaterial);
    if(["lever","button","timedButton","switch","shadowSwitch","dual"].includes(o.type))
      props.controlColor=/^#[0-9a-f]{6}$/i.test(o.controlColor)?o.controlColor:"";
    if(o.type==="cable"||o.type==="waterHose")props.lineView=o.lineView==="ground"?"ground":"wall";
    if(o.type==="waterHose"&&Array.isArray(o.sprayRoute)){
      props.sprayRoute=o.sprayRoute.filter(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y))
        .slice(0,editorRoutePointLimit+1).map(p=>({x:editorClamp(p.x,-600,600),y:editorClamp(p.y,-600,600)}));
    }else if(o.type==="waterHose")delete props.sprayRoute;
    if(o.type==="cable"&&Array.isArray(o.cableRoute)){
      props.cableRoute=o.cableRoute.filter(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)).slice(0,editorCableRouteLimit);
    }else if(o.type==="cable")delete props.cableRoute;
    if(editorOutdoorProps.has(o.type)||editorBackdropProps.has(o.type)){
      props.decorColor=/^#[0-9a-f]{6}$/i.test(o.decorColor)?o.decorColor:editorBackdropColor(o.type);
      props.opacity=editorObjectOpacity(props);
    }
    if(Number.isFinite(o.opacity)||editorHasMotionOpacity(props))props.opacity=editorObjectOpacity(props);
    if(o.type==="magicWand")for(const spec of editorWandFields)props[spec[0]]=editorWandValue(o,spec);
    if(o.type==="echo"&&o.travelX===undefined)props.travelX=0;
    if(o.type==="planter"){
      if(o.customGrowthRoute===true){
        props.routePoints=editorRouteProfile(o).routePoints;
        for(const key of ["travelX","travelY"])props[key]=editorClamp(Number(o[key])||0,-3000,3000);
      }else{
        delete props.customGrowthRoute;
        props.travelX=0;props.travelY=-props.growHeight;props.routePoints=[];
      }
    }
    editorAlignShardToGrid(props);
    if(editorHasRoute(props)||o.type==="dropBlock"){
      Object.assign(props,editorRouteProfile(props));
      if(Array.isArray(o.controlLinks))props.controlLinks=o.controlLinks.map(link=>
        link.customRoute?{...link,...editorRouteProfile(link)}:link);
    }
    return props;
  });
  const ropePosts=new Set([...level.objects,...level.blocks].filter(o=>editorRopeAnchorKind(o)&&o.enabled!==false).map(o=>o.id));
  for(const rope of level.objects)if(rope.type==="rope"&&!ropePosts.has(rope.ropePostId))rope.ropePrebound=false;
  const ids=new Set();
  for(const o of [...level.blocks,...level.objects]) {
    if(o.brushStroke){
      const stroke=editorNormalizeBrushStroke(o.brushStroke);
      if(stroke&&o.type==="block"){
        o.brushStroke=stroke;
        if(o.material==="auto"&&["snow","ice"].includes(o.behavior))o.material=o.behavior;
      }
      else {delete o.brushStroke;delete o.brushAnchor;}
    }
    if(o.topLandingOnly!==undefined)o.topLandingOnly=o.topLandingOnly===true;
    if(o.passSides!==undefined){
      o.passFromLeft??=o.passSides===true;
      o.passFromRight??=o.passSides===true;
      delete o.passSides;
    }
    if(Array.isArray(o.cornerRadii))o.cornerRadii=editorCornerRadii(o);
    else delete o.cornerRadii;
    if(!o.id||ids.has(o.id))o.id=crypto.randomUUID();
    ids.add(o.id);
  }
  level.start={x:80,y:500,w:40,h:80,...level.start};
  level.goal={x:2800,y:500,w:60,h:100,...level.goal};
  level.goal.goalStyle=editorGoalStyle(level.goal.goalStyle);
  if(editorSeasonalGoal(level.goal.goalStyle))level.goal.propArtwork="painted";
  for(const marker of [level.start,level.goal]){marker.w=editorClamp(Math.round((Number(marker.w)||40)/20)*20,20,600);marker.h=editorClamp(Math.round((Number(marker.h)||80)/20)*20,20,600);}
  editorNormalizeGroups(level);
  editorSyncCoatings(level);
  level.blocks.forEach(editorNormalizePlanes);
  level.objects.forEach(editorNormalizePlanes);
  if(Array.isArray(level.ropeRoutes))editorNormalizeRopeRoutes(level);
  return level;
}
function editorNewLevel() {
  const height=800,ground=200,y=height-ground;
  return editorNormalizeLevel({width:3200,height,setting:"painted-spring-01",defaultMaterial:"natural",start:{x:80,y},goal:{x:2920,y,w:120,h:140,goalStyle:"spring-cottage",propArtwork:"painted"},
    blocks:[{x:0,y,w:800,h:ground},{x:920,y,w:2280,h:ground}],objects:[]});
}

function editorWorldPoint(object,x,y) {
  const angle=(object.angle||0)*Math.PI/180;
  const dx=(object.flipX?object.w-x:x)-object.w/2;
  const dy=(object.flipY?object.h-y:y)-object.h/2;
  return {x:object.x+object.w/2+dx*Math.cos(angle)-dy*Math.sin(angle),
    y:object.y+object.h/2+dx*Math.sin(angle)+dy*Math.cos(angle)};
}
function editorLocalPoint(object,point) {
  const angle=-(object.angle||0)*Math.PI/180,dx=point.x-object.x-object.w/2,dy=point.y-object.y-object.h/2;
  const x=dx*Math.cos(angle)-dy*Math.sin(angle)+object.w/2;
  const y=dx*Math.sin(angle)+dy*Math.cos(angle)+object.h/2;
  return {x:object.flipX?object.w-x:x,y:object.flipY?object.h-y:y};
}
function editorObjectBounds(object) {
  const points=[[0,0],[object.w,0],[object.w,object.h],[0,object.h]].map(([x,y])=>editorWorldPoint(object,x,y));
  const x=Math.min(...points.map(p=>p.x)),y=Math.min(...points.map(p=>p.y));
  return {x,y,w:Math.max(...points.map(p=>p.x))-x,h:Math.max(...points.map(p=>p.y))-y};
}
const editorMovingDevices=new Set(["moving","lift","boulder","echo"]);

function editorControlLinks(object) {
  return Array.isArray(object.controlLinks)?object.controlLinks:object.source?[{id:object.source}]:[];
}

function editorActiveControl(object,signals) {
  return object.mode==="signal"?editorControlLinks(object).find(link=>signals.get(link.id)):undefined;
}

function editorSignal(object,time,signals,control=editorActiveControl(object,signals)) {
  if(object.enabled===false)return false;
  if(signals.wired?.has(object.id))return !!signals.wired.get(object.id)!==!!object.inverse;
  let active=true;
  if(object.mode==="always"&&(editorCyclingDevices.has(object.type)||editorSwingingDevices.has(object.type))){
    active=time>=(object.initialDelay||0);
  }
  if(object.mode==="signal")active=Boolean(control&&control.action!=="off");
  if(object.mode==="timer") {
    const clock=time-object.initialDelay;
    active=clock>=0&&clock%(Math.max(.05,object.onTime)+Math.max(.05,object.offTime))<Math.max(.05,object.onTime);
  }
  if(object.mode==="off")active=false;
  return object.inverse?!active:active;
}

function editorHintArea(value){
  if(!value||![value.x,value.y,value.w,value.h].every(Number.isFinite)||value.w<=0||value.h<=0)return null;
  return {x:value.x,y:value.y,w:value.w,h:value.h};
}
function editorHintZone(sign){
  const area=editorHintArea(sign.hintArea);
  if(area)return {...area,x:sign.x+area.x,y:sign.y+area.y};
  const points=[[-30,-20],[sign.w+30,-20],[sign.w+30,sign.h+20],[-30,sign.h+20]]
    .map(([x,y])=>editorWorldPoint(sign,x,y));
  const x=Math.min(...points.map(p=>p.x)),y=Math.min(...points.map(p=>p.y));
  return {x,y:y+25,w:Math.max(...points.map(p=>p.x))-x,h:Math.max(...points.map(p=>p.y))-y};
}
function editorHintDistance(sign,actor){
  if(editorHintArea(sign.hintArea)){
    const {x,y,w,h}=editorHintZone(sign);
    return actor.x>=x&&actor.x<=x+w&&actor.y>=y&&actor.y<=y+h
      ?Math.hypot(actor.x-x-w/2,actor.y-y-h/2):Infinity;
  }
  const p=editorLocalPoint(sign,{x:actor.x,y:actor.y-25});
  return p.x>=-30&&p.x<=sign.w+30&&p.y>=-20&&p.y<=sign.h+20
    ?Math.hypot(p.x-sign.w/2,p.y-sign.h/2):Infinity;
}
function editorMarkerRect(marker){return {x:marker.x-marker.w/2,y:marker.y-marker.h,w:marker.w,h:marker.h,angle:0};}

function editorSurfaceMigration(raw){
  const slip=Number.isFinite(raw.slipperiness)?raw.slipperiness:85;
  return {surfaceVersion:2,slipperiness:editorClamp(raw.surfaceVersion===2?slip:slip<=1?slip*100:slip,0,100)};
}
const editorEffectBehaviors=new Set(["ice","snow","boost","slow","conveyor","bounce"]);
function editorSurfaceEdge(block,x){
  if(block.coverageGeometry){
    const edge=editorSurfaceEdge({...block.coverageGeometry,coverageGeometry:null},x);if(!edge)return null;
    if(!editorPointInBlock({x,y:edge.y+.2},{...block,coverageGeometry:null,shape:"rect",flipX:false,flipY:false}))return null;
    return edge;
  }
  let result=null;
  for(const polygon of editorBlockPolygons(block))for(let i=0;i<polygon.length;i++){
    const a=polygon[i],b=polygon[(i+1)%polygon.length],dx=b[0]-a[0];
    if(Math.abs(dx)<.001||x<Math.min(a[0],b[0])-.01||x>Math.max(a[0],b[0])+.01)continue;
    const slope=(b[1]-a[1])/dx,y=a[1]+(x-a[0])*slope;
    if(!result||y<result.y)result={y,slope};
  }
  return result;
}
function editorTerrainOrder(blocks){return [...blocks].sort((a,b)=>Number(editorEffectBehaviors.has(a.behavior))-Number(editorEffectBehaviors.has(b.behavior)));}

const editorBrushPointLimit=512;
const editorBrushShapes=[["round","Kulatý"],["square","Hranatý"],["grass","Stébla trávy"],["shrub","Keřové listí"],...editorDecorativeBrushShapes];
const editorSnowBrushPreset=["snowCoating","Sníh","snow","snow"];
const editorBrushPresets=[
  ...Object.entries({...editorWallMaterials,...editorIndustrialMaterials}).map(([id,{label}])=>[id,label,id]),
  editorSnowBrushPreset,["iceCoating","Led","ice","ice"],
  ["concrete","Beton","concrete"],["grass","Tráva","grass","solid","grass"],["shrub","Křoví","shrub","solid","shrub"],
  ...["brick","basalt","cobblestone","wood","birch","walnut","metal","diamondPlate","rust","copper",
    "sand","soil","moss","crystal","glass","ceramic","cork"].map(id=>[id,editorAtlasMaterials[id].label,id]),
  ...editorBrushVariants
];
function editorBrushIsSolid(o){
  return Boolean(o.brushStroke&&(o.brushSolid??!o.surfaceHostId));
}
function editorPaintedCoating(points,diameter,shape,preset,surface=null,smoothing=0){
  const [,label,material,behavior]=editorBrushPresets.find(([id])=>id===preset)||editorSnowBrushPreset;
  const item=editorCatalog.find(entry=>entry.id===preset)||
    (["snow","ice"].includes(behavior)?editorCatalog.find(entry=>entry.type==="block"&&entry.behavior===behavior&&entry.surfaceVisual==="coating"):null)||
    {...editorCatalog[0],material,behavior};
  const x=Math.min(...points.map(p=>p.x))-diameter/2,y=Math.min(...points.map(p=>p.y))-diameter/2;
  const w=Math.max(...points.map(p=>p.x))+diameter/2-x,h=Math.max(...points.map(p=>p.y))+diameter/2-y;
  return {...(surface||editorObjectDefaults(item)),name:label+" · štětec",material,x,y,w,h,coatingThickness:diameter,
    brushCollision:item.surfaceVisual==="coating"?"platform":"block",
    brushStroke:{shape,smoothing,variant:editorBrushVariants.some(([id])=>id===preset)?preset:"",rx:diameter/(2*w),ry:diameter/(2*h),points:points.map(p=>({x:(p.x-x)/w,y:(p.y-y)/h,...(p.start?{start:true}:{})}))}};
}
function editorNormalizeBrushStroke(stroke){
  if(!Array.isArray(stroke?.points)||!Number.isFinite(stroke.rx)||!Number.isFinite(stroke.ry)||stroke.rx<=0||stroke.ry<=0)return null;
  const points=stroke.points.slice(0,editorBrushPointLimit).filter(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y))
    .map(p=>({x:editorClamp(p.x,0,1),y:editorClamp(p.y,0,1),...(p.start===true?{start:true}:{})}));
  if(!points.length)return null;
  return {shape:editorBrushShapes.some(([id])=>id===stroke.shape)?stroke.shape:"round",
    variant:editorBrushVariants.some(([id])=>id===stroke.variant)?stroke.variant:"",
    smoothing:editorClamp(Number(stroke.smoothing)||0,0,100),rx:Math.min(.5,stroke.rx),ry:Math.min(.5,stroke.ry),points};
}
function editorCanHostSurface(o){
  return o.type!=="block"||!o.brushStroke&&!o.surfaceHostId&&o.surfaceVisual!=="coating";
}
function editorSurfaceHost(level,surface){
  const id=surface.surfaceHostId;
  if(!id||id===surface.id)return null;
  const host=level.blocks.find(o=>o.id===id)||level.objects.find(o=>o.id===id);
  return host&&editorCanHostSurface(host)?host:null;
}
function editorAttachedCoatings(level,hostIds){
  const ids=new Set(hostIds);
  return level.blocks.filter(o=>(o.surfaceVisual==="coating"||o.brushStroke)&&ids.has(o.surfaceHostId)&&editorSurfaceHost(level,o));
}
function editorMotionDeckHeight(object){
  // The lift height includes its frame; the deck grows in the same proportion.
  return object.type==="lift"&&!object.motionArt?Math.min(object.h,Math.max(4,object.h*20/130)):object.h;
}
const editorActorGravity=1100;
const editorMapGridSize=20;
function editorSpringJumpTiles(power){
  return power*power/(2*editorActorGravity*editorMapGridSize);
}
function editorSpringPowerForTiles(tiles){
  return Math.sqrt(2*editorActorGravity*editorMapGridSize*tiles);
}
function editorSpringDeckTop(o){
  if(o.motionArt)return o.h*.07;
  return editorPropMaterial("spring",o.propMaterial)?0:Math.max(0,o.h-12);
}
// Vertical travel of the sprite's cap, measured between its released and pressed frames.
const editorPressureCapTravel={
  ...Object.fromEntries(Object.keys(editorIndustrialMaterials).map(id=>[id,.308])),
  basalt:.292,birch:.262,brick:.292,carbon:.323,ceramic:.338,cobblestone:.369,concrete:.347,copper:.379,
  cork:.262,crackedSandstone:.354,crystal:.315,diamondPlate:.292,glass:.323,ice:.298,lava:.277,metal:.308,
  moss:.292,plastic:.262,rubber:.292,rust:.323,sand:.215,snow:.308,soil:.262,walnut:.308,wood:.306
};
function editorPressureCoverTravel(host){
  if(host.type==="switch"&&editorPropMaterial(host.type,host.pressureMaterial))return host.h*editorPressureCapTravel[host.pressureMaterial];
  if(editorBuiltCooperativeSwitches.has(host.type)&&editorPropMaterial(host.type,host.propMaterial))return host.h*.39;
  const naturalWidth=host.type==="dual"?120:60;
  return 5*Math.min(host.w/naturalWidth,host.h/18);
}
function editorSurfaceHostGeometry(host,state){
  const skin=host.terrainSkin&&editorTerrainSkin(host);
  if(skin)return editorTerrainSkinGeometry(host,skin,state);
  if(host.type==="bridge"&&host.assetStyle==="ropeWalkway"){
    const {width,thickness,points}=editorWalkwayDeck(host,state);
    const center=editorWorldPoint(host,width/2,host.h/2);
    const walkwayPolygons=points.slice(1).map(([x,y],i)=>{
      const [left,top]=points[i];
      return [[left,top],[x,y],[x,y+thickness],[left,top+thickness]];
    });
    return {...host,x:center.x-width/2,y:center.y-host.h/2,w:width,walkwayPolygons};
  }
  if(host.workshop&&host.type==="moving")return host;
  if(host.type==="lever"){
    const scale=Math.min(host.w,host.h)/60;
    const width=54*scale,height=16*scale;
    const center=editorWorldPoint(host,host.w/2,host.h-height/2);
    return {...host,x:center.x-width/2,y:center.y-height/2,w:width,h:height};
  }
  const width=host.type==="bridge"&&state?Math.max(1,host.w*state.value):host.w;
  const height=host.type==="spring"?Math.min(12,host.h):editorMotionDeckHeight(host);
  const pressurePlate=host.type==="switch"||editorBuiltCooperativeSwitches.has(host.type);
  const top=host.type==="spring"?editorSpringDeckTop(host):state?.pressed&&pressurePlate?editorPressureCoverTravel(host):0;
  if(width===host.w&&height===host.h&&top===0)return host;
  const center=editorWorldPoint(host,width/2,top+height/2);
  return {...host,x:center.x-width/2,y:center.y-height/2,w:width,h:height};
}
// Handle coordinates follow the same left/right poses as the lever artwork.
const editorLeverGripHeight={carbon:.25,concrete:.42,copper:.34,cork:.25,crystal:.32,ice:.47,lava:.20,
  plastic:.19,rubber:.31,sand:.20,snow:.28,soil:.21,wood:.33};
function editorCoatingHostGeometry(surface,host,state,part=surface.brushAnchor?.part){
  if(host.type!=="lever"||part!=="handle")return editorSurfaceHostGeometry(host,state);
  const direction=state?.toggled?1:-1;
  const scale=Math.min(host.w,host.h)/60;
  const material=editorPropMaterial("lever",host.propMaterial);
  const x=host.w/2+direction*(material?host.w*.31:15*scale);
  const y=material?host.h*(editorLeverGripHeight[material]??.14):host.h-44*scale;
  const center=editorWorldPoint(host,x,y);
  const reflection=Boolean(host.flipX)!==Boolean(host.flipY)?-1:1;
  return {...host,x:center.x-host.w/2,y:center.y-host.h/2,
    angle:(host.angle||0)+reflection*direction*Math.atan2(material?host.w*.31:15*scale,material?host.h*.47:27*scale)*180/Math.PI};
}
function editorLeverCoatingPart(surface,host){
  const center=editorLocalPoint(host,{x:surface.x+surface.w/2,y:surface.y+surface.h/2});
  const baseTop=editorPropMaterial("lever",host.propMaterial)?host.h*.67:host.h-Math.min(host.w,host.h)*.29;
  return center.y<baseTop?"handle":"base";
}
function editorFitSurface(surface,host,state){
  const part=surface.brushStroke&&host.type==="lever"?
    (surface.surfaceHostId===host.id&&surface.brushAnchor?.part)||editorLeverCoatingPart(surface,host):undefined;
  const geometry=editorCoatingHostGeometry(surface,host,state,part);

  if(surface.brushStroke){
    const local=editorLocalPoint(geometry,{x:surface.x+surface.w/2,y:surface.y+surface.h/2});
    const reflection=Boolean(geometry.flipX)!==Boolean(geometry.flipY)?-1:1;
    surface.surfaceHostId=host.id;
    surface.brushAnchor={part,cx:local.x/geometry.w,cy:local.y/geometry.h,w:surface.w/geometry.w,h:surface.h/geometry.h,
      angle:((surface.angle||0)-(geometry.angle||0))*reflection,flipX:Boolean(surface.flipX)!==Boolean(geometry.flipX),
      flipY:Boolean(surface.flipY)!==Boolean(geometry.flipY)};
    return surface;
  }
  surface.surfaceBaseMaterial=host.material||"auto";surface.surfaceBaseTheme=host.theme||"auto";
  for(const key of ["x","y","w","h","shape","angle","flipX","flipY"])surface[key]=geometry[key];
  surface.surfaceVisual="coating";
  surface.surfaceHostId=host.id;
  surface.coverageGeometry=editorShapeSnapshot(geometry);
  surface.surfaceRegion={cx:.5,cy:.5,w:1,h:1};
  return surface;
}

function editorPlanCoatings(level,selection,preset,thickness){
  const item=editorCatalog.find(entry=>entry.id===preset&&entry.surfaceVisual==="coating");
  if(!item||!Number.isFinite(thickness))return {coatings:[],skipped:0};
  const hosts=[...level.blocks,...level.objects].filter(o=>selection.has(o.id)&&o.enabled!==false&&editorCanHostSurface(o));
  const existing=new Set(editorAttachedCoatings(level,hosts.map(o=>o.id))
    .filter(o=>o.behavior===item.behavior&&o.enabled!==false).map(o=>o.surfaceHostId));
  const depth=editorClamp(Math.round(thickness),1,80);
  const coatings=hosts.filter(o=>!existing.has(o.id)).map(host=>{
    const coating=editorFitSurface(editorObjectDefaults(item),host);
    coating.name=item.label+(host.name?" · "+host.name:"");
    coating.coatingThickness=depth;
    if(item.behavior==="snow")coating.sinkDepth=Math.min(coating.sinkDepth,depth);
    return coating;
  });
  return {coatings,skipped:hosts.length-coatings.length};
}

function editorCoatingPolygons(block){
  if(block.brushStroke)return editorBlockPolygons(block);
  if(block.coverageGeometry){
    const mask=editorBlockPolygons({...block,coverageGeometry:null,shape:"rect",flipX:false,flipY:false})[0];
    return editorCoatingPolygons({...block,...block.coverageGeometry,coverageGeometry:null}).map(p=>editorClipPolygon(p,mask)).filter(p=>p.length>=3);
  }
  const thickness=editorClamp(Number(block.coatingThickness)||6,1,80),bands=[];
  for(const polygon of editorBlockPolygons(block))for(let i=0;i<polygon.length;i++){
    const a=polygon[i],b=polygon[(i+1)%polygon.length],dx=b[0]-a[0],dy=b[1]-a[1];
    if(dx<=.01)continue;
    const length=Math.hypot(dx,dy),nx=-dy/length*thickness,ny=dx/length*thickness;
    bands.push([a,b,[b[0]+nx,b[1]+ny],[a[0]+nx,a[1]+ny]]);
  }
  return bands;
}
function editorSnowDepth(o){
  return o.snowSinkEnabled===false?0:Math.max(0,Math.min(o.h-5,o.sinkDepth,o.surfaceVisual==="coating"?o.coatingThickness:Infinity));
}

function editorTestPosition(level,point){
  const x=editorClamp(Math.round(point.x/20)*20,20,level.width-20);
  let y=editorClamp(Math.round(point.y/20)*20,0,level.height);
  const support=level.blocks.filter(b=>b.enabled&&!b.brushStroke&&editorPointInBlock({x,y},b)).map(b=>editorSurfaceEdge(b,x)).filter(Boolean);
  if(support.length)y=Math.min(...support.map(e=>e.y-Math.abs(e.slope)*12*level.start.w/40));
  return {x,y};
}

function editorBreakDelay(o,state){return state?.breakDelay??o.delay;}
function editorBlockGone(o,state,time){return state?.brokenAt!==null&&state?.brokenAt!==undefined&&time-state.brokenAt>=editorBreakDelay(o,state);}
const editorSnowModes=[["auto","Výchozí chování"],["through","Funguje i pod sněhem"],["blocked","Funguje až po odkrytí"]];
function editorSnowMode(mode){
  return editorSnowModes.some(([id])=>mode===id)?mode:"auto";
}
function editorSnowCover(level,point,states,time,position=o=>o){
  return level.blocks.filter(block=>(block.behavior==="snow"||block.material==="snow")&&editorLayerActive(level,block,states,time)).map(position).find(block=>
    (block.surfaceVisual==="coating"?editorCoatingPolygons(block).some(polygon=>insidePolygon(point,polygon)):
      editorPointInBlock(point,block)));
}
function editorSnowContactPoint(o){
  if(o.type==="lever"){
    const base=editorSurfaceHostGeometry(o);
    return editorWorldPoint(base,base.w/2,1);
  }
  return editorWorldPoint(o,o.w/2,o.type==="spring"?editorSpringDeckTop(o)+1:o.h/2);
}
const editorRevealEffects={
  gold:{label:"Zlatá záře",duration:1.24,lift:37},
  magic:{label:"Stínový vír",duration:1.28,lift:32},
  bounce:{label:"Vyskočení s obláčkem",duration:1.12,lift:53},
  plain:{label:"Bez částic",duration:.82,lift:23}
};
const editorRevealChoices=Object.entries(editorRevealEffects).map(([id,effect])=>[id,effect.label]);
function editorRevealEffect(item){
  return Object.hasOwn(editorRevealEffects,item.revealEffect)?item.revealEffect:"gold";
}
function editorRevealing(state,time){
  return state?.revealAt!=null&&time<state.revealUntil;
}
function editorCoverContains(o,point){
  return o.surfaceVisual==="coating"?editorCoatingPolygons(o).some(polygon=>insidePolygon(point,polygon)):
    editorPointInBlock(point,o.type==="tree"?editorTreeTrunk(o):o);
}
function editorItemCover(level,item,states,time=0,position=o=>o){
  if(installedWire(item)||!editorCollectors.has(item.type)||states?.get(item.id)?.released)return null;
  const container=item.containerId&&[...level.objects,...level.blocks].find(o=>o.id===item.containerId&&o.enabled&&editorIsContainer(o));
  if(container)return container;
  // A foreground pickup is mounted on the scenery unless deliberately stored.
  const explicitForeground=item.renderLayer==="front"||item.renderLayer==="objects";
  if(explicitForeground&&!item.hideInSnow)return null;
  const point=editorWorldPoint(item,item.w/2,item.h/2);
  const covers=[...level.blocks,...level.objects.filter(o=>o.type==="crumble"||o.type==="snowGlobe"||
    o.type==="crate"&&(o.breakable||o.breakOnDrop!==false)||o.type==="chest"&&!states?.get(o.id)?.opened||o.type==="tree"&&o.breakable)]
    .filter(o=>(!explicitForeground||o.behavior==="snow")&&editorLayerActive(level,o,states,time)).map(position).filter(o=>editorCoverContains(o,point));
  covers.sort((a,b)=>(b.behavior==="snow"?3:b.breakable?2:1)-(a.behavior==="snow"?3:a.breakable?2:1));
  return covers[0]||null;
}
function editorNearestBlockPoint(o,point){
  let nearest=null;
  for(const polygon of editorBlockPolygons(o))for(let i=0;i<polygon.length;i++){
    const a=polygon[i],b=polygon[(i+1)%polygon.length],dx=b[0]-a[0],dy=b[1]-a[1],t=editorClamp(((point.x-a[0])*dx+(point.y-a[1])*dy)/(dx*dx+dy*dy||1),0,1);
    const p={x:a[0]+dx*t,y:a[1]+dy*t},distance=Math.hypot(p.x-point.x,p.y-point.y);
    if(!nearest||distance<nearest.distance)nearest={...p,distance};
  }
  return nearest;
}

function editorShapeSnapshot(o){return Object.fromEntries(["x","y","w","h","shape","angle","flipX","flipY","cornerRadius","cornerMode","cornerRadii"].map(k=>[k,o[k]]));}
function editorUpdateCoatingRegion(o,level){
  const host=editorSurfaceHost(level,o);if(!host||o.surfaceVisual!=="coating"&&!o.brushStroke)return;
  const geometry=editorSurfaceHostGeometry(host);
  if(o.brushStroke){editorFitSurface(o,host);return;}
  o.angle=geometry.angle;
  const p=editorLocalPoint({...geometry,flipX:false,flipY:false},{x:o.x+o.w/2,y:o.y+o.h/2});
  o.surfaceRegion={cx:p.x/geometry.w,cy:p.y/geometry.h,w:o.w/geometry.w,h:o.h/geometry.h};
  o.coverageGeometry=editorShapeSnapshot(geometry);
}
function editorPositionCoating(o,geometry){
  if(o.brushStroke){
    const anchor=o.brushAnchor;
    if(!anchor||!["cx","cy","w","h","angle"].every(key=>Number.isFinite(anchor[key]))||anchor.w<=0||anchor.h<=0)return o;
    const w=anchor.w*geometry.w,h=anchor.h*geometry.h,center=editorWorldPoint(geometry,geometry.w*anchor.cx,geometry.h*anchor.cy);
    const reflection=Boolean(geometry.flipX)!==Boolean(geometry.flipY)?-1:1;
    return {...o,x:center.x-w/2,y:center.y-h/2,w,h,angle:(geometry.angle||0)+anchor.angle*reflection,
      flipX:Boolean(geometry.flipX)!==Boolean(anchor.flipX),flipY:Boolean(geometry.flipY)!==Boolean(anchor.flipY)};
  }
  const region=o.surfaceRegion||{cx:.5,cy:.5,w:1,h:1};
  const width=region.w>0?geometry.w*region.w:1;
  const height=region.h>0?geometry.h*region.h:1;
  const center=editorWorldPoint({...geometry,flipX:false,flipY:false},geometry.w*region.cx,geometry.h*region.cy);
  return {...o,x:center.x-width/2,y:center.y-height/2,w:width,h:height,angle:geometry.angle,
    flipX:geometry.flipX,flipY:geometry.flipY,coverageGeometry:editorShapeSnapshot(geometry)};
}
function editorSyncCoatings(level){
  const leverGroups=new Map();
  if(level.blocks.some(o=>o.brushStroke)){
    const levers=new Map(level.objects.filter(o=>o.type==="lever").map(o=>[o.id,o]));
    for(const group of level.groups||[]){
      const hosts=group.members.map(id=>levers.get(id)).filter(Boolean);
      if(hosts.length)for(const id of group.members)leverGroups.set(id,hosts);
    }
  }
  for(const o of level.blocks){
    if(o.brushStroke){
      const levers=leverGroups.get(o.id)||[];
      if(o.brushGroupAnchor&&!levers.some(lever=>lever.id===o.surfaceHostId)){
        delete o.surfaceHostId;delete o.brushAnchor;delete o.brushGroupAnchor;
      }
      if(!o.surfaceHostId&&!o.brushGroupAnchorOptOut&&levers.length){
        const center={x:o.x+o.w/2,y:o.y+o.h/2};
        const nearby=levers.filter(lever=>{
          const p=editorLocalPoint(lever,center),margin=Math.min(12,o.coatingThickness/2);
          return p.x>=-margin&&p.x<=lever.w+margin&&p.y>=-margin&&p.y<=lever.h+margin;
        });
        if(nearby.length===1){editorFitSurface(o,nearby[0]);o.brushGroupAnchor=true;}
      }
    }
    if(!o.surfaceHostId||o.surfaceVisual!=="coating"&&!o.brushStroke)continue;
    const host=editorSurfaceHost(level,o);
    if(!host){delete o.surfaceHostId;delete o.coverageGeometry;delete o.surfaceRegion;delete o.brushAnchor;delete o.brushGroupAnchor;continue;}
    if(o.brushStroke&&host.type==="lever"&&!o.brushAnchor?.part)editorFitSurface(o,host);
    Object.assign(o,editorPositionCoating(o,editorCoatingHostGeometry(o,host)));
  }
}

function editorLayerActive(level,o,states,time,{includeDebris=false}={}){
  if(!o.enabled||(!includeDebris&&editorBlockGone(o,states?.get(o.id),time)))return false;
  if(o.surfaceHostId){
    const host=editorSurfaceHost(level,o),state=host&&states?.get(host.id);
    if(!host||!host.enabled||editorBlockGone(host,state,time)||host.type==="bridge"&&state&&state.value<(host.terrainSkin&&editorTerrainSkin(host)?Number.EPSILON:.1))return false;
  }
  return true;
}

const editorPaletteSections=[
  "Terén a povrchy","Pohyb a průchody","Pomůcky ke sbírání","Úkryty a rozbitné",
  "Ovládání a stroje","Světlo a prostředí","Překážky a nepřátelé","Odměny a značky","Rekvizity","Rostliny a stromy"
];
const editorPaletteGroupRoles={
  Terén:0,Povrchy:0,Pohyb:1,"Portály a přechody":1,Lana:1,Nářadí:2,Rozbitné:3,
  Spolupráce:4,"Vodní okruh":4,Elektřina:4,Proudění:4,Optika:4,Mechanismy:4,Zvuk:4,Růst:4,
  Osvětlení:5,Elementy:5,Překážky:6,Nepřátelé:6,Sběr:7,Cedule:7,"Kontrolní body":7,
  "Rekvizity pozadí":8,"Venkovní rekvizity":8,Dekorace:8
};
const editorPaletteRoleOverrides={
  cable:4,
  rope:1,ropePost:1,wind:1,updraft:1,mossGrip:1,slime:1,
  gate:4,keyGate:4,shadowGate:4,beacon:4,beamSource:5,mirror:4,beamSensor:4,
  water:5,lava:6,crate:3,dropChute:3,crumble:3
};
const editorPaletteRewards=new Set(["moon","star","shard","gear","diamond","collectible"]);
function editorPaletteRole(item){
  const type=item.type,container=editorIsContainer(item),collectible=editorCollectors.has(type);
  const primary=["seed","planter"].includes(type)?4:item.doorArt?1:item.group==="Rostliny"?9:item.section==="Sloupy"?0:editorPaletteRoleOverrides[type]??(container?3:
    editorCableMounts.has(type)?4:collectible?(editorPaletteRewards.has(type)?7:2):editorPaletteGroupRoles[item.group]??4);
  const role=editorPaletteSections[primary],tags=[];
  if(item.artProp)tags.push("Obrázek");
  if(primary===8)tags.push(item.section==="Světla"||/lamp|lantern|sconce|spot|neon|candle|pendant/i.test(type)?"Dekorativní světlo":"Rekvizita");
  if(container)tags.push("Úkryt");
  if(item.breakable||type==="tree"||type==="crumble")tags.push("Rozbitné");
  if(collectible)tags.push(editorPaletteRewards.has(type)?"Sběratelské":"Sebratelné");
  if(["matches","lighter"].includes(type))tags.push("Zapalování");
  if(["battery","cable","socket","powerRouter","powerBranch","cableInput"].includes(type)||editorCableMounts.has(type))tags.push("Elektřina");
  if(["waterHose","waterTap","waterTank","waterSplitter","waterWheel","freezer","water"].includes(type))tags.push("Voda");
  if(type==="key"||type==="keyGate")tags.push("Odemykání");
  if(type==="lamp"||type==="beamSource")tags.push("Zdroj světla");
  if(type==="lamp"&&editorFireStyle({...item,lampStyle:item.lampStyle||item.id}))tags.push("Zapalitelné");
  if(type==="darkZone")tags.push("Zatemnění");
  if(type==="rope"||type==="ropePost")tags.push("Šplhání");
  if(editorControllers.has(type))tags.push("Ovladač");
  if(pipeKind(item))tags.push("Potrubí");else if(editorCanControl(item))tags.push("Lze ovládat");
  if(primary===6)tags.push("Nebezpečí");
  if(type==="checkpoint")tags.push("Návrat");
  if(type==="hint")tags.push("Nápověda");
  const defaultTag=["Stavba","Pohyb","Pomůcka","Úkryt","Mechanismus","Prostředí","Nebezpečí","Značka","Rekvizita"][primary];
  const subsection=primary===8?(editorOutdoorProps.has(type)?"Venkovní rekvizity":"Interiér a pozadí"):"";
  return {role,tags:tags.length?tags:[defaultTag],subsection};
}

function editorStudioArtObject(row){
  if(typeof editorStudioArtValid!=="function"||!editorStudioArtValid(row))return null;
  const template=editorCatalog.find(x=>x.id===({block:"floor-grass",lamp:"painted-winter-floor",outBench:"outBench"}[row.type]))||editorCatalog.find(x=>x.type===row.type);
  if(!template||template.type!==row.type)return null;
  const max=row.type==="lamp"?100:row.type==="block"?180:160,scale=max/Math.max(row.width,row.height);
  const object={...editorObjectDefaults(template),name:row.name,w:Math.round(row.width*scale),h:Math.round(row.height*scale),
    studioArt:{id:row.id,type:row.type,version:row.version,sha256:row.sha256,width:row.width,height:row.height,paths:editorClone(row.paths)},shape:"rect",opacity:100,
    gridSnap:true};
  for(const key of ["terrainSprite","assetStyle","motionArt","toolArt","landform","columnStyle","brushStroke","workshop"])delete object[key];
  if(row.type==="block")Object.assign(object,{passBelow:false,passAbove:false,passFromLeft:false,passFromRight:false,behavior:"solid",surfaceVisual:"solid"});
  if(row.type==="lamp")Object.assign(object,{lightBody:true,lightShape:"round",lightRange:260,lightColor:"#ffd28c",lightEffect:"steady",lampSwing:0});
  return editorCarryDefault(object,row);
}
