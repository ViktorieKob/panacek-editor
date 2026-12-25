"use strict";

function tutorialChange(title,text,read,options){
  return {confirm:true,...options,title,text,read,done:(state,base)=>{const value=read(state);return (!options.requireValue||Boolean(value))&&JSON.stringify(value)!==base.value;}};
}
function tutorialLevelChange(title,text,keys,control,options={}){
  return tutorialChange(title,text,state=>keys.map(key=>state.level[key]),{target:"level",control,...options});
}
function tutorialBlockChange(title,text,keys,open,control,options={}){
  return tutorialChange(title,text,state=>keys.map(key=>state.extraBlock?.[key]),
    {target:"inspector",select:"extraBlock",ensure:"editBlock",open,control,...options});
}

function tutorialEquipmentLesson(id,title,item,instructions,template,passed){
  return {
    id,title,revision:1,topic:"Pomůcky a jejich použití",equipment:item,template,
    steps:[
      {id:"place",title:"Polož pomůcku na mapu",text:"Vyber zvýrazněnou kartu v paletě a polož předmět na křížek před startem. V testu přes něj potom projdi.",
        item,category:item==="rope"?"Pohyb a průchody":item==="shard"?"Odměny a značky":"Pomůcky ke sbírání",point:{x:200,y:390},equipmentPlacement:true,
        done:g=>Boolean(g.object("equipment"))},
      {id:"try",confirm:true,title:"Vyzkoušej použití v testu",text:instructions,target:"play",ensure:"equipment",
        confirmText:"Až si prohlédneš výsledek, stiskni Pokračovat.",
        done:g=>Boolean(g.runtime?.collected.has("lesson-equipment")&&passed(g.runtime))}
    ]
  };
}
const tutorialEquipmentState=(runtime,key="target")=>runtime.states.get("lesson-"+key);
const tutorialToolBroken=runtime=>tutorialEquipmentState(runtime)?.brokenAt!=null;
const tutorialToolTarget=(material,method)=>[["rect","lesson-target",397,335,{w:85,h:85,material,breakInputs:[method],breakable:true,durability:1}]];
const tutorialEquipmentChapters=[
  tutorialEquipmentLesson("hammer","Kladivo","hammer","Seber kladivo a dojdi k ledovému bloku. Použij E nebo tlačítko Použít a zkus blok rozbít.",tutorialToolTarget("ice","hammer"),tutorialToolBroken),
  tutorialEquipmentLesson("axe","Sekera","axe","Seber sekeru a použij ji u dřevěného bloku klávesou E nebo tlačítkem Použít.",tutorialToolTarget("wood","axe"),tutorialToolBroken),
  tutorialEquipmentLesson("pickaxe","Krumpáč","pickaxe","Seber krumpáč a u kamenného bloku stiskni E nebo Použít. Přijdi těsně k bloku, aby na něj nástroj dosáhl.",tutorialToolTarget("basalt","pickaxe"),tutorialToolBroken),
  ...[["matches","Sirky"],["lighter","Zapalovač"]].map(([id,title])=>
    tutorialEquipmentLesson(id,title,id,"Seber připravenou pomůcku, dojdi ke zhasnuté svíčce a stiskni E nebo Použít. Svíčka přijímá právě tuto pomůcku.",
      [["candleTea","lesson-target",355,392,{fireStartsLit:false,fireIgniters:[id]}]],run=>tutorialEquipmentState(run)?.fireLit===true)),
  tutorialEquipmentLesson("throw-stone","Kamínek na házení","throwStone","Seber kamínek. Postav se před rozbitný blok, otoč se k němu a stiskni F nebo tlačítko Hodit.",tutorialToolTarget("brick","throwStone"),tutorialToolBroken),
  tutorialEquipmentLesson("wand","Kouzelná hůlka","magicWand","Seber hůlku a u značky na mapě stiskni S nebo tlačítko s hůlkou. Objeví se schovaný předmět.",
    [["star","lesson-target",385,375,{wandHidden:true}],["hint","lesson-wand-mark",310,356]],
    run=>Boolean(run.wandReveals.has("lesson-target"))),
  tutorialEquipmentLesson("key","Klíč a zámek","key","Seber klíč, dojdi k zamčené bráně a stiskni E nebo Použít. Brána je v editoru spárovaná s tímto klíčem.",
    [["keyGate","lesson-target",397,304,{requiresKey:"lesson-equipment"}]],run=>tutorialEquipmentState(run)?.unlockedWith==="lesson-equipment"),
  tutorialEquipmentLesson("battery","Baterie a zásuvka","battery","Seber baterii a u zásuvky stiskni E nebo Použít. Sleduj, jak se zásuvka zapne.",
    [["socket","lesson-target",350,364]],run=>run.spentPower.has("lesson-equipment")&&tutorialEquipmentState(run)?.toggled),
  tutorialEquipmentLesson("shard","Stínový střep a zásuvka","shard","Seber stínový střep a použij E u zásuvky, která je nastavená na střep. Tuto zásuvku běžná baterie nenapájí.",
    [["socket","lesson-target",350,364,{powerItem:"shard"}]],run=>run.spentPower.has("lesson-equipment")&&tutorialEquipmentState(run)?.toggled),
  tutorialEquipmentLesson("cable","Kabel mezi zásuvkou a strojem","cable","Seber kabel i baterii. Stiskni E u zdroje, tím vložíš baterii. Stiskni E znovu, připojíš kabel. Pak dones druhý konec ke vstupu vpravo a stiskni E.",
    [["battery","lesson-battery",270,390],["cableSource","lesson-source",355,364],["cableInput","lesson-target",535,364]],
    run=>tutorialEquipmentState(run)?.cableLink?.item==="lesson-equipment"),
  tutorialEquipmentLesson("hose","Hadice a kohoutek","waterHose","Seber hadici. U kohoutku použij E poprvé k připojení a podruhé k otevření vody. Poodstup a polož trysku klávesou R nebo tlačítkem Položit hadici.",
    [["waterTap","lesson-target",355,360,{tapStartsOpen:false}]],run=>{const hose=tutorialEquipmentState(run,"equipment");
      return hose?.tapId==="lesson-target"&&hose.holder==null&&Boolean(hose.hosePose)&&tutorialEquipmentState(run)?.toggled===true;}),
  tutorialEquipmentLesson("rope","Přenosné lano","rope","Seber svinuté lano, u sloupu stiskni E a uvaž ho. Potom se chyť pomocí W nebo tlačítka Šplhat a použij šipky.",
    [["ropePost","lesson-target",350,330]],run=>tutorialEquipmentState(run,"equipment")?.boundRopePost==="lesson-target"&&run.actor.ropeClimb?.id==="lesson-equipment"),
  tutorialEquipmentLesson("seed","Semínko a květináč","seed","Seber semínko a u prázdného květináče stiskni E nebo Použít. Sleduj, jak se semínko zasadí.",
    [["planter","lesson-target",350,355]],run=>tutorialEquipmentState(run)?.planted===true)
];

function tutorialTreeRevealFinished(runtime,tree,star){
  if(!runtime||!tree||!star||star.containerId!==tree.id)return false;
  const cut=runtime.states.get(tree.id),reward=runtime.states.get(star.id);
  if(cut?.brokenAt==null||!reward?.released)return false;
  const actualTree=runtime.level.objects.find(o=>o.id===tree.id)||tree;
  const fallEnd=cut.brokenAt+Math.max(.15,Math.min(3,Number(actualTree.animation)||.35));
  return runtime.time>=Math.max(fallEnd,reward.revealUntil)+.8;
}

const editorTutorialChapters=[
  {
    id:"setup",revision:1,title:"Nastavení a prostředí levelu",topic:"Základy editoru",
    steps:[
      {title:"Založ nový level",text:"Nahoře otevři Levely a stiskni Nový level. Na telefonu se k nabídce Levely dostaneš přes ikonu listu v horní liště.",target:"newLevel",done:g=>g.createdLevel},
      tutorialChange("Zadej název levelu","Klikni do pole Název levelu v horní liště. Napiš název cvičné mapy a potvrď ho nebo klikni mimo pole. Na telefonu je pole pod ikonou listu.",g=>g.name.trim(),{target:"name",requireValue:true}),
      {title:"Otevři uložení",text:"V horní liště stiskni Uložit. Na telefonu je tlačítko pod ikonou listu.",target:"save",done:g=>g.saveOpen},
      {title:"Ulož level jako testovací",text:"V okně zkontroluj název a zvol Testovací levely a Uložit jako nový level. Pak dole stiskni Uložit. Tohle je zkouška, v běžném editoru pak level najdeš v nabídce Levely → Testovací levely.",target:"save",done:g=>g.saved},
      {title:"Otevři Nastavení levelu",text:"V horní liště otevři Levely → Nastavení levelu. Na telefonu začni ikonou listu. Otevře se panel s nastavením celé mapy.",target:"levelSettings",done:g=>g.openedLevelSettings},
      {title:"Najdi na panelu část Mapa",text:"V panelu Nastavení levelu rozklikni Mapa. Najdeš tu rozměry, pozadí a výchozí vzhled prvků.",target:"levelMap",done:g=>g.levelMapOpen},
      tutorialLevelChange("Změň rozměry mapy","V otevřené části Mapa uprav Délku mapy nebo Výšku mapy. Zvětšením získáš prostor na další části levelu.",["width","height"],["Délka mapy","Výška mapy"],{previewMap:true}),
      tutorialLevelChange("Vyber pozadí levelu","Otevři Pozadí levelu a vyber obrázek. Výsledek se hned promítne do mapy.",["setting"],"Pozadí levelu",{previewMap:true,keepOriginal:true}),
      tutorialLevelChange("Posuň výřez pozadí","V Pozadí levelu posuň Svislý výřez. Na 0 % uvidíš horní část obrázku, na 100 % spodní. Zkus několik poloh a sleduj výsledek na mapě.",["backgroundY"],"Svislý výřez pozadí (%)",{previewMap:true,keepOriginal:true}),
      tutorialLevelChange("Vyber výchozí vzhled prvků","V části Mapa otevři Výchozí vzhled prvků. Každá karta ukazuje blok, plošinu a bednu. Vyzkoušej materiály a potvrď výběr.",["defaultMaterial"],"Výchozí vzhled prvků",{previewMap:true}),
      {title:"Umísti start",text:"Ve Vlastnostech levelu stiskni Umístit start. Pak klepni na křížek v mapě. Z tohoto místa panáček vyrazí.",target:"level",control:"Umístit start",point:{x:220,y:420},done:(g,base)=>g.level.start.x+":"+g.level.start.y!==base.start},
      tutorialChange("Umísti cíl","Stiskni Umístit cíl a klepni na křížek napravo. Tam se level při průchodu dokončí.",g=>[g.level.goal.x,g.level.goal.y],{target:"level",control:"Umístit cíl",point:{x:720,y:420},insert:"goal",confirm:false}),
      {confirm:true,title:"Přidej déšť",text:"Otevři Počasí, přidej efekt a zvol Déšť. Uvidíš, kde na mapu dopadají srážky.",target:"weather",done:g=>g.level.weather?.some(effect=>effect.type==="rain")},
      tutorialChange("Změň sílu deště","V otevřeném efektu Déšť změň Intenzitu nebo Průhlednost. Výsledek při úpravě uvidíš přímo v mapě.",g=>g.level.weather?.map(e=>[e.intensity,e.opacity]),{target:"weather",previewMap:true}),
      {confirm:true,title:"Vymez oblast deště",text:"V kartě deště vyber Vyznačit oblast. Táhni po mapě z jednoho rohu oblasti do protějšího. Déšť pak padá jen uvnitř vyznačené plochy.",target:"weather",previewMap:true,done:g=>g.level.weather?.some(e=>e.type==="rain"&&e.area)},
      tutorialChange("Dolaď pohyb a barvu počasí","Otevři Podrobnosti efektu a změň rychlost, směr, velikost kapek nebo barvu. Sleduj změnu ve vyznačené oblasti.",g=>g.level.weather?.map(e=>[e.speed,e.angle,e.size,e.color]),{target:"weather",previewMap:true}),
      tutorialChange("Vyber hudbu levelu","Otevři Zvuk levelu a vyber hudbu. Tlačítko Poslechnout přehraje ukázku.",g=>g.level.sound?.music,{target:"level",control:"Hudba levelu"})
    ]
  },
  {
    id:"building",revision:1,title:"Stavba levelu z bloků",topic:"Základy editoru",
    keepMap:true,
    steps:[
      {title:"Otevři paletu prvků",text:"Otevři Prvky. V Terénu a površích najdeš bloky, tvary a pokrývky.",target:"palette",done:g=>g.paletteOpen},
      {title:"Vlož první blok",text:"Vyber Blok a klepni na značku na mapě. Vkládání se přichytává k mřížce.",item:"rect",category:"Terén a povrchy",point:{x:330,y:360},done:g=>Boolean(g.extraBlock)},
      {confirm:true,title:"Změň velikost bloku",text:"Chyť žlutý rohový úchyt zvýrazněného bloku, táhni a pusť.",target:"map",select:"extraBlock",ensure:"editBlock",done:(g,base)=>Boolean(g.extraBlock&&[g.extraBlock.w,g.extraBlock.h].join()!==base.size)},
      tutorialBlockChange("Pojmenuj blok","Ve Vlastnostech změň Název objektu. Pod tímto názvem ho pak najdeš v seznamu objektů na mapě.",["name"],"placement","Název objektu"),
      tutorialBlockChange("Posuň blok přesně","Zkus blok posunout přímo na mapě nebo změň X a Y v Umístění. Až bude na zvoleném místě, pokračuj.",["x","y"],"placement",["X","Y"],{keepOriginal:true,previewMap:true}),
      tutorialBlockChange("Vyzkoušej tvar bloku","V Umístění → Tvar porovnej obdélník, rampu a schody přímo na mapě. Potvrď, až ti tvar vyhovuje.",["shape"],"placement","Tvar",{keepOriginal:true,previewMap:true}),
      tutorialBlockChange("Otoč nebo zrcadli blok","V Umístění → Otočení a zrcadlení vyzkoušej, jak se mění směr rampy nebo schodů.",["angle","flipX","flipY"],"placement","Otočení a zrcadlení"),
      tutorialBlockChange("Vyber materiál","Ve Vzhledu otevři Materiál. Vyzkoušej několik textur a sleduj, jak vypadají na zvoleném tvaru bloku. Potvrď, až si vybereš.",["material"],"appearance","Materiál ·",{keepOriginal:true,previewMap:true}),
      tutorialBlockChange("Uprav barvu materiálu","Ve Vzhledu změň Barvu materiálu. Původní odstín můžeš kdykoli obnovit tlačítkem pod volbou barvy.",["materialTint"],"appearance","Barva materiálu"),
      tutorialBlockChange("Uprav výřez textury","Ve Vzhledu otevři Výřez textury. Posuň kresbu v ose X nebo Y nebo změň její měřítko. Výchozí výřez můžeš obnovit.",["textureX","textureY","textureScale"],"appearance","Výřez textury",{keepOriginal:true,previewMap:true}),
      tutorialBlockChange("Zaobli rohy","Ve Vzhledu → Zaoblení rohů změň hodnotu u některého z rohů. Každý roh se nastavuje zvlášť.",["cornerRadii"],"appearance","Zaoblení rohů"),
      tutorialBlockChange("Uprav viditelnost ve hře","Ve Vzhledu změň Průhlednost ve hře nebo nastav odhalení kouzelnou hůlkou. Zkus, jak se změní náhled.",["opacity","wandHidden"],"appearance",["Průhlednost ve hře (%)","Neviditelný · odhalit kouzelnou hůlkou"],{keepOriginal:true,previewMap:true}),
      tutorialBlockChange("Vyzkoušej vrstvu vykreslení","V Umístění změň Vrstvu vykreslení. Ta určuje, před čím nebo za čím se blok kreslí.",["renderLayer","renderOrder"],"placement","Vrstva vykreslení"),
      tutorialBlockChange("Přidej efekt blokům","Ve Vzhledu → Vizuální animace vyber efekt. Po zapnutí lze měnit i jeho barvu a parametry.",["visualEffect"],"appearance","Efekt"),
      {title:"Přidej tmu kolem bloku",text:"Ve Světle a prostředí vyber prvek Tma a klepni na křížek u bloku. Průvodce připraví tmavou oblast kolem něj, aby bylo vidět, co se stane s jeho povrchem.",item:"darkZone",category:"Světlo a prostředí",lightingDemo:"dark",previewMap:true,done:g=>Boolean(g.object("block-dark"))},
      {title:"Postav lampu vedle bloku",text:"Vyber Hranatou nástěnnou lucernu a klepni na křížek vedle bloku. Lampa je zapnutá a vrhá stín. Porovnej osvětlené místo u lampy s místem za blokem.",item:"wallLantern",category:"Světlo a prostředí",lightingDemo:"light",previewMap:true,done:g=>Boolean(g.object("block-light"))},
      tutorialBlockChange("Porovnej stín za blokem","Ve Vzhledu přepni Zastavuje světlo. Sleduj místo za blokem na opačné straně od lucerny. Když volbu vypneš, paprsky projdou a stín zmizí. Vyzkoušej obě polohy.",["blocksLight"],"appearance","Zastavuje světlo",{lightingDemo:"compare",previewMap:true,keepOriginal:true}),
      tutorialBlockChange("Porovnej, jestli tma blok překryje","Přepni Zůstává před tmou. Teď sleduj povrch samotného bloku. Se zapnutou volbou ho tmavá oblast nepřekryje, s vypnutou ztmavne. Vyzkoušej obě polohy.",["blocksDarkness"],"appearance","Zůstává před tmou",{lightingDemo:"compare",previewMap:true,keepOriginal:true}),
      {confirm:true,title:"Připrav dolní schod",text:"Ve Vlastnostech nastav bloku tvar Obdélník, Y přibližně na 340 px, výšku na 20 px a šířku alespoň 80 px. Nad něj přidáš druhý blok.",target:"inspector",open:"placement",control:["Tvar","Y","Výška","Šířka"],select:"extraBlock",done:g=>{
        const block=g.extraBlock;
        return block&&block.shape==="rect"&&!(block.angle%180)&&block.y>=335&&block.y<=350&&block.h<=22&&block.w>=80;
      }},
      {title:"Postav horní schod",text:"V Terénu a površích vyber druhý Blok a klepni na křížek nad dolním schodem. Části se překryjí, aby šlo vyskočit z jednoho na druhý.",item:"rect",category:"Terén a povrchy",stairPlacement:true,previewMap:true,done:g=>Boolean(g.secondBlock)},
      {confirm:true,title:"Zkontroluj vypnutý průskok",text:"Na horním bloku otevři Chování ve hře → Průchod a doskok. Nech Průskok zespodu vypnutý. Potom si vyzkoušíš, co udělá obyčejný pevný blok.",target:"inspector",select:"secondBlock",also:["extraBlock"],open:"behavior",control:"Průskok zespodu",done:g=>Boolean(g.secondBlock&&!g.secondBlock.passBelow)},
      {title:"Vyskoč proti pevnému schodu",text:"Zvol Spustit od místa a klikni na křížek na dolním schodu. Vyskoč přímo vzhůru a všimni si, že panáček narazí hlavou do spodní hrany horního bloku.",target:"play",testHere:"stairs",observeBlock:"stairsBlocked",latch:true,done:g=>g.blockTestPassed},
      {title:"Vrať se k hornímu schodu",text:"Ukonči test. Hned si zkusíš tentýž skok s jiným nastavením.",target:"play",exitTest:true,done:g=>!g.runtime},
      {title:"Zapni průskok na horním schodu",text:"Na stejném horním bloku zapni Průskok zespodu. Ostatní nastavení a start testu nech stejné.",target:"inspector",select:"secondBlock",also:["extraBlock"],open:"behavior",control:"Průskok zespodu",done:g=>Boolean(g.secondBlock?.passBelow)},
      {title:"Proskoč na horní schod",text:"Znovu zvol Spustit od místa a klikni na stejný křížek. Podrž skok vzhůru. Panáček teď proskočí horním blokem a při pádu na něm přistane.",target:"play",testHere:"stairs",observeBlock:"stairsPass",latch:true,done:g=>g.blockTestPassed},
      {title:"Vrať se k úpravě bloku",text:"Ukonči test a pokračuj v úpravách dolního bloku.",target:"play",exitTest:true,done:g=>!g.runtime},
      tutorialBlockChange("Nastav průchod ze strany","Ve stejné části změň Průchod zleva nebo Průchod zprava. Každý směr funguje samostatně.",["passFromLeft","passFromRight"],"behavior",["Průchod zleva","Průchod zprava"]),
      tutorialBlockChange("Vyzkoušej propad shora","Zapni Propad shora. Změní se, zda blok zachytí postavu při pádu shora.",["passAbove"],"behavior","Propad shora",{confirm:false}),
      {title:"Propadni blokem shora",text:"Zvol Spustit od místa a klepni na křížek na horní hraně bloku. Nech panáčka propadnout na podlahu pod ním.",target:"play",testHere:"top",observeBlock:"fall",latch:true,done:g=>g.blockTestPassed},
      {title:"Vrať se k úpravám",text:"Ukonči test a vrať se k nastavení bloku.",target:"play",exitTest:true,done:g=>!g.runtime},
      {title:"Postav sloup na horní schod",text:"V Pohybu a průchodech vyber Sloup na lano a klepni na křížek na horním bloku.",item:"ropePost",category:"Pohyb a průchody",ropePlacement:"post",previewMap:true,done:g=>Boolean(g.object("practice-post"))},
      {title:"Přidej lano",text:"Ze stejné kategorie vyber Lano a klepni na křížek u sloupu. Zatím je svinuté.",item:"rope",category:"Pohyb a průchody",ropePlacement:"rope",previewMap:true,done:g=>Boolean(g.object("practice-rope"))},
      {confirm:true,title:"Uvaž lano ke sloupu",text:"V Propojení vyber připravený sloup a zapni Už uvázané při startu. Na mapě uvidíš, jak lano visí přes přední stěnu bloku.",target:"inspector",select:"practice-rope",also:["practice-post","upper-step"],open:"links",control:["Vybrat: Sloup na lano","Už uvázané při startu"],previewMap:true,ropeSetup:true,
        done:g=>Boolean(g.object("practice-post")&&g.object("practice-rope")?.ropePostId===g.object("practice-post").id&&g.object("practice-rope")?.ropePrebound)},
      {title:"Připrav pevný blok pro zkoušku lana",text:"Na horním bloku zase vypni Průskok zespodu. Na mapě nech lano i oba schody. V obou následujících pokusech se bude měnit jen volba průchodu po laně.",target:"inspector",select:"secondBlock",also:["practice-post"],open:"behavior",control:"Průskok zespodu",previewMap:true,ropeSetup:true,done:g=>Boolean(g.secondBlock&&!g.secondBlock.passBelow)},
      {title:"Na horním bloku zakaž průchod po laně",text:"Sleduj lano, které vede před blokem. V nabídce Průchod po laně přes tento prvek zvol Zakázat.",target:"inspector",select:"secondBlock",also:["practice-post"],open:"behavior",control:"Průchod po laně přes tento prvek",previewMap:true,ropeSetup:true,done:g=>g.secondBlock?.ropePassage==="block"},
      {title:"Vyzkoušej zákaz průchodu",text:"Spusť test od křížku na horním bloku. Chyť se lana pomocí W nebo tlačítka Šplhat a podrž šipku dolů. Blok tě při sestupu zastaví.",target:"play",testHere:"rope",observeBlock:"ropeBlocked",latch:true,ropeSetup:true,done:g=>g.blockTestPassed},
      {title:"Vrať se k nastavení průchodu",text:"Ukonči test. Pak na stejném bloku povolíš průchod po přední straně.",target:"play",exitTest:true,done:g=>!g.runtime},
      {title:"Na horním bloku povol průchod po laně",text:"V Průchodu po laně vyber Povolit po přední straně. Lano ani blok nepřesouvej, ať můžeš oba pokusy porovnat.",target:"inspector",select:"secondBlock",also:["practice-post"],open:"behavior",control:"Průchod po laně přes tento prvek",previewMap:true,ropeSetup:true,done:g=>g.secondBlock?.ropePassage==="allow"},
      {title:"Slez po laně před blokem",text:"Spusť test od stejného křížku. Chyť se lana a zase podrž dolů. Tentokrát sjedeš pod horní blok.",target:"play",testHere:"rope",observeBlock:"ropePass",latch:true,ropeSetup:true,done:g=>g.blockTestPassed},
      {title:"Vrať se z testu lana",text:"Ukonči test. Na mapě zůstanou oba bloky i lano.",target:"play",exitTest:true,done:g=>!g.runtime},
      tutorialBlockChange("Nech projít déšť","V Chování ve hře → Srážky zapni Propouští srážky. Déšť a sníh projdou, kolize postavy se tím nemění.",["weatherPassThrough"],"behavior","Propouští srážky"),
      {confirm:true,title:"Nastav zvuk bloku",text:"Ve Zvuku nastav Krok. Tlačítkem Poslechnout můžeš porovnat několik zvuků. Na stejném místě lze nastavit i dopad a skluz.",target:"inspector",select:"extraBlock",open:"audio",control:"Krok",
        done:g=>Boolean(g.extraBlock?.sounds?.step&&g.extraBlock.sounds.step!=="off")},
      tutorialBlockChange("Uprav hlasitost a dosah","Ve Zvuku změň hlasitost objektu nebo dosah. Dosah 0 znamená, že je zvuk slyšet po celé mapě.",["soundVolume","soundRadius"],"audio",["Hlasitost objektu (%)","Dosah zvuku (px, 0 = celá mapa)"]),
      {title:"Připrav blok na zkoušku chůze",text:"V Průchodu a doskoku vypni Propad shora, aby panáček na bloku stál. Ověř, že máš v části Zvuk zapnutý Krok.",target:"inspector",select:"extraBlock",open:"behavior",control:"Propad shora",
        done:g=>Boolean(g.extraBlock&&!g.extraBlock.passAbove&&g.extraBlock.sounds?.step&&g.extraBlock.sounds.step!=="off")},
      {title:"Projdi se po bloku",text:"Zvol Spustit od místa a klepni na křížek. Ujdi po bloku pár kroků a poslechni si nastavený zvuk.",target:"play",testHere:"top",observeBlock:"walk",latch:true,done:g=>g.blockTestPassed},
      {title:"Vrať se k nastavení povrchu",text:"Ukonči test. Pokračuj nastavením toho, jak se blok chová při došlapu.",target:"play",exitTest:true,done:g=>!g.runtime},
      tutorialBlockChange("Vyzkoušej chování povrchu","V Chování ve hře → Typ povrchu zkus jinou volbu. Kromě pevného bloku je tu kluzký led, bořivý sníh, odraz, změna rychlosti, dopravník nebo rozpad po došlapu. Podle volby se ukážou další nastavení.",["behavior"],"behavior","Chování povrchu"),
      tutorialBlockChange("Nastav rozbití bloku","V Rozbití a odolnost zaškrtni, čím se blok smí rozbít. Můžeš kombinovat skok, nástroje, hod kamenem a došlápnutí. Po zapnutí nastav odolnost nebo délku rozpadu.",["breakInputs"],"behavior","Rozbití a odolnost"),
      tutorialBlockChange("Změň odolnost nebo animaci","Ve stejné části zkus změnit počet potřebných zásahů nebo délku rozpadu.",["durability","animation"],"behavior","Odolnost (počet zásahů)"),
      {confirm:true,title:"Schovej odměnu do bloku",text:"V Propojení a obsah → Předměty po rozbití otevři Vložit předmět. Použij Vybrat na mapě a klikni na zvýrazněnou hvězdu. U bloku se ukáže, co je uvnitř.",target:"inspector",select:"extraBlock",also:["block-star"],ensure:"rewardBlock",open:"links",control:"Vložit předmět",done:g=>g.objects.some(o=>o.type==="star"&&o.containerId&&o.containerId===g.extraBlock?.id)},
      {title:"Povol rozbití došlápnutím",text:"V Rozbití a odolnost zaškrtni Došlápnutím. V další zkoušce dopadneš na blok a ověříš, že pustí skrytý předmět.",target:"inspector",select:"extraBlock",open:"behavior",control:"Došlápnutím",done:g=>Boolean(g.extraBlock&&editorBreakInputs(g.extraBlock).includes("step"))},
      {title:"Rozbij blok a odhal odměnu",text:"Spusť test od křížku na bloku. Pokud je třeba, vyskoč a dopadni na něj. Sleduj rozpad a objevení ukrytého předmětu.",target:"play",testHere:"top",latch:true,done:g=>{
        const block=g.extraBlock;
        return block&&g.runtime?.states.get(block.id)?.brokenAt!=null&&
          g.objects.some(o=>{
            const state=g.runtime.states.get(o.id);
            return o.containerId===block.id&&o.type==="star"&&state?.released&&g.runtime.time>=state.revealUntil;
          });
      }},
      {title:"Vrať se k propojení bloku",text:"Ukonči test. Další krok ukáže, jak může blok rozbít ovladač.",target:"play",exitTest:true,done:g=>!g.runtime},
      tutorialBlockChange("Povol rozbití signálem","V Propojení a obsah → Rozbití signálem povol rozbití z páky nebo tlačítka. Připojení ovladače si vyzkoušíš později v lekci o ovladačích.",["breakOnSignal"],"links","Rozbít signálem z páky nebo tlačítka",{confirm:false}),
      tutorialBlockChange("Zamkni polohu bloku","V Umístění zamkni polohu. Tím zabráníš nechtěnému posunu při výběru.",["editLocked"],"placement","Zamknout polohu",{confirm:false}),
      {title:"Odemkni polohu bloku",text:"Stiskni Odemknout polohu, aby šel blok zase přesouvat.",target:"inspector",select:"extraBlock",open:"placement",control:"Odemknout polohu",done:g=>!g.extraBlock?.editLocked},
      {title:"Vytvoř další blok",text:"Ve spodní části Vlastností stiskni Duplikovat. Kopie převezme nastavení prvního bloku.",target:"inspector",select:"extraBlock",control:"Duplikovat",done:g=>Boolean(g.thirdBlock)},
      {confirm:true,title:"Poskládej bloky na sebe",text:"Přetáhni zvýrazněnou kopii nad první blok a pusť ji u jeho horní hrany. Zkus, aby se napojily bez velké mezery.",target:"map",select:"thirdBlock",also:["extraBlock"],done:g=>{
        const a=g.extraBlock,b=g.thirdBlock;
        return a&&b&&b.y<a.y&&Math.abs(b.y+b.h-a.y)<=20&&Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>0;
      }},
      {title:"Vyzkoušej postavenou mapu",text:"Spusť Hru a dojdi k cíli. Zkus blok přejít nebo přeskočit. Když se cestou zasekneš, zavři test, uprav bloky a zkus to znovu.",target:"play",done:g=>Boolean(g.runtime?.won)}
    ]
  },
  {
    id:"chainsaw",title:"Pila, strom a skrytá odměna",topic:"Pomůcky a jejich použití",revision:1,
    template:[["star","lesson-star",620,380]],
    steps:[
      {title:"Polož motorovou pilu",text:"V Pomůckách ke sbírání vyber Motorovou pilu a vlož ji kousek před start, na značku. V testu ji panáček sebere dotykem. Sirky, baterie a klíče se sbírají stejně.",item:"chainsaw",category:"Pomůcky ke sbírání",point:{x:205,y:380},done:g=>Boolean(g.saw)},
      {title:"Postav strom k pokácení",text:"V Úkrytech a rozbitných vyber Dub k pokácení a umísti ho na značku. Dekorativní dub je v Rekvizitách, funkční strom má štítek Rozbitné.",item:"treeOak",category:"Úkryty a rozbitné",point:{x:410,y:220},done:g=>Boolean(g.tree)},
      {confirm:true,title:"Schovej hvězdu do stromu",text:"Ve Vlastnostech otevři Předměty uvnitř stromu → Vložit předmět. Použij Vybrat na mapě a klikni na zvýrazněnou hvězdu. U stromu uvidíš potvrzení.",target:"inspector",select:"tree",also:["star"],open:"links",control:"Vložit předmět",ensure:"tree",done:g=>g.objects.some(o=>o.type==="star"&&o.containerId&&o.containerId===g.tree?.id)},
      {title:"Pokácej strom v testu",text:"Spusť level, projdi přes pilu, dojdi ke kmeni a použij E nebo tlačítko Použít. Přibliž se ke kmeni, pokud je mimo dosah. Počkej, až strom padne a hvězda dokončí odhalení.",target:"play",ensure:"sawAndTree",confirm:true,confirmText:"Po pádu stromu a odhalení hvězdy stiskni Pokračovat.",done:g=>tutorialTreeRevealFinished(g.runtime,g.tree,g.object("star"))}
    ]
  },
  ...tutorialEquipmentChapters,
  {
    id:"movement",title:"Pohyb, dráhy, lano a portály",topic:"Stavba a mechanismy",
    template:[["moving","lesson-platform",335,336],["portal","lesson-portal",240,320],["portal","lesson-exit",690,320],["ropePost","lesson-post",620,300],["rope","lesson-rope",565,360]],
    steps:[
      {confirm:true,title:"Uprav dráhu plošiny",text:"Označ připravenou Jezdící plošinu. V části Pohyb změň rychlost nebo dráhu. Body lze přidávat, posouvat a měnit pořadí. Smyčka určuje, jestli se plošina vrací nebo cyklí.",target:"inspector",select:"platform",open:"motion",done:(g,base)=>JSON.stringify(g.platform)!==base.platform},
      {confirm:true,title:"Spáruj portály",text:"U označeného portálu otevři Propojení a vyber cílový portál. U cíle se volí směr výstupu, v části Vzhled uvidíš obrázky i animované efekty.",target:"inspector",select:"portal",also:["exit"],open:"links",done:g=>Boolean(g.portal?.portalTarget)},
      {confirm:true,title:"Připoj lano",text:"Ve vlastnostech lana vyber připravený sloup a zapni Už uvázané při startu. V testu se chyť W nebo tlačítkem Šplhat. Vlevo a vpravo houpeš, W lano pustí. Průchod při houpání nastavíš na překážce nebo její skupině.",target:"inspector",select:"rope",open:"links",done:g=>Boolean(g.rope?.ropePostId&&g.rope?.ropePrebound)}
    ]
  },
  {
    id:"groups",title:"Skupiny, kolize a povrchy",topic:"Stavba a mechanismy",
    template:[["moving","lesson-platform",300,335]],
    extraBlocks:[{id:"lesson-block",x:450,y:355,w:100,h:65}],
    steps:[
      {title:"Vytvoř skupinu",text:"Zvol Vybrat více a označ plošinu a blok napravo. Použij Seskupit. Skupina se pohybuje a mění velikost společně, každý člen má dál vlastní vlastnosti.",target:"map",done:g=>g.groups.some(o=>o.members.length>=2)},
      {title:"Nastav společný průskok",text:"Označ skupinu a otevři Chování → Průchod a doskok. Zapni Průskok zespodu. Propad shora povolí pád skrz vršek, samostatně se nastavuje průchod ze stran a po laně.",target:"inspector",select:"group",open:"behavior",ensure:"group",done:g=>{const group=g.groups[0];return group&&g.entities.filter(o=>group.members.includes(o.id)&&["block","moving"].includes(o.type)).filter(o=>o.passBelow).length>=2;}},
      {title:"Vyzkoušej náledí",text:"Vyber Náledí v Terénu a površích a umísti ho na označený blok. Pokrývka se dá připojit k podkladu. Na ledě postava klouže, sníh může zpomalit a prohloubit došlap.",item:"iceCoating",category:"Terén a povrchy",point:{x:480,y:356},done:g=>g.blocks.some(o=>o.surfaceVisual==="coating")}
    ]
  },
  {
    id:"controls",title:"Ovladače, napájení a zámky",topic:"Stavba a mechanismy",
    template:[["lever","lesson-lever",285,360],["gate","lesson-gate",550,300],["socket","lesson-socket",220,356],["battery","lesson-battery",150,380],["keyGate","lesson-keygate",740,300],["key","lesson-key",335,375]],
    steps:[
      {confirm:true,title:"Propoj páku s bránou",text:"U páky otevři Propojení a přidej připravenou bránu jako ovládaný objekt. Můžeš nastavit zapnutí, vypnutí, časování i kam se při přepnutí podívá kamera.",target:"inspector",select:"lever",also:["gate"],open:"links",done:g=>g.objects.some(o=>o.type==="gate"&&editorControlLinks(o).some(link=>link.id===g.lever?.id))},
      {confirm:true,title:"Přiřaď klíč k bráně",text:"U označené brány na klíč vyber Potřebný klíč. V testu pak seber klíč a použij E u brány. Zásuvku podobně napájí baterie, kabel propojuje výstup a vstup a stroje pak mohou spínat další prvky.",target:"inspector",select:"keygate",open:"links",done:g=>Boolean(g.keygate?.requiresKey)},
      {title:"Vyzkoušej zásuvku",text:"Spusť test, seber připravenou baterii a u zásuvky stiskni E nebo Použít. Tlačítka se stínem můžeš využít, aby panáček i stín drželi různé ovladače.",target:"play",done:g=>Boolean(g.runtime?.spentPower.has("lesson-battery"))}
    ]
  },
  {
    id:"environment",title:"Světlo, oheň, voda a počasí",topic:"Prostředí a výtvarné úpravy",
    template:[["parkLantern","lesson-lamp",365,270],["darkZone","lesson-dark",310,230],["waterTap","lesson-tap",560,310]],
    steps:[
      {confirm:true,title:"Uprav světlo lampy",text:"U lampy v části Světlo změň dosah, sílu, tvar nebo barvu. Změna se projeví v mapě. Předmětem Tma vytvoříš vlastní oblast, kterou může lampa osvětlit.",target:"inspector",select:"lamp",open:"lighting",done:(g,base)=>JSON.stringify(g.lamp)!==base.lamp},
      {title:"Stav uvnitř tmavé oblasti",text:"U označené Tmy zapni Zprůhlednit v editoru. Oblast zeslábne, abys v ní mohla stavět. V testu se použije uložená síla tmy.",target:"inspector",select:"dark",open:"appearance",done:g=>g.faded.has("lesson-dark")},
      {title:"Přidej svíčku nebo oheň",text:"V kategorii Světlo a prostředí vlož Čajovou svíčku. Ve vlastnostech ohně můžeš povolit zapalování sirkami či zapalovačem a hašení vodou, třeba z vybraného kohoutku.",item:"candleTea",category:"Světlo a prostředí",point:{x:480,y:380},done:g=>g.objects.some(o=>o.lampStyle==="candleTea")},
      {confirm:true,title:"Přidej efekt počasí",text:"Otevři Počasí a přidej efekt, například déšť, sněžení nebo vítr. Počasí může pokrýt mapu nebo vymezenou oblast. Hadice a nádrže patří do Ovládání a strojů, hadici najdeš také hledáním štítku Voda.",target:"weather",done:g=>Boolean(g.level.weather?.length)}
    ]
  },
  {
    id:"materials",title:"Materiály, zvuk a detaily prostředí",topic:"Prostředí a výtvarné úpravy",
    template:[["lever","lesson-voice",250,360],["backShelf","lesson-shelf",450,300],["candleTea","lesson-decoration",510,270],["hint","lesson-sign",610,360]],
    extraBlocks:[{id:"lesson-finish",x:325,y:332,w:100,h:88,material:"stone"}],
    steps:[
      {confirm:true,title:"Změň materiál",text:"Označenému bloku vyber ve Vzhledu jiný materiál. Výřez textury mění měřítko a posun kresby. Rohy jde upravit pomocí úchytů nebo ve vlastnostech, jednotlivě i ve skupině.",target:"inspector",select:"finish",open:"appearance",control:"Materiál ·",keepOriginal:true,done:g=>g.extraBlock?.material!=="stone"},
      {confirm:true,title:"Přidej vizuální efekt",text:"Ve Vzhledu otevři Vizuální animace a vyber efekt. Zkus změnit intenzitu, barvu nebo rychlost. Část Vzhled také určuje viditelnost a průhlednost postavy vůči prvku.",target:"inspector",select:"finish",open:"appearance",control:"Efekt",done:g=>Boolean(g.extraBlock?.visualEffect)},
      {confirm:true,title:"Nastav zvuk páky",text:"Ve Vlastnostech páky otevři Zvuk a vyber zvuk pro sepnutí. Poslechnout přehraje náhled. Objem i dosah lze nastavit po objektech, zvuky skupiny dědí prvek, pokud nemá vlastní volbu.",target:"inspector",select:"voice",open:"audio",done:g=>Object.values(g.object("voice")?.sounds||{}).some(v=>v&&v!=="off")},
      {confirm:true,title:"Dolaď polohu svíčky na polici",text:"Tahej svíčku k horní hraně police, dokud se hrana nezvýrazní. Potom ji pusť. Když prvky překrývají, použij výběr přes tečky nebo Objekty na mapě.",target:"map",select:"decoration",also:["shelf"],done:g=>{const a=g.object("decoration"),b=g.object("shelf");return a&&b&&Math.abs(a.y+a.h*.96-(b.y+b.h*.26))<1;}},
      {title:"Uprav text cedule",text:"Označená cedule má ve Vlastnostech volbu Upravit text. Zadej krátkou nápovědu a ulož ji. Oblast zobrazení určuje, odkud ji hráč při průchodu uvidí.",target:"inspector",select:"sign",done:g=>Boolean(g.object("sign")?.hintText?.trim())}
    ]
  },
  {
    id:"machines",title:"Vodní okruhy a pokročilé stroje",topic:"Stavba a mechanismy",
    template:[["waterTap","lesson-inlet",240,320],["waterSplitter","lesson-split",390,320],["waterTank","lesson-tank",690,350],
      ["winch","lesson-winch",345,205],["ropeEye","lesson-eye",540,250],["metalWeight","lesson-weight",540,365],
      ["beamSource","lesson-beam",190,280],["mirror","lesson-mirror",470,270],["beamSensor","lesson-sensor",720,270]],
    steps:[
      {confirm:true,title:"Přiveď vodu k rozbočovači",text:"U rozbočovače vyber v Propojení připravený přívodní kohoutek. Zdroj i trysku lze nastavit na studenou nebo horkou vodu. Hadici může hráč sebrat, zavést k výstupu a položit.",target:"inspector",select:"split",open:"links",done:g=>Boolean(g.object("split")?.inletTap)},
      {confirm:true,title:"Zapoj cílovou nádrž",text:"U rozbočovače vyber Výstup A a přiřaď připravenou nádrž. Druhou větev můžeš vést třeba do vodního kola či ke květináči. Výchozí větev a přepnutí se nastavují zvlášť.",target:"inspector",select:"split",open:"links",done:g=>Boolean(g.object("split")?.branchA)},
      {confirm:true,title:"Přiřaď závaží k oku",text:"V Propojení oka vyber Přitahovaný předmět a připoj kovové závaží. Například magnet nebo naviják s ním pak může manipulovat. Váha umí podle hmotnosti spínat další zařízení.",target:"inspector",select:"eye",open:"links",done:g=>Boolean(g.object("eye")?.carriedTarget)},
      {confirm:true,title:"Připoj naviják",text:"U navijáku v Propojení vyber Povolené oko nebo závaží. V Chování lze nastavit délku, rychlost a osu. Hráč naviják ovládá tlačítkem Použít nebo klávesou E.",target:"inspector",select:"winch",open:"links",done:g=>Boolean(g.object("winch")?.ropeTarget)},
      {confirm:true,title:"Natoč zrcadlo pro paprsek",text:"V Chování zrcadla změň výchozí úhel. Zdroj paprsku, zrcadlo a čidlo umožňují optické hádanky. Čidlo pak připoj k ovládanému prvku stejným způsobem jako páku k bráně.",target:"inspector",select:"mirror",open:"behavior",done:g=>g.object("mirror")?.mirrorAngle!==45}
    ]
  },
  {
    id:"challenge",title:"Obtížnost, stín a kontrolní body",topic:"Testování a vydání",
    template:[["enemyRoller","lesson-enemy",620,360],["checkpoint","lesson-checkpoint",325,360],["star","lesson-score",395,380]],
    steps:[
      {confirm:true,title:"Vylaď nepřítele",text:"Označenému nepříteli uprav rychlost pohybu, útok, dosah nebo podmínky zneškodnění. Nebezpečné prvky vybíráš v Překážkách a nepřátelích. Kontrolní body najdeš v Odměnách a značkách.",target:"inspector",select:"enemy",open:"behavior",done:(g,base)=>JSON.stringify(g.enemy)!==base.enemy},
      {confirm:true,title:"Nastav stín",text:"Otevři Nastavení levelu. Zkus změnit režim stínu. Ve zpožděném režimu stín opakuje pohyb, v režimu přepínání můžeš oba samostatně rozmístit. Zkus dostupné zapnutí, vypnutí i zpoždění.",target:"level",done:(g,base)=>[g.level.shadow,g.level.companionMode,g.level.shadowDelay].join()!=base.shadow},
      {title:"Dojdi ke kontrolnímu bodu",text:"Spusť test a projdi kolem připraveného kontrolního bodu. V testu můžeš zkoušet checkpointy, inventář, čas i různé cesty. Než level vydáš, ověř, že se po smrti dá pokračovat.",target:"play",done:g=>Boolean(g.runtime?.checkpointId)}
    ]
  },
  {
    id:"release",title:"Test, hodnocení a uložení",topic:"Testování a vydání",
    template:[["star","lesson-score",280,370]],
    steps:[
      {title:"Umísti start na mapě",text:"V Nastavení levelu zvol Umístit start a klepni na značku v mapě. Stejným způsobem přesuneš cíl. V testu můžeš zkoušet i jiný zkušební start.",target:"level",point:{x:220,y:420},done:(g,base)=>[g.level.start.x,g.level.start.y].join(":")!==base.start},
      {title:"Najdi hodnocení levelu",text:"V Nastavení levelu najdi Hodnocení. Vyber sběratelské předměty, případně časové podmínky pro hvězdy. Test před vydáním ověří cestu od startu k cíli. Rozlišuj testovací a ostré levely.",target:"level",done:g=>g.ratingVisible},
      {title:"Vyzkoušej uložení",text:"Nahoře otevři Uložit, zkontroluj název a zvol Testovací level. Potvrď uložení cvičného levelu. V běžném editoru najdeš uložený level v nabídce Levely, publikování má vlastní potvrzení.",target:"save",done:g=>g.saved}
    ]
  }
];


function editorTutorialUpperStep(level,lower){
  const w=Math.min(170,Math.max(100,lower.w)),h=20;
  const x=Math.max(0,Math.min(level.width-w,lower.x+lower.w*.32));
  return {x,y:lower.y-86,w,h,passBelow:false,passAbove:false};
}
function editorTutorialStairStart(lower,upper){
  const left=Math.max(lower.x,upper.x),right=Math.min(lower.x+lower.w,upper.x+upper.w);
  return {x:(left+right)/2,y:lower.y};
}

function editorTutorialRopeLayout(lower,upper,kind){
  const spot=editorTutorialStairStart(lower,upper);
  if(kind==="post")return {x:spot.x-16,y:Math.max(0,upper.y-60)};
  const post=editorTutorialRopeLayout(lower,upper,"post");
  return {x:spot.x+30,y:upper.y-42,ropeX:0,ropeY:lower.y+65-(post.y+60*.26),ropeSwing:false};
}

function editorTutorialBlockLighting(level,block,kind){
  const b=editorObjectBounds(block);
  const midX=b.x+b.w/2,midY=b.y+b.h/2;
  const lampLeft=b.x>=level.width-(b.x+b.w);
  const lampX=lampLeft?b.x-102:b.x+b.w+65;
  const x=Math.max(0,Math.min(level.width-39,lampX));
  const y=Math.max(0,Math.min(level.height-49,midY-24));
  if(kind==="light")return {x,y,mode:"always",lightShadows:true,lightShape:"round",lightPower:100,lightSoft:56,
    lightRange:Math.min(1250,Math.max(300,b.w+215))};
  const left=Math.max(0,Math.min(b.x,x)-85),top=Math.max(0,Math.min(b.y,y)-76);
  const right=Math.min(level.width,Math.max(b.x+b.w,x+39)+106);
  const bottom=Math.min(level.height,Math.max(b.y+b.h,y+49)+92);
  return {x:left,y:top,w:right-left,h:bottom-top,mode:"always",darkness:94,darkFit:true,darkFeather:18};
}

function editorTutorialObject(id,objectId,x,y,extra={}){
  const item=editorCatalog.find(o=>o.id===id);
  return {...editorObjectDefaults(item),id:objectId,x,y,name:item.label,...extra};
}
function editorTutorialLevel(chapter){
  const fixtures=(chapter.template||[]).map(([id,key,x,y,extra])=>editorTutorialObject(id,key,x,y,extra));
  return editorNormalizeLevel({width:980,height:590,setting:"rooftops",defaultMaterial:"natural",companionMode:"replay",
    start:{x:120,y:420},goal:{x:865,y:420},blocks:[
      {id:"lesson-floor",x:0,y:420,w:980,h:170,material:"stone"},...(chapter.extraBlocks||[]),...fixtures.filter(o=>o.type==="block")
    ],objects:fixtures.filter(o=>o.type!=="block")});
}
