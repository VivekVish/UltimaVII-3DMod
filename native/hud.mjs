import {createCanvas} from '@napi-rs/canvas';
import {inputBridge,modal} from './ui-input.mjs';
import {paintDialog} from './ui-dialog.mjs';
import {paintPanels} from './ui-panels.mjs';
import {combatSnapshot,paintCombat} from './ui-combat.mjs';
import {navigationSnapshot,paintNavigation} from './ui-navigation.mjs';
import {paintCompanyHud} from './ui-company.mjs';
import {paintTracker} from './ui-journal.mjs';
import {createTextOverlay} from './ui-text.mjs';

const ivory='#fff3d9',gold='#f0ca81',bronze='#ae8952',ink='#08161beb';
const $=id=>document.getElementById(id);
const visible=element=>element&&!element.hidden;
const read=element=>visible(element)?element.textContent.trim():'';
const value=id=>read($(id));
const font=(size,strong=false)=> (strong?'bold ':'')+size+'px Georgia, serif';

export function createHud(){
  const surface=createCanvas(innerWidth,innerHeight);
  const g=surface.getContext('2d');
  let art,changed=true,last='',lastTime=0,scale,W,H,half,dialog,scrollY=0,maxScroll=0;
  const hits=[];
  const redraw=()=>{changed=true;};
  window.invalidateOverlay=redraw;
  window.titleArt.then(image=>{art=image;redraw();});
  function hitTest(x,y){
    if(dialog?.matches('#saves[aria-busy=true]'))return dialog;
    for(let i=hits.length-1;i>=0;i--){
      const {minY,maxY,minX,maxX,element}=hits[i];
      if(dialog&&!dialog.contains(element)||!element.isConnected||element.closest('[inert],[hidden]'))continue;
      const r=element.nativeRect;
      if(x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom&&y>=minY&&y<=maxY&&x>=minX&&x<=maxX)return element;
    }
  }
  const drawn=el=>hits.some(h=>h.element===el);
  function regions(target){
    const list=[];
    for(let el=target;el;el=el.parentElement){
      if(el.nativeScrollMax&&drawn(el)&&!el.closest('[inert],[hidden]'))list.push(el);
      if(el===dialog)break;
    }
    return list;
  }
  function move(region,delta){
    const before=region.scrollTop,s=region.nativeScale||1;
    region.scrollTop=Math.max(0,Math.min(region.nativeScrollMax,before+delta/s));
    const moved=(region.scrollTop-before)*s;
    if(moved)region.dispatchEvent(new Event('scroll'));
    return moved;
  }
  const input=inputBridge(hitTest,(delta,target)=>{
    // A wheel over a list scrolls that list first. Once it runs out of
    // space, continue into its parent, never into an unrelated column.
    const list=regions(target??document.activeElement);
    if(!target&&!list.length&&dialog?.contains(input.hover))list.push(...regions(input.hover));
    if(!target&&!list.length&&!maxScroll&&dialog){
      const first=hits.find(({element:e})=>e.nativeScrollMax&&!e.closest('[inert],[hidden]'));
      if(first)list.push(first.element);
    }
    for(const el of list)delta-=move(el,delta);
    if(dialog)scrollY=Math.min(maxScroll,Math.max(0,scrollY+delta/scale));
    redraw();
  },redraw,drawn);
  function reveal(el){
    const area=hits.find(h=>h.element===el);
    if(!area||!dialog?.contains(el))return;
    let {top,bottom}=el.nativeRect;
    const offset=(a,b)=>top<a?top-a:Math.max(0,bottom-b);
    for(const node of regions(el.parentElement)){
      const r=node.nativeRect;
      const dy=move(node,offset(r.top,r.bottom));
      top-=dy;bottom-=dy;
    }
    if(maxScroll)scrollY=Math.max(0,Math.min(maxScroll,scrollY+offset(Math.max(0,area.minY),Math.min(innerHeight,area.maxY))/scale));
  }
  function hit(element,x,y,width,height,minY=0,maxY=H,minX=0,maxX=W){
    const prev=element.nativeRect;
    element.nativeRect=new DOMRect(x*scale,y*scale,width*scale,height*scale);
    if(element.nativeResize&&prev&&(prev.width!==width*scale||prev.height!==height*scale))
      element.nativeResize();
    hits.push({element,minY:minY*scale,maxY:maxY*scale,minX:minX*scale,maxX:maxX*scale});
  }
  function box(x,y,width,height,fill=ink,border=bronze){
    if(fill){g.fillStyle=fill;g.fillRect(x,y,width,height);}
    if(border){g.strokeStyle=border;g.strokeRect(x+.5,y+.5,width-1,height-1);}
  }
  function diamond(x,y,r=4,color=gold){
    g.save();g.translate(x,y);g.rotate(Math.PI/4);box(-r,-r,2*r,2*r,color,'#372a1e');g.restore();
  }
  function text(content,x,y,size=16,color=ivory,width=W,align='center',strong=false){
    if(!content)return;
    g.font=font(size,strong);
    g.textAlign=align;
    g.fillStyle=color;
    g.fillText(content,x,y,width);
  }
  function lines(content,width,size){
    const output=[];
    g.font=font(size);
    for(const paragraph of content.split('\n')){
      let line='';
      for(const word of paragraph.trim().split(/\s+/)){
        if(line&&g.measureText(line+' '+word).width>width){output.push(line);line='';}
        line+=(line?' ':'')+word;
      }
      if(line)output.push(line);
    }
    return output;
  }
  function button(element,x,y,w,h,label=read(element),active=false,minY,maxY){
    const selected=active||element.classList.contains('active')||element.getAttribute('aria-pressed')==='true';
    const hover=(input.isOver(element)||document.activeElement===element)&&!element.disabled;
    box(x,y,w,h,hover?'#5d4729fa':selected?'#413521f2':'#0d1d22f0',hover||selected?gold:'#7b6745');
    const icon=element.querySelector('.inv-slot canvas, .company-supplies canvas');
    if(icon){
      const side=h-8,ratio=side/Math.max(icon.width,icon.height);
      g.imageSmoothingEnabled=false;
      g.drawImage(icon.nativeImage,x+5+(side-icon.width*ratio)/2,y+4+(side-icon.height*ratio)/2,icon.width*ratio,icon.height*ratio);
      g.imageSmoothingEnabled=true;
    }
    const offset=icon?h:0;
    text(label,x+(w+offset)/2,y+h/2,h>=46?18:15,element.disabled?'#99958d':selected||hover?gold:ivory,w-offset-16);
    hit(element,x,y,w,h,minY,maxY);
  }
  function popup(){
    const {menu,drag}=input;
    if(menu){
      const {select,options,index}=menu,rect=select.nativeRect;
      const width=Math.max(rect.width/scale,select.classList.contains('inv-give')?255:142);
      const row=Math.min(34,(H-16)/options.length),height=options.length*row;
      const x=Math.max(4,Math.min(W-width-12,rect.left/scale));
      const y=Math.max(8,Math.min(H-height-8,rect.bottom/scale+height+12>H?rect.top/scale-height-2:rect.bottom/scale+2));
      box(x-4,y-4,width+8,height+8,'#061219');
      options.forEach((option,i)=>button(option,x,y+i*row,width,row,read(option),i===index));
    }
    if(drag){
      const x=Math.min(W-220,drag.x/scale+12),y=Math.min(H-48,drag.y/scale+12);
      box(x,y,204,36,'#051219ed',drag.allowed?'#abda90':bronze);
      text(drag.getData('text/plain'),x+102,y+18,16,ivory,184);
    }
  }
  // The browser normally displays title attributes, including reasons
  // a spell is unavailable and keyboard hints on book and map controls.
  let hintTarget,hintSince;
  function hoverHint(now){
    const el=input.hover;
    if(!el||input.menu||input.drag||!dialog.contains(el)||!drawn(el)||
       el.closest('[hidden],[inert]')||el.matches('.inv-slot,.inv-art,.quick-cell,[data-member]')){
      hintTarget=null;return;
    }
    const title=el.closest('[title]')?.title;
    if(!title)return;
    if(hintTarget!==el){hintTarget=el;hintSince=now;}
    if(now-hintSince<650)return;
    const r=el.nativeRect;
    if(!reachable(el))return;
    const rows=lines(title,Math.min(340,W-44),15);
    const w=Math.min(W-16,24+Math.max(...rows.map(s=>g.measureText(s).width)));
    const h=rows.length*20+14;
    const x=Math.max(8,Math.min(W-w-8,r.left)),y=r.bottom+h+16<H?r.bottom+8:Math.max(8,r.top-h-8);
    box(x,y,w,h,'#081419f7','#ad905b');
    rows.forEach((s,i)=>text(s,x+12,y+17+i*20,15,ivory,w-24,'left'));
  }
  let lastCheck=-Infinity,wake=Infinity,layers=0,shaded=false,heading,bearing;
  const overlay=createTextOverlay(g,hit,input,at=>{if(at)wake=at;else redraw();});
  const strip=createCanvas(512,64);
  const brush=strip.getContext('2d');
  const dial=createTextOverlay(brush,hit,input,redraw);
  const labels=createCanvas(1,1);
  const labelBrush=labels.getContext('2d');
  const navigation=createTextOverlay(labelBrush,hit,input,redraw);
  // Upload the shade once. A turn changes only the small compass texture,
  // even on frames where the rest of the interface needs no polling.
  function drawLayers(upload){
    let dirty=false;
    if(layers&&!shaded){
      upload(1,overlay.vignette());
      shaded=dirty=true;
    }
    if(layers>=2){
      let mark;
      for(const el of $('scale').children)if(visible(el)&&el.textContent){mark=el;break;}
      const key=[innerWidth,devicePixelRatio,mark?.textContent,mark?.style.left,value('marker'),$('marker').style.left,
        $('hud').classList.contains('engaged')].join('|');
      if(key!==heading){
        const w=Math.round(512*devicePixelRatio),h=Math.round(64*devicePixelRatio);
        if(strip.width!==w)strip.width=w;
        if(strip.height!==h)strip.height=h;
        brush.setTransform(w/512,0,0,h/64,0,0);
        dial.compass();
        upload(2,strip);
        heading=key;
        dirty=true;
      }
    }
    // The clock and route distance change independently of the heading.
    // Match the main canvas's pixel density but copy just 64 logical rows.
    if(layers===3){
      const key=[innerWidth,innerHeight,devicePixelRatio,value('location'),value('guidance'),
        $('guidance').classList.contains('span'),$('hud').classList.contains('wizard-eye')].join('\0');
      if(key!==bearing){
        const w=surface.width,h=Math.max(1,Math.round(64*surface.height/innerHeight));
        if(labels.width!==w)labels.width=w;
        if(labels.height!==h)labels.height=h;
        labelBrush.setTransform(w/innerWidth,0,0,h/64,0,0);
        navigation.bearing();
        upload(3,labels);
        bearing=key;
        dirty=true;
      }
    }
    return dirty;
  }
  function play(now){
    layers=1;
    const hud=$('hud'),cinematic=hud.matches('.cinematic,.skipping');
    if(hud.classList.contains('finishing')){
      box(0,0,W,H*.05,'#000',null);
      box(0,H*.95,W,H*.05,'#000',null);
      text('F8 to skip',W*.978,H*.978,15,ivory,W,'right');
      return;
    }
    if(visible($('recovery'))){
      overlay.recovery();
      overlay.speech(now);
      return;
    }
    if(!cinematic){
      const captions=$('overheardCaptions');
      if(captions&&!hud.matches('.crystal-vision,.wizard-eye')){
        for(const caption of captions.children){
          const {left,top,width,height}=caption.style;
          g.drawImage(caption.nativeImage,parseFloat(left),parseFloat(top),parseFloat(width),parseFloat(height));
        }
      }
      if(visible($('multiplayerStatus'))){
        for(const tag of $('multiplayerNames').children)if(!tag.hidden){
          const x=parseFloat(tag.style.left)*W/100,y=parseFloat(tag.style.top)*H/100;
          g.font=font(14);
          const w=Math.min(185,W*.24,g.measureText(tag.textContent).width+20);
          const color=tag===tag.parentNode.firstElementChild?gold:'#b3ede2';
          box(x-w/2,y-22,w,22,'#071419c9',null);
          box(x-w/2,y-1,w,1,color,null);
          text(tag.textContent,x,y-11,14,color,w-14);
        }
      }
      if(!hud.matches('.crystal-vision'))layers=hud.classList.contains('engaged')?2:3;
      const waiting=hud.querySelector('.time-lapse');
      if(!hud.matches('.wizard-eye')){
        if($('orbCompass').hidden||(W>1000&&H>590))overlay.vitals(hud.querySelector('.quick-bar'),waiting);
        paintCompanyHud({g,W,H,hit,input});
        paintTracker({g,W,H,hit,input});
      }
      if($('orbCompass').hidden&&!visible(waiting))overlay.prompt();
      paintNavigation({g,W,H,hit,input});
      paintCombat({g,W,H,hit,input});
      overlay.generator();
    }
    overlay.speech(now);
    overlay.notices(now,cinematic);
    overlay.advance();
  }
  const status=['multiplayerStatus','notice','target','speaker','respondent','line','bark','skip','next',
    'checkpoint','place','recovery','foodTrade','lastDirections','failure','status','opponent','travel','combat','fireSource','orbCompass'];
  function snapshot(){
    const fields=status.map(value);
    fields.push($('title').hidden,$('speech').hidden,$('hud').className,$('reticle').hidden,
      $('answers').innerHTML,$('vitals').innerHTML,$('speech').className,
      $('line').scrollTop,$('answers').scrollTop,$('notice').dataset.picks,$('target').className);
    if(!$('title').hidden)fields.push($('title').querySelector('.commands').innerHTML);
    if(dialog?.id==='introMovie')fields.push(dialog.className,dialog.textContent,$('introSeek').value,$('introCC').getAttribute('aria-pressed'));
    fields.push(!!$('endingFilm'));
    if(!dialog&&!$('hud').hidden){
      const warning=$('generatorWarning');
      fields.push(warning.hidden,warning.style.getPropertyValue('--charge'));
      fields.push(combatSnapshot(),navigationSnapshot());
      for(const el of $('hud').querySelectorAll('.quick-bar,.company-strip,.time-lapse,.journal-cue'))
        fields.push(el.hidden,el.className,el.hidden?'':el.innerHTML);
    }
    return fields.join('\0');
  }
  const updates=new MutationObserver(redraw);
  let reticleLeft='',reticleTop='';
  function draw(){
    const now=performance.now();
    const next=modal(),original=$('native').classList.contains('open');
    if(next!==dialog){
      updates.disconnect();
      dialog=next;scrollY=0;changed=true;
      if(dialog)updates.observe(dialog,{subtree:true,childList:true,attributes:true,
        attributeFilter:['hidden','disabled','aria-busy','inert']});
    }
    // An engine response can replace a pack or finish writing a save
    // between input events. Refresh those controls on this frame.
    if(updates.takeRecords().length)changed=true;
    if(now>=wake)changed=true;
    // Keep aiming responsive between the regular HUD snapshot checks.
    const {left,top}=$('reticle').style;
    if(left!==reticleLeft||top!==reticleTop){
      reticleLeft=left;reticleTop=top;changed=true;
    }
    if(!changed&&!original&&now-lastCheck<32)return null;
    lastCheck=now;
    const state=snapshot();
    if(!changed&&!original&&last===state&&(!dialog||now-lastTime<120))return null;
    changed=false;last=state;lastTime=now;hits.length=0;
    layers=0;wake=Infinity;
    // Cap the pixel transfer independently of layout and pointer coordinates.
    const density=Math.min(devicePixelRatio,Math.sqrt(2560*1080/(innerWidth*innerHeight)));
    const width=Math.round(innerWidth*density),height=Math.round(innerHeight*density);
    if(surface.width!==width)surface.width=width;
    if(surface.height!==height)surface.height=height;
    function coordinates(factor){
      scale=factor;W=innerWidth/scale;H=innerHeight/scale;half=W/2;
      g.setTransform(width/W,0,0,height/H,0,0);
    }
    const menuScale=Math.min(innerWidth/1050,innerHeight/720);
    coordinates(1);
    g.clearRect(0,0,W,H);g.textBaseline='middle';g.lineWidth=1;
    if(dialog?.id==='introMovie')overlay.movie(dialog);
    else if(!$('endingFilm')){
      if(visible($('title')))overlay.title(art,dialog);
      else if(original)paintPanels({g,W,H,hit,input,art:window.panelArt});
      else if(visible($('hud'))&&!dialog)play(now);
      if(!dialog&&visible($('hud'))&&visible($('multiplayerStatus'))){
          const width=Math.min(W*.49,208),left=W*.03;
        box(left,2,width,22,'#071419c9',null);
        box(left,2,2,22,gold,null);
        text(value('multiplayerStatus'),left+11,13,14,'#ffe4ae',width-18,'left');
      }
      if(dialog){
        coordinates(1);
        maxScroll=paintDialog({g,dialog,W,H,scale,scrollY,hit,box,text,lines,button,diamond,input,art:window.panelArt})||0;
        popup();
        hoverHint(now);
        scrollY=Math.min(scrollY,maxScroll);
      }
    }
    if(visible($('failure'))){
      coordinates(menuScale);
      box(half-410,H*.37,820,168,'#211816f7');
      lines(value('failure'),750,19).slice(0,5).forEach((line,i)=>text(line,half,H*.37+39+26*i,19));
    }
    return surface;
  }
  let scrollbar;
  function event(data){
    if(data.type==='blur'||data.type==='resize'||data.type==='keydown')scrollbar=null;
    if(dialog&&data.type==='mousedown'&&!input.menu&&data.button===0){
      const {x,y}=data;
      for(let i=hits.length-1;i>=0;i--){
        const {element,minY,maxY,minX,maxX}=hits[i];
        if(y<minY||y>maxY||x<minX||x>maxX||!dialog.contains(element)||element.closest('[inert],[hidden]'))continue;
        const r=element.nativeRect,height=element.nativeThumb;
        if(!height||x<r.right-8||x>r.right||y<r.top||y>=r.bottom)continue;
        const pos=(r.height-height)*element.scrollTop/element.nativeScrollMax;
        const dy=y-r.top-pos;
        scrollbar={element,offset:dy>=0&&dy<height?dy:height/2};
        break;
      }
    }
    if(scrollbar&&['mousedown','mousemove','mouseup'].includes(data.type)){
      const {element,offset}=scrollbar,r=element.nativeRect;
      const track=r.height-element.nativeThumb;
      if(track>0){
        const amount=Math.max(0,Math.min(1,(data.y-r.top-offset)/track));
        element.scrollTop=amount*element.nativeScrollMax;
        element.dispatchEvent(new Event('scroll'));
      }
      if(data.type==='mouseup')scrollbar=null;
      redraw();
      return;
    }
    if(data.type!=='mousemove'||data.buttons)hintTarget=null;
    const focus=document.activeElement;
    input.event(data);
    if(data.type==='keydown'&&data.code==='Tab'&&document.activeElement!==focus)reveal(document.activeElement);
    if(data.type==='mousemove'&&(data.buttons||dialog?.matches('#atlas,#clothMap')))redraw();
  }
  // Use the live clipped hit list in the hidden gameplay checks. An
  // element can still have a rectangle left over from a previous frame.
  function reachable(el){
    const area=hits.find(h=>h.element===el);
    if(!area)return false;
    const r=el.nativeRect;
    const left=Math.max(0,r.left,area.minX),right=Math.min(innerWidth,r.right,area.maxX);
    const top=Math.max(0,r.top,area.minY),bottom=Math.min(innerHeight,r.bottom,area.maxY);
    return right>left&&bottom>top&&hitTest((left+right)/2,(top+bottom)/2)===el;
  }
  return {draw,drawLayers,get layers(){return layers;},reachable,capture:input.capture,event,menu:()=>!!dialog&&dialog.id!=='introMovie'||
    $('native').matches('.open:not(.ending)')};
}
