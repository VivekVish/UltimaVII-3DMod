// The game owns each page, spell, shortcut and action. Use the same binding,
// illuminated glyphs and live controls as reader.css and grimoire.css.
import {createCanvas,Image} from '@napi-rs/canvas';
import {chrome,clamp,gold,system} from './ui-chrome.mjs';

const read=e=>e&&!e.hidden?e.textContent.trim():'';
const query=(el,s)=>el.querySelector(s);
const all=(el,s)=>[...el.querySelectorAll(s)];
const selected=el=>el.getAttribute('aria-pressed')==='true';
const serif='Georgia, serif',script='"Segoe Script", Georgia, serif';
const gilt='#d6b377',paper='#e4dccc',pale='#b0c1cd';
function font(g,size,style='',family=serif,tracking=0){
  g.font=style+' '+size+'px '+family;
  g.letterSpacing=tracking+'px';
}
function label(g,text,x,y,size,fill,align='center',width=4096,style='',family=serif,space=0){
  if(!text||width<=0)return;
  font(g,size,style,family,space);
  g.fillStyle=fill;g.textAlign=align;g.textBaseline='middle';
  g.fillText(text,x,y,width);
}
function fill(g,x,y,w,h,color){
  g.fillStyle=color;
  g.fillRect(x,y,w,h);
}
function frame(g,x,y,w,h,color){
  g.strokeStyle=color;g.lineWidth=1;
  g.strokeRect(x+.5,y+.5,w-1,h-1);
}
function clip(g,x,y,w,h){
  g.save();g.beginPath();g.rect(x,y,w,h);g.clip();
}
function shade(g,x,y,a,b,...colors){
  const ramp=g.createLinearGradient(x,y,x+a,y+b);
  for(const [stop,color] of colors)ramp.addColorStop(stop,color);
  return ramp;
}
function wrap(g,text,width,indent=0){
  const lines=[];
  let line='';
  const limit=()=>Math.max(1,width-(lines.length<2?indent:0));
  for(let word of text.trim().split(/\s+/)){
    const next=line?line+' '+word:word;
    if(g.measureText(next).width<=limit()){line=next;continue;}
    if(line)lines.push(line);
    while(word.length>1&&g.measureText(word).width>limit()){
      let count=1;
      while(count<word.length&&g.measureText(word.slice(0,count+1)).width<=limit())count++;
      lines.push(word.slice(0,count));
      word=word.slice(count);
    }
    line=word;
  }
  if(line)lines.push(line);
  return lines;
}
function key(g,text,x,y,size,ink='#d2e1ed',cast=false){
  font(g,size,'',system);
  const w=g.measureText(text).width+12,h=size+7;
  if(!cast)fill(g,x,y-h/2,w,h,'#040c1780');
  frame(g,x,y-h/2,w,h,cast?'#6345258a':'#b1c3ce73');
  label(g,text,x+w/2,y,size,ink,'center',w,'',system);
  return w;
}

// Mirror the CSS container queries. Pagination reads these measurements
// synchronously, before a frame has been drawn and after each type change.
function pageShape(d,W,H){
  const kind=d.dataset.kind,bar=H<=520?46:64;
  const folded=d.matches('.folded'),wide=d.matches('.foldout'),note=d.matches('.note');
  const narrow=W<=450||H<=410,available=H-bar;
  let ratio=1200/740,w=Math.min(.97*W,available*1.62,1540),factor=.0186,max=28;
  let left=.0915,top=.176,right=.2,column=.348,leading=1.44,ink='#38200f';
  if(kind==='leaf'){
    ratio=600/740;w=Math.min(.98*W,available*.81,780);factor=.0388;
    left=.152;column=.696;
  }else if(kind==='scroll'){
    ratio=660/(note?492:740);w=Math.min(.97*W,available*.89,810);factor=.0356;
    top=.2;left=.15;column=.7;
    if(folded){
      ratio=660/518;w=Math.min(.97*W,available*1.27,790);factor=.0358;max=27;
      top=narrow?.12:.16;left=narrow?.12:.14;right=narrow?.13:.17;column=narrow?.76:.72;leading=narrow?1.34:1.49;
    }else if(d.matches('.narwhal')){
      leading=1.36;ink='#362417';factor=.0318;top=.375;right=.188;max=27;
      if(wide){
        ratio=1110/740;w=Math.min(.97*W,available*1.5,1480);factor=.0196;max=29;
        top=.198;left=.515;right=.19;column=.36;
      }
    }else if(d.matches('.silverleaf')){
      top=.33;left=.175;right=.19;column=.65;ink='#35210f';
    }else if(d.matches('.motley'))top=.42;
  }
  const h=w/ratio,type=H<=520&&kind==='book'?14:clamp(15,w*factor,max);
  const scale=Number(query(d,'.volume').style.getPropertyValue('--scale'))||1;
  return {d,w,h,type,em:type*scale,leading,ink,x:(W-w)/2,y:(available-h)/2,
    left:w*left,top:h*top,width:w*column,height:h*(1-top-right),bar};
}
const measure=createCanvas(1,1).getContext('2d');
function typeset(column,page){
  const {d,em,ink,width,height,leading}=page;
  const titlePage=column.firstElementChild?.matches('.title,canvas');
  const paragraphs=[];
  let y=0;
  for(const p of column.children){
    if(p.tagName!=='P')continue;
    const title=p.matches('.title'),byline=p.matches('.byline'),initial=p.matches('.initial');
    const signed=p.matches('.signature,.elder,.logger,.shipwright'),logger=p.matches('.logger');
    const motley=d.matches('.motley'),note=d.matches('.note'),signature=p.matches('.elder,.logger');
    const size=em*(title?1.34:signature?1.18:signed?1.13:1);
    const face=logger?'"Ink Free", Georgia, serif':signed?script:serif;
    const style=logger?'bold':byline||note||signed||motley&&paragraphs.length?'italic':'';
    const color=title?'#752e1d':byline?'#4a2b19':logger?'#4e2c18':signature?'#224631':
      signed?'#642519':motley&&paragraphs.length?'#832b1c':ink;
    const line=size*(title?1.26:signature?1.42:signed?1.4:leading);
    const align=title||byline||motley?'center':signed&&!p.matches('.elder')?'right':'left';
    const tracking=title?size*.054:0;
    if(paragraphs.length)y+=size*(p.matches('.gap')?.82:byline&&p.previousElementSibling?.matches('.title')?1.1:signature?.63:.32);
    let text=read(p),cap='',indent=0;
    if(initial){
      cap=text[0];text=text.slice(1);
      font(measure,em*2.75);
      indent=measure.measureText(cap).width+.74*em;
    }
    font(measure,size,style,face,tracking);
    const lines=wrap(measure,text,width,indent);
    paragraphs.push({y,cap,indent,lines,align,size,style,face,tracking,color,line,signature});
    y+=line*lines.length;
    if(y>height)break;
  }
  const art=titlePage?Math.min(height*.45,Math.max(0,height-y)):0;
  const center=titlePage||d.matches('.folded,.note,.motley');
  return {paragraphs,art,height:y,start:center?Math.max(0,(height-art-y)/2):0};
}

export function installReaderLayout(w){
  const proto=w.HTMLDialogElement.prototype,open=proto.showModal;
  proto.showModal=function(...args){
    if(this.matches('.reader')){
      const column=query(this,'article > div');
      if(!Object.hasOwn(column,'clientHeight')){
        const shape=()=>pageShape(this,w.innerWidth,w.innerHeight);
        Object.defineProperties(column,{
          clientHeight:{get:()=>Math.round(shape().height)},
          scrollHeight:{get:()=>Math.round(typeset(column,shape()).height)}
        });
      }
    }
    return open.apply(this,args);
  };
}

function pageText(g,article,page,index){
  const {d,width,height,em,type}=page,column=article.firstElementChild;
  const x=page.x+(index?.5605*page.w:page.left),top=page.y+page.top;
  const {paragraphs,art,start}=typeset(column,page),stamp=query(column,'canvas');
  clip(g,x-2,top-2,width+4,height+4);
  if(stamp&&art){
    const ratio=Math.min(width/stamp.width,art/stamp.height);
    g.save();g.globalCompositeOperation='multiply';
    g.drawImage(stamp.nativeImage,x+(width-stamp.width*ratio)/2,top+start,stamp.width*ratio,stamp.height*ratio);
    g.restore();
  }
  for(const para of paragraphs){
    const {indent,cap,size,color,align,style,face,line,tracking,signature}=para;
    const y=top+start+art+para.y;
    if(cap){
      const w=indent-.35*em,h=em*2.66;
      fill(g,x,y,w,h,shade(g,x,y,w,h,[0,'#af782440'],[.5,'#faf0c472'],[1,'#c98c3750']));
      frame(g,x,y,w,h,'#874c2499');
      label(g,cap,x+w/2,y+h/2,em*2.75,'#842a18','center',w);
    }
    for(const [i,text] of para.lines.entries()){
      const offset=i<2?indent:0;
      const left=x+(align==='center'?width/2:align==='right'?width:offset);
      label(g,text,left,y+(i+.5)*line,size,color,align,width-offset,style,face,tracking);
      if(signature){
        const span=g.measureText(text).width;
        fill(g,left-(align==='right'?span:0),y+(i+1)*line,span,1,'#6d471d80');
      }
    }
  }
  g.restore();
  const number=read(article.lastElementChild),cx=x+width/2;
  if(number){
    const y=top+height*(d.matches('.narwhal')?1.06:1.02)+type*.39;
    label(g,number,cx,y,type*.79,'#735133','center',width,'italic');
    for(const delta of [-1.9,1])fill(g,cx+type*delta,y,.9*type,1,'#955f2b77');
  }
}
function reader({dialog:d,g,W,H,hit,input}){
  const page=pageShape(d,W,H),{x,y,w,h,bar}=page,volume=query(d,'.volume');
  hit(d,0,0,W,H);
  hit(volume,x,y,w,h);
  g.save();
  g.shadowColor='#000b';g.shadowBlur=22;g.shadowOffsetY=16;
  g.drawImage(query(volume,'.binding').nativeImage,x,y,w,h);
  g.restore();
  all(d,'article').forEach((article,i)=>{if(!article.hidden)pageText(g,article,page,i);});
  for(const ear of all(volume,'.dog-ear:not([hidden])')){
    const left=ear.matches('.left'),edge=w*(d.dataset.kind==='leaf'?.0617:.0392),side=h*.0973;
    g.save();g.translate(left?x+edge+side:x+w-edge-side,y+h*.0608);
    if(left)g.scale(-1,1);
    g.drawImage(ear.nativeImage,0,0,side,side);
    g.restore();
  }
  const [small,large,prev,next,close]=all(d,'nav button');
  const narrow=W<=550,full=Math.min(W*(narrow?.96:.92),580);
  const mid=H-bar+(bar===46?21:25),left=(W-full)/2,step=narrow?36:44;
  function control(el,x,width,size){
    hit(el,x,mid-20,width,40);
    g.save();
    if(el.disabled)g.globalAlpha=.35;
    else if(input.isOver(el)||el===document.activeElement){
      fill(g,x,mid-20,width,40,'#cf9e5521');
      for(const dy of [-20,19])fill(g,x,mid+dy,width,1,'#dfbb7999');
    }
    let start=x;
    if(el===close&&!narrow)start+=key(g,'Esc',x+8,mid,13,'#ffeac3')+10;
    const name=el===close?el.lastChild.textContent.trim():read(el);
    label(g,name,(start+x+width)/2,mid-(size>24?3:0),size,'#ffe2a8','center',width);
    g.restore();
  }
  control(small,left,step,18);
  control(large,left+step,step,18);
  if(!query(d,'.pages').hidden){
    const center=narrow?W/2:W/2-11;
    const half=narrow?Math.min(43,W*.11):54;
    control(prev,center-half-step,step,34);
    control(next,center+half,step,34);
    label(g,read(query(d,'output')),center,mid,narrow?15:17,'#f8e6c2','center',2*half);
  }
  const closeW=narrow?56:105;
  control(close,left+full-closeW,closeW,16);
  const notice=read(query(d,'.reader-notice'));
  if(notice){
    font(g,16);
    const n=Math.min(.9*W,g.measureText(notice).width+36);
    fill(g,(W-n)/2,H-bar-40,n,40,'#1c140eed');
    frame(g,(W-n)/2,H-bar-40,n,40,'#bd935b');
    label(g,notice,W/2,H-bar-20,16,'#ffefcf','center',n-20);
  }
}

export function paintBooks(ui){
  const {g,dialog}=ui,isBook=dialog.matches('.reader');
  chrome(ui).backdrop(isBook?'#0b0e1355':'#02060c65',isBook?'#030608c9':'#03060ad6');
  g.save();
  if(isBook)reader(ui);
  else grimoire(ui);
  g.restore();
  return 0;
}


// These SVGs are generated by spell-art.js. Keep the raster only while the
// corresponding slot, learned spell or detail illustration is still live.
const glyphs=new WeakMap();
export function drawSpellGlyph(g,svg,x,y,size){
  if(!svg)return;
  let image=glyphs.get(svg);
  if(!image){
    image=new Image();
    const px=size>70?384:128;
    image.src=Buffer.from(svg.outerHTML.replace('<svg ','<svg width="'+px+'" height="'+px+'" '));
    glyphs.set(svg,image);
  }
  g.drawImage(image,x,y,size,size);
}
function bookmark(g,x,y,w,on=true){
  g.save();g.translate(x,y);g.scale(w/18,w/18);
  const path=new Path2D('M2 2H16V21L9 16L2 21Z');
  if(on){g.fillStyle='#ab583b';g.fill(path);}
  g.strokeStyle='#dbaa77';g.lineWidth=1.6;g.stroke(path);
  g.restore();
}
const over=(ui,el)=>!el.disabled&&(ui.input.isOver(el)||document.activeElement===el);
function scroll(ui,el,x,y,w,h,content,active,at,row){
  el.dataset.nativeScroll='';
  el.nativeScale=1;
  el.nativeScrollMax=Math.max(0,content-h);
  let top=el.scrollTop;
  if(el.lastFocus!==active){
    el.lastFocus=active;
    if(active)top=clamp(at+row-h,top,at);
  }
  el.scrollTop=clamp(0,top,el.nativeScrollMax);
  ui.hit(el,x,y,w,h);
  const {g}=ui;
  const thumb=el.nativeThumb=el.nativeScrollMax?Math.min(h*.75,Math.max(18,h*h/content)):0;
  if(thumb){
    fill(g,x+w-4,y,4,h,'#02081094');
    fill(g,x+w-4,y+el.scrollTop*(h-thumb)/el.nativeScrollMax,4,thumb,'#b6915377');
  }
  clip(g,x,y,w,h);
  return y-el.scrollTop;
}
function header(ui,x,y,w,h,em,space,narrow){
  const {g,hit,dialog:d}=ui;
  const mid=y+h/2,close=query(d,'[data-action=close]'),side=em*2.24;
  const left=x+w-space-side;
  fill(g,x,y,w,h,'#040a108a');
  hit(close,left,mid-side/2,side,side);
  label(g,read(close),left+side/2,mid,em*1.6,over(ui,close)?'white':gilt);
  const mana=query(d,'.caster-mana'),width=w*(narrow?.27:.24),sx=left-space-width;
  const value=parseFloat(query(mana,'i').style.getPropertyValue('--mana'))/100||0;
  label(g,read(query(mana,'span')),sx,mid-4,em,'#bcd9f1','left',width*.44);
  label(g,read(query(mana,'b')),sx+width,mid-4,em*.86,'#bcd9f1','right',width*.53,'',system);
  g.save();
  g.translate(sx,mid+em*.66);
  g.transform(1,0,-.424,1,1,0);
  fill(g,0,0,width,6,'#070f18');
  fill(g,0,0,width*value,6,shade(g,0,0,width*value||1,0,[0,'#3d88bc'],[1,'#ade0f4']));
  frame(g,0,0,width,6,'#8b9dad87');
  g.restore();
  const {caps}=chrome(ui);
  caps(read(query(d,'.caster-level')),sx-space,mid,em*(narrow?.88:1),paper,w*.19,'right',.06);
  if(!narrow)label(g,'✧',x+space+em*.7,mid,em*1.7,gilt,'center',em*1.7,'','"Segoe UI Symbol", serif');
  const tx=x+space+(narrow?0:em*2.1);
  caps(read(query(d,'h2')),tx,mid,em*(narrow?1.45:1.72),'#ffe4af',sx-space-w*.19-tx,'left',.065);
}
function circles(ui,x,y,w,h,em,narrow){
  const {g,hit,dialog:d}=ui;
  fill(g,x,y,w,h,'#0b111b80');
  for(const line of [0,h-1])fill(g,x,y+line,w,1,'#b6915357');
  for(const el of all(d,'.circle-pages button')){
    const linear=el.dataset.circle==='0',width=w*(linear?1.5:1)/9.5,active=selected(el);
    hit(el,x,y,width,h);
    if(active){
      fill(g,x,y,width,h,shade(g,x,y,0,h,[0,'#c39c5245'],[1,'#b583331a']));
      fill(g,x,y+h-2,width,2,gilt);
    }else if(over(ui,el))fill(g,x,y,width,h,'#d1a56721');
    fill(g,x+width-1,y,1,h,'#c9a56529');
    const ink=active?'#ffebc1':el.matches('.empty')?'#89909a':gilt;
    label(g,read(el),x+width/2,y+h/2,em*(narrow?.91:1.05),ink,'center',width-5,'',serif,.078*em);
    if(el.matches('.marked'))bookmark(g,x+width*.91-em*.55,y,em*.55);
    x+=width;
  }
}
function spellList(ui,x,y,w,h,em,space,narrow,compact){
  const {g,hit,dialog:d}=ui;
  const chapter=query(d,'.chapter'),rowHeight=em*(narrow?1.3:1.53)+(narrow?4:compact?.35*em:.6*em);
  const horizontal=narrow?8:compact?12:space,vertical=narrow?6:compact?9:space;
  x+=horizontal;y+=vertical;w-=2*horizontal;h-=vertical*(narrow?1:2);
  const mid=y+rowHeight*.38,casts=read(query(chapter,'.cast-label'));
  label(g,read(query(chapter,'h3')),x+em*.35,mid,em*(narrow?1:1.18),gold,'left',w*.53);
  label(g,read(query(chapter,'span')),x+w-(narrow||!casts?4:em*4.1),mid,.73*em,'#acbeca','right',w*.29,'',system);
  if(!narrow)label(g,casts,x+w-5,mid,.73*em,'#acbeca','right',em*2.8,'',system);
  fill(g,x,y+rowHeight-1,w,1,'#b6915357');
  y+=rowHeight;h-=rowHeight;
  const list=query(d,'.spell-list'),buttons=all(list,'.spell-row');
  const cols=narrow?2:1,col=w/cols,row=Math.max(narrow?34:35,h/(8/cols));
  const focus=buttons.indexOf(document.activeElement);
  const top=scroll(ui,list,x,y,w,h,Math.ceil(buttons.length/cols)*row,
    buttons[focus],Math.floor(focus/cols)*row,row);
  if(!buttons.length)label(g,read(list),x+em*.7,y+em*1.6,em,paper,'left',w-em);
  for(const [i,el] of buttons.entries()){
    const left=x+(i%cols)*col,at=top+row*Math.floor(i/cols),center=at+row/2;
    hit(el,left,at,col,row,y,y+h);
    if(at+row<=y||at>=y+h)continue;
    const current=selected(el),locked=el.matches('.unavailable');
    if(current){
      fill(g,left,at,col,row,shade(g,left,at,col,0,[0,'#2d6885a3'],[.78,'#3a637941'],[1,'#3a637900']));
      fill(g,left,at,2,row,gilt);
    }else if(over(ui,el))fill(g,left,at,col,row,'#d1a56717');
    fill(g,left,at+row-1,col,1,'#d7b4731f');
    const padding=narrow?4:em*.52,side=narrow?26:clamp(28,.053*ui.H,48);
    g.save();
    if(locked){g.globalAlpha=.76;g.filter='saturate(.34)';}
    drawSpellGlyph(g,query(el,'.spell-glyph svg'),left+padding,center-side/2,side);
    g.restore();
    const tx=left+padding+side+em*(compact?.25:.5),bx=left+col-(narrow?20:em*3.72);
    label(g,read(query(el,'span')),tx,center,narrow?.93*em:em,locked?'#acb2ba':current?'#ffe1a6':paper,'left',bx-tx-3);
    if(el.matches('.bookmarked'))bookmark(g,bx,center-em*.5,em*.78);
    if(!narrow)label(g,read(query(el,'small'))||'0',left+col-em*1.38,center,em*.88,'#dbbf8a','center',em*1.7);
  }
  g.restore();
}
function emblem(g,el,x,y,side,em){
  g.save();g.translate(x,y);
  for(const direction of [-1,1]){
    const start=direction*side*.46;
    fill(g,start,0,direction*side*.27,1,shade(g,start,0,direction*side*.27,0,[0,'#caa770'],[1,'#caa77000']));
  }
  g.strokeStyle='#d6b377ca';g.lineWidth=Math.max(.5,.85*side/220);
  for(const radius of [87,101]){
    g.beginPath();g.arc(0,0,radius*side/220,0,Math.PI*2);g.stroke();
  }
  g.save();g.rotate(performance.now()*Math.PI/48000);
  for(let i=0;i<72;i++){
    g.rotate(Math.PI/36);
    fill(g,-.35,-99*side/220,.7,(i%6?3:8)*side/220,'#d6b377ca');
  }
  g.restore();
  const svg=query(query(el,'div'),'svg');
  if(svg)drawSpellGlyph(g,svg,-side*.39,-side*.39,side*.78);
  else label(g,read(el),0,0,1.66*em,gilt);
  g.restore();
}
function quickSlots(ui,el,x,y,w,low,high,short){
  const {g,hit,H}=ui;
  const h=short?30:clamp(30,.051*H,45),pitch=(w+5)/6;
  fill(g,x,y,w,1,'#cfb47a45');
  y+=short?16:20;
  label(g,read(query(el,'strong')),x,y,16,gold,'left',w*.45);
  label(g,read(query(el,'.quick-caption span')),x+w,y,12,pale,'right',w*.52,'',system);
  y+=short?14:17;
  for(const [i,b] of all(el,'button').entries()){
    const bx=x+i*pitch,bw=pitch-5,empty=b.matches('.empty'),current=selected(b),hot=over(ui,b);
    hit(b,bx,y,bw,h,low,high);
    fill(g,bx,y,bw,h,hot?'#91642c80':empty?'#0911168c':'#273940ab');
    frame(g,bx,y,bw,h,current||hot?'#face83':empty?'#a5906647':'#d7b57875');
    if(empty)label(g,b.dataset.quick,bx+bw/2,y+h/2,16,'#e4cc9aa3');
    else{
      const canvas=query(b,'canvas'),svg=query(b,'svg');
      const side=Math.min(h*.92,bw*.82),left=bx+(bw-side)/2+2,top=y+(h-side)/2;
      g.save();
      if(b.matches('.spent'))g.globalAlpha=.48;
      if(svg)drawSpellGlyph(g,svg,left,top,side);
      else if(canvas)g.drawImage(canvas.nativeImage,left,top,side,side);
      else label(g,read(query(b,'i')),bx+bw/2,y+h/2,17,paper);
      g.restore();
      label(g,b.dataset.quick,bx+3,y+7,12,'#ffe4ac','left',15,'bold',system);
      if(current)ui.diamond(bx+bw/2,y+h,3,'#ffe3a2');
    }
  }
  if(!short)label(g,read(query(el,'.quick-message')),x,y+h+12,12,pale,'left',w,'',system);
}

function spellDetail(ui,x,y,w,h,em,space,narrow,compact){
  const {g,H,dialog:d}=ui,detail=query(d,'.spell-detail'),mid=x+w/2;
  const size=em*(narrow?1.5:compact?1.65:1.92),wide=w-2*space,short=H<=640;
  const halo=g.createRadialGradient(mid,y+h*.24,0,mid,y+h*.24,w*.48);
  halo.addColorStop(0,'#4365855c');halo.addColorStop(1,'#43658500');
  fill(g,x,y,w,h,halo);
  if(narrow)fill(g,x,y,w,1,'#b6915357');
  const side=short?.11*H:ui.W<=660?Math.min(.1*H,80):Math.min(.18*H,.43*wide);
  const words=read(query(detail,'.words')),purpose=read(query(detail,'.purpose'));
  const cost=read(query(detail,'.spell-cost')),error=query(detail,'.spell-error');
  const items=all(detail,'.ingredient'),quick=query(detail,'.quick-editor');
  const gap=em*(narrow?.37:compact?.4:.62)*.97;
  font(g,em*.97);
  const lines=wrap(g,purpose,Math.min(wide,em*27.16)),row=em*.97*1.33;
  font(g,em*.83,'',system);
  const errors=wrap(g,read(error),wide);
  // Keep the reason for a disabled Mark or Recall above the scrolling
  // illustration and ingredients, even in a short window.
  if(error.matches('.needs-stone')&&errors.length){
    const line=em*1.12,banner=errors.length*line+em*.62;
    fill(g,x,y,w,banner,'#391f1aa6');
    errors.forEach((s,i)=>label(g,s,mid,y+em*.31+(i+.5)*line,em*.83,'#ffbea2','center',wide,'',system));
    y+=banner;h-=banner;
    errors.length=0;
  }
  const pitch=em*(narrow?2:2.18)*.85,igap=items.length?em*(narrow||compact?.4:.6):0;
  const content=side+em*.35+size*1.12+(words?em*1.68:0)+gap*2+lines.length*row+
    (cost?1.15*em:0)+igap+Math.ceil(items.length/2)*pitch+(errors.length?em*(.5+errors.length*1.08):0)+
    (quick?(short?81:107+clamp(30,.051*H,45)-35):0);
  let top=scroll(ui,detail,x,y,w,h,content+em*1.5)+Math.max(em*.75,(h-content)/2);
  emblem(g,query(detail,'.spell-emblem'),mid,top+side/2,side,em);
  top+=side+em*.35;
  label(g,read(query(detail,'h3')),mid,top+size*.56,size,'#ffe8bf','center',wide);
  top+=size*1.12;
  if(words){
    label(g,words,mid,top+em*.97,em*1.1,'#dbb675','center',wide,'italic',serif,em*.082);
    top+=em*1.68;
  }
  top+=gap;
  for(const line of lines){
    label(g,line,mid,top+row/2,.97*em,'#dee3e2','center',wide);
    top+=row;
  }
  top+=gap;
  if(cost){
    label(g,cost,mid,top+em*.58,em*.82,'#b8d9ef','center',wide,'',system,em*.016);
    top+=1.15*em;
  }
  top+=igap;
  const strip=Math.min(wide,em*25),iw=(strip-1.25*em)/2;
  for(const [i,item] of items.entries()){
    const ix=mid+(items.length===1?-iw/2:i%2?em*.625:-strip/2);
    const iy=top+pitch*Math.floor(i/2),center=iy+pitch/2;
    const art=query(item,'canvas'),size=em*1.53,missing=item.matches('.missing');
    fill(g,ix,iy,iw,1,'#98c1dc21');
    if(art)g.drawImage(art.nativeImage,ix,center-size/2,size,size);
    const tx=art?ix+size+em*.45:ix;
    label(g,read(query(item,'span')),tx,center,em*.85,missing?'#f4a488':paper,'left',ix+iw-tx-2*em);
    label(g,read(query(item,'b'))||'0',ix+iw,center,em*.8,missing?'#f4a488':gilt,'right',em*1.95,'',system);
  }
  top+=pitch*Math.ceil(items.length/2);
  if(errors.length){
    top+=em*.5;
    for(const line of errors){
      label(g,line,mid,top+em*.54,em*.83,'#f4a488','center',wide,'',system);
      top+=em*1.08;
    }
  }
  if(quick){
    const qw=Math.min(340,wide);
    quickSlots(ui,quick,mid-qw/2,top+13,qw,y,y+h,short);
  }
  g.restore();
}
function footer(ui,x,y,w,h,em,space,narrow){
  const {g,dialog:d,H,W,hit}=ui;
  fill(g,x,y,w,h,'#040a108a');fill(g,x,y,w,1,'#b6915357');
  const center=y+h/2,height=Math.min(h-4,clamp(32,H*.061,52)),keys=W>780;
  const cast=query(d,'[data-action=cast]'),mark=query(d,'[data-action=mark]');
  const castW=Math.min(w*.4,8.35*em),markW=Math.min(w*.48,(keys?11:9.25)*em);
  const castX=narrow?x+(w+markW-castW)/2:x+w-space-castW,markX=castX-markW;
  if(!narrow){
    // The controls retain their configured key labels. Fit the help strip
    // to the space left by the two buttons at medium window widths.
    const left=x+space,max=markX-left,fs=em*.84;
    let at=0;
    g.save();g.translate(left,center);
    g.scale(Math.min(1,max/(35*fs)),1);
    for(const entry of all(d,'.spell-help span')){
      for(const k of all(entry,'kbd'))at+=key(g,read(k),at,0,fs*.82)+4;
      const name=entry.lastChild.textContent.trim();
      label(g,name,at,0,fs,pale,'left');
      at+=g.measureText(name).width+fs*1.3;
    }
    g.restore();
  }
  const top=center-height/2;
  hit(mark,markX,top,markW,height);
  hit(cast,castX,top,castW,height);
  const buttonColor=over(ui,mark)?'white':gold;
  const tx=markX+1.94*em;
  bookmark(g,markX+em*.68,center-em*.5,em*.78,selected(mark));
  label(g,read(query(mark,'span')),tx,center,em,buttonColor,'left',markW-(keys?4.5:2.4)*em);
  if(keys)key(g,read(query(mark,'kbd')),castX-em*2.28,center,em*.82);
  g.save();
  if(cast.disabled)g.globalAlpha=.47;
  const a=cast.disabled?'#d6d4cf':over(ui,cast)?'#ffe3af':'#f0d39b';
  const b=cast.disabled?'#9b958d':over(ui,cast)?'#dca75e':'#c99754';
  fill(g,castX,top,castW,height,shade(g,castX,top,0,height,[0,a],[1,b]));
  frame(g,castX,top,castW,height,'#ffe2ab');
  frame(g,castX+2,top+2,castW-4,height-4,'#77502975');
  label(g,cast.firstChild.textContent.trim(),castX+castW*(keys?.29:.5),center,em,'#19150e','center',castW*.62,'',serif,em*.05);
  if(keys)key(g,read(query(cast,'kbd')),castX+castW*.53,center,em*.82,'#44331e',true);
  g.restore();
}
function grimoire(ui){
  const {g,W,H,dialog:d,hit}=ui,narrow=W<=640,compact=H<=660&&!narrow;
  let w=narrow?W*.96:compact?Math.min(W*.97,H*1.51):Math.min(.94*W,1.24*H,1120);
  let h=narrow?Math.min(H*.95,860):compact?H*.96:Math.min(H*.92,828);
  const em=narrow?14:clamp(14,.0212*H,19),space=clamp(12,.022*Math.min(W,H),26);
  let x=(W-w)/2,y=(H-h)/2;
  hit(d,x,y,w,h);
  g.save();g.shadowBlur=48;g.shadowColor='#000a';g.shadowOffsetY=14;
  fill(g,x-3,y-3,w+6,h+6,'#cc9d64');
  g.restore();
  fill(g,x-2,y-2,w+4,h+4,'#160d09');
  fill(g,x,y,w,h,shade(g,x,y,w,h*.6,[0,'#372a20'],[.45,'#594332'],[.52,'#302216'],[1,'#785334']));
  frame(g,x,y,w,h,'#af8952');frame(g,x+5,y+5,w-10,h-10,'#f9daa76b');
  const inset=narrow||compact?7:10;
  x+=inset;y+=inset;w-=inset*2;h-=inset*2;
  hit(query(d,'.binding'),x,y,w,h);
  const wood=ui.art?.wood;
  if(wood){
    const scale=Math.max(w/wood.width,h/wood.height);
    g.drawImage(wood,0,0,w/scale,h/scale,x,y,w,h);
  }
  fill(g,x,y,w,h,shade(g,x,y,w,h*.58,[0,'#162b38db'],[.49,'#0a1220e8'],[.9,'#101c2de6']));
  frame(g,x,y,w,h,gilt);
  x++;y++;w-=2;h-=2;
  const top=narrow?52:h*.10,tabs=narrow?40:h*.08,bottom=narrow?54:h*.11;
  const start=y+top+tabs,depth=h-top-tabs-bottom;
  header(ui,x,y,w,top,em,narrow?em*.52:space,narrow);
  circles(ui,x,y+top,w,tabs,em,narrow);
  if(!narrow){
    fill(g,x,start,w,depth,shade(g,x,start,w,0,[0,'#07101a80'],[.36,'#07101a00'],[.437,'#04080f85'],
      [.44,'#91704370'],[.4425,'#020810b0'],[.52,'#02081000']));
  }
  const first=narrow?w:w*.44,rows=narrow?Math.max(104,depth*.36):depth;
  spellList(ui,x,start,first,rows,em,space,narrow,compact);
  spellDetail(ui,narrow?x:x+first,narrow?start+rows:start,narrow?w:w-first,narrow?depth-rows:depth,em,space,narrow,compact);
  footer(ui,x,y+h-bottom,w,bottom,em,space,narrow);
}
