"use strict";

const request=new URLSearchParams(location.hash.slice(1)).get("request");
const destination=new URL("/api/disconnected/");
if(/^[0-9a-f-]{36}$/.test(request??"")){
  try{
    const layout=JSON.parse(localStorage.getItem("stiny-touch-layout"));
    const settings=JSON.parse(localStorage.getItem("stiny-settings"));
    const preferences=sanitizeStinyTouchPreferences({layout,availableOnly:settings?.touchAvailableOnly});
    destination.hash=new URLSearchParams({controlRequest:request,preferences:JSON.stringify(preferences)}).toString();
  }catch{
    destination.hash=new URLSearchParams({controlRequest:request,error:"storage"}).toString();
  }
  location.replace(destination);
}
