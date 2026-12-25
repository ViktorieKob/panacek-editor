/* Opt-in, local-only frame diagnostics. No network, storage, user/level IDs or asset URLs. */
function createGameProfiler(clock,limit=360){
  const modes=new Map(),events=Object.create(null),allowed=new Set(["editor","test","game","overview","loading","test-loading"]);
  const eventKeys=new Set(["spriteCold","spriteHit","spritePaint","spriteCompose","spriteCopy","spritePose","spriteColdDressed","spriteColdBare","armCrop","heroWorker","heroWorkerRequest","heroWorkerLate","heroWorkerFallback","heroWorkerBudget","worldTerrain","terrainPatchCold","terrainPatchHit","terrainPatchExtended","terrainPatternFull","worldProps","worldMechanisms","worldActors","shadowCold","shadowHit","shadowPaint","shadowWorker","atlasDecode","sceneDecode","atlasRequest","sceneRequest","atlasFailed","sceneFailed"]);
  const stageKeys=new Set(["setup","physics","controls","camera","background","world","weather","lighting","editorMap","overlay","ui"]);
  let current=null,last=null,latest=null;
  const stats=a=>{
    if(!a.length)return {n:0,mean:0,p95:0,max:0};
    const sorted=a.slice().sort((x,y)=>x-y),round=x=>Math.round(x*10)/10;
    return {n:a.length,mean:round(a.reduce((s,x)=>s+x,0)/a.length),p95:round(sorted[Math.ceil(a.length*.95)-1]),max:round(sorted[sorted.length-1])};
  };
  function begin(raf,mode,session=null){
    if(!allowed.has(mode)||!Number.isFinite(raf)){pause();return;}
    const t=clock(),gap=last&&last.mode===mode&&last.session===session&&raf>=last.raf?raf-last.raf:null;
    current={mode,session,raf,start:t,at:t,gap,previousCPU:gap===null?null:last.cpu,stages:Object.create(null),events:Object.create(null)};
  }
  function mark(name){if(!current||!stageKeys.has(name))return;const t=clock();current.stages[name]=(current.stages[name]||0)+Math.max(0,t-current.at);current.at=t;}
  function count(name,ms){
    if(!eventKeys.has(name))return;
    const e=events[name]||(events[name]={n:0,total:0,max:0});e.n++;
    if(Number.isFinite(ms)&&ms>=0){e.total+=ms;e.max=Math.max(e.max,ms);}
    if(current){const c=current.events[name]||(current.events[name]={n:0,ms:0});c.n++;if(Number.isFinite(ms)&&ms>=0)c.ms+=ms;}
  }
  function end(density,width,height){
    if(!current)return;
    const c=current;mark("ui");current=null;
    const cpu=Math.max(0,clock()-c.start);last={mode:c.mode,session:c.session,raf:c.raf,cpu};
    const mode=modes.get(c.mode)||{frames:[],worst:[],total:0,slow:0};
    modes.set(c.mode,mode);mode.total++;if(c.gap>33.4)mode.slow++;
    const row={gap:c.gap,cpu,previousCPU:c.previousCPU,stages:c.stages,events:c.events,density:Number.isFinite(density)?Math.round(density*100)/100:null,width:Number.isFinite(width)?width:null,height:Number.isFinite(height)?height:null};
    mode.frames.push(row);if(mode.frames.length>limit)mode.frames.shift();
    if(c.gap>33.4||cpu>25){mode.worst.push(row);mode.worst.sort((a,b)=>Math.max(b.gap||0,b.cpu)-Math.max(a.gap||0,a.cpu));if(mode.worst.length>8)mode.worst.length=8;}
    latest=c.mode;
  }
  function pause(){current=null;last=null;}
  function report(){
    const out={schema:1,latest,modes:{},events:{}};
    for(const [name,m] of modes){
      const frames=m.frames,gaps=frames.map(x=>x.gap).filter(x=>x!==null),stages={};
      for(const key of stageKeys){const v=frames.filter(x=>key in x.stages).map(x=>x.stages[key]);if(v.length)stages[key]=stats(v);}
      const lastFrame=frames[frames.length-1];
      out.modes[name]={frames:m.total,recent:frames.length,over33ms:m.slow,interval:stats(gaps),cpu:stats(frames.map(x=>x.cpu)),stages,density:lastFrame.density,width:lastFrame.width,height:lastFrame.height,worst:m.worst};
    }
    for(const [name,e] of Object.entries(events))out.events[name]={n:e.n,totalMs:Math.round(e.total*10)/10,maxMs:Math.round(e.max*10)/10};
    return out;
  }
  return {begin,mark,end,pause,count,report,stamp:clock};
}
(function(){
  if(typeof location==="undefined"||typeof document==="undefined"||new URLSearchParams(location.search).get("vykon")!=="1")return;
  const profile=createGameProfiler(()=>performance.now());
  globalThis.GamePerf=profile;
  document.addEventListener("visibilitychange",()=>profile.pause());
  function mount(){
    let fallback=null;
    const panel=document.createElement("aside"),data=document.createElement("pre"),button=document.createElement("button");
    panel.setAttribute("aria-label","Místní diagnostika výkonu");
    panel.style.cssText="position:fixed;z-index:2147483647;top:max(4px,env(safe-area-inset-top));left:max(4px,env(safe-area-inset-left));background:#191523e8;color:#f9f1df;border:1px solid #bca3d8;border-radius:8px;padding:5px 8px;max-width:85vw;font:11px/1.35 monospace;pointer-events:none";
    data.style.cssText="margin:0;white-space:pre-wrap";button.textContent="Kopírovat měření";button.style.cssText="pointer-events:auto;font:12px system-ui;color:#251830;background:#ffd887;border:0;border-radius:4px;padding:5px;margin-top:3px";
    panel.append(data,button);document.body.append(panel);
    button.addEventListener("click",async()=>{
      const str=JSON.stringify(profile.report(),null,2);
      try{await navigator.clipboard.writeText(str);button.textContent="Zkopírováno";}
      catch{fallback?.remove();const input=document.createElement("textarea");fallback=input;input.value=str;input.readOnly=true;input.style.cssText="pointer-events:auto;width:80vw;height:30vh;display:block";panel.append(input);input.select();button.textContent="Označený text zkopíruj ručně";}
    });
    function update(){
      const r=profile.report(),m=r.modes[r.latest];
      if(!m){data.textContent="Výkon: čekám na první snímek";return;}
      const slow=Object.entries(m.stages).sort((a,b)=>b[1].p95-a[1].p95).slice(0,3).map(([k,v])=>k+" "+v.p95).join(" · ");
      data.textContent=r.latest+" · "+m.frames+" sn. · "+(m.interval.mean?Math.round(1000/m.interval.mean)+" FPS":"—")+"\ninterval p95 "+m.interval.p95+" ms · CPU "+m.cpu.p95+" ms\n"+slow+"\n>33 ms: "+m.over33ms+" · DPR "+(m.density??"—");
    }
    update();setInterval(update,1000);
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount,{once:true});else mount();
})();
