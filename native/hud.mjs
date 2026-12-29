import {createCanvas} from '@napi-rs/canvas';
import {inputBridge,modal} from './ui-input.mjs';
import {paintDialog} from './ui-dialog.mjs';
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
    for(let i=hits.length-1;i>=0;i--){
      const {minY,maxY,element}=hits[i];
      if(dialog&&!dialog.contains(element))continue;
      const r=element.nativeRect;
      if(x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom&&y>=minY&&y<=maxY)return element;
    }
  }
  const input=inputBridge(hitTest,delta=>{scrollY=Math.min(maxScroll,Math.max(0,scrollY+delta/scale));redraw();},redraw);
  function hit(element,x,y,width,height,minY=0,maxY=H){
    const prev=element.nativeRect;
    element.nativeRect=new DOMRect(x*scale,y*scale,width*scale,height*scale);
    if(element.nativeResize&&prev&&(prev.width!==width*scale||prev.height!==height*scale))
      element.nativeResize();
    hits.push({element,minY:minY*scale,maxY:maxY*scale});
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
      const height=options.length*34;
      const x=Math.min(W-width-12,rect.left/scale);
      const y=(rect.bottom/scale+height+12>H?rect.top/scale-height-2:rect.bottom/scale+2);
      box(x-4,y-4,width+8,height+8,'#061219');
      options.forEach((option,i)=>button(option,x,y+i*34,width,34,read(option),i===index));
    }
    if(drag){
      const x=Math.min(W-220,drag.x/scale+12),y=Math.min(H-48,drag.y/scale+12);
      box(x,y,204,36,'#051219ed',drag.allowed?'#abda90':bronze);
      text(drag.getData('text/plain'),x+102,y+18,16,ivory,184);
    }
  }
  const overlay=createTextOverlay(g,hit,input,redraw);
  function play(now){
    overlay.vignette();
    const hud=$('hud'),cinematic=hud.matches('.cinematic,.skipping');
    if(visible($('recovery'))){
      text(value('recovery'),half,H*.68,23,'#ffc3a2',W*.8);
      overlay.speech(now);
      return;
    }
    if(!cinematic){
      if(!hud.matches('.crystal-vision'))overlay.bearing();
      if(!hud.matches('.wizard-eye'))overlay.vitals();
      overlay.prompt();
      g.save();
      g.shadowColor='#030708';g.shadowBlur=3;g.shadowOffsetY=1;
      if(visible($('opponent'))){
        const panel=$('opponent');
        text([read(panel.querySelector('.foe-name')),read(panel.querySelector('.foe-score')),panel.querySelector('.foe-heading').getAttribute('aria-label')].filter(Boolean).join('   ·   '),half,136,18,'#ffb396');
      }
      const fight=$('fightSight');
      if(visible(fight)){
        const attack=fight.querySelector('.incoming'),imminent=attack.classList.contains('imminent');
        const fill=1-Number(fight.querySelector('circle').style.strokeDashoffset);
        if(fill>0){
          g.beginPath();g.arc(half,H/2,18,-Math.PI/2,Math.PI*(fill*2-.5));
          g.strokeStyle=fight.classList.contains('primed')?gold:ivory;
          g.lineWidth=3;g.stroke();g.lineWidth=1;
        }
        text(attack.getAttribute('aria-label'),half,H/2-57,17,imminent?gold:'#ff997e');
        const opening=read(fight.querySelector('.opening'));
        text(opening||(fight.classList.contains('defending')?'Guarding':''),half,H/2-32,16,gold);
      }
      if(visible($('fireSource')))text($('fireSource').lastElementChild.textContent,half,H/2-92,18,'#ffb396');
      text(value('generatorWarning'),half,167,16,'#ffb396');
      const cave=$('caveDial');
      if(visible(cave))g.drawImage(cave.querySelector('canvas').nativeImage,W-190,28,160,160);
      const orb=$('orbCompass');
      if(visible(orb))[...orb.querySelectorAll('button')].forEach((b,i)=>
        button(b,W-252,178+38*i,222,32,[...b.children].map(read).join('   ')));
      g.restore();
    }
    overlay.speech(now);
    overlay.notices(now,cinematic);
    overlay.advance();
  }
  function classic(){
    const layer=$('native'),source=$('canvas'),ending=layer.classList.contains('ending');
    const w=ending?Math.min(W,H*1.6):Math.min(W*.94,H*1.38),h=w*.625;
    box(0,0,W,H,'#070e13ee',null);
    g.imageSmoothingEnabled=false;
    if(layer.classList.contains('panelMode')&&!ending){
      if(layer.classList.contains('panelArt')){
        const px=key=>parseFloat(layer.style.getPropertyValue('--'+key))/scale;
        const width=px('crop-width'),height=px('crop-height'),cy=H/2-16;
        const x=half+px('canvas-left'),y=cy+px('canvas-top');
        g.save();g.beginPath();g.rect(half-width/2,cy-height/2,width,height);g.clip();
        g.drawImage(source.nativeImage,x,y,px('canvas-width'),px('canvas-height'));
        g.restore();
        hit(source,x,y,px('canvas-width'),px('canvas-height'),cy-height/2,cy+height/2);
      }
      const actions=[...layer.querySelectorAll('.panelActions button')].filter(visible);
      actions.forEach((b,i)=>button(b,half+(i-actions.length/2)*194,H-54,188,38));
      g.imageSmoothingEnabled=true;
      return;
    }
    const x=half-w/2,y=(H-h)/2-(ending?0:18);
    g.drawImage(source.nativeImage,x,y,w,h);
    hit(source,x,y,w,h);
    g.imageSmoothingEnabled=true;
    if(ending)return;
    text(value('nativeHint'),half,H-31,15,ivory,W*.68);
    if(visible($('back3d')))button($('back3d'),W-198,H-51,176,37);
  }
  const status=['location','marker','notice','target','speaker','line','bark','skip','next','guidance',
    'checkpoint','place','recovery','foodTrade','lastDirections','failure','status','opponent','travel','combat','fireSource','orbCompass'];
  function snapshot(){
    const fields=status.map(value);
    fields.push($('title').hidden,$('speech').hidden,$('hud').className,$('reticle').hidden,
      $('marker').style.left,$('answers').innerHTML,$('vitals').innerHTML,$('speech').className,
      $('line').scrollTop,$('answers').scrollTop,$('notice').dataset.picks,$('target').className);
    if(!$('title').hidden)fields.push($('title').querySelector('.commands').innerHTML);
    if(dialog?.id==='introMovie')fields.push(dialog.className,dialog.textContent,$('introSeek').value,$('introCC').getAttribute('aria-pressed'));
    fields.push(!!$('endingFilm'));
    if(!dialog&&!$('hud').hidden){
      const mark=[...$('scale').children].find(el=>visible(el)&&el.textContent);
      fields.push(mark?.textContent,mark?.style.left,document.querySelector('.quick-bar')?.textContent);
      if(visible($('fightSight')))fields.push($('fightSight').innerHTML);
    }
    return fields.join('\0');
  }
  let gridItem;
  function draw(){
    const now=performance.now();
    const next=modal(),original=$('native').classList.contains('open');
    if(next!==dialog){dialog=next;scrollY=0;changed=true;}
    // An engine response can replace the pack between input events. Refresh
    // its hit areas immediately, before the next mouse event can arrive.
    const item=dialog?.matches('.inventory')?dialog.querySelector('.inv-grid .inv-slot'):null;
    if(item!==gridItem){gridItem=item;changed=true;}
    if(!changed&&!original&&now-lastTime<32)return null;
    const state=snapshot();
    if(!changed&&!original&&last===state&&(!dialog||now-lastTime<120))return null;
    changed=false;last=state;lastTime=now;hits.length=0;
    // Bound the pixel transfer for ultrawide and 4K monitors. Hit testing
    // always uses the window coordinates, independent of the raster size.
    const density=Math.min(1,Math.sqrt(2560*1080/(innerWidth*innerHeight)));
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
      else if(original){coordinates(menuScale);classic();}
      else if(visible($('hud'))&&!dialog?.matches('.inventory,.fit-full,.inspect-item,#journal,#saves,.grimoire,.reader'))play(now);
      if(dialog){
        coordinates(menuScale);
        maxScroll=paintDialog({g,dialog,W,H,scale,scrollY,hit,box,text,lines,button,diamond,input});
        popup();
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
  return {draw,capture:input.capture,event:input.event};
}
