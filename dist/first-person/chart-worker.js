import {paintPlate} from './surface-chart.js';

self.onmessage=({data:{size,data}})=>{
  const canvas=new OffscreenCanvas(size,size);
  paintPlate(canvas,size,data);
  const image=canvas.transferToImageBitmap();
  self.postMessage(image,[image]);
};
