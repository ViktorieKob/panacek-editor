"use strict";

const editorWinterSections=[
  [0,"Vesnička","Rozběhni se přes náledí. Pod nízkým podchodem drž krčení."],
  [740,"Zamrzlá dílna","Seber nářadí. U překážky použij ruku nebo E. Hvězda je ukrytá v ledu."],
  [1720,"Most přes potok","Pákou vysuň most."],
  [2160,"Převoz","Zkus krátkou jízdu. Pak tlačítko vypni a pákou spusť dlouhou jízdu na druhý břeh."],
  [3000,"Sněžná stezka","Pozor na kluzký svah, bodáky a hroutící se blok."],
  [4320,"Cesta ke stromku","Počkej, až laser zhasne. Tlačítko otevře bránu. Do cíle dones hvězdu, klíč a ozubené kolo."]
];

function editorWinterLevel(){
  const blocks=[],objects=[];
  function add(id,type,x,y,w,h,settings={}){
    const item=editorCatalog.find(entry=>entry.id===type);
    const object={...editorObjectDefaults(item),id,name:item.label,x,y,w,h,...settings};
    (object.type==="block"?blocks:objects).push(object);
    return object;
  }
  const floor=(id,x,w,y=540)=>add(id,"rect",x,y,w,840-y);
  const controller=(id,action="on")=>({id,action});
  const checkpoint=(id,x,y=540)=>add(id,"checkpoint",x,y-64,40,64);
  const pickup=(id,type,x,y,required=false)=>add(id,type,x,y,30,30,{required});

  floor("village",0,200);
  add("ice-run","iceSurface",200,540,200,300,{iceDrift:0,slipperiness:87});
  floor("village-end",400,340);
  add("crawl-roof","rect",510,407,125,81,{material:"wood"});
  pickup("moon","moon",555,503);
  checkpoint("workshop-check",775);

  floor("workshop",740,1140);
  pickup("hammer","hammer",860,495);
  add("ice-wall","breakIce",970,430,56,110,{durability:2});
  pickup("star","star",979,493,true);
  pickup("axe","axe",1110,495);
  add("wood-wall","breakWood",1210,430,56,110,{durability:1});
  pickup("pickaxe","pickaxe",1340,495);
  add("stone-wall","breakStone",1450,430,56,110,{durability:1});
  add("crystal-sample","breakCrystal",1570,488,60,52,{durability:1});
  pickup("crystal-shard","shard",1584,498);
  add("bridge-lever","lever",1750,480,64,60,{name:"Páka mostu"});
  add("river-bridge","bridge",1879,540,282,20,{mode:"signal",controlLinks:[controller("bridge-lever")]});

  floor("river-bank",2160,460);
  checkpoint("river-check",2220);
  add("slow-lift","button",2360,490,36,49,{name:"Pomalá krátká jízda"});
  add("fast-lift","lever",2440,480,64,60,{name:"Rychlá dlouhá jízda"});
  add("river-platform","moving",2560,540,140,20,{mode:"signal",controlLinks:[
    {id:"slow-lift",customRoute:true,travelX:100,travelY:0,speed:75,pause:.7},
    {id:"fast-lift",customRoute:true,travelX:280,travelY:-40,speed:150,pause:1.6}
  ]});
  floor("river-arrival",2840,160,540);
  pickup("key","key",2895,495,true);
  checkpoint("snow-check",2950);
  add("stair-climb","steps",3000,440,260,100);
  floor("snow-crest",3260,140,440);
  const ramp=add("downhill","ramp",3400,440,290,100,{flipX:true});
  const ice=add("downhill-ice","iceCoating",3400,440,290,100,{iceDrift:0,iceControl:55,slopeForce:1.15});
  editorFitSurface(ice,ramp);
  add("snow-bank","snowSurface",3690,540,140,300,{sinkDepth:24,sinkSpeed:65,snowSpeed:.65});
  pickup("snow-shard","shard",3740,546);
  floor("spike-path",3830,370);
  checkpoint("spikes-check",3835);
  add("spikes","spikes",3920,520,62,20);
  add("breakaway","crumble",4200,540,120,40,{delay:.8,respawn:3});
  floor("final-bank",4320,660);
  checkpoint("final-check",4360);
  add("timed-laser","laser",4500,498,160,30,{mode:"timer",onTime:1.15,offTime:2.6,animation:.15});
  add("final-button","button",4710,490,36,49,{name:"Tlačítko brány"});
  add("final-gate","gate",4820,385,65,155,{mode:"signal",controlLinks:[controller("final-button")]});
  pickup("gear","gear",4900,495,true);

  add("boost-strip","boostSurface",4980,540,120,300,{speedFactor:1.3});
  add("slow-strip","slowSurface",5100,540,100,300,{speedFactor:.7});
  add("belt-strip","beltSurface",5200,540,120,300,{beltSpeed:65});
  floor("finish",5320,240);
  return editorNormalizeLevel({width:5560,height:840,setting:"christmas",shadow:true,companionMode:"switch",
    start:{x:80,y:540},goal:{x:5460,y:540},blocks,objects});
}

function drawWinterTree(ctx,x,y){
  const {box,path,disk,glow}=propBrush(ctx);
  glow(x,y-93,64,"#fbd28726");
  box(x-6,y-23,12,23,"#6e4651",2);
  for(const [top,bottom,width,color] of [[-105,-14,44,"#204e57"],[-125,-43,35,"#29626a"],[-140,-77,23,"#367479"]]){
    path([[x,y+top],[x+width,y+bottom],[x-width,y+bottom]],color);
    path([[x-width+6,y+bottom-3],[x-11,y+bottom-9],[x+8,y+bottom-5],[x+width-6,y+bottom-3]],"#bbceed",2.4);
  }
  for(const [dx,dy,color] of [[-12,-84,"#ffd183"],[15,-66,"#ff979a"],[-19,-48,"#ffd183"],[24,-29,"#ffd183"],[-28,-26,"#ff979a"],[3,-38,"#c6f0ff"]]){
    glow(x+dx,y+dy,10,color+"50");disk(x+dx,y+dy,2.4,color);
  }
  path([[x,y-150],[x+3,y-142],[x+10,y-141],[x+4,y-137],[x+6,y-130],
    [x,y-134],[x-6,y-130],[x-4,y-137],[x-10,y-141],[x-3,y-142]],"#ffe3a2");
}
