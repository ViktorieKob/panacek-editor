"use strict";

function editorCanvasPointer(canvas,event){
  const bounds=canvas.getBoundingClientRect();
  if(document.body.classList.contains("mobile-landscape")&&canvas.closest(".workshop,#prototyp"))
    return [event.clientY-bounds.top,bounds.right-event.clientX];
  return [event.clientX-bounds.left,event.clientY-bounds.top];
}
const editorMaterialCategories=[
  ["default","Výchozí volby"],["stone","Kámen a beton"],["brick","Cihly a keramika"],
  ["wood","Dřevo a korek"],["metal","Kov"],["nature","Přírodní povrchy"],
  ["winter","Sníh a led"],["glass","Sklo a krystaly"],["synthetic","Plasty a guma"],["other","Ostatní"]
];
const editorMaterialFamilies={
  stone:"basalt cobblestone concrete concreteWall cutAshlar roundedAshlar stackedStone fieldstoneWall darkRockWall emberStone lava crackedSandstone waterworks stone ancient crackedRedStone crackedRedStoneWide",
  brick:"brick pastelBrick coralBrick burntTerracotta ivyBrick crackedSquare ceramic",
  wood:"wood birch walnut honeyPlanks roughPlanks timberAndSlate waterworksWood cork",
  metal:"metal diamondPlate copper rust graphiteCargo ochreCargo cargoPatchwork blueCargo rivetedSteel navyArmor bronzeForge verdigrisArmor graphiteTread waterworksSteel",
  nature:"sand soil moss grass shrub grassCobble mossAshlar",
  winter:"snow ice",glass:"crystal glass",synthetic:"plastic rubber carbon"
};
const editorMaterialKnownFamily=new Map(Object.entries(editorMaterialFamilies)
  .flatMap(([family,keys])=>keys.split(" ").map(id=>[id,family])));
const editorMaterialWords=text=>String(text??"").normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
function editorMaterialFamily(id,label){
  if(["","auto","legacy","natural","inherit"].includes(id))return "default";
  const declared=typeof editorAtlasMaterials==="undefined"?null:editorAtlasMaterials[id]?.category;
  if(declared&&editorMaterialCategories.some(([key])=>key===declared))return declared;
  if(editorMaterialKnownFamily.has(id))return editorMaterialKnownFamily.get(id);
  const words=editorMaterialWords(label+" "+id);
  for(const [family,match] of [
    ["metal",/kov|plech|ocel|med|bronz|mosaz|hlinik|steel|metal|copper|iron|bronze|brass|aluminium/],
    ["wood",/drev|prkn|dub|briz|orech|korek|wood|cork|oak|pine|walnut|birch/],
    ["brick",/cihl|keramik|dlazdic|brick|ceramic|terracotta/],
    ["stone",/kamen|beton|skal|zdiv|stone|rock|concrete/],
    ["winter",/snih|led\b|namraz|snow|ice\b|frost/],
    ["glass",/sklo|krystal|ametyst|glass|crystal/],
    ["nature",/pisek|hlin|mech|trav|sand|soil|grass|moss/],
    ["synthetic",/plast|guma|uhlik|rubber|carbon/]
  ])if(match.test(words))return family;
  return "other";
}
const editorMaterialPreferenceKey="stiny-editor-material-browser";
function editorReadMaterialView(){
  try{
    const saved=JSON.parse(localStorage.getItem(editorMaterialPreferenceKey)||"{}");
    return {mode:saved.mode==="list"?"list":"grid",
      columns:["auto","2","3","4","5","6"].includes(saved.columns)?saved.columns:"3"};
  }catch{return {mode:"grid",columns:"3"};}
}
function editorMaterialThumbnail(card,id,label){
  const texture=editorAtlasMaterial({material:id});
  const floor=typeof editorFloorMaterials==="undefined"?null:editorFloorMaterials[id];
  if(!texture&&!floor){
    const swatch=document.createElement("span");swatch.className="ed-material-placeholder";
    swatch.textContent=label.slice(0,1).toUpperCase();swatch.setAttribute("aria-hidden","true");card.append(swatch);
    return;
  }
  const image=document.createElement("img");
  image.src=floor?"/panacek-editor/assets/floors/"+floor[1]+"-horni-pas.webp":editorMaterialUrl(texture);
  image.alt="";image.loading="lazy";card.append(image);
}
function editorMaterialBrowser(parent,{choices,current,onSelect,preview,state={},label="Materiál",compact=false}){
  const root=document.createElement("div");root.className="ed-material-browser";
  root.setAttribute("role","group");root.setAttribute("aria-label",label);parent.append(root);
  const toolbar=document.createElement("div");toolbar.className="ed-material-tools";root.append(toolbar);
  const view=compact?{mode:"grid",columns:"auto"}:editorReadMaterialView();
  if(compact){
    const filters=document.createElement("details"),caption=document.createElement("summary");
    filters.className="workshop-material-filters";caption.textContent="Filtry";
    filters.append(caption,toolbar);root.append(filters);
  }
  const choice=(name,items,value)=>{
    const el=document.createElement("select");el.dataset.nativePicker="";el.setAttribute("aria-label",name);
    for(const [id,title] of items)el.add(new Option(title,id));
    el.value=value;toolbar.append(el);return el;
  };
  const displayButtons=new Map();
  if(!compact)for(const [id,text,caption] of [["grid","▦","Mřížka materiálů"],["list","☷","Seznam materiálů"]]){
    const button=document.createElement("button");button.type="button";button.textContent=text;
    button.title=caption;button.setAttribute("aria-label",caption);
    button.onclick=()=>{view.mode=id;applyView();};
    toolbar.append(button);displayButtons.set(id,button);
  }
  const columns=compact?null:choice("Počet materiálů na řádek",[["auto","Auto"],...["2","3","4","5","6"].map(n=>[n,n+" / řádek"])],view.columns);
  if(columns)columns.onchange=()=>{view.columns=columns.value;applyView();};
  const items=choices.map(([id,text,alternateId])=>({id,text,previewId:alternateId??id,family:editorMaterialFamily(alternateId??id,text)}));
  const groups=editorMaterialCategories.filter(([id])=>items.some(item=>item.family===id));
  const category=choice("Kategorie materiálů",[["","Všechny materiály"],...groups],groups.some(([id])=>id===state.family)?state.family:"");
  category.className="ed-material-category";
  const search=document.createElement("input");search.type="search";
  search.setAttribute("aria-label","Hledat materiál");search.placeholder="Hledat materiál…";
  search.value=state.query??"";toolbar.append(search);
  const results=document.createElement("div");results.className="ed-material-results";root.append(results);
  const cards=[];
  for(const [family,title] of groups){
    const section=document.createElement("section"),heading=document.createElement("h4"),grid=document.createElement("div");
    heading.textContent=title;grid.className="ed-material-grid";
    section.append(heading,grid);results.append(section);
    for(const item of items.filter(entry=>entry.family===family)){
      const card=document.createElement("button");card.type="button";card.className="ed-material-card";
      card.dataset.materialId=item.id;card.title=item.text;card.setAttribute("aria-pressed",String(item.id===current));
      if(!preview?.(card,item))editorMaterialThumbnail(card,item.previewId,item.text);
      const caption=document.createElement("span");caption.className="ed-material-caption";caption.textContent=item.text;card.append(caption);
      card.onclick=()=>{
        if(current===item.id)return;
        current=item.id;
        for(const entry of cards)entry.card.setAttribute("aria-pressed",String(entry.item.id===current));
        onSelect(item.id,card);
      };
      grid.append(card);cards.push({card,item,section,words:editorMaterialWords(item.text+" "+title)});
    }
  }
  const empty=document.createElement("p");empty.textContent="Žádné odpovídající materiály.";results.append(empty);
  function filter(){
    const words=editorMaterialWords(search.value).trim().split(/\s+/).filter(Boolean);
    const visible=new Set();
    for(const {card,item,section,words:text} of cards){
      card.hidden=Boolean(category.value&&item.family!==category.value)||!words.every(word=>text.includes(word));
      if(!card.hidden)visible.add(section);
    }
    for(const section of results.querySelectorAll("section"))section.hidden=!visible.has(section);
    empty.hidden=visible.size>0;
    state.family=category.value;state.query=search.value;
  }
  function applyView(save=true){
    root.dataset.view=view.mode;root.dataset.columns=view.columns;
    root.style.setProperty("--material-columns",view.columns==="auto"?"auto-fit":view.columns);
    if(columns)columns.hidden=view.mode==="list";
    for(const [id,button] of displayButtons)button.setAttribute("aria-pressed",String(id===view.mode));
    if(save)try{localStorage.setItem(editorMaterialPreferenceKey,JSON.stringify(view));}catch{}
  }
  search.oninput=filter;category.onchange=filter;filter();applyView(false);
  return root;
}

function editorTextureCropPanel(parent,{get,onStart,onChange,onFinish,onReset}){
  const payload=document.createElement("div");payload.className="ed-texture-crop";parent.append(payload);
  const canvas=document.createElement("canvas");canvas.width=320;canvas.height=112;
  canvas.tabIndex=0;canvas.setAttribute("aria-label","Náhled textury. Táhni pro posun nebo použij šipky.");payload.append(canvas);
  const ct=canvas.getContext("2d"),inputs=new Map(),watched=new WeakSet();
  const values=document.createElement("div");values.className="ed-texture-axes";payload.append(values);
  const button=(wrapper,icon,label,fn)=>{
    const b=document.createElement("button");b.type="button";b.className="ed-property-icon";
    b.textContent=icon;b.title=label;b.setAttribute("aria-label",label);b.onclick=fn;wrapper.append(b);return b;
  };
  const labels=[["↔","Vodorovný posun","px"],["↕","Svislý posun","px"],["⤢","Velikost vzoru","%"]];
  for(const [index,control] of editorTextureControls.entries()){
    const [key,,min,max]=control,[symbol,label,unit]=labels[index];
    const row=document.createElement("div");row.className="ed-texture-axis";values.append(row);
    const current=document.createElement("label");current.title=label;
    current.append(symbol);
    const input=document.createElement("input");input.type="number";input.min=min;input.max=max;input.step=1;
    input.setAttribute("aria-label",label+" ("+unit+")");current.append(input,unit);row.append(current);inputs.set(key,input);
    const step=key==="textureScale"?5:1;
    for(const n of [-step,step])button(row,n<0?"−":"+",(n<0?"Zmenšit hodnotu: ":"Zvětšit hodnotu: ")+label,()=>{
      update({[key]:editorTextureValue(get(),control)+n});
    });
    input.onchange=()=>{
      if(input.value!==""&&Number.isFinite(input.valueAsNumber))update({[key]:input.valueAsNumber});
      else sync();
    };
  }
  const actions=document.createElement("div");actions.className="ed-geometry-tools";payload.append(actions);
  button(actions,"↺","Obnovit výchozí výřez",()=>{
    onStart();onReset();onFinish?.();sync();
  });
  const hint=document.createElement("small");hint.textContent="Tažením posuneš vzor.";actions.append(hint);
  function paint(){
    const sample=get(),material=sample.visualMaterial||editorAtlasMaterial({material:sample.propMaterial||sample.material});
    ct.clearRect(0,0,320,112);
    ct.fillStyle=editorAtlasMaterials[material]?.base||"#344158";ct.fillRect(0,0,320,112);
    if(material){
      editorPaintMaterial(ct,{...sample,x:0,y:0,w:320,h:112,angle:0},material,[0,0,320,112]);
      const picture=editorMaterialImages.get(material)?.image;
      if(picture&&!picture.complete&&!watched.has(picture)){
        watched.add(picture);picture.addEventListener("load",()=>{if(canvas.isConnected)paint();},{once:true});
      }
    }
    ct.strokeStyle="#fff9";ct.lineWidth=1;ct.setLineDash([5,4]);ct.strokeRect(55.5,17.5,209,77);ct.setLineDash([]);
  }
  function sync(){
    for(const control of editorTextureControls)inputs.get(control[0]).value=editorTextureValue(get(),control);
    paint();
  }
  function update(patch,dragging=false){
    const sample=get(),next={};
    for(const control of editorTextureControls){
      const [key,,min,max]=control;
      if(Number.isFinite(patch[key])){
        const value=Math.min(max,Math.max(min,Math.round(patch[key])));
        if(editorTextureValue(sample,control)!==value)next[key]=value;
      }
    }
    if(!Object.keys(next).length){sync();return;}
    if(!dragging||!drag.started){
      onStart();if(dragging)drag.started=true;
    }
    onChange(next);if(!dragging)onFinish?.();sync();
  }
  let drag=null;
  canvas.onpointerdown=event=>{
    if(event.button!==0||drag)return;
    const sample=get();
    const [x,y]=editorCanvasPointer(canvas,event);
    drag={id:event.pointerId,x,y,offsetX:editorTextureValue(sample,editorTextureControls[0]),
      offsetY:editorTextureValue(sample,editorTextureControls[1]),started:false};
    canvas.setPointerCapture(event.pointerId);event.preventDefault();canvas.focus({preventScroll:true});
  };
  canvas.onpointermove=event=>{
    if(drag?.id!==event.pointerId)return;
    const [x,y]=editorCanvasPointer(canvas,event);
    update({textureX:drag.offsetX+(x-drag.x)*320/Math.max(1,canvas.clientWidth),
      textureY:drag.offsetY+(y-drag.y)*112/Math.max(1,canvas.clientHeight)},true);
  };
  canvas.onlostpointercapture=event=>{
    if(drag?.id!==event.pointerId)return;
    if(drag.started)onFinish?.();drag=null;
  };
  canvas.onkeydown=event=>{
    const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
    if(!delta)return;
    event.preventDefault();event.stopPropagation();
    const step=event.shiftKey?10:1,sample=get();
    update({textureX:editorTextureValue(sample,editorTextureControls[0])+delta[0]*step,
      textureY:editorTextureValue(sample,editorTextureControls[1])+delta[1]*step});
  };
  sync();return payload;
}

function editorBrushMaterialPreview(card,item){
  if(!editorBrushVariants.some(([id])=>id===item.id)&&!["grass","shrub"].includes(item.id))return false;
  const canvas=document.createElement("canvas");canvas.width=82;canvas.height=34;canvas.setAttribute("aria-hidden","true");card.append(canvas);
  const preset=editorBrushPresets.find(([id])=>id===item.id);
  if(!preset)return false;
  const sample=editorPaintedCoating([{x:16,y:18},{x:39,y:17},{x:62,y:19}],25,preset[4]??"round",preset[0]);
  const ctx=canvas.getContext("2d");
  const draw=()=>{
    ctx.clearRect(0,0,82,34);ctx.fillStyle="#223049";ctx.fillRect(0,0,82,34);
    drawEditorBlockSurface(ctx,sample,[]);
  };
  draw();
  const material=editorAtlasMaterial(sample),picture=editorMaterialImages.get(material)?.image;
  if(picture&&!picture.complete)picture.addEventListener("load",()=>{if(canvas.isConnected)draw();},{once:true});
  return true;
}

function editorBrushShapePicker(parent,label,value,onSelect){
  const picker=document.createElement("details");picker.className="workshop-materials brush-shape-picker";parent.append(picker);
  const summary=document.createElement("summary");picker.append(summary);
  const options=document.createElement("div");options.className="ed-choice-grid";picker.append(options);
  const buttons=new Map();
  function sample(shape){
    const canvas=document.createElement("canvas");canvas.width=56;canvas.height=28;canvas.setAttribute("aria-hidden","true");
    const ctx=canvas.getContext("2d");
    const dab=editorPaintedCoating([{x:28,y:14}],24,shape,editorSnowBrushPreset[0]);
    ctx.fillStyle="#a9d8ec";editorOutlinePath(ctx,editorBrushStrokePolygons(dab));ctx.fill();
    return canvas;
  }
  function select(shape){
    const option=editorBrushShapes.find(([id])=>id===shape)??editorBrushShapes[0];
    shape=option[0];
    summary.replaceChildren(sample(shape),document.createTextNode(label+" · "+option[1]));
    for(const [id,button] of buttons)button.setAttribute("aria-pressed",String(id===shape));
  }
  for(const [id,caption] of editorBrushShapes){
    const button=document.createElement("button");button.type="button";button.append(sample(id),document.createTextNode(caption));
    button.onclick=()=>{select(id);picker.open=false;summary.focus();onSelect(id);};
    options.append(button);buttons.set(id,button);
  }
  select(value);
  return select;
}
