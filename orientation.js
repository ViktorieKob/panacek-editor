"use strict";

// CSS rotation works without the user gesture required by screen.orientation.lock.
const portraitViewport=matchMedia('(orientation: portrait)');
const phoneViewport=matchMedia('(any-pointer: coarse), (max-width: 600px), (max-height: 520px) and (max-width: 1000px)');
const mobileApp=document.querySelector('#prototyp');
const textTarget=target=>target?.closest('input:not([type]),input[type="text"],input[type="search"],input[type="number"],textarea,[contenteditable="true"]');

function updateMobileLandscape(){
  const mobile=phoneViewport.matches;
  const rotated=mobile&&portraitViewport.matches;
  const width=window.innerWidth,height=window.innerHeight,style=document.documentElement.style;
  document.body.classList.toggle('mobile-ui',mobile);
  document.body.classList.toggle('mobile-landscape',rotated);
  document.body.classList.remove('rotate-game');
  style.setProperty('--physical-width',width+'px');
  style.setProperty('--app-width',(rotated?height:width)+'px');
  style.setProperty('--app-height',(rotated?width:height)+'px');
}
portraitViewport.addEventListener('change',updateMobileLandscape);
phoneViewport.addEventListener('change',updateMobileLandscape);
window.addEventListener('resize',updateMobileLandscape);
updateMobileLandscape();
function editorScreenPoint(event){return document.body.classList.contains('mobile-landscape')?{x:event.clientY,y:-event.clientX}:{x:event.clientX,y:event.clientY};}

// Safari can deliver native gesture events independently of pointer events.
for(const name of ['gesturestart','gesturechange','gestureend']){
  mobileApp.addEventListener(name,event=>{
    if(phoneViewport.matches)event.preventDefault();
  },{passive:false});
}
mobileApp.addEventListener('touchmove',event=>{
  if(!phoneViewport.matches)return;
  const playing=mobileApp.querySelector('.ed-playing');
  const scrollPanel=event.target.closest('.ed-palette,.ed-inspector,.ed-library');
  const mapTouch=event.target.id==='editor-canvas';
  if(event.touches.length>1||mapTouch||(playing?.contains(event.target)&&!scrollPanel))event.preventDefault();
},{passive:false});


// Keep long presses on the playfield and its controls from selecting the app UI.
for(const eventName of ['selectstart','contextmenu','dragstart']){
  mobileApp.addEventListener(eventName,event=>{
    if(phoneViewport.matches&&!textTarget(event.target))event.preventDefault();
  },true);
}
mobileApp.addEventListener('pointerdown',event=>{
  if(phoneViewport.matches&&!textTarget(event.target)){
    const selection=window.getSelection();
    if(selection&&!selection.isCollapsed&&mobileApp.contains(selection.anchorNode))selection.removeAllRanges();
  }
},true);
