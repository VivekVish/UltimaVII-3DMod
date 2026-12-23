import {paintGeography} from './cloth-geography.js';
import {paintOrnaments} from './cloth-ornaments.js';

// The same tile lookup is used for rendering, routing and chart-making.
function reader(layout,chunks){
  const packed=(x,y)=>{
    const region=(y>>8)*12+(x>>8);
    const chunk=layout[region*256+((y>>4)&15)*16+((x>>4)&15)];
    return chunks[chunk*256+(y&15)*16+(x&15)];
  };
  const shape=(x,y)=>packed(x,y)&1023;
  shape.packed=packed;
  return shape;
}
function terrain(fs){
  return ['u7map','u7chunks'].map(file=>{
    const bytes=fs.readFile('/blackgate/static/'+file);
    return new Uint16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2);
  });
}
export const terrainReader=fs=>reader(...terrain(fs));
export function chart(ctx,read){
  paintGeography(ctx,read);
  paintOrnaments(ctx);
}

// One shared plate. The native map is large enough that tracing it on
// the game thread interrupts mouse look. Only copy immutable terrain into
// the worker, leaving the original map and the engine's memory untouched.
export function prepareChart(canvas,fs){
  const data=terrain(fs),read=reader(...data);
  canvas.width=canvas.height=2048;
  canvas.setAttribute('aria-busy','true');
  const ctx=canvas.getContext('2d',{alpha:false});
  let worker,ready=false;
  function finish(image){
    if(ready){image?.close();return;}
    worker?.terminate();
    ready=true;
    if(image){
      ctx.drawImage(image,0,0);
      image.close();
    }else chart(ctx,read);
    canvas.removeAttribute('aria-busy');
    canvas.dispatchEvent(new Event('charted'));
  }
  if(typeof Worker!=='undefined'&&typeof OffscreenCanvas!=='undefined'){
    try{
      worker=new Worker(new URL('./chart-worker.js',import.meta.url),{type:'module'});
      worker.onmessage=event=>finish(event.data);
      worker.onerror=event=>{event.preventDefault();finish();};
      worker.onmessageerror=()=>finish();
      worker.postMessage({size:canvas.width,data});
    }catch{worker?.terminate();worker=null;}
  }
  return {read,plate(){
    if(!worker&&!ready)finish();
    return canvas;
  }};
}

export function paintPlate(canvas,size,data){
  canvas.width=canvas.height=size;
  chart(canvas.getContext('2d',{alpha:false}),reader(...data));
}
