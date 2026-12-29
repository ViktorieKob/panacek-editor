/* Only presentation assets used by the current world frame are awaited.
   No save data, game logic, event handlers or native Image APIs are replaced. */
const SceneArt=(()=>{
  const states=new WeakMap(),deferred=new WeakMap();let active=null;
  // Do not assign src until an actual draw or explicitly visible thumbnail.
  function defer(image,url){if(image)deferred.set(image,url);return image}
  function request(image){if(image&&deferred.has(image)){const url=deferred.get(image);deferred.delete(image);globalThis.GamePerf?.count("sceneRequest");image.src=url}return image}
  function unrequested(image){return !!image&&deferred.has(image)}
  function watch(image){
    request(image);
    if(!active||!image||typeof image!=="object"||typeof image.decode!=="function")return image;
    let state=states.get(image);
    if(!state){
      state={status:"pending"};states.set(image,state);
      // A fulfilled decode also guarantees composited atlases have painted.
      const perf=globalThis.GamePerf,start=perf?.stamp();
      Promise.resolve().then(()=>image.decode()).then(()=>{state.status="ready";if(perf)perf.count("sceneDecode",perf.stamp()-start)},()=>{state.status="failed";perf?.count("sceneFailed")});
    }
    if(state.status==="pending")active.pending.add(image);
    if(state.status==="failed")active.failed.add(image);
    return image;
  }
  function many(images){if(active)for(const image of images||[])watch(image);return images}
  function waiting(image){
    watch(image);
    return !!image&&image.complete===false&&states.get(image)?.status!=="failed";
  }
  function gate(canvas){
    const overlay=canvas.parentElement.querySelector("[data-art-overlay]");
    let key=null,ready=false,started=0,frame=null,progressive=false,recovering=false,announcedFailure=false,noticeVersion=0;
    function hideNotice(){noticeVersion++;if(overlay){overlay.classList.remove("scene-art-notice");overlay.classList.remove("scene-art-pending");overlay.hidden=true}}
    const cover=()=>{if(canvas.dataset.artLoading!=="true")canvas.dataset.artLoading="true";if(overlay){overlay.classList.remove("scene-art-notice");overlay.classList.remove("scene-art-pending");if(overlay.hidden)overlay.hidden=false;if(overlay.textContent!=="Načítám grafiku…")overlay.textContent="Načítám grafiku…"}};
    const reveal=()=>{if(canvas.dataset.artLoading!=="false")canvas.dataset.artLoading="false";if(overlay&&!overlay.hidden&&!overlay.classList.contains("scene-art-notice"))overlay.hidden=true};
    function notice(failed){
      if(!overlay)return;
      if(failed)announcedFailure=true;
      overlay.textContent=failed?"Některé obrázky se nepodařilo načíst. Mapa je dostupná.":"Grafika se ještě načítá. Mapa je dostupná.";
      overlay.hidden=false;overlay.classList.add("scene-art-notice");overlay.classList.toggle("scene-art-pending",!failed);
      const version=++noticeVersion;
      setTimeout(()=>{if(ready&&noticeVersion===version)hideNotice()},4000);
    }
    function begin(next,allowProgressive=false){
      if(next!==key){key=next;ready=false;progressive=false;recovering=false;announcedFailure=false;noticeVersion++;started=performance.now()}
      // Only a new scene gets a loading overlay. During walking/panning,
      // assets not yet available are drawn without their obsolete fallback.
      if(ready){reveal();if(!recovering)return;}
      else if(!progressive)cover();
      frame={pending:new Set(),failed:new Set()};active=frame;
    }
    function end(extraReady=true,allowProgressive=false){
      if(active===frame)active=null;
      if(ready&&!recovering)return;
      const elapsed=performance.now()-started;
      const pending=!extraReady||!!frame?.pending.size,failed=!!frame?.failed.size;
      // A slow decode is not an error. After the nonblocking deadline keep
      // tracking the current visible assets briefly; never re-cover the scene.
      if(ready&&recovering){
        if(failed&&!announcedFailure)notice(true);
        if(!pending||elapsed>60000){recovering=false;canvas.dataset.artIncomplete=failed||pending?"true":"false";if(!failed&&!pending)hideNotice();}
        frame=null;return;
      }
      if(allowProgressive&&elapsed>=700&&!progressive&&pending){
        progressive=true;reveal();
        if(overlay){overlay.textContent="Grafika se ještě načítá…";overlay.hidden=false;overlay.classList.add("scene-art-notice");overlay.classList.add("scene-art-pending")}
      }
      if((frame&&!pending)||elapsed>12000){
        ready=true;recovering=pending;
        canvas.dataset.artIncomplete=failed||pending?"true":"false";
        hideNotice();reveal();
        if(failed||pending)notice(failed);
      }
      frame=null;
    }
    function abort(){if(active===frame)active=null;frame=null;}
    return {begin,end,cover,abort,ready:next=>ready&&next===key};
  }
  function thumbnail(draw){
    const previous=active, frame={pending:new Set(),failed:new Set()};
    active=frame;
    try{draw()}finally{active=previous}
    if(frame.pending.size)Promise.allSettled([...frame.pending].map(image=>image.decode())).then(draw);
  }
  return {watch,many,waiting,gate,defer,request,unrequested,thumbnail};
})();
