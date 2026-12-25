const completionStarPath="M50 7Q53 7 55 12L65 32 88 36Q96 37 92 44L74 61 78 86Q79 94 72 91L50 80 28 91Q21 94 22 86L26 61 8 44Q4 37 12 36L35 32 45 12Q47 7 50 7Z";
function completionStars(stats,rating){
  const configured=configuredStars(rating,stats);
  if(configured!==null)return configured;
  const ratio=stats.total.available?stats.total.collected/stats.total.available:0;
  return stats.stars.available?Math.min(3,stats.stars.collected):1+Number(ratio>=.5)+Number(ratio===1);
}
function renderCompletion(card,stats,won,levelName,rating){
  const seconds=Math.floor(stats.duration),pair=value=>String(value).padStart(2,"0");
  card.querySelector(".result-time").textContent=pair(Math.floor(seconds/60))+":"+pair(seconds%60);
  const configured=configuredStars(rating,stats);
  const types=[...new Set([...(configured===null?["moon","shard"]:rating.types),
    ...stats.items.filter(item=>item.label&&item.type.startsWith("collectible:")).map(item=>item.type)])];
  const grid=card.querySelector(".result-stats");
  grid.querySelectorAll(".result-extra-item").forEach(element=>element.remove());
  for(const [type,selector] of [["moon",".result-moons"],["shard",".result-shards"]]){
    const item=stats.items.find(entry=>entry.type===type),value=card.querySelector(selector);
    value.closest(".result-stats > div").hidden=!types.includes(type);
    value.textContent=(item?.collected||0)+" / "+(item?.available||0);
  }
  for(const type of types.filter(type=>type!=="moon"&&type!=="shard")){
    const item=stats.items.find(entry=>entry.type===type);
    const cell=document.createElement("div"),value=document.createElement("strong"),label=document.createElement("span");
    cell.className="result-extra-item";
    value.textContent=item.collected+" / "+item.available;
    label.append(item.label??ratingItemLabels[type]??type,value);cell.append(label);grid.append(cell);
  }
  card.querySelector(".result-level").textContent=levelName;
  card.querySelector(".result-title").textContent=won?"Úroveň dokončena":"Došly ti životy";
  const stars=card.querySelector(".result-stars");
  const earned=configured??completionStars(stats);
  stars.hidden=!won;stars.setAttribute("aria-label",earned+" ze 3 hvězd");
  const namespace=stars.id;
  stars.innerHTML=won?Array.from({length:3},(_,i)=>`<svg aria-hidden="true" viewBox="0 0 100 100" class="${i<earned?"earned":""}">
    <defs><linearGradient id="${namespace}-gold-${i}" x2=".8" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#fff5aa"/><stop offset=".58" stop-color="#ffd361"/><stop offset="1" stop-color="#eaa440"/></linearGradient></defs>
    <path d="${completionStarPath}" style="--star-gold:url(#${namespace}-gold-${i})"/><path class="star-light" d="M50 15 43 40 17 44 38 57 32 79 50 69 70 80 56 60 78 44 56 40Z"/>
  </svg>`).join(""):"";
}
