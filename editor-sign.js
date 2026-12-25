"use strict";

const editorSignIcons={
  stin:{label:"Stín"},
  otaznik:{label:"Otazník",mark:"?"},
  vykricnik:{label:"Červený vykřičník",mark:"!"},
  kabel:{label:"Kabel",type:"cable",cableColor:"red"},
  zasuvka:{label:"Zásuvka",type:"cableInput",cableColor:"blue"},
  zdroj:{label:"Výstup zdroje",type:"socket",socketMode:"cable",cableColor:"red"},
  zarivka:{label:"Zářivka"},
  klic:{label:"Klíč",type:"key"},
  baterie:{label:"Baterie",type:"battery"},
  paka:{label:"Páka",type:"lever"},
  tlacitko:{label:"Tlačítko",type:"button",buttonSkin:"red"},
  hvezda:{label:"Hvězda",type:"star"},
  kladivo:{label:"Kladivo",type:"hammer"},
  sekera:{label:"Sekera",type:"axe"},
  krumpac:{label:"Krumpáč",type:"pickaxe"}
};
for(const item of editorCatalog)editorSignIcons[item.id]??=item;

for(const key of ["cableShort","cableLong"])editorSignIcons[key]=editorSignIcons.cable;

const editorSignControls={
  left:{label:"Doleva",key:"←",button:"left",symbol:"←"},
  right:{label:"Doprava",key:"→",button:"right",symbol:"→"},
  jump:{label:"Skok / nahoru",key:"↑",button:"up",symbol:"↑"},
  down:{label:"Přikrčit se / dolů",key:"↓",button:"down",symbol:"↓"},
  slide:{label:"Skluz",key:"Shift",button:"slide",symbol:"➟"},
  use:{label:"Použít / vzít předmět",key:"E",button:"use",symbol:"✦"},
  collect:{label:"Sebrat předmět průchodem",key:"← →",symbol:"↔"},
  wand:{label:"Mávnout kouzelnou hůlkou",key:"S",button:"wand",symbol:"✧"},
  throw:{label:"Hodit kamínkem",key:"F",button:"throw",symbol:"↗"},
  climb:{label:"Chytit / pustit lano",key:"W",button:"climb",symbol:"⤴"},
  dropHose:{label:"Položit hadici",key:"R",button:"dropHose",symbol:"↧"},
  switch:{label:"Přepnout panáčka a stín",key:"Q",button:"switch",symbol:"⇄"},
  anchor:{label:"Nechat stín na místě",key:"T",button:"anchor",variant:".anchor-pin",symbol:"⚑"},
  recall:{label:"Přivolat stín",key:"T",button:"anchor",variant:".anchor-call",symbol:"↶"},
  overview:{label:"Zobrazit celý level",key:"M",selector:"#level-overview",symbol:"⛶"},
  pause:{label:"Nabídka hry",key:"Esc",selector:"#pause-button",symbol:"☰"},
  gear:{label:"Otevřít pomůcky",key:"Kliknutí",selector:'[data-pocket="gear"]',symbol:"▣"},
  collectibles:{label:"Otevřít sběratelské předměty",key:"Kliknutí",selector:'[data-pocket="collectibles"]',symbol:"☆"}
};

function editorSignText(object){
  return typeof object.hintText==="string"?object.hintText:object.name||"";
}

function editorSignParts(message){
  return message.split(/(\[(?:ikona|ovladani):[a-zA-Z0-9-]+\])/g).filter(Boolean).map(part=>{
    const token=/^\[(ikona|ovladani):([a-zA-Z0-9-]+)\]$/.exec(part);
    if(token){
      const [,type,key]=token;
      if(type==="ikona"&&Object.hasOwn(editorSignIcons,key))return {icon:key};
      if(type==="ovladani"&&Object.hasOwn(editorSignControls,key))return {control:key};
    }
    return {text:part};
  });
}

function editorSignIcon(key){
  const icon=editorSignIcons[key],canvas=document.createElement("canvas");
  canvas.width=48;canvas.height=48;
  canvas.setAttribute("role","img");canvas.setAttribute("aria-label",icon.label);
  canvas.title=icon.label;
  const ctx=canvas.getContext("2d");
  if(key==="stin"){
    drawShadowAvatar(ctx,24,44,0,0,1.15);
  }else if(icon.mark){
    const {box}=propBrush(ctx);
    box(4,4,40,40,"#31243c",9);box(6,6,36,36,"#453650",7);
    drawEditorSignMark(ctx,{signWarning:icon.mark==="!"},24,25,32,"#fff0bd");
  }else if(icon.type){
    const object={...editorObjectDefaults(icon),...icon,x:6,y:6,w:36,h:36};
    if(icon.type==="block")drawEditorDestructible(ctx,object,[],null,0);
    else drawEditorProp(ctx,object,null,0,"factory",true);
  }else{
    const {box,glow,path}=propBrush(ctx);
    glow(24,25,22,"#ffe4a980");box(4,17,40,9,"#625d7b",3);
    box(8,19,32,5,"#fff1c5",2);
    for(const x of [13,24,35])path([[x,29],[x,35]],"#ffda89",2);
  }
  return canvas;
}

function editorSignControl(key,platform,controls){
  const binding=editorSignControls[key],mobile=platform==="mobile";
  const badge=document.createElement(mobile?"span":"kbd");
  badge.className="sign-control";
  badge.title=binding.label;
  if(!mobile){
    badge.textContent=binding.key;
    badge.setAttribute("aria-label",binding.label+" · "+binding.key);
    return badge;
  }
  badge.setAttribute("role","img");
  badge.setAttribute("aria-label",binding.label);
  const selector=binding.button?`[data-key="${binding.button}"],[data-ed-key="${binding.button}"]`:binding.selector;
  const source=selector&&controls?.querySelector(selector);
  const svg=source?.querySelector("svg")?.cloneNode(true);
  if(svg){
    if(binding.variant){
      for(const shape of svg.querySelectorAll(".anchor-pin,.anchor-call"))
        if(!shape.matches(binding.variant))shape.remove();
    }
    svg.setAttribute("aria-hidden","true");
    badge.append(svg);
  }else badge.textContent=binding.button&&source?.textContent.trim()||binding.symbol;
  return badge;
}

function renderEditorSign(target,message,{platform="desktop",controls=null}={}){
  target.replaceChildren(...editorSignParts(message).map(part=>{
    if(part.icon)return editorSignIcon(part.icon);
    if(part.control)return editorSignControl(part.control,platform,controls);
    return document.createTextNode(part.text);
  }));
}

const currentSignMessages=new WeakMap();
function updateEditorSignCard(target,runtime,{platform="desktop",controls=null}={}){
  const available=runtime&&!runtime.won&&!runtime.lost&&!runtime.elementDeath;
  const temperatureCue=runtime?.cameraResult?.temperature&&runtime.time<runtime.cameraResult.start+runtime.cameraResult.duration;
  const pickup=available&&!temperatureCue?runtime.pickupCards?.[0]:null;
  const candidate=available&&!temperatureCue?runtime.activeHint:null;
  const hint=candidate&&runtime.elementOpacity(candidate,editorGroupOpacities(runtime.level))>0?candidate:null;
  const message=pickup?pickup.message:hint?editorSignText(hint):"";
  const current=currentSignMessages.get(target);
  if(current?.message!==message||current?.platform!==platform||current?.pickup!==pickup){
    target.classList.toggle("level-pickup-card",Boolean(pickup));
    if(pickup){
      const title=document.createElement("strong");
      title.textContent="Sebráno: "+pickup.title;
      const close=document.createElement("button");
      close.type="button";close.textContent="×";close.setAttribute("aria-label","Zavřít informace o předmětu");
      close.onclick=()=>{
        if(runtime.pickupCards[0]===pickup)runtime.pickupCards.shift();
        updateEditorSignCard(target,runtime,{platform,controls});
        target.querySelector("button")?.focus({preventScroll:true});
        if(!runtime.pickupCards.length)target.parentElement?.querySelector("canvas")?.focus({preventScroll:true});
      };
      const body=document.createElement("div");
      body.className="level-pickup-message";
      body.hidden=!message.trim();
      renderEditorSign(body,message,{platform,controls});
      target.replaceChildren(title,close,body);
    }else renderEditorSign(target,message,{platform,controls});
    currentSignMessages.set(target,{message,platform,pickup});
  }
  target.hidden=!pickup&&!message.trim();
}
