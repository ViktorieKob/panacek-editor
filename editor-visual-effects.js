"use strict";

const editorVisualEffects=[
  ["warning","Výstražný pulz","#ff685c"],
  ["breathe","Dýchající záře","#8ce6ff"],
  ["double","Dvojitý pulz","#ffc65f"],
  ["flicker","Chvění světla","#ffe0a0"],
  ["beacon","Maják","#ffc177"],
  ["scan","Skenovací pruh","#6cf0d0"],
  ["sweep","Putující odlesk za objektem","#daebff"],
  ["surfaceSweep","Putující odlesk po povrchu","#daeaff","surface"],
  ["surfacePulse","Pulzující odlesk na povrchu","#ffe1aa","surface"],
  ["surfaceSparkles","Třpyt na povrchu","#fff3c6","surface"],
  ["orbit","Obíhající světélka","#a0f4e3"],
  ["sparkles","Třpytky","#fff1a4"],
  ["embers","Stoupající jiskry","#ff995e"],
  ["snow","Padající vločky","#d6f5ff"],
  ["dust","Vznášející se prach","#e7c9a6"],
  ["bubbles","Bublinky","#89e6ff"],
  ["rings","Rozpínající se obrysy","#b6a4ff"],
  ["ripples","Vlnění obrysu","#72e6f4"],
  ["rays","Záblesk paprsků","#fff1b7"],
  ["comet","Kometa podél hrany","#89eaff"],
  ["current","Proud energie","#c3a5ff"],
  ["mist","Mlha podél obrysu","#c7badf"],
  ["trail","Doznívající otisk","#ffabd1"]
];
const editorVisualPresets=new Map(editorVisualEffects.map(([id,,color])=>[id,color]));
const editorSurfaceEffects=new Set(editorVisualEffects.filter(([, , , placement])=>placement==="surface").map(([type])=>type));
let editorSurfaceCanvas,editorSurfaceContext;
const editorVisualMasks=new WeakMap();
const editorVisualMotion=typeof matchMedia==="function"?matchMedia("(prefers-reduced-motion: reduce)"):null;

function editorVisualEffectSettings(value){
  const type=value?.type;
  if(!editorVisualPresets.has(type))return null;
  const number=(key,min,max,fallback)=>Number.isFinite(value[key])?editorClamp(value[key],min,max):fallback;
  return {type,color:/^#[0-9a-f]{6}$/i.test(value.color)?value.color:editorVisualPresets.get(type),
    speed:number("speed",.2,2.5,1),intensity:number("intensity",0,100,65),size:number("size",2,80,22),blur:number("blur",0,32,0)};
}

function editorVisualMask(object,bounds,effect,key,state,setting,editing,marker){
  const host=object.coverageGeometry,relativeHost=host&&[host.x-object.x,host.y-object.y,host.w,host.h,host.shape,host.angle,host.cornerRadii];
  const signature=JSON.stringify([object.type,object.w,object.h,Math.round((object.angle||0)/5),object.shape,
    object.flipX,object.flipY,object.cornerRadii,object.cornerRadius,object.cornerMode,object.lineView,object.behavior,
    object.surfaceVisual,object.coatingThickness,relativeHost,object.propMaterial,effect.color,marker,setting,
    state?.pressed,state?.opened,state?.enemy?.dir,state?.enemy?.phase,Math.round((state?.value||0)*6),
    Math.round((state?.fill||0)/12)]);
  const variants=editorVisualMasks.get(key)||new Map();
  if(variants.has(signature))return variants.get(signature);
  if(typeof document==="undefined")return null;
  const pad=8,scale=Math.min(2,104/Math.max(1,bounds.w,bounds.h));
  const mask=document.createElement("canvas");
  mask.width=Math.ceil(bounds.w*scale)+2*pad;
  mask.height=Math.ceil(bounds.h*scale)+2*pad;
  const ctx=mask.getContext("2d",{willReadFrequently:true});
  if(!ctx)return null;
  ctx.setTransform(scale,0,0,scale,pad-bounds.x*scale,pad-bounds.y*scale);
  if(marker==="goal")drawEditorGoal(ctx,object);
  else if(object.type==="block"||object.type==="crumble")drawEditorBlock(ctx,{...object,opacity:100},[]);
  else drawEditorProp(ctx,{...object,opacity:100},state,0,setting,editing);

  const image=ctx.getImageData(0,0,mask.width,mask.height),{data}=image;
  const rgb=[1,3,5].map(i=>parseInt(effect.color.slice(i,i+2),16));
  const edges=[],width=mask.width,height=mask.height;
  const alpha=(x,y)=>data[(y*width+x)*4+3];
  for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){
    if(alpha(x,y)>120&&Math.min(alpha(x-1,y),alpha(x+1,y),alpha(x,y-1),alpha(x,y+1))<120)
      edges.push([x/width-.5,y/height-.5]);
  }
  for(let i=0;i<data.length;i+=4){
    data[i]=rgb[0];data[i+1]=rgb[1];data[i+2]=rgb[2];
    data[i+3]=editorClamp((data[i+3]-106)*1.71,0,255);
  }
  ctx.putImageData(image,0,0);
  edges.sort((a,b)=>Math.atan2(a[1],a[0])-Math.atan2(b[1],b[0]));
  const sample=edges.filter((_,i)=>i%Math.max(1,Math.ceil(edges.length/96))===0);
  const result={mask,edges:sample,pad:pad/scale,scale};
  if(variants.size>=4)variants.delete(variants.keys().next().value);
  variants.set(signature,result);
  editorVisualMasks.set(key,variants);
  return result;
}

function drawEditorSurfaceEffect(ctx,silhouette,bounds,effect,cycle,strength,quiet){
  const {mask,pad,scale}=silhouette;
  if(!editorSurfaceCanvas){
    editorSurfaceCanvas=document.createElement("canvas");
    editorSurfaceContext=editorSurfaceCanvas.getContext("2d");
  }
  const layer=editorSurfaceContext;
  if(!layer)return;
  const {width,height}=mask;
  if(editorSurfaceCanvas.width!==width)editorSurfaceCanvas.width=width;
  if(editorSurfaceCanvas.height!==height)editorSurfaceCanvas.height=height;
  layer.clearRect(0,0,width,height);
  const reach=effect.size*scale,soft=effect.blur*scale;
  const transparent=effect.color+"00";
  const tint=(opacity)=>effect.color+Math.round(opacity*255).toString(16).padStart(2,"0");
  if(effect.type==="surfaceSweep"){
    const half=Math.max(2,reach*.45)+soft;
    const length=width+height*.48;
    const x=quiet?width*.5:-height*.24-half+(length+2*half)*cycle;
    const gradient=layer.createLinearGradient(x-half,height*.5+half*.45,x+half,height*.5-half*.45);
    gradient.addColorStop(0,transparent);
    gradient.addColorStop(.5,tint(.86));
    gradient.addColorStop(1,transparent);
    layer.fillStyle=gradient;layer.fillRect(0,0,width,height);
  }else if(effect.type==="surfacePulse"){
    const opacity=quiet?.38:.20+.50*(.5-.5*Math.cos(cycle*2*Math.PI));
    const radius=Math.max(width,height)*.58+reach*.4+soft;
    const inner=Math.max(0,radius-Math.max(2,radius*.45+soft));
    const x=width*.5,y=height*.5;
    const gradient=layer.createRadialGradient(x,y,inner,x,y,radius);
    gradient.addColorStop(0,tint(opacity));
    gradient.addColorStop(1,tint(opacity*.20));
    layer.fillStyle=gradient;layer.fillRect(0,0,width,height);
  }else{
    const positions=[[.33,.38],[.65,.58],[.49,.47],[.71,.35],[.28,.65],[.55,.61]];
    const innerWidth=width-16,innerHeight=height-16;
    positions.forEach(([px,py],index)=>{
      const x=8+innerWidth*px,y=8+innerHeight*py;
      const pulse=quiet?.52:Math.sin(((cycle+index*.37)%1)*Math.PI)**8;
      const radius=Math.max(2,reach*.17)+soft*.55;
      const gradient=layer.createRadialGradient(x,y,0,x,y,radius);
      gradient.addColorStop(0,tint(pulse*.92));gradient.addColorStop(1,transparent);
      layer.fillStyle=gradient;layer.fillRect(x-radius,y-radius,radius*2,radius*2);
    });
  }
  layer.globalCompositeOperation="destination-in";
  layer.drawImage(mask,0,0);
  layer.globalCompositeOperation="source-over";
  ctx.save();
  ctx.globalAlpha*=strength;
  ctx.drawImage(editorSurfaceCanvas,bounds.x-pad,bounds.y-pad,width/scale,height/scale);
  ctx.restore();
}

function drawEditorVisualEffect(ctx,object,time,{source=object,state=null,setting="",editing=false,quiet=false,forceMotion=false,marker,placement="behind"}={}){
  const effect=editorVisualEffectSettings(source.visualEffect);
  if(!effect||!effect.intensity||object.enabled===false||editorMotionOpacity(object)===0)return;
  const surface=editorSurfaceEffects.has(effect.type);
  if(surface!==(placement==="surface"))return;
  quiet=quiet||!forceMotion&&editorVisualMotion?.matches;
  const bounds=editorObjectBounds(marker?editorMarkerRect(object):object);
  const {w,h}=bounds,spread=effect.size;
  if(ctx.getTransform&&ctx.canvas){
    const t=ctx.getTransform(),margin=spread*2+effect.blur+8;
    const minX=(bounds.x-margin)*t.a+t.e,minY=(bounds.y-margin)*t.d+t.f;
    if(minX>ctx.canvas.width||minY>ctx.canvas.height||minX+(w+2*margin)*t.a<0||minY+(h+2*margin)*t.d<0)return;
  }
  const silhouette=editorVisualMask(object,bounds,effect,source.visualEffect,state,setting,editing,marker);
  if(!silhouette)return;
  const phase=time*effect.speed,cycle=phase-Math.floor(phase),angle=cycle*Math.PI*2;
  const strength=effect.intensity*editorMotionOpacity(object)/10000;
  if(surface){
    drawEditorSurfaceEffect(ctx,silhouette,bounds,effect,cycle,strength,quiet);
    return;
  }
  const pulse=.5-.5*Math.cos(angle);
  const {mask,edges,pad}=silhouette;
  const width=w+2*pad,height=h+2*pad;
  const baseAlpha=ctx.globalAlpha;
  ctx.save();
  ctx.translate(bounds.x+w/2,bounds.y+h/2);
  const stamp=(opacity,expand=0,x=0,y=0,blur=0)=>{
    if(opacity<=0)return;
    ctx.globalAlpha=baseAlpha*strength*opacity;
    blur+=effect.blur;
    ctx.shadowColor=blur?effect.color:"transparent";
    ctx.shadowBlur=blur;
    ctx.drawImage(mask,x-width/2-expand,y-height/2-expand,width+2*expand,height+2*expand);
  };
  const haze=(opacity,reach=spread)=>{
    stamp(opacity*.20,reach*.3,0,0,reach);
    stamp(opacity*.25,reach*.13,0,0,reach*.45);
  };
  const point=index=>edges[(index*37)%edges.length]||[0,0];
  const particle=(x,y,r,alpha,ring=false)=>{
    if(!edges.length)return;
    ctx.globalAlpha=baseAlpha*strength*alpha;
    ctx.shadowBlur=effect.blur;ctx.shadowColor=effect.color;
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
    if(ring){ctx.strokeStyle=effect.color;ctx.lineWidth=1;ctx.stroke();}
    else{ctx.fillStyle=effect.color;ctx.fill();}
  };
  if(quiet)haze(.32);
  else switch(effect.type){
    case "warning":haze(.15+.85*pulse**4);break;
    case "breathe":haze(.34+.56*pulse,spread*(.7+.3*pulse));break;
    case "double":haze(.12+.88*Math.max(0,1-Math.abs(cycle-.2)*9,1-Math.abs(cycle-.45)*10)**2);break;
    case "flicker":haze(.2+.66*(.5+.25*Math.sin(phase*13)+.25*Math.sin(phase*23)));break;
    case "beacon":haze(.28+.55*pulse);stamp(.18,0,Math.cos(angle)*spread*.45,Math.sin(angle)*spread*.45,spread*.55);break;
    case "scan":
    case "sweep":{
      const vertical=effect.type==="scan",length=vertical?height:width,band=Math.max(2,spread*.38);
      ctx.beginPath();
      if(vertical)ctx.rect(-width/2-spread,-length/2+(length+band)*cycle-band,width+spread*2,band);
      else ctx.rect(-length/2+(length+band)*cycle-band,-height/2-spread,band,height+spread*2);
      ctx.clip();stamp(.55,spread*.12,0,0,spread*.45);break;
    }
    case "rings":
    case "ripples":
      for(let i=0;i<3;i++){
        const p=(cycle+i/3)%1;
        stamp((1-p)*(effect.type==="rings"?.19:.12),p*spread,0,0,effect.type==="ripples"?spread*.38:2);
      }break;
    case "rays":
      for(let i=0;i<6;i++)stamp(pulse*.09,spread*.05,Math.cos(i*Math.PI/3)*spread*pulse,Math.sin(i*Math.PI/3)*spread*pulse,spread*.27);
      break;
    case "mist":
      stamp(.19,spread*.16,Math.sin(angle)*spread*.32,Math.cos(angle)*spread*.16,spread*.85);
      stamp(.12,spread*.25,Math.sin(angle+2)*spread*.25,0,spread*.7);break;
    case "trail":
      for(let i=1;i<=3;i++)stamp((4-i)*.065,0,Math.sin(angle-i*.5)*spread*i/4,Math.cos(angle-i*.5)*spread*i/5,spread*.27);
      break;
    default:
      for(let i=0;i<12;i++){
        const p=(phase+i/12)%1,along=Math.floor((cycle+i/12)%1*edges.length);
        const [ex,ey]=["orbit","comet","current"].includes(effect.type)?edges[along]||point(i):point(i);
        const x=ex*width,y=ey*height,r=Math.max(1,spread*.085);
        if(effect.type==="orbit")particle(x*(1+spread*.15/width),y*(1+spread*.15/height),r,.55);
        else if(effect.type==="comet"){if(i<6)particle(x,y,r*(1.5-i*.17),.8-i*.11);}
        else if(effect.type==="current"){if(i%2===0)particle(x+Math.sin(angle+i)*3,y,r,.65);}
        else if(effect.type==="sparkles")particle(x,y,r*(.5+p),Math.sin(p*Math.PI)**6*.9);
        else if(effect.type==="embers")particle(x+Math.sin(p*8+i)*r,y-p*spread,r*(1-p*.45),.8*(1-p));
        else if(effect.type==="snow")particle(x+Math.sin(p*5+i)*r*3,y+p*spread,r,.72*Math.sin(p*Math.PI));
        else if(effect.type==="dust")particle(x+p*spread*.46,y-Math.sin(p*Math.PI)*spread*.24,r*(1+p*.5),.44*Math.sin(p*Math.PI));
        else if(effect.type==="bubbles")particle(x+Math.sin(p*6+i)*r*2,y-p*spread,r*(1+p),.65*(1-p),true);
      }
  }
  ctx.restore();
}
