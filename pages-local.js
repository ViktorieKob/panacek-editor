(() => {
  const prefix = 'panacek-editor-v1:';
  const base = '/panacek-editor/';
  const nativeFetch = window.fetch.bind(window);
  const error = (msg,status=400) => Response.json({error:msg},{status});
  window.fetch = async (input,init={}) => {
    const url = new URL(input instanceof Request ? input.url : input, location.href);
    const method = init.method || input.method || 'GET';
    if(url.origin!==location.origin) return error('Externí služby jsou vypnuté.',403);
    const path = url.pathname;
    if(path.startsWith(base) && method==='GET') return nativeFetch(input,init);
    if(method==='GET' && ['/api/releases','/api/ai-levels','/api/object-presets'].includes(path))
      return Response.json([]);
    if(path!=='/api/levels' || url.searchParams.has('history'))
      return error('Tato funkce zatím v místním testu není dostupná.',404);
    try {
      if(method==='GET'){
        const id=url.searchParams.get('id');
        if(id){
          const row=localStorage.getItem(prefix+id);
          return row ? Response.json(JSON.parse(row)) : error('Level nenalezen.',404);
        }
        return Response.json(Object.keys(localStorage).filter(k=>k.startsWith(prefix))
          .map(k=>JSON.parse(localStorage.getItem(k))).sort((a,b)=>b.updated_at.localeCompare(a.updated_at)));
      }
      if(method!=='PUT') return error('Vydávání je vypnuté.',403);
      const {id,name,level,revision,updateRelease}=JSON.parse(init.body);
      if(updateRelease || !level || !id || typeof id!=='string') return error('Nelze vydat ani přepsat cizí level.',403);
      const save=()=>{
        const prior=JSON.parse(localStorage.getItem(prefix+id));
        if((prior?.revision??0)!==revision) return error('Level byl změněn v jiné kartě.',409);
        const row={id,name,level,category:level.category,revision:revision+1,updated_at:new Date().toISOString()};
        localStorage.setItem(prefix+id,JSON.stringify(row));
        dispatchEvent(new CustomEvent('ps-local-save',{detail:id}));
        return Response.json(row);
      };
      return navigator.locks ? await navigator.locks.request(prefix+id,save) : save();
    } catch {return error('Uložení v prohlížeči se nezdařilo.',507);}
  };
})();
