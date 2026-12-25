"use strict";

(() => {
  const panel = document.querySelector("#prototyp");
  const canvas = panel.querySelector("#arcade-canvas");
  const sceneWidth = canvas.width;
  const sceneHeight = canvas.height;
  const ctx = canvas.getContext("2d");
  const pad = panel.querySelector("#shadow-pad");
  const inputs = new Map();
  const status = panel.querySelector("#arcade-status");
  const jumpColor = "#e9c2ff";
  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));

  function box(x,y,w,h,color) {
    ctx.fillStyle = color;
    ctx.fillRect(x,y,w,h);
  }
  function disk(x,y,r,color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x,y,r,0,Math.PI*2);
    ctx.fill();
  }
  function text(value,x,y,color="#f5f7fb",size=22) {
    ctx.fillStyle = color;
    ctx.font = "600 "+size+"px system-ui";
    ctx.fillText(value,x,y);
  }
  function line(color,width,...points) {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    points.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    ctx.stroke();
  }
  const ground=289;

  function backdrop(isTraining) {
    const sky=ctx.createLinearGradient(0,0,0,ground);
    sky.addColorStop(0,"#101222");
    sky.addColorStop(.6,isTraining ? "#3d3b55" : "#33324d");
    sky.addColorStop(1,"#6b4c60");
    box(0,0,sceneWidth,sceneHeight,sky);

    const moon=ctx.createRadialGradient(453,92,5,453,92,91);
    moon.addColorStop(0,"#dfbfa58c");
    moon.addColorStop(1,"#d4a9ad00");
    box(362,1,182,182,moon);
    disk(453,92,18,"#e9cbb1");
    disk(460,85,16,"#777088");
    for (let i=0;i<34;i++) {
      const x=(i*173+31)%590;
      const y=25+(i*79)%155;
      disk(x,y,i%7===0 ? 1 : .45,i%7===0 ? "#e4c3ae99" : "#dbc9d553");
    }

    for (let i=0;i<13;i++) {
      const x=i*49-12;
      const y=190+(i*47)%60;
      const width=18+(i*11)%25;
      box(x,y,width,ground-y,"#2b283f");
      box(x+3,y-3,width-6,3,"#2b283f");
      if (i%2===0) box(x+6,y+9,3,7,"#f1ab7855");
    }
    const haze=ctx.createLinearGradient(0,205,0,ground);
    haze.addColorStop(0,"#a16d7700");
    haze.addColorStop(.8,"#a16d7742");
    haze.addColorStop(1,"#a16d7708");
    box(0,205,sceneWidth,ground-205,haze);
  }

  function stoneFloor(start,end) {
    const stone=ctx.createLinearGradient(0,ground,0,sceneHeight);
    stone.addColorStop(0,"#403443");
    stone.addColorStop(1,"#211e2c");
    box(start,ground,end-start,sceneHeight-ground,stone);
    for (let row=0;row<5;row++) {
      const y=ground+9+row*23;
      line("#17162385",1,[start,y],[end,y]);
      for (let x=start+12+(row%2)*23;x<end;x+=48) {
        line("#17162385",1,[x,y],[x,y+23]);
        if (x+3<end) box(x+3,y+3,Math.min(11,end-x-3),1,"#bd989126");
      }
    }
    line("#b79ba5",2,[start,ground],[end,ground]);
    line("#7b566e",1,[start,ground+3],[end,ground+3]);
  }

  const gateX=365;
  const switchX=128;
  const switchEnd=205;
  const holdTime=.35;
  const suggestedHold=1;
  const onSwitch = actor => actor && actor.x>=switchX && actor.x<=switchEnd && actor.y===ground;
  const walkSpeed = 90;
  const avatarScale = 1.35;

  function heldDirection() {
    const held = [...inputs.values()];
    return Number(held.includes("right")) - Number(held.includes("left"));
  }

  function runner(x,y,body,stopped,time,facing) {
    const stride=y===ground ? (stopped ? 0 : Math.sin(time*23)*5) : -3;
    const isShadow = body === "#b094fff0";
    if (isShadow) {
      drawShadowAvatar(ctx,x,y,stopped ? 0 : facing,stride,avatarScale);
    } else {
      drawAvatar(ctx,x,y,stopped ? 0 : facing,stride,avatarScale,outfit);
    }
  }

  const shadow = {
    instructions:"Drž ▶. Na fialovém spínači pusť šipku.",
    fresh: () => ({x:43,y:ground,vy:0,t:0,history:[],ghost:null,open:false,passed:false,
      stopped:true,facing:1,hold:0,ghostHold:0,gate:0,blocked:0}),
    press(s) {if(s.y===ground && !s.vy && (s.x<230 || s.x>=275)) s.vy=-370;},
    update(s,dt) {
      s.t+=dt;
      while(s.history.length>1 && s.history[1].t<=s.t-2) s.history.shift();
      s.ghost=s.t>=2 ? s.history[0] : null;
      if(onSwitch(s.ghost)) {
        if(s.ghost.stopped) s.ghostHold+=dt;
        else if(s.ghostHold<holdTime) s.ghostHold=0;
      } else s.ghostHold=0;
      s.open=s.ghostHold>=holdTime;
      s.gate=clamp(s.gate+(s.open ? 4.5 : -3.4)*dt,0,1);
      const direction=heldDirection();
      s.facing=direction || s.facing;
      s.stopped=!direction && s.y===ground && !s.vy;
      const nextX=clamp(s.x+direction*walkSpeed*dt,18,565);
      if (s.gate>=.84 || s.passed || nextX<gateX) {
        s.x=nextX;
        if(s.x>=gateX) s.passed=true;
      }
      if (s.y!==ground || s.vy || (s.x>=230 && s.x<275)) {
        s.vy+=910*dt;
        s.y+=s.vy*dt;
        if((s.x<230 || s.x>=275) && s.y>=ground && s.y<ground+12 && s.vy>=0) {
          s.y=ground;
          s.vy=0;
        }
      }
      s.hold=s.stopped && onSwitch(s) ? s.hold+dt : 0;
      s.blocked=!s.passed && direction>0 && s.x>=gateX-2 ? s.blocked+dt : 0;
      s.history.push({x:s.x,y:s.y,t:s.t,stopped:s.stopped,facing:s.facing});
      const canStop=onSwitch(s) && !s.vy;

      if(s.y>335) finish(false,"Propast! Skoč u žluté značky.");
      else if(s.x>=540) finish(true,"Prošla jsi! Stín zopakoval tvoje zastavení a podržel bránu.");
      else if(s.blocked>1.8) finish(false,"Brána zůstala zavřená. Na fialovém spínači pusť šipku a počkej na plný kruh.");
      else if(s.passed) say("Brána je za tebou. Doběhni do cíle.");
      else if(s.open) say("Stín drží spínač. Brána se zvedá!");
      else if(s.stopped && canStop) say(s.hold<suggestedHold ? "Počkej, dokud se kruh nenaplní." : "Kruh je plný. Pokračuj šipkou doprava.");

      else if(s.x>=275) say("Stín míří na spínač. Sleduj bránu.");
      else if(s.x>=207 && s.x<230 && s.y===ground) say("Teď skoč!");
      else if(canStop) say("Teď pusť šipku na fialovém spínači.");
      else if(s.x<switchX) say(shadow.instructions);
    },
    draw(s) {
      backdrop(false);
      stoneFloor(0,230);
      stoneFloor(275,600);
      box(switchX,ground-5,switchEnd-switchX,8,s.open ? "#f2cdff" : "#b482d7");
      const charging=s.stopped && onSwitch(s);
      const charge=charging ? s.hold/suggestedHold : s.ghostHold/holdTime;
      if(charge>0) {
        const x=charging ? s.x : s.ghost.x;
        ctx.strokeStyle=s.open ? "#aaffc8" : "#f2cdff";
        ctx.lineWidth=4;
        ctx.beginPath();
        ctx.arc(x,ground-78,13,-Math.PI/2,-Math.PI/2+Math.min(1,charge)*Math.PI*2);
        ctx.stroke();
      }
      const atJump = s.x>=207 && s.x<230 && s.y===ground;
      box(209,ground-4,15,7,atJump ? "#fff2ac" : "#e5ba6b");
      text("SPÍNAČ",123,315,"#e9c2ff",13);
      text("SKOK",210,315,"#ffe399",13);
      line("#e5ba6b",2,[216,297],[216,302]);
      const gateColor=s.open ? "#aaffc8" : "#ffad99";
      const doorBottom=ground-105*s.gate;
      line("#737094",4,[gateX-11,ground],[gateX-11,156],[gateX+18,156],[gateX+18,ground]);
      for(let y=163;y<doorBottom-3;y+=9) box(gateX-8,y,23,5,"#bab5db");
      box(gateX-8,doorBottom-5,23,5,gateColor);
      disk(gateX+4,146,5,gateColor);
      if(s.ghostHold>0) line(s.open ? "#aaffc880" : "#ba98e46b",2,[switchEnd,ground+7],[gateX+4,ground+7],[gateX+4,ground]);
      box(547,205,27,84,"#f5c68b38");
      line("#f6d4a0",4,[547,286],[547,205],[574,205],[574,286]);
      if(s.ghost) runner(s.ghost.x,s.ghost.y,"#b094fff0",s.ghost.stopped,s.t,s.ghost.facing);
      runner(s.x,s.y,"#ffdfb6",s.stopped,s.t,s.facing);
      text("STÍN",24,42,jumpColor,18);
      const timer=clamp(s.t/2,0,1);
      box(88,31,96,10,"#786487");
      box(88,31,96*timer,10,jumpColor);
      const gateLabel=s.open ? (s.gate===1 ? "OTEVŘENO" : "OTEVÍRÁ SE") :
        (s.gate===0 ? "ZAVŘENO" : "ZAVÍRÁ SE");
      text(gateLabel,315,120,gateColor,18);
    }
  };

  const boostPad = {start: 155, end: 265, multiplier: 1.5};
  const onBoostPad = x => x >= boostPad.start && x < boostPad.end;

  function updateOnFlatGround(s, dt, speed) {
    const direction = heldDirection();
    s.facing = direction || s.facing;
    const nextX = clamp(s.x + direction * speed * dt, 18, 582);
    s.stopped = nextX === s.x;
    s.x = nextX;
    s.t += dt;
  }

  const walk = {
    instructions: "Přejdi přes plošku ×1,5 a pusť šipku na značce za ní.",
    fresh: () => ({x: 120, t: 0, stopped: true, facing: 1}),
    update(s, dt) {
      const speed = onBoostPad(s.x) ? walkSpeed * boostPad.multiplier : walkSpeed;
      updateOnFlatGround(s,dt,speed);
    },
    draw(s) {
      backdrop(true);
      const atMark = Math.abs(s.x - 300) <= 12;
      const markColor = atMark && s.stopped ? "#aaffc8" : "#e9c2ff";
      stoneFloor(0,sceneWidth);
      const boostColor = onBoostPad(s.x) ? "#b9fff0" : "#71cdbb";
      box(boostPad.start, ground - 5, boostPad.end - boostPad.start, 8, boostColor);
      ctx.textAlign = "center";
      text("ZRYCHLENÍ ×1,5", (boostPad.start + boostPad.end)/2, ground + 37, boostColor, 12);
      ctx.textAlign = "start";
      box(288, ground - 3, 24, 6, markColor);
      line(markColor, 2, [300, ground + 8], [300, ground + 17]);
      ctx.textAlign = "center";
      text("ZASTAV TADY", 300, ground + 37, markColor, 12);
      ctx.textAlign = "start";
      runner(s.x, ground, "#ffdfb6", s.stopped, s.t, s.facing);
    }
  };

  const outfit={...baseAvatar};
  function restoreEditorAppearance(saved){
    for(const key of Object.keys(baseAvatar)){
      if(typeof saved?.[key]==="string"&&saved[key].length<40)outfit[key]=saved[key];
    }
  }
  try{restoreEditorAppearance(JSON.parse(localStorage.getItem("stiny-appearance-v1")));}catch{}
  fetch("/api/appearance").then(response=>response.ok?response.json():null).then(restoreEditorAppearance).catch(()=>{});
  const freePlay = setupFreePlay(panel.querySelector(".free-lab"),outfit);
  const levelEditor = setupLevelEditor(panel.querySelector(".level-editor"),outfit);
  const gameView = panel.querySelector(".prototype-game");

  const menu = panel.querySelector(".test-menu");
  const sceneButtons = [...menu.querySelectorAll("[data-scene]")];
  const help = panel.querySelector("#arcade-help");
  const shadowHelp = help.textContent;
  const scenes = new Map([
    ["editor", {game:walk,title:"Editor",help:walk.instructions}]
  ]);
  let scene;

  function selectScene(name) {
    const selected = scenes.get(name);
    scene = selected.game;
    panel.dataset.scene = name;
    for (const button of sceneButtons) {
      button.setAttribute("aria-pressed", String(button.dataset.scene === name));
    }
    panel.querySelector("#arcade-title").textContent = selected.title;
    help.textContent = selected.help;
    panel.querySelector("#keyboard-help").textContent = scene === shadow
      ? "Pohyb: ← a → nebo A a D. Skok: ↑ nebo mezerník."
      : "Pohyb: ← a → nebo A a D.";
    pad.querySelector('[data-control="jump"]').hidden = scene !== shadow;
    const playingFree = name === "volna";
    gameView.hidden=playingFree||name==="editor";
    levelEditor.setVisible(name==="editor");
    freePlay.setVisible(playingFree);
    reset();
    resizeCanvas();
  }

  menu.addEventListener("click", event => {
    const button = event.target.closest("[data-scene]");
    if (button && button.dataset.scene !== panel.dataset.scene) {
      const url = new URL(location.href);
      url.searchParams.delete("scena");
      history.replaceState(null,"",url);
      selectScene(button.dataset.scene);
    }
  });
  panel.querySelector(".test-menu-return").addEventListener("click", () => {
    panel.querySelector(".view-return").click();
    menu.querySelector('[aria-pressed="true"]').focus();
  });

  let state;
  let mode;
  let previous=0;

  function say(message) {
    if (status.textContent!==message) status.textContent=message;
  }
  function finish(won,message) {
    mode=won ? "won" : "lost";
    clearInputs();
    say(message);
  }
  function reset() {
    state=scene.fresh();
    mode="ready";
    clearInputs();
    say(scene.instructions);
    paint();
  }
  function resizeCanvas() {
    if (syncCanvasPixels(canvas,ctx,sceneWidth,sceneHeight)) paint();
  }

  function paint() {
    scene.draw(state);
    if(mode==="won" || mode==="lost") {
      box(0,0,600,400,"#10142699");
      const label=mode==="won" ? "Vyřešeno" : "Zkus to znovu";
      ctx.textAlign="center";
      text(label,300,207,"#fff0ce",37);
      ctx.textAlign="start";
    }
  }
  function tick(now) {
    const dt=Math.min(.035,(now-previous)/1000);
    previous=now;
    if (mode==="running") {
      scene.update(state,dt);
      paint();
    }
    requestAnimationFrame(tick);
  }
  panel.querySelector("#arcade-reset").addEventListener("click",reset);
  function paintInputs() {
    const held=[...inputs.values()];
    for(const button of pad.querySelectorAll("button")) {
      button.toggleAttribute("data-held",held.includes(button.dataset.control));
    }
  }
  function clearInputs() {inputs.clear();paintInputs();}
  function startInput(id,control) {
    if(inputs.has(id) || (scene !== shadow && control==="jump")) return;
    if(mode==="won" || mode==="lost") return;
    if(mode==="ready") mode="running";
    inputs.set(id,control);
    if(control==="jump") scene.press?.(state);
    paintInputs();
  }
  function stopInput(id) {inputs.delete(id);paintInputs();}
  pad.addEventListener("contextmenu",event=>event.preventDefault());
  for(const button of pad.querySelectorAll("button")) {
    button.addEventListener("pointerdown",event=>{
      if(event.button!==0) return;
      button.setPointerCapture(event.pointerId);
      startInput(event.pointerId,button.dataset.control);
    });
    for(const name of ["pointerup","pointercancel","lostpointercapture"]) {
      button.addEventListener(name,event=>stopInput(event.pointerId));
    }
    button.addEventListener("click",event=>{
      if(event.detail===0 && button.dataset.control==="jump") {
        startInput("accessibility","jump");
        stopInput("accessibility");
      }
    });
  }
  const shadowKeys={ArrowLeft:"left",KeyA:"left",ArrowRight:"right",KeyD:"right",ArrowUp:"jump",Space:"jump"};
  window.addEventListener("keydown",event=>{
    if(gameView.hidden || !shadowKeys[event.code]) return;
    if(event.code==="Space" && event.target instanceof HTMLButtonElement && !pad.contains(event.target)) return;
    event.preventDefault();
    startInput(event.code,shadowKeys[event.code]);
  });
  window.addEventListener("keyup",event=>{if(inputs.has(event.code)) stopInput(event.code);});
  window.addEventListener("blur",clearInputs);

  const initialScene = new URLSearchParams(location.search).get("scena");
  selectScene(scenes.has(initialScene) ? initialScene : "editor");
  new ResizeObserver(resizeCanvas).observe(canvas);
  window.addEventListener("resize", resizeCanvas);
  requestAnimationFrame(tick);
})();
