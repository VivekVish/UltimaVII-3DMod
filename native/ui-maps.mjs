// Pixel layouts for atlas.css and cloth-map.css. The original map owns the
// terrain, survey, course, pins, routing and gestures. Paint its live layers
// with the same projection and report viewport coordinates to its handlers.
import {Path2D} from '@napi-rs/canvas';
import {chrome,gold,ivory,system} from './ui-chrome.mjs';

const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const visible=el=>el&&!el.closest('[hidden]');
const pressed=el=>el.getAttribute('aria-pressed')==='true';
const read=el=>el?.textContent.trim()||'';
const font=(size,style='')=>style+' '+size+'px Georgia,serif';
const length=(value,scale)=>value.endsWith('%')?parseFloat(value)*scale/100:parseFloat(value)||0;
const rad=deg=>deg*Math.PI/180;

function fill(g,x,y,w,h,color,border){
  if(color){g.fillStyle=color;g.fillRect(x,y,w,h);}
  if(border){g.lineWidth=1;g.strokeStyle=border;g.strokeRect(x+.5,y+.5,w-1,h-1);}
}
function gradient(g,x,y,w,h,...stops){
  const ramp=g.createLinearGradient(x,y,x+w,y+h);
  for(const [at,color] of stops)ramp.addColorStop(at,color);
  return ramp;
}
function disc(g,x,y,r,color,edge,weight=1){
  g.beginPath();g.arc(x,y,r,0,Math.PI*2);
  if(color){g.fillStyle=color;g.fill();}
  if(edge){g.strokeStyle=edge;g.lineWidth=weight;g.stroke();}
}
function label(g,text,x,y,size,color=ivory,style='',tracking=0,limit=0){
  g.font=font(size,style);
  g.fillStyle=color;
  if(tracking)g.letterSpacing=tracking+'px';
  if(limit>0)g.fillText(text,x,y,limit);
  else g.fillText(text,x,y);
  if(tracking)g.letterSpacing='0px';
}
function measure(g,text,size,style=''){
  g.font=font(size,style);
  return g.measureText(text).width;
}
function wrap(g,text,size,width,style='',balance=false){
  g.font=font(size,style);
  let line='';
  const rows=[];
  for(const word of text.split(/\s+|(?<=-)/)){
    const next=line?(line.endsWith('-')?line:line+' ')+word:word;
    if(line&&g.measureText(next).width>width){
      rows.push(line);
      line=word;
    }else line=next;
  }
  if(line)rows.push(line);
  if(balance&&rows.length>1){
    // Match text-wrap:balance on short legend readings.
    let low=0,high=width;
    for(let i=0;i<8;i++){
      const middle=(low+high)/2,trial=wrap(g,text,size,middle,style);
      if(trial.length>rows.length)low=middle;
      else high=middle;
    }
    return wrap(g,text,size,high,style);
  }
  return rows;
}

// Render just the path, group and circle elements in the game's own
// vehicle-pins.js and cloth-ink.js icons, including their local transforms.
export function emblem(g,svg,x,y,w,h,color,solid=false,weight=1.3){
  if(!svg)return;
  const [vx,vy,vw,vh]=svg.getAttribute('viewBox').split(/\s+/).map(Number);
  g.save();g.translate(x,y);g.scale(w/vw,h/vh);g.translate(-vx,-vy);
  g.lineJoin='round';
  function visit(el,stroke,inside){
    g.save();
    const attr=name=>el.getAttribute(name);
    const transform=attr('transform');
    if(transform){
      const [a,b,c]=transform.slice(transform.indexOf('(')+1,-1).split(/[\s,]+/).map(Number);
      if(transform.startsWith('translate'))g.translate(a,b);
      else if(transform.startsWith('rotate')){g.translate(b,c);g.rotate(rad(a));g.translate(-b,-c);}
    }
    if(attr('stroke-width'))g.lineWidth=+attr('stroke-width');
    if(attr('stroke-linecap'))g.lineCap=attr('stroke-linecap');
    stroke=attr('stroke')||stroke;
    inside=attr('fill')||inside;
    const type=el.tagName.toLowerCase();
    if(type==='path'||type==='circle'){
      const path=new Path2D(attr('d')||'');
      if(type==='circle')path.arc(+attr('cx'),+attr('cy'),+attr('r'),0,2*Math.PI);
      if(inside&&inside!=='none'){
        g.globalAlpha=Number(attr('fill-opacity')??1);
        g.fillStyle=inside==='currentColor'?color:inside;
        g.fill(path,attr('fill-rule')||'nonzero');
        g.globalAlpha=1;
      }
      if(stroke&&stroke!=='none'){
        g.strokeStyle=stroke==='currentColor'?color:stroke;
        g.stroke(path);
      }
    }
    for(const child of el.children)visit(child,stroke,inside);
    g.restore();
  }
  g.lineWidth=weight;
  visit(svg,color,solid?color:'none');
  g.restore();
}

function control(ui,el,cx,y,w,h,size,kind=''){
  const {g,input,hit}=ui;
  const x=cx-w/2;
  const hover=!el.disabled&&input.isOver(el),cloth=ui.dialog.id==='clothMap';
  const key=read(el.querySelector('kbd')).toUpperCase();
  let title=(key?el.firstChild.textContent:el.textContent).trim();
  let bg=cloth?'#bb8e3b0f':null,edge=cloth?'#997541':'#987843',color=cloth?'#ffe4ae':ivory;
  let spacing=0;
  if(kind==='gold'){
    bg=gradient(g,x,y,0,h,[0,'#1e2826ab'],[1,'#0c171bf2']);
    edge='#bb9455';color='#ffecc2';
    title=title.toUpperCase();spacing=size*.18;
  }else if(kind==='page'){bg='#a7854421';edge='#bd9958';color='#ffe0a3';}
  else if(kind==='gate'){bg='#70559a42';edge='#b5a1db';color='#e9dbff';}
  else if(kind==='crew'){bg='#234640';edge='#90c4bb';color='#c0fae5';}
  else if(kind==='route'){bg=hover?'#ffdf9f':'#eacb8c';edge='#ffe2a3';color='#231a0e';}
  else if(kind==='plain'){bg=edge=null;color=cloth?'#ffe4ae':gold;}
  else if(kind==='floor'){
    title=el.options[el.selectedIndex]?.textContent||'';
    bg='#19282c';color='#ffe0a3';
  }
  g.save();
  if(el.disabled)g.globalAlpha*=.45;
  if(hover&&kind!=='route'){
    color='white';
    if(kind==='gold')fill(g,x,y,w,h,'#c19043');
    else if(kind==='gate')bg='#8064ad70';
    else if(kind==='crew')bg='#2e5850';
    else if(kind==='page'||cloth)bg='#af895333';
    g.shadowBlur=9;g.shadowColor='#f5c57f';
  }
  fill(g,x,y,w,h,bg,edge);
  if(kind==='gold')fill(g,x+4,y+4,w-8,h-8,null,'#cfa66859');
  if(kind==='route')fill(g,x+2,y+2,w-4,h-4,null,'#9b7143');
  const mid=y+h/2;
  if(kind==='floor')label(g,'▾',x+w-12,mid,13,color);
  let offset=0;
  if(el.id==='findCarpet'){
    offset=30;
    g.save();
    g.translate(cx-measure(g,title,size)/2-4,mid);
    g.rotate(rad(-24));
    fill(g,-11,-6,22,12,'#253968','#ffe0a0');
    fill(g,-9,-6,18,12,null,'#ffe0a0');
    disc(g,0,0,3,'#ffde8a');
    g.restore();
  }
  if(key){
    const inset=kind==='route'?4:6;
    g.font='13px '+system;
    const kw=g.measureText(key).width+2*inset+2;
    const tw=Math.min(w-kw-15,measure(g,title,size)+title.length*spacing);
    const kx=cx+(tw+7-kw)/2;
    fill(g,kx,mid-12,kw,23,kind==='route'?'#fff1':'#081112ab',kind==='route'?'#996d38':'#ffffff77');
    g.font='13px '+system;
    g.fillStyle=color;g.fillText(key,kx+kw/2,mid-1);
    label(g,title,cx-(kw+7)/2,mid,size,color,'',spacing,tw);
  }else label(g,title,cx+offset/2,mid,size,color,'',0,w-10-offset-(kind==='floor'?14:0));
  g.restore();
  hit(el,x,y,w,h);
}

function zoomRow(ui,buttons,x,y,width,h,size,cloth=false,compact=false){
  const gap=cloth?5:compact?4:6;
  const widths=buttons.map(el=>cloth?(el.dataset.act==='fit'?3.69:2.52)*size:
    Math.max(compact?30:0,measure(ui.g,read(el),size)+size*(compact?.76:1.4)+2));
  const span=widths.reduce((a,b)=>a+b,0)+gap*(buttons.length-1);
  const scale=Math.min(1,width/span);
  let left=x+(width-span*scale)/2;
  buttons.forEach((el,i)=>{
    const w=widths[i]*scale;
    control(ui,el,left+w/2,y,w,h,cloth?size*(i===1?.9:1.12):size);
    left+=w+gap*scale;
  });
}


function atlasLegend(ui,x,y,w,h,stacked){
  const {g,dialog,W,H}=ui;
  const get=id=>dialog.querySelector('#'+id);
  const compact=H<=650,low=H<=430;
  const pad=stacked?0:clamp(W*.02,16,40);
  const width=w-2*pad;
  const col=stacked?(width-8)/2:width;
  const base=stacked?clamp(W*.04,13,16):low?14:16;
  const normal=clamp(W*.0105,13,17),body=clamp(W*.0105,13,18);
  const large=stacked?base:low?15:clamp(W*.013,16,22);
  const route=visible(get('followRoute')),road=read(get('roadInfo'));
  const extra=visible(get('findCarpet'))||visible(get('caveExit'));
  const rows=[];
  function add(height,draw,wide=false){
    const row=rows.at(-1);
    if(stacked&&!wide&&row&&row.count===1){
      row.cells.push(draw);row.count++;row.height=Math.max(row.height,height);
    }else rows.push({height,cells:[draw],count:wide?2:1});
  }
  const gap=n=>{if(n>0&&!stacked)add(n,()=>{});};
  function paragraph(text,size,color=ivory,style='',ratio=1.2,wide=false){
    const lines=wrap(g,text,size,wide?width:col,style,size===large);
    const line=size*ratio;
    add(line*lines.length,(cx,top,span,scale)=>{
      lines.forEach((s,i)=>label(g,s,cx,top+(i+.5)*line*scale,size*scale,color,style,0,span));
    },wide);
  }
  if(!stacked&&!low){
    const heading=clamp(W*.021,18,36);
    add(heading*1.2,(cx,top,span,scale)=>
      label(g,read(dialog.querySelector('h2')).toUpperCase(),cx,top+heading*.6*scale,
        heading*scale,ivory,'',heading*.16*scale,span));
    gap(H*(H<=750?.015:.02));
  }
  const legends=dialog.querySelectorAll('.atlasLegend');
  function legend(index){
    const start=stacked||low&&!index?0:H<=630&&road?6.6:H*(compact?.012:route||H<=750?.014:.026);
    const end=stacked?0:H<=630&&road?3.3:H*(compact?.012:H<=750?.0075:.01);
    const size=stacked?10:11;
    add(start+size*1.2+end,(cx,top,span,scale)=>{
      if(start)fill(g,cx-span/2,top,span,1,'#bb94556b');
      label(g,read(legends[index]).toUpperCase(),cx,top+(start+.6*size)*scale,
        size*scale,gold,'',.18*size*scale,span);
    });
  }
  legend(0);
  if(stacked)legend(1);
  paragraph(read(get('currentPlace')),large);
  gap(H*(route?.013:compact?.014:H<=750?.015:.03));
  if(!stacked)legend(1);
  paragraph(read(get('destination')),large);
  function action(el,height,size,kind='',fixed){
    if(!visible(el))return;
    const ideal=fixed??measure(g,read(el),size)+(kind==='gold'?65:kind==='route'?46:
      kind==='floor'?90:el.id==='findCarpet'?45:20);
    const target=stacked?40:height;
    add(target,(cx,top,span,scale)=>control(ui,el,cx,top,
      stacked?span:Math.min(span,ideal),target*scale,size*scale,kind));
  }
  if(visible(get('waypointFloor'))){
    gap(normal*.35);action(get('waypointFloor'),normal*1.9+2,normal,'floor');
  }
  if(road){
    const r=clamp(W*.011,13,17);
    gap(.4*r);paragraph(road,r,'#cfc0a6','italic',1.2,!route);gap(.4*r);
  }
  if(route){
    action(get('followRoute'),base*2.3+2,base,'route');
    if(H<=630)gap(10);
  }
  const gate=get('openPlayerGate'),crew=get('openCrew');
  if(!stacked&&!extra&&!visible(get('waypointFloor'))&&!(H<=630&&road)&&!(H<=750&&(visible(gate)||visible(crew)))){
    const margin=body*(compact?.45:route?.7:1);
    gap(margin);
    paragraph(read(dialog.querySelector('p')),body,'#cbcab8','',1.45);
    gap(margin);
  }
  action(get('localMap'),base*2.1+2,base,'page',200);
  if(visible(gate)){
    gap(.4*base);
    action(gate,base*2.1+2,base,'gate',200);
  }
  if(visible(crew)){
    gap(.4*base);
    action(crew,base*2.1+2,base,'crew',200);
  }
  const zoomH=stacked?40:base*1.9+2;
  gap(.01*H);
  add(zoomH,(cx,top,span,scale)=>zoomRow(ui,[...dialog.querySelectorAll('.zoom button')],
    cx-span/2,top,span,zoomH*scale,base*scale,false,stacked));
  gap(.01*H);
  for(const item of ['findCarpet','caveExit'])action(get(item),normal*2.1,normal,'plain');
  if(!(extra&&get('clearPin').disabled))action(get('clearPin'),base*2.4,base,'plain');
  gap(compact?H*.01:H<=750?base*.75:base*1.5);
  const keySize=clamp(W*.0106,13,22);
  action(dialog.querySelector('form .gold'),keySize*(low?2.3:2.8)+2,keySize,'gold',keySize*8.1+28);
  const gutter=stacked?8:0;
  const natural=rows.reduce((total,row)=>total+row.height+gutter,-gutter);
  if(h===undefined)return natural;
  const scale=Math.min(1,h/natural);
  let top=y+(h-scale*natural)/2;
  for(const row of rows){
    const span=row.cells.length===1?width:col;
    row.cells.forEach((draw,i)=>draw(x+pad+span/2+i*(span+8),top,span,scale));
    top+=(row.height+gutter)*scale;
  }
}

function clothLegend(ui,x,y,w,h,stacked){
  const {g,W,H,dialog,hit}=ui;
  const compact=H<=625||W<=850,low=!stacked&&H<=450;
  const size=stacked?clamp(W*.02,12,18):low?12:compact?13:clamp(Math.min(H*.018,W*.0132),14,22);
  const padding=size*(compact||stacked?.85:1.3),gap=stacked?size*.45:compact?5:Math.min(H*.01,.8*size);
  const width=w-2*padding,cw=stacked?(width-gap)/2:width;
  const find=selector=>dialog.querySelector(selector);
  const get=act=>find('[data-act="'+act+'"]');
  const groups=[];
  let group;
  function begin(){
    group={height:0,items:[]};
    groups.push(group);
    if(stacked||groups.length>3||groups.length===1)return;
    const space=compact?.6*size:Math.min(.02*H,size*1.4);
    add(space,(cx,top)=>{
      const left=cx-cw/2;
      fill(g,left,top,cw,1,gradient(g,left,top,cw,0,[0,'#bb935500'],[.5,'#bb9355'],[1,'#bb935500']));
    });
  }
  function add(height,draw){
    group.items.push({y:group.height,draw});group.height+=height;
  }
  const space=dy=>{group.height+=dy;};
  function paragraph(selector,px,ink=ivory,ratio=1.4,tracking=0){
    const words=read(find(selector));
    const text=tracking?words.toUpperCase():words;
    const lines=wrap(g,text,px,cw,'',true);
    add(lines.length*px*ratio,(cx,top,scale)=>lines.forEach((s,i)=>
      label(g,s,cx,top+(i+.5)*px*ratio*scale,px*scale,ink,'',px*tracking*scale,cw)));
  }
  function small(selector){if(!low)paragraph(selector,.75*size,'#e5bb77',1,.19);}
  function button(act,kind='',ratio=1){
    const el=get(act);
    if(!visible(el))return;
    const px=size*ratio;
    const natural=measure(g,read(el),px)+(kind==='gold'?5.25:el.querySelector('kbd')?3.2:1.6)*px+2;
    const controlH=(kind==='gold'?2.44:kind==='plain'?1.95:2.14)*px+2;
    add(controlH,(cx,top,scale)=>control(ui,el,cx,top,Math.min(cw,natural),controlH*scale,px*scale,kind));
  }
  if(!stacked){
    begin();small('header small');
    if(!low)space(.4*size);
    const title=size*(low?1.45:2);
    add(title*1.15,(cx,top,scale)=>chrome(ui).caps(read(find('header h2')),cx,
      top+title*.575*scale,title*scale,'#ffedc0',cw,'center',.03));
  }
  const margin=(stacked?.23:compact?.25:.44)*size;
  begin();
  if(!compact&&!stacked){
    const glyphH=Math.min(H*.1,6.5*size);
    add(glyphH+.6*size,(cx,top,scale)=>{
      const sh=glyphH*scale,sw=sh*116/88;
      emblem(g,find('.cloth-reading svg'),cx-sw/2,top,sw,sh,'#ddb46f');
    });
  }
  small('.cloth-reading small');space(margin);
  paragraph('.cloth-reading p',size*(visible(get('locate'))?1.2:stacked?.96:1),'#dfd8c3');
  space(margin);button('locate');
  begin();small('.cloth-mark small');space(size*(compact||stacked?.3:.55));
  paragraph('.cloth-mark strong',size*(stacked?1.08:compact?1.16:1.28),ivory,1.3);
  space(margin);paragraph('.cloth-mark p',size*(stacked?.96:1),'#dfd8c3');
  space(margin);
  button('atlas');
  button('mark',visible(get('atlas'))?'plain':'',visible(get('atlas'))?.92:1);
  begin();
  add(size*2.25,(cx,top,scale)=>zoomRow(ui,['out','fit','in'].map(get),
    cx-cw/2,top,cw,size*2.25*scale,size*scale,true));
  if(!compact&&!stacked){
    space(margin);paragraph('.cloth-scale p',size*.9,'#c5b899');
  }
  begin();button('close','gold',.86);
  const rows=stacked?[groups.slice(0,2),groups.slice(2)]:groups.map(item=>[item]);
  const height=row=>Math.max(...row.map(cell=>cell.height));
  const natural=2*padding+rows.reduce((total,row)=>total+height(row)+gap,-gap);
  if(h===undefined)return natural;
  const scale=Math.min(1,h/natural),rest=low?0:(h-natural*scale)/(rows.length+1);
  const ramp=g.createRadialGradient(x+w/2,y+h*.22,0,x+w/2,y+h*.22,h*.75);
  ramp.addColorStop(0,'#283535fa');ramp.addColorStop(.62,'#101c1cfa');ramp.addColorStop(1,'#101818f7');
  fill(g,x,y,w,h,ramp,'#ba9453');
  fill(g,x+4,y+4,w-8,h-8,null,'#946d3666');
  fill(g,x,y,w,h,gradient(g,x,y,w,0,[0,'#060f1187'],[.12,'#060f1100'],[.88,'#060f1100'],[1,'#060f1187']));
  hit(find('.cloth-legend'),x,y,w,h);
  let top=y+padding*scale+rest;
  for(const row of rows){
    row.forEach((cell,i)=>{
      const dy=top+(height(row)-cell.height)*scale/2;
      for(const item of cell.items)item.draw(x+padding+cw/2+i*(cw+gap),dy+item.y*scale,scale);
    });
    top+=(height(row)+gap)*scale+rest;
  }
}


function diamond(g,x,y,side,bg,border,weight=1){
  g.save();g.translate(x,y);g.rotate(Math.PI/4);
  const a=side/2;
  fill(g,-a,-a,side,side,bg);
  if(border){g.strokeStyle=border;g.lineWidth=weight;g.strokeRect(-a,-a,side,side);}
  g.restore();
}
function arrow(g,x,y,angle,w,h,outer,inner){
  g.save();g.translate(x,y);g.rotate(angle);
  for(const color of [outer,inner]){
    g.fillStyle=color;g.beginPath();
    g.moveTo(0,-h/2);g.lineTo(w/2,h/2);g.lineTo(0,h*.23);g.lineTo(-w/2,h/2);g.fill();
    w-=8;h-=12;g.translate(0,-1);
  }
  g.restore();
}
function compass(g,x,y,size){
  const r=Math.max(16,size*.035),cx=x+size*.96-r,cy=y+size*.04+r;
  disc(g,cx,cy,r,'#19221dc9','#d6bd83a6');
  g.save();g.translate(cx,cy);
  for(let i=0;i<4;i++){
    g.fillStyle=gradient(g,0,0,0,r*.3,[0,'#ad8951'],[.5,'#ad8951'],[.5,'#ffe4b0'],[1,'#ffe4b0']);
    g.beginPath();g.moveTo(-r*.8,0);g.lineTo(0,-r*.17);g.lineTo(0,r*.17);g.fill();
    g.rotate(Math.PI/2);
  }
  g.restore();label(g,'N',cx,cy-r,12,'#ffe7b1');
}
function overlays(g,field,x,y,size,W){
  const ruler=field.querySelector('.atlas-scale'),toxic=field.querySelector('.atlas-poison');
  g.save();g.shadowColor='#08160f';g.shadowBlur=3;g.shadowOffsetY=1;
  if(visible(ruler)){
    const w=length(ruler.style.width,size),a=x+size*.04,b=y+size*.97;
    label(g,read(ruler),a+w/2,b-12,13,'#fff6dd');
    fill(g,a,b-2,w,2,'#fff6dd');fill(g,a,b-7,1,6,'#fff6dd');fill(g,a+w-1,b-7,1,6,'#fff6dd');
  }
  if(visible(toxic)){
    const s=clamp(W*.01,11,15),w=measure(g,read(toxic),s)+2*s+18,h=s*1.1+12;
    const a=x+size*.965-w-18,b=y+size*.965-h-18;
    fill(g,a,b,w,h,'#1a211eed','#d6bd838c');
    label(g,read(toxic),a+w/2+s,b+h/2,s,'#ffe6c1');
    g.shadowColor='transparent';g.translate(a+8,b+6);
    fill(g,0,0,1.15*s,.8*s,'#8c4033','#ffd7b782');
    for(let i=0;i<3;i++){
      g.beginPath();g.moveTo(1+s*.34*i,.74*s);g.lineTo((.45+.3*i)*s,1);
      g.strokeStyle='#ffc9a2';g.stroke();
    }
  }
  g.restore();
}
function folds(g,x,y,size){
  fill(g,x,y,size,size,gradient(g,x,y,size,0,
    [0,'#28160300'],[.3,'#28160300'],[.329,'#28160310'],[.332,'#140e0226'],[.335,'#fffae01c'],
    [.35,'#fffae000'],[.63,'#35160900'],[.665,'#3516091b'],[.669,'#fff5ba26'],[.69,'#fff5ba00']));
  fill(g,x,y,size,size,gradient(g,x,y,0,size,
    [.47,'#331e0700'],[.498,'#331e0719'],[.502,'#fdf2c024'],[.52,'#fdf2c000']));
  const light=g.createRadialGradient(x+size*.4,y+size*.32,0,x+size*.4,y+size*.32,size*.9);
  light.addColorStop(0,'#ffe8ae0c');light.addColorStop(.45,'#ffe8ae00');light.addColorStop(1,'#25130230');
  fill(g,x,y,size,size,light);
  g.save();g.translate(x,y);
  for(let i=0;i<4;i++){
    fill(g,0,0,size,.021*size,gradient(g,0,0,0,.021*size,[0,'#3d21129c'],[1,'#3d211200']));
    g.translate(size,0);g.rotate(Math.PI/2);
  }
  g.restore();
}

function mapLayers(ui,field,x,y,size,cloth){
  const {g,W,dialog,input,hit}=ui;
  const get=selector=>field.querySelector(selector);
  const local=dialog.classList.contains('local');
  const position=el=>[x+length(el.style.left,size),y+length(el.style.top,size)];
  const active=el=>pressed(el)||input.isOver(el)||document.activeElement===el;
  const target=(el,left,top,w,h)=>{
    const a=Math.max(x,left),b=Math.max(y,top);
    const width=Math.min(x+size,left+w)-a,height=Math.min(y+size,top+h)-b;
    if(width>0&&height>0)hit(el,a,b,width,height);
    else delete el.nativeRect;
  };
  // The survey uses the chart's clientWidth to place signposts, so the
  // native ResizeObserver needs to see the bounds before the first draw.
  const prev=field.nativeRect;
  field.nativeRect=new DOMRect(x,y,size,size);
  hit(field,x,y,size,size);
  // Switching from 1080p to 4K changes the backing canvases even when
  // the chart occupies the same number of logical pixels.
  if(!prev||prev.width!==size||field.nativeRatio!==devicePixelRatio){
    field.nativeRatio=devicePixelRatio;
    field.nativeResize?.();
  }
  g.save();
  g.beginPath();g.rect(x,y,size,size);g.clip();
  fill(g,x,y,size,size,cloth?'#365653':'#22403f');
  for(const canvas of field.querySelectorAll('canvas:not(.player-pins)')){
    if(!visible(canvas)||canvas.hasAttribute('aria-busy'))continue;
    const [l,t]=position(canvas),w=length(canvas.style.width,size)||size;
    g.drawImage(canvas.nativeImage,l,t,w,w);
  }
  const course=get('.cloth-course line');
  if(course&&course.style.display!=='none'){
    const attr=k=>Number(course.getAttribute(k))*size/1000;
    g.save();g.beginPath();g.moveTo(x+attr('x1'),y+attr('y1'));g.lineTo(x+attr('x2'),y+attr('y2'));
    g.shadowColor='#fff0ab';g.shadowBlur=1;g.shadowOffsetY=1;
    g.lineWidth=3*size/1000;g.strokeStyle='#792712';g.setLineDash([.007*size,.005*size]);g.stroke();
    g.restore();
  }
  const labels=[...field.querySelectorAll('button:not(.vehicle)')].filter(visible);
  labels.sort((a,b)=>Number(active(a))-Number(active(b)));
  for(const el of labels){
    const [a,b]=position(el),west=el.classList.contains('west'),selected=active(el);
    g.save();
    if(el.classList.contains('board')){
      const span=el.querySelector('span'),street=el.classList.contains('street'),exit=el.classList.contains('exit');
      if(street)disc(g,a,b,4.5,'#422d1c','#f5e3b1',2);
      else if(!exit){
        diamond(g,a,b,13,'#ffe9af');
        diamond(g,a,b,10,'#ffd17d','#422d1c',2);
      }
      const radius=exit?12:7;
      target(el,a-radius,b-radius,2*radius,2*radius);
      if(span){
        const left=a+parseFloat(span.style.left),top=b+parseFloat(span.style.top);
        const style=street?'italic':'bold',width=measure(g,read(span),13,style)+18;
        const on=selected||input.isOver(span);
        g.shadowColor='#10090866';g.shadowBlur=3;g.shadowOffsetY=1;
        fill(g,left,top,width,22,on?'#141512':exit?'#103c2d':street?'#28261eca':'#1d211dcf',exit?'#82efab':null);
        label(g,read(span),left+width/2,top+11,13,on?'#ffde82':exit?'#bcffd3':'#fff0c8',style);
        target(span,left,top,width,22);
      }
    }else if(cloth){
      const icon=clamp(size*.038,14,45),px=size<=480?clamp(size*.0255,8,12):clamp(size*.0204,11,26);
      const name=read(el.querySelector('span')),w=measure(g,name,px,'bold');
      const cx=a+(west?-1:1)*(icon/2+w/2+.17*px);
      if(selected){
        g.shadowColor='#ffedbd';g.shadowBlur=px*.36;
        fill(g,cx-w/2-3,b-px*.65,w+6,px*1.3,'#ffedbd');
      }
      g.strokeStyle='#f2daa4';g.lineJoin='round';g.lineWidth=px*.17;g.strokeText(name,cx,b);
      g.fillStyle=selected?'#801c12':'#311905';g.fillText(name,cx,b);
      emblem(g,el.querySelector('svg'),a-icon/2,b-icon*21/38,icon,icon*42/38,'#442315');
      target(el,west?cx-w/2:a-icon/2,b-icon*.55,w+icon+.17*px,icon*1.1);
    }else{
      const px=W<=374?clamp(W*.03,10,11):clamp(size*.022,12,22);
      const word=read(el),tw=measure(g,word,px),normal=px*.64;
      const inner=pressed(el)?(W<=374?12:16):normal,w=tw+inner+normal,h=px*1.7;
      const left=west?a-w:a;
      const bg=selected?'#141b1ab0':gradient(g,left,b,w,0,
        [0,'#12181500'],[.2,'#1218156e'],[.8,'#11181955'],[1,'#11181900']);
      fill(g,left,b-h/2,w,h,bg);
      g.shadowColor='#041012';g.shadowBlur=4;g.shadowOffsetY=1;
      diamond(g,a,b,.53*px,selected?'#ffc665':'#352c22','#fff0c1',.08*px);
      label(g,word,a+(west?-1:1)*(tw/2+inner),b,px,selected?'#ffdf8c':'#fff7df');
      target(el,left-(west?0:5),b-h/2,w+5,h);
    }
    g.restore();
  }
  if(local){compass(g,x,y,size);overlays(g,field,x,y,size,W);}
  const you=get('#you,.cloth-fix'),pin=get('#pin,.cloth-pin');
  if(visible(pin)){
    const [a,b]=position(pin);
    if(cloth){
      const r=clamp(size*.025,10.5,28),set=pin.classList.contains('set');
      g.save();disc(g,a,b,r,null,'#ffe9ac',3);
      if(!set)g.setLineDash([5,4]);
      disc(g,a,b,r,null,'#892111',2);
      if(set)diamond(g,a,b-r,9,'#a31b0f','#ffed98');
      g.restore();
    }else if(pin.classList.contains('offscreen')){
      arrow(g,a,b,parseFloat(pin.style.getPropertyValue('--bearing')),19,22,'#ffcc5f','#342213');
    }else{
      const side=W<=374&&!local?12:18;
      diamond(g,a,b,side+2,local?'#452f1899':null,'#3a2317',3);
      diamond(g,a,b,side,null,'#ffce74',2);
    }
    pin.nativeRect=new DOMRect(a-10,b-10,20,20);
  }
  if(visible(you)){
    const [a,b]=position(you);
    if(cloth){
      const r=clamp(size*.01125,6.5,16);
      const spot=g.createRadialGradient(a-r*.3,b-r*.4,0,a,b,r);
      spot.addColorStop(0,'white');spot.addColorStop(.17,'#a6fdff');spot.addColorStop(.8,'#0d3443');
      disc(g,a,b,r+1,'#271609','#271609',2);disc(g,a,b,r-1,spot,'#ffefb1',2);
    }else{
      const angle=Number(you.style.transform.match(/rotate\((.*?)rad\)/)?.[1]||0);
      arrow(g,a,b,angle,local?21:23,local?26:27,'#102f33','#8efffe');
    }
    you.nativeRect=new DOMRect(a-11,b-13,22,26);
  }
  // The original vehicle-pins layout runs before the first set of native
  // rectangles exists. Fit its leaders against this frame's projected labels
  // so a vessel at the player's position cannot hide the navigation arrow.
  const occupied=[...labels.filter(el=>!el.classList.contains('board')),pin,you]
    .filter(visible).map(el=>el.nativeRect).filter(Boolean);
  const offsets=[[0,0],[0,-28],[0,28],[28,0],[-28,0],[26,-26],[-26,-26],[26,26],[-26,26]];
  for(const el of field.querySelectorAll('button.vehicle')){
    if(!visible(el))continue;
    const [a,b]=position(el);
    const [dx,dy]=offsets.find(([u,v])=>{
      const cx=a+u,cy=b+v;
      return cx>=x+13&&cx<=x+size-13&&cy>=y+13&&cy<=y+size-13&&
        !occupied.some(r=>cx>r.left-14&&cx<r.right+14&&cy>r.top-14&&cy<r.bottom+14);
    })??[0,0];
    const cx=a+dx,cy=b+dy;
    occupied.push(new DOMRect(cx-13,cy-13,26,26));
    const carpet=el.classList.contains('carpet'),cart=el.classList.contains('cart');
    g.save();g.shadowBlur=4;g.shadowColor=active(el)?'#ffc559':'#160c04';
    g.strokeStyle='#ffdf92';g.lineWidth=1.5;
    g.beginPath();g.moveTo(a,b);g.lineTo(cx,cy);g.stroke();
    if(active(el))disc(g,cx,cy,14,'#59301c','#59301c');
    const color=active(el)?'#fff3ba':'#ffe6a5';
    disc(g,cx,cy,12,carpet?'#253968':cart?'#61361b':'#123b44',color,1.5);
    g.shadowColor='transparent';
    emblem(g,el.querySelector('svg'),cx-11.5,cy-11.5,23,23,color,!carpet,carpet?1.6:1.3);
    target(el,cx-13,cy-13,26,26);
    g.restore();
  }
  const players=get('.player-pins');
  if(visible(players)){
    g.save();g.translate(x,y);
    players.paintPlayers(g,size,(el,l,t,w,h)=>target(el,x+l,y+t,w,h));
    g.restore();
  }
  if(cloth){
    folds(g,x,y,size);
    const loading=get('.cloth-loading');
    if(visible(loading)){
      fill(g,x,y,size,size,'#263f3e');
      label(g,read(loading),x+size/2,y+size/2,16);
    }
  }
  g.restore();
}


function atlas(ui){
  const {g,dialog,hit,W,H}=ui;
  const stacked=W<=H*.9;
  const panel=H<=630?clamp(W*.31,210,270):clamp(W*.24,210,330);
  const extent=stacked?Math.min(W-44,H*.59):Math.min(H*.88,W*.67,W-panel-44);
  const size=Math.round(extent);
  const legendH=stacked?Math.min(H-size-49,atlasLegend(ui,0,0,size,undefined,true)):size;
  const width=size+22+(stacked?0:Math.round(panel));
  const height=size+22+(stacked?15+legendH:0);
  const x=Math.round((W-width)/2),y=Math.round((H-height)/2);
  fill(g,0,0,W,H,'#030c12af');
  fill(g,x,y,width,height,gradient(g,x,y,width,height,[0,'#19282c'],[1,'#0a1518']),'#bb9455');
  fill(g,x+5,y+5,width-10,height-10,null,'#a788547a');
  hit(dialog,x,y,width,height);
  fill(g,x+11,y+11,size,size,null,'#a48756');
  mapLayers(ui,dialog.querySelector('#chart'),x+12,y+12,size-2,false);
  atlasLegend(ui,stacked?x+11:x+11+size,stacked?y+size+23:y+11,stacked?size:panel,legendH,stacked);
}

function clothMap(ui){
  const {g,dialog,hit,W,H}=ui;
  const stacked=H>=W||W<=615&&H>=450,compact=H<=625||W<=850;
  const panel=stacked?Math.min(W*.96,740):H<=450?210:clamp(W*.24,238,355);
  const gap=stacked?5:clamp(W*.013,8,28);
  const size=stacked?Math.min(W*.98,H-226):Math.min(H*.95,W-panel-50);
  const legendH=stacked?Math.min(H-size-gap,clothLegend(ui,0,0,panel,undefined,true)):size*(compact?1:.93);
  const width=stacked?Math.max(panel,size):size+gap+panel,height=stacked?size+gap+legendH:size;
  const x=stacked?(W-size)/2:(W-width)/2,y=(H-height)/2;
  const backdrop=g.createRadialGradient(W/2,H/2,0,W/2,H/2,Math.hypot(W,H)/2);
  backdrop.addColorStop(0,'#111d1e88');backdrop.addColorStop(1,'#060707dc');
  fill(g,0,0,W,H,backdrop);hit(dialog,(W-width)/2,y,width,height);
  mapLayers(ui,dialog.querySelector('.cloth-field'),x+size*.028,y+size*.028,size*.944,true);
  g.drawImage(dialog.querySelector('.cloth-hem').nativeImage,x,y,size,size);
  clothLegend(ui,stacked?(W-panel)/2:x+size+gap,stacked?y+size+gap:(H-legendH)/2,panel,legendH,stacked);
}

export function paintMaps(ui){
  const {g,dialog}=ui;
  g.save();g.textAlign='center';g.textBaseline='middle';
  if(dialog.id==='atlas')atlas(ui);
  else clothMap(ui);
  g.restore();
  return 0;
}
