/* Compute the identical shader off the UI thread, using exact source RGBA.
 * No OffscreenCanvas dependency or premultiplied-alpha roundtrip on input.
 * The result is transferred raw and painted once by the main renderer. */
const document={createElement(){return {width:0,height:0,output:null,getContext(){const c=this;return {createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},putImageData(image){c.output=image.data}}}}}};
importScripts('/panacek-editor/shadow-materials.js?v=motion-worker-5');
self.onmessage=({data:{id,width,height,buffer,pose,p,angle}})=>{
 try{
  const bytes=new Uint8ClampedArray(buffer);
  const src={width,height,materialPose:pose,runtimeMaterialFrame:true,getContext(){return {getImageData(x,y,w,h){
   if(x===0&&y===0&&w===width&&h===height)return {data:bytes};
   const data=new Uint8ClampedArray(w*h*4);for(let row=0;row<h;row++){const start=((y+row)*width+x)*4;data.set(bytes.subarray(start,start+w*4),row*w*4)}return {data};
  }}}};
  const {c,l,t,w,h}=ShadowMaterials.finish(src,p,angle),output=c.output.buffer;
  self.postMessage({id,l,t,w,h,buffer:output},[output]);
 }catch(error){self.postMessage({id,error:String(error)})}
};
