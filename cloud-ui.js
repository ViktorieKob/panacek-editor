import {connect} from './pages-cloud.mjs?v=fromtest1'
const key='sb_publishable_rW6Lj-Z98gGednMnbMy1Yg_cPqZT4n6'
const el=id=>document.getElementById(id)
const prefix='panacek-editor-v1:'
let client
const message=text=>document.querySelector('output').textContent=text
const local=id=>JSON.parse(localStorage.getItem(prefix+id))
function fill(id,rows){
  const select=el(id)
  select.replaceChildren(...rows.map(r=>new Option(r.name+' · '+new Date(r.updated_at).toLocaleString('cs'),r.id)))
  if(!rows.length)select.add(new Option('Zatím prázdné',''))
  select.disabled=!rows.length
}
async function refresh(){
  fill('remote',await client.list())
  reloadLocal()
}
function bind(id,event,action){
  el(id).addEventListener(event,async e=>{
    e.preventDefault()
    document.querySelectorAll('button').forEach(b=>b.disabled=true)
    message('Pracuji…')
    try{await action()}catch(error){
      message(id==='login'?'Přihlášení se nezdařilo. Ověř údaje a oprávnění.':'Operace se nezdařila. Zkontroluj seznam kopií, připojení a přihlášení.')
    }finally{
      document.querySelectorAll('button').forEach(b=>b.disabled=false)
      el('disable').disabled=el('enable').disabled=el('upload').disabled=!el('local').value
      el('continue').disabled=el('restore').disabled=!el('remote').value
    }
  })
}
bind('login','submit',async()=>{
  const [email,pw]=el('login').querySelectorAll('input')
  try{
    client=await connect(key,email.value.trim(),pw.value)
    await refresh()
    el('account').textContent=email.value
    el('login').hidden=true
    el('workspace').hidden=el('logout').hidden=false
    message('Přihlášeno');resume()
  }catch(e){if(client)await client.logout();client=null;throw e}
  finally{pw.value=''}
})
bind('upload','click',async()=>{
  const src=local(el('local').value)
  const id=await client.copy(src)
  await refresh()
  el('remote').value=id
  message('Záloha vytvořena.')
})
bind('restore','click',()=>restore(false))
bind('continue','click',()=>restore(true))
async function restore(sync){
  const {name,level,id:remoteId,revision}=await client.read(el('remote').value)
  if(!Array.isArray(level.blocks)||!Array.isArray(level.objects))throw Error()
  const id=crypto.randomUUID()
  localStorage.setItem(prefix+id,JSON.stringify({id,name:name.slice(0,86)+' (obnoveno)',level,category:level.category,revision:1,updated_at:new Date().toISOString()}))
  if(sync){link(id,remoteId,revision,1);report('Cloud · uloženo')}
  await refresh()
  el('local').value=id
  message('Kopie byla obnovena do zařízení.')
}
bind('logout','click',async()=>{
  tests.clear()
  el('tests').replaceChildren()
  el('tests').hidden=el('tests-copy').hidden=true
  try{await client.logout();message('Odhlášeno')}
  finally{
    for(const timer of waiting.values())clearTimeout(timer)
    waiting.clear()
    report('Hlavní · místní ukládání')
    client=null
    el('account').textContent=''
    el('workspace').hidden=el('logout').hidden=true
    el('login').hidden=false
    el('login').reset()
    fill('local',[]);fill('remote',[])
  }
})
addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
el('login').querySelector('button').disabled=false

const embedded=parent!==window
function report(text){
  el('sync-state').textContent=text
  if(embedded)parent.postMessage({type:'cloud-status',text},location.origin)
}
const ownerKey=()=> 'ps-main-sync-v1:'+client.uid+':'
const linkKey=id=>ownerKey()+id
function link(id,cloudId,revision,localRevision){
  localStorage.setItem(linkKey(id),JSON.stringify({cloudId,revision,localRevision}))
}
const waiting=new Map()
function queue(id,delay=1500){
  if(!embedded || !client || el('workspace').hidden || !localStorage.getItem(linkKey(id)))return
  const account=client
  const key=linkKey(id)
  if(waiting.has(key))clearTimeout(waiting.get(key))
  report('Cloud · čeká na uložení')
  waiting.set(key,setTimeout(async()=>{
    waiting.delete(key)
    async function run(){
      if(client!==account)return
      const row=local(id), binding=JSON.parse(localStorage.getItem(key))
      if(!binding||!row)return
      if(row.revision>binding.localRevision){
        const revision=await account.update(binding.cloudId,binding.revision,row)
        localStorage.setItem(key,JSON.stringify({...binding,revision,localRevision:row.revision}))
      }
      if(client===account)report(waiting.size?'Cloud · čeká na uložení':'Cloud · uloženo')
    }
    try{
      if(navigator.locks)await navigator.locks.request(key,run)
      else await run()
    }catch(error){
      if(client!==account)return
      if(error.message==='conflict')report('Cloud · konflikt, vytvoř novou kopii')
      else if(error.message==='HTTP 401')report('Cloud · přihlas se znovu')
      else if(error.message==='size')report('Cloud · level přesahuje 1 MB')
      else{
        queue(id,30000)
        report('Jen místně · zkusím znovu')
      }
    }
  },delay))
}
function resume(){
  if(!embedded||!client||el('workspace').hidden)return
  for(const key of Object.keys(localStorage).filter(k=>k.startsWith(ownerKey()))){
    const id=key.slice(ownerKey().length)
    if(local(id)?.revision>JSON.parse(localStorage.getItem(key)).localRevision)queue(id,0)
  }
}
function reloadLocal(){
  const before=el('local').value
  fill('local',Object.keys(localStorage).filter(k=>k.startsWith(prefix)).map(k=>local(k.slice(prefix.length))))
  if(before && local(before))el('local').value=before
  el('upload').disabled=el('enable').disabled=!el('local').value
}
addEventListener('online',resume)
addEventListener('message',e=>{
  if(!embedded||e.origin!==location.origin||e.source!==parent||!client||el('workspace').hidden)return
  if(e.data?.type==='saved')queue(e.data.id)
  if(e.data?.type==='refresh-local')reloadLocal()
})
el('auto').hidden=el('switches').hidden=el('continue').hidden=!embedded
bind('enable','click',async()=>{
  const row=local(el('local').value)
  const id=await client.copy(row)
  link(row.id,id,1,row.revision)
  report('Cloud · uloženo')
  await refresh()
  el('remote').value=id
  message('Automatické ukládání zapnuto pro '+row.name)
  resume()
})
bind('disable','click',async()=>{
  const key=linkKey(el('local').value)
  clearTimeout(waiting.get(key));waiting.delete(key)
  if(navigator.locks)await navigator.locks.request(key,()=>localStorage.removeItem(key))
  else localStorage.removeItem(key)
  report('Vybraný level · jen místně')
  message('Další změny tohoto levelu zůstanou v zařízení.')
})
for(const id of ['world','slot'])for(let i=1;i<=10;i++)el(id).add(new Option(i,i))
async function changeMap(remove){
 const w=Number(el('world').value),s=Number(el('slot').value)
 const target='Svět '+w+' · místo '+s
 const existing=(await client.mapList()).find(r=>r.world===w&&r.slot===s)
 if(remove&&!existing)return message(target+' je prázdné.')
 if(!remove&&existing)return message(target+' už obsahuje '+existing.name+'. Nejprve level stáhni z mapy.')
 if(!remove&&!el('remote').value)return message('Nejdřív vytvoř a vyber cloudovou zálohu.')
 const row=remove?null:await client.read(el('remote').value)
 if(row&&row.level.category!=='live')return message('Testovací level nelze vydat. Vyber zálohu ostrého levelu.')
 if(row){
   const problem=await checkArtwork(row.level)
   if(problem)return message(problem)
 }
 if(!confirm(target+'\n'+(remove?'Stáhnout z mapy '+existing.name+'? Soukromá záloha zůstane.':
 'Veřejně vydat celou cloudovou kopii „'+row.name+'“ (revize '+row.revision+') včetně textů a dat levelu? Zkontroluj, že neobsahuje soukromé údaje.')))return message('Zrušeno.')
 try{
   await client.changeMap({w,s,draft:row?.id??null,rev:row?.revision??null,remove_id:existing?.level_id??null})
   message(target+(remove?' · staženo z mapy.':' · vydáno. Znovu otevři mapu ve hře.'))
 }catch{message('Změna nebyla potvrzena. Zkontroluj mapu a aktuální zálohu.')}
}
bind('publish','click',()=>changeMap(false))
bind('withdraw','click',()=>changeMap(true))
const tests=new Map()
bind('tests-list','click',async()=>{
 const rows=await client.testList()
 tests.clear()
 for(const r of rows)tests.set(r.id,r.revision)
 fill('tests',rows)
 el('tests').hidden=el('tests-copy').hidden=!rows.length
 message(rows.length?'Vyber zálohu pro místní kopii.':'Nemáš testovací zálohy.')
})
bind('tests-copy','click',async()=>{
 const source=el('tests').value
 const row=await client.testRead(source,tests.get(source))
 if(!row)return message('Záloha se změnila. Načti seznam znovu.')
 if(!confirm('Převést „'+row.name+'“ na nový místní level hlavního editoru? Testovací záloha zůstane zachovaná. Nic se nevydá.'))return message('Zrušeno.')
 const id=crypto.randomUUID()
 const name=row.name.slice(0,88)+' (z testu)'
 localStorage.setItem(prefix+id,JSON.stringify({id,name,category:'live',level:{...row.level,category:'live'},revision:1,updated_at:new Date().toISOString()}))
 reloadLocal()
 el('local').value=id
 el('remote').selectedIndex=-1
 message('Vytvořena místní kopie. Zkontroluj ji v Levelech. Pro vydání vytvoř samostatnou zálohu.')
})
async function checkArtwork(level){
 const refs=[],stack=[level]
 while(stack.length){
  const node=stack.pop()
  if(!node||typeof node!=='object')continue
  if(node.studioArt!=null)refs.push(node.studioArt)
  for(const child of Object.values(node))if(child&&typeof child==='object')stack.push(child)
 }
 if(!refs.length)return ''
 async function verified(path,hash){
  const response=await fetch(path,{cache:'no-cache',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(20000)})
  if(!response.ok)throw Error()
  const bytes=await response.arrayBuffer()
  const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
  if(!actual.startsWith(hash))throw Error()
  return bytes
 }
 try{
  message('Ověřuji grafiku v hlavním editoru…')
  const source=await fetch('./level-editor.js',{cache:'no-cache',redirect:'error',signal:AbortSignal.timeout(15000)})
  if(!source.ok)throw Error()
  const links=[...(await source.text()).matchAll(/fetch\("(\/panacek-editor\/catalog-([a-f0-9]{16})\.json)"/g)]
  if(links.length!==1)throw Error()
  const catalog=JSON.parse(new TextDecoder().decode(await verified(links[0][1],links[0][2])))
  const items=new Map(catalog.artwork.map(r=>[r.id,r]))
  if(catalog.stage!=='main'||items.size!==catalog.artworkCount)throw Error()
  const images=new Map()
  for(const ref of refs){
   const r=items.get(ref.id)
   if(!r||r.archived||r.disabled||r.hidden||r.locked||r.enabled===false||r.available===false||r.main===false||r.id.endsWith('-skin-archive'))
    return 'Vydání zastaveno. V hlavním katalogu není dostupný prvek '+String(ref.id||'bez ID').slice(0,160)+'.'
   if(!/^[a-f0-9]{64}$/.test(r.sha256)||['type','version','sha256','width','height'].some(k=>r[k]!==ref[k])||JSON.stringify(r.paths)!==JSON.stringify(ref.paths))
    return 'Vydání zastaveno. Zkontroluj verzi a obrys prvku '+r.name+'.'
   images.set(r.sha256,r.name)
  }
  for(const [hash,name] of images){
   try{await verified('/panacek-grafika/'+hash+'.png',hash)}
   catch{return 'Nepodařilo se ověřit obrázek '+name+'. Vydání zastaveno.'}
  }
  return ''
 }catch{return 'Hlavní katalog se nepodařilo ověřit. Vydání zastaveno.'}
}

