// The existing game uses DOM controls as its UI model. No page is opened,
// scripts and external resources are disabled, and all drawing is local.
import {readFileSync, writeFileSync, mkdirSync, renameSync} from 'node:fs';
import {join, relative, isAbsolute} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {Window,EventTarget as UIEventTarget,Event as UIEvent} from 'happy-dom';
import {createCanvas, loadImage, ImageData, Path2D} from '@napi-rs/canvas';
import {adventureBounds} from './ui-adventure.mjs';
import {packBounds} from './ui-pack.mjs';
import {installReaderLayout} from './ui-books.mjs';
import {caveSize,installContact} from './ui-navigation.mjs';

export const nativeImage = source => source?.nativeImage ?? source;
const property = (object, name, descriptor) =>
  Object.defineProperty(object, name, {configurable:true, ...descriptor});

// Keep the host's Event for the native audio runtime. UI code occasionally
// dispatches a new Event directly, so adapt it at the UI boundary.
const dispatch=UIEventTarget.prototype.dispatchEvent;
UIEventTarget.prototype.dispatchEvent=function(event){
  return dispatch.call(this,event instanceof Event?new UIEvent(event.type,event):event);
};

function surfaces(w, dist) {
  const canvases = new WeakMap();
  function surface(element) {
    const width=Math.max(1, element.width), height=Math.max(1,element.height);
    let canvas=canvases.get(element);
    if (!canvas) {
      canvas=createCanvas(width,height);
      canvas.ownerDocument=element.ownerDocument;
      const context=canvas.getContext('2d');
      if(element.matches('#caveDial canvas')){
        // Walking straight changes the chart without moving the needle.
        const fill=context.fillRect.bind(context);
        context.fillRect=(x,y,...args)=>{
          if(x===0&&y===0)w.invalidateOverlay?.();
          return fill(x,y,...args);
        };
      }
      for(const method of ['drawImage','createPattern']) {
        const real=context[method].bind(context);
        context[method]=(image,...args)=>{
          const result=real(nativeImage(image),...args);
          if(element.isConnected&&element.matches('#adventure canvas,.fit-stage canvas,.inspect-stage canvas'))
            w.invalidateOverlay?.();
          return result;
        };
      }
      canvases.set(element,canvas);
    }
    if(canvas.width!==width)canvas.width=width;
    if(canvas.height!==height)canvas.height=height;
    return canvas;
  }
  const proto=w.HTMLCanvasElement.prototype;
  property(proto,'nativeImage',{get(){return surface(this);}});
  proto.getContext=function(type){return type==='2d'?surface(this).getContext('2d'):null;};
  proto.toDataURL=function(...args){return surface(this).toDataURL(...args);};
  // Three's image loader sets src after installing load/error handlers.
  // Accept only the local asset tree and embedded images (save previews).
  const images=new WeakMap();
  const img=w.HTMLImageElement.prototype;
  property(img,'src',{
    get(){return images.get(this)?.src||'';},
    set(value){
      const record={src:String(value)};
      images.set(this,record);
      record.ready=Promise.resolve().then(()=>{
        if(/^data:image\//.test(record.src))return loadImage(record.src);
        const path=fileURLToPath(new URL(record.src,pathToFileURL(join(dist,'3d.html'))));
        const part=relative(dist,path);
        if(part.startsWith('..')||isAbsolute(part))throw Error('Texture outside asset folder');
        return loadImage(path);
      });
      record.ready.then(image=>{
        if(images.get(this)!==record)return;
        record.image=image;
        if(this.isConnected)w.invalidateOverlay?.();
        this.dispatchEvent(new w.Event('load'));
      },()=>{
        if(images.get(this)===record)this.dispatchEvent(new w.Event('error'));
      });
    }
  });
  property(img,'nativeImage',{get(){return images.get(this)?.image;}});
  property(img,'complete',{get(){return !!this.nativeImage;}});
  for(const dimension of ['width','height']){
    property(img,'natural'+dimension[0].toUpperCase()+dimension.slice(1),{get(){return this.nativeImage?.[dimension]||0;}});
    property(img,dimension,{
      get(){return Number(this.getAttribute(dimension))||this.nativeImage?.[dimension]||0;},
      set(value){this.setAttribute(dimension,String(value));}
    });
  }
  img.decode=function(){return images.get(this)?.ready;};
  const bitmap=async(blob,options={})=>{
    const source=blob.arrayBuffer?await loadImage(Buffer.from(await blob.arrayBuffer())):nativeImage(blob);
    const width=options.resizeWidth||source.width, height=options.resizeHeight||source.height;
    const canvas=createCanvas(width,height), context=canvas.getContext('2d');
    context.imageSmoothingQuality='high';
    context.drawImage(source,0,0,width,height);
    canvas.close=()=>{canvas.width=canvas.height=1;};
    return canvas;
  };
  Object.assign(globalThis,{createImageBitmap:bitmap, ImageData, Path2D});
  Object.assign(w,{createImageBitmap:bitmap, ImageData, Path2D});
}

function preferences(saveDir) {
  // Shared with the desktop WebGL player, per campaign.
  mkdirSync(saveDir,{recursive:true});
  const file=join(saveDir,'controls.json');
  const values=new Map();
  try {
    for (const [key,value] of Object.entries(JSON.parse(readFileSync(file,'utf8'))))values.set(key,value);
  } catch(error) {
    if(error.code!=='ENOENT')console.warn('Could not read controls',error.message);
  }
  function store(){
    const next=file+'.'+process.pid+'.tmp';
    writeFileSync(next,JSON.stringify(Object.fromEntries(values)));
    renameSync(next,file);
  }
  return {
    getItem(key){return values.get(key)??null;},
    setItem(key,value){
      if(values.get(key)===String(value))return;
      values.set(key,String(value));
      store();
    },
    removeItem(key){if(values.delete(key))store();}
  };
}

export function setupDom({dist,saveDir,width,height,fullscreen=false,onFullscreen,onQuit,onTitle,confirmQuit}) {
  const w=new Window({url:'https://game.invalid/',settings:{
    disableJavaScriptEvaluation:true,disableJavaScriptFileLoading:true,
    disableCSSFileLoading:true,disableIframePageLoading:true
  }});
  // Win32 reports physical pixels. Lay out the UI in the same space as
  // 1080p at 4K, while leaving small and short windows at their normal size.
  let uiScale=1;
  w.ultimaFullscreen=fullscreen;
  w.ultimaDisplayRatio=1; // Win32 raw mouse counts are independent of interface size.
  w.resizeViewport=(width,height)=>{
    const recommended=Math.max(1,Math.min(width/1920,height/1080));
    const limit=Math.max(1,Math.min(width/800,height/450));
    const ratio=Math.min(limit,recommended*uiScale);
    w.nativeFrame={width,height};
    w.happyDOM.setViewport({width:width/ratio,height:height/ratio,devicePixelRatio:ratio});
  };
  w.ultimaSetUIScale=scale=>{
    if(uiScale===scale||![.8,1,1.15,1.25,1.5].includes(scale))return;
    uiScale=scale;
    w.resizeViewport(w.nativeFrame.width,w.nativeFrame.height);
    w.invalidateOverlay?.();
  };
  w.resizeViewport(width,height);
  const doc=w.document;
  doc.write(readFileSync(join(dist,'3d.html'),'utf8')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<link\b[^>]*>/gi,''));
  doc.close();
  const $=id=>doc.getElementById(id);
  // A first <option selected> parsed by Happy DOM can retain its value
  // while reporting selectedIndex = -1 until a user clicks the control.
  for(const el of doc.querySelectorAll('select')){
    if(el.selectedIndex<0&&el.value)el.value=el.value;
  }
  for(const entry of doc.querySelectorAll('#exploreGuide dd'))
    if(entry.textContent.includes('closing the browser'))entry.textContent=entry.textContent.replace('closing the browser','leaving the game');
  // The launcher restarts the engine only after its writer lock is released.
  const location=new URL(w.location.href);
  if(onTitle)w.ultimaSaveAndQuit=onQuit;
  location.reload=onTitle??(()=>onQuit?.());
  // Menu exits and window closes share the same unsaved-progress prompt.
  // The title and the already-confirmed save-and-exit path bypass it.
  w.requestQuit=()=>{
    if(!$('title').hidden||confirmQuit?.())onQuit?.();
  };
  Object.assign(globalThis,{window:w,self:w,document:doc,location,screen:w.screen,
    localStorage:preferences(saveDir)});
  property(globalThis,'navigator',{get:()=>w.navigator});
  property(w,'localStorage',{get:()=>globalThis.localStorage});
  for(const name of ['innerWidth','innerHeight','devicePixelRatio'])property(globalThis,name,{get:()=>w[name]});
  for(const name of ['matchMedia','getComputedStyle','addEventListener','removeEventListener','dispatchEvent'])
    globalThis[name]=w[name].bind(w);
  for(const name of ['CustomEvent','MouseEvent','PointerEvent','WheelEvent','KeyboardEvent',
    'ResizeObserver','MutationObserver','Image','HTMLImageElement','HTMLCanvasElement',
    'HTMLElement','HTMLDialogElement','HTMLInputElement','Element','Node','DOMRect','DOMMatrix','CSS'])
    if(w[name])globalThis[name]=w[name];
  const proto=w.HTMLElement.prototype;
  // Replacing an attack pulse cancels the previous animation. Happy DOM
  // creates a finished promise even when the game never reads it. Handle
  // that expected cancellation locally and leave the promise intact.
  const animate=w.Element.prototype.animate;
  w.Element.prototype.animate=function(...args){
    const animation=animate.apply(this,args);
    animation.finished.catch(error=>{if(error.name!=='AbortError')throw error;});
    return animation;
  };
  // Number prompts count in whole steps starting at the minimum. Happy
  // DOM starts at zero, rejecting e.g. every legal 1, 3, 5 ... choice.
  const field=w.HTMLInputElement.prototype;
  const validity=Object.getOwnPropertyDescriptor(field,'validity').get;
  property(field,'validity',{get(){
    const state=validity.call(this);
    if(this.type==='number'&&!Object.hasOwn(state,'stepMismatch')){
      property(state,'stepMismatch',{get:()=>this.value!==''&&this.step!=='any'&&
        (Number(this.value)-Number(this.min))%(Number(this.step)||1)!==0});
    }
    return state;
  }});
  globalThis.Option=w.Option??=function Option(label='',value=label){
    const element=doc.createElement('option');
    element.textContent=String(label);
    element.value=String(value);
    return element;
  };
  // Happy DOM's WheelEvent omits pointer coordinates. The map zooms about
  // the cursor, so preserve the same client coordinates as a mouse event.
  const Wheel=w.WheelEvent;
  globalThis.WheelEvent=w.WheelEvent=class extends Wheel {
    constructor(type,init={}){
      super(type,init);
      for(const prop of ['clientX','clientY','ctrlKey','metaKey','altKey','shiftKey']){
        if(this[prop]==null)property(this,prop,{value:init[prop]??(prop.startsWith('client')?0:false)});
      }
    }
  };
  // Character and equipment portraits render before the first overlay
  // draw. Give them the same pixel dimensions as the overlay immediately.
  const portrait=element=>element.matches('#adventure canvas,.fit-stage canvas');
  globalThis.ResizeObserver=w.ResizeObserver=class extends w.ResizeObserver {
    constructor(callback){super(callback);this.callback=callback;}
    observe(element,options){
      if(!portrait(element)&&!element.matches('#chart,.cloth-field'))return super.observe(element,options);
      this.target=element;
      element.nativeResize=this.callback;
    }
    disconnect(){
      if(this.target)delete this.target.nativeResize;
      super.disconnect();
    }
  };
  const select=w.HTMLInputElement.prototype.select;
  w.HTMLInputElement.prototype.select=function(){
    this.focus();
    // HTML number inputs expose no selectionStart. Keep track of the
    // select-all requested by a trade prompt when it opens or steps.
    if(this.type==='number')this.nativeSelected=true;
    return select.call(this);
  };
  proto.getAnimations??=()=>[];
  proto.animate??=()=>({cancel(){},play(){},finished:Promise.resolve()});
  proto.scrollIntoView??=()=>{};
  proto.setPointerCapture??=()=>{};
  proto.releasePointerCapture??=()=>{};
  proto.hasPointerCapture??=()=>false;
  const bounds=proto.getBoundingClientRect;
  proto.getBoundingClientRect=function(){return this.nativeRect||bounds.call(this);};
  for(const side of ['Left','Top'])
    property(proto,'offset'+side,{get(){return this.nativeRect?.[side.toLowerCase()]??0;}});
  for (const dimension of ['Width','Height']) {
    property(proto,'client'+dimension,{get(){
      const axis=dimension.toLowerCase();
      if(this.tagName==='CANVAS'&&portrait(this)){
        if(!this.closest('#adventure'))return packBounds(this,innerWidth,innerHeight)[axis];
        return adventureBounds(this,innerWidth,innerHeight)[axis];
      }
      if(this.tagName==='CANVAS'&&this.matches('#caveDial canvas'))return caveSize(innerWidth,innerHeight);
      if(this.nativeRect)return this.nativeRect[axis];
      if(this.id==='streets')return $('chart').clientWidth;
      if(this.id==='chart'||this.id==='geography')return Math.min(innerWidth*.66,innerHeight*.8);
      if(this.tagName==='CANVAS')return this[axis];
      return 0;
    }});
  }
  surfaces(w,dist);
  installReaderLayout(w);
  installContact($('questContact'));
  $('help').addEventListener('keydown',event=>{
    const el=event.target;
    if(event.defaultPrevented||el.type!=='range')return;
    const step=Number(el.step)||1,value=Number(el.value);
    const next={ArrowRight:value+step,ArrowUp:value+step,ArrowLeft:value-step,ArrowDown:value-step,
      Home:+el.min,End:+el.max}[event.code];
    if(next===undefined)return;
    event.preventDefault();
    el.value=String(Math.min(+el.max,Math.max(+el.min,next)));
    el.dispatchEvent(new w.Event('input',{bubbles:true}));
    el.dispatchEvent(new w.Event('change',{bubbles:true}));
  });
  doc.hasFocus=()=>!doc.hidden;
  w.ultimaStartup={
    failed:false,
    info:msg=>console.log(msg),
    step(msg){
      const status=msg.replace('WebGL 2','DirectX 12');
      $('status').textContent=status;
      console.log('Startup step '+status);
    },
    loaded(){},
    ready(){console.log('Startup ready');},
    done(){this.finished=true;$('status').textContent='';console.log('Startup done');},
    fail(msg){
      w.ultimaStartup.failed=true;
      $('failure').textContent=String(msg);
      $('failure').hidden=false;
      console.error(msg);
    }
  };
  // Feed the same relative-mouse session protocol used by the desktop controls.
  const events=new w.EventTarget();
  w.ultimaPlayer=true;
  w.ultimaRelativeMouse=true;
  w.chrome={webview:{
    addEventListener:events.addEventListener.bind(events),
    postMessage(message){
      if(message.startsWith('look:'))w.lookSession=Number(message.slice(5));
      else if(message==='fullscreen')onFullscreen?.();
      else if(message==='quit')w.requestQuit();
    }
  }};
  w.moveRelative=(dx,dy)=>events.dispatchEvent(new w.MessageEvent('message',{data:{look:w.lookSession,dx,dy}}));
  w.titleArt=loadImage(join(dist,'first-person','britannia.png')).catch(()=>null);
  w.panelArt={};
  w.titleArt.then(img=>w.panelArt.title=img);
  const materials={wood:'old_planks_02_diff_2k',oak:'medieval_wood_diff_2k',
    stone:'rough_plaster_03_diff_1k',brass:'rusty_metal_diff_1k'};
  // Load the original texture only on opening a panel that uses it.
  for(const [key,name] of Object.entries(materials)){
    let loading,image;
    property(w.panelArt,key,{get(){
      loading??=loadImage(join(dist,'first-person','materials',name+'.jpg')).then(img=>{
        image=img;w.invalidateOverlay?.();
      },()=>{});
      return image;
    }});
  }
  return w;
}
