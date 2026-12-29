// The game owns all item, party and equipment state. These views lay out its
// live controls and composite the offscreen DirectX surfaces into the HUD.
const gold='#efca87',ivory='#fff0ce',muted='#c7c6b7',rule='#4a493a',aqua='#8fded2';
const read=el=>el&&!el.hidden?el.textContent.trim():'';
const find=(root,selector)=>root.querySelector(selector);
const all=(root,selector)=>[...root.querySelectorAll(selector)];
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
const active=el=>el.getAttribute('aria-pressed')==='true';

function layout(W,H){
  const w=Math.min(W-46,1200),h=Math.min(H-44,822),x=(W-w)/2,y=(H-h)/2;
  const left=x+24,top=y+78,bottom=y+h-54;
  const profile=Math.round((w-48)*.37),info=Math.round((w-48)*.219);
  const bag=left+profile+32,side=x+w-24-info,carry=side-bag-32;
  const stepX=profile/7,stepY=(bottom-top-191)/7,size=Math.min(stepX,stepY)-5;
  return {x,y,w,h,left,top,bottom,profile,info,bag,side,carry,stepX,stepY,size};
}

// This is also used for canvas.clientWidth/clientHeight before the first
// frame so the orthographic lens never uses the default 300 × 150 aspect.
export function portraitBounds(canvas,W,H){
  if(canvas.closest('#adventure'))return {x:W/2-421,y:H/2-252,width:394,height:462};
  if(canvas.closest('.fit-full')){
    const height=Math.min(H-240,760);
    return {x:W/2-283,y:(H-height)/2-21,width:566,height};
  }
  const {left,top,stepX,stepY}=layout(W,H);
  return {x:left+stepX+3,y:top+106,width:stepX*5-6,height:stepY*6-45};
}

function panel(ui,x,y,w,h){
  const {g,box,hit,dialog}=ui;
  box(0,0,ui.W,ui.H,'#02090eb6',null);
  const fill=g.createLinearGradient(x,y,x+w,y+h);
  fill.addColorStop(0,'#192e2efc');fill.addColorStop(.55,'#0b1c1ffc');fill.addColorStop(1,'#061114fc');
  box(x,y,w,h,fill,gold);
  box(x+5,y+5,w-10,h-10,null,'#a9885160');
  hit(dialog,x,y,w,h);
}
function glyph(g,el,x,y,size,color){
  const path=el.querySelector('svg path');
  if(!path)return;
  g.save();
  g.translate(x-size/2,y-size/2);g.scale(size/24,size/24);
  g.lineWidth=1.45;g.strokeStyle=color;g.lineJoin='round';g.lineCap='round';
  g.stroke(new Path2D(path.getAttribute('d')));
  g.restore();
}
function stage(ui,canvas,r){
  const {x,y,width:w,height:h}=r,cx=x+w/2,cy=y+h/2;
  const {g,hit,box,diamond}=ui;
  const radius=Math.min(w,h)*.433;
  const fill=g.createRadialGradient(cx,cy,0,cx,cy,Math.max(w,h)*.625);
  fill.addColorStop(0,'#325151');fill.addColorStop(.64,'#11292e');fill.addColorStop(1,'#08171b');
  box(x,y,w,h,fill,'#586253');
  g.save();
  g.strokeStyle='#b8a46944';
  for(const scale of [1,.956]){
    g.beginPath();g.arc(cx,cy,radius*scale,0,Math.PI*2);g.stroke();
    g.setLineDash([3,6]);
  }
  g.restore();
  for(const d of [-1,1])diamond(cx+d*radius,cy,3,'#bca16889');
  g.drawImage(canvas.nativeImage,x,y,w,h);
  hit(canvas,x,y,w,h);
}
function field(ui,el,x,y,w,h){
  const {g,box,hit,text}=ui;
  const focus=document.activeElement===el,content=el.value;
  box(x,y,w,h,'#07151a',focus?gold:rule);
  g.save();
  g.beginPath();g.rect(x+6,y,w-12,h);g.clip();
  const font=h>36?20:15;
  g.font=font+'px Georgia, serif';
  const start=el.selectionStart??0,end=el.selectionEnd??0;
  const cursor=g.measureText(content.slice(0,end)).width;
  const left=x+10-Math.max(0,cursor-(w-22));
  if(focus){
    const a=g.measureText(content.slice(0,start)).width;
    if(start!==end)box(left+a,y+5,cursor-a,h-10,'#4a6264',null);
    else box(left+cursor,y+6,1.3,h-12,gold,null);
  }
  text(content||el.placeholder,left,y+h/2,font,content?ivory:muted,ui.W,'left');
  g.restore();
  hit(el,x,y,w,h);
}
function adventure(ui){
  const {W,H,dialog:d,button,text,lines,box,diamond}=ui;
  const canvas=find(d,'canvas'),preview=!canvas.parentElement.hidden;
  panel(ui,W/2-(preview?443:225),H/2-274,preview?886:450,548);
  const x=W/2+(preview?12:-178),y=H/2-229,w=356;
  if(preview){
    const r=portraitBounds(canvas,W,H);
    stage(ui,canvas,r);
    text(read(find(d,'figcaption')),r.x+r.width/2,r.y+r.height+24,15,muted,r.width);
  }
  text(read(find(d,'h2')),x+w/2,y+5,32,ivory,w);
  box(x,y+37,w,1,rule,null);diamond(x+w/2,y+37);
  text('Avatar name',x,y+65,17,gold,w,'left');
  const name=find(d,'#avatarName');
  field(ui,name,x,y+83,w,42);
  text(read(find(d,'legend')),x,y+153,17,gold,w,'left');
  all(d,'[type=radio]').forEach((el,i)=>button(el,x+i*(w/2+4),y+171,w/2-4,39,read(el.parentElement),el.checked));
  const portrait=find(d,'select[name=portrait]');
  if(!portrait.parentElement.hidden){
    text(read(find(d,'.portrait-choice span')),x,y+237,17,gold,w,'left');
    const focus=ui.input.isOver(portrait)||document.activeElement===portrait;
    box(x,y+255,w,41,focus?'#233737':'#07151a',focus?gold:rule);
    text(read(portrait.options[portrait.selectedIndex]),x+11,y+275,18,ivory,w-57,'left');
    text('▾',x+w-22,y+275,20,gold);
    ui.hit(portrait,x,y+255,w,41);
  }
  const valid=name.value.trim()&&name.validity.valid;
  const feedback=find(d,'.portrait-status'),message=read(feedback);
  const status=valid?message||read(find(d,'p')):name.title;
  const color=!valid||message&&feedback.classList.contains('failed')?'#ffc09f':message?gold:muted;
  lines(status,w,16).forEach((line,i)=>text(line,x,y+323+i*20,16,color,w,'left'));
  all(d,'button').forEach((el,i)=>button(el,x+i*(w/2+4),y+412,w/2-4,47,read(el),i===1));
}
function controls(ui,stage,x,y,w){
  const {button,text}=ui;
  const [left,trial,right]=all(stage,'.fit-tools button');
  const width=Math.min(286,w),l=x+(w-width)/2;
  button(left,l,y,41,32);button(right,l+width-41,y,41,32);
  if(!trial.hidden)button(trial,l+47,y,width-94,32);
  else text('Drag to rotate',x+w/2,y+16,14,muted,width-92);
}
function zoom(ui,x,y){
  const [minus,reset,plus]=all(ui.dialog,'.inspect-zoom button,.fit-zoom button');
  ui.button(minus,x,y,40,35);
  ui.button(reset,x+45,y,76,35);
  ui.button(plus,x+126,y,40,35);
}
function outfit(ui){
  const {dialog:d,W,H,button,text}=ui,canvas=find(d,'canvas');
  const r=portraitBounds(canvas,W,H),{x,y,width:w,height:h}=r;
  panel(ui,x-23,y-77,w+46,h+196);
  text(read(find(d,'h3')),x,y-36,25,ivory,w-290,'left');
  button(find(d,'.fit-portrait'),x+w-258,y-54,126,36);
  button(find(d,'.inv-close'),x+w-122,y-54,122,36);
  stage(ui,canvas,r);
  controls(ui,d,x,y+h+7,w);
  text(read(find(d,'[aria-live]')),x,y+h+78,16,gold,w-181,'left');
  zoom(ui,x+w-166,y+h+60);
}
function itemStats(ui,parent,x,y,w,line){
  for(const dt of all(parent,'.inv-props dt')){
    const dd=dt.nextElementSibling;
    ui.text(read(dt),x,y+line/2,15,muted,w*.57,'left');
    ui.text(read(dd),x+w,y+line/2,15,dd.querySelector('.gain')?aqua:dd.querySelector('.loss')?'#ff9d83':ivory,w*.43,'right',true);
    y+=line;
  }
  for(const p of all(parent,'.inv-compare,.inv-warning,.inv-note,.inv-examine')){
    y+=6;
    const color=p.matches('.inv-warning')?'#ff9d83':p.matches('.inv-examine')?gold:muted;
    for(const line of ui.lines(read(p),w,14)){
      ui.text(line,x+w/2,y+10,14,color,w);
      y+=19;
    }
  }
  return y;
}
function inspect(ui){
  const {W,H,dialog:d,box,button,text}=ui;
  const size=Math.min(H-96,660),w=size+354,x=W/2-w/2,y=(H-size)/2;
  const left=x+size+44,width=265,cx=left+width/2;
  panel(ui,x,y-22,w,size+44);
  ui.hit(find(d,'section'),x,y-22,w,size+44);
  stage(ui,find(d,'canvas'),{x:x+22,y,width:size,height:size});
  zoom(ui,x+22+size/2-83,y+size-51);
  button(find(d,'.inv-close'),left+width-113,y,113,35);
  text(read(find(d,'.inv-location')),cx,y+size*.203,16,gold,width);
  text(read(find(d,'h2')),cx,y+size*.203+40,26,ivory,width);
  box(left,y+size*.203+74,width,1,rule,null);
  itemStats(ui,d,left,y+size*.203+87,width,30);
  text('Drag or use arrow keys to rotate',cx,y+size-51,15,muted,width);
  text('Scroll or press + / − to zoom',cx,y+size-26,15,muted,width);
}
function picture(ui,el,x,y,w,h){
  const canvas=find(el,'canvas');
  if(!canvas){
    if(find(el,'.inv-missing'))ui.text(read(find(el,'.inv-missing')),x+w/2,y+h/2,21,muted,w);
    else glyph(ui.g,el,x+w/2,y+h/2,Math.min(w,h)*.64,'#64817c');
    return;
  }
  const model=canvas.classList.contains('inv-model');
  const scale=(model ? .95 : .82)*Math.min(w/canvas.width,h/canvas.height);
  const width=scale*canvas.width,height=scale*canvas.height;
  ui.g.imageSmoothingEnabled=model;
  ui.g.drawImage(canvas.nativeImage,x+(w-width)/2,y+(h-height)/2,width,height);
  ui.g.imageSmoothingEnabled=true;
}
function tile(ui,el,x,y,w,h,low,high){
  const {box,hit,text,input}=ui;
  hit(el,x,y,w,h,low,high);
  if(y+h<=low||y>=high)return;
  const selected=active(el),hover=input.isOver(el)||el===document.activeElement;
  const target=el.matches('.inv-target,.inv-replaced'),empty=el.matches('.inv-vacant,.empty');
  box(x,y,w,h,selected?'#3a3222':hover?'#273c3b':'#071518d9',
    target?aqua:selected||hover?gold:empty?'#344441':el.matches('.owned')?'#bd6640':'#675a42');
  if(selected)box(x+2,y+2,w-4,h-4,null,'#d7b46e80');
  picture(ui,el,x+3,y+3,w-6,h-6);
  if(el.dataset.quick){
    if(empty)text(el.dataset.quick,x+w/2,y+h/2,17,'#b4996e');
    else {
      if(!el.querySelector('canvas,svg'))text(read(find(el,'i')),x+w/2,y+h/2,17,ivory);
      box(x+1,y+1,14,16,'#061218cc',null);
      text(el.dataset.quick,x+8,y+9,12,gold);
    }
  }
  const amount=read(find(el,'.inv-qty'));
  if(amount){
    const width=6+8*amount.length;
    box(x+w-width-1,y+1,width,16,'#061218de',null);
    text(amount,x+w-4,y+9,12,ivory,width-3,'right',true);
  }
}
function meter(ui,el,x,y,w,color){
  const [caption,value]=el.children;
  ui.text(read(caption),x,y,14,muted,w*.45,'left');
  ui.text(read(value),x+w,y,14,ivory,w*.55,'right');
  ui.box(x,y+12,w,7,'#061114',rule);
  const fraction=parseFloat(el.style.getPropertyValue('--value'))/100;
  if(fraction>0)ui.box(x+1,y+13,(w-2)*fraction,5,color,null);
}
function profile(ui,r){
  const {dialog:d,text,button,box,hit,W,H}=ui;
  const {left:x,top:y,profile:w,stepX,stepY,bottom,size}=r;
  const panel=find(d,'.inv-profile');
  const open=find(panel,'.fit-open');
  text(read(find(panel,'h3')),x,y+16,23,ivory,w-253,'left');
  text(read(find(panel,'.inv-level')),x+w-245,y+16,14,gold,59,'left');
  text(read(find(panel,'.fit-rating')),x+w-180,y+16,14,muted,84,'left');
  if(!open.hidden)button(open,x+w-91,y,91,32,'V   Outfit');
  const half=(w-18)/2;
  meter(ui,find(panel,'.inv-health'),x,y+51,half,'#d27151');
  meter(ui,find(panel,'.inv-mana'),x+half+18,y+51,half,'#5895ac');
  text('E Q U I P M E N T',x,y+90,12,gold,w,'left');
  const gear=find(panel,'.inv-equipment');
  const stageEl=find(gear,'.fit-stage');
  for(const el of all(gear,'.inv-slot')){
    const col=Number(el.style.getPropertyValue('--fit-column'))-1;
    const row=Number(el.style.getPropertyValue('--fit-row'))-1;
    const px=x+stepX*col+(stepX-size)/2,py=y+105+stepY*row+(stepY-size)/2;
    tile(ui,el,px,py,size,size);
  }
  if(stageEl){
    const canvas=find(stageEl,'canvas'),rect=portraitBounds(canvas,W,H);
    const {x,y,width,height}=rect;
    hit(stageEl,x,y,width,height+39);
    stage(ui,canvas,rect);
    controls(ui,stageEl,x,y+height+5,width);
  }
  box(x,bottom-75,w,1,rule,null);
  all(panel,'.inv-stats dt').forEach((dt,i)=>{
    const left=x+Math.floor(i/3)*(half+18),cy=bottom-58+(i%3)*24;
    text(read(dt),left,cy,15,muted,half-51,'left');
    text(read(dt.nextElementSibling),left+half,cy,15,ivory,48,'right',true);
  });
}
function scrollRegion(ui,el,x,top,w,bottom,paint){
  const {g,box,scale,hit}=ui;
  const h=bottom-top;
  hit(el,x,top,w,h);
  el.dataset.nativeScroll='';
  el.nativeScale=scale;
  g.save();
  g.beginPath();g.rect(x,top,w,h);g.clip();
  const scroll=el.scrollTop;
  const depth=paint(top-scroll)+scroll-top;
  const max=el.nativeScrollMax=Math.max(0,depth-h);
  if(scroll>max){el.scrollTop=max;window.invalidateOverlay();}
  if(max>0){
    const thumb=Math.max(26,h*h/depth);
    box(x+w-4,top,4,h,'#324239',null);
    box(x+w-4,top+scroll/max*(h-thumb),4,thumb,gold,null);
  }
  g.restore();
}
function grid(ui,el,x,y,w,bottom){
  const items=all(el,'.inv-slot');
  const cols=Math.max(1,Math.floor((w-6)/51)),pitch=(w-6)/cols;
  // The original loot handler reads the number of laid-out columns.
  if(el.closest('.loot-window')&&el.nativeColumns!==cols){
    el.nativeColumns=cols;
    el.style.gridTemplateColumns=Array(cols).fill(Math.round(pitch)+'px').join(' ');
  }
  // The game's arrow handlers focus the next tile. Keep it visible as the
  // wearer moves through a pack larger than the viewport.
  if(el.lastFocus!==document.activeElement){
    el.lastFocus=document.activeElement;
    const index=items.indexOf(document.activeElement);
    if(index>=0){
      const row=pitch*Math.floor(index/cols);
      el.scrollTop=clamp(el.scrollTop,Math.max(0,row+pitch-(bottom-y)),row);
    }
  }
  scrollRegion(ui,el,x,y,w,bottom,top=>{
    if(!items.length)ui.text(read(find(el,'.inv-empty')),x+w/2,top+39,16,muted,w);
    items.forEach((item,i)=>tile(ui,item,x+(i%cols)*pitch,top+pitch*Math.floor(i/cols),pitch-5,pitch-5,y,bottom));
    return top+pitch*Math.ceil(items.length/cols);
  });
}
function bags(ui,r){
  const {dialog:d,text,button,box,hit}=ui;
  const {bag:x,top,carry:w,bottom}=r;
  const party=find(d,'.inv-party'),pack=find(d,'.inv-pack'),quick=find(d,'.quick-editor');
  let y=top;
  if(!party.hidden){
    const people=all(party,'button'),span=Math.min(111,w/people.length);
    box(x,y+36,w,1,rule,null);
    people.forEach((el,i)=>{
      const px=x+i*span;
      const selected=active(el),hover=ui.input.isOver(el)||document.activeElement===el;
      if(selected||hover)box(px,y,span-3,36,'#243432',null);
      if(selected||el.matches('.inv-target'))box(px,y+34,span-3,3,selected?gold:aqua,null);
      if(el.matches('.inv-injured'))box(px+3,y+30,(span-9)*parseFloat(el.style.getPropertyValue('--life'))/100,2,'#d27151',null);
      text(read(el),px+(span-3)/2,y+17,16,selected?gold:ivory,span-10);
      hit(el,px,y,span-3,36);
    });
    y+=49;
  }
  const limit=quick&&!quick.hidden?bottom-119:bottom;
  hit(pack,x,y,w,limit-y);
  if(pack.matches('.inv-target'))box(x-5,y-5,w+10,limit-y+10,null,aqua);
  text(read(find(pack,'h3')),x,y+17,21,ivory,105,'left');
  field(ui,find(pack,'input'),x+111,y,w-219,34);
  const sort=find(pack,'select');
  button(sort,x+w-100,y,100,34,read(sort.selectedOptions[0])+'   ▾');
  grid(ui,find(pack,'.inv-grid'),x,y+48,w,limit);
  if(!quick||quick.hidden)return;
  box(x,bottom-105,w,1,rule,null);
  text(read(find(quick,'.quick-caption strong')),x,bottom-85,17,gold,w/2,'left');
  text(read(find(quick,'.quick-caption span')),x+w,bottom-85,14,muted,w/2,'right');
  const slots=all(quick,'.quick-cell'),pitch=(w+5)/slots.length;
  slots.forEach((el,i)=>tile(ui,el,x+i*pitch,bottom-67,pitch-5,45));
  text(read(find(quick,'.quick-message')),x,bottom-7,14,muted,w,'left');
}
function actions(ui,parent,x,w,bottom){
  const buttons=all(parent,'button,select').filter(el=>!el.hidden);
  const rows=[];
  for(const el of buttons){
    const row=rows.at(-1);
    if(el.tagName==='SELECT'||row?.length!==1||row[0].tagName==='SELECT')rows.push([el]);
    else row.push(el);
  }
  rows.forEach((row,i)=>{
    const span=(w+5)/row.length;
    row.forEach((el,j)=>{
      const select=el.tagName==='SELECT';
      const label=select?read(el.options[0])+'    ▾':read(el);
      ui.button(el,x+j*span,bottom-(rows.length-i)*42+4,span-5,38,label,el.dataset.action==='equip');
    });
  });
  return bottom-rows.length*42;
}
function artwork(ui,el,x,y,size,top,limit){
  const inspect=el.tagName==='BUTTON';
  const {g,hit,box,input}=ui;
  g.save();
  g.strokeStyle=input.isOver(el)||el===document.activeElement?gold:'#827348';
  g.beginPath();g.arc(x+size/2,y+size/2,size/2,0,Math.PI*2);g.stroke();
  g.translate(x+size/2,y+size/2);g.rotate(Math.PI*.25);
  g.strokeRect(-size*.359,-size*.359,size*.718,size*.718);
  g.restore();
  picture(ui,el,x+size*.12,y+size*.12,size*.76,size*.76);
  if(inspect){
    box(x+size-20,y+size-20,24,24,'#122022',gold);
    glyph(g,el,x+size-8,y+size-8,17,gold);
    hit(el,x,y,size,size,top,limit);
  }
}
function details(ui,r){
  const {dialog:d,text,button,box}=ui;
  const parent=find(d,'.inv-details'),art=find(parent,'.inv-art'),verbs=find(parent,'.inv-actions');
  const {side:x,top,info:w,bottom}=r;
  const limit=verbs?actions(ui,verbs,x,w,bottom)-10:bottom;
  scrollRegion(ui,parent,x,top,w,limit,y=>{
    const width=w-8,cx=x+width/2;
    if(art){
      const size=100;
      artwork(ui,art,cx-size/2,y+5,size,top,limit);
      y+=size+21;
    }
    text(read(find(parent,'h3,.inv-empty')),cx,y+15,22,ivory,width);
    text(read(find(parent,'.inv-location')),cx,y+44,15,gold,width);
    box(x,y+61,width,1,rule,null);
    y=itemStats(ui,parent,x,y+68,width,26)+6;
    if(find(parent,'.inv-contents')){
      text(read(find(parent,'.inv-contents h4')),x,y+14,16,gold,width,'left');
      y+=30;
      for(const el of all(parent,'.inv-contents button')){
        button(el,x,y,width,29,read(el),false,top,limit);
        y+=33;
      }
    }
    for(const item of all(parent,'.inv-selection li')){
      text(read(item.firstChild),x,y+12,15,ivory,width-72,'left');
      text(read(item.lastChild),x+width,y+12,15,muted,70,'right');
      y+=25;
    }
    return y;
  });
}
function tooltip(ui){
  const {dialog:d,input,scale,box,text,W,H}=ui;
  if(input.drag||input.menu)return;
  const anchor=find(d,'[aria-describedby=item-preview]')||input.hover;
  if(!anchor?.nativeRect||!d.contains(anchor))return;
  const tip=find(d,'.inv-tip'),r=anchor.nativeRect;
  const label=!tip&&anchor.matches('.inv-slot,.quick-cell,[data-member],.inv-art')?anchor.title:'';
  if(!tip&&!label)return;
  const w=256;
  const lines=label?ui.lines(label,w-22,14):[];
  const height=tip?85+all(tip,'dt').length*22+all(tip,'.inv-compare,.inv-examine,.inv-note,.inv-warning').length*27:14+lines.length*19;
  const x=clamp(r.left/scale,8,W-w-8),y=r.top/scale>height+15?r.top/scale-height-8:Math.min(H-height-8,r.bottom/scale+8);
  box(x,y,w,height,'#081317fc','#cda665');
  if(tip){
    text(read(find(tip,'strong')),x+w/2,y+21,17,ivory,w-20,'center',true);
    text(read(find(tip,'.inv-location')),x+w/2,y+43,14,gold,w-20);
    box(x+12,y+57,w-24,1,rule,null);
    itemStats(ui,tip,x+14,y+65,w-28,22);
  }else lines.forEach((line,i)=>text(line,x+w/2,y+17+i*19,14,ivory,w-22));
}
function inventory(ui){
  const {W,H,dialog:d,button,box,text,g}=ui;
  const r=layout(W,H),{x,y,w,h,left,top,bottom,bag,side}=r;
  panel(ui,x,y,w,h);
  glyph(g,find(d,'h2'),left+16,y+35,30,gold);
  text(read(find(d,'h2')),left+41,y+35,30,ivory,320,'left');
  const mass=find(d,'.inv-mass');
  meter(ui,mass,x+w-459,y+29,292,mass.matches('.inv-over')?'#ef8564':gold);
  button(find(d,'.inv-close'),x+w-141,y+17,117,36,'Esc   Close');
  box(left,y+61,w-48,1,rule,null);
  box(left,bottom+14,w-48,1,rule,null);
  for(const px of [bag-16,side-16])box(px,top,1,bottom-top,rule,null);
  profile(ui,r);bags(ui,r);details(ui,r);
  const trial=read(find(d,'.fit-message')),notice=read(find(d,'.inv-message'));
  const tip=read(find(d,'.inv-hint'));
  text(trial||notice||tip,W/2,bottom+33,15,trial||notice?gold:muted,w-64);
  tooltip(ui);
}

function loot(ui){
  const {dialog:d,W,H,box,button,text,g,hit}=ui;
  const panels=all(d,'.loot-panel').filter(el=>!el.hidden);
  const w=panels.length===1?598:Math.min(W-56,1110),h=Math.min(H-54,733);
  const x=(W-w)/2,y=(H-h)/2,width=(w-48-34*(panels.length-1))/panels.length;
  const bottom=y+h-68;
  panel(ui,x,y,w,h);
  panels.forEach((section,i)=>{
    const sx=x+24+i*(width+34);
    const source=section.matches('.loot-source');
    hit(section,sx-10,y+10,width+20,h-70);
    if(section.matches('.inv-target'))box(sx-10,y+10,width+20,h-70,null,aqua);
    glyph(g,section,sx+20,y+48,36,gold);
    text(read(find(section,'h4')),sx+51,y+28,14,gold,width-198,'left');
    text(read(find(section,'h2')),sx+51,y+55,23,ivory,width-198,'left');
    box(sx,y+84,width,1,rule,null);
    if(source){
      button(find(section,'.inv-close'),sx+width-115,y+26,115,36);
      const legend=find(section,'.loot-legend');
      if(!legend.hidden){
        text(read(legend.firstElementChild),sx,y+116,17,gold,width/2,'left');
        text(read(legend.lastElementChild),sx+width,y+116,15,muted,width/2,'right');
      }else{
        const empty=find(section,'.loot-empty');
        text(read(empty.firstElementChild),sx+width/2,y+h/2-27,24,gold,width);
        text(read(empty.lastElementChild),sx+width/2,y+h/2+12,16,muted,width);
      }
      const footer=all(section,'footer button').filter(el=>!el.hidden);
      const col=(width+6)/footer.length;
      footer.forEach((el,n)=>button(el,sx+n*col,bottom-39,col-6,39,read(el),el.matches('.inv-take-all')));
    }else{
      box(sx-17,y+23,1,h-89,rule,null);
      field(ui,find(section,'input'),sx,y+99,width,34);
    }
    const selected=find(section,'.loot-selection');
    const base=source?bottom-55:bottom;
    const limit=selected.hidden?base:base-167;
    const items=find(section,'.inv-grid');
    if(!items.hidden)grid(ui,items,sx,y+147,width,limit);
    if(selected.hidden)return;
    box(sx,limit+7,width,1,rule,null);
    artwork(ui,find(selected,'.inv-glance'),sx+8,limit+28,89);
    const info=find(selected,'.loot-item-info'),left=sx+118;
    const actions=all(selected,'button[data-action],select');
    const span=(width-112)/2;
    text(read(info.firstElementChild),left,limit+30,20,ivory,width-122,'left');
    text(read(info.children[1]),left,limit+55,15,muted,width-122,'left');
    const warning=read(find(info,'.inv-warning'));
    if(warning)text(warning,left,limit+75,14,'#ffad86',width-122,'left');
    actions.forEach((el,n)=>{
      const label=el.tagName==='SELECT'?read(el.options[0])+'   ▾':read(el);
      button(el,left+n%2*span,base-34-36*(Math.ceil(actions.length/2)-1-Math.floor(n/2)),span-6,32,label,n===0);
    });
  });
  box(x+24,bottom+17,w-48,1,rule,null);
  text(read(find(d,'.loot-weight')),x+24,bottom+39,15,muted,w*.54,'left');
  text(read(find(d,'.inv-message')),x+w-24,bottom+39,15,gold,w*.36,'right');
  tooltip(ui);
}

function inscription(ui){
  const {dialog:d,W,H,button,text,lines,box}=ui,w=700,h=Math.min(H-70,770);
  const x=(W-w)/2,y=(H-h)/2,left=x+27,width=w-54;
  panel(ui,x,y,w,h);
  text(read(find(d,'h2')),left,y+39,24,ivory,width-152,'left');
  button(find(d,'.inv-close'),x+w-146,y+22,119,36);
  const verse=lines(read(find(d,'.plaque-verse')),width,19);
  verse.forEach((line,i)=>text(line,W/2,y+93+24*i,19,gold,width));
  const top=y+100+verse.length*24;
  text(read(find(d,'h3')),left,top+16,17,ivory,width/2,'left');
  field(ui,find(d,'input'),W/2,top,width/2,34);
  grid(ui,find(d,'.inv-grid'),left,top+53,width,y+h-94);
  box(left,y+h-84,width,1,rule,null);
  const status=find(d,'[role=status]');
  const note=[...status.childNodes].map(read).join('   ·   ');
  lines(note,width-160,15).forEach((line,i)=>text(line,left,y+h-53+i*18,15,muted,width-160,'left'));
  button(find(d,'.plaque-place'),x+w-168,y+h-64,141,39);
  tooltip(ui);
}

export function paintInventory(ui){
  const d=ui.dialog;
  if(d.id==='adventure')adventure(ui);
  else if(d.matches('.fit-full'))outfit(ui);
  else if(d.matches('.inspect-item'))inspect(ui);
  else if(d.matches('.loot-window'))loot(ui);
  else if(d.matches('.plaque-pack'))inscription(ui);
  else inventory(ui);
  return 0;
}
