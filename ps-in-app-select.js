/* Panáček a stín: mobile-native select replacement. Keep data/form/React source
 * selects intact. The transparent sibling trigger prevents OS pickers; HTML
 * modal options are rendered in the same logical orientation as the control. */
(()=>{
"use strict";
if(window.PSInAppSelect)return;
const mobile=matchMedia("(any-pointer: coarse), (max-width: 600px), (max-height: 520px) and (max-width: 1000px)");
const entries=new Map();let frame=0,active=null,dialog,watch;
const rect=e=>e.getBoundingClientRect();
const set=(el,key,value)=>{if(el.style[key]!==value)el.style[key]=value};
function rotated(el){
 for(let e=el;e&&e!==document.documentElement;e=e.parentElement){
  const t=getComputedStyle(e).transform;
  if(t!=="none"){try{const m=new DOMMatrixReadOnly(t);if(Math.abs(m.b)>.65&&Math.abs(m.a)<.5)return true}catch{}}
 }
 return false
}
function name(s){return s.getAttribute("aria-label")||s.getAttribute("title")||[...s.labels||[]].map(l=>[...l.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join(" ").trim()).filter(Boolean).join(" ")||"Výběr možnosti"}
function restore(s,e){
 e.button.remove();s.removeAttribute("data-ps-select-source");
 if(e.tab==null)s.removeAttribute("tabindex");else s.setAttribute("tabindex",e.tab);
 if(e.aria==null)s.removeAttribute("aria-hidden");else s.setAttribute("aria-hidden",e.aria);
 watch?.unobserve(s);entries.delete(s);
}
function schedule(){if(!frame)frame=requestAnimationFrame(sync)}
function sync(){
 frame=0;
 for(const [s,e] of entries)if(!s.isConnected||!mobile.matches)restore(s,e);
 if(!mobile.matches){close();return}
 for(const s of document.querySelectorAll("select")){
  if(!s.isConnected||s.closest(".ps-select-dialog"))continue;
  const r=rect(s),shown=s.getClientRects().length&&r.width>0&&r.height>0&&getComputedStyle(s).visibility!=="hidden";
  let e=entries.get(s);
  if(!shown){if(e)e.button.hidden=true;continue}
  if(!e){
   const b=document.createElement("button");b.type="button";b.className="ps-select-trigger";
   b.setAttribute("aria-haspopup","dialog");b.setAttribute("aria-expanded","false");
   e={button:b,tab:s.getAttribute("tabindex"),aria:s.getAttribute("aria-hidden")};entries.set(s,e);
   b.addEventListener("click",ev=>{ev.preventDefault();ev.stopPropagation();open(s)});
   s.before(b);watch?.observe(s)
  }
  const b=e.button;
  if(b.parentElement!==s.parentElement||b.nextElementSibling!==s)s.before(b);
  if(s.getAttribute("data-ps-select-source")!=="1")s.setAttribute("data-ps-select-source","1");
  if(s.getAttribute("tabindex")!=="-1")s.setAttribute("tabindex","-1");
  if(s.getAttribute("aria-hidden")!=="true")s.setAttribute("aria-hidden","true");
  b.hidden=false;b.disabled=s.matches(":disabled");
  const label=name(s)+": "+([...s.selectedOptions].map(o=>o.label).join(", ")||"Nevybráno");
  if(b.getAttribute("aria-label")!==label)b.setAttribute("aria-label",label);
  // Same parent and same positioned ancestor: original select maintains
  // its place in layout, including nested scrolling and transformed panels.
  if(b.offsetParent===s.offsetParent){
   set(b,"left",s.offsetLeft+"px");set(b,"top",s.offsetTop+"px");
   set(b,"width",s.offsetWidth+"px");set(b,"height",s.offsetHeight+"px");
  }else{
   // Rare positioned/sticky selects: calculate delta in the original axes.
   set(b,"width",s.offsetWidth+"px");set(b,"height",s.offsetHeight+"px");
   const q=rect(b),turn=rotated(s);const left=parseFloat(b.style.left)||0,top=parseFloat(b.style.top)||0;
   set(b,"left",(left+(turn?r.top-q.top:r.left-q.left))+"px");
   set(b,"top",(top+(turn?q.right-r.right:r.top-q.top))+"px");
  }
 }
 if(active&&(!active.isConnected||active.disabled||!active.getClientRects().length))close()
}
function close(){
 if(!active)return;const s=active;active=null;
 const b=entries.get(s)?.button;b?.setAttribute("aria-expanded","false");
 if(dialog?.open)dialog.close();dialog?.remove();dialog=null;
 if(b?.isConnected&&!b.hidden&&!b.disabled)b.focus({preventScroll:true})
}
function open(s){
 if(!mobile.matches||s.matches(":disabled")||!s.isConnected)return;
 if(active===s){close();return}if(active)close();
 active=s;
 const d=document.createElement("dialog");d.className="ps-select-dialog";d.dataset.rotated=String(rotated(s));
 const w=d.dataset.rotated==="true"?innerHeight:innerWidth,h=d.dataset.rotated==="true"?innerWidth:innerHeight;
 d.style.setProperty("--ps-select-w",Math.max(120,Math.min(520,w-28))+"px");
 d.style.setProperty("--ps-select-h",Math.max(100,h-28)+"px");
 d.setAttribute("aria-label",name(s));dialog=d;
 const head=document.createElement("header");const title=document.createElement("strong");title.textContent=name(s);
 const finish=document.createElement("button");finish.type="button";finish.className="ps-select-close";finish.textContent="×";finish.setAttribute("aria-label","Zavřít výběr");finish.addEventListener("click",close);head.append(title,finish);d.append(head);
 let search;
 if(s.options.length>12){search=document.createElement("input");search.type="search";search.placeholder="Hledat možnost…";search.setAttribute("aria-label","Hledat možnost");d.append(search)}
 const list=document.createElement("div");list.className="ps-select-options";list.setAttribute("role","listbox");list.setAttribute("aria-label",name(s));if(s.multiple)list.setAttribute("aria-multiselectable","true");
 const render=()=>{
  const filter=(search?.value||"").trim().toLocaleLowerCase("cs");list.replaceChildren();let group=null;
  for(const [index,o] of [...s.options].entries()){
   if(o.hidden||o.parentElement.hidden||filter&&!o.label.toLocaleLowerCase("cs").includes(filter))continue;
   const g=o.parentElement.tagName==="OPTGROUP"?o.parentElement:null;
   if(g&&g!==group){const label=document.createElement("div");label.className="ps-select-group";label.textContent=g.label;list.append(label)}group=g;
   const b=document.createElement("button");b.type="button";b.className="ps-select-option";b.setAttribute("role","option");b.setAttribute("aria-selected",String(o.selected));b.disabled=o.disabled||!!g?.disabled;
   const mark=document.createElement("span");mark.textContent=o.selected?"✓":"";mark.setAttribute("aria-hidden","true");
   const label=document.createElement("span");label.textContent=o.label;b.append(mark,label);
   b.addEventListener("click",()=>{
    if(!s.isConnected||s.matches(":disabled")||s.options[index]!==o||o.disabled||g?.disabled)return;
    const previous=s.selectedIndex,was=o.selected;
    if(s.multiple)o.selected=!was;else s.selectedIndex=index;
    if(s.multiple||previous!==index){s.dispatchEvent(new Event("input",{bubbles:true}));s.dispatchEvent(new Event("change",{bubbles:true}))}
    if(s.multiple)render();else close();schedule()
   });list.append(b)
  }
  if(!list.querySelector("button")){const p=document.createElement("p");p.textContent="Žádná možnost";list.append(p)}
 };
 render();search?.addEventListener("input",render);d.append(list);
 d.addEventListener("cancel",e=>{e.preventDefault();close()});
 d.addEventListener("click",e=>{if(e.target===d){const r=rect(d);if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}});
 d.addEventListener("keydown",e=>{const a=[...list.querySelectorAll("button:not(:disabled)")];const i=a.indexOf(document.activeElement);if(["ArrowDown","ArrowUp","Home","End"].includes(e.key)&&i>=0){e.preventDefault();a[e.key==="Home"?0:e.key==="End"?a.length-1:Math.max(0,Math.min(a.length-1,i+(e.key==="ArrowDown"?1:-1)))]?.focus()}});
 document.body.append(d);
 entries.get(s)?.button.setAttribute("aria-expanded","true");
 d.showModal();finish.focus({preventScroll:true});list.querySelector('[aria-selected="true"]')?.scrollIntoView({block:"nearest"});
}
function start(){
 watch=new ResizeObserver(schedule);
 const observer=new MutationObserver(records=>{if(records.some(r=>!r.target.closest?.(".ps-select-dialog,.ps-select-trigger")&&!(r.type==="attributes"&&["data-ps-select-source","tabindex","aria-hidden"].includes(r.attributeName))))schedule()});
 observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["class","style","hidden","disabled","selected","value","open","aria-label","tabindex"]});
 // A label can also forward activation to the original native control.
 document.addEventListener("click",ev=>{
  if(!mobile.matches)return;
  const t=ev.target;
  // The editor already owns a picker for these hidden controls. A tap can
  // land on the nested value span, while a label tap targets the control.
  if(t.closest?.(".editor-v2 .game-picker-trigger,.ps-select-trigger,button,input,textarea,a"))return;
  const s=t instanceof HTMLSelectElement?t:t.closest?.("label")?.control;
  if(!(s instanceof HTMLSelectElement)||s.matches(":disabled"))return;
  ev.preventDefault();ev.stopImmediatePropagation();
  if(s.matches(".editor-v2 .game-picker-native")&&s.nextElementSibling?.matches(".game-picker-trigger")){
   s.nextElementSibling.click();
   return;
  }
  open(s);
 },true);
 document.addEventListener("keydown",ev=>{if(mobile.matches&&ev.target instanceof HTMLSelectElement&&[" ","Enter","ArrowDown","ArrowUp","F4"].includes(ev.key)){ev.preventDefault();ev.stopImmediatePropagation();open(ev.target)}},true);
 document.addEventListener("change",schedule,true);document.addEventListener("input",schedule,true);document.addEventListener("scroll",schedule,true);
 window.addEventListener("resize",()=>{close();schedule()});window.addEventListener("pageshow",schedule);mobile.addEventListener?.("change",schedule);schedule()
}
window.PSInAppSelect={version:1};if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});else start();
})();
