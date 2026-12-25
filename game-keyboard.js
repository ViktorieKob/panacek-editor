"use strict";

{
  const selector='textarea,input:not([type]),input:is([type="text"],[type="search"],[type="email"],[type="password"],[type="url"],[type="tel"],[type="number"])';
  const touch=matchMedia("(any-pointer: coarse)");
  if(document.querySelector("#prototyp,#shell"))document.body.classList.add("game-keyboard-landscape");
  const dialog=document.createElement("dialog");
  dialog.className="game-keyboard";
  dialog.setAttribute("aria-labelledby","game-keyboard-title");
  dialog.innerHTML=`
    <div class="game-keyboard-panel">
      <header><span id="game-keyboard-title"></span><button type="button" data-keyboard-cancel>Zrušit</button><button type="button" data-keyboard-done autofocus>Hotovo</button></header>
      <textarea rows="1" readonly inputmode="none" aria-labelledby="game-keyboard-title" spellcheck="false"></textarea>
      <div class="game-keyboard-keys"></div>
      <div class="game-keyboard-error" role="status" hidden></div>
    </div>`;
  document.body.append(dialog);
  const title=dialog.querySelector("header span"), display=dialog.querySelector("textarea");
  const keys=dialog.querySelector(".game-keyboard-keys"),error=dialog.querySelector(".game-keyboard-error");
  let active;
  const previousModes=new WeakMap();

  function suppressNative(field){
    if(!field||dialog.contains(field))return;
    if(touch.matches){
      if(!previousModes.has(field))previousModes.set(field,field.getAttribute("inputmode"));
      if(field.inputMode!=="none")field.inputMode="none";
    }else if(previousModes.has(field)){
      const mode=previousModes.get(field);
      if(mode===null)field.removeAttribute("inputmode");
      else field.setAttribute("inputmode",mode);
      previousModes.delete(field);
    }
  }
  function scan(node){
    if(node.nodeType!==1||dialog.contains(node))return;
    if(node.matches(selector))suppressNative(node);
    for(const field of node.querySelectorAll(selector))suppressNative(field);
  }
  scan(document.body);
  new MutationObserver(changes=>{
    for(const change of changes){
      if(change.type==="attributes")scan(change.target);
      else for(const added of change.addedNodes)scan(added);
    }
  }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["type"]});
  touch.addEventListener("change",()=>{if(!touch.matches&&active)finish(false);scan(document.body);});

  const editable=target=>{
    const field=target?.closest?.(selector);
    return touch.matches&&field&&!dialog.contains(field)&&!field.readOnly&&!field.matches(":disabled")?field:null;
  };
  document.addEventListener("focusin",event=>suppressNative(event.target.matches?.(selector)?event.target:null),true);
  document.addEventListener("pointerdown",event=>{
    const field=editable(event.target);
    if(!field)return;
    suppressNative(field);
    if(event.pointerType!=="mouse")event.preventDefault();
  },true);
  document.addEventListener("click",event=>{
    const field=editable(event.target)??editable(event.target.closest?.("label")?.control);
    if(!field)return;
    event.preventDefault();
    event.stopPropagation();
    open(field);
  },true);

  function open(field){
    if(active)return;
    suppressNative(field);
    const value=field.value,type=field.type;
    active={field,value,original:value,type,numeric:type==="number"||type==="tel",multiline:field.tagName==="TEXTAREA",
      symbols:false,shift:false,search:type==="search"};
    title.textContent=field.getAttribute("aria-label")||field.labels?.[0]?.textContent.trim()||field.placeholder||"Zadání";
    display.rows=active.multiline?2:1;
    error.hidden=true;
    paintValue(field.selectionStart??value.length,field.selectionEnd??value.length);
    paintKeys();
    dialog.showModal();
  }
  function paintValue(start,end=start){
    display.value=active.type==="password"?"•".repeat(active.value.length):active.value;
    display.setSelectionRange(start,end);
    display.scrollTop=display.scrollHeight;
  }
  function write(value,start){
    if(active.field.maxLength>=0&&value.length>active.field.maxLength)return;
    active.value=value;
    error.hidden=true;
    paintValue(start);
    if(active.search&&active.field.value!==value){
      active.field.value=value;
      active.field.dispatchEvent(new Event("input",{bubbles:true}));
    }
  }
  function press(key){
    const {value,numeric,multiline}=active;
    let {selectionStart:start,selectionEnd:end}=display;
    if(key==="⇧"){active.shift=!active.shift;paintKeys();return;}
    if(key==="123"||key==="ABC"){active.symbols=!active.symbols;paintKeys();return;}
    if(key==="←"||key==="→"){
      const next=start===end?Math.max(0,Math.min(value.length,start+(key==="←"?-1:1))):key==="←"?start:end;
      paintValue(next);
      return;
    }
    if(key==="⌫"){
      if(start===end&&start>0)start-=Array.from(value.slice(0,start)).at(-1).length;
      write(value.slice(0,start)+value.slice(end),start);
      return;
    }
    if(key==="↵"&&!multiline){finish(true);return;}
    const char=key==="↵"?"\n":key==="Mezera"?" ":key;
    if(numeric&&active.type==="number"&&!/^[0-9.,+-]$/.test(char))return;
    write(value.slice(0,start)+char+value.slice(end),start+char.length);
    if(active.shift){active.shift=false;paintKeys();}
  }
  function paintKeys(){
    const special={"⇧":"Velká písmena","⌫":"Smazat","↵":"Nový řádek","←":"Kurzor doleva","→":"Kurzor doprava"};
    const alpha=["ěščřžýáíéůúďťňó","qwertzuiop","asdfghjkl","yxcvbnm"].map(row=>Array.from(active.shift?row.toLocaleUpperCase("cs"):row));
    alpha[1].push("⌫");alpha[3].unshift("⇧");alpha[3].push("@",".");
    const rows=active.numeric?[["1","2","3","-"],["4","5","6","."],["7","8","9",","],["+","0","←","→","⌫"]]:
      [...(active.symbols?["1234567890","@#$%&+-=_/","!?.,:;()[]",'<>*~^|"\\'].map(row=>Array.from(row)):alpha),
        [active.symbols?"ABC":"123","←","Mezera","→",active.symbols?"⌫":"↵",...(active.symbols&&active.multiline?["↵"]:[])]];
    keys.replaceChildren(...rows.map((row,index)=>{
      const line=document.createElement("div");
      if(!active.numeric&&!active.symbols&&index===0)line.className="game-keyboard-accents";
      for(const key of row){
        const button=document.createElement("button");
        button.type="button";button.textContent=key;
        if(special[key])button.setAttribute("aria-label",special[key]);
        if(key==="⇧")button.setAttribute("aria-pressed",String(active.shift));
        if(key==="Mezera")button.className="game-keyboard-space";
        button.addEventListener("click",()=>press(key));
        line.append(button);
      }
      return line;
    }));
  }
  function finish(save){
    if(!active)return;
    const {field,original,search}=active;
    const start=display.selectionStart,end=display.selectionEnd;
    const number=field.type==="number";
    const draft=number?active.value.replace(",","."):active.value;
    if(save&&number&&draft!==""&&(!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(draft)||!Number.isFinite(Number(draft)))){
      error.textContent="Zadej platné číslo.";error.hidden=false;return;
    }
    const value=number&&draft!==""?String(Number(draft)):draft;
    active=null;
    display.value="";
    dialog.close();
    if(!field.isConnected)return;
    if(save){
      const changed=original!==value;
      if(field.value!==value){
        field.value=value;
        field.dispatchEvent(new Event("input",{bubbles:true}));
      }
      if(field.selectionStart!==null)field.setSelectionRange?.(start,end);
      if(changed)field.dispatchEvent(new Event("change",{bubbles:true}));
    }else if(search&&field.value!==original){
      field.value=original;
      field.dispatchEvent(new Event("input",{bubbles:true}));
    }
  }
  dialog.querySelector("[data-keyboard-cancel]").onclick=()=>finish(false);
  dialog.querySelector("[data-keyboard-done]").onclick=()=>finish(true);
  dialog.addEventListener("pointerdown",event=>{
    if(event.target.closest(".game-keyboard-keys button"))event.preventDefault();
  });
  dialog.addEventListener("click",event=>{if(event.target===dialog)finish(true);});
  dialog.addEventListener("cancel",event=>{event.preventDefault();finish(false);});
  window.addEventListener("keydown",event=>{
    if(!active){
      const field=editable(event.target);
      if(field&&event.key==="Enter"&&!event.ctrlKey&&!event.metaKey){
        event.preventDefault();event.stopImmediatePropagation();open(field);
      }
      return;
    }
    if(event.key==="Tab"||event.metaKey||event.ctrlKey||event.altKey)return;
    if(event.target instanceof HTMLButtonElement&&[" ","Enter"].includes(event.key))return;
    const mapping={Backspace:"⌫",ArrowLeft:"←",ArrowRight:"→",Enter:"↵"};
    const key=mapping[event.key]??(event.key.length===1?event.key:null);
    if(!key&&event.key!=="Escape")return;
    event.preventDefault();event.stopImmediatePropagation();
    if(event.key==="Escape")finish(false);
    else press(key);
  },true);
}
