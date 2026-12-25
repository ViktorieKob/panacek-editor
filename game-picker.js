"use strict";

{
  const root=document.querySelector("#prototyp,#shell");
  const selector='select:not([multiple]),input[type="color"]';
  const controls=new WeakMap();
  const element=(tag,name,text)=>{
    const node=document.createElement(tag);
    if(name)node.className=name;
    if(text)node.textContent=text;
    if(tag==="button")node.type="button";
    return node;
  };
  const backdrop=element("div","game-picker-backdrop");
  backdrop.hidden=true;
  const panel=element("div","game-picker-panel");
  panel.setAttribute("role","dialog");
  panel.setAttribute("aria-modal","true");
  panel.setAttribute("aria-labelledby","game-picker-title");
  const header=element("header","game-picker-header");
  const title=element("h2");title.id="game-picker-title";
  const dismiss=element("button",null,"×");
  dismiss.setAttribute("aria-label","Zavřít výběr");
  header.append(title,dismiss);
  const content=element("div","game-picker-content");
  panel.append(header,content);backdrop.append(panel);root.append(backdrop);
  let current;

  function close(){
    if(!current)return;
    const {trigger,control}=current;
    if(control.type==="color")control.dispatchEvent(new CustomEvent("game-color-preview",{detail:null}));
    current=null;backdrop.hidden=true;content.replaceChildren();
    if(trigger.isConnected)trigger.focus({preventScroll:true});
  }
  dismiss.onclick=close;
  backdrop.onclick=event=>{if(event.target===backdrop)close();};
  backdrop.addEventListener("keydown",event=>{
    if(event.key==="Escape"){event.preventDefault();event.stopPropagation();close();return;}
    if(event.key!=="Tab")return;
    const items=[...panel.querySelectorAll("button:not(:disabled),input:not(:disabled)")];
    const first=items[0],last=items.at(-1);
    if(event.shiftKey&&document.activeElement===first||!event.shiftKey&&document.activeElement===last){
      event.preventDefault();(event.shiftKey?last:first)?.focus();
    }
  });
  function commit(control,value){
    const different=control.value!==value;
    close();
    if(!different)return;
    control.value=value;
    control.dispatchEvent(new Event("input",{bubbles:true}));
    control.dispatchEvent(new Event("change",{bubbles:true}));
  }
  function showOptions(control){
    let selected;
    for(const option of control.options){
      if(option.hidden||option.parentElement.hidden)continue;
      const button=element("button",null,option.label||option.textContent);
      button.disabled=option.disabled||option.parentElement.disabled&&option.parentElement!==control;
      button.setAttribute("aria-pressed",String(option.selected));
      button.onclick=()=>commit(control,option.value);
      if(option.selected&&!button.disabled)selected=button;
      content.append(button);
    }
    (selected||content.querySelector("button:not(:disabled)")||dismiss).focus();
  }
  function showColor(control){
    let draft=control.value;
    const preview=element("output","game-picker-swatch");
    const swatches=element("div","game-picker-palette");
    const sliders=[];
    const values=()=>[1,3,5].map(i=>parseInt(draft.slice(i,i+2),16));
    function paint(){
      control.dispatchEvent(new CustomEvent("game-color-preview",{detail:draft}));
      preview.textContent=draft.toUpperCase();
      preview.style.setProperty("--swatch",draft);
      values().forEach((value,i)=>sliders[i].value=value);
    }
    for(const color of ["#ffffff","#ded4e8","#9999a8","#222332","#e3aa75","#f4cd5c","#da667a","#ac79d1","#625cb8","#61aee5","#64d5c6","#77b56f"]){
      const choice=element("button");
      choice.style.backgroundColor=color;
      choice.setAttribute("aria-label",color.toUpperCase());
      choice.onclick=()=>{draft=color;paint();};swatches.append(choice);
    }
    content.append(preview,swatches);
    for(const [i,name] of ["Červená","Zelená","Modrá"].entries()){
      const label=element("label","game-picker-channel",name),slider=element("input");
      slider.type="range";slider.min="0";slider.max="255";sliders.push(slider);
      slider.oninput=()=>{
        const channels=values();channels[i]=Number(slider.value);
        draft="#"+channels.map(value=>value.toString(16).padStart(2,"0")).join("");paint();
      };
      label.append(slider);content.append(label);
    }
    const apply=element("button","game-picker-apply","Použít barvu");
    apply.onclick=()=>commit(control,draft);content.append(apply);paint();apply.focus();
  }
  function update(control){
    const {trigger,value,swatch}=controls.get(control);
    const label=control.getAttribute("aria-label")||trigger.closest("label")?.firstChild?.textContent?.trim()|| (swatch?"Barva":"Vyber možnost");
    trigger.hidden=control.hidden;
    trigger.tabIndex=control.disabled?-1:0;
    trigger.setAttribute("aria-disabled",String(control.disabled));
    value.textContent=swatch?control.value.toUpperCase():control.selectedOptions[0]?.label||"Vyber možnost";
    if(swatch)swatch.style.backgroundColor=control.value;
    trigger.setAttribute("aria-label",label+" · "+value.textContent);
    return label;
  }
  function open(control){
    if(control.disabled||control.hidden)return;
    const entry=controls.get(control);
    if(current)close();
    current=entry;title.textContent=update(control);backdrop.hidden=false;
    if(entry.swatch)showColor(control);else showOptions(control);
  }
  function install(control){
    if(controls.has(control)||control.hasAttribute("data-native-picker"))return;
    const trigger=element("span","game-picker-trigger");
    trigger.setAttribute("role","button");trigger.setAttribute("aria-haspopup","dialog");
    const value=element("span","game-picker-value");
    const swatch=control.type==="color"?element("i","game-picker-trigger-swatch"):null;
    if(swatch)trigger.append(swatch);
    trigger.append(value);
    control.after(trigger);
    controls.set(control,{control,trigger,value,swatch});
    control.classList.add("game-picker-native");control.tabIndex=-1;
    trigger.onclick=event=>{event.preventDefault();open(control);};
    trigger.onkeydown=event=>{
      if(!["Enter"," ","ArrowDown"].includes(event.key))return;
      event.preventDefault();event.stopPropagation();open(control);
    };
    control.focus=options=>trigger.focus(options);
    control.addEventListener("change",()=>update(control));
    control.addEventListener("invalid",event=>{event.preventDefault();open(control);});
    const prototype=Object.getPrototypeOf(control);
    for(const key of swatch?["value"]:["value","selectedIndex"]){
      const descriptor=Object.getOwnPropertyDescriptor(prototype,key);
      Object.defineProperty(control,key,{
        configurable:true,get(){return descriptor.get.call(control);},
        set(value){descriptor.set.call(control,value);update(control);}
      });
    }
    update(control);
  }
  const installAll=node=>{
    if(node.nodeType!==1||backdrop.contains(node)||node.closest(".game-picker-trigger"))return;
    if(node.matches(selector))install(node);
    else node.querySelectorAll(selector).forEach(install);
  };
  root.querySelectorAll(selector).forEach(install);
  new MutationObserver(records=>{
    for(const {target,addedNodes,type} of records){
      const control=target.nodeType===1&&target.closest(selector);
      if(control&&controls.has(control))update(control);
      if(type==="childList")addedNodes.forEach(installAll);
    }
  }).observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:["hidden","disabled","selected","label","aria-label"]});
}
