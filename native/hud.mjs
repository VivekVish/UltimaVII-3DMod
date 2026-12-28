import {createCanvas} from '@napi-rs/canvas';
import {inputBridge,modal} from './ui-input.mjs';
import {paintDialog} from './ui-dialog.mjs';

const ivory='#fff3d9',gold='#f0ca81',bronze='#ae8952',ink='#08161beb';
const $=id=>document.getElementById(id);
const visible=element=>element&&!element.hidden;
const read=element=>visible(element)?element.textContent.trim():'';
const value=id=>read($(id));
const prompt=()=>[...$('target').childNodes].map(el=>el.nodeName==='BR'?'\n':el.textContent).join('').trim();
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
  function title(){
    box(0,0,W,H,'#08161b',null);
    if(art){
      const zoom=Math.max(W/art.width,H/art.height);
      g.drawImage(art,(W-art.width*zoom)/2,(H-art.height*zoom)/2,art.width*zoom,art.height*zoom);
    }
    const fade=g.createLinearGradient(0,0,W*.75,0);
    fade.addColorStop(0,'#061116ed');fade.addColorStop(.5,'#07151db0');fade.addColorStop(1,'#07151d00');
    box(0,0,W,H,fade,null);
    if(dialog?.id==='adventure')return;
    const x=Math.min(W*.32,Math.max(300,W*.255)),y=H*.29;
    g.save();g.translate(x,y-99);
    g.strokeStyle=gold;g.beginPath();g.arc(0,0,30,0,Math.PI*2);g.stroke();
    for(let i=0;i<8;i++){
      g.rotate(Math.PI/4);
      g.beginPath();g.moveTo(-6,-8);g.lineTo(0,i%2?-42:-29);g.lineTo(6,-8);g.closePath();
      g.fillStyle=i%2?gold:'#142830';g.fill();g.stroke();
    }
    diamond(0,0,5);g.restore();
    text('ULTIMA VII',x,y,78,ivory,W*.47);
    text('T H E   B L A C K   G A T E',x,y+62,17,gold);
    const buttons=[...document.querySelectorAll('#title .commands button, #title footer button')]
      .filter(el=>visible(el)&&el.id!=='checkUpdates');
    let top=y+119;
    for(const b of buttons){
      const main=b.id==='start',height=main?53:buttons.length>6?33:37;
      button(b,x-159,top,318,height,read(b),main);
      if(main){diamond(x-159,top+height/2);diamond(x+159,top+height/2);}
      top+=height+(buttons.length>6?7:10);
    }
    text(value('status'),x,top+15,15,gold,465);
    text('DIRECTX 12',32,H-31,13,gold,170,'left');
  }
  function movie(){
    // Cinematics own the DirectX back buffer. Only composite their controls
    // and caption text, retaining the movie player's original audio clock.
    const canvas=dialog.querySelector('canvas'),idle=dialog.classList.contains('idle');
    hit(canvas,0,0,W,H);
    const caption=read(dialog.querySelector('.intro-caption'));
    if(caption){
      const width=Math.min(W-120,900),wrapped=lines(caption,width-48,21);
      const bottom=H-(idle?34:102),top=bottom-26-wrapped.length*27;
      box(half-width/2,top,width,bottom-top,'#02080dde',null);
      wrapped.forEach((line,i)=>text(line,half,top+26+i*27,21,ivory,width-40));
    }
    const status=read(dialog.querySelector('p'));
    if(status){
      box(0,0,W,H,'#030a10ee',null);
      text(status,half,H*.5,22,gold,W-100);
    }
    if(idle&&!status)return;
    const width=Math.min(W-80,1030),x=half-width/2,y=H-71;
    box(x-10,y-10,width+20,60,'#061319f5');
    button($('introPlay'),x,y,92,40);
    const seek=$('introSeek'),length=width-498;
    const ratio=(Number(seek.value)||0)/(Number(seek.max)||1);
    hit(seek,x+114,y,length,40);
    box(x+114,y+18,length,5,'#354446',null);
    box(x+114,y+18,length*ratio,5,gold,null);
    diamond(x+114+length*ratio,y+20,5);
    text(value('introTime'),x+width-300,y+20,16,ivory,122);
    button($('introCC'),x+width-223,y,108,40);
    button($('introClose'),x+width-108,y,108,40,'Esc   Close');
  }
  function speech(){
    const width=Math.min(W-70,890),left=(W-width)/2;
    const replies=[...$('answers').children];
    const sentence=[value('line'),value('foodTrade'),value('lastDirections')].filter(Boolean).join('\n');
    const wrapped=lines(sentence,width-56,21);
    const columns=Math.min(4,Math.max(1,replies.length)),rows=Math.ceil(replies.length/columns);
    const height=78+28*wrapped.length+43*rows,top=H-height-30;
    box(left,top,width,height,'#071419f7');
    box(left+5,top+5,width-10,height-10,null,'#b18e4f66');
    text(value('speaker').toUpperCase(),left+28,top+29,17,gold,width-56,'left',true);
    hit($('speech'),left,top,width,height);
    wrapped.forEach((line,i)=>text(line,left+28,top+59+i*28,21,ivory,width-56,'left'));
    const col=(width-44)/columns;
    replies.forEach((b,i)=>button(b,left+26+i%columns*col,top+height-43*(rows-Math.floor(i/columns))-14,col-8,36));
  }
  function bearing(){
    const width=374;
    box(half-width/2,22,width,32,'#091519a0','#edcd8d8c');
    for(const mark of $('scale').children)if(visible(mark)){
      const x=half+width*(parseFloat(mark.style.left)/100-.5);
      if(mark.textContent)text(mark.textContent,x,37,15);
      else box(x,48,1,5,'#ffe7ab88',null);
    }
    if(visible($('marker')))text(value('marker'),half+width*(parseFloat($('marker').style.left)/100-.5),24,19,gold);
    diamond(half,54,4);
    text(value('location').toUpperCase(),half,73,14,ivory,480);
    text(value('guidance'),half,99,17,gold,W*.7);
    if(!$('questContact').hasAttribute('hidden')){
      const style=$('questContact').style;
      diamond(W*parseFloat(style.left)/100,H*parseFloat(style.top.match(/[\d.]+(?=%)/)?.[0]||'25')/100,7);
    }
  }
  function vitals(){
    const meters=[...$('vitals').querySelectorAll('.hp,.mp,#stamina')];
    meters.forEach((m,i)=>{
      if(m.hidden)return;
      const y=H-85+23*i;
      box(28,y,204,18,'#091114ca');
      box(30,y+2,200*(parseFloat(m.style.getPropertyValue('--fraction'))||0)/100,14,['#9f3329','#2b6390','#337648'][i],null);
      text(m.getAttribute('aria-label'),130,y+9,13);
    });
    text([...$('keys').children].filter(visible).map(read).join('    '),W-30,H-34,14,ivory,W*.44,'right');
    const bar=document.querySelector('.quick-bar');
    if(visible(bar)){
      const cells=[...bar.children].filter(visible);
      const step=Math.min(164,(W-500)/cells.length);
      cells.forEach((c,i)=>{
        const x=half+(i-cells.length/2)*step,icon=c.querySelector('canvas');
        const spent=c.matches('.spent'),color=spent?'#b7a891':c.matches('.healing')?'#a7e4ac':gold;
        box(x,H-101,step-5,45,ink,c.matches('.worn')?gold:'#7b6745');
        const art=icon&&step>=118;
        if(art){
          const factor=34/Math.max(icon.width,icon.height);
          const width=icon.width*factor,height=icon.height*factor;
          g.imageSmoothingEnabled=icon.matches('.inv-model');
          g.drawImage(icon.nativeImage,x+23-width/2,H-79-height/2,width,height);
          g.imageSmoothingEnabled=true;
        }
        const offset=art?41:0;
        text(c.getAttribute('aria-label'),x+(step+offset-5)/2,H-79,14,color,step-offset-16);
      });
    }
  }
  function play(){
    g.save();
    g.shadowColor='#030708';g.shadowBlur=3;g.shadowOffsetY=1;
    const cinematic=$('hud').classList.contains('cinematic');
    if(!cinematic){
      bearing();
      vitals();
      if(!$('reticle').hidden)diamond(half,H/2,3,ivory);
      lines(prompt(),W*.55,18).forEach((row,i)=>text(row,half,H*.55+24*i,18,ivory,W*.57));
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
    }
    if(visible($('place')))text($('place').querySelector('strong').textContent,half,H*.24,35,gold);
    text(value('notice'),half,H*.75,18,gold,W*.8);
    text(value('checkpoint'),W-35,40,15,gold,W*.3,'right');
    text(value('recovery'),half,H*.68,23,'#ffc3a2',W*.8);
    if(visible($('speech')))speech();
    else lines(value('bark'),W*.7,22).forEach((line,i)=>text(line,half,H-133+28*i,22));
    if(visible($('skip')))button($('skip'),W-218,30,184,40);
    if(visible($('next')))button($('next'),half-136,H-81,272,42);
    g.restore();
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
      $('marker').style.left,$('answers').innerHTML,$('vitals').innerHTML);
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
  function draw(){
    const now=performance.now();
    const next=modal(),original=$('native').classList.contains('open');
    if(next!==dialog){dialog=next;scrollY=0;changed=true;}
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
    scale=Math.min(innerWidth/1050,innerHeight/720);
    W=innerWidth/scale;H=innerHeight/scale;half=W/2;
    g.setTransform(width/W,0,0,height/H,0,0);
    g.clearRect(0,0,W,H);g.textBaseline='middle';g.lineWidth=1;
    if(dialog?.id==='introMovie')movie();
    else if(!$('endingFilm')){
      if(visible($('title')))title();
      else if(original)classic();
      else if(visible($('hud'))&&!dialog?.matches('.inventory,.fit-full,.inspect-item'))play();
      if(dialog){
        maxScroll=paintDialog({g,dialog,W,H,scale,scrollY,hit,box,text,lines,button,diamond,input});
        popup();
        scrollY=Math.min(scrollY,maxScroll);
      }
    }
    if(visible($('failure'))){
      box(half-410,H*.37,820,168,'#211816f7');
      lines(value('failure'),750,19).slice(0,5).forEach((line,i)=>text(line,half,H*.37+39+26*i,19));
    }
    return surface;
  }
  return {draw,capture:input.capture,event:input.event};
}
