"use strict";

const editorWeatherPresets = {
  rain: {label:"Déšť", color:"#b7ddf6", intensity:52, opacity:58, speed:100, angle:12, size:100},
  snow: {label:"Sněžení", color:"#edf8ff", intensity:48, opacity:82, speed:100, angle:8, size:100},
  blizzard: {label:"Vánice", color:"#e1f4ff", intensity:85, opacity:78, speed:125, angle:55, size:120},
  wind: {label:"Vítr", color:"#e0efff", intensity:38, opacity:32, speed:100, angle:0, size:100},
  sun: {label:"Sluneční paprsky", color:"#ffe4a3", intensity:55, opacity:60, speed:50, angle:24, size:100}
};
const editorWeatherLimit = 12;
const editorWeatherPrecipitation = type => type==="rain" || type==="snow" || type==="blizzard";
const weatherClamp = (value,min,max) => Math.min(max,Math.max(min,value));
const weatherAmount = (value,fallback,min,max) => Number.isFinite(value)?weatherClamp(value,min,max):fallback;

function editorWeatherArea(from,to,level) {
  const x=weatherClamp(Math.min(from.x,to.x),0,level.width);
  const y=weatherClamp(Math.min(from.y,to.y),0,level.height);
  const w=weatherClamp(Math.max(from.x,to.x),0,level.width)-x;
  const h=weatherClamp(Math.max(from.y,to.y),0,level.height)-y;
  return w>=20&&h>=20?{x,y,w,h}:null;
}

function editorWeatherSettings(raw,level) {
  if(!Array.isArray(raw))return [];
  const ids=new Set(), settings=[];
  for(const entry of raw.slice(0,editorWeatherLimit)){
    if(!entry||!Object.hasOwn(editorWeatherPresets,entry.type))continue;
    const {type}=entry,preset=editorWeatherPresets[type];
    const a=entry.area;
    const area=a&&[a.x,a.y,a.w,a.h].every(Number.isFinite)
      ?editorWeatherArea(a,{x:a.x+a.w,y:a.y+a.h},level):null;
    if(a&&!area)continue;
    let id=typeof entry.id==="string"&&entry.id.length<=80&&entry.id||"weather-"+settings.length;
    while(ids.has(id))id+=".";
    ids.add(id);
    settings.push({
      id,type,area,enabled:entry.enabled!==false,replace:entry.replace===true,
      ...(typeof entry.sound==="string"&&entry.sound.length<=80&&entry.sound?{sound:entry.sound}:{}),
      color:/^#[0-9a-f]{6}$/i.test(entry.color)?entry.color:preset.color,
      intensity:weatherAmount(entry.intensity,preset.intensity,0,100),
      opacity:weatherAmount(entry.opacity,preset.opacity,0,100),
      speed:weatherAmount(entry.speed,preset.speed,0,250),
      angle:weatherAmount(entry.angle,preset.angle,-70,70),
      size:weatherAmount(entry.size,preset.size,30,220),
      feather:weatherAmount(entry.feather,36,0,240),
      shelter:entry.shelter!==false, splashes:entry.splashes!==false
    });
  }
  return settings;
}

// In coordinates projected along the rain direction, all drops travel along a fixed column.
function editorWeatherRoofIndex(polygons,slope){
  const bins=new Map(), binWidth=192;
  for(const polygon of polygons){
    if(!polygon?.length)continue;
    const [lastX,lastY]=polygon.at(-1);
    let y0=lastY,u0=lastX-slope*lastY;
    for(const [x1,y1] of polygon){
      const u1=x1-slope*y1;
      if(u0!==u1){
        const edge={u0,u1,y0,y1,min:Math.min(u0,u1),max:Math.max(u0,u1)};
        const first=Math.floor(edge.min/binWidth), last=Math.floor(edge.max/binWidth);
        for(let bin=first;bin<=last;bin++){
          if(!bins.has(bin))bins.set(bin,[]);
          bins.get(bin).push(edge);
        }
      }
      u0=u1; y0=y1;
    }
  }
  return u=>{
    let hit=Infinity;
    for(const edge of bins.get(Math.floor(u/binWidth))||[]){
      if(u<edge.min||u>edge.max)continue;
      hit=Math.min(hit,edge.y0+(edge.y1-edge.y0)*(u-edge.u0)/(edge.u1-edge.u0));
    }
    return hit;
  };
}

const editorWeatherColliderTypes = new Set([
  "block","crumble","crate","metalWeight","massScale","snowGlobe","oneWay","bell","magnet","lava",
  "switch","water","waterTank","moving","lift","bridge","spring","gate","keyGate","shadowGate","rotating","dropBlock"
]);

function editorWeatherPassThrough(level){
  const ids=new Set();
  for(const list of [level.blocks,level.objects]){
    for(const object of list)if(object.weatherPassThrough===true)ids.add(object.id);
  }
  return ids;
}

const weatherRoofs = new WeakMap();
function weatherRoof(runtime,slope,previewPassThrough){
  if(!runtime)return ()=>Infinity;
  let cache=weatherRoofs.get(runtime);
  const tick=Math.floor(runtime.time*20);
  if(!cache||cache.tick!==tick||cache.level!==runtime.level||cache.previewPassThrough!==previewPassThrough){
    const ignored=previewPassThrough??editorWeatherPassThrough(runtime.level);
    const polygons=runtime.solids(false).flatMap(({polygon,source,o})=>{
      if(!polygon||ignored.has(source?.id)||ignored.has(o?.id)||ignored.has(source?.surfaceHostId))return [];
      return [polygon];
    });
    for(const b of runtime.level.blocks||[])if(b.roleDecoration&&b.enabled&&!ignored.has(b.id)&&runtime.states.get(b.id)?.brokenAt===null)
      polygons.push(...editorBlockPolygons(runtime.objectAt(b)));
    cache={tick,level:runtime.level,previewPassThrough,polygons,angles:new Map()};
    weatherRoofs.set(runtime,cache);
  }
  if(!cache.angles.has(slope))cache.angles.set(slope,editorWeatherRoofIndex(cache.polygons,slope));
  return cache.angles.get(slope);
}

function weatherHash(x,y,seed){
  let n=Math.imul(x^seed,374761393)+Math.imul(y,668265263)|0;
  n=Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/4294967296;
}

function weatherIntersection(a,b){
  const x=Math.max(a.x,b.x),y=Math.max(a.y,b.y);
  const w=Math.min(a.x+a.w,b.x+b.w)-x,h=Math.min(a.y+a.h,b.y+b.h)-y;
  return w>0&&h>0?{x,y,w,h}:null;
}

function weatherZoneAlpha(area,x,y,feather){
  const distance=Math.min(x-area.x,y-area.y,area.x+area.w-x,area.y+area.h-y);
  if(distance<0)return 0;
  const t=feather?weatherClamp(distance/Math.min(feather,area.w/2,area.h/2),0,1):1;
  return t*t*(3-2*t);
}

function drawEditorWeather(ctx,level,view,time,{runtime=null,quiet=false,settings=level.weather,previewPassThrough}={}){
  if(!settings?.length)return;
  const enabled=settings.filter(effect=>effect.enabled);
  const active=enabled.filter(effect=>effect.intensity>0&&effect.opacity>0);
  if(!active.length)return;
  const map={x:0,y:0,w:level.width,h:level.height};
  const replacements=enabled.filter(effect=>effect.area&&effect.replace&&weatherIntersection(view,effect.area));
  const budget=Math.floor((quiet?320:720)/active.length);
  for(const effect of active){
    const bounds=effect.area||map,visible=weatherIntersection(view,bounds);
    if(!visible)continue;
    const alphaAt=(x,y)=>{
      if(effect.area)return weatherZoneAlpha(bounds,x,y,effect.feather);
      let fade=1;
      for(const zone of replacements)fade*=1-weatherZoneAlpha(zone.area,x,y,zone.feather);
      return fade;
    };
    ctx.save();
    ctx.beginPath();ctx.rect(bounds.x,bounds.y,bounds.w,bounds.h);ctx.clip();
    const clock=quiet?0:time*effect.speed/100;
    if(effect.type==="sun")drawWeatherSun(ctx,effect,bounds,clock,replacements,map);
    else if(effect.type==="wind")drawWeatherWind(ctx,effect,visible,clock,budget,alphaAt);
    else drawWeatherPrecipitation(ctx,effect,visible,clock,budget,alphaAt,runtime,quiet,previewPassThrough);
    ctx.restore();
  }
}

function drawWeatherPrecipitation(ctx,effect,view,time,budget,alphaAt,runtime,quiet,previewPassThrough){
  const rain=effect.type==="rain",blizzard=effect.type==="blizzard";
  const slope=Math.tan(effect.angle*Math.PI/180);
  const roof=effect.shelter?weatherRoof(runtime,slope,previewPassThrough):()=>Infinity;
  const height=rain?193:142;
  const lower=view.y+view.h;
  const uLeft=view.x-Math.max(slope*view.y,slope*lower);
  const uRight=view.x+view.w-Math.min(slope*view.y,slope*lower);
  const required=Math.sqrt((uRight-uLeft)*(view.h+height)/(height*budget));
  const spacing=Math.max(rain?9:10,required,(rain?21:24)/Math.sqrt(effect.intensity/50));
  const firstRow=Math.floor(view.y/height)-1,lastRow=Math.floor(lower/height);
  const seed=[...effect.id].reduce((sum,c)=>Math.imul(sum,31)+c.charCodeAt(0)|0,379);
  const size=effect.size/100,baseAlpha=effect.opacity/100;
  ctx.strokeStyle=ctx.fillStyle=effect.color;
  ctx.lineCap="round";
  for(let row=firstRow;row<=lastRow;row++){
    for(let col=Math.floor(uLeft/spacing)-1;col<=Math.floor(uRight/spacing)+1;col++){
      const n=weatherHash(col,row,seed),j=weatherHash(col,row,seed+3181);
      const drift=rain?0:Math.sin(time*(blizzard?2.1:1.55)+n*21)*size*(blizzard?4:8);
      const u=(col+j)*spacing+drift;
      const speed=(rain?380:blizzard?135:65)*(.67+n*.76);
      const phase=(n+time*speed/height)%1;
      const y=(row+phase)*height,x=u+slope*y;
      if(x<view.x-25||x>view.x+view.w+25||y<view.y-24||y>lower+38)continue;
      const hit=roof(u);
      const fade=Math.min(1,phase*18,(1-phase)*18)*alphaAt(x,y);
      const opacity=baseAlpha*fade*(.43+.55*j);
      if(opacity<.012)continue;
      if(y>hit){
        if(!rain||!effect.splashes||quiet||y-hit>17*size||hit<view.y-10)continue;
        const age=(y-hit)/(17*size),impactX=u+slope*hit;
        ctx.globalAlpha=opacity*(1-age)*.7;
        ctx.lineWidth=.85*size;
        ctx.beginPath();
        ctx.moveTo(impactX-1,hit-.8);ctx.lineTo(impactX-(2+age*7)*size,hit-(1+age*4)*size);
        ctx.moveTo(impactX+1,hit-.8);ctx.lineTo(impactX+(2+age*6)*size,hit-(1+age*3)*size);
        ctx.stroke();
        continue;
      }
      ctx.globalAlpha=opacity;
      ctx.beginPath();
      if(rain){
        const length=(9+n*16)*size;
        ctx.lineWidth=(.65+j*.65)*size;
        ctx.moveTo(x,y);ctx.lineTo(x-slope*length,y-length);ctx.stroke();
      }else{
        const radius=(.8+j*j*2.7)*size;
        if(!quiet&&blizzard&&n>.61){
          ctx.lineWidth=radius*1.25;
          ctx.moveTo(x,y);ctx.lineTo(x-slope*(6+n*5)*size,y-(6+n*5)*size);ctx.stroke();
        }else{
          ctx.arc(x,Math.min(y,hit-radius),radius,0,Math.PI*2);ctx.fill();
        }
      }
    }
  }
}

function drawWeatherWind(ctx,effect,view,time,budget,alphaAt){
  const tile=250,size=effect.size/100,slope=effect.angle/70*.36;
  const spacing=Math.max(36,85/Math.sqrt(effect.intensity/45),view.w*view.h/(tile*budget));
  ctx.strokeStyle=effect.color;ctx.lineCap="round";
  for(let row=Math.floor(view.y/spacing)-3;row<=Math.floor((view.y+view.h)/spacing)+2;row++){
    for(let column=Math.floor(view.x/tile)-1;column<=Math.floor((view.x+view.w)/tile)+1;column++){
      const n=weatherHash(column,row,113),j=weatherHash(column,row,169);
      const phase=(n+time*(.28+j*.38))%1;
      const x=(column+phase)*tile,y=(row+j)*spacing+(phase-.5)*tile*slope+Math.sin(phase*6+n)*5;
      const reach=(18+j*48)*size;
      ctx.globalAlpha=effect.opacity/100*Math.sin(phase*Math.PI)*alphaAt(x,y)*(.23+.47*j);
      ctx.lineWidth=(.55+j)*size;
      ctx.beginPath();ctx.moveTo(x-reach,y-slope*reach+6*size);
      ctx.quadraticCurveTo(x-reach*.45,y-slope*reach*.45-2*size,x,y);ctx.stroke();
    }
  }
}

function drawWeatherSun(ctx,effect,bounds,time,replacements,map){
  if(!effect.area)for(const {area} of replacements){
    ctx.beginPath();ctx.rect(map.x,map.y,map.w,map.h);ctx.rect(area.x,area.y,area.w,area.h);ctx.clip("evenodd");
  }
  const {x,y,w,h}=bounds,slope=Math.tan(effect.angle*Math.PI/180),size=effect.size/100;
  const sourceX=x+w*.42,sourceY=y+h*.12;
  const radius=Math.max(1,Math.min(w,h)*.6*size);
  const alpha=effect.intensity*effect.opacity/10000*(.94+.06*Math.sin(time*.7));
  const glow=ctx.createRadialGradient(sourceX,sourceY,0,sourceX,sourceY,radius);
  glow.addColorStop(0,effect.color+"c2");glow.addColorStop(.4,effect.color+"52");glow.addColorStop(1,effect.color+"00");
  ctx.globalAlpha=alpha;ctx.fillStyle=glow;ctx.fillRect(x,y,w,h);
  const reaches=Math.min(h,radius*1.7);
  const beam=ctx.createLinearGradient(0,sourceY,0,sourceY+reaches);
  beam.addColorStop(0,effect.color+"00");beam.addColorStop(.2,effect.color+"58");beam.addColorStop(1,effect.color+"00");
  ctx.fillStyle=beam;
  for(let i=-2;i<=2;i++){
    const start=sourceX+i*radius*.085;
    const end=start+slope*reaches+i*radius*.085+Math.sin(time*.36+i)*radius*.022;
    const width=radius*(.07+(i+2)%3*.045);
    ctx.beginPath();ctx.moveTo(start-width*.2,sourceY);ctx.lineTo(start+width*.2,sourceY);
    ctx.lineTo(end+width,sourceY+reaches);ctx.lineTo(end-width,sourceY+reaches);ctx.closePath();ctx.fill();
  }
}
