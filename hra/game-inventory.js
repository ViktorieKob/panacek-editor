"use strict";

const gameCollectionTypes=new Set(["collectible","star","moon","shard","gear","diamond"]);

function gameInventory(run){
  const gear=new Map(),collectibles=new Map();
  for(const object of run.level.objects){
    if(!object.enabled||!editorCollectors.has(object.type)||!run.collected.has(object.id))continue;
    const collection=gameCollectionTypes.has(object.type);
    if(!collection&&run.spentPower.has(object.id))continue;
    const groups=collection?collectibles:gear;
    const key=collection?JSON.stringify([ratingItemKey(object),object.toolArt||""]):object.workshop&&(editorTools.has(object.type)||["matches","lighter"].includes(object.type))?"workshop:"+object.id:JSON.stringify([
      object.type,object.name||"",object.toolArt||"",object.propMaterial||"",object.cableColor||"",object.cableLength,object.unlimitedCable,object.hoseLength
    ]);
    const entry=groups.get(key)||{object,count:0};
    if(object.type==="matches")entry.matches=(entry.matches??0)+run.matchRemaining(object);
    entry.count++;
    groups.set(key,entry);
  }
  return {gear:[...gear.values()],collectibles:[...collectibles.values()]};
}

function gameItemIcon(object,setting){
  const icon=document.createElement("canvas");
  icon.width=icon.height=64;
  icon.setAttribute("aria-hidden","true");
  const scale=53/Math.max(object.w,object.h),w=object.w*scale,h=object.h*scale;
  const ctx=icon.getContext("2d");
  const paint=()=>{
    ctx.clearRect(0,0,64,64);
    drawEditorProp(ctx,{...object,x:(64-w)/2,y:(64-h)/2,w,h,angle:0,flipX:false,flipY:false},null,0,setting,true);
  };
  paint();
  const pictures=new Set((object.workshop?.parts??[]).flatMap(layer=>layer.image?[workshopImage(layer.image)]:[]));
  if(object.toolArt&&typeof toolImage==="function")pictures.add(toolImage(object));
  for(const image of pictures)if(image&&!image.complete)image.addEventListener("load",()=>{if(icon.isConnected)paint();},{once:true});
  return icon;
}

function renderGamePocket(button,items,setting){
  const slots=button.querySelector(".pocket-slots");
  const maxVisible=4;
  slots.replaceChildren();
  slots.hidden=items.length===0;
  let total=0;
  for(const item of items)total+=item.count;
  button.setAttribute("aria-label",button.title+" · "+total);
  for(const {object,count,matches} of items.slice(0,maxVisible)){
    const slot=document.createElement("span");
    slot.className="pocket-item";
    slot.append(gameItemIcon(object,setting));
    if(matches!==undefined||count>1){
      const amount=document.createElement("b");
      amount.textContent=matches??count;
      slot.append(amount);
    }
    slots.append(slot);
  }
  if(items.length>maxVisible){
    const more=document.createElement("span");
    more.className="pocket-more";
    more.textContent="+"+(items.length-maxVisible);
    slots.append(more);
  }
}

function renderGameInventory(list,items,setting,onThrow){
  list.replaceChildren();
  for(const {object,count,matches} of items){
    const row=document.createElement("li"),label=document.createElement("span");
    const typeLabel=editorCatalog.find(item=>item.type===object.type&&item.rewardKind===object.rewardKind)?.label||object.type;
    label.textContent=gameCollectionTypes.has(object.type)&&object.type!=="collectible"?typeLabel:object.name||typeLabel;
    if(object.workshop&&!gameCollectionTypes.has(object.type)){
      const role=editorToolNames[object.type]||({matches:"Sirky",lighter:"Zapalovač"})[object.type];
      if(role){const detail=document.createElement("small");detail.textContent="Chování: "+role;label.append(detail);}
    }
    if(object.type==="cable"||object.type==="waterHose"){
      const detail=document.createElement("small");
      detail.textContent=object.type==="cable"?
        editorCableColor(object.cableColor)[1]+" · "+wireLength(object):object.hoseLength+" px";
      label.append(detail);
    }
    const quantity=document.createElement("b");
    quantity.textContent=matches===undefined?"×"+count:matches+" ks";
    row.append(gameItemIcon(object,setting),label,quantity);
    if(object.type==="throwStone"){
      const button=document.createElement("button");
      button.type="button";button.textContent="Hodit";button.title="Hodit kamínek (F)";
      button.onclick=onThrow;
      row.append(button);
    }
    list.append(row);
  }
}
