(()=>{
  const dialog=document.createElement('dialog')
  dialog.style.cssText='padding:0;background:#121427;border:1px solid #736986;border-radius:14px;width:min(760px,94vw);height:89dvh'
  dialog.innerHTML='<button style="width:100%;height:40px;background:#423556;color:white;border:0;font:16px system-ui">← Zpět do editoru</button><iframe title="Cloudové zálohy" style="border:0;width:100%;height:calc(100% - 44px)"></iframe>'
  document.body.append(dialog)
  const frame=dialog.querySelector('iframe')
  const badge=document.getElementById('cloud-state')
  dialog.querySelector('button').onclick=()=>dialog.close()
  function open(){
    if(!frame.src)frame.src='cloud.html?v=3'
    dialog.showModal()
    frame.contentWindow.postMessage({type:'refresh-local'},location.origin)
  }
  document.querySelector('[data-open-cloud]').onclick=open
  badge.onclick=open
  addEventListener('message',e=>{
    if(e.origin===location.origin && e.source===frame.contentWindow && e.data?.type==='cloud-status')
      badge.textContent=e.data.text
  })
  addEventListener('ps-local-save',e=>{
    if(frame.src)frame.contentWindow.postMessage({type:'saved',id:e.detail},location.origin)
  })
})()
