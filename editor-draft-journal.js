"use strict";

// v2. Each page instance owns its records; a cross-tab pointer is only a
// convenience, never the only copy. No record from another writer is
// overwritten or automatically removed.
function editorDraftJournal(storage,scope,uuid=()=>crypto.randomUUID(),now=()=>Date.now()){
  const validScope=typeof scope==="string"&&/^[a-f0-9]{64}$/.test(scope);
  const prefix=validScope?"stiny-editor-draft-v2:"+scope+":":"";
  const writer=uuid();
  let slot=uuid(),current=null,retireClean=null;
  const legacyKey="stiny-level-editor-v1";
  const available=Boolean(storage&&prefix);
  function get(key){try{return storage?.getItem(key)??null;}catch{return null;}}
  function decode(key,raw){
    try{
      const data=JSON.parse(raw);
      if(!data||data.format!==2||data.scope!==scope||typeof data.slot!=="string"||
        typeof data.writer!=="string"||!(data.id===null||typeof data.id==="string")||
        !Number.isSafeInteger(data.revision)||data.revision<0||typeof data.name!=="string"||
        typeof data.pending!=="boolean"||!Number.isFinite(data.updatedAt)||
        !data.level||!Array.isArray(data.level.blocks)||!Array.isArray(data.level.objects))throw Error("Neplatný koncept.");
      if(key!==recordKey(data.id,data.slot,data.writer))throw Error("Nesouhlasí identita konceptu.");
      return {key,raw,data};
    }catch(error){return {key,raw,data:null,error:error.message};}
  }
  function recordKey(id,s,w){return prefix+"record:"+encodeURIComponent(id===null?"new:"+s:"level:"+id)+":"+w+":"+s;}
  function read(key){
    if(!available||typeof key!=="string"||!key.startsWith(prefix+"record:"))return null;
    const raw=get(key);return raw===null?null:decode(key,raw);
  }
  function list(){
    if(!available)return [];
    try{
      const keys=Array.from({length:storage.length},(_,i)=>storage.key(i))
        .filter(key=>typeof key==="string"&&key.startsWith(prefix+"record:"));
      return keys.map(read).filter(Boolean).sort((a,b)=>(b.data?.updatedAt??0)-(a.data?.updatedAt??0)||a.key.localeCompare(b.key));
    }catch{return [];}
  }
  function active(){
    if(!available)return null;
    return read(get(prefix+"active"))||list().find(entry=>!entry.data?.detached)||null;
  }
  function start(){
    const prior=read(current);
    if(prior?.data&&!prior.data.pending)retireClean=prior;
    current=null;slot=uuid();
  }
  let failure="";
  function write({id,revision,name,level,pending}){
    failure=!validScope?"Chybí ověření účtu.":!storage?"Prohlížeč nepovolil místní úložiště.":"Místní kopii nelze ověřit.";
    if(!available)return false;
    try{
      const key=recordKey(id??null,slot,writer);
      const raw=JSON.stringify({format:2,scope,writer,slot,id:id??null,revision,name,level,pending:Boolean(pending),updatedAt:now()});
      if(!decode(key,raw).data)return false;
      storage.setItem(key,raw);
      if(get(key)!==raw)return false;
      // The record is already durable: failure or contention on the pointer
      // does not invalidate it, since the recovery list enumerates the records.
      try{storage.setItem(prefix+"active",key);}catch{}
      const previous=current;current=key;
      // A new cloud ID is an identity transition within THIS writer's slot.
      // Only after verified persistence may its superseded key be removed.
      if(previous&&previous!==key){try{storage.removeItem(previous);}catch{}}
      // Only our own closed, clean cache may be retired. Pending drafts and
      // any foreign writer remain intact, even when storage is nearly full.
      if(retireClean&&retireClean.key!==key){
        try{if(get(retireClean.key)===retireClean.raw)storage.removeItem(retireClean.key);}catch{}
        retireClean=null;
      }
      failure="";
      return true;
    }catch(error){
      if(error.name==="QuotaExceededError")failure="Prohlížeč nemá pro koncept dost místa.";
      if(error.name==="SecurityError")failure="Prohlížeč blokuje místní úložiště.";
      return false;
    }
  }
  // Separate recovery records must never replace a writer's current slot,
  // change its resume pointer or retire another draft, even on quota failure.
  function writeCopies(copies){
    if(!available||!Array.isArray(copies)||!copies.length)return false;
    const created=[];
    try{
      for(const {name,level} of copies){
        const id=null,slot=uuid(),key=recordKey(id,slot,writer);
        if(storage.getItem(key)!==null)throw Error("Existující koncept");
        const raw=JSON.stringify({format:2,scope,writer,slot,id,revision:0,name,level,pending:true,detached:true,updatedAt:now()});
        if(!decode(key,raw).data||level.category!=="test")throw Error("Neplatná kopie");
        storage.setItem(key,raw);
        created.push({key,raw});
        if(storage.getItem(key)!==raw)throw Error("Nepotvrzený zápis");
      }
      return true;
    }catch{
      for(const {key,raw} of created){
        try{if(storage.getItem(key)===raw)storage.removeItem(key);}catch{}
      }
      return false;
    }
  }
  function remove(key,raw){
    if(key===current)return false;
    const found=read(key);
    if(!found||found.raw!==raw)return false;
    try{
      storage.removeItem(key);
      if(get(key)!==null)return false;
      if(get(prefix+"active")===key)storage.removeItem(prefix+"active");
      return true;
    }catch{return false;}
  }
  return {failure:()=>failure,available,scope,start,write,writeCopies,list,active,read,remove,currentKey:()=>current,
    legacy:()=>get(legacyKey)};
}
