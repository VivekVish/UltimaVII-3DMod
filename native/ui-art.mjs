import {createCanvas,ImageData} from '@napi-rs/canvas';

// Presentation adapters for screens that would otherwise construct their
// own WebGL devices. Missing 3D thumbnails select the game's inventory
// sprites. The native Exult film path stays in charge of both endings.
export const modeled=()=>false;
export const thumbnail=()=>null;
export const inspectModel=()=>null;
export function capturePreview(){
  if(!window.captureFrame)return null;
  try{
    const rgba=window.captureFrame();
    if(rgba?.length!==innerWidth*innerHeight*4)return null;
    const pixels=new Uint8ClampedArray(rgba.buffer,rgba.byteOffset,rgba.byteLength);
    const source=createCanvas(innerWidth,innerHeight),thumbnail=createCanvas(640,360);
    source.getContext('2d').putImageData(new ImageData(pixels,innerWidth,innerHeight),0,0);
    const scale=Math.min(innerWidth/640,innerHeight/360),w=640*scale,h=360*scale;
    thumbnail.getContext('2d').drawImage(source,(innerWidth-w)/2,(innerHeight-h)/2,w,h,0,0,640,360);
    return thumbnail.toDataURL('image/jpeg',.8);
  }catch(error){
    console.warn('Could not capture the save preview',error.message);
    return null;
  }
}
export function fitting(dialog,gear,button){
  button.hidden=true;
  dialog.querySelector('.fit-rating').hidden=true;
  return {select(){},key(){return false;},dispose(){}};
}
export function characterPreview(dialog){
  dialog.querySelector('figure').hidden=true;
  return ()=>{};
}
export function installMovies(){
  for(const id of ['watchIntro','watchEnding'])document.getElementById(id).hidden=true;
}
