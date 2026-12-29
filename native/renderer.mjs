import {WebGLRenderer as ThreeCommands} from 'three';
import {DirectContext} from './context.mjs';

// One D3D12 device serves independent camera, portrait and film contexts.
// Movie and world frames stay on the GPU. Only small transparent portraits
// need a CPU copy, for drawing onto the game's existing 2D inventory art.
export function installRenderer(player,{cacheDir,deviceName,onFrame,library}){
  let next=0,world=null,movie=null;
  const alloc=()=>++next;
  const contexts=new WeakMap();
  const film=canvas=>canvas.id==='endingFilm'||canvas.closest?.('#introMovie');
  function obtain(canvas,attrs){
    if(contexts.has(canvas))return contexts.get(canvas);
    const resources=new Map();
    function send(packet,data){
      switch(packet[0]){
        case 1:resources.set(packet[1],3);break;
        case 4:resources.set(packet[1],5);break;
        case 3:case 5:resources.delete(packet[1]);break;
      }
      return data?player.stream(packet,data):player.stream(packet);
    }
    const context=new DirectContext({player,cacheDir,deviceName,canvas,attrs,send,alloc,library,
      notify(){if(canvas===world||canvas===movie)onFrame(1);}});
    context.dispose=()=>{
      for(const [id,op] of resources)player.stream(Uint32Array.of(op,id));
      resources.clear();
      contexts.delete(canvas);
    };
    contexts.set(canvas,context);
    return context;
  }
  const proto=window.HTMLCanvasElement.prototype,original=proto.getContext;
  proto.getContext=function(type,attrs){
    if(type==='webgl2'&&film(this))return obtain(this,attrs);
    return original.call(this,type,attrs);
  };
  window.directXMovie=canvas=>{
    if(movie&&movie!==canvas)contexts.get(movie)?.dispose();
    movie=canvas;
  };
  globalThis[Symbol.for('u7.dx12')]=(canvas,options={})=>{
    if(canvas.id==='world')world=canvas;
    const context=obtain(canvas,options);
    const renderer=new ThreeCommands({antialias:true,...options,canvas,context});
    renderer.isDirectX12=true;
    // The game's scenery streamer explicitly prepares incoming groups.
    // Only those speculative links can run in the background.
    const compile=renderer.compile;
    renderer.compile=function(...args){
      context.preparing=true;
      try{return compile.apply(this,args);}
      finally{context.preparing=false;}
    };
    if(canvas!==world&&!film(canvas)){
      const render=renderer.render;
      renderer.render=function(...args){
        render.apply(this,args);
        if(!renderer.getRenderTarget())context.readSurface();
      };
    }
    const dispose=renderer.dispose;
    renderer.dispose=()=>{dispose.call(renderer);context.dispose();};
    return renderer;
  };
  return {
    prepare(progress){return library.prepare({player,alloc,cacheDir},progress);},
    display(menu=false,hudLayers=0){
      const id=contexts.get(movie??world)?.resolveSurface()??0;
      player.stream(Uint32Array.of(10,id,+!!movie,+menu,hudLayers));
    }
  };
}
