const ratingItemLabels={
  moon:"Měsíční mince",shard:"Stínové střepy",diamond:"Diamanty",star:"Hvězdy",gear:"Ozubená kola",key:"Klíče",
  battery:"Baterie",cable:"Kabely",waterHose:"Hadice",throwStone:"Kamínky",seed:"Semínka",
  sword:"Meče",hammer:"Kladiva",axe:"Sekery",pickaxe:"Krumpáče",chainsaw:"Motorové pily"
};

function ratingItemKey(item){
  if(item.type!=="collectible")return item.type;
  const kind=typeof item.collectibleKind==="string"&&/^[a-zA-Z0-9_-]{1,80}$/.test(item.collectibleKind)?
    item.collectibleKind:String(item.id);
  return "collectible:"+kind;
}

function ratingInventory(objects){
  const counts={};
  for(const item of objects??[]){
    if(item.type==="cable"&&["fixed","loose","damaged","cut"].includes(item.wireMode))continue;
    if(item.enabled===false||item.type!=="collectible"&&!Object.hasOwn(ratingItemLabels,item.type))continue;
    const key=ratingItemKey(item);
    counts[key]=(counts[key]??0)+1;
  }
  return counts;
}

function ratingUsesTime(rating){
  return typeof rating.useTime==="boolean"?rating.useTime:rating.tiers.some(tier=>Number.isSafeInteger(tier?.seconds));
}

function ratingTimeSuggestion(duration){
  const three=Math.max(1,Math.ceil(duration));
  const two=Math.max(three+1,Math.ceil(duration*1.35));
  return [Math.max(two+1,Math.ceil(duration*1.75)),two,three];
}

function ratingError(rating,inventory,requireConfirmed=true){
  if(!Array.isArray(rating?.tiers)||rating.tiers.length!==3||!Array.isArray(rating.types)||
    new Set(rating.types).size!==rating.types.length)return "Nastav podmínky hodnocení pro všechny tři hvězdy.";
  if(rating.types.some(type=>!inventory[type]))return "Vybraný druh předmětu už v levelu není.";
  if(requireConfirmed&&(!rating.inventory||Object.keys(rating.inventory).length!==Object.keys(inventory).length||
    Object.entries(inventory).some(([type,count])=>rating.inventory[type]!==count)))
    return "V Nastavení levelu → Hodnocení potvrď aktuální počty předmětů a podmínky.";
  const useTime=ratingUsesTime(rating);
  let previous=null;
  for(const tier of rating.tiers){
    if(!tier||useTime&&!(tier.seconds===null||Number.isSafeInteger(tier.seconds)&&tier.seconds>0)||
      rating.types.some(type=>!Number.isSafeInteger(tier.items?.[type])||tier.items[type]<0||tier.items[type]>inventory[type]))
      return "Doplň platné časy a počty od nuly po množství v levelu.";
    if(typeof rating.useTime==="boolean"&&!(useTime&&tier.seconds>0)&&!rating.types.some(type=>tier.items?.[type]>0))
      return "Pro každý stupeň nastav časový limit nebo požadovaný počet sebraných předmětů.";
    if(previous){
      const time=useTime?tier.seconds??Infinity:Infinity,lastTime=useTime?previous.seconds??Infinity:Infinity;
      if(time>lastTime||rating.types.some(type=>tier.items[type]<previous.items[type]))
        return "U více hvězd může být čas jen kratší a požadovaný počet předmětů stejný nebo vyšší.";
      if(time===lastTime&&rating.types.every(type=>tier.items[type]===previous.items[type]))
        return "Podmínky pro vyšší počet hvězd musí být alespoň v jednom požadavku přísnější.";
    }
    previous=tier;
  }
  return "";
}

function configuredStars(rating,stats){
  const inventory=Object.fromEntries(stats.items.map(item=>[item.type,item.available]));
  if(ratingError(rating,inventory))return null;
  const collected=Object.fromEntries(stats.items.map(item=>[item.type,item.collected]));
  const useTime=ratingUsesTime(rating);
  return rating.tiers.filter(tier=>(!useTime||tier.seconds===null||stats.duration<=tier.seconds)&&
    rating.types.every(type=>(collected[type]??0)>=tier.items[type])).length;
}
