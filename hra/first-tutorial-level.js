"use strict";

const firstTutorialId="vycvik-panacka-a-stinu";

function firstTutorialLevel(){
  const blocks=[],objects=[],width=5500,height=740,ground=510;
  const block=(id,x,y,w,h,extra={})=>blocks.push({id,type:"block",x,y,w,h,
    material:"fieldstoneWall",textureScale:25,...extra});
  const item=(id,type,x,y,w,h,extra={})=>objects.push({id,type,x,y,w,h,...extra});
  const backdrop=(id,type,x,base,w,h)=>item(id,type,x,base-h,w,h,{background:true,renderLayer:"background"});
  const prompt=(id,x,text)=>item(id,"hint",x,ground-52,30,52,{hintText:text});
  const material={propMaterial:"copper"};
  const signal=id=>({mode:"signal",controlLinks:[{id,action:"on"}],...material,animation:.35});
  const kit=(id,type,x,extra={})=>item(id,type,x,ground-35,31,31,extra);
  block("training-path",0,ground,width,height-ground);
  block("jump-step",460,466,100,44,{material:"walnut"});
  block("crawl-roof",785,394,145,67);
  prompt("training-begin",32,"Výcvik začíná pohybem. V ostré hře sleduj pokyn a zvýrazněné tlačítko.");
  backdrop("training-tree","outBirch",112,ground,94,152);
  backdrop("training-flags","outBunting",385,408,206,48);
  backdrop("training-boxes","outWoodCrates",920,ground,100,65);

  block("rope-beam",1260,300,184,22,{material:"walnut"});
  item("training-post","ropePost",1336,288,40,40,material);
  item("training-rope","rope",1355,308,35,35,{
    ropePrebound:true,ropePostId:"training-post",ropeX:0,ropeY:209,ropeSwing:true,ropeSpeed:122
  });
  backdrop("rope-mark","backRail",1260,460,188,28);

  item("shadow-lever","lever",1825,454,44,56,{
    operator:"shadow",...material,lookAtResult:true,lookTarget:"shadow-demo-gate",lookZoom:1.55,lookDuration:1.7
  });
  item("shadow-demo-gate","gate",2168,355,42,155,signal("shadow-lever"));
  item("shadow-lamp","lamp",2185,302,34,52,{...signal("shadow-lever"),lampStyle:"wallLantern",lightColor:"#abeddf",lightRange:170});
  item("shadow-wait-plate","shadowSwitch",1820,490,82,20,{propMaterial:"verdigrisArmor"});
  item("shadow-wait-bridge","bridge",2272,430,168,18,signal("shadow-wait-plate"));
  backdrop("shadow-demo-arch","backArch",2115,ground,147,183);
  backdrop("shadow-demo-vine","outFrostHedge",2310,ground,114,42);

  kit("training-hose","waterHose",2705,{hoseLength:350,sprayRange:120});
  item("training-tap","waterTap",2800,458,58,52,{tapStartsOpen:false,waterRate:55,waterTemperature:"cold"});
  backdrop("training-well","outWell",2906,ground,105,95);
  kit("training-stone","throwStone",3310);
  block("training-target",3460,462,44,48,{
    material:"wood",breakable:true,breakMethod:"either",breakByThrow:true,breakInputs:["throwStone"],durability:1
  });
  kit("training-star","star",3468,{containerId:"training-target"});
  backdrop("training-crate-rack","backShelf",3404,400,146,22);

  kit("training-wand","magicWand",3874,{wandRange:250,wandDuration:18});
  kit("training-hidden-moon","moon",4017,{wandHidden:true,visualEffect:{type:"sparkles",color:"#c8a9ff",intensity:44}});
  backdrop("training-moon-arch","outStoneArch",3980,ground,124,135);
  item("training-checkpoint","checkpoint",4435,456,38,54,{checkpointSkin:"lantern",regroup:true});
  backdrop("finish-pennant","outFestivalBanner",4890,ground,145,130);
  backdrop("finish-bench","outSnowBench",5195,ground,117,52);
  return {
    version:1,category:"test",setting:"rooftops",defaultMaterial:"natural",width,height,
    shadow:true,companionMode:"switch",shadowFollow:true,shadowAnchor:true,shadowDelay:.45,
    start:{x:120,y:ground,w:40,h:80},goal:{x:5140,y:ground,w:70,h:115,goalStyle:"arch"},
    blocks,objects,training:{steps:firstTutorialSteps.map(step=>({...step}))}
  };
}

const firstTutorialSteps=[
  {"name":"Doprava","action":"right","text":"Podrž pohyb doprava a dojdi k praporkům.","rule":"rightOf","x":265},
  {"name":"Doleva","action":"left","text":"Teď se kousek vrať doleva.","rule":"leftOf","x":205},
  {"name":"Před schodem","action":"right","text":"Dojdi ke dřevěnému schodu.","rule":"rightOf","x":396},
  {"name":"Skok","action":"up","also":"right","text":"Podrž doprava a skoč přes dřevěný schod. Delší podržení znamená vyšší skok.","rule":"landAfter","target":"jump-step","distance":7},
  {"name":"K nízkému průchodu","action":"right","text":"Dojdi k nízkému kamennému průchodu.","rule":"rightOf","x":738},
  {"name":"Přikrčení","action":"down","also":"right","text":"Drž současně Dolů a Doprava. Jakmile projdeš pod kamenným stropem, můžeš tlačítka pustit.","rule":"crawlUnder","target":"crawl-roof"},
  {"name":"Skluz","action":"slide","text":"Pusť Dolů a stiskni skluz. Panáček se krátce sveze ve směru, kterým se dívá.","rule":"slide"},
  {"name":"K lanu","action":"right","text":"Dojdi pod zavěšené lano.","rule":"near","target":"training-rope","distance":31},
  {"name":"Uchopení lana","action":"climb","text":"Pusť pohyb a chyť se zavěšeného lana.","rule":"grip","target":"training-rope"},
  {"name":"Výstup po laně","action":"up","text":"Podrž Nahoru a vyšplhej o kus výš.","rule":"climb","distance":35},
  {"name":"Sestup po laně","action":"down","text":"Podrž Dolů a sjeď po laně níž.","rule":"descend","distance":20},
  {"name":"Puštění lana","action":"climb","text":"Stiskni stejné tlačítko a pusť se.","rule":"release"},
  {"name":"K páce","action":"right","text":"Dojdi k měděné páce a zastav.","rule":"near","target":"shadow-lever","distance":12},
  {"name":"Přepnutí na Stín","action":"switch","text":"Páku může použít pouze Stín. Přepni se na něj.","rule":"shadow"},
  {"name":"Použití páky","action":"use","text":"Přistup ke měděné páce, pokud na ni ještě nedosáhneš, a použij ji jako Stín. Kamera ti ukáže otevřenou bránu.","rule":"camera","target":"shadow-demo-gate"},
  {"name":"Zpátky na Panáčka","action":"switch","text":"Přepni zpět na Panáčka.","rule":"hero"},
  {"name":"Nechat Stín na místě","action":"anchor","text":"Nech Stín stát na místě. Hodí se to, když má držet podlahový spínač.","rule":"anchor"},
  {"name":"Přivolat Stín","action":"anchor","text":"Použij stejné tlačítko znovu, aby tě Stín zase následoval.","rule":"recall"},
  {"name":"Hadice a kohoutek","action":"right","text":"Projdi otevřenou bránou doprava, až najdeš hadici.","rule":"collect","target":"training-hose"},
  {"name":"Připojení hadice","action":"use","text":"Dojdi ke kohoutku a připoj k němu sebranou hadici.","rule":"hoseConnect","target":"training-hose","other":"training-tap"},
  {"name":"Otevření vody","action":"use","text":"U kohoutku stiskni Použít ještě jednou. Spustíš proud z trysky.","rule":"hoseFlow","target":"training-hose"},
  {"name":"Položení hadice","action":"dropHose","text":"Polož trysku. Připojenou hadici můžeš později zase zvednout.","rule":"hoseDrop","target":"training-hose"},
  {"name":"Sebrání kamínku","action":"right","text":"Dojdi ke kamínku u dřevěného terče.","rule":"collect","target":"training-stone"},
  {"name":"Hod kamínkem","action":"throw","text":"Otoč se doprava a hoď kamínkem na dřevěný terč.","rule":"break","target":"training-target","other":"training-star"},
  {"name":"Sebrání hvězdy","action":"right","text":"Seber hvězdu, která vypadla z terče.","rule":"collect","target":"training-star"},
  {"name":"Sebrání hůlky","action":"right","text":"Dojdi k hůlce a seber ji.","rule":"collect","target":"training-wand"},
  {"name":"Kouzelná hůlka","action":"wand","text":"Mávni hůlkou. Ukáže odměnu ukrytou před tebou.","rule":"reveal","target":"training-hidden-moon"},
  {"name":"Odhalená odměna","action":"right","text":"Dojdi k odhalené minci a seber ji.","rule":"collect","target":"training-hidden-moon"},
  {"name":"Kontrolní bod","action":"right","text":"Dojdi k lucerně. Kontrolní bod uloží místo návratu.","rule":"checkpoint","target":"training-checkpoint"},
  {"name":"Inventář pomůcek","action":"gear","text":"Otevři Pomůcky. Uvidíš vybavení, které máš u sebe.","rule":"gear"},
  {"name":"Sběratelské předměty","action":"collectibles","text":"Otevři přehled odměn a najdi sebranou hvězdu.","rule":"collectibles"},
  {"name":"Přehled mapy","action":"overview","text":"Otevři Celý level a prohlédni si trasu.","rule":"overview"},
  {"name":"Návrat k postavě","action":"overview","text":"Stejným tlačítkem se vrať z mapy k hraní.","rule":"overview-back"},
  {"name":"Nabídka hry","action":"pause","text":"Otevři nabídku hry. Je v ní pokračování, návrat ke kontrolnímu bodu i restart.","rule":"pause"},
  {"name":"Pokračování","action":"resume","text":"V nabídce zvol Pokračovat a vrať se k postavě.","rule":"resume"},
  {"name":"Od kontrolního bodu","action":"right","text":"Dojdi kousek doprava a vyzkoušej návrat k lucerně.","rule":"rightOf","x":4590},
  {"name":"Nabídka návratu","action":"pause","text":"Otevři nabídku ještě jednou. Teď použijeme kontrolní bod.","rule":"pause"},
  {"name":"Zpět od checkpointu","action":"checkpoint","text":"Vyber Zpět od checkpointu. Panáček se vrátí k lucerně.","rule":"rewind"},
  {"name":"Do cíle","action":"right","text":"Dojdi doprava k vítězné bráně.","rule":"finish"}
];

const trainingActions=[
  ["","Bez zvýraznění"],["left","Doleva"],["right","Doprava"],["up","Nahoru / skok"],
  ["down","Dolů / přikrčení"],["slide","Skluz"],["climb","Lano"],["switch","Přepnout postavu"],
  ["anchor","Ukotvit / přivolat Stín"],["use","Použít"],["dropHose","Položit hadici"],["throw","Hodit kamínek"],
  ["wand","Kouzelná hůlka"],["gear","Pomůcky"],["collectibles","Odměny"],["overview","Celý level"],
  ["pause","Nabídka hry"],["resume","Pokračovat"],["checkpoint","Zpět od checkpointu"]
];
const trainingRules={
  rightOf:{label:"Dojde doprava na souřadnici",x:true},
  leftOf:{label:"Dojde doleva na souřadnici",x:true},
  landAfter:{label:"Dopadne za překážkou",target:"block",distance:8},
  crawlUnder:{label:"Projde přikrčený pod překážkou",target:"block"},
  slide:{label:"Provede skluz"},near:{label:"Dojde k prvku",target:"*",distance:28},
  grip:{label:"Chytí se lana",target:"rope"},climb:{label:"Vyšplhá po laně",distance:35},
  descend:{label:"Sleze po laně",distance:20},release:{label:"Pustí se lana"},
  shadow:{label:"Přepne na Stín"},hero:{label:"Přepne na Panáčka"},
  camera:{label:"Dohraje záběr na vybraný prvek",target:"*"},
  anchor:{label:"Ukotví Stín"},recall:{label:"Přivolá Stín"},
  collect:{label:"Sebere prvek",target:"*"},
  hoseConnect:{label:"Připojí hadici ke kohoutku",target:"waterHose",other:"waterTap"},
  hoseFlow:{label:"Spustí vodu v hadici",target:"waterHose"},
  hoseDrop:{label:"Položí připojenou hadici",target:"waterHose"},
  break:{label:"Rozbije překážku",target:"*",optional:"*"},
  reveal:{label:"Odhalí skrytou odměnu",target:"*"},
  checkpoint:{label:"Aktivuje kontrolní bod",target:"checkpoint"},
  gear:{label:"Otevře Pomůcky",event:"gear"},collectibles:{label:"Otevře Odměny",event:"collectibles"},
  overview:{label:"Otevře mapu",event:"overview"},"overview-back":{label:"Zavře mapu",event:"overview-back"},
  pause:{label:"Otevře nabídku hry",event:"pause"},resume:{label:"Zvolí Pokračovat",event:"resume"},
  rewind:{label:"Vrátí se ke kontrolnímu bodu",event:"checkpoint"},finish:{label:"Dojde do cíle"}
};
function trainingTargetMatches(object,type){
  return object&&object.enabled!==false&&(type==="*"||object.type===type||type==="block"&&!object.type);
}
function trainingProblem(level){
  const steps=level?.training?.steps;
  if(!Array.isArray(steps)||!steps.length||steps.length>80)return "Výcvik potřebuje 1 až 80 kroků.";
  const targets=new Map([...(level.objects??[]),...(level.blocks??[])].map(object=>[object.id,object]));
  if(steps.at(-1)?.rule!=="finish"||steps.slice(0,-1).some(step=>step?.rule==="finish"))return "Podmínku Dojde do cíle použij jen jako poslední krok.";
  for(const [index,step] of steps.entries()){
    const rule=Object.hasOwn(trainingRules,step?.rule)?trainingRules[step.rule]:null;
    if(!rule||typeof step.name!=="string"||!step.name.trim()||step.name.length>100||
      typeof step.text!=="string"||!step.text.trim()||step.text.length>600||
      !trainingActions.some(([key])=>key===step.action)||
      step.also!=null&&!trainingActions.some(([key])=>key===step.also)||
      rule.x&&(!Number.isFinite(step.x)||step.x<0||step.x>level.width)||
      rule.distance&&(!Number.isFinite(step.distance)||step.distance<1||step.distance>1000)||
      rule.target&&!trainingTargetMatches(targets.get(step.target),rule.target)||
      (rule.other||rule.optional&&step.other)&&!trainingTargetMatches(targets.get(step.other),rule.other??rule.optional))
      return "Zkontroluj text, podmínku a cílové prvky v kroku "+(index+1)+".";
  }
  return "";
}

function prepareFirstTutorial(session){
  const step=session.steps[session.index];
  session.enteredAt=session.run.time;
  session.ropeHeight=session.run.actor.y;
  session.crawled=false;
  if(step?.rule==="finish")session.run.level.goal.x=session.goalX;
}

function advanceFirstTutorial(session,event){
  const step=session.steps[session.index];
  if(!step)return false;
  const r=session.run,a=r.actor;
  const rule=trainingRules[step.rule];
  const target=step.target&&r.level.objects.find(o=>o.id===step.target)||
    step.target&&r.level.blocks.find(o=>o.id===step.target);
  const object=target&&r.objectAt(target);
  const state=r.states.get(step.target);
  let complete=false;
  if(event||rule.event)complete=rule.event===event;
  else switch(step.rule){
    case "rightOf":complete=a.x>=step.x;break;
    case "leftOf":complete=a.x<=step.x;break;
    case "landAfter":complete=Boolean(object&&a.grounded&&a.x>object.x+object.w+step.distance);break;
    case "crawlUnder":{
      if(!object)break;
      if(a.crouch&&a.grounded&&a.x>object.x&&a.x<object.x+object.w&&
        a.y>=object.y+object.h&&a.y-object.y-object.h<70)session.crawled=true;
      complete=session.crawled&&a.x>=object.x+object.w&&a.grounded;
      break;
    }
    case "slide":complete=Boolean(a.groundSlide);break;
    case "near":complete=Boolean(object&&a.grounded&&!a.groundSlide&&Math.abs(a.x-(object.x+object.w/2))<=step.distance);break;
    case "grip":complete=a.ropeClimb?.id===step.target;break;
    case "climb":complete=Boolean(a.ropeClimb&&a.y<=session.ropeHeight-step.distance);break;
    case "descend":complete=Boolean(a.ropeClimb&&a.y>=session.ropeHeight+step.distance);break;
    case "release":complete=!a.ropeClimb;break;
    case "shadow":complete=r.controlled===1;break;
    case "hero":complete=r.controlled===0;break;
    case "camera":complete=Boolean(r.cameraResult?.id===step.target&&r.cameraResult.start>=session.enteredAt&&
      r.time>=r.cameraResult.start+r.cameraResult.duration);break;
    case "anchor":complete=r.shadowAnchored;break;
    case "recall":complete=!r.shadowAnchored;break;
    case "collect":complete=r.collected.has(step.target);break;
    case "hoseConnect":complete=state?.tapId===step.other&&!r.action;break;
    case "hoseFlow":complete=Boolean(state?.flowing);break;
    case "hoseDrop":complete=Boolean(state?.tapId&&state.holder==null);break;
    case "break":complete=state?.brokenAt!=null&&(!step.other||!editorRevealing(r.states.get(step.other),r.time));break;
    case "reveal":complete=r.wandReveals.has(step.target);break;
    case "checkpoint":complete=r.checkpointId===step.target;break;
    case "finish":complete=r.won;break;
  }
  if(!complete)return false;
  session.index++;
  prepareFirstTutorial(session);
  return true;
}
