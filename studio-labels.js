window.applyStudioLabels=((get)=>async(rows,stage)=>{
 try{
  const res=await get('https://hgvyyoghbbharjleezsd.supabase.co/rest/v1/studio_public?stage=eq.'+stage+'&order=asset_id',{
   headers:{apikey:'sb_publishable_rW6Lj-Z98gGednMnbMy1Yg_cPqZT4n6'},credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(4500)})
  if(!res.ok)return
  const byId=new Map(rows.map(r=>[r.id,r]))
  for(const v of await res.json()){
   const r=byId.get(v.asset_id)
   if(!r||v.stage!==stage||v.original_sha!==r.sha256)continue
   const fields={name:v.title,section:v.section,group:v.subgroup,tags:v.tags}
   if([v.title,...v.tags].some(t=>/[<>"'&]/.test(t))||!discovery.valid({...r,...fields}))continue
   Object.assign(r,fields,{publishedLabel:v.revision})
  }
 }catch{console.warn('Popisy Studia nejsou dostupné.')}
})(window.fetch.bind(window))
