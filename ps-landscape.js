/* Panáček a stín — logical landscape viewport, same orientation convention as editor. */
(()=>{
 "use strict";
 const html=document.documentElement;
 const phone=matchMedia('(any-pointer: coarse), (max-width: 600px), (max-height: 520px) and (max-width: 1000px)');
 const portrait=matchMedia('(orientation: portrait)');
 function update(){
   const mobile=phone.matches;
   const rotated=mobile&&portrait.matches;
   const width=window.innerWidth,height=window.innerHeight;
   html.classList.toggle('ps-phone',mobile);
   html.classList.toggle('ps-rotated',rotated);
   // Measure the actual viewport, not screen pixels or device orientation.
   html.style.setProperty('--ps-physical-width',width+'px');
   html.style.setProperty('--ps-app-width',(rotated?height:width)+'px');
   html.style.setProperty('--ps-app-height',(rotated?width:height)+'px');
 }
 function listen(m){if(m.addEventListener)m.addEventListener('change',update);else m.addListener(update)}
 listen(phone);listen(portrait);window.addEventListener('resize',update);window.addEventListener('pageshow',update);update();
 function point(x,y,rect){
   return html.classList.contains('ps-rotated')?{x:y-rect.top,y:rect.right-x}:{x:x-rect.left,y:y-rect.top};
 }
 window.PSLandscape={point,rotated:()=>html.classList.contains('ps-rotated'),width:()=>html.classList.contains('ps-rotated')?window.innerHeight:window.innerWidth,height:()=>html.classList.contains('ps-rotated')?window.innerWidth:window.innerHeight};
})();
