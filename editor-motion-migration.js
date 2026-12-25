"use strict";

// PS-dacc4e47. Capture a JSON snapshot of the editor, never a cloud identity.
// A plan may touch only the two immutable animation fields on a detached copy.
const editorMotionMigration=(()=>{
  function describe(snapshot){
    if(!snapshot)return "výchozí chování levelu";
    const label={"control.pressure-plate":"Nášlapná deska","movement.ladder":"Šplhání","control.button":"Tlačítko","control.lever":"Páka"};
    const anchor=snapshot.anchor;
    return (label[snapshot.id]||snapshot.id)+" v"+snapshot.version+" · "+(snapshot.enabled?"zapnuto":"vypnuto")+
      (anchor?" · posun úchopu ["+anchor.x+", "+anchor.y+"] ‰":"");
  }
  function same(a,b){
    if(a===b)return true;
    if(!a||!b||typeof a!=="object"||typeof b!=="object")return false;
    const keys=Object.keys(a);
    return keys.length===Object.keys(b).length&&keys.every(key=>Object.hasOwn(b,key)&&same(a[key],b[key]));
  }
  function plan(source,rows){
    const changes=[],level=JSON.parse(source.level);
    editorAssertLevelCompatibility(level);
    const candidates=new Set();
    for(const row of rows.values())if(row.motionProfile||row.motionBinding)candidates.add(row.type);
    for(const [index,object] of level.objects.entries()){
      if(!candidates.has(object.type)||object.workshop||object.studioArt||object.brushStroke||object.roleDecoration)continue;
      const key=studioObjectSource(object);
      if(!key?.startsWith("legacy:"))continue;
      const id=key.slice(7),row=rows.get(id);
      // A stale explicit identity must not be "repaired" using a guessed ID.
      if(object.studioCatalogId!=null&&object.studioCatalogId!==id)continue;
      if(!row||row.archived||row.id!==id||row.type!==object.type)continue;
      const item=editorCatalog.find(x=>x.id===id&&x.type===object.type);
      if(!item||studioIsHidden(item))continue;
      const profile=!!row.motionProfile;
      if(profile===!!row.motionBinding)continue;
      const field=profile?"studioMotionProfile":"studioMotionBinding";
      if(Object.hasOwn(object,profile?"studioMotionBinding":"studioMotionProfile"))continue;
      const previous=object[field],next=profile?row.motionProfile:row.motionBinding;
      if(same(previous,next))continue;
      const validate=profile?editorMotionRowValid:editorMotionBindingRowValid;
      if(!validate(row))continue;
      // Preserve future or malformed snapshots, even if a compatible row exists now.
      if(previous!==undefined&&(!validate({...row,[profile?"motionProfile":"motionBinding"]:previous})||
          previous.id!==next.id||previous.version!==next.version))continue;
      const candidate=structuredClone(object);
      delete candidate[field];
      editorApplyMotionSnapshots(candidate,row);
      if(!same(candidate[field],next))continue;
      changes.push({index,field,id,name:row.name||item.label,x:object.x,y:object.y,previous,next:structuredClone(next)});
    }
    return changes;
  }
  function copy(source,changes,after){
    const level=JSON.parse(source.level);
    level.category="test";
    if(after)for(const {index,field,next} of changes)level.objects[index][field]=structuredClone(next);
    const name=(source.name||"Level").slice(0,77)+(after?" · Po změně":" · Před změnou");
    return {name,level,id:null,revision:0,pending:true};
  }
  function render(list,{source,rows,revision,journal,current,download,library}){
    list.replaceChildren();
    function add(parent,tag,text,cls){
      const el=document.createElement(tag);el.textContent=text;
      if(cls)el.className=cls;
      parent.append(el);return el;
    }
    function button(parent,text,click){
      const b=add(parent,"button",text);b.type="button";b.onclick=click;return b;
    }
    if(!revision){
      add(list,"p","Katalog Studia zatím není k dispozici. Zkus náhled znovu po synchronizaci.");return;
    }
    let changes;
    try{changes=plan(source,rows)}
    catch{add(list,"p","Kompatibilitu levelu se nepodařilo ověřit. Žádné změny se neprovedly.");return}
    if(!changes.length){
      add(list,"p","Pro tento level nejsou dostupné žádné kompatibilní změny. Archiv a nejednoznačné objekty zůstávají beze změny.");return;
    }
    add(list,"p","Současný level zůstane otevřený. Vytvoříš dvě místní testovací kopie, jednu před změnou a druhou po ní. Nic se neodešle na server.");
    add(list,"small","Katalog "+revision.slice(0,12)+" · Vlastní nastavení je potřeba vybrat ručně.");
    const status=add(list,"p","");status.setAttribute("role","status");
    const choices=add(list,"div","");
    const selection=[];
    for(const change of changes){
      const card=add(choices,"article","","ed-local-draft-row");
      const label=add(card,"label","");
      label.style.cssText="display:flex;align-items:center;gap:8px;cursor:pointer;overflow-wrap:anywhere";
      const box=add(label,"input","");box.type="checkbox";box.checked=!change.previous;
      box.style.cssText="width:22px;height:22px;flex-shrink:0";
      add(label,"strong",change.name+" · "+Math.round(change.x)+", "+Math.round(change.y));
      add(card,"p",describe(change.previous)+" → "+describe(change.next));
      selection.push({change,box});
      box.onchange=refresh;
    }
    const selected=()=>selection.filter(x=>x.box.checked).map(x=>x.change);
    const actions=add(list,"div","","ed-actions");
    const original=()=>copy(source,[],false);
    const updated=()=>copy(source,selected(),true);
    function unchanged(){
      if(current())return true;
      status.textContent="Level nebo katalog se mezitím změnil. Zavři náhled a otevři ho znovu.";
      return false;
    }
    button(actions,"Stáhnout původní JSON",()=>{if(unchanged())download(JSON.stringify(original()))});
    const saveFile=button(actions,"Stáhnout upravený JSON",()=>{if(unchanged())download(JSON.stringify(updated()))});
    const save=button(list,"Uložit dvě místní kopie",()=>{
      if(!unchanged()||!selected().length)return;
      if(!journal.writeCopies([original(),updated()])){
        status.textContent="Kopie se nepodařilo uložit. Zkontroluj místo v zařízení nebo si stáhni oba soubory JSON.";
        status.scrollIntoView({block:"nearest"});return;
      }
      list.replaceChildren();
      add(list,"p","Kopie jsou v Místních konceptech. U položky Po změně zvol Otevřít jako kopii. Pro návrat použij stejnou volbu u položky Před změnou.");
      button(list,"Místní koncepty",library).focus();
    });
    save.className="ed-primary";
    function refresh(){
      const n=selected().length;
      status.textContent="Vybráno "+n+" z "+changes.length+(journal.available?"":". Místní úložiště není dostupné. Použij stažení JSON.");
      saveFile.disabled=!n;save.disabled=!n||!journal.available;
    }
    refresh();
  }
  return {plan,copy,render};
})();
