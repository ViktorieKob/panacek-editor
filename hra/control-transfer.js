"use strict";

const stinyTouchKeys=["left","right","up","down","slide","switch","anchor","climb","use","dropHose","wand","throw"];

function sanitizeStinyTouchPreferences(value){
  const layout={};
  for(const key of stinyTouchKeys){
    const original=value?.layout?.[key];
    if(!original||typeof original!=="object")continue;
    const entry={};
    if(Number.isFinite(original.x)&&Number.isFinite(original.y)){
      entry.x=Math.max(0,Math.min(1,original.x));
      entry.y=Math.max(0,Math.min(1,original.y));
    }
    if(Number.isFinite(original.size))entry.size=Math.max(40,Math.min(90,original.size));
    layout[key]=entry;
  }
  return {layout,availableOnly:value?.availableOnly===true};
}
