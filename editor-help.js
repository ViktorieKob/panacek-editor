"use strict";

const editorHelpEntries={
  map:["Rozměry mapy vymezují prostor levelu. Pozadí a výchozí vzhled určují styl.","Nastav před stavbou, kolik místa potřebuješ pro jednotlivé části.","Rozměry, pozadí, druhá postava a zpoždění stínu. V režimu Přepínání dvou postav přepíná Q nebo ⇄. Pokud stín následuje panáčka a povolíš ukotvení, T nebo ikona špendlíku ho ukotví na místě. Stejným ovládáním ho přivoláš."],
  start:["Určuje, kde panáček začíná nový pokus.","Dej ho na bezpečnou pevnou plochu před první překážku.","Poloha a velikost. Velikost ovlivňuje tělo postavy."],
  goal:["Level dokončí panáček při vstupu do cílové zóny, pokud má všechny povinné předměty.","Umísti spodní okraj cíle na podlahu, na kterou hráč dojde.","Poloha, šířka a výška cílové zóny. Povinnost sběru nastav u jednotlivých předmětů."],
  enemyEmber:["Žhavík se zastaví a vychrlí vodorovný plamen. Plamen končí u zdi.","Před ním nech prostor k úniku a umísti kohoutek nebo připojitelnou hadici.","Nastav hlídku, rychlost a dosah útoku. Ve výchozím nastavení ho zneškodní proud vody."],
  enemyThrower:["Mrštič se napřáhne a hodí semeno obloukem.","Před překážku polož kamínek na házení. Panáček ho hází přes F nebo tlačítko Hodit.","Nastav hlídku, rychlost a dosah útoku. Ve výchozím nastavení ho zneškodní zásah kamínkem."],
  enemyRoller:["Balvanec se stočí do koule a rozjede se vpřed.","Umísti nad trasu bednu, kterou může panáček shodit z římsy.","Nastav hlídku, rychlost a dosah útoku. Ve výchozím nastavení ho zneškodní těžký předmět padající shora."],
  enemySpring:["Pružiník vyskočí k panáčkovi a při dopadu zasáhne okolí.","Nech nad ním volno pro skok a vedle něj prostor k úniku.","Nastav hlídku, rychlost a dosah útoku. Ve výchozím nastavení ho zneškodní dopad na hlavu."],
  rect:["Pevný terén, po kterém můžeš chodit.","Podlaha, zeď nebo podesta.","Rozměry, materiál a chování. Volba Rozbít signálem umožní napojit páku nebo tlačítko."],
  ramp:["Šikmý blok, po kterém se dá přejít mezi výškami.","Pozvolný výstup nebo ledový sjezd.","Rozměry, převrácení a povrch. Vyšší a kratší rampa je strmější."],
  steps:["Terén odstupňovaný do schodů.","Výstup, u kterého chceš jednotlivé stupně.","Rozměry, převrácení a materiál. Výškou ovlivníš velikost stupňů."],
  breakIce:["Led lze rozbít kladivem nebo dopady podle nastavení.","Uzavři ledem odbočku a schovej do něj odměnu.","Způsob rozbití, odolnost, nástroj a délka rozpadu."],
  breakWood:["Dřevěný blok se ve výchozím nastavení rozbíjí sekerou.","Schovej do bedny předmět a sekeru polož dřív na trasu.","Potřebný nástroj, odolnost a způsob rozbití."],
  breakStone:["Kamennou překážku ve výchozím nastavení rozbije krumpáč.","Zablokuj zkratku nebo komoru s odměnou.","Nástroj, způsob rozbití, počet zásahů a materiál."],
  breakCrystal:["Rozbitný krystal je ve výchozím nastavení určený pro krumpáč.","Označ výraznou překážku nebo skrytou odměnu.","Nástroj, počet zásahů a délka rozpadu."],
  sword:["Meč sebereš dotykem. U cíle stiskni E nebo Použít.","U rozbitného prvku povol v možnostech rozbití Meč.","Čepel se při použití otočí kolem rukojeti."],
  hammer:["Po sebrání použiješ kladivo klávesou E nebo tlačítkem Použít u odpovídajícího bloku.","Polož ho před led nebo blok nastavený na kladivo.","Poloha a zda je potřeba pro dokončení. U bloku nastav potřebný nástroj."],
  axe:["Po sebrání můžeš sekerou rozbíjet bloky, které ji vyžadují.","Polož ji před dřevěnou bednu s odměnou.","Poloha a povinný sběr. U bedny vyber sekeru jako potřebný nástroj."],
  matches:["Krabičku sirek hráč sebere dotykem. Jedna sirka zapálí jeden kompatibilní oheň nebo svíčku.",
    "U zhasnutého knotu stiskni E nebo Použít. Panáček škrtne a zapálí knot; u hořící svíčky stejnou akcí sfoukne plamen. Ve vlastnostech ohně nejdřív povol Sirky.",
    "V editoru nastav počet sirek v krabičce a případný povinný sběr."],
  lighter:["Zapalovač je pomůcka k opakovanému zapalování svíček a ohňů.",
    "U zhasnutého ohniště stiskni E nebo Použít. Ve vlastnostech ohně nejdřív povol Zapalovač.",
    "Nastav umístění a případný povinný sběr. Kompatibilitu nastav u každého ohně."],
  chainsaw:["Po sebrání použiješ motorovou pilu u kmene klávesou E nebo tlačítkem Použít.","Pilu dej na dostupné místo před první strom. V jednom pokusu ji můžeš použít opakovaně.","Uprav materiál lišty, povinný sběr a volitelné zvuky řetězu."],
  treeOak:["Široký listnatý dub s pevným kmenem. Pokácíš ho motorovou pilou.","Do kmene můžeš schovat klíč nebo odměnu. Při pokácení se předmět uvolní.","Druh stromu, barva koruny, materiál kmene, odolnost, délka pádu a pařez."],
  treeSpruce:["Vysoký jehličnatý strom se stupňovitou korunou. Řeže se u kmene.","Hodí se do užšího průchodu nebo na tajnou odbočku.","Nastav pevnost kmene, kdo ho smí pokácet, a volitelný obsah."],
  treeBirch:["Štíhlý listnatý strom se světlým kmenem. Pokácíš ho motorovou pilou.","Může krýt sběratelský předmět nebo blokovat cestu.","Uprav odolnost, barvu koruny, pád a zobrazení pařezu."],
  pickaxe:["Krumpáč rozbíjí bloky, které ho vyžadují.","Přidej ho před kamennou nebo krystalovou překážku.","Poloha a povinný sběr. U překážky vyber krumpáč."],
  iceCoating:["Tenká kluzká vrstva na terénu.","Polož ji na rampu nebo podestu, která má zůstat pod vrstvou vidět.","Tloušťka, klouzavost, brzdění a vliv svahu."],
  snowCoating:["Vrstva sněhu na podkladu, do které se postava může bořit.","Pokryj krátký úsek podlahy, rampy nebo schodů.","Tloušťka, hloubka a rychlost boření, obnova a rychlost chůze."],
  iceSurface:["Celý blok působí jako kluzký terén.","Dlouhý rozjezd před skokem nebo sjezd.","Klouzavost, síla brzdění, samovolný skluz a maximální rychlost."],
  snowSurface:["Hlubší sněhový blok zpomaluje chůzi a postava se do něj boří.","Zpomal hráče před skokem nebo zakryj sběratelský předmět.","Hloubka a rychlost boření, rychlost chůze a obnova sněhu."],
  boostSurface:["Zrychlí pohyb na daném úseku.","Rozjezd před delším skokem.","Rychlost v procentech běžné chůze a délka úseku."],
  slowSurface:["Pohyb na bloku je pomalejší.","Úsek, kde je potřeba přesnější krok.","Rychlost v procentech běžné chůze a délka úseku."],
  beltSurface:["Pás postavu posouvá, když na něm stojí.","Přeprava mezi překážkami nebo protisměrný úsek.","Rychlost pásu. Znaménko určuje směr."],
  moving:["Plošina převáží postavu. Pro lanovku vyber v propojení nosné lano se dvěma kotvami.","Na všech úsecích trasy povol lanovku. Nastav závěs, typ vozu, rychlost a čekání. Naskoč na podlahu a seskoč ve stanici.","Pohon můžeš ovládat automaticky, pákou nebo tlačítkem. Bez lana slouží plošina jako běžná pohyblivá plocha."],
  bridge:["Most se podle aktivace vysune a zase zasune.","Připoj páku či časové tlačítko nebo vyber naviják mostu. Zvedáním závaží přes kladku vysuneš most.","Šířka určuje dosah. Při povolení navijáku se most zasouvá."],
  ladder:["Postava po žebříku leze nahoru a dolů; po puštění šipek zůstane držet na místě. Šipka do strany žebřík opustí.","Svislý přechod mezi podestami.","Poloha a výška. Horní konec přibliž k podestě."],
  spring:["Odrazí postavu vzhůru po došlapu.","Pod vysoko položenou plošinu nebo tajnou odbočku.","Síla odrazu určuje dosažitelnou výšku. Ověř prostor pro dopad."],
  lift:["Pohyblivý výtah převáží postavu mezi patry.","Vedle podesty se svislou drahou bez bloků nad plošinou.","Posun X/Y, rychlost a pauza. Pauza na koncích dává čas vystoupit."],
  echo:["Pohyblivá plošina nese jen přímo ovládaný stín. Panáček jí projde.","Vytvoř trasu ke spínači pro stín nebo výtah do patra. V nastavení levelu zapni přepínání postav.","Posun X určuje pohyb do stran, posun Y nahoru či dolů. Nastav rychlost, pauzu na koncích a spouštění signálem či časovačem. Cílový bod můžeš táhnout v mapě."],
  rotating:["Plošina se naklání střídavě na obě strany.","Mezi podesty, kde chceš načasovaný přechod.","Perioda, maximální náklon a spouštění."],
  dropBlock:["Blok sjíždí podle časování nebo signálu.","Přejezd mezi patry či časovaná překážka.","Hloubka pádu, intervaly a odezva animace."],
  button:["Stiskem Použít nebo E přepne signál.","Ovládej bránu, most nebo past z dostupného místa.","Vzhled, připojená zařízení a jejich reakce na signál."],
  timedButton:["Po stisku sepne na zadanou dobu.","Před vraty nebo mostem, přes které je nutné rychle přeběhnout.","Doba sepnutí a cílové zařízení. Čas zkus od stisku až do bezpečné zóny."],
  lever:["Pákou ručně přepínáš napojené zařízení.","Za stínovou bránu dej páku, která vypne nástrahy pro panáčka.","Připojená zařízení a jejich reakce. U pasti použij obrácený signál, má-li se sepnout bez aktivní páky."],
  switch:["Sepne došlapem nebo zatížením bednou.","Otevři vrata, když hráč dotlačí bednu na desku.","Poloha, šířka a připojená zařízení."],
  shadowSwitch:["Sepne, když na něm stojí stín.","Nech stín chvíli držet vrata, zatímco panáček proběhne.","Připoj cílové zařízení. Při následování stínu určuje čas na průchod jeho zpoždění."],
  dual:["Vyžaduje současný došlap panáčka a stínu na správných stranách.","Hádanka s přesným postavením obou postav.","Šířka, poloha a připojená zařízení."],
  gate:["Zavírá cestu a po aktivaci ji uvolní.","Výstup z místnosti napoj na páku nebo tlakovou desku.","Spouštění a odezva. Ovládaný stín projde mříží i při zavřené bráně."],
  crumble:["Po došlapu se blok s prodlevou rozpadne.","Nech hráče rychle přeběhnout nebo schválně propadnout do nižšího patra.","Prodleva, délka rozpadu a doba obnovy."],
  spikes:["Vysunuté bodáky zraňují panáčka. Ovládaný stín projde.","Pod načasovaný skok nebo do chodby s vypínačem za překážkou.","Šířka, spouštění, intervaly a odezva."],
  laser:["Aktivní paprsek zasáhne panáčka.","Přehraď úzkou chodbu a nech bezpečné místo na čekání.","Dosah, časový interval nebo signál a odezva."],
  weight:["Kyvadlo může zasáhnout panáčka pohybující se kolem hlavice.","Mezi podesty nebo před páku dosažitelnou stínem.","Perioda, rozkmit a spouštění určují bezpečné okno."],
  boulder:["Balvan se pohybuje po trase a v terénním režimu padá z říms.","Pod hrozící pád dej úkryt nebo volitelnou odměnu.","Konec a mezibody trasy, rychlost, pohyb podle terénu, rozbití při dopadu a obnovení."],
  fog:["Aktivní oblak panáčka zasáhne po vstupu.","Přidej ho do úseku, který lze bezpečně projít během vypnuté fáze.","Rozměry, časování nebo spínač a odezva."],
  portal:["Přenese postavu k vybranému druhému portálu.","Spoj vzdálená patra nebo tajný průchod.","Cílový portál a povolený směr vstupu. Pro návrat nastav cíl i ve druhém portálu."],
  keyGate:["Otevře se, když máš potřebný klíč.","Rozděl trasu na hledání klíče a odemčení průchodu.","Vyber konkrétní klíč nebo povol libovolný. Stín projde mříží i bez klíče."],
  shadowGate:["Zavřenou bránou projde přímo ovládaný stín.","Za bránu dej páku, která vypne nástrahy nebo uvolní jinou cestu panáčkovi.","Poloha a rozměry. Pro otevíratelnou bránu použij běžnou Bránu."],
  beacon:["Dotykem automaticky přepne ovládání na druhou postavu v režimu přepínání.","Na konec stínové trasy za páku, aby se hráč rovnou vrátil k panáčkovi.","Poloha a velikost dotykové zóny. V levelu zapni druhou postavu a přepínání."],
  shadowModePad:["Sešlápne ji panáček. Při následování mění zpoždění, jinak může přepnout režim stínu.","Před časovanými vraty prodluž zpoždění, v další části ho zkrať.","Nové zpoždění, případně Ozvěna pohybu nebo Samostatně ovládaný stín."],
  water:["Pod hladinou ubývá dech. Nahoru plaveš skokem, dolů krčením.","Mělká voda zpomalí chůzi. V hluboké vodě nech místo k nadechnutí.","Nastav čas do utopení a rychlost chůze i plavání."],
  lava:["Při doteku nohama se panáček odrazí od lávy. Když se z ní nedostane nebo vyčerpá počet zásahů, ztratí život.","Pod skok dej pruh lávy a bezpečnou dopadovou plochu.","Nastav počet zásahů a případně interval dalšího popálení při stání."],
  wind:["Vítr postrkuje postavu zvoleným směrem.","Pomoc při skoku nebo místo, kde se jde proti proudu.","Nastav směr, rychlost a velikost. Přidej větrák a v Ovládání vyber spouštěč."],
  updraft:["Vzestupný proud zvedá postavu. Směr můžeš změnit.","Pod vysokou podestou nebo v šachtě.","Nastav rychlost a výšku. Volitelný větrák můžeš ovládat spínačem nebo časovačem."],
  slime:["Sliz sníží odraz a může zpomalit chůzi.","Dej ho do části, kterou má hráč raději obejít nebo přejít opatrně.","Nastav rychlost chůze a odrazu."],
  light:["Jasná zóna stín vyřadí ze spínačů. Vstup ovládaného stínu vrátí ovládání panáčkovi.","Zabraň stínu projít přímo ke spínači a nech mu jinou trasu.","Rozměry a poloha paprsku."],
  crate:["Panáček i ovládaný stín mohou bednu tlačit. Pokud se může rozbít pádem, po tvrdém dopadu praskne a odkryje obsah na místě dopadu.","Připrav stínu cestu k bedně nahoře a panáčkovi bezpečné místo na sebrání obsahu dole.","V části Obsah přiřaď předmět z mapy. Zapni rozbití při pádu a nastav minimální výšku. Pevná bedna obsah udrží."],
  dropChute:["Po sepnutí vysype přiřazené předměty dolů.","Dej shoz k páce dostupné stínu a pod něj místo, kam předmět dopadne.","Obsah vyber z mapy. V nastavení Ovládání připoj páku, tlačítko nebo spínač."],
  socket:["Ve Vazbách zapni trvalé napájení, nebo vyžaduj baterii či stínový střep.","Při přinesení energie otevři bránu nebo spusť výtah.","Zdroj energie, ovládaný objekt a možnost kabelového výstupu."],
  cableSource:["Při trvalém napájení je zdroj připraven hned. Jinak vlož baterii nebo střep přes E nebo Použít. Pak připoj kabel.","Na jednu stranu místnosti dej zdroj a na druhou vstup stroje.","Druh energie, barva a napojení kabelu."],
  cableInput:["Přijme volný konec kompatibilního kabelu a aktivuje napojené zařízení.","Umísti ho poblíž zařízení, které se má po zapojení spustit.","Barva vstupu a ovládaná zařízení. U kabelu lze určit konkrétní vstup."],
  cable:["V Základu zvol režim a délku. Přes ⋯ nastavíš také neomezený dosah.","Naklikat trasu → zdroj → mezibody → zařízení. Pro vypínač vytvoř dvě vedení.","Pevný kabel vede proud ihned po zapnutí. Volný konec vezmi použitím. U poruchy nebo přerušitelného kabelu použij svitek."],
  oneWay:["Deskou lze projít z dovolené strany a dopadnout na ni shora.","Jednosměrný průchod nebo přístup na podestu zespodu.","Směr průchodu, převrácení a rozměry."],
  mossGrip:["Mech přilnavostí ovlivňuje rychlost chůze.","Zpomal postavu na krátkém úseku.","Procento běžné rychlosti, poloha a rozměry."],
  vine:["Dotek trnové liány zasáhne panáčka.","Přidej ji na okraj nebezpečné trasy, kde má hráč možnost úhybu.","Velikost, natočení a poloha určují nebezpečnou oblast."],
  snowGlobe:["Sněžítko se rozbije dopady nebo zásahem kamínkem, pokud povolíš hod.","Zavěs ho pod strop a do jeho obrysu vlož klíč, baterii nebo hvězdu.","Počet zásahů a volba Lze rozbít hodem. Za rozbitým sněžítkem nezapomeň na místo pro dopad odměny."],
  magicWand:["Seber hůlku a mávni klávesou S nebo ikonou hůlky na mobilu. Světelná vlna dočasně odhalí označené prvky v dosahu.","U skryté plošiny, cedule nebo jiného prvku ve Vzhledu zapni odhalení kouzelnou hůlkou.","Ve vlastnostech hůlky můžeš nastavit dosah, dobu odhalení a prodlevu mezi mávnutími."],
  throwStone:["Seber ho a stiskni F nebo tlačítko Hodit. Panáček zamíří na blízký rozbitný cíl před sebou.","Polož kamínek pod zavěšené sněžítko nebo před bednu, kterou má hráč rozbít z dálky.","U cíle zapni Lze rozbít hodem. Kamínek můžeš použít opakovaně."],
  battery:["Sebraná baterie napájí zásuvku nastavenou na baterii.","Před elektrické zařízení dej baterii nebo ji ukryj do odbočky.","Poloha a povinný sběr. U zásuvky vyber baterii."],
  moon:["Sběratelský předmět, který se počítá do výsledku.","Odměna v tajné či náročnější odbočce.","Poloha a povinný sběr. Volitelný Měsíc lze minout."],
  shard:["Sběratelský stínový střep může napájet zásuvku nastavenou na střep.","Odměna v odbočce nebo součást elektrické hádanky.","Poloha, povinný sběr a kompatibilní druh energie v zásuvce."],
  key:["Sebraným klíčem otevřeš odpovídající uzamčenou bránu.","Schovej ho do odbočky před uzamčenou bránou.","Poloha a povinný sběr. Konkrétní klíč se vybírá u brány."],
  star:["Sběratelská hvězda se zobrazí ve výsledcích i samostatně.","Viditelná odměna za skok nebo skrytá hvězda v bedně.","Poloha a volba Povinné pro dokončení."],
  gear:["Ozubené kolo je sběratelský předmět.","Odměna v servisní chodbě nebo povinný cíl odbočky.","Poloha a volba Povinné pro dokončení."],
  rope:["W nebo Šplhat tě chytí za lano. Doleva a doprava ručkuješ, nahoru se vytáhneš na pochozí úsek. Dolů se pustíš.","Vyber kotvy a nastav body trasy. Pro každý úsek zvol chůzi, ručkování, skluz nebo lanovku. Na šikmém laně tlačítkem Skluz nebo Shift rozjedeš i zastavíš sjezd.","Na volném laně se rozkývej do stran a odraz se tlačítkem Skluz. Při puštění přes W si zachováš rychlost."],
  ropePost:["U první kotvy zvol Použít nebo stiskni E s lanem v batohu. Zkontroluj délku a u druhé kotvy úvaz dokonči.","Další použití u první kotvy rozdělaný úvaz zruší. Hotové lano lze odvázat až po uvolnění zátěže.","Při návratu ke kontrolnímu bodu se volný konec vrátí do batohu."],
  checkpoint:["Uloží návratové místo při pádu nebo zásahu.","Na bezpečnou plochu po zvládnutí obtížné části.","Poloha, vzhled a možnost při prvním průchodu panáčka přivolat stín."],
  girder:["Výztuha je dekorace, kterou postavy projdou.","Pod zavěšenou podestu nebo jako součást konstrukce v pozadí.","Poloha, velikost a natočení."],
  hint:["Po přiblížení ukáže tvoji zprávu.","Dej ji před novou mechaniku, kde hráč potřebuje krátkou radu. Vyber provedení na tyči, na zeď, závěsné nebo vývěsní na bočním držáku.","Ve vlastnostech vyber Upravit text. Použij více řádků a herní ikony a zkontroluj náhled před uložením levelu."]
};

function editorHelpKey(object){
  if(object?.controlArt?.startsWith("aqua")||object?.assetStyle?.startsWith("aqua-"))return editorMapObjectType(object).key;
  if(object?.controlArt?.startsWith("wire"))return powerIds[+object.controlArt.slice(4)];
  if(object?.boardKind)return object.controlArt;
  if(object?.lockKind&&object.controlArt)return "lock-"+object.lockKind;
  if(object?.controlArt)return "mechanical-"+object.controlArt;
  if(object?.doorArt)return "painted-"+object.doorArt;
  if(object?.caseArt)return "painted-"+object.caseArt;
  if(!object)return "map";
  if(object.type==="collectible")return object.rewardKind?"treasure-"+object.rewardKind:"collectible";
  if(object.terrainSprite&&typeof editorTerrainSprite==="function"&&editorTerrainSprite(object))return "terrain-"+object.terrainSprite;
  if(object.assetStyle==="ropeWalkway")return "ropeWalkway";
  if(object.type==="battery"&&object.toolArt&&typeof editorPaintedBattery==="function"){
    const battery=editorPaintedBattery(object.toolArt);
    if(battery)return battery.id;
  }
  if(object.type==="waterTank")return object.hasFloat?"floatTank":"waterTank";
  if(object.type==="water")return object.waterTemperature==="warm"?"hotWater":"water";
  if(object.type==="waterTap")return object.waterTemperature==="warm"?"hotTap":"waterTap";
  const candidates=editorCatalog.filter(item=>item.type===object.type);
  if(object.type==="block"){
    const match=candidates.find(item=>object.breakable?item.breakable&&item.material===object.material:
      !item.breakable&&(object.behavior==="solid"?item.shape===object.shape&&!item.behavior:
      item.behavior===object.behavior&&(item.surfaceVisual||"solid")===(object.surfaceVisual||"solid")));
    return match?.id||(object.breakable?"breakStone":"rect");
  }
  if(object.type==="socket")return object.socketMode==="cable"?"cableSource":"socket";
  if(object.type==="cable")return "cable";
  if(object.type==="lamp"&&object.lampStyle)return object.lampStyle;
  return candidates[0]?.id||"map";
}

function editorHelpEntry(id){
  if(frostArt.has(id)||gardenArt.has(id)||soundArt.has(id)||hoistArt.has(id))return editorMachineHelp[id.split("-")[1]];
  if(opticSkins.has(id))return editorMachineHelp[id.split("-")[1]];
  if(id?.startsWith("aqua-pipe-"))return ["Modrý vstup přibliž ke zlatému konci předchozí trubky.","Z volného konce voda padá do prostoru. Pod něj postav nádrž nebo vodní kolo.","Ve Vazbách změň cíl nebo spoj odpoj. Průchozí ventil otevři pomocí E nebo Použít."];
  if(id==="aqua-pump")return ["Spustí přítok po přivedení proudu nebo signálu.","Pevným kabelem připoj zásuvku. Ve Vazbách zvol Potrubí · cíl a vyber nádrž.","Ventil přívodu musí být otevřený. Připojená hadice má přednost před potrubím."];
  if(id==="aqua-valve")return ["Otevírá nebo zavírá přívod.","U čerpadla nebo kohoutku vyber ve Vazbách tento prvek jako Ventil přívodu.","Stiskni E nebo Použít. Ventil pustí vodu jen z aktivního zdroje."];
  if(id==="aqua-drain")return ["Ovládá odtok z nádrže.","U nádrže nastav nenulový odtok a ve Vazbách vyber tento prvek jako Ovladač výpusti.","Otevři výpust pomocí E nebo Použít. Pokud přítok převyšuje odtok, hladina dál stoupá."];
  if(["aqua-feed-cold","aqua-feed-hot","aqua-feed-mix"].includes(id)){
    const mixed=id==="aqua-feed-mix",hot=id==="aqua-feed-hot";
    return [mixed?"Kohoutek mění teplotu podle signálu; bez ovladače je voda studená.":hot?"Přívod horké vody; při povoleném opaření může proud ublížit panáčkovi.":"Přívod studené vody.",
      "Ve Vazbách vyber Potrubí · cíl nebo přibliž výstup k dalšímu dílu. Bez potrubí proud vytéká do prostoru.",
      mixed?"Nastav průtok a Ovladač teploty · sepnutý = horká.":"Nastav průtok, spouštění a počáteční stav kohoutku."];
  }
  if(id?.startsWith("aqua-"))return editorHelpEntry(id.slice(5));
  if(id?.endsWith("-electric-battery")&&editorCatalog.some(item=>item.id===id&&item.type==="battery"))return editorHelpEntry("battery");
  if(id==="ropeWalkway")return ["Dřevěná lanová lávka se při chůzi prohýbá a může se vysouvat podle svého ovládání.","Připoj oba konce k bezpečnému došlapu. Pro pohyblivou lávku nastav příslušný signál.","Nastav šířku, průhyb při chůzi (0–40 px), spouštění a rychlost animace."];
  const variant={blueCargoGate:"gate",rivetedBridge:"bridge",armoredLift:"lift",greenSteelCrate:"crate",treadDeck:"oneWay",navyLever:"lever",treadSwitch:"switch",rivetedBackdrop:"backPanels"}[id];
  if(variant){const base=editorHelpEntry(variant);if(base)return [base[0],base[1],base[2]+" Obrázkový vzhled nemění funkci prvku."];}
  if(id==="tree"||/^tree[A-Z]/.test(id))return ["Strom může ukrývat odměnu.","Ve vlastnostech otevři Předměty uvnitř stromu. Přidej předmět a zvol efekt odhalení.","Při rozbití ověř, že má hráč v mapě dostupný povolený nástroj."];
  if(id==="bronzeBreakPanel")return ["Rozbitný bronzový plát zakryje průchod.","Před panel umísti kladivo nebo jiný povolený nástroj.","Nastav odolnost, způsob rozbití a požadovaný nástroj. Výchozím nástrojem je kladivo."];
  if(id?.startsWith("electric-"))return editorHelpEntry(id.slice(9));
  if(id==="powerRouter")return ["Směruje napájení do větve A nebo B.","Vyber napájecí vstup a vlož dva výstupy větve. U každého vyber tento přepínač a jinou větev.","Nastav výchozí větev a prodlevu. Ve hře přepni pomocí E nebo Použít."];
  if(id==="powerBranch")return ["Pošle signál, když má přepínač proud a zvolil tuto větev.","Napoj na větev A dveře a na B výtah.","Zkontroluj přiřazený přepínač a písmeno větve."];
  if(["cableHook","cableRing","cableClip","cablePulley"].includes(id))return ["Slouží jako mezibod trasy kabelu.","Při kreslení trasy klikni na úchyt a pokračuj k dalšímu bodu nebo cíli.","Zdroj a příjemce nastav na kabelu. Úchyt sám proud nedodává."];
  if(id?.startsWith("board-"))return ["Umísti tabulku do mapy.","Ve Fyzice sestav pořadí zleva doprava.","Na zámku vyber tuto tabulku jako řešení."];
  if(id?.startsWith("lock-"))return ["Použitím otevři panel a zadej kombinaci.","Ve Fyzice vyber tabulku s řešením. Bez ní lze zadat vlastní kód a zapnout paměťovou hru. Ve Vazbách můžeš při chybě spustit past.","Nula vypíná časový limit nebo omezení pokusů. Po úspěchu panel trvale vysílá signál."];
  if(id?.startsWith("mechanical-")){
    const entry=editorCatalog.find(x=>x.id===id);
    if(entry){const info=editorHelpEntry(entry.type)||[];
      return [info[0]||entry.label,info[1]||"Propoj s ovládaným prvkem.",(info[2]||"")+" V nabídce Vzhled vyber povrch. Pohyb ověříš přehráním ukázky."];
    }
  }
  if(id?.startsWith("painted-door"))return ["Průchod otevřeš ručně, klíčem, přiblížením, ovladačem nebo časovačem.","Na mapě se používá plná předloha. V nastavení zvol, kdo smí projít. Ve Vazbách můžeš sladit otevření s jiným průchodem.","Při ručním otevírání ponech prodlevu na nule, pokud chceš zavírat druhým použitím."];
  if(id==="painted-caseGold"||id==="painted-caseSilver")return ["Kovová bedna se skrytým obsahem.","Ve Vazbách přidej odměnu. V chování nastav nástroje a odolnost.","Po třetím zásahu se při výchozím nastavení rozpadne."];

  if(id?.startsWith("painted-case"))return ["painted-caseChest","painted-caseChestGold","painted-caseChestSilver","painted-caseSafe","painted-caseWardrobe"].includes(id)?["Otevři úkryt tlačítkem použití.","Můžeš vyžadovat klíč a schovat dovnitř odměnu. V obrázkových variantách zvol povrch podle prostředí. Na mapě se vykreslí v plném rozlišení.","Nastav případný zámek a obsah úkrytu; předmět se uvolní po otevření."]:["Po zásazích se objevují praskliny.","Nastav odolnost, povolené nástroje a obsah. Po rozbití se odměna uvolní.","Výchozí odolnost je tři zásahy; pro konkrétní překážku ji můžeš změnit."];
  if(id?.startsWith("treasure-"))return ["Seber dotykem. Každý druh pokladu se počítá samostatně.","V hodnocení vyber požadovaný počet. Vzhled změníš v Obrázkových variantách.","Varianty stejného druhu se pro hodnocení sčítají."];
  if(["star","moon","gear","diamond","shard","cable"].includes(id)){
    const info=editorHelpEntries[id]||["Sebratelný předmět.","Použij v mapě.",""];
    return [info[0],info[1],info[2]+" Ve Vzhledu zvol jedno z 15 barevných provedení."];
  }
  if(["hammer","axe","pickaxe","chainsaw","sword","magicWand","matches","lighter","key","battery","throwStone","seed"].includes(id)){
    const info=editorHelpEntries[id]||["Semínko vlož do květináče.","Použij E po sebrání.","Zasazení spotřebuje semínko."];
    return [info[0],info[1],info[2]+" Ve Vzhledu zvol jedno z 15 provedení. Ukázka přehraje práci nástroje. Původní kresbu najdeš v archivu."];
  }
  if(typeof paintedTopEdges!=="undefined"&&id?.startsWith("terrain-")&&Object.hasOwn(paintedTopEdges,id.slice(8)))
    return ["Obrázkový prvek s došlapem podle horního obrysu.","Pro chůzi nastav roli terénu a vypni průchod shora. Přes šikmou střechu můžeš přejít z obou stran.","Povrch se přizpůsobí velikosti i zrcadlení."];
  if(typeof seasonalArt==="function"&&id?.startsWith("terrain-")&&seasonalArt({terrainSprite:id.slice(8)}))
    return ["Sezónní terén ve vysokém rozlišení s pevným poměrem stran.","Táhni za roh nebo v části Velikost obrázku nastav Měřítko (%). Volbou Původní herní velikost se vrátíš na 100 %.","Při změně šířky se dopočítá výška a naopak. Horní limit závisí na rozlišení kresby."];
  if(typeof editorTerrainSprite==="function"&&id?.startsWith("terrain-")&&editorTerrainSprite({terrainSprite:id.slice(8)}))
    return ["Obrázkový terén s kolizním obrysem podle podkladu; v režimu dekorace je průchozí.",
      "Napojuj skutečné povrchy, ne průhledné okraje obrázku. Pokud obrázek představuje kohoutek, potrubí nebo lucernu, pro funkci použij odpovídající interaktivní prvek.",
      "Uprav rozměry, natočení, zrcadlení a průchodnost. Pro více podlah lze zvolit Horní patro · vstup pouze doskokem."];
  if(id==="darkZone")return ["Ztmaví část mapy a nechá vyniknout skutečná světla.","Vyznač místnost nebo tunel a propoj oblast s vypínačem.",
    "Uprav tvar, intenzitu, odstín, okraj a reakci na signál."];
  const fire=editorFireStyle({type:"lamp",lampStyle:id});
  if(fire)return [fire.wax?"Svíčka má pohyblivý plamen a skutečně osvětluje své okolí.":"Oheň má animované plameny, jiskry a osvětluje své okolí.",
    "Nastav počáteční stav a povol sirky, zapalovač nebo obojí. Pokud je povolené uhašení vodou, proud zhasne plamen a krátce zůstane kouř.",
    "Nastav dosah, barvu, měkkost a sílu světla. U hašení lze vybrat konkrétní zdroj vody."];
  if(editorLampCatalog.some(item=>item.id===id))return ["Svítidlo osvětluje herní scénu včetně tmavých oblastí.",
    "Připoj na vypínač, páku, desku nebo kabelový okruh, nebo nech lampu svítit trvale.",
    "Nastav tvar, dosah, rozptyl, sílu, barvu, stíny a časování."];

  if(typeof editorMachineHelp!=="undefined"&&editorMachineHelp[id])return editorMachineHelp[id];
  if(id==="waterTap")return ["Přívod teplé nebo studené vody.","Použij kohoutek přímo nebo ho zapoj na páku v Ovládání.","Nastav teplotu, průtok a počáteční stav."];
  if(id==="waterHose")return ["Ve Vzhledu vyber jednu z 15 variant. Hadice se dotykem sebere do inventáře. Ke kohoutku ji hráč připojí interakcí.","Volný konec položíš klávesou R nebo tlačítkem Položit hadici. Proud naplní nádrž a může zchladit lávu.","Nastav délku a dostřik."];
  if(id==="waterTank")return ["Hladina stoupá a po dosažení prahu sepne signál.","Vlož ji do existující chodby nebo jámy. Po naplnění se v ní dá plavat.","Nastav hladinu, odtok a práh. U brány vyber oblast jako ovladač."];

  if(editorBackdropProps.has(id)){
    return ["Průchozí rekvizita vykreslená za terénem a postavami.",
      editorCableMounts.has(id)?"Při kreslení trasy kabelu klikni na úchyt. Bod se přichytí k jeho středu.":
        editorBackdropWalls.has(id)?"Umísti na stěnu vypínač, zásuvku, trasu kabelu nebo drobné vybavení.":
        "Použij ji jako vybavení místnosti v pozadí.",
      "Uprav barvu, krytí, polohu, velikost a natočení."];
  }
  if(id.startsWith("portal-"))return editorHelpEntries.portal;
  if(id.startsWith("checkpoint-"))return editorHelpEntries.checkpoint;
  if(id.startsWith("hint"))return editorHelpEntries.hint;
  const outdoor=editorCatalog.find(item=>item.id===id&&item.section);
  if(outdoor)return [outdoor.label+" slouží jako průchozí rekvizita.",
    "Použij ji jako vybavení scény. Pro fyzickou překážku, skutečné osvětlení nebo průchod přidej odpovídající funkční prvek.",
    "Uprav rozměry, natočení, zrcadlení, krytí a vrstvu vykreslení."];
  return editorHelpEntries[id]||(id.startsWith("button-")?editorHelpEntries.button:undefined);
}
