// Private test adapter. Credentials and token stay in memory.
const base='https://hgvyyoghbbharjleezsd.supabase.co'
export async function connect(key,email,password){
  if(!key.startsWith('sb_publishable_')) throw Error('Klíč pilotu')
  const headers={apikey:key,'Content-Type':'application/json'}
  async function call(path,method='GET',body){
    const r=await fetch(base+path,{method,headers,body:JSON.stringify(body),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000)})
    if(!r.ok)throw Error('HTTP '+r.status)
    return JSON.parse((await r.text())||'null')
  }
  const auth=await call('/auth/v1/token?grant_type=password','POST',{email,password})
  headers.Authorization='Bearer '+auth.access_token
  if(await call('/rest/v1/rpc/can_backup_main','POST',{})!==true){await call('/auth/v1/logout?scope=local','POST');throw Error('Chybí oprávnění')}
  headers.Prefer='return=representation'
  const table='/rest/v1/main_drafts'
  const filter='?owner_id=eq.'+auth.user.id
  function where(id){
    if(!/^[0-9a-f-]{36}$/.test(id))throw Error('ID')
    return filter+'&id=eq.'+id
  }
  return {
    uid:auth.user.id,
    metadataV85:()=>call('/rest/v1/studio_v85_metadata'+filter+'&select=source_id,revision,payload,unavailable&order=source_id.asc'),
    geometryV85:()=>call('/rest/v1/studio_v85_geometry'+filter+'&select=source_id,revision,payload&order=source_id.asc'),
    publish:body=>call('/rest/v1/rpc/publish_studio','POST',body),testList:()=>call('/rest/v1/pilot_levels'+filter+'&stage=eq.test&select=id,name,revision,updated_at&order=updated_at.desc'),
    async testRead(id,rev){
      if(!Number.isInteger(rev))throw Error()
      const [row]=await call('/rest/v1/pilot_levels'+where(id)+'&stage=eq.test&revision=eq.'+rev+'&select=id,name,revision,level_json')
      if(!row||row.id!==id||row.revision!==rev)return null
      const level=JSON.parse(row.level_json)
      if(level.category!=='test'||!Array.isArray(level.blocks)||!Array.isArray(level.objects))throw Error()
      return {name:row.name,level}
    },
    checkShape:body=>call('/rest/v1/rpc/check_studio_shape','POST',body),
    review:(key,method='GET')=>{
      const q=new URLSearchParams({select:'revision'})
      if(method!=='POST')for(const [k,v] of Object.entries(key))q.set(k,'eq.'+v)
      return call('/rest/v1/studio_reviews?'+q,method,method==='POST'?key:undefined)
    },
    motion:async body=>{
      const q=new URLSearchParams({select:'revision'})
      for(const [k,v] of Object.entries(body))q.set(k,'eq.'+v)
      const url='/rest/v1/studio_motion'
      if(!(await call(url+'?'+q)).length)await call(url+'?select=revision','POST',body)
      if((await call(url+'?'+q)).length!==1)throw Error()
    },
    testedPng:(id,edition)=>call('/rest/v1/studio_test_blocks?'+new URLSearchParams({select:'asset_id,edition,revision,digest,original_sha,image,paths',asset_id:'eq.'+id,edition:'eq.'+edition})),
    sourceIndex:()=>call('/rest/v1/studio_source_index'+filter+'&select=repository,pages'),
    visibleEdition:id=>call('/rest/v1/studio_test_blocks?'+new URLSearchParams({select:'asset_id,edition,revision,digest,original_sha',asset_id:'eq.'+id})),
    edition:(key,method='GET')=>{
      const q=new URLSearchParams({select:'edition,revision,digest,original_sha,staged_at'})
      if(method!=='POST')for(const [k,v] of Object.entries(key))q.set(k,'eq.'+v)
      return call('/rest/v1/studio_test_editions?'+q,method,method==='POST'?key:undefined)
    },
    candidate:async key=>{
      const fields=['asset_id','original_sha','digest','revision','staged_at']
      const q=new URLSearchParams({select:fields.join(',')})
      for(const k of fields)q.set(k,'eq.'+key[k])
      const rows=await call('/rest/v1/studio_block_candidates?'+q)
      if(rows.length!==1||fields.some(k=>rows[0][k]!==key[k]))throw Error('candidate')
    },
    ready:key=>{
      const q=new URLSearchParams({select:'asset_id,original_sha,digest,revision,staged_at,image,paths'})
      for(const k of ['asset_id','original_sha','digest','revision'])q.set(k,'eq.'+key[k])
      return call('/rest/v1/studio_stage_ready?'+q)
    },
    stage:(key,method='GET')=>{ key={...key};
      const q=new URLSearchParams({select:'asset_id,original_sha,digest,revision'})
      if(method==='GET')delete key.revision; if(method!=='POST')for(const [k,v] of Object.entries(key))q.set(k,'eq.'+v)
      return call('/rest/v1/studio_stage?'+q,method,method==='POST'?key:undefined)
    },
    shapes:(key,body)=>{
      if(body)return call('/rest/v1/studio_shapes?select=revision','POST',body)
      const q=new URLSearchParams({select:'revision,paths',order:'revision.desc'})
      for(const [k,v] of Object.entries(key))q.set(k,'eq.'+v)
      return call('/rest/v1/studio_shapes?'+q)
    },
    pngIndex:offset=>call('/rest/v1/studio_png?select=asset_id,original_sha,digest,archived,created_at&order=asset_id,original_sha,digest&limit=100&offset='+offset),
    png:(r,archived,digest,method='GET',body,older=false)=>{
      const q=new URLSearchParams({select:method==='GET'&&digest?'image':'digest,created_at,original_sha'})
      if(method!=='POST'){
        q.set('asset_id','eq.'+r.id)
        q.set('original_sha',(older?'neq.':'eq.')+r.sha256)
        q.set('archived','eq.'+archived)
        if(digest)q.set('digest','eq.'+digest)
        if(method==='GET')q.set('order','created_at.desc')
      }
      return call('/rest/v1/studio_png?'+q,method,body)
    },studioHeads:()=>call('/rest/v1/studio_latest?select=asset_id,original_sha,title,tags,section,subgroup,revision'),
    studioHistory:id=>call('/rest/v1/studio_versions?select=asset_id,title,tags,section,subgroup,note,revision,created_at,original_sha&asset_id=eq.'+encodeURIComponent(id)+'&order=revision.desc'),
    studioSave:body=>call('/rest/v1/studio_versions','POST',body),
    mapList:()=>call('/rest/v1/map_releases?select=world,slot,name,level_id'),
    changeMap:body=>call('/rest/v1/rpc/edit_map_release','POST',body),
    async update(id,revision,{name,level}){
      if(!Number.isSafeInteger(revision)||revision<1)throw Error('revision')
      const level_json=JSON.stringify(level)
      if(new TextEncoder().encode(level_json).length>1000000)throw Error('size')
      const [row]=await call(table+where(id)+'&revision=eq.'+revision,'PATCH',{name,level_json,revision:revision+1})
      if(!row||row.revision!==revision+1)throw Error('conflict')
      return row.revision
    },
    list:()=>call(table+filter+'&select=id,name,revision,updated_at&order=updated_at.desc'),
    async read(id){
      const [row]=await call(table+where(id))
      if(!row)throw Error('Nenalezeno')
      return {id,name:row.name,level:JSON.parse(row.level_json),revision:row.revision}
    },
    async copy({name,level}){
      if(!Array.isArray(level.blocks)||!Array.isArray(level.objects))throw Error('Level')
      const id=crypto.randomUUID()
      const [row]=await call(table,'POST',{id,name,level_json:JSON.stringify(level)})
      if(row.id!==id||row.revision!==1)throw Error('Nepotvrzeno')
      return id
    },
    async logout(){
      try{await call('/auth/v1/logout?scope=local','POST')}finally{delete headers.Authorization}
    }
  }
}
