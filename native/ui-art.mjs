import {createCanvas,ImageData} from '@napi-rs/canvas';

export function capturePreview(){
  if(!window.captureFrame)return null;
  try{
    const rgba=window.captureFrame();
    const {width,height}=window.nativeFrame;
    if(rgba?.length!==width*height*4)return null;
    const pixels=new Uint8ClampedArray(rgba.buffer,rgba.byteOffset,rgba.byteLength);
    const source=createCanvas(width,height),thumbnail=createCanvas(640,360);
    source.getContext('2d').putImageData(new ImageData(pixels,width,height),0,0);
    const scale=Math.min(width/640,height/360),w=640*scale,h=360*scale;
    thumbnail.getContext('2d').drawImage(source,(width-w)/2,(height-h)/2,w,h,0,0,640,360);
    return thumbnail.toDataURL('image/jpeg',.8);
  }catch(error){
    console.warn('Could not capture the save preview',error.message);
    return null;
  }
}
