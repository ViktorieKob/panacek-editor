"use strict";

function stepGameFrame(runtime,elapsed,held,actions){
  const maxStep=.03,maxSteps=4;
  const seconds=Math.min(elapsed,maxStep*maxSteps);
  const steps=Math.max(1,Math.ceil(seconds/maxStep));
  const step=seconds/steps;
  runtime.step(step,{...held,...actions});
  // A held direction continues through the frame, while a button tap happens once.
  for(let i=1;i<steps;i++)runtime.step(step,held);
}

// Keep mobile backing-buffer work within the observed frame budget. Only
// backing pixels change, never world coordinates, input, physics or assets.
// Once lowered, retain the density until the next run to avoid resize churn.
function createGameRenderBudget(){
  let key=null,last=null,frames=0,slow=0,jitter=0,windows=[],cap=Infinity;
  const clear=()=>{last=null;frames=slow=jitter=0;windows=[];};
  return (run,now,mobile,ready,native)=>{
    if(run!==key){key=run;cap=Infinity;clear();}
    if(!mobile||!run){clear();return native;}
    // A temporary overlay or pause must not resize back to native mid-run.
    if(!ready){clear();return Math.min(native,cap);}
    const ms=last===null?0:now-last;last=now;
    if(ms>0&&ms<=1000){
      frames++;if(ms>28)slow++;
      // Repeated moderate missed frames matter even when the average FPS
      // looks good. Isolated long stalls are usually cold CPU/asset work.
      if(ms>22&&ms<=65)jitter++;
      if(frames>=24){
        windows.push(jitter);if(windows.length>3)windows.shift();
        const recurring=windows.length===3&&windows.filter(n=>n>0).length>=2&&windows.reduce((a,b)=>a+b,0)>=4;
        if((slow>=12||recurring)&&Math.min(native,cap)>2){
          cap=Math.max(2,Math.floor((Math.min(native,cap)-.01)*2)/2);
          windows=[];
        }
        frames=slow=jitter=0;
      }
    }else if(ms>1000||ms<0){clear();last=now;}
    return Math.min(native,cap);
  };
}
