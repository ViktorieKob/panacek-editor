// Layout only. Does not read or write project data.
document.addEventListener?.("click",event=>{
 const target=event.target.closest("[data-ps-panel]");
 if(!target)return;
 const panel=document.getElementById(target.getAttribute("aria-controls"));
 if(!panel)return;
 const open=target.getAttribute("aria-expanded")!=="true";
 const next=!panel.classList.contains("ps-panel-open"); panel.classList.toggle("ps-panel-open",next); for(const b of document.querySelectorAll("[data-ps-panel]"))if(b.getAttribute("aria-controls")===panel.id)b.setAttribute("aria-expanded",String(next)); if(!next)document.querySelector('[data-ps-panel][aria-controls="'+panel.id+'"]')?.focus();
});
document.addEventListener?.("keydown",event=>{if(event.key!=="Escape")return;
 for(const t of document.querySelectorAll('[data-ps-panel][aria-expanded="true"]')){t.setAttribute("aria-expanded","false");document.getElementById(t.getAttribute("aria-controls"))?.classList.remove("ps-panel-open");t.focus();}
 for(const d of document.querySelectorAll(".ps-workspaces[open]")){d.open=false;d.querySelector("summary")?.focus();}
});
document.addEventListener?.("click",event=>{for(const d of document.querySelectorAll(".ps-workspaces[open]"))if(!d.contains(event.target))d.open=false;});
