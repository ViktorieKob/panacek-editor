"use strict";
const publishedCatalog=(()=>{
 const visible=r=>r&&!r.archived&&!r.locked&&!r.hidden&&!r.disabled&&r.enabled!==false&&r.available!==false&&
   typeof r.id==='string'&&r.id&&!r.id.endsWith('-skin-archive')&&typeof r.name==='string'&&!!r.version&&
   /^[a-f0-9]{64}$/.test(r.sha256)&&r.width>0&&r.height>0
 function index(data,stage){
   if(data.stage!==stage||!Array.isArray(data.artwork)||data.artworkCount!==data.artwork.length)throw Error('catalog')
   const seen=new Set(),out=new Map()
   for(const r of data.artwork){
     if(seen.has(r.id))throw Error('duplicate')
     seen.add(r.id)
     if(!visible(r)||r[stage]===false)continue
     const row=r
     out.set(r.id,row)
   }
   return out
 }
 function common(a,b){
   return [...a.values()].filter(r=>{
     const t=b.get(r.id)
     return t&&t.version===r.version&&t.sha256===r.sha256&&t.width===r.width&&t.height===r.height
   })
 }
 async function get(url,cache){
   const response=await fetch(url,{cache,redirect:'error',credentials:'omit',signal:AbortSignal.timeout(30000)})
   if(!response.ok)throw Error('download')
   return response
 }
 async function current(stage){
   const root=stage==='main'?'/panacek-editor/':'/panacek-testeditor/'
   // Read only the published catalog pointer. Never execute fetched source.
   const source=await (await get(root+'level-editor.js','no-cache')).text()
   const refs=[...source.matchAll(/fetch\("(\/panacek-(?:test)?editor\/catalog-([0-9a-f]{16})\.json)"/g)]
   if(refs.length!==1||!refs[0][1].startsWith(root))throw Error('pointer')
   const bytes=await (await get(refs[0][1],'force-cache')).arrayBuffer()
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).slice(0,8).map(x=>x.toString(16).padStart(2,'0')).join('')
   if(hash!==refs[0][2])throw Error('checksum')
   return index(JSON.parse(new TextDecoder().decode(bytes)),stage)
 }
 return {current,load:async()=>common(...await Promise.all(['main','test'].map(current))),index,common}
})()
;
import {connect} from '../pages-cloud.mjs?v=studio24'
const $=id=>document.getElementById(id), login=$('login'),pw=login.elements.password
let client,items,latest,active,versions,page=0,dirty=false
const photo=r=>'/panacek-grafika/'+r.sha256+'.png'
const options=(id,list,label)=>$(id).replaceChildren(new Option(label,''),...list.map(s=>new Option(s,s)))
function mode(id){
 for(const n of ['login','list','edit','outside'])$(n).hidden=n!==id
 $('msg').textContent=''
 scrollTo(0,0)
}
$('eye').onclick=()=>{pw.type=pw.type==='password'?'text':'password';$('eye').textContent=pw.type==='password'?'Ukázat heslo':'Skrýt heslo'}
login.onsubmit=async e=>{
 e.preventDefault()
 const submit=login.querySelector('[type=submit]')
 submit.disabled=true
 $('msg').textContent='Ověřuji účet…'
 try{
  client=await connect('sb_publishable_rW6Lj-Z98gGednMnbMy1Yg_cPqZT4n6',login.elements.username.value.trim(),pw.value)
  const [catalog,heads]=await Promise.all([publishedCatalog.current('main'),client.studioHeads()])
  items=[...catalog.values()]
  latest=new Map(heads.map(v=>[v.asset_id,v]))
  options('theme',[...new Set(items.map(r=>r.theme))].sort(),'Všechny sady')
  options('category',discovery.categories,'Všechny sekce')
  options('section',discovery.categories,'Vyber sekci')
  paint();mode('list');$('exit').hidden=false
 }catch(err){
  if(client)await client.logout().catch(()=>{})
  client=null
  $('msg').textContent=err.message==='HTTP 400'?'Zkontroluj e-mail a heslo.':'Studio nelze otevřít. Zkontroluj oprávnění a připojení.'
 }finally{pw.value='';pw.type='password';$('eye').textContent='Ukázat heslo';submit.disabled=false}
}
const leave=()=>!dirty||confirm('Zahodit neuložené změny?')
$('exit').onclick=async()=>{if(leave()){dirty=false;document.body.replaceChildren();await client.logout().catch(()=>{});location.reload()}}
addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true}})
function paint(){
 const rows=[]
 for(const original of items){
  const head=latest.get(original.id),v=head?.original_sha===original.sha256?head:null
  const r=v?{...original,name:v.title,section:v.section,group:v.subgroup,tags:v.tags}:original
  const filter=$('filter').value
  if(filter&&Boolean(v)!==(filter==='draft'))continue
  if($('theme').value&&r.theme!==$('theme').value||$('category').value&&discovery.category(r)!==$('category').value)continue
  if($('q').value&&!discovery.matches(r,$('q').value)&&!discovery.matches(original,$('q').value))continue
  rows.push({original,r,v,head})
 }
 const pages=Math.max(1,Math.ceil(rows.length/24))
 page=Math.min(page,pages-1)
 $('grid').replaceChildren(...rows.slice(page*24,page*24+24).map(({original,r,v,head})=>{
  const b=document.createElement('button'),img=new Image(),label=document.createElement('small')
  img.src=photo(r);img.alt='';img.loading='lazy'
  label.textContent=[r.theme,discovery.group(r),v?'Návrh '+v.revision:head?'Změněný obrázek':''].filter(Boolean).join(' · ')
  b.append(img,r.name,label);b.onclick=()=>openItem(original);return b
 }))
 $('count').textContent=rows.length+' z '+items.length+' · Pouze prvky vydané do hlavního editoru'
 $('page').textContent=(page+1)+' / '+pages
 $('prev').disabled=!page;$('next').disabled=page===pages-1
}
for(const id of ['theme','category','q','filter'])$(id).oninput=()=>{page=0;paint()}
for(const [id,d] of [['prev',-1],['next',1]])$(id).onclick=()=>{page+=d;paint();scrollTo(0,0)}
function groups(){options('group',discovery.groups($('section').value),'Vyber podskupinu')}
$('section').onchange=groups
$('draft').oninput=()=>dirty=true
function load(v){
 $('title').value=v?.title??active.name
 $('section').value=v?.section??discovery.category(active)
 groups()
 $('group').value=v?.subgroup??discovery.group(active)
 $('tags').value=(v?.tags??discovery.tags(active)).join(', ')
 $('note').value=v?.note??''
 $('feedback').textContent=''
}
let selected=0,revision=0,older=0
$('history').onchange=()=>{
 if(!leave()){$('history').selectedIndex=selected;return}
 selected=$('history').selectedIndex;load(versions[selected]);dirty=selected!==0
}
function historyList(){
 $('history').replaceChildren(...versions.map(v=>new Option('Návrh '+v.revision+' · '+new Date(v.created_at).toLocaleString('cs'))),new Option('Vydaná verze'))
 selected=0;load(versions[0]);dirty=false
}
async function openItem(r){
 if($('grid').inert)return
 $('grid').inert=true;$('msg').textContent='Načítám historii…'
 try{
  const all=await client.studioHistory(r.id)
  versions=all.filter(v=>v.original_sha===r.sha256)
  revision=all[0]?.revision??0
  older=all.length-versions.length
  resetPng();active=r;$('originalStatus').textContent=''
  $('photo').src=photo(r);$('name').textContent=r.name
  $('info').textContent=[r.theme,r.functionalType,r.width+' × '+r.height+' px',r.id,r.version].join(' · ')
  $('meta').textContent=discovery.tags(r).join(' · ')+(older?' · Verze pro jiné PNG mimo výběr: '+older:'')
  historyList();mode('edit')
 }catch{$('msg').textContent='Historii nelze načíst. Zkus se přihlásit znovu.'}
 finally{$('grid').inert=false}
}
$('back').onclick=()=>{if(leave()){resetPng();dirty=false;paint();mode('list')}}
$('draft').onsubmit=async e=>{
 e.preventDefault()
 const tags=[...new Set($('tags').value.split(',').map(t=>t.trim()).filter(Boolean))]
 const title=$('title').value.trim(),section=$('section').value,subgroup=$('group').value
 const say=s=>$('feedback').textContent=s
 if(!title||!tags.length||tags.length>30)return say('Zadej název a 1 až 30 štítků.')
 if(!discovery.valid({...active,name:title,section,group:subgroup,tags})&&(section!==discovery.category(active)||subgroup!==discovery.group(active)||title!==active.name))return say('Zkontroluj zařazení podle funkce a názvu prvku.')
 const data={asset_id:active.id,original_sha:active.sha256,revision:revision+1,title,section,subgroup,tags,note:$('note').value}
 $('edit').inert=true
 try{
  const catalog=await publishedCatalog.current('main')
  if(catalog.get(active.id)?.sha256!==active.sha256)return say('Obrázek se změnil nebo byl stažen. Ulož si poznámku bokem a obnov Studio.')
  const [v]=await client.studioSave(data)
  if(v.revision!==data.revision)throw Error()
  revision=v.revision;versions.unshift(v);latest.set(active.id,v);historyList();say('Uloženo · soukromá verze '+v.revision)
 }catch(err){say(err.message==='HTTP 409'?'Prvek má novější verzi. Zkopíruj si změny a otevři ho znovu.':'Uložení se nepotvrdilo. Zkontroluj připojení a historii.')}
 finally{$('edit').inert=false}
}
mode('login')
for(const [id,stage] of [['publishTest','test'],['publishMain','main']]){
 $(id).onclick=async()=>{
  const say=s=>$('feedback').textContent=s,v=versions[0]
  if(dirty||selected||!v||v.revision!==revision)return say('Nejdřív ulož aktuální návrh.')
  if([v.title,...v.tags].some(t=>/[<>"'&]/.test(t))||!discovery.valid({...active,name:v.title,section:v.section,group:v.subgroup,tags:v.tags}))return say('Zkontroluj zařazení a odstraň speciální znaky z názvu a štítků.')
  if(!confirm([stage==='test'?'Zveřejnit v testovacím editoru?':'Je návrh ověřený v testu a připravený ke zveřejnění v editoru a galerii?',v.title,v.section+' › '+v.subgroup,v.tags.join(', ')].join('\n')))return
  $('edit').inert=true
  try{
   if(!(await publishedCatalog.load()).some(r=>r.id===active.id&&r.sha256===v.original_sha))return say('Obrázek není shodný v obou editorech.')
   await client.publish({p_stage:stage,p_id:active.id,p_revision:v.revision,p_sha:v.original_sha})
   say(stage==='test'?'Vydáno do testu. Obnov testovací editor a ověř změny.':'Vydáno. Obnov editor a galerii.')
  }catch{say('Vydání se nepotvrdilo. Ověř poslední návrh, připojení a vydání stejné verze do testu.')}
  finally{$('edit').inert=false}
 }
}
let preview
function clearPreview(){clearContour()
 $('pngDownload').hidden=true
 $('pngDownload').removeAttribute('href')
 if(preview)URL.revokeObjectURL(preview)
 preview=null
 $('pngPreview').removeAttribute('src')
 $('pngPreview').hidden=true
}
function resetPng(){
 clearPreview()
 $('pngOlder').checked=false
 $('pngFile').disabled=$('pngUpload').disabled=false
 $('pngFile').value=''
 $('pngList').replaceChildren()
 $('pngStatus').textContent=''
 $('pngArchive').checked=false
 $('pngPanel').open=false
}
function hex(bytes){
 const table=Array.from({length:256},(_,i)=>i.toString(16).padStart(2,'0'))
 let s=''
 for(let i=0;i<bytes.length;i+=8192)s+=Array.from(bytes.subarray(i,i+8192),n=>table[n]).join('')
 return s
}
async function checkCompatibility(key,base,receipt,paths,source=client){
 const [main,test]=await Promise.all(['main','test'].map(stage=>publishedCatalog.current(stage)))
 for(const map of [main,test]){
  const row=map.get(key.asset_id)
  if(!row||row.sha256!==key.original_sha||row.type!=='block'||!row.functionalType||
    ['width','height','type','version','functionalType','carryEnabled','name','theme','facetSet','facetKind','facetMaterial','facetSeason','menuSection','category','subcategory'].some(k=>row[k]!==base[k])||
    JSON.stringify(row.paths)!==JSON.stringify(base.paths))throw Error('catalog')
 }
 const engines=['panacek-hra','panacek-editor','panacek-testeditor']
 await Promise.all(engines.map(async root=>{
  const response=await fetch('/'+root+'/editor-blocks.js',{cache:'no-cache',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(15000)})
  if(!response.ok)throw Error('engine')
  const source=await response.text()
  const slice=(a,b)=>{
   const start=source.indexOf(a),end=source.indexOf(b,start)
   if(start<0||end<=start)throw Error('engine')
   return source.slice(start,end)
  }
  const code=slice('function editorStudioArtValid','function editorStudioArtImage')+slice('function editorStudioArtGeometry','// Cache exact world coordinates')
  if(hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code))))!=='ea21673532d3b1a7fc9f081cdc14ab58c41be796f318bc022a776247e35f1c1c')throw Error('engine')
 }))
 const fresh={}
 const blob=await readyPng(source,key,paths,main.get(key.asset_id),test.get(key.asset_id),base,fresh)
 if(!fresh.staged_at||fresh.staged_at!==receipt.staged_at)throw Error('stale')
 const bitmap=await createImageBitmap(blob)
 try{
  if(bitmap.width!==base.width||bitmap.height!==base.height)throw Error('size')
 }finally{bitmap.close()}
}

async function readyPng(client,key,paths,main,test,active,receipt){
 for(const row of [main,test,active]){
  if(!row||row.id!==key.asset_id||row.sha256!==key.original_sha||
    row.type!==active.type||row.version!==active.version||
    row.width!==active.width||row.height!==active.height)throw Error()
 }
 const rows=await client.ready(key)
 if(rows.length!==1)throw Error()
 const file=rows[0]
 if(!Object.keys(key).every(k=>file[k]===key[k])||
   JSON.stringify(file.paths)!==JSON.stringify(paths))throw Error()
 const raw=file.image.slice(2)
 if(!file.image.startsWith('\\x')||raw.length>8388608||raw.length%2||!/^[0-9a-f]+$/i.test(raw))throw Error()
 const bytes=new Uint8Array(raw.length/2)
 for(let i=0;i<bytes.length;i++)bytes[i]=parseInt(raw.slice(2*i,2*i+2),16)
 const info=await inspectPng(bytes,active)
 if(!info.visible||info.digest!==key.digest)throw Error()
 if(receipt)receipt.staged_at=file.staged_at;return info.blob
}

async function inspectPng(bytes,base=active){
 if(bytes.length>4194304||bytes.length<33||hex(bytes.slice(0,16))!=='89504e470d0a1a0a0000000d49484452')throw Error()
 const view=new DataView(bytes.buffer)
 if(Math.max(view.getUint32(16),view.getUint32(20))>4096)throw Error()
 const blob=new Blob([bytes],{type:'image/png'})
 const img=await createImageBitmap(blob)
 const size=img.width+' × '+img.height
 const canvas=document.createElement('canvas')
 canvas.width=img.width
 canvas.height=img.height
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 ctx.drawImage(img,0,0)
 img.close()
 let visible=false,clear=false
 for(let y=0;y<canvas.height&&!(visible&&clear);y+=64){
  const pixels=ctx.getImageData(0,y,canvas.width,Math.min(64,canvas.height-y)).data
  for(let i=3;i<pixels.length;i+=4){
   if(pixels[i])visible=true
   if(!pixels[i])clear=true
  }
 }
 const quality=[size+' px',!visible?'zcela průhledné':clear?'obsahuje průhledné pozadí':'bez zcela průhledných pixelů',
  base===null?'bez aktivního základu':canvas.width===base.width&&canvas.height===base.height?'stejné rozměry':'jiné rozměry než vydané PNG'].join(' · ')
 canvas.width=canvas.height=0
 return {blob,size,quality,visible,digest:hex(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)))}
}
async function pngRun(action){
 const say=s=>$('pngStatus').textContent=s
 $('edit').inert=true
 say('Načítám…')
 try{say(await action())}
 catch(e){say(e.message==='HTTP 409'?'Tato verze už existuje. Zkontroluj i archiv.':'Operace se nepotvrdila. Zkontroluj PNG, připojení a limit úložiště.')}
 finally{$('edit').inert=false}
}
async function listPng(){
 clearPreview()
 const olderBase=$('pngOlder').checked
 $('pngFile').disabled=$('pngUpload').disabled=olderBase
 const archived=$('pngArchive').checked
 const list=$('pngList')
 list.replaceChildren()
 const rows=await client.png(active,archived,null,'GET',undefined,olderBase)
 for(const row of rows){
  if(!/^[a-f0-9]{64}$/.test(row.original_sha)||(row.original_sha!==active.sha256)!==olderBase)throw Error()
  const source={id:active.id,sha256:row.original_sha}
  const box=document.createElement('p')
  const show=document.createElement('button'),move=document.createElement('button')
  show.textContent='Náhled · '+new Date(row.created_at).toLocaleString('cs')+' · '+row.digest.slice(0,8)
  move.textContent=archived?'Obnovit':'Archivovat'
  show.onclick=()=>pngRun(async()=>{
   const [file]=await client.png(source,archived,row.digest)
   const raw=file.image.slice(2)
   const bytes=new Uint8Array(raw.length/2)
   for(let i=0;i<bytes.length;i++)bytes[i]=parseInt(raw.slice(2*i,2*i+2),16)
   const info=await inspectPng(bytes)
   if(info.digest!==row.digest)throw Error()
   if(preview)URL.revokeObjectURL(preview)
   preview=URL.createObjectURL(info.blob)
   $('pngDownload').href=preview
   $('pngDownload').download=row.digest+'.png'
   $('pngDownload').hidden=false
   $('pngPreview').src=preview
   $('pngPreview').hidden=false
   $('pointOpen').hidden=archived||olderBase
   $('pointOpen').onclick=async()=>{
    $('pointOpen').disabled=true
    $('edit').inert=true
    try{await editPoints(row)}catch{$('pngStatus').textContent='Historii obrysů nelze načíst.'}
    finally{$('pointOpen').disabled=false;$('edit').inert=false}
   }
   return 'Soukromý náhled · '+info.quality+await compareContour()
  })
  move.onclick=()=>pngRun(async()=>{
   const result=await client.png(source,archived,row.digest,'PATCH',{archived:!archived})
   if(result.length!==1)throw Error()
   await listPng()
   return archived?'Návrh obnoven.':'Návrh uložen do archivu.'
  })
  if(olderBase)box.append('Starší základ · '+source.sha256.slice(0,12)+' ')
  box.append(show,move)
  list.append(box)
 }
 return rows.length?'Počet verzí: '+rows.length:'Zatím žádné verze.'
}
$('pngPanel').ontoggle=()=>{if($('pngPanel').open)pngRun(listPng)}
$('pngOlder').onchange=$('pngArchive').onchange=()=>pngRun(listPng)
$('pngUpload').onclick=()=>pngRun(async()=>{
 const file=$('pngFile').files[0]
 if(!file||file.size>4194304)return 'Vyber PNG do 4 MiB.'
 const bytes=new Uint8Array(await file.arrayBuffer())
 const info=await inspectPng(bytes)
 if(!info.visible)return 'Obrázek je zcela průhledný.'
 if(info.digest===active.sha256)return 'Shodné s vydaným obrázkem.'
 const [row]=await client.png(active,false,null,'POST',{asset_id:active.id,original_sha:active.sha256,image:'\\x'+hex(bytes)})
 if(row.digest!==info.digest)throw Error()
 $('pngArchive').checked=false
 $('pngFile').value=''
 await listPng()
 return 'Soukromá verze uložena · '+info.quality
})
let outsideURL, outsideRun=0
function closeOutside(){
 ++outsideRun
 if(outsideURL)URL.revokeObjectURL(outsideURL)
 outsideURL=null
 $('outsidePreview').replaceChildren()
 $('outsideRows').replaceChildren()
 $('outsideStatus').textContent=''
}
$('outsideBack').onclick=()=>{closeOutside();mode('list')}
$('outsideOpen').onclick=async()=>{
 closeOutside()
 mode('outside')
 const run=outsideRun
 const say=t=>$('outsideStatus').textContent=t
 say('Načítám soukromé návrhy…')
 try{
  const catalog=await publishedCatalog.current('main')
  const groups=new Map()
  function group(id){
   if(!groups.has(id))groups.set(id,[])
   return groups.get(id)
  }
  for(const id of latest.keys())if(!catalog.has(id))group(id)
  for(let offset=0;;offset+=100){
   const rows=await client.pngIndex(offset)
   if(run!==outsideRun)return
   for(const row of rows)if(!catalog.has(row.asset_id))group(row.asset_id).push(row)
   if(rows.length<100)break
  }
  for(const [id,images] of groups){
   const box=document.createElement('details'),title=document.createElement('summary')
   title.textContent=(latest.get(id)?.title||id)+' · PNG: '+images.length
   box.append(title)
   if(latest.has(id)){
    const history=document.createElement('button')
    history.textContent='Historie popisů'
    history.onclick=async()=>{
     history.disabled=true
     try{
      const versions=await client.studioHistory(id)
      if(run!==outsideRun)return
      for(const v of versions){
       const line=document.createElement('p')
       line.textContent=[v.revision,v.title,v.section,v.subgroup,v.tags.join(', '),v.note].join(' · ')
       box.append(line)
      }
      history.remove()
     }catch{history.disabled=false;history.textContent='Načíst historii znovu'}
    }
    box.append(history)
   }
   for(const row of images){
    const show=document.createElement('button')
    show.textContent=[row.archived?'Archiv':'Návrh',new Date(row.created_at).toLocaleString('cs'),row.digest.slice(0,10)].join(' · ')
    show.onclick=async()=>{
     $('outsideRows').inert=true
     if(outsideURL)URL.revokeObjectURL(outsideURL)
     $('outsidePreview').replaceChildren()
     say('Ověřuji PNG…')
     try{
      const [file]=await client.png({id,sha256:row.original_sha},row.archived,row.digest)
      const raw=file.image.slice(2)
      const bytes=new Uint8Array(raw.length/2)
      for(let i=0;i<bytes.length;i++)bytes[i]=parseInt(raw.slice(2*i,2*i+2),16)
      const info=await inspectPng(bytes,null)
      if(run!==outsideRun)return
      if(info.digest!==row.digest)throw Error()
      outsideURL=URL.createObjectURL(info.blob)
      const img=new Image(),link=document.createElement('a')
      img.src=link.href=outsideURL
      img.alt=id
      img.style.maxHeight='38vh'
      link.download=row.digest+'.png'
      link.textContent='Stáhnout soukromé PNG'
      link.style.color='#ffd777'
      $('outsidePreview').append(img,link)
      say(id+' · '+info.quality)
      $('outsideStatus').scrollIntoView()
     }catch{if(run===outsideRun)say('Návrh nelze ověřit. Otevři přehled znovu.')}
     finally{if(run===outsideRun)$('outsideRows').inert=false}
    }
    box.append(show)
   }
   $('outsideRows').append(box)
  }
  $('outsideRows').inert=false
  say('Prvky mimo katalog: '+groups.size)
 }catch{if(run===outsideRun)say('Přehled nelze načíst. Zkontroluj přihlášení.')}
}
function contourPath(paths,w,h){
 if(!Array.isArray(paths)||!paths.length||paths.length>32)throw Error()
 const path=new Path2D()
 let count=0
 for(const ring of paths){
  if(!Array.isArray(ring)||ring.length<3||(count+=ring.length)>512)throw Error()
  ring.forEach((point,i)=>{
   if(!Array.isArray(point)||point.length!==2||!point.every(n=>Number.isFinite(n)&&n>=0&&n<=1))throw Error()
   const [x,y]=point
   if(i)path.lineTo(x*w,y*h)
   else path.moveTo(x*w,y*h)
  })
  path.closePath()
 }
 return path
}
function contourReport(image,base,canvas=$('shapeCanvas')){
 const scale=Math.min(1,768/Math.max(base.width,base.height))
 const w=Math.max(1,Math.round(base.width*scale)),h=Math.max(1,Math.round(base.height*scale))
 const path=contourPath(base.paths,w,h)
 canvas.width=w;canvas.height=h
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 ctx.fillStyle='white'
 ctx.fill(path,'evenodd')
 const mask=ctx.getImageData(0,0,w,h).data
 ctx.clearRect(0,0,w,h)
 ctx.drawImage(image,0,0,w,h)
 const pixels=ctx.getImageData(0,0,w,h)
 let inside=0,outside=0,empty=0,solid=0
 for(let i=3;i<mask.length;i+=4){
  const art=pixels.data[i]>=128,hit=mask[i]>=128
  if(hit)inside++
  if(art)solid++
  if(hit===art)continue
  if(hit)empty++
  else outside++
  pixels.data.set(hit?[255,89,132,214]:[255,194,70,230],i-3)
 }
 if(!inside)throw Error()
 if($('shapeDiff').checked)ctx.putImageData(pixels,0,0)
 ctx.lineWidth=3;ctx.strokeStyle='#101328';ctx.stroke(path)
 ctx.lineWidth=1.5;ctx.strokeStyle='#69ffeb';ctx.stroke(path)
 const pct=(n,d)=>d?(100*n/d).toLocaleString('cs',{maximumFractionDigits:1})+' %':'–'
 return 'Mimo obrys: '+pct(outside,solid)+' obrázku · Prázdné uvnitř: '+pct(empty,inside)+' obrysu'
}
function clearContour(){
 $('shapePanel').hidden=true
 $('shapeCanvas').width=0
 $('shapeDiff').checked=true
 $('shapeBase').checked=false
 $('shapeText').textContent=''
 $('shapeBase').onchange=$('shapeDiff').onchange=null
}
async function compareContour(){
 clearContour()
 const image=$('pngPreview'),original=$('photo')
 try{
  await image.decode()
  const draw=()=>{
   const source=$('shapeBase').checked?original:image
   $('shapeText').textContent=($('shapeBase').checked?'Vydaný obrázek · ':'Návrh · ')+contourReport(source,active)
  }
  $('shapeBase').disabled=true
  draw()
  $('shapePanel').hidden=false
  $('shapeBase').onchange=$('shapeDiff').onchange=draw
  original.decode().then(()=>{if($('shapeBase').onchange===draw&&original.complete&&original.naturalWidth===active.width&&original.naturalHeight===active.height)$('shapeBase').disabled=false}).catch(()=>{})
  return ''
 }catch{
  clearContour()
  return ' · Porovnání obrysu není dostupné.'
 }
}
function shapeProblem(paths){
 let contact=''
 const edges=[]
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
 const sign=n=>Math.abs(n)<1e-12?0:Math.sign(n)
 const overlap=(a,b,c,d)=>Math.max(Math.min(a,b),Math.min(c,d))<=Math.min(Math.max(a,b),Math.max(c,d))
 for(const [r,p] of paths.entries()){
  let area=0
  for(let i=0;i<p.length;i++){
   const a=p[i],b=p[(i+1)%p.length],c=p[(i+2)%p.length]
   if(a[0]===b[0]&&a[1]===b[1])return 'Sousední body se překrývají.'
   if(!sign(cross(a,b,c))&&(a[0]-b[0])*(c[0]-b[0])+(a[1]-b[1])*(c[1]-b[1])>0)return 'Hrana se vrací po stejné trase.'
   area+=a[0]*b[1]-a[1]*b[0]
   for(const e of edges){
    if(e.r===r&&(i-e.i===1||i-e.i===p.length-1))continue
    if(!overlap(a[0],b[0],e.a[0],e.b[0])||!overlap(a[1],b[1],e.a[1],e.b[1]))continue
    const u=sign(cross(a,b,e.a))*sign(cross(a,b,e.b))
    const v=sign(cross(e.a,e.b,a))*sign(cross(e.a,e.b,b))
    if(u<=0&&v<=0){
     const where=' Část '+(e.r+1)+', hrana '+(e.i+1)+' a část '+(r+1)+', hrana '+(i+1)+'.'
     if(u<0&&v<0)return 'Hrany se kříží.'+where
     contact='Hrany se dotýkají.'+where
    }
   }
   edges.push({r,i,a,b})
  }
  if(!sign(area))return 'Obrys nemá plochu.'
 }
 return contact
}
let pointsDirty=false
addEventListener('beforeunload',e=>{if(pointsDirty){e.preventDefault();e.returnValue=true}})
async function editPoints(row){
 const dialog=$('pointDialog'),canvas=$('points'),ctx=canvas.getContext('2d')
 const say=text=>$('pointMsg').textContent=text
 const key={asset_id:active.id,original_sha:active.sha256,digest:row.digest}
 const history=await client.shapes(key)
 const revision=(history[0]?.revision||0)+1
 const w=canvas.width=$('shapeCanvas').width,h=canvas.height=$('shapeCanvas').height
 let paths,ring,index,drag,selected=0
 const undo=[]
 const current=()=>paths[ring][index]
 const changes=()=>!pointsDirty||confirm('Zahodit neuložené úpravy obrysu?')
 function review(){
  const problem=shapeProblem(paths)
  const report=contourReport($('pngPreview'),{...active,paths},$('reviewCanvas'))
  $('reviewText').textContent=(problem||'Bez zjištěného křížení hran.')+' '+report
 }
 function draw(){
  if(!drag)review()
  ctx.clearRect(0,0,w,h)
  ctx.drawImage($('pngPreview'),0,0,w,h)
  ctx.lineWidth=2;ctx.strokeStyle='#58ffdc';ctx.stroke(contourPath(paths,w,h))
  const radius=5*w/Math.max(1,canvas.getBoundingClientRect().width)
  for(const path of paths)for(const p of path){
   ctx.beginPath();ctx.arc(p[0]*w,p[1]*h,radius,0,2*Math.PI);ctx.fillStyle='#192531';ctx.fill();ctx.stroke()
  }
  const [x,y]=current()
  ctx.beginPath();ctx.arc(x*w,y*h,radius*1.6,0,2*Math.PI);ctx.fillStyle='#ffc659';ctx.fill()
  $('pointLabel').textContent='Část '+(ring+1)+'/'+paths.length+' · bod '+(index+1)+'/'+paths[ring].length
  $('pointUndo').disabled=!undo.length
  $('pointRemove').disabled=paths[ring].length<=3
  $('pointAdd').disabled=paths.flat().length>=512
 }
 function load(i){
  $('probe').replaceChildren();selected=i
  paths=structuredClone(history[i]?.paths||active.paths)
  ring=index=0;undo.length=0;pointsDirty=false;drag=null;say('');draw()
 }
 function snapshot(){
  undo.push({paths:structuredClone(paths),ring,index})
  if(undo.length>40)undo.shift()
  $('probe').replaceChildren();say('');pointsDirty=true
 }
 const list=$('pointHistory')
 list.replaceChildren(...history.map(v=>new Option('Verze '+v.revision)),new Option('Vydaný obrys'))
 list.onchange=()=>{if(changes())load(list.selectedIndex);else list.selectedIndex=selected}
 const pos=e=>{
  const b=canvas.getBoundingClientRect()
  return [(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height].map(x=>Math.max(0,Math.min(1,x)))
 }
 canvas.onpointerdown=e=>{
  if(!e.isPrimary)return
  const [x,y]=pos(e)
  let best=Infinity
  paths.forEach((path,r)=>path.forEach(([a,b],i)=>{
   const dist=Math.hypot((a-x)*w,(b-y)*h)
   if(dist<best){ring=r;index=i;best=dist}
  }))
  drag=best<24*w/canvas.getBoundingClientRect().width?{id:e.pointerId,moved:false}:null
  if(drag)canvas.setPointerCapture(e.pointerId)
  draw()
 }
 canvas.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return
  if(!drag.moved){snapshot();drag.moved=true}
  paths[ring][index]=pos(e);draw()
 }
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>{if(drag){drag=null;review()}}
 $('pointAdd').onclick=()=>{
  snapshot()
  const p=current(),q=paths[ring][(index+1)%paths[ring].length]
  paths[ring].splice(++index,0,p.map((n,i)=>(n+q[i])/2));draw()
 }
 $('pointRemove').onclick=()=>{snapshot();paths[ring].splice(index,1);index=0;draw()}
 $('pointUndo').onclick=()=>{({paths,ring,index}=undo.pop());draw()}
 $('pointClose').onclick=()=>{if(changes())dialog.close()}
 dialog.oncancel=e=>{if(dialog.inert||!changes())e.preventDefault()}
 dialog.onclose=()=>{$('probe').replaceChildren();pointsDirty=false;canvas.width=0;$('reviewCanvas').width=0;$('reviewText').textContent=''}
 $('pointCheck').onclick=()=>check(false)
 $('probeOpen').onclick=()=>check(true)
 async function check(probe){
  $('probe').replaceChildren()
  if(pointsDirty||selected!==0||!history.length)return say('Ulož změny a otevři poslední soukromou verzi.')
  dialog.inert=true
  say('Ověřuji soubor a obrys…')
  try{
   const current=(await publishedCatalog.current('main')).get(key.asset_id)
   if(current?.sha256!==key.original_sha)return say('Vydaný obrázek se změnil nebo byl stažen.')
   const result=await client.checkShape({p_id:key.asset_id,p_base:key.original_sha,p_digest:key.digest,p_revision:history[0].revision})
   const issue=shapeProblem(paths)
   const messages={
    stale:'Revize už není aktuální nebo je návrh v archivu.',
    png:'Soubor neprošel kontrolou PNG.',
    invalid:'Obrys má neplatné body nebo nulovou plochu.',
    intersection:'Hrany se kříží nebo dotýkají.',
    overlap:'Sousední hrany se překrývají.'
   }
   if(result!=='ok'||issue)return say(issue||messages[result]||'Výsledek kontroly není dostupný.')
   if(probe){
    const test=(await publishedCatalog.current('test')).get(key.asset_id)
    if(!test||test.sha256!==key.original_sha||test.type!==active.type||test.version!==active.version)return say('Testovací editor nemá stejný výchozí prvek.')
    const frame=document.createElement('iframe')
    frame.title='Zkouška obrysu v testovacím editoru'
    frame.style='width:100%;height:335px;border:0'
    const loaded=new Promise((resolve,reject)=>{
     const timer=setTimeout(reject,15000)
     frame.onload=()=>{clearTimeout(timer);resolve()}
    })
    frame.src='/panacek-testeditor/shape-preview.html?v=3'
    $('probe').replaceChildren(frame)
    try{
     await loaded
     const receipt={}
     const input=probe==='ready'?await readyPng(client,{...key,revision:history[0].revision},paths,current,test,active,receipt):$('pngPreview')
     const bitmap=await createImageBitmap(input)
     try{
      frame.contentWindow.previewShape({id:key.asset_id,type:test.type,version:'private-'+history[0].revision,sha256:key.digest,width:bitmap.width,height:bitmap.height,paths:structuredClone(paths)},bitmap)
     }catch(e){bitmap.close();throw e}
     const exact={...key,revision:history[0].revision}
     const button=document.createElement('button')
     button.type='button'
     const run=document.createElement('button')
     run.type='button'
     run.textContent='Načíst připravenou verzi do testeditoru'
     run.onclick=()=>check('ready')
     const stage=document.createElement('button')
     stage.type='button'
     let staged=false,approved=false
     async function refreshReview(){
      approved=(await client.review(exact)).some(r=>r.revision===exact.revision)
      const rows=await client.stage({asset_id:exact.asset_id})
      const prior=rows[0]
      staged=!!prior
      run.hidden=!approved||!prior||!Object.keys(exact).every(k=>prior[k]===exact[k])
      stage.hidden=!approved&&!staged
      stage.textContent=staged?'Odebrat z přípravy · verze '+prior.revision:'Připravit soukromě pro test'
      stage.onclick=async()=>{
       if(!frame.isConnected||pointsDirty||selected!==0||button.disabled||stage.disabled)return
       stage.disabled=button.disabled=true
       try{
        const result=await client.stage(staged?prior:exact,staged?'DELETE':'POST')
        if(result.length!==1)throw Error()
        await refreshReview()
        say(staged?'Připraveno soukromě pro test. Nic se nevydalo.':'Odebráno z přípravy.')
       }catch{stage.remove();say('Přípravu nelze ověřit. Otevři zkoušku znovu.')}
       finally{stage.disabled=button.disabled=false}
      }
      button.textContent=(approved?'Odvolat potvrzení':'Potvrdit kontrolu')+' · verze '+exact.revision
     }
     await refreshReview()
     button.onclick=async()=>{
      if(!frame.isConnected||pointsDirty||selected!==0||button.disabled)return
      button.disabled=true
      try{
       if(!approved){
        for(const stage of ['main','test']){
         const live=(await publishedCatalog.current(stage)).get(key.asset_id)
         if(live?.sha256!==key.original_sha||live.type!==active.type||live.version!==active.version)throw Error()
        }
        if(!frame.isConnected||pointsDirty||selected!==0)return
       }
       const expected=!approved
       await client.review(exact,approved?'DELETE':'POST')
       await refreshReview()
       if(approved!==expected)throw Error()
       say(approved?'Kontrola potvrzena soukromě. Nic se nevydalo.':'Potvrzení odvoláno.')
      }catch{button.remove();say('Stav nelze ověřit. Otevři zkoušku znovu.')}
      finally{button.disabled=false}
     }
     $('probe').append(button,stage,run)
     if(probe==='ready'&&test.type==='block'&&receipt.staged_at){
      const save=document.createElement('button')
      save.type='button'
      save.disabled=true
      save.textContent='Ujdi pár kroků a skoč na bloku'
      frame.contentWindow.addEventListener('block-tested',()=>{
       save.disabled=false
       save.textContent='Uložit výsledek pohybové zkoušky'
      },{once:true})
      save.onclick=async()=>{
       if(save.disabled||pointsDirty||selected!==0||!frame.isConnected)return
       save.disabled=true
       try{
        await client.motion({...exact,...receipt,model:'block-v1'})
        save.textContent='Pohybová zkouška uložena'
        const verify=document.createElement('button')
        verify.type='button'
        verify.textContent='Ověřit kompatibilitu bloku'
        verify.onclick=async()=>{
         if(!frame.isConnected||pointsDirty||selected!==0)return
         verify.disabled=true
         verify.textContent='Kontroluji oba katalogy a hru…'
         try{
          await checkCompatibility(exact,active,receipt,paths)
          await client.candidate({...exact,...receipt})
          const target={...exact,...receipt}
          const list=await client.edition({asset_id:exact.asset_id})
          if(list.length>1||!frame.isConnected)throw Error()
          const prior=list[0]
          verify.textContent=prior?'Stáhnout z testu · verze '+prior.revision:'Vydat soukromě do testu'
          verify.disabled=false
          verify.onclick=async()=>{
           if(verify.disabled||!frame.isConnected||pointsDirty||selected!==0)return
           verify.disabled=true
           try{
            if(!prior)await checkCompatibility(exact,active,receipt,paths)
            if(!frame.isConnected||pointsDirty||selected!==0)return
            const rows=await client.edition(prior?{asset_id:exact.asset_id,edition:prior.edition}:target,prior?'DELETE':'POST')
            const changed=rows[0]
            const matches=(r,v)=>r&&r.edition===v.edition&&r.digest===v.digest&&r.original_sha===v.original_sha&&r.revision===v.revision
            if(rows.length!==1||!changed?.edition||!matches(changed,prior||{...target,edition:changed.edition})||changed.staged_at!==(prior||target).staged_at)throw Error()
            verify.textContent='Ověřuji dostupnost v testeditoru…'
            const [saved,visible]=await Promise.all([
             client.edition({asset_id:exact.asset_id}),client.visibleEdition(exact.asset_id)
            ])
            if(prior){
             if(saved.length||visible.length)throw Error()
            }else{
             if(saved.length!==1||!matches(saved[0],changed)||saved[0].staged_at!==target.staged_at)throw Error()
             if(!visible.length){
              verify.textContent='Uloženo, ale testeditor vydání nepotvrdil. Ověř přístup k testu.'
              return
             }
             if(visible.length!==1||visible[0].asset_id!==exact.asset_id||!matches(visible[0],changed))throw Error()
             await checkCompatibility(exact,active,receipt,paths,{
              ready:async()=>{
               const files=await client.testedPng(exact.asset_id,changed.edition)
               if(files.length!==1||!matches(files[0],changed)||files[0].asset_id!==exact.asset_id)throw Error()
               const finalRows=await client.edition({asset_id:exact.asset_id})
               if(finalRows.length!==1||!matches(finalRows[0],changed))throw Error()
               return [{...files[0],staged_at:finalRows[0].staged_at}]
              }
             })
            }
            verify.textContent=prior?'Staženo z testu':'Vydáno · testeditor → Zálohy'
           }catch{verify.textContent='Stav nelze potvrdit. Načti přípravu znovu.'}
          }

         }catch(error){
          verify.disabled=false
          verify.textContent=({candidate:'Server nepotvrdil tuto přípravu',size:'Rozměry PNG se liší',engine:'Výpočet obrysu nelze potvrdit',catalog:'Katalogy se liší'})[error.message]||'Ověření selhalo'
          verify.textContent+=' · zkusit znovu'
         }
        }
        if(frame.isConnected)$('probe').append(verify)
       }catch{save.textContent='Výsledek nelze ověřit. Načti přípravu znovu.'}
      }
      $('probe').append(save)
     }
     frame.scrollIntoView({block:'nearest'})
     return say((probe==='ready'?'Načteno z přípravy · verze ':'Soukromá zkouška obrysu · verze ')+history[0].revision+'. Bez zápisu do levelu.')
    }catch{frame.remove();return say('Testovací editor nemohl náhled otevřít.')}
   }
   say('Kontrola verze '+history[0].revision+' prošla. Zbývá ověřit chování ve hře. Nic se nevydalo.')
  }catch{say('Kontrolu nelze dokončit. Ověř připojení a přihlášení.')}
  finally{dialog.inert=false}
 }
 $('pointSave').onclick=async()=>{
  if(paths.some(p=>new Set(p.map(String)).size<3))return say('Každá část potřebuje tři různé body.')
  const issue=shapeProblem(paths)
  if(issue&&!confirm(issue+' Uložit pouze jako rozpracovaný soukromý návrh?'))return
  dialog.inert=true
  try{
   const [saved]=await client.shapes(key,{...key,revision,paths})
   if(saved.revision!==revision)throw Error()
   dialog.close()
   $('pngStatus').textContent='Uložena soukromá verze obrysu '+revision+'.'
  }catch(e){say(e.message==='HTTP 409'?'Existuje novější verze. Otevři úpravy znovu.':'Uložení se nepotvrdilo. Zkontroluj připojení a obrys.')}
  finally{dialog.inert=false}
 }
 dialog.showModal()
 load(0)
}
{
 const panel=document.createElement('details'),summary=document.createElement('summary'),body=document.createElement('div')
 summary.textContent='Soukromé obrysy ze Sites · V85'
 panel.append(summary,body)
 $('outsideOpen').after(panel)
 let request=0
 panel.ontoggle=async()=>{
  const ticket=++request
  body.replaceChildren()
  if(!panel.open||!client)return
  body.textContent='Načítám návrhy…'
  try{
   const rows=await client.geometryV85()
   if(ticket!==request||!panel.isConnected||!panel.open)return
   const cards=document.createDocumentFragment()
   for(const {source_id,revision,payload} of rows){
    const key=source_id.slice(9)
    const art=items.find(x=>'art:'+x.id===key&&x.version===payload.reference)
    const card=document.createElement('article'),heading=document.createElement('h3'),info=document.createElement('p')
    heading.textContent=(art?.name||key.split(':').slice(1).join(':'))+' · revize '+revision
    const canvas=document.createElement('canvas')
    canvas.width=800
    canvas.height=art?Math.round(800*art.height/art.width):480
    canvas.style.cssText='background:#16152a;display:block;width:100%;max-width:620px;height:auto'
    const ctx=canvas.getContext('2d')
    function draw(paths,color,closed){
     ctx.lineWidth=4
     ctx.strokeStyle=color
     ctx.setLineDash(closed?[]:[12,6])
     for(const path of paths){
      ctx.beginPath()
      for(const [i,[x,y]] of path.entries()){
       if(!Number.isFinite(x)||!Number.isFinite(y))throw Error()
       ctx[i?'lineTo':'moveTo'](8+x*(canvas.width-16),8+y*(canvas.height-16))
      }
      if(closed)ctx.closePath()
      ctx.stroke()
     }
    }
    draw(payload.paths,'#ffc766',true)
    draw(payload.walkPaths||[],'#65e8ff',false)
    info.textContent='Pouze náhled návrhu · zlatá čára označuje obrys. '+(payload.walkPaths?.length?'Modrá přerušovaná čára označuje cestu chůze.':'Samostatná cesta chůze není uložená.')+(art?'':' Schematický náhled bez podkladu.')
    canvas.setAttribute('aria-label',heading.textContent)
    card.append(heading,canvas,info)
    cards.append(card)
    if(art){
     const img=new Image()
     img.onload=()=>{
      if(ticket!==request||!card.isConnected)return
      ctx.globalCompositeOperation='destination-over'
      ctx.drawImage(img,8,8,canvas.width-16,canvas.height-16)
     }
     img.onerror=()=>{info.textContent+=' Podklad se nepodařilo načíst.'}
     img.src=photo(art)
    }
   }
   body.replaceChildren(rows.length?cards:'Žádné dostupné návrhy.')
  }catch{if(ticket===request)body.textContent='Návrhy se nepodařilo načíst. Zavři a znovu otevři náhled.'}
 }
}
{
 const node=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text})
 const panel=node('details'),title=node('summary','Soukromá nastavení ze Sites · V85'),body=node('div')
 panel.id='privateSettings'
 panel.append(title,body)
 $('outsideOpen').after(panel)
 const normalize=value=>value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
 let generation=0
 panel.ontoggle=async()=>{
  const ticket=++generation
  body.replaceChildren()
  if(!panel.open||!client)return
  body.textContent='Načítám nastavení…'
  try{
   const rows=await client.metadataV85()
   if(ticket!==generation||!panel.isConnected||!panel.open)return
   if(rows.length!==190||new Set(rows.map(r=>r.source_id)).size!==190)throw Error()
   const search=node('input'),filter=node('select'),total=node('p'),results=node('div')
   search.type='search'
   search.placeholder='Hledat název, štítek nebo funkci'
   search.setAttribute('aria-label',search.placeholder)
   filter.setAttribute('aria-label','Dostupnost ve V85')
   const status=({payload:p,unavailable})=>p.archived?'Archiv':unavailable?'Bez dostupné verze':
    p.main&&p.test?'Oba editory':p.main?'Ostrý editor':p.test?'Testovací editor':'Vypnuto'
   filter.add(new Option('Všechny stavy',''))
   for(const label of new Set(rows.map(status)))filter.add(new Option(label,label))
   function caption(id){
    if(!id)return ''
    try{
     const pair=JSON.parse(decodeURIComponent(id.slice(id.indexOf(':')+1)))
     if(Array.isArray(pair)&&pair.length===2&&typeof pair[1]==='string'&&pair[1])return pair[1]
    }catch{}
    return id
   }
   const facets=[['sectionId','Sekce'],['categoryId','Kategorie'],['subId','Podskupina'],['themeId','Sada'],['typeId','Funkce']].map(([key,title])=>{
    const select=node('select')
    select.setAttribute('aria-label',title+' ve V85')
    select.add(new Option(title+' · vše',''))
    const values=new Set(rows.map(r=>caption(r.payload[key])||'Bez zařazení'))
    for(const v of [...values].sort((a,b)=>a.localeCompare(b,'cs')))select.add(new Option(v,v))
    select.onchange=draw
    return {key,title,select}
   })
   const reset=node('button','Zrušit filtry')
   reset.type='button'
   reset.onclick=()=>{
    search.value=filter.value=''
    for(const {select} of facets)select.value=''
    draw()
   }
   const records=rows.map(row=>{
    const p=row.payload
    const label=status(row)
    const fields=[...facets.map(({key,title})=>[title,caption(p[key])]),['Štítky',p.tags.join(', ')],['Popis',p.description],['Poznámky',p.notes],['ID',row.source_id.slice(5)],['Revize',row.revision]]
    const name=p.name||row.source_id.slice(5)
    return {p,name,label,fields,match:normalize([name,...fields.map(f=>f[1])].join(' '))}
   }).sort((a,b)=>a.name.localeCompare(b.name,'cs'))
   function draw(){
    const query=normalize(search.value.trim())
    const visible=records.filter(r=>(!filter.value||r.label===filter.value)&&r.match.includes(query)&&facets.every(({key,select})=>!select.value||(caption(r.p[key])||'Bez zařazení')===select.value))
    total.textContent=visible.length+' z '+records.length+' · Stav při přenosu, pouze ke čtení'
    results.replaceChildren()
    for(const r of visible){
     const card=node('details')
     card.append(node('summary',r.name+' · '+r.label))
     card.ontoggle=()=>{
      if(!card.open||card.children.length>1)return
      const dl=node('dl')
      for(const [k,v] of r.fields)if(v)dl.append(node('dt',k),node('dd',String(v)))
      card.append(dl)
     }
     results.append(card)
    }
   }
   search.oninput=filter.onchange=draw
   const backup=node('details'),save=node('button','Stáhnout soukromou zálohu'),report=node('p')
   save.type='button'
   report.setAttribute('role','status')
   backup.append(node('summary','Záloha nastavení V85'),node('p','Soubor obsahuje i soukromé poznámky. Ulož ho bezpečně. Zahrnuje všech 190 nastavení a 2 obrysy bez ohledu na filtry. Neobsahuje obrázky ani historii.'),save,report)
   save.onclick=async()=>{
    if(save.disabled)return
    save.disabled=true
    report.textContent='Ověřuji úplnost…'
    try{
     const geometry=await client.geometryV85()
     if(ticket!==generation||!panel.open||!save.isConnected)return
     function collect(source,count,prefix){
      if(source.length!==count||new Set(source.map(r=>r.source_id)).size!==count)throw Error()
      return source.map(({source_id,revision,payload,unavailable})=>{
       if(!source_id.startsWith(prefix)||!Number.isSafeInteger(revision)||revision<1||!payload||typeof payload!=='object'||Array.isArray(payload))throw Error()
       const item={source_id,revision,payload}
       if(prefix==='meta:'){
        if(typeof unavailable!=='boolean')throw Error()
        item.unavailable=unavailable
       }
       return item
      })
     }
     const data=JSON.stringify({format:'studio-v85-1',metadata:collect(rows,190,'meta:'),geometry:collect(geometry,2,'geometry:')})
     const file=new Blob([data],{type:'application/json'})
     const digest=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())))
     if(ticket!==generation||!panel.open||!save.isConnected)return
     const a=node('a')
     a.href=URL.createObjectURL(file)
     a.download='studio-v85-'+digest+'.json'
     backup.append(a)
     a.click()
     a.remove()
     setTimeout(()=>URL.revokeObjectURL(a.href),60000)
     report.textContent='Záloha připravena. Zkontroluj stažené soubory.'
    }catch{report.textContent='Záloha není úplná. Soubor se nevytvořil.'}
    finally{save.disabled=false}
   }
   body.replaceChildren(backup,search,filter,...facets.map(f=>f.select),reset,total,results)
   draw()
  }catch{if(ticket===generation)body.textContent='Nastavení není dostupné celé. Zkus přehled znovu otevřít.'}
 }
}
$('original').onclick=async()=>{
 const r=active,button=$('original')
 button.disabled=true
 $('originalStatus').textContent='Ověřuji vydané PNG…'
 try{
  const current=(await publishedCatalog.current('main')).get(r.id)
  if(!current||current.sha256!==r.sha256||current.version!==r.version)throw Error()
  const res=await fetch(photo(r),{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(30000)})
  if(!res.ok)throw Error()
  const bytes=new Uint8Array(await res.arrayBuffer())
  if(hex(bytes.slice(0,8))!=='89504e470d0a1a0a'||hex(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)))!==r.sha256)throw Error()
  const blob=new Blob([bytes],{type:'image/png'})
  const image=await createImageBitmap(blob)
  try{
   if(image.width!==current.width||image.height!==current.height)throw Error()
  }finally{image.close()}
  if(active!==r||!button.getClientRects().length)return
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob)
  a.download=r.sha256+'.png'
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
  $('originalStatus').textContent='Vydané PNG ověřeno.'
 }catch{
  if(active===r)$('originalStatus').textContent='PNG nelze ověřit. Obnov katalog a zkus to znovu.'
 }finally{button.disabled=false}
};{
 const panel=document.createElement('details'),summary=document.createElement('summary'),body=document.createElement('div')
 panel.id='sourceIndex'
 summary.textContent='Originály · soukromý GitHub'
 panel.append(summary,body)
 $('privateSettings').before(panel)
 let generation=0
 panel.ontoggle=async()=>{
  const token=++generation
  body.replaceChildren()
  if(!panel.open||!client)return
  body.textContent='Načítám rejstřík…'
  try{
   const rows=await client.sourceIndex()
   if(!panel.open||!panel.isConnected||generation!==token)return
   if(rows.length!==1)throw Error()
   const {repository,pages}=rows[0]
   if(!/^[a-z0-9-]+\/[a-z0-9-]+$/i.test(repository)||pages.length!==92||new Set(pages.map(r=>r[0])).size!==92)throw Error()
   const select=document.createElement('select'),list=document.createElement('div')
   select.setAttribute('aria-label','Zdroj originálů')
   const link=(file,label)=>{
    const a=document.createElement('a')
    a.href='https://github.com/'+repository+'/blob/main/izolace/originaly/'+file
    a.target='_blank';a.rel='noopener noreferrer'
    a.textContent=label
    return a
   }
   const groups=new Map()
   for(const [file,title] of pages){
    if(!/^[a-z0-9-]+-[0-9]{2}\.md$/.test(file)||typeof title!=='string')throw Error()
    const group=file.slice(0,-6)
    if(!groups.has(group)){
     groups.set(group,[])
     select.add(new Option(group,group))
    }
    groups.get(group).push(link(file,title))
   }
   select.onchange=()=>list.replaceChildren(...groups.get(select.value))
   select.onchange()
   body.replaceChildren('Ke stažení potřebuješ přístup k soukromému repozitáři.',link('README.md','Všechny originály ↗'),select,list)
  }catch{
   if(token===generation)body.textContent='Rejstřík není pro tento účet dostupný nebo se ho nepodařilo načíst.'
  }
 }
}
