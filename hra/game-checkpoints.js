"use strict";

const checkpointFields=[
  "time","deaths","spawn","actors","controlled","switchedAt","shadowAnchored",
  "states","signals","history","echo","events","eventIndex","tools","collected","spentPower",
  "action","cable","surface","shot","throwImpact","enemyShots","burns","breath","breathLimit","protectedUntil"
];
const checkpointKey=id=>"stiny-checkpoint-v1:"+id;

function encodeGameCheckpoint(snapshot,run){
  if(!snapshot?.id||!Number.isInteger(snapshot.revision)||!run.checkpointId||run.won||run.lost||run.elementDeath)return null;
  try{
    const fields=Object.fromEntries(checkpointFields.map(key=>[key,run[key]]));
    const companion={shadow:run.level.shadow,shadowFollow:run.level.shadowFollow,companionMode:run.level.companionMode,returnAfter:run.level.returnAfter};
    const save={id:snapshot.id,revision:snapshot.revision,checkpointId:run.checkpointId,fields,companion};
    return JSON.stringify(save,(_key,value)=>{
      if(value instanceof Map)return {checkpointMap:[...value]};
      if(value instanceof Set)return {checkpointSet:[...value]};
      if(typeof value==="number"&&!Number.isFinite(value))return {checkpointNumber:String(value)};
      return value;
    });
  }catch{return null;}
}

function cacheGameCheckpoint(storage,snapshot,value){
  try{storage.setItem(checkpointKey(snapshot.id),value);}catch{}
}

function readGameCheckpoint(storage,snapshot){
  try{return storage.getItem(checkpointKey(snapshot.id));}catch{return null;}
}

function restoreGameCheckpoint(checkpoint,snapshot,run){
  try{
    const save=JSON.parse(checkpoint,(_key,value)=>{
      if(value?.checkpointMap)return new Map(value.checkpointMap);
      if(value?.checkpointSet)return new Set(value.checkpointSet);
      if(value?.checkpointNumber)return Number(value.checkpointNumber);
      return value;
    });
    if(!save||save.id!==undefined&&save.id!==snapshot.id||save.revision!==snapshot.revision||!run.level.objects.some(o=>o.id===save.checkpointId&&o.type==="checkpoint"&&o.enabled))return false;
    const {fields}=save;
    if(!(fields.states instanceof Map)||!(fields.signals instanceof Map)||!(fields.collected instanceof Set)||
       !(fields.tools instanceof Set)||!(fields.spentPower instanceof Set)||
       !Number.isFinite(fields.time)||!Number.isInteger(fields.deaths)||fields.deaths<0||fields.deaths>=editorLifeCount||
       ![0,1].includes(fields.controlled)||fields.actors?.length!==2||
       !fields.actors.every(actor=>Number.isFinite(actor?.x)&&Number.isFinite(actor?.y))||
       ![...run.states.keys()].every(id=>fields.states.has(id)))return false;
    for(const key of checkpointFields)if(Object.hasOwn(fields,key))run[key]=fields[key];
    for(const key of ["shadow","shadowFollow","companionMode","returnAfter"]){
      if(Object.hasOwn(save.companion??{},key))run.level[key]=save.companion[key];
    }
    for(const o of run.level.objects)if(run.states.get(o.id)?.stepCollapsed)o.enabled=false;
    run.enemies=run.enemies.filter(o=>o.enabled);
    run.actor=run.actors[run.controlled];
    run.checkpointId=save.checkpointId;
    return true;
  }catch{return false;}
}

function clearGameCheckpoint(storage,snapshot){
  try{if(snapshot?.id)storage.removeItem(checkpointKey(snapshot.id));}catch{}
}
