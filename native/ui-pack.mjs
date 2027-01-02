// The game's original inventory, fitting room, inspector, loot and plaque
// controls own all behavior. Use the same viewport breakpoints and grid
// tracks as their stylesheets for painting, hit tests and the portrait lens.
import {createCanvas} from '@napi-rs/canvas';
import {drawSpellGlyph} from './ui-books.mjs';

const ivory='#fff2d4',gold='#ebc783',muted='#bec7be',line='#bb9455',rule='#cfb47a45';
const warning='#ffa18e',system='"Segoe UI", sans-serif',serif='Georgia, serif';
const find=(el,selector)=>el.querySelector(selector);
const all=(el,selector)=>[...el.querySelectorAll(selector)];
const read=el=>el&&!el.hidden?el.textContent.trim():'';
const pressed=el=>el.getAttribute('aria-pressed')==='true';
const clamp=(min,v,max)=>Math.min(max,Math.max(min,v));
const rect=(x,y,width,height)=>({x,y,width,height});
const center=(W,H,w,h)=>rect((W-w)/2,(H-h)/2,w,h);
const {min,max}=Math;

function sizes(W,H,dialog){
  const compact=W<=1040||H<=600,mobile=W<=760;
  const fit=W>=1040&&H>=640&&dialog.classList.contains('with-fitting');
  const gap=compact?clamp(12,W*.018,17):clamp(12,min(W*.0165,H*.025),20);
  const text=clamp(12,W*.0116,15),small=clamp(11,W*.01,13);
  const slot=fit?clamp(41,W*.0365,49):clamp(40,W*.0375,49);
  const h2=W<=550?18:clamp(23,min(W*.025,H*.04),31),h3=clamp(18,min(W*.0185,H*.03),24);
  const meter=clamp(4,H*.0065,7),bar=small*1.8+meter;
  const head=gap*1.8+max(text*1.35+12,h2*1.1,bar)+1;
  const foot=gap*1.4+small*1.35+1;
  return {W,H,compact,mobile,fit,gap,text,small,slot,h2,h3,meter,bar,head,foot};
}

function layout(m){
  const {W,H,fit,mobile,compact,gap,text,small,head,foot,h3,bar}=m;
  const w=fit?min(.96*W,1198):min(W-12,compact?.97*W:.94*W,990);
  const h=fit?min(.94*H,715):min(H-12,compact?.96*H:.92*H,mobile?760:595);
  const panel=center(W,H,w,h);
  const x=panel.x+1+gap,y=panel.y+1+head+gap,width=w-2-2*gap;
  const bottom=panel.y+h-1-foot-gap;
  const first=fit?.39*width:compact?.28*width:.27*width;
  const last=fit?max(.19*width,211):mobile?(W<=550?.47:.5)*width:(compact?.26:.23)*width;
  const info=x+width-last,bag=mobile?x:x+first+gap;
  const profile=mobile?(width-gap)/3:first-gap-1;
  const title=max(1.2*h3,fit?26:23),vitalY=title+(fit?.62*text:.65*gap);
  const stats=1+small*(fit?4.03:4.8)+(fit?0:2*clamp(5,H*.012,13));
  const step=clamp(38,H*.061,49),count=W<=550?6:9;
  const gearW=mobile?2*profile:min(profile,.4*H);
  const gearPitch=(gearW+4)/(mobile?count:5);
  const gearH=(mobile?Math.ceil(17/count):4)*gearPitch-4;
  const end=mobile?bottom-gap*2-1-max(gearH,title+bar*2+gap+10):bottom;
  const gearTop=fit?y+vitalY+bar+text*.75:mobile?end+gap*2+1:y+vitalY+bar+gap+1.4*small+4;
  const dx=(profile-2*step-4)/5,dy=(bottom-stats-.85*text-gearTop+4)/7;
  return {panel,x,y,width,bottom,end,profile,first,info,bag,carry:info-gap-bag,detail:last-gap-1,
    title,vitalY,stats,step,gearTop,gearPitch,gearH,gearW,dx,dy,count};
}

function fullLayout(m){
  const {W,H,gap,text,h3,small}=m;
  const panel=center(W,H,min(630,.95*W),min(920,.95*H));
  const head=max(1.2*h3,text*1.35+12,30)+text*.6+1;
  const foot=31+text*.7+1,tools=31+small*1.2;
  const canvas=rect(panel.x+gap+1,panel.y+gap+1+head,panel.width-2*gap-2,
    max(1,panel.height-2*gap-2-head-foot-tools));
  return {panel,canvas,tools,head,foot};
}

// fitting.js reads clientWidth/clientHeight before the first frame. The
// compact view hides this canvas and opens the full viewer on V or T.
export function packBounds(canvas,W,H){
  const dialog=canvas.closest('dialog');
  if(!dialog)return rect(0,0,0,0);
  const m=sizes(W,H,dialog);
  if(dialog.matches('.fit-full'))return fullLayout(m).canvas;
  if(!m.fit)return rect(0,0,0,0);
  const {x,gearTop,dx,dy,step}=layout(m);
  const trying=!find(canvas.parentElement,'.fit-try')?.hidden;
  return rect(x+step+4,gearTop,5*dx-4,6*dy-4-(trying?25:25.1));
}

function painter(ui,m){
  const {g,input}=ui;
  // Scrollable panes nest (bag contents inside details, each loot grid
  // inside the dialog). The mouse must see the same clipping as the canvas.
  const clip={top:0,bottom:m.H};
  function hit(el,x,y,w,h,low=0,high=m.H){
    ui.hit(el,x,y,w,h,max(low,clip.top),min(high,clip.bottom));
  }
  const over=el=>!el.disabled&&(input.isOver(el)||el===document.activeElement);
  function box(x,y,w,h,fill,stroke){
    if(w<=0||h<=0)return;
    const left=Math.round(x),top=Math.round(y),width=Math.round(x+w)-left,height=Math.round(y+h)-top;
    if(fill){g.fillStyle=fill;g.fillRect(left,top,width,height);}
    if(stroke){g.strokeStyle=stroke;g.strokeRect(left+.5,top+.5,width-1,height-1);}
  }
  function grad(x,y,w,h,...colors){
    const fill=g.createLinearGradient(x,y,x+w,y+h);
    for(let i=0;i<colors.length;i++)fill.addColorStop(i/(colors.length-1),colors[i]);
    return fill;
  }
  function glow(x,y,w,h,cx,cy,rx,ry,...colors){
    if(w<=0||h<=0||rx<=0||ry<=0)return;
    g.save();g.translate(cx,cy);g.scale(rx,ry);
    const fill=g.createRadialGradient(0,0,0,0,0,1);
    for(let i=0;i<colors.length;i++)fill.addColorStop(i/(colors.length-1),colors[i]);
    g.fillStyle=fill;g.fillRect((x-cx)/rx,(y-cy)/ry,w/rx,h/ry);
    g.restore();
  }
  function frame(r,background,edge=line,inner='#a788547a'){
    const {x,y,width:w,height:h}=r;
    g.save();g.shadowColor='#0009';g.shadowBlur=55;g.shadowOffsetY=16;
    box(x,y,w,h,background,edge);g.restore();
    box(x+5,y+5,w-10,h-10,null,inner);
  }
  function panel(r){
    const {x,y,width:w,height:h}=r;
    frame(r,grad(x,y,w*.7,h,'#122429fc','#081215fc'));
    glow(x,y,w,h,x+w*.85,y+h*.45,w*.54,h*.35,'#1c424348','#1c424300');
    glow(x,y,w,h,x+w*.17,y,w*.65,h*.78,'#3c554845','#3c554800');
    hit(ui.dialog,x,y,w,h);
  }
  function font(size,family=system,weight=''){
    g.font=weight+' '+size+'px '+family;
  }
  function measure(value,size,family,weight){
    font(size,family,weight);
    return g.measureText(value).width;
  }
  function label(value,x,y,size,color=ivory,maxWidth=m.W,align='left',family=system,space=0,weight=''){
    if(!value||maxWidth<=0)return;
    font(size,family,weight);
    if(space)g.letterSpacing=space+'px';
    g.textAlign=align;g.fillStyle=color;
    g.fillText(value,x,y,maxWidth);
    if(space)g.letterSpacing='0px';
  }
  function heading(value,x,y,size,color,w,align='left',space=.02){
    label(value,x,y,size,color,w,align,serif,space*size);
  }
  function lines(value,size,w,family=system){
    if(!value)return [];
    font(size,family);
    const rows=[];
    for(const block of value.split('\n')){
      let row='';
      for(const word of block.split(/\s+/)){
        const next=row?row+' '+word:word;
        if(row&&g.measureText(next).width>w){rows.push(row);row=word;}
        else row=next;
      }
      rows.push(row);
    }
    return rows;
  }
  function glyph(el,cx,cy,size,color,weight=1.45){
    const path=find(el,'svg path');
    if(!path)return;
    g.save();g.translate(cx-size/2,cy-size/2);g.scale(size/24,size/24);
    g.strokeStyle=color;g.lineWidth=weight;g.lineCap='round';g.lineJoin='round';
    g.stroke(new Path2D(path.getAttribute('d')));g.restore();
  }
  function circle(x,y,r,stroke,fill,dashed=false){
    if(r<=0)return;
    g.save();g.beginPath();g.arc(x,y,r,0,Math.PI*2);
    if(fill){g.fillStyle=fill;g.fill();}
    if(dashed)g.setLineDash([3,4]);
    g.strokeStyle=stroke;g.stroke();g.restore();
  }
  function emblem(cx,cy,r,stroke){
    circle(cx,cy,r,stroke);circle(cx,cy,r-5,stroke,null,true);
    g.save();g.translate(cx,cy);g.rotate(Math.PI*.25);
    g.strokeStyle=stroke;g.strokeRect(-r*.8,-r*.8,r*1.6,r*1.6);g.restore();
  }
  function diamond(cx,cy,r,fill){
    g.save();g.translate(cx,cy);g.rotate(Math.PI/4);
    box(-r,-r,2*r,2*r,fill);g.restore();
  }
  // Inline kbd chips and labels use separate typography.
  function keyButton(el,x,y,w,h,size,color=muted,show=true,family=system,keySize=size*.93){
    const kbd=find(el,'kbd'),key=read(kbd);
    const name=read(el).slice(key.length).trim();
    const kw=key&&show?measure(key,keySize)+14:0,gap=kw?size*.55:0;
    const tw=min(measure(name,size,family),w-kw-gap-4);
    const left=x+(w-tw-kw-gap)/2,cy=y+h/2;
    if(kw){
      const height=keySize*1.32+6;
      box(left,cy-height/2-1,kw,height,'#081112ab','#ffffff77');
      label(key,left+kw/2,cy-1,keySize,'#fffdf0',kw-4,'center');
    }
    label(name,left+kw+gap,cy,size,over(el)?'white':color,tw+1,'left',family);
    if(document.activeElement===el)box(x,y,w,h,null,gold);
    hit(el,x,y,w,h);
  }
  function button(el,x,y,w,h,color=gold,border=rule,fill=null,size=15,family=serif,space=0){
    const selected=pressed(el),hover=over(el);
    if(el.disabled){g.save();g.globalAlpha*=.8;}
    box(x,y,w,h,hover?'#dfbd7424':selected?'#eab95929':fill,hover||selected?gold:border);
    label(read(el),x+w/2,y+h/2,size,hover?'white':color,w-7,'center',family,size*space);
    if(el.disabled)g.restore();
    hit(el,x,y,w,h);
  }
  function select(el,x,y,w,h,size=m.small,color=muted,edge=rule){
    box(x,y,w,h,'#0711158c',over(el)?line:edge);
    label(read(el.options[el.selectedIndex]||el.options[0]),x+size*.8,y+h/2,size,color,w-size-18);
    g.save();g.strokeStyle=color;g.lineWidth=1.7;g.translate(x+w-8,y+h/2);
    g.beginPath();g.moveTo(-4,-2);g.lineTo(0,2);g.lineTo(4,-2);g.stroke();g.restore();
    hit(el,x,y,w,h);
  }
  function search(el,x,y,w,h){
    const size=m.small,focus=el===document.activeElement,name=el.value;
    box(x,y,w,h,'#0711158c',focus?line:rule);
    const icon=find(el.parentElement,'svg');
    if(icon)glyph(el.parentElement,x+1.25*size,y+h/2,size*1.25,muted);
    const start=x+(icon?2.28:.65)*size,end=x+w-size*.55;
    g.save();g.beginPath();g.rect(start,y,end-start,h);g.clip();
    const cursor=measure(name.slice(0,el.selectionEnd),size),left=start-max(0,cursor-(end-start-2));
    if(focus){
      const a=measure(name.slice(0,el.selectionStart),size);
      box(left+a,y+7,max(1.3,cursor-a),h-14,a===cursor?gold:'#4a6264');
    }
    label(name||el.placeholder,left,y+h/2,size,name?ivory:'#a1aba5');
    g.restore();hit(el,x,y,w,h);
  }
  return {...ui,...m,clip,hit,box,grad,glow,frame,panel,label,measure,heading,lines,glyph,circle,emblem,diamond,over,keyButton,button,select,search};
}


function meter(p,el,x,y,w,color){
  const {label,small,box,bar,meter}=p;
  const [caption,value]=el.children,cy=y+small*.675;
  const compact=p.mobile&&el.classList.contains('inv-mass');
  if(!compact)label(read(caption),x,cy,small,muted,w*.46);
  label(read(value),x+w,cy,small,el.classList.contains('inv-over')?warning:ivory,compact?w:w*.54,'right');
  box(x-1,y+bar-meter-1,w+2,meter+2,'#050d11','#dbc17b32');
  const fraction=clamp(0,parseFloat(el.style.getPropertyValue('--value'))/100||0,1);
  if(fraction)box(x,y+bar-meter,w*fraction,meter,color);
}
function heading(p,panel){
  const {dialog:d,h2,head,gap,text,keyButton,heading,box,glyph,bar,compact,mobile}=p;
  const left=panel.x+gap+1,right=panel.x+panel.width-gap-1,cy=panel.y+1+(head-1)/2;
  const name=find(d,'.inv-heading h2'),icon=!mobile&&find(name,'svg');
  if(icon)glyph(name,left+3+h2/2,cy,h2,gold,1.1);
  heading(read(name),left+3+(icon?1.4*h2:0),cy,h2,ivory,(right-left)*.49,'left',.045);
  const close=find(d,'.inv-heading .inv-close'),closeW=p.W<=550?53:text*5.9;
  keyButton(close,right-closeW-3,cy-16,closeW,32,text,muted,p.W>550);
  const mass=find(d,'.inv-mass');
  if(mass){
    const w=(right-left)*(compact?.32:.29);
    meter(p,mass,right-closeW-gap-7-w,cy-bar/2,w,mass.classList.contains('inv-over')?warning:gold);
  }
  box(left,panel.y+head,right-left,1,rule);
}

function stage(p,el,r,full=false){
  const {g,glow,emblem,hit,small,box,label,button,measure}=p;
  const {x,y,width:w,height:h}=r,cx=x+w/2;
  const tryOn=find(el,'.fit-try'),canvas=find(el,'canvas');
  const extra=full?31+1.2*small:25,depth=h+extra;
  hit(el,x,y,w,depth);
  g.save();g.beginPath();g.rect(x,y,w,depth);g.clip();
  if(el.matches('.trying'))glow(x,y,w,depth,cx,y+.48*depth,w*.52,depth*.53,'#93744377','#67522730','#67522700');
  else{
    glow(x,y,w,depth,cx,y+.49*depth,w*.51,depth*.52,'#52736b70','#213e3c36','#213e3c00');
    glow(x,y,w,depth,cx,y+depth-40,w*.44,depth*.08,'#73847255','#73847200');
  }
  emblem(cx,y+depth/2,min(w,depth)*.35,'#d9b36a28');
  if(canvas.nativeImage)g.drawImage(canvas.nativeImage,x,y,w,h);
  if(document.activeElement===canvas)box(x,y,w,h,null,rule);
  hit(canvas,x,y,w,h);
  const [left,,right]=all(el,'.fit-tools button'),hint=read(find(el,'.fit-tools span'));
  const turned=full?40:31,cy=y+h+extra/2,th=full?31:25;
  const inner=min(w-2*turned-small,tryOn.hidden?measure(hint,small):measure(read(tryOn),15,serif)+26);
  button(left,cx-inner/2-small/2-turned,cy-th/2,turned,th,gold,null,null,21);
  button(right,cx+inner/2+small/2,cy-th/2,turned,th,gold,null,null,21);
  if(tryOn.hidden)label(hint,cx,cy,small,muted,inner+1,'center');
  else button(tryOn,cx-inner/2,cy-th/2,inner,th,gold,rule,'#eab95913');
  g.restore();
}

function picture(p,el,cx,cy,w,h){
  const {g,label}=p;
  const image=find(el,'canvas');
  if(image){
    const model=image.matches('.inv-model');
    const factor=min(w/image.width,h/image.height);
    const iw=image.width*factor,ih=image.height*factor;
    g.save();
    if(el.matches('.spent')){g.globalAlpha*=.48;g.filter='grayscale(100%)';}
    g.shadowColor='#000a';g.shadowOffsetX=1;g.shadowOffsetY=3;g.shadowBlur=2;
    g.imageSmoothingEnabled=model;
    g.drawImage(image.nativeImage,cx-iw/2,cy-ih/2,iw,ih);
    g.restore();
  }else if(el.matches('.quick-cell')&&find(el,'i svg')){
    const size=min(w,h);
    drawSpellGlyph(g,find(el,'i svg'),cx-size/2,cy-size/2,size);
  }else if(el.matches('.inv-vacant'))
    p.glyph(el,cx,cy,min(w,h),'#89a59b80');
  else label(read(find(el,'.inv-missing,i')),cx,cy,17,ivory,w,'center',serif);
}

function tile(p,el,x,y,w,low=0,high=p.H,gear=false,loot=null){
  const {g,box,label,measure,hit,glow,over}=p;
  hit(el,x,y,w,w,low,high);
  if(y+w<=low||y>=high)return;
  const selected=pressed(el),hover=over(el),reserved=el.matches('.inv-reserved');
  const empty=el.matches('.inv-vacant'),cx=x+w/2,cy=y+w/2;
  const owned=el.matches('.owned'),replaced=el.matches('.inv-replaced');
  if(reserved){g.save();g.globalAlpha*=.58;}
  const edge=loot?(selected||hover?loot.accent:loot.tile):selected?gold:empty?'#95a49444':hover?line:'#c7ad745e';
  const fill=loot?(selected||hover?loot.glow:loot.bg):selected?'#1c211c':hover?'#344339':empty?'#06111359':'#091418b0';
  box(x,y,w,w,fill,owned?'#ca7860':replaced?'#9dd0ca':edge);
  if(!empty){
    const tint=loot?loot.tint:selected?'#79633c8c':'#49625665';
    glow(x+1,y+1,w-2,w-2,cx,y+w*(loot?.25:.4),w*.59,w*.66,tint,tint.slice(0,7)+'00');
  }
  if(selected||replaced){
    const rim=replaced?'#6ba49e55':loot?.glow||'#d3aa5733';
    for(const i of [1,2])box(x+i,y+i,w-2*i,w-2*i,null,rim);
  }
  if(el.matches('.inv-target'))box(x-1,y-1,w+2,w+2,null,gold);
  const size=(w-2)*(empty?.55:gear?.68:.82);
  picture(p,el,cx,cy,size,size);
  if(reserved){
    g.strokeStyle='#bca97e88';g.beginPath();g.moveTo(x,y+w);g.lineTo(x+w,y);g.stroke();
    g.restore();
  }
  const quantity=read(find(el,'.inv-qty'));
  if(quantity){
    const width=measure(quantity,11)+5;
    box(x+w-width-1,y+1,width,14,'#061114eb');
    label(quantity,x+w-3,y+8,11,'#ffdf9b',width,'right');
  }
  if(selected&&p.dialog.matches('.inv-multiple')){
    box(x+1,y+1,13,13,gold);label('✓',x+7.5,y+7,11,'#0a1316',12,'center',system,0,'bold');
  }
  if(owned)label('!',x+4,y+w-10,15,'#ffac98',12,'left',system,0,'bold');
}

function scroll(p,el,x,y,w,h,depth,paint){
  const {g,hit,box,clip}=p;
  const limit=el.nativeScrollMax=max(0,depth-h);
  el.nativeScale=1;el.dataset.nativeScroll='';
  const offset=clamp(0,el.scrollTop,limit);
  if(offset!==el.scrollTop)el.scrollTop=offset;
  hit(el,x,y,w,h);
  const {top,bottom}=clip;
  clip.top=max(top,y);clip.bottom=min(bottom,y+h);
  g.save();g.beginPath();g.rect(x,y,w,h);g.clip();
  paint(y-offset);
  g.restore();
  clip.top=top;clip.bottom=bottom;
  const size=el.nativeThumb=limit?min(h*.75,max(18,h*h/depth)):0;
  if(size){
    box(x+w-5,y,5,h,'#081315');
    box(x+w-5,y+offset*(h-size)/limit,5,size,'#9b865d');
  }
}

function grid(p,el,x,y,w,h,loot=null,centered=false){
  const {slot,label,text}=p;
  const items=all(el,'.inv-slot'),pitch=slot+4;
  const count=width=>max(1,Math.floor((width+4)/pitch));
  const height=n=>Math.ceil(items.length/n)*pitch-4;
  const cols=height(count(w))>h?count(w-6):count(w);
  const start=x+(centered?(w+4-cols*pitch)/2:0);
  if(loot&&el.nativeColumns!==cols){
    el.nativeColumns=cols;
    el.style.gridTemplateColumns=Array(cols).fill(slot+'px').join(' ');
  }
  if(el.lastFocus!==document.activeElement){
    el.lastFocus=document.activeElement;
    const index=items.indexOf(document.activeElement);
    if(index>=0){
      const top=pitch*Math.floor(index/cols);
      el.scrollTop=clamp(max(0,top+slot-h),el.scrollTop,top);
    }
  }
  scroll(p,el,x,y,w,h,height(cols),top=>{
    if(!items.length){
      p.box(x,top,w,min(h,4.4*text),'#07111555');
      label(read(find(el,'.inv-empty')),x+w/2,top+min(h/2,2.2*text),text,muted,w-8,'center');
    }
    items.forEach((el,i)=>tile(p,el,start+i%cols*pitch,top+pitch*Math.floor(i/cols),slot,y,y+h,false,loot));
  });
}

function profile(p,r){
  const {dialog:d,box,label,heading,keyButton,measure,fit,mobile,small,gap,text,h3,compact,hit}=p;
  const {x,y,profile:w,title,gearTop,gearW,gearH,gearPitch,step,dx,dy,end,bottom,stats}=r;
  const parent=find(d,'.inv-profile'),gear=find(parent,'.inv-equipment'),open=find(parent,'.fit-open');
  const top=mobile?gearTop:y,right=x+w;
  const level=read(find(parent,'.inv-level')).toUpperCase(),rating=find(parent,'.fit-rating');
  const ow=open.hidden?0:fit?81:51,levelW=mobile&&d.matches('.with-fitting')?0:measure(level,small)+level.length*small*.12;
  const name=read(find(parent,'h3')),value=fit?read(rating):'',rw=value?measure(value,small):0;
  const endLabel=right-(ow?ow+8:0),cy=top+title/2;
  const nameW=min(measure(name,h3,serif)+h3*.02*name.length,w-levelW-ow-rw-26);
  heading(name,x,cy,h3,ivory,max(24,nameW),'left');
  if(levelW)label(level,fit?x+nameW+h3*.15+8:endLabel-levelW,cy,small,gold,levelW,'left',system,small*.12);
  if(rw)label(value,endLabel,cy,small,rating.matches('.trying')?gold:muted,rw,'right');
  if(ow){
    box(right-ow,cy-12.5,ow,25,'#c0954315',rule);
    keyButton(open,right-ow,cy-12.5,ow,25,fit?14:13,gold,fit,serif,11);
  }
  const half=mobile?w:(w-(compact?10:gap))/2,vy=top+(mobile?title+gap/2:r.vitalY);
  meter(p,find(parent,'.inv-health'),x,vy,half,'#cb6251');
  meter(p,find(parent,'.inv-mana'),mobile?x:right-half,vy+(mobile?p.bar+10:0),half,'#5e9cc1');
  const cells=all(gear,'.inv-slot');
  if(fit){
    for(const cell of cells){
      const col=Number(cell.style.getPropertyValue('--fit-column'))-1;
      const row=Number(cell.style.getPropertyValue('--fit-row'))-1;
      const px=col===0?x:col===6?right-step:x+step+4+dx*(col-.5)-2-step/2;
      const py=gearTop+row*dy+(dy-4-step)/2;
      tile(p,cell,px,py,step,top,bottom,true);
    }
    const viewer=find(gear,'.fit-stage');
    if(viewer)stage(p,viewer,packBounds(find(viewer,'canvas'),p.W,p.H));
  }else{
    if(!mobile)label(read(find(parent,'h4')).toUpperCase(),x,gearTop-4-.7*small,small,gold,w,'left',system,.12*small);
    const viewer=find(gear,'.fit-stage');
    if(viewer){
      hit(viewer,0,0,0,0);hit(find(viewer,'canvas'),0,0,0,0);
      for(const control of all(viewer,'button'))delete control.nativeRect;
    }
    const left=mobile?right+gap:x+(w-gearW)/2;
    cells.forEach((cell,i)=>{
      const row=mobile?Math.floor(i/r.count):min(3,Math.floor(i/4));
      const col=mobile?i%r.count:i-row*4+(row<3?.5:0);
      tile(p,cell,left+col*gearPitch,gearTop+row*gearPitch,gearPitch-4,top,bottom,true);
    });
  }
  if(mobile){box(x,end+gap,r.width,1,rule);return;}
  const base=fit?bottom-stats:gearTop+gearH+gap;
  box(x,base,w,1,rule);
  const space=fit?.48*small:clamp(5,p.H*.012,13),columns=fit?3:2;
  const margin=fit?1.15*small:.9*small;
  const rows=all(parent,'.inv-stats dt').slice(0,6);
  const values=Array.from({length:columns},(_,i)=>max(...rows.filter((_,j)=>j%columns===i).map(el=>measure(read(el.nextElementSibling),small))));
  const width=(w-values.reduce((sum,v)=>sum+v,0)-(columns-1)*margin)/columns;
  let left=x;
  rows.forEach((dt,i)=>{
    const column=i%columns;
    if(!column)left=x;
    const y=base+1+small*(fit?.85:.75)+small*.675+(1.35*small+space)*Math.floor(i/columns);
    label(read(dt),left,y,small,muted,width-4);
    left+=width+values[column];
    label(read(dt.nextElementSibling),left,y,small,ivory,values[column]+1,'right');
    left+=margin;
  });
}


function shortcuts(p,el,x,bottom,w){
  const {heading,label,glow,box,hit,over,W,H}=p;
  const compact=H<=640,hide=compact||W<=550&&H<=715;
  const h=compact?30:hide?29:clamp(32,.058*H,47);
  const gap=W<=800?3:5,cols=W<=660?3:6,pitch=(w+gap)/cols;
  const row=bottom-(compact?4:5)-(hide?0:15.6)-(cols===3?2*h+gap:h);
  const top=row-(compact?6+4:10+7)-(W<=800?16:18);
  box(x,top,w,1,rule);
  heading(read(find(el,'strong')),x,row-16,W<=800?14:16,gold,w*.48,'left',.03);
  if(cols===6)label(read(find(el,'.quick-caption span')),x+w,row-15,W<=800?11:12,muted,w*.61,'right');
  all(el,'.quick-cell').forEach((cell,i)=>{
    const left=x+i%cols*pitch,y=row+Math.floor(i/cols)*(h+gap),width=pitch-gap;
    const cx=left+width/2,cy=y+h/2,empty=cell.matches('.empty');
    const current=pressed(cell)||cell.matches('.worn'),hover=over(cell)||cell.matches('.inv-target');
    box(left,y,width,h,hover?'#91642c80':empty?'#0911168c':'#071015ca',current?'#face83':hover?'#ffe1ac':empty?'#a5906647':'#d7b57875');
    if(empty)heading(cell.dataset.quick,cx,cy,16,'#e4cc9aa3',width,'center');
    else{
      glow(left,y,width,h,cx,cy,width*.73,h*.73,'#33454a94','#33454a00');
      picture(p,cell,cx+width*.035,cy,width*.83,h*.93);
      label(cell.dataset.quick,left+3,y+8,12,'#ffe4ac',width-4,'left',system,0,'600');
      label(read(find(cell,'small')),left+width-2,y+h-8,12,'#fff9df',width-4,'right');
    }
    if(current)p.diamond(cx,y+h,3,'#ffe3a2');
    hit(cell,left,y,width,h);
  });
  if(!hide)label(read(find(el,'.quick-message')),x,bottom-8,W<=800?11:12,muted,w);
  return top;
}

function bags(p,r){
  const {dialog:d,hit,heading,box,label,measure,grad,search,select,gap,small,h3,W}=p;
  const {bag:x,carry:w,end}=r;
  const party=find(d,'.inv-party'),pack=find(d,'.inv-pack'),quick=find(d,'.quick-editor');
  let y=r.y;
  if(!party.hidden){
    const people=all(party,'button'),size=clamp(14,W*.0128,17),h=Math.round(size*1.98+2);
    const px=p.fit&&people.length>=6?.52:W<=760?.62:.82,positions=[];
    let left=x,top=0;
    for(const el of people){
      const offline=find(el,'span'),note=offline?.textContent??'';
      const name=read(el.firstChild),extra=note?measure(note,small):0;
      const width=min(w,measure(name,size,serif)+extra+2*size*px);
      if(left>x&&left+width>x+w){left=x;top+=h+4;}
      positions.push({el,left,top,width,name,extra,note});left+=width+4;
    }
    const height=min(top+h+1,(end-y)*.3);
    if(party.lastFocus!==document.activeElement){
      party.lastFocus=document.activeElement;
      const focus=positions.find(v=>v.el===party.lastFocus);
      if(focus)party.scrollTop=clamp(max(0,focus.top+h-height),party.scrollTop,focus.top);
    }
    scroll(p,party,x,y,w,height,top+h+1,start=>{
      for(const {el,left,top,width,name,extra,note} of positions){
        const cy=start+top,selected=pressed(el),target=el.matches('.inv-target');
        if(p.over(el)||target)box(left,cy,width,h,'#bb8c3b22');
        if(selected){
          box(left,cy,width,h,grad(left,cy,0,h,'#bb8c3b00','#bb8c3b2a'));
          box(left,cy+h-2,width,2,gold);
        }
        if(target)box(left,cy,width,h,null,gold);
        if(el.matches('.inv-injured'))box(left+3,cy+h-5,(width-6)*parseFloat(el.style.getPropertyValue('--life'))/100,2,'#cb6251');
        const ink=selected?gold:el.matches('.inv-storage')?'#99d4ce':muted;
        const margin=min(size*px,width*.08),suffix=min(extra,width*.47);
        const textWidth=min(measure(name,size,serif),width-2*margin-suffix);
        const nameX=left+(width-textWidth-suffix)/2;
        heading(name,nameX,cy+h/2-1,size,ink,textWidth,'left',0);
        if(note)label(note,nameX+textWidth,cy+h/2,small,ink,suffix);
        hit(el,left,cy,width,h,y,y+height);
      }
    });
    box(x,y+height-1,w,1,rule);
    y+=height+.75*gap;
  }
  const limit=quick&&!quick.hidden?shortcuts(p,quick,x,end,w)-gap*.75:end;
  hit(pack,x,y,w,limit-y);
  if(pack.matches('.inv-target'))box(x-3,y-3,w+6,limit-y+6,null,gold);
  const h=small*2.6,sort=find(pack,'select'),sw=min(W<=550?w*.43:w*.29,6.55*small);
  const inputW=W<=550?w-sw-8:.39*w;
  if(W>550||p.H>715){
    heading(read(find(pack,'h3')),x,y+(W<=550?h3:h)/2,h3,ivory,W<=550?w:w-inputW-sw-16);
    if(W<=550)y+=h3+7;
  }
  search(find(pack,'input'),x+w-sw-inputW-8,y,inputW,h);
  select(sort,x+w-sw,y,sw,h);
  y+=h+gap*.6;
  grid(p,find(pack,'.inv-grid'),x,y,w,max(0,limit-y));
}

function artwork(p,el,x,y,size){
  const {glow,glyph,circle,emblem,hit}=p;
  const glance=el.matches('.inv-glance'),cx=x+size/2,cy=y+size/2;
  glow(x,y,size,size,cx,cy,size*.54,size*.54,p.over(el)?'#d7b66866':'#d7b66830','#d7b66800');
  if(!glance)emblem(cx,cy,size*.48,'#ba9a5a69');
  const scale=glance?.9:.53;
  picture(p,el,cx,cy,size*scale,size*scale);
  if(el.tagName==='BUTTON'){
    const px=x+size-(glance?5.5:10.5),py=y+size-(glance?6.5:10.5);
    circle(px,py,glance?9:11,'#d7ae7080','#102226');
    glyph(el,px,py,glance?13:17,gold);hit(el,x,y,size,size);
  }
}

// Measure once before painting. This keeps nested lists scrollable while
// reserving room for the original action grid, including equip comparisons.
function properties(p,el,w,mode='normal'){
  const {box,label,measure,lines}=p;
  const tip=mode==='tip',inspect=mode==='inspect',compact=mode==='compact';
  const size=tip?13:inspect?15:p.text,note=tip?13:inspect?15:p.small;
  const rows=all(el,'.inv-props dt'),step=size*(tip?1.4:inspect?1.45:1.35);
  const gap=tip||compact?2:size*(inspect?.47:.55),pad=compact?4:inspect?size*.85:7;
  const base=rows.length?pad*2+2+step*rows.length+gap*(rows.length-1):0;
  const notes=all(el,'.inv-compare,.inv-note,.inv-warning,.inv-examine').map(item=>{
    const content=lines(read(item),note,w);
    return {content,height:note*1.4*content.length+6,color:item.matches('.inv-warning')?warning:item.matches('.inv-examine')?gold:muted};
  });
  const height=base+notes.reduce((sum,v)=>sum+v.height,0);
  return {height,draw(x,y){
    if(rows.length){
      box(x,y,w,1,rule);if(!tip)box(x,y+base-1,w,1,rule);
      rows.forEach((dt,i)=>{
        const cy=y+pad+1+step/2+i*(step+gap);
        const dd=dt.nextElementSibling,change=find(dd,'.inv-change');
        label(read(dt),x,cy,size,muted,w*.55);
        const delta=change?measure(read(change),size)+5:0;
        label(read(dd.firstChild),x+w-delta,cy,size,ivory,w*.45-delta,'right');
        if(change)label(read(change),x+w,cy,size*.94,change.matches('.gain')?'#9ce7bd':'#ffac94',delta,'right',system,0,'600');
      });
    }
    y+=base;
    for(const {content,height,color} of notes){
      content.forEach((s,i)=>label(s,x+(tip||inspect?0:w/2),y+6+note*1.4*(i+.5),note,color,w,tip||inspect?'left':'center'));
      y+=height;
    }
  }};
}

function actions(p,parent,x,w,bottom){
  const controls=all(parent,'.inv-actions button,.inv-actions select').filter(el=>!el.hidden);
  const compact=controls.some(el=>el.dataset.action==='fitParty');
  const size=clamp(14,p.W*.014,17);
  const buttonH=Math.round(size*(compact?1.9:p.compact?2.04:2.1)+2);
  const rows=[];
  for(const [index,el] of controls.entries()){
    const verb=el.dataset.action;
    const wide=el.tagName==='SELECT'||verb==='give'||
      index===0&&verb!=='place'&&!['use','fitParty'].includes(controls[1]?.dataset.action)||
      verb==='drop'&&(p.dialog.matches('.inv-multiple')||find(parent,'[data-action=placeOne]'));
    const prev=rows.at(-1);
    if(!wide&&!prev?.wide&&prev?.items.length===1&&(verb!=='place'||prev.items[0].dataset.action==='placeOne'))prev.items.push(el);
    else rows.push({items:[el],wide,h:el.tagName==='SELECT'?p.small*2.6:buttonH});
  }
  for(const {items,wide,h} of rows.reverse()){
    const width=wide?w:(w-4)/2;
    bottom-=h;
    items.forEach((el,i)=>{
      const left=x+i*(width+4);
      if(el.tagName==='SELECT')p.select(el,left,bottom,width,h,p.small,gold);
      else{
        const first=el===controls[0];
        const fill=first?p.grad(left,bottom,0,h,'#cda65f38','#bb8c3b17'):'#342f241f';
        const color=el.dataset.action==='drop'?'#ecc0a6':first||el.dataset.action==='give'?gold:ivory;
        p.button(el,left,bottom,width,h,color,first?line:'#b498655c',fill,size,serif,compact?0:.035);
      }
    });
    bottom-=4;
  }
  return bottom;
}

function details(p,r){
  const {dialog:d,label,heading,box,hit,h3,small,lines,H}=p;
  // Reserve the outer rail so it never covers right-aligned quantities,
  // comparison values or the independent thumb of a bag's contents.
  const x=r.info+p.gap+1,top=r.y,w=r.detail-8,cx=x+w/2;
  const parent=find(d,'.inv-details'),art=find(parent,'.inv-art'),collection=find(parent,'.inv-contents,.inv-selection');
  const empty=find(parent,'.inv-empty');
  if(empty&&!collection){
    lines(read(empty),p.text,w-16).forEach((s,i)=>label(s,cx,top+p.text*(i*1.4+2),p.text,muted,w-16,'center'));
    return;
  }
  const limit=actions(p,parent,x,r.detail,r.end)-2;
  const fit=!!find(parent,'[data-action=fitParty]'),compare=!!find(parent,'.inv-compare');
  const gap=fit?4:p.compact||collection?5:6;
  const size=art?fit?min(w*.4,H*.08,62):compare?min(w*.45,.1*H,74):collection?min(w*.49,H*.11,78):min(.65*w,H*.13,p.compact?78:92):0;
  const title=lines(read(find(parent,'h3')),h3,w,serif),location=lines(read(find(parent,'.inv-location')),small,w);
  const props=properties(p,parent,w,fit?'compact':'normal');
  const titleH=1.2*h3*title.length+small*1.4*location.length+2*gap+.2*p.text;
  const fixed=titleH+props.height+(art?size+gap+4:0)+(collection?gap:0);
  const listH=collection?max(4*small,limit-top-fixed):0;
  const height=fixed+listH;
  scroll(p,parent,x,top,r.detail,limit-top,height,y=>{
    if(art){
      artwork(p,art,cx-size/2,y+2,size);
      y+=size+gap+4;
    }
    for(const s of title){heading(s,cx,y+h3*.6,h3,ivory,w,'center');y+=1.2*h3;}
    y+=gap;
    for(const s of location){label(s,cx,y+.7*small,small,gold,w,'center',system,.05*small);y+=small*1.4;}
    y+=gap+.2*p.text;
    props.draw(x,y);y+=props.height;
    if(!collection)return;
    y+=gap;
    const list=collection.matches('.inv-selection'),items=all(collection,list?'li':'button');
    const row=small*(list?2.35:1.95)+1,base=list?0:1.8*small;
    scroll(p,collection,x,y,w,listH,base+row*items.length,start=>{
      if(!list)label(read(find(collection,'h4')).toUpperCase(),cx,start+.7*small,small,gold,w,'center',system,.12*small);
      items.forEach((item,i)=>{
        const cy=start+base+row*(i+.5);
        if(list){
          box(x,cy-row/2,w,1,rule);
          label(read(item.firstChild),x,cy,small,ivory,w-65);
          label(read(item.lastChild),x+w-6,cy,small,muted,55,'right');
        }else{
          if(p.over(item))box(x,cy-row/2,w,row,'#e4c88614');
          label(read(item),x+6,cy,small,ivory,w-16);
          hit(item,x,cy-row/2,w,row,max(y,top),min(y+listH,limit));
        }
      });
    });
  });
}

function inventory(p){
  const {dialog:d,panel,label,box,small,foot}=p;
  const r=layout(p);
  panel(r.panel);heading(p,r.panel);
  // Keep a full row of carried items, the action buttons and all equipment
  // reachable even in a short window. Only the body scrolls under the header.
  const profileH=p.mobile||p.fit?0:r.gearTop-r.y+r.gearH+p.gap+r.stats;
  const visible=r.bottom-r.y;
  const content=max(visible,r.bottom-r.end+280);
  const body=find(d,'.inv-body');
  scroll(p,body,r.x-3,r.y,r.width+12,visible,content,y=>{
    const shift=y-r.y,end=y+content-(r.bottom-r.end);
    const row={...r,y,end,bottom:y+content,gearTop:r.gearTop+shift+(p.mobile?content-visible:0)};
    if(!p.mobile)box(r.x+r.first-1,y,1,end-y,rule);
    box(r.info,y,1,end-y,rule);
    if(p.mobile||p.fit)profile(p,row);
    else scroll(p,find(d,'.inv-profile'),r.x-3,y,r.profile+11,content,max(content,profileH),at=>{
      profile(p,{...row,y:at,bottom:at+max(content,profileH),gearTop:row.gearTop+at-y});
    });
    bags(p,row);details(p,row);
  });
  const message=read(find(d,'.fit-message'))||read(find(d,'.inv-message'));
  box(r.x,r.bottom+p.gap,r.width,1,rule);
  label(message||read(find(d,'.inv-hint')),p.W/2,r.bottom+p.gap+foot/2,small,message?gold:muted,r.width,'center');
}


function zoom(p,x,y,inspecting=false){
  const controls=all(p.dialog,'.inspect-zoom button,.fit-zoom button');
  const height=inspecting?32:31,gap=inspecting?0:p.text*.2;
  if(inspecting)p.box(x-1,y-1,134,34,'#061214de',rule);
  for(const [index,button] of controls.entries()){
    const middle=index===1,size=middle?inspecting?60:54:inspecting?36:31;
    p.button(button,x,y,size,height,gold,inspecting&&!middle?null:rule,null,
      middle?inspecting?14:p.small:21,middle?system:serif);
    x+=size+gap;
  }
}

function outfit(p){
  const {dialog:d,frame,glow,hit,keyButton,label,heading,box,button,h3,text}=p;
  const {panel:r,canvas,head,foot,tools}=fullLayout(p);
  const {x,y,width:w,height:h}=r;
  frame(r,'#091519');
  glow(x,y,w,h,x+w*.6,y+h*.3,w*.62,h*.72,'#1c3636','#09151900');
  hit(d,x,y,w,h);
  const left=canvas.x,right=left+canvas.width;
  const close=find(d,'.inv-close'),mode=find(d,'.fit-portrait');
  const closeW=text*5.75,modeW=p.measure(read(mode),15,serif)+26;
  const cy=canvas.y-(head+.6*text+1)/2;
  heading(read(find(d,'h3')),left,cy,h3,ivory,canvas.width-closeW-modeW-2*text);
  button(mode,right-closeW-.5*text-modeW,cy-15,modeW,30);
  keyButton(close,right-closeW,cy-16,closeW,32,text);
  box(left,canvas.y-1,canvas.width,1,rule);
  stage(p,find(d,'.fit-stage'),canvas,true);
  const bottom=canvas.y+canvas.height+tools;
  box(left,bottom,canvas.width,1,rule);
  label(read(find(d,'[aria-live]')),left,bottom+foot-15.5,text,gold,canvas.width-130);
  zoom(p,right-116-.4*text,bottom+foot-31);
}

function inspect(p){
  const {dialog:d,W,H,g,frame,grad,glow,hit,box,circle,label,heading,lines,keyButton}=p;
  const portrait=W<=730&&W<H,short=H<=500;
  const size=portrait?min(.9*W,.49*H):short?min(.5*W,.92*H):min(.61*W,.75*H,580);
  const w=portrait?size:min(.94*W,size+300);
  const gap=short?4:portrait?5:10,pad=short?13:clamp(15,.02*W,30);
  const width=w-(portrait?0:size)-2*pad-3;
  const h2=clamp(23,.026*W,34);
  const titles=lines(read(find(d,'h2')),h2,width,serif);
  const data=properties(p,d,width,'inspect');
  const content=20+h2*1.1*titles.length+2*gap+data.height;
  const guides=[...find(d,'#inspect-guide').childNodes].map(read).filter(Boolean);
  const cap=portrait?0:34+gap,tail=gap+guides.length*18;
  const sideH=content+cap+tail+2*pad;
  const h=min(.94*H,portrait?size+sideH:max(size,sideH))+2;
  const x=(W-w)/2,y=(H-h)/2,cx=x+1+size/2;
  const viewH=portrait?size:h-2,cy=y+1+viewH/2;
  frame(rect(x,y,w,h),grad(x,y,w,h*.25,'#0c1c20','#102124','#091417'));
  hit(d,x,y,w,h);
  glow(x+1,y+1,size,viewH,cx,cy-.14*viewH,size*.56,viewH*.67,'#52706970','#26403958','#05101366');
  circle(cx,cy,.42*size,'#eed19135');circle(cx,cy,.42*size+6,'#eac17a2b',null,true);
  circle(cx,cy,.34*size,'#dab5771c');
  const canvas=find(d,'canvas');
  g.save();g.shadowOffsetY=14;g.shadowBlur=12;g.shadowColor='#01070988';
  g.drawImage(canvas.nativeImage,cx-size/2,cy-size/2,size,size);
  g.restore();
  hit(canvas,cx-size/2,cy-size/2,size,size);
  zoom(p,cx-66,y+.96*viewH-32,true);
  const left=x+1+(portrait?0:size),top=y+1+(portrait?size:0);
  const section=find(d,'section'),bottom=y+h-1-pad;
  if(portrait)box(left,top,size,1,rule);
  else box(left,top,1,h-2,rule);
  const close=find(d,'.inv-close');
  scroll(p,section,left,top,x+w-left-1,bottom+pad-top,sideH,sy=>{
    const sx=left+pad+1,limit=sy+max(sideH,bottom+pad-top)-pad;
    if(!portrait)keyButton(close,sx+width-88,sy+pad,88,32,15);
    let line=sy+pad+cap+max(0,(bottom+pad-top-sideH)/2);
    label(read(find(d,'.inv-location')),sx,line+10,p.small,gold,width,'left',system,p.small*.075);
    line+=20+gap;
    for(const title of titles){
      heading(title,sx,line+.55*h2,h2,ivory,width);
      line+=h2*1.1;
    }
    data.draw(sx,line+gap);
    guides.forEach((s,index)=>label(s,sx,limit-(guides.length-index-.5)*18,short?11:13,muted,width));
  });
  if(portrait)keyButton(close,x+w-102,y+10,92,32,14);
}

function tooltip(p){
  const {dialog:d,input,W,H,label,lines,frame,grad}=p;
  if(input.drag||input.menu)return;
  const tip=find(d,'.inv-tip'),anchor=find(d,'[aria-describedby=item-preview]')||input.hover;
  if(!anchor?.nativeRect||!d.contains(anchor))return;
  const name=tip?read(find(tip,'strong')):anchor.title;
  if(!name||!tip&&!anchor.matches('.inv-slot,.inv-art,.quick-cell,[data-member]'))return;
  const w=min(225,W*.92),r=anchor.nativeRect,size=tip?19:14;
  const rows=lines(name,size,w-30,tip?serif:system),headingH=rows.length*size*1.2;
  const data=tip&&properties(p,tip,w-30,'tip');
  const h=24+headingH+(tip?24+data.height:0);
  const clue=find(d,'.plaque-verse')?.nativeRect?.bottom||0;
  const x=clamp(8,r.left,W-w-8);
  const y=clamp(8,r.top>=clue+h+18||r.bottom+h+18>H?r.top-h-10:r.bottom+10,H-h-8);
  frame(rect(x,y,w,h),grad(x,y,w*.33,h,'#203433','#081114'),'#cbac70',rule);
  rows.forEach((s,i)=>label(s,x+15,y+12+size*1.2*(i+.5),size,ivory,w-30,'left',tip?serif:system));
  if(tip){
    label(read(find(tip,'.inv-location')),x+15,y+headingH+24,p.small,gold,w-30,'left',system,.05*p.small);
    data.draw(x+15,y+headingH+36);
  }
}

// Opening the full viewer keeps the original inventory behind it. Render
// that paused layer once at reduced resolution, without any live hit areas.
const backdrops=new WeakMap();
function backdrop(ui){
  const {dialog:d,W,H,g}=ui;
  const owner=d.parentElement?.closest('dialog.inventory');
  if(!owner){backdrops.delete(d);return;}
  let cache=backdrops.get(owner);
  if(cache?.dialog!==d||cache.W!==W||cache.H!==H){
    const width=Math.ceil(W/3),height=Math.ceil(H/3);
    const source=createCanvas(width,height),layer=createCanvas(width,height);
    const ctx=source.getContext('2d'),blur=layer.getContext('2d');
    ctx.scale(width/W,height/H);
    paintPack({dialog:owner,W,H,g:ctx,hit(){},input:{isOver:()=>false}});
    blur.filter='blur(1.66px)';
    blur.drawImage(source,0,0);
    cache={dialog:d,W,H,layer};backdrops.set(owner,cache);
  }
  g.drawImage(cache.layer,0,0,W,H);
}
export function paintPack(ui){
  const d=ui.dialog,m=sizes(ui.W,ui.H,d);
  const p=painter(ui,m);
  ui.g.save();ui.g.textBaseline='middle';ui.g.lineWidth=1;
  try{
    backdrop(ui);
    p.box(0,0,ui.W,ui.H,d.matches('.loot-window')?'#02090e73':d.matches('.inspect-item')?'#02090cc7':'#030c12af');
    if(d.matches('.fit-full'))outfit(p);
    else if(d.matches('.inspect-item'))inspect(p);
    else if(d.matches('.loot-window'))loot(p);
    else if(d.matches('.plaque-pack'))plaque(p);
    else inventory(p);
    tooltip(p);
    return 0;
  }finally{ui.g.restore();}
}


// Loot keeps the source and the player's pack separate. Opening the pack
// changes the width of the dialog without changing the selected item.
const brass={accent:gold,edge:'#b89155',rule:'#e3bb743d',glow:'#bd803434',fill:'#191d1cfa',base:'#101412fc',
  bg:'#0d100f',tile:'#b5925c75',tint:'#64543c50'};
const jade={accent:'#9fdacc',edge:'#74ab9e',rule:'#a2d5ca42',glow:'#458c7b30',fill:'#122829fa',base:'#091519fc',
  bg:'#0a1417',tile:'#73ac995c',tint:'#3b727351'};

function lootPanel(p,section,width){
  const {W,H,gap,small,text,slot,measure,heading,label,button,box,hit,frame,grad,glow,lines}=p;
  const source=section.matches('.loot-source'),palette=source?brass:jade;
  const {edge,accent,rule,fill,base}=palette;
  const w=width-gap*2-2,seal=clamp(38,W*.039,55),h2=clamp(22,W*.022,32);
  const closeWidth=source?W<=840?49:6*text:0;
  const title=lines(read(find(section,'h2')),h2,w-seal-12-closeWidth,serif);
  const head=gap*1.68+max(seal,text*1.27+title.length*h2*1.15)+1;
  const items=find(section,'.inv-grid'),chosen=find(section,'.loot-selection');
  const empty=items.hidden,gridWidth=max(1,Math.floor((w+4)/(slot+4)));
  const selection=!chosen.hidden,size=clamp(34,4*.01*W,54);
  const hasOptions=!!find(chosen,'.loot-options'),hasDocument=!!find(chosen,'.loot-document');
  const optionHeight=clamp(15,W*.012,17)*2.25+2;
  const transferFont=clamp(15,.0125*W,19),transferHeight=transferFont*2.25+2;
  const legend=empty?5*text+2.6*gap:source?text*1.37:small*2.6;
  const selectH=max(size,find(chosen,'.inv-warning')?4.15*small:0,hasDocument?transferHeight*2+5:0);
  const info=selection?selectH+(hasOptions?optionHeight+12:0):0;
  const footer=source?gap*1.36+transferHeight+1:0;
  const fixed=2+head+footer+1.5*gap+legend+info+gap*.65*((empty?0:1)+Number(selection));
  const rows=Math.ceil(all(items,'.inv-slot').length/gridWidth);
  const space=empty?0:rows?rows*(slot+4)-4:text*4.4;
  const height=empty?0:min(space,min(.38*H,355),max(slot,min(.78*H,690)-fixed));
  const total=fixed+height;

  function draw(x,y){
    frame(rect(x,y,width,total),grad(x,y,width*.74,total,fill,base),edge,rule);
    glow(x,y,width,total,x+width*.05,y,width*.85,total*.9,palette.glow,palette.glow.slice(0,7)+'00');
    hit(section,x,y,width,total);
    const left=x+gap+1,right=left+w,cy=y+1+head/2;
    if(section.matches('.inv-target'))box(x-2,y-2,width+4,total+4,null,accent);
    p.circle(left+seal/2,cy,seal/2,edge,'#02050580');
    p.glyph(find(section,'.loot-seal'),left+seal/2,cy,seal*.6,accent,1.15);
    const sx=left+seal+12,sw=right-sx-closeWidth;
    const titleTop=cy-(text*1.27+title.length*h2*1.15)/2;
    label(read(find(section,'h4')).toUpperCase(),sx,titleTop+text*.56,text*.82,accent,sw,'left',system,.13*text);
    title.forEach((s,i)=>heading(s,sx,titleTop+text*1.27+h2*1.15*(.5+i),h2,ivory,sw,'left',.015));
    if(source)p.keyButton(find(section,'.inv-close'),right-closeWidth,cy-16,closeWidth,32,text,muted,W>840);
    box(left,y+head,w,1,rule);
    p.diamond(x+width/2,y+head,7,'#161a19');p.diamond(x+width/2,y+head,3,edge);
    let top=y+1+head+.75*gap;
    if(empty){
      const note=find(section,'.loot-empty');
      heading(read(note.firstElementChild),x+width/2,top+legend/2-13,clamp(23,.019*W,30),ivory,w,'center');
      label(read(note.lastElementChild),x+width/2,top+legend/2+16,small,muted,w,'center');
    }else{
      if(source){
        heading(read(find(section,'.loot-legend span')),left,top+legend/2,text*1.17,ivory,w*.72);
        label(read(find(section,'.loot-count')),right,top+legend/2,small,muted,w*.28,'right');
      }else p.search(find(section,'input'),left,top,w,legend);
      top+=legend+.65*gap;
      grid(p,items,left,top,w,height,palette);
      top+=height+.65*gap;
    }
    if(selection){
      artwork(p,find(chosen,'.inv-glance'),left,top+(selectH-size)/2,size);
      const details=find(chosen,'.loot-item-info'),alert=read(find(details,'.inv-warning'));
      const iw=w-24-size-5.7*transferFont,ix=left+size+12;
      const center=top+selectH/2-(alert?small*.65:0);
      heading(read(details.children[0]),ix,center-9,clamp(17,.014*W,22),ivory,iw,'left',0);
      label(read(details.children[1]),ix,center+11,small,muted,iw);
      if(alert)label(alert,ix,center+11+1.35*small,small,warning,iw);
      const main=all(chosen,'button.loot-transfer');
      const start=top+(selectH-main.length*(transferHeight+5)+5)/2;
      main.forEach((el,i)=>{
        const y=start+i*(transferHeight+5),alert=el.matches('.inv-warning');
        button(el,right-5.7*transferFont,y,5.7*transferFont,transferHeight,alert?warning:accent,alert?'#c0755a':edge,
          grad(left,y,0,transferHeight,palette.glow,'#8274440d'),transferFont);
      });
      const options=all(chosen,'.loot-options button,.loot-options select');
      options.forEach((el,i)=>{
        const span=(w+8)/options.length,x=left+i*span,y=top+selectH+12;
        const give=el.dataset.action==='give'||el.tagName==='SELECT';
        const color=el.matches('.inv-warning')?warning:give?'#a6dfce':'#ecc0a6';
        const border=el.matches('.inv-warning')?'#c0755a':give?'#78b8a177':'#cd976f80';
        const font=clamp(15,.012*W,17);
        if(el.tagName==='SELECT')p.select(el,x,y,span-8,optionHeight,font,color,border);
        else button(el,x,y,span-8,optionHeight,color,border,'#10171580',font);
      });
    }
    if(source){
      const bottom=y+total-1-footer;
      box(left,bottom,w,1,rule);
      const controls=all(section,'footer button').filter(el=>!el.hidden);
      const widths=controls.map(el=>{
        if(el.matches('.loot-toggle'))return measure(read(el),small)+30;
        return max(5.7*transferFont,measure(read(el),transferFont,serif)+2*transferFont+12);
      });
      const sum=widths.reduce((a,b)=>a+b,0),scale=min(1,(w-6*(controls.length-1))/sum);
      const space=(w-scale*sum)/max(1,controls.length-1);
      let px=left;
      controls.forEach((el,i)=>{
        const w=widths[i]*scale,y=bottom+gap*.68,h=transferHeight;
        const toggle=el.matches('.loot-toggle'),alert=el.matches('.inv-warning');
        if(!toggle)box(px,y,w,h,grad(px,y,0,h,palette.glow,'#8274440d'),alert?'#c0755a':edge);
        p.keyButton(el,px,y,w,h,toggle?small:transferFont,toggle?'#c5ddda':alert?warning:accent,
          w>95,toggle?system:serif,small);
        px+=w+space;
      });
    }
  }
  return {height:total,draw};
}

function loot(p){
  const {W,H,dialog:d}=p;
  p.gap=clamp(14,.0165*W,20);
  const small=p.small=clamp(12,.01*W,14);
  const panels=all(d,'.loot-panel').filter(el=>!el.hidden);
  const stack=W<=680&&panels.length>1,cols=stack?1:panels.length;
  const width=min((.96*W-14*(cols-1))/cols,clamp(350,.35*W,432));
  const w=width*cols+14*(cols-1),x=(W-w)/2;
  const parts=panels.map(panel=>lootPanel(p,panel,width));
  const h=stack?parts[0].height+parts[1].height+7:max(...parts.map(item=>item.height));
  const height=h+12+20+1.35*small,view=min(height,.94*H);
  scroll(p,d,x-2,(H-view)/2,w+4,view,height,y=>{
    parts.forEach(({draw},i)=>draw(x+(stack?0:i*(width+14)),y+(stack&&i?parts[0].height+7:0)));
    const weight=find(d,'.loot-weight'),msg=read(find(d,'.inv-message'));
    const space=msg?min(w*.49,p.measure(msg,small)+15):0;
    const span=min(w,p.measure(read(weight),small)+63+space);
    const top=y+h+12,left=(W-span)/2,cy=top+10+.675*small;
    p.box(left,top,span,20+small*1.35,'#091113e8','#bcb98349');
    p.glyph(weight,left+26,cy,20,'#bcd5cc');
    p.label(read(weight),left+45,cy,small,'#d2e2dd',span-60-space);
    if(msg)p.label(msg,left+span-16,cy,small,gold,space-12,'right');
  });
}

function plaque(p){
  const {W,H,dialog:d,gap,head,small,h3,text,heading:caption,box,label,lines,hit}=p;
  const r=center(W,H,min(.94*W,634),min(.88*H,512));
  p.panel(r);heading(p,r);
  const x=r.x+gap+1,w=r.width-2*gap-2,step=clamp(6,.016*H,14);
  const verse=find(d,'.plaque-verse'),size=clamp(18,.03*H,24);
  const content=lines(read(verse),size,w-24,serif);
  const depth=1.25*size*content.length+2*clamp(4,.014*H,12);
  let y=r.y+head+step;
  box(x,y,w,depth,p.grad(x,y,w,0,'#bc874000','#bc874018','#bc874000'));
  hit(verse,x,y,w,depth);
  content.forEach((s,i)=>label(s,W/2,y+depth/2+(i-(content.length-1)/2)*1.25*size,size,'#f1d29c',w-16,'center',serif,size*.02,'italic'));
  y+=depth+step;
  caption(read(find(d,'h3')),x,y+small*1.3,h3,ivory,w*.57);
  p.search(find(d,'input'),x+w*.61,y,w*.39,small*2.6);
  y+=small*2.6+step;
  const footer=r.y+r.height-text*4.8-1;
  grid(p,find(d,'.inv-grid'),x,y,w,max(1,footer-y-step),null,true);
  box(x,footer,w,1,rule);
  const status=find(d,'[role=status]');
  const info=[...status.childNodes].filter(read);
  info.forEach((el,i)=>{
    const y=footer+2.4*text+1.3*small*(i-(info.length-1)/2);
    if(el.nodeName==='STRONG')caption(read(el),x,y,19,ivory,w-138);
    else label(read(el),x,y,small,el.classList?.contains('inv-warning')?warning:muted,w-138);
  });
  p.button(find(d,'.plaque-place'),x+w-125,footer+2.4*text-21,125,42,gold,line,'#dfb15d22',text,system);
}
