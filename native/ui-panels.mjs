// Keep Exult's canvas, sign text and number prompt controls live. Only the
// presentation of these layers changes, in the same pixels as panels.css.
const gold='#ebc783',ivory='#fff2d4',line='#bb9455';
const system='"Segoe UI", sans-serif',serif='Georgia, serif';
const {min,max}=Math;
const clamp=(min,v,max)=>Math.min(max,Math.max(min,v));
const read=el=>el&&!el.hidden?el.textContent.trim():'';
const $=id=>document.getElementById(id);

function box(g,x,y,w,h,fill,stroke){
  if(fill){g.fillStyle=fill;g.fillRect(x,y,w,h);}
  if(stroke){g.strokeStyle=stroke;g.strokeRect(x+.5,y+.5,w-1,h-1);}
}
function gradient(g,x,y,dx,dy,from,to){
  const fill=g.createLinearGradient(x,y,x+dx,y+dy);
  fill.addColorStop(0,from);fill.addColorStop(1,to);
  return fill;
}
function backdrop(g,W,H,from,to){
  g.save();g.scale(W,H);
  const fill=g.createRadialGradient(.5,.5,0,.5,.5,Math.SQRT1_2);
  fill.addColorStop(0,from);fill.addColorStop(1,to);
  g.fillStyle=fill;g.fillRect(0,0,1,1);g.restore();
}
function width(g,text,size,family=serif,space=0){
  g.font=size+'px '+family;
  return g.measureText(text).width+space*text.length;
}
function label(g,text,x,y,size,color,limit,family=serif,space=0,align='center'){
  if(!text||limit<=0)return;
  g.font=size+'px '+family;
  g.fillStyle=color;g.textAlign=align;g.letterSpacing=space+'px';
  g.fillText(text,x,y,limit);
  g.letterSpacing='0px';
}

// Match text-wrap:balance on short inscriptions, without collapsing the
// deliberate line breaks and empty lines in a memorial.
function wrap(g,text,size,limit,space=0,balance=false,family=serif){
  const words=text.split(/\s+/);
  function fit(maxWidth){
    const result=[];
    let row='';
    for(const word of words){
      const value=row?row+' '+word:word;
      if(row&&width(g,value,size,family,space)>maxWidth){
        result.push(row);row=word;
      }else row=value;
    }
    result.push(row);
    return result;
  }
  let rows=fit(limit);
  if(balance&&rows.length>1){
    let lo=0,hi=limit;
    for(let i=0;i<8;i++){
      const mid=(lo+hi)/2,trial=fit(mid);
      if(trial.length>rows.length)lo=mid;
      else {hi=mid;rows=trial;}
    }
  }
  return rows;
}
function chip(g,key,x,cy,size=13,bright=false){
  const w=width(g,key,size,system)+14,h=size*1.3+6;
  box(g,x,cy-h/2,w,h,'#081112ab',bright?'#daba7e77':'#ffffff77');
  label(g,key,x+w/2,cy,size,bright?gold:'#fffdf0',w-6,system);
}
function action(ui,el,size,style,keySize=13){
  const {g,hit,input}=ui;
  const hover=!el.disabled&&(input?.isOver(el)||document.activeElement===el);
  const key=read(el.querySelector('kbd')),name=read(el).slice(key.length).trim();
  const keyW=key?width(g,key,keySize,system)+14:0;
  const gap=key?10:0;
  const w=keyW+gap+width(g,name,size);
  function draw(x,y,bw,h){
    g.save();
    if(el.disabled)g.globalAlpha*=.45;
    if(style==='panel'){
      g.shadowColor='#06090a66';g.shadowBlur=18;g.shadowOffsetY=6;
      box(g,x,y,bw,h,hover?'#263837':gradient(g,x,y,0,h,'#1b2c2eef','#0a1418f5'),hover?gold:'#c8a66396');
    }else if(style==='sign'){
      g.shadowColor='#0005';g.shadowBlur=12;g.shadowOffsetY=4;
      box(g,x,y,bw,h,'#0a1519f0',hover?gold:line);
    }else if(style==='trade')box(g,x,y,bw,h,'#12292a',hover||el.type==='submit'?gold:'#caab7266');
    g.shadowColor='transparent';
    const begin=x+max(2,(bw-w)/2),cy=y+h/2;
    if(key)chip(g,key,begin,cy-1,keySize,style==='panel');
    const color=hover?'white':style==='trade'&&el.type==='submit'?gold:ivory;
    label(g,name,begin+keyW+gap,cy,size,color,x+bw-begin-keyW-gap-2,serif,0,'left');
    hit(el,x,y,bw,h);g.restore();
  }
  return {w,draw};
}

function original(ui){
  const {g,W,H,hit}=ui;
  const layer=$('native'),canvas=$('canvas'),ending=layer.classList.contains('ending');
  g.imageSmoothingEnabled=false;
  if(layer.classList.contains('panelMode')&&!ending){
    backdrop(g,W,H,'#07101442','#040b11a8');
    const cy=(H-70)/2,px=key=>parseFloat(layer.style.getPropertyValue('--'+key));
    let height=0;
    if(layer.classList.contains('panelArt')){
      const w=px('crop-width'),h=height=px('crop-height'),left=(W-w)/2,top=cy-h/2;
      const x=W/2+px('canvas-left'),y=cy+px('canvas-top');
      const cw=px('canvas-width'),ch=px('canvas-height');
      g.save();g.shadowColor='#0009';g.shadowBlur=65;g.shadowOffsetY=18;
      box(g,left-11,top-11,w+22,h+22,'#101718');
      g.restore();
      box(g,left-8,top-8,w+16,h+16,'#0c171b','#cba969');
      box(g,left-1,top-1,w+2,h+2,null,'#cda76677');
      g.save();g.beginPath();g.rect(left,top,w,h);g.clip();
      g.drawImage(canvas.nativeImage,x,y,cw,ch);g.restore();
      // Forward events in the full SDL canvas coordinate system. A click
      // outside the visible crop must never activate a hidden object.
      hit(canvas,x,y,cw,ch,top,top+h,left,left+w);
    }
    const actions=[...layer.querySelectorAll('.panelActions button')].filter(el=>!el.hidden);
    const size=clamp(14,.013*W,18),gap=clamp(10,.02*W,22),pad=clamp(9,W*.014,22);
    const buttons=actions.map(el=>action(ui,el,size,'panel'));
    const span=buttons.reduce((total,b)=>total+b.w+2*pad+2+gap,-gap);
    let x=(W-min(W-12,span))/2;
    for(const b of buttons){
      const w=(b.w+2*pad+2)*min(1,(W-12-gap)/(span-gap));
      b.draw(x,cy+height/2+28,w,42);
      x+=w+gap;
    }
    return;
  }
  box(g,0,0,W,H,ending?'black':'#060b11bb');
  const w=ending?min(W,H*1.6):min(.96*W,H*1.38,1280);
  const h=w*.625,x=(W-w)/2;
  const margin=H<=570?10:22;
  const y=(H-h-(ending?0:H<=570?42:margin+24))/2;
  if(!ending)box(g,x-5,y-5,w+10,h+10,null,line);
  g.drawImage(canvas.nativeImage,x,y,w,h);
  hit(canvas,x,y,w,h);
  if(ending)return;
  const hint=read($('nativeHint')),back=$('back3d');
  const button=back&&!back.hidden?action(ui,back,15,'plain'):null;
  const extra=button?button.w+29:0;
  const textW=min(width(g,hint,15),W-extra-24);
  const cy=min(H-15,y+h+margin+12),left=(W-textW-extra)/2;
  label(g,hint,left,cy,15,ivory,textW,serif,0,'left');
  button?.draw(left+textW+17,cy-13,extra-17,26);
}

function inscription(ui){
  const {g,W,H,dialog:d,hit}=ui;
  const article=d.querySelector('article'),material=article.className;
  const stone=material==='stone',oak=material==='oak';
  const texture=(ui.art??window.panelArt)?.[material];
  const rim=stone?'#9a9990':oak?'#925b35':'#d2a764';
  const ink=stone?'#ebeadf':oak?'#fff0cd':'#ffe6ab';
  const pad=clamp(24,H*.05,56),width=min(.94*W,608)-32;
  const content=width-6-2*clamp(31,.06*W,65);
  const size=clamp(21,min(.047*W,.05*H),36),space=.035*size;
  const lines=[...article.querySelectorAll('p')].flatMap(el=>wrap(g,read(el),size,content,space,true));
  const rowHeight=s=>(s?1.36:.8)*size;
  const height=lines.reduce((sum,s)=>sum+rowHeight(s),6+2*pad);
  const total=height+24+42+5+32,excess=max(0,total-H);
  const top=(H-min(total,H))/2+16-min(excess,ui.scrollY||0);
  const left=(W-width)/2,right=left+width,bottom=top+height;
  hit(d,left-16,top-16,width+32,total);
  backdrop(g,W,H,'#08111445','#03080bc9');
  g.save();g.shadowColor='#0009';g.shadowBlur=26;g.shadowOffsetY=13;
  box(g,left-1,top-1,width+2,height+2,'#1d1510');g.restore();
  g.save();g.beginPath();g.rect(left,top,width,height);g.clip();
  if(texture){
    const zoom=max(width/texture.width,height/texture.height);
    const w=texture.width*zoom,h=texture.height*zoom;
    g.drawImage(texture,left+(width-w)/2,top+(height-h)/2,w,h);
  }else box(g,left,top,width,height,stone?'#908978':oak?'#65422a':'#524837');
  if(stone)g.globalCompositeOperation='multiply';
  if(oak)g.globalCompositeOperation='soft-light';
  const fill=g.createLinearGradient(left,top,right,top+width*.49);
  for(const [at,color] of [[.02,'#1d2527ed'],[.29,'#374444eb'],[.65,'#182429ec'],[1,'#303935d9']])fill.addColorStop(at,color);
  box(g,left,top,width,height,fill);
  g.globalCompositeOperation='source-over';
  // Inset burnish and the two highlights of the ridged metal border.
  for(const [x,y,dx,dy] of [[left,top,20,0],[right,top,-20,0],[left,top,0,20],[left,bottom,0,-20]]){
    const shadow=gradient(g,x,y,dx,dy,'#090909aa','#09090900');
    box(g,x+min(0,dx),y+min(0,dy),Math.abs(dx)||width,Math.abs(dy)||height,shadow);
  }
  g.restore();
  for(let i=0;i<3;i++)box(g,left+i,top+i,width-2*i,height-2*i,null,i===1?'#382e27':rim);
  for(const y of [top+18,bottom-19])box(g,left+29,y,width-58,1,rim+'a6');
  if(!stone){
    for(const x of [left+19,right-19])for(const y of [top+19,bottom-19]){
      const bolt=g.createRadialGradient(x,y,0,x,y,5);
      for(const [at,color] of [[0,'#ffe7a5'],[.6,'#836033'],[.8,'#342c24'],[1,'#342c2400']])bolt.addColorStop(at,color);
      box(g,x-5,y-5,10,10,bolt);
    }
  }
  g.save();g.shadowColor='#000';g.shadowOffsetY=2;g.shadowBlur=2;
  let y=top+pad+3;
  for(const s of lines){
    label(g,s,W/2,y+rowHeight(s)/2,size,ink,content,serif,space);
    y+=rowHeight(s);
  }
  g.restore();
  hit(article,left,top,width,height);
  const next=action(ui,d.querySelector('button'),16,'sign');
  next.draw((W-next.w-38)/2,bottom+24,next.w+38,42);
  return excess;
}


function numberPrompt(ui){
  const {dialog:d,g,W,H,hit}=ui;
  const [less,more,cancel,submit]=d.querySelectorAll('button');
  const input=d.querySelector('input'),small=d.querySelector('small');
  const w=min(.93*W,540),pad=clamp(18,.04*W,36),inner=w-2*(pad+1);
  const question=clamp(18,.02*W,23),note=clamp(13,.0104*W,17);
  const lines=wrap(g,read(d.querySelector('label')),question,inner);
  const summary=read(d.querySelector('output'));
  const details=summary?summary.split('\n').flatMap(s=>wrap(g,s,note,inner,0,false,system)):[];
  const content=lines.length*1.35*question+16+42+7+19+16+42+(summary?details.length*note*1.55+16:0);
  const h=2*pad+2+24+content,left=(W-w)/2;
  const excess=max(0,h-H+18);
  const top=(H-h+excess)/2-min(excess,ui.scrollY||0);
  const cx=W/2;
  box(g,0,0,W,H,'#030c12af');
  box(g,left,top,w,h,gradient(g,left,top,w*.84,h,'#16272bf7','#081013fa'),line);
  box(g,left+5,top+5,w-10,h-10,null,'#a788547a');
  hit(d,left,top,w,h);
  let y=top+pad+25;
  for(const text of lines){
    label(g,text,cx,y+question*.675,question,ivory,inner);y+=question*1.35;
  }
  y+=16;
  const iw=min(154,inner-108);
  action(ui,less,22,'trade').draw(cx-iw/2-54,y,42,42);
  action(ui,more,22,'trade').draw(cx+iw/2+12,y,42,42);
  box(g,cx-iw/2,y,iw,42,'#081318',document.activeElement===input?line:'#caab7266');
  if(document.activeElement===input&&input.nativeSelected&&input.value){
    const selected=min(iw-8,width(g,input.value,22)+4);
    box(g,cx-selected/2,y+7,selected,28,'#4a6264');
  }
  label(g,input.value,cx,y+21,22,ivory,iw-10);
  hit(input,cx-iw/2,y,iw,42);
  y+=49;
  label(g,read(small),cx,y+9.5,14,gold,inner,system);
  y+=35;
  for(const text of details){
    label(g,text,cx,y+note*.775,note,gold,inner,system);y+=note*1.55;
  }
  if(summary)y+=16;
  const no=action(ui,cancel,16,'trade',12),yes=action(ui,submit,16,'trade',12);
  const scale=min(1,(inner-12)/(no.w+yes.w+52));
  const nx=(no.w+26)*scale,yx=(yes.w+26)*scale;
  const start=(W-nx-yx-12)/2;
  no.draw(start,y,nx,42);yes.draw(start+nx+12,y,yx,42);
  return excess;
}

// Localized signs and compass directions are siblings of the key labels.
// Preserve each row's hierarchy rather than flattening target.textContent.
export function paintReadingSign({g,W,H,target}){
  g.save();g.textBaseline='middle';g.lineWidth=1;
  const size=clamp(20,W*.02,30),short=H<=530,px=short?18:29,py=short?10:13;
  const maxWidth=.92*W-px*2-2,cx=W/2;
  const title=read(target.querySelector('div')).toUpperCase();
  const rows=[...target.querySelectorAll('p')].flatMap(el=>{
    const name=read(el.querySelector('span')),indent=name?58.5:0;
    return wrap(g,read(el).slice(name.length).trim(),size,maxWidth-indent)
      .map((text,i)=>({name:i?'':name,text,indent,w:indent+width(g,text,size)}));
  });
  const message=read(target.querySelector('small'));
  const notes=message?wrap(g,message,14,min(maxWidth,434),0,false,system):[];
  const runs=[...target.childNodes].filter(el=>el.nodeName==='KBD'||el.nodeType===3).map(el=>{
    const key=el.nodeName==='KBD',text=key?read(el):el.textContent.replace(/\s+/g,' ');
    return {key,text,w:key?width(g,text,13,system)+14:width(g,text,14)};
  });
  const keys=runs.reduce((sum,item)=>sum+item.w,0);
  const inner=min(maxWidth,max(width(g,title,12,serif,2.16),keys,...rows.map(row=>row.w),...notes.map(s=>width(g,s,14,system))));
  const w=inner+px*2+2,rowH=1.25*size;
  const h=py*2+2+14+rows.length*(rowH+.35*size)+.64*size+(notes.length?notes.length*19.6+10:0)+18;
  const left=cx-w/2,top=max(4,min(short?.49*H:min(.64*H,.93*H-169),H-h-4));
  g.shadowBlur=26;g.shadowColor='#06080566';g.shadowOffsetY=6;
  box(g,left,top,w,h,gradient(g,left,top,w*.7,h,'#18282af2','#090f13ed'),'#bc945c');
  g.shadowColor='transparent';
  box(g,left+4,top+4,w-8,h-8,null,'#cda46255');
  g.shadowBlur=4;g.shadowColor='#000';g.shadowOffsetY=2;
  let y=top+py+1;
  label(g,title,cx,y+7,12,gold,inner,serif,2.16);
  y+=14;
  for(const {name,text,indent} of rows){
    y+=.35*size;
    if(name)label(g,name,cx-inner/2,y+rowH/2,13,gold,46,system,0,'left');
    label(g,text,indent?cx-inner/2+indent:cx,y+rowH/2,size,ivory,inner-indent,serif,0,indent?'left':'center');
    y+=rowH;
  }
  y+=size*.64;
  for(const text of notes){
    label(g,text,cx,y+9.8,14,'#e7d9be',inner,system);y+=19.6;
  }
  if(notes.length)y+=10;
  let x=cx-keys/2;
  for(const entry of runs){
    if(entry.key)chip(g,entry.text,x,y+7);
    else label(g,entry.text,x,y+9,14,ivory,entry.w+1,serif,0,'left');
    x+=entry.w;
  }
  g.restore();
}

export function paintPanels(ui){
  const {g,dialog}=ui;
  g.save();g.textBaseline='middle';g.lineWidth=1;
  try{
    if(dialog?.id==='inscription')return inscription(ui);
    if(dialog?.matches('.number-prompt'))return numberPrompt(ui);
    original(ui);
    return 0;
  }finally{g.restore();}
}
