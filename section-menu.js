"use strict";

for(const root of document.querySelectorAll("[data-section-menu-root]")){
  const toggle=root.querySelector(".section-menu-toggle");
  const menu=root.querySelector(".section-menu");
  const setOpen=open=>{
    root.classList.toggle("app-sections-open",open);
    toggle.setAttribute("aria-expanded",String(open));
  };
  toggle.addEventListener("click",()=>setOpen(toggle.getAttribute("aria-expanded")!=="true"));
  menu.addEventListener("click",event=>{
    if(event.target.closest("a,button"))setOpen(false);
  });
  document.addEventListener("pointerdown",event=>{
    if(!menu.contains(event.target)&&!toggle.contains(event.target))setOpen(false);
  });
  document.addEventListener("keydown",event=>{
    if(event.key!=="Escape"||toggle.getAttribute("aria-expanded")!=="true")return;
    setOpen(false);
    toggle.focus();
    event.stopImmediatePropagation();
  },true);
}
