"use strict";

const gameControlArt=(()=>{
  const p=(d,style="")=>`<path d="${d}" ${style}/>`;
  const dot=(x,y,r,style="")=>`<circle cx="${x}" cy="${y}" r="${r}" ${style}/>`;
  const rect=(x,y,w,h,style="",radius=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" ${style}/>`;
  const ink=fill=>`fill="${fill}" stroke="none"`;
  const gold="#f4c578",violet="#bd8ffc",green="#80e2b3",blue="#9fdcf3",dark="#221832";
  const body=(shadow)=>shadow?violet:gold;
  const spark=(x,y,r,fill)=>p(`M${x} ${y-r}l${r*.28} ${r*.72} ${r*.72} ${r*.28} -${r*.72} ${r*.28} -${r*.28} ${r*.72} -${r*.28} -${r*.72} -${r*.72} -${r*.28} ${r*.72} -${r*.28}Z`,ink(fill));

  function rope(s){
    return p("M15 3v26m-3 0V3m-2 4 6 4m-6 4 6 4m-6 4 6 4")+p(s.held?"M21 19h8m-4-4 4 4-4 4":"M29 19h-8m3-4-3 4 3 4");
  }

  function painted(action,s){
    const outline='stroke="#33223b" stroke-width="1.25"';
    const character=(color,x,y)=>`<g transform="translate(${x} ${y})">${dot(0,0,6,`fill="${color}" ${outline}`)}${p("M-3 6h6l3 5-3 2-1 5h-3l-1-5-3-2z",`fill="${color}" ${outline}`)}${dot(-2,0,1,ink(dark))}${dot(2,0,1,ink(dark))}</g>`;
    const paths={
      switch:character(body(!s.shadow),16,9)+p("M24 7c5 4 5 10 2 14l-2-3v6l6-3-3-1c4-5 2-12-3-13",ink("#ffe1a4")),
      stay:character(violet,9,8)+p("M24 30s7-7 7-14a7 7 0 1 0-14 0c0 7 7 14 7 14",`fill="#ef827a" ${outline}`)+dot(24,16,2.3,ink(dark)),
      recall:character(violet,9,9)+p("M30 23H21a6 6 0 0 1 0-12h5l-3-4 8 6-8 6 3-4h-5a2 2 0 0 0 0 4h9z",ink(gold)),
      rope:p("M4 25c-5-5 1-13 9-14 7-1 15 3 13 9-2 5-14 8-18 4-3-4 2-7 7-7 5-1 7 2 3 4-3 2-7 0-7-1M26 18c2-7-4-11-9-12l5-3",`fill="none" stroke="#674735" stroke-width="6"`)+p("M4 25c-5-5 1-13 9-14 7-1 15 3 13 9-2 5-14 8-18 4-3-4 2-7 7-7 5-1 7 2 3 4-3 2-7 0-7-1M26 18c2-7-4-11-9-12l5-3",`fill="none" stroke="${gold}" stroke-width="3.1"`)+p("m5 19 3 2m9-10-1 3m7 0-2 3m-7 7v2m11-18 1 3",'stroke="#fff0bd" stroke-width="1.1"')+(s.held?p("M22 30h8m-3-3 3 3-3 2"): ""),
      use:rect(3,10,26,18,`fill="#536387" ${outline}`,4)+dot(16,19,6,`fill="#ff9e55" ${outline}`)+p("M16 1v10m-3-3 3 3 3-3",'stroke="#ffecd0"'),
      hose:p("M3 29c1-8 2-13 10-13",`stroke="${green}" stroke-width="4"`)+p("M10 15l8-6 7 1 3 4-10 5 2 6-5 3-4-9Z",`fill="#78bca9" ${outline}`)+rect(24,8,5,7,`fill="#c9dded" ${outline}`,1)+p("m29 8 2-2m-1 7h2",'stroke="#b7e9fd"'),
      wand:p("m4 28 3 2 16-18-2-3z",`fill="#c28d64" ${outline}`)+spark(23,8,7,"#ffdf74")+spark(12,9,3,"#f8f2d6"),
      slide:`<g transform="translate(21 14) rotate(44) scale(.74)">${character(gold,0,-8)}</g>`+p("M3 27h25m-24-9h5m-8 5h8",'stroke="#91ccf2" stroke-width="2.6"'),
      throw:p("M2 21C9 10 19 5 28 8m-8-5 8 5-5 6",'stroke="#e9b875"')+p("m18 23 4-6 6 1 3 5-4 5-7 1z",`fill="#a9b5b8" ${outline}`)+p("m22 20 5 1-3 2",'stroke="#d9e3dd"')
    };
    return paths[action];
  }


  function useGlyph(kind="hand"){
    const shapes={
      hand:p("M11 18V7a2.1 2.1 0 0 1 4.2 0v7l1.7-1a2.5 2.5 0 0 1 3.2 1 2.3 2.3 0 0 1 3.6 1.6l.3 1a2.3 2.3 0 0 1 3 2.2l-.2 4.4c-.5 4-2 6.1-4.1 7H14c-2.6-1.6-6.7-7.7-8-10a2.2 2.2 0 0 1 3.2-2.6l2 1.9Z",'fill="#f3cf95" stroke="#573951"')+
        p("M6 4l-2 2m4 3H4m15-5 2 2",'stroke="#ffe5ab"'),
      tap:p("M3 11h7V8h7v3h5c4 0 7 3 7 7v2h-7v-2h-9v4H3Z",'fill="#87b8c5" stroke="#283448"')+
        p("M14 8V4m-5 0h10",'stroke="#e9b875" stroke-width="2.8"')+
        p("M25 22c1 3 3 4 3 6a3 3 0 0 1-6 0c0-2 2-3 3-6Z",ink(blue)),
      lever:rect(4,23,24,7,ink("#7594a0"),2)+p("M15 24 22 8",'stroke="#eacb8d" stroke-width="4"')+dot(23,7,4,ink("#e47d67")),
      button:painted("use",{}),
      chest:rect(3,14,26,13,ink("#926044"),3)+rect(3,9,26,8,ink("#d69a60"),3)+
        rect(7,11,3,14,ink("#edbf78"),1)+rect(22,11,3,14,ink("#edbf78"),1)+
        rect(13,15,6,6,ink("#ffda8b"),2)+dot(16,18,1,ink("#4d3036")),
      key:dot(9,10,5,'stroke="#f4c578" stroke-width="3"')+p("m13 14 13 13m-4-4 4-4m-1 7 4-4",'stroke="#f4c578" stroke-width="3"'),
      tool:p("M7 28 20 12",'stroke="#c68e60" stroke-width="4"')+p("m14 7 5-5 11 8-5 6z",ink("#bfd9df")),
      saw:p("M2 14h10l2 10H4Z",ink("#f29757"))+p("M12 14h15l4 4-3 5H14Z",ink("#dbe3eb"))+p("m16 21 2 2 2-2 2 2 2-2 2 2",'stroke="#596578"'),
      fire:p("M16 30c-7 0-10-4-9-9 0-3 2-6 5-8 0 3 1 4 2 4 5-6 4-10 3-14 7 5 10 12 10 18 0 5-4 9-11 9Z",ink("#f98954"))+
        p("M16 28c-5-2-4-7 0-10 1 3 2 3 3 3 3 3 1 6-3 7Z",ink("#ffe58b")),
      plug:p("M2 29c7-1 11-2 11-8v-3",'stroke="#a6c4eb" stroke-width="3"')+
        p("M8 11h13v6c0 3-3 5-6 5s-7-2-7-5Z",ink("#b9a2e8"))+p("M11 12V5m7 7V5",'stroke="#ffe2a6" stroke-width="2.5"'),
      hose:painted("hose",{}),
      rope:rope({held:false})
    };
    return wrap(shapes[kind]??shapes.hand);
  }

  function wrap(shapes){
    return '<svg class="control-glyph" viewBox="0 0 32 32" aria-hidden="true">'+shapes+'</svg>';
  }

  const icons={switch:"switch",anchor:"stay",climb:"rope",use:"use",dropHose:"hose",
    wand:"wand",slide:"slide",throw:"throw"};
  function glyph(action,active=false){
    if(action==="use")return useGlyph();
    const kind=icons[action];
    if(!kind)return "";
    const art=state=>kind==="rope"?rope({held:state}):
      painted(state&&kind==="stay"?"recall":kind,{shadow:state});
    const shapes=active===null
      ? '<g class="control-glyph-idle">'+art(false)+'</g><g class="control-glyph-active">'+art(true)+'</g>'
      : art(active);
    return wrap(shapes);
  }

  function apply(container){
    for(const button of container.querySelectorAll("[data-key]")){
      const action=button.dataset.key;
      const markup=glyph(action,["switch","anchor","climb"].includes(action)?null:false);
      if(markup)button.innerHTML=markup;
    }
  }

  return {p,dot,rect,ink,gold,violet,green,blue,dark,body,spark,rope,painted,glyph,useGlyph,apply};
})();
