// The game still plots the cave diary, chooses the destination and rotates
// each needle. Render its original SVG artwork and hit-test the real buttons.
import {Image} from '@napi-rs/canvas';
import {chrome,clamp,gold,ivory,read,system} from './ui-chrome.mjs';

const get=id=>document.getElementById(id);

// The world reports the aim point in viewport percentages, independent of
// the 3D render resolution. An empty inline style uses the centered CSS aim.
export function reticlePosition(W,H){
  const {left,top}=get('reticle').style;
  return [left?W*parseFloat(left)/100:W/2,top?H*parseFloat(top)/100:H/2];
}

// Happy DOM drops nested max(calc(...), ...%) declarations. Preserve the
// game's expression on this one SVG and resolve it at the current viewport.
export function installContact(element){
  let top=element.style.top;
  const style=new Proxy(element.style,{
    set(target,key,value){
      if(key==='top')top=value;
      else target[key]=value;
      return true;
    },
    get:(target,key)=>key==='top'?top:target[key]
  });
  Object.defineProperty(element,'style',{configurable:true,get:()=>style});
}

export function caveSize(W,H){
  const width=W<=650||H<=480?Math.min(.20*W,.23*H):clamp(110,Math.min(.15*W,.21*H),200);
  return Math.max(1,Math.round(width-2));
}
export function navigationSnapshot(){
  const cave=get('caveDial'),orb=get('orbCompass');
  const contact=get('questContact');
  const fields=[cave.hidden,orb.hidden];
  if(!contact.hasAttribute('hidden'))fields.push(contact.style.left,contact.style.top);
  if(!cave.hidden){
    const pin=cave.querySelector('.cave-pin');
    fields.push(cave.querySelector('.cave-needle').style.transform,pin.hidden,pin.style.cssText,pin.className);
  }
  if(!orb.hidden){
    const needle=orb.querySelector('.orb-needle');
    fields.push(needle?.getAttribute('transform'),needle?.style.display,read(orb.querySelector('.suggested')),read(orb.lastElementChild));
  }
  return fields.join('|');
}
function svgImage(content,box,size){
  const image=new Image(size,size);
  image.src=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+size+'" height="'+size+
    '" viewBox="'+box+'">'+content+'</svg>');
  return image;
}
const faces=new WeakMap();
function caveFace(dial){
  if(!faces.has(dial)){
    const svg=dial.querySelector('svg').cloneNode(true);
    const needle=svg.querySelector('.cave-needle');
    needle.remove();
    // Leave room for the north ornament projecting above the dial.
    faces.set(dial,{ring:svgImage(svg.innerHTML,'-100 -100 200 200',480),
      arrow:svgImage(needle.innerHTML,'-32 -32 64 64',160)});
  }
  return faces.get(dial);
}
function paintCave({g,W,H},dial){
  const d=caveSize(W,H),r=d/2,cx=W*.97-r-1,cy=H*.04+r+1;
  function disk(radius,fill){
    g.beginPath();g.arc(0,0,radius,0,2*Math.PI);g.fillStyle=fill;g.fill();
  }
  g.save();
  g.translate(cx,cy);
  g.save();g.shadowColor='#000a';g.shadowBlur=14;g.shadowOffsetY=4;
  disk(r+4,'#bd955ba1');g.restore();
  disk(r+3,'#130f0a');disk(r+1,'#d2b279');disk(r,'#0a1016e6');
  g.save();
  g.clip();
  g.globalAlpha=.91;
  g.drawImage(dial.querySelector('canvas').nativeImage,-r,-r,d,d);
  g.globalAlpha=1;
  const shade=g.createRadialGradient(0,0,Math.max(0,r-25),0,0,r);
  shade.addColorStop(0,'#050d1700');shade.addColorStop(.65,'#050d17aa');shade.addColorStop(1,'#050d17dd');
  disk(r,shade);
  for(const [width,color] of [[6,'#e1b06391'],[5,'#091416dc']]){
    g.lineWidth=width;g.strokeStyle=color;
    g.beginPath();g.arc(0,0,Math.max(0,r-width/2),0,2*Math.PI);g.stroke();
  }
  g.restore();
  const pin=dial.querySelector('.cave-pin');
  if(!pin.hidden){
    const w=d*.07;
    g.save();
    g.translate(d*parseFloat(pin.style.left)/100-r,d*parseFloat(pin.style.top)/100-r);
    g.rotate(Math.PI/4);
    g.shadowColor='black';g.shadowBlur=5;g.shadowOffsetY=1;
    g.fillStyle='#352112';g.fillRect(-w/2-1.5,-w/2-1.5,w+3,w+3);
    g.shadowColor='transparent';
    g.fillStyle='#fff4b8';g.fillRect(-w/2,-w/2,w,w);
    g.fillStyle=pin.classList.contains('distant')?'#623219':'#ffda67';
    g.fillRect(-w/2+2,-w/2+2,w-4,w-4);g.restore();
  }
  const {ring,arrow}=caveFace(dial);
  const scale=d/180;
  g.drawImage(ring,-100*scale,-100*scale,200*scale,200*scale);
  const rotate=dial.querySelector('.cave-needle').style.transform;
  g.rotate(parseFloat(rotate.slice(7))||0);
  g.shadowColor='black';g.shadowBlur=1;g.shadowOffsetY=1;
  g.drawImage(arrow,-32*scale,-32*scale,64*scale,64*scale);
  g.restore();
}
function roseImage(orb){
  const svg=orb.querySelector('svg'),needle=svg.querySelector('.orb-needle');
  const key=needle.style.display==='none'?'none':needle.getAttribute('transform');
  let images=faces.get(orb);
  if(!images){images=new Map();faces.set(orb,images);}
  // Only eight compass points and the unselected state are possible.
  if(!images.has(key)){
    const copy=svg.cloneNode(true);
    if(key==='none')copy.querySelector('.orb-needle').remove();
    images.set(key,svgImage(copy.innerHTML,'-132 -132 264 264',576));
  }
  return images.get(key);
}

function paintOrb(ui,orb,compact){
  const {g,W,H,hit,input}=ui;
  const {label,measure,gradient,rect,wrap}=chrome(ui);
  const d=compact?Math.min(W*.94,670):clamp(344,Math.min(W*.31,H*.62),540);
  const cx=compact?W/2:W*.99-d/2,flat=H<=480;
  const size=compact?clamp(12,W*.024,15):clamp(14,W*.0112,20);
  const col=(d-12)/4,small=.8*size;
  const options=Array.from(orb.querySelectorAll('button'),el=>{
    const number=read(el.querySelector('b')),bearing=el.querySelector('span').lastChild.textContent.trim();
    const name=read(el.querySelector('strong')),suggested=el.classList.contains('suggested');
    const keyW=measure(number,small,'',system)+.56*small+2;
    const headingW=keyW+size*.3+measure(bearing,small,'600',system)+small*bearing.length*.045;
    const pad=size*(compact?.1:.36),max=compact?col:d*.31;
    const mark=suggested?measure('◆ ',size*.73):0;
    const w=compact?col:clamp(d*.21,Math.max(headingW,measure(name,size)+mark)+2*pad,max);
    const lines=flat?[name]:wrap(name,w-2*pad-mark+.5,size);
    const h=2+size*((compact?.40:.56)+1.12+(flat?0:.22+1.15*lines.length));
    return {el,number,bearing,keyW,headingW,w,h,mark,lines};
  });
  const row=[0,1].map(i=>Math.max(0,...options.slice(i*4,i*4+4).map(opt=>opt.h)));
  const height=compact?row[0]+row[1]+2+(flat?0:18):d/1.1;
  const cy=compact?H*.982-height/2:H*.43;
  const x=cx-d/2,y=cy-height/2;
  hit(orb,x,y,d,height);
  if(compact){
    rect(x,y,d,height,gradient(x,0,x+d,0,'transparent',[.08,'#051315ce'],[.92,'#051315ce'],'transparent'));
  }else{
    g.save();g.translate(cx,cy);g.scale(d*.65,height*.72);
    const fill=g.createRadialGradient(0,0,0,0,0,1);
    fill.addColorStop(.28,'#011115fc');fill.addColorStop(.63,'#031219b8');fill.addColorStop(.98,'#03121900');
    rect(-1,-1,2,2,fill);g.restore();
    g.save();g.shadowBlur=7;g.shadowColor='#020604';g.shadowOffsetY=1;
    const width=d*.53;
    g.drawImage(roseImage(orb),cx-width/2,cy-width/2,width,width);g.restore();
  }
  function drawOption(opt,i){
    const {el,w,headingW,keyW,bearing,number,mark,lines}=opt;
    const h=compact?row[i<4?0:1]:opt.h;
    const offset=prop=>parseFloat(el.style.getPropertyValue(prop))/100;
    const mx=compact?x+(i%4)*(col+4)+w/2:cx+d*offset('--dx');
    const my=compact?y+(i<4?0:row[0]+2)+h/2:cy+height*offset('--dy');
    const left=mx-w/2,top=my-h/2;
    hit(el,left,top,w,h);
    const hot=input.isOver(el)||el===document.activeElement||el.getAttribute('aria-pressed')==='true';
    const colors=hot?[[.15,'#601f18f2'],[.85,'#501b13f2']]:[[.20,'#071419df'],[.80,'#071419df']];
    rect(left,top,w,h,gradient(left,0,left+w,0,'transparent',...colors,'transparent'));
    if(hot){
      const rule=gradient(left,0,left+w,0,'transparent','#ffdb91','transparent');
      rect(left,top,w,1,rule);rect(left,top+h-1,w,1,rule);
    }
    g.save();g.shadowColor='black';g.shadowBlur=4;g.shadowOffsetY=1;
    const gap=size*.3,available=w-size*(compact?.2:.72);
    const inline=flat?Math.max(0,Math.min(available-headingW,mark+measure(lines[0],size)+gap)):0;
    const start=mx-(headingW+inline)/2;
    const headY=flat?my:top+1+size*((compact?.2:.24)+.56);
    rect(start,headY-small*.72,keyW,small*1.44,null,'#e8c28894');
    label(number,start+keyW/2,headY,small,ivory,keyW,'center','',system);
    label(bearing,start+keyW+gap,headY,small,gold,w,'left','600',system,small*.045);
    lines.forEach((line,j)=>{
      const yy=flat?my:headY+size*(.56+.22+.575+j*1.15);
      const prefix=j===0?mark:0,max=flat?inline-gap:available;
      const tx=flat?start+headingW+gap:mx-Math.min(max,measure(line,size)+prefix)/2;
      if(prefix)label('◆',tx,yy,size*.73,'#ffd168',prefix);
      label(line,tx+prefix,yy,size,hot?'#fff7d8':ivory,max-prefix);
    });
    g.restore();
  }
  options.forEach(drawOption);
  if(!flat){
    g.save();g.shadowColor='black';g.shadowBlur=5;
    label(read(orb.querySelector('small')),cx,y+height+(compact?-8:height*.036-size*.6),
      compact?12:size*.92,'#ffe3ab',d,'center','500',system);
    g.restore();
  }
  return y;
}

function paintAim(ui,compact,panelY){
  const {g,W,H}=ui;
  const {label,measure,key,rect,gradient,wrap}=chrome(ui);
  if(!get('reticle').hidden){
    g.save();g.translate(...reticlePosition(W,H));g.rotate(Math.PI/4);
    g.shadowBlur=4;g.shadowColor='#171610';
    rect(-3.5,-3.5,7,7,'#ffffff99','white');g.restore();
  }
  const target=get('target'),heading=read(target.querySelector('strong'));
  if(target.hidden||!heading)return;
  const size=compact?(H<=480?14:16):clamp(17,W*.015,24);
  const action=clamp(15,W*.0114,19),pad=compact?size:3*size,max=W*.90-2*pad;
  const titleH=size*(compact?1.28:1.45);
  const hints=[];
  for(const part of target.querySelector('small').childNodes){
    for(const line of wrap(part.textContent,max,14,'',system)){
      if(line)hints.push({line,color:part.nodeName==='EM'?'#ffb8a0':'#fff2d4db'});
    }
  }
  const rows=[{parts:[],w:0}];
  for(const el of target.querySelectorAll('kbd')){
    const name=read(el),caption=el.nextSibling?.textContent.trim()||'';
    const w=measure(name,13,'',system)+14+6+measure(caption,action);
    if(rows.at(-1).w&&rows.at(-1).w+14+w>max)rows.push({parts:[],w:0});
    const row=rows.at(-1);
    row.parts.push({name,caption});
    row.w+=(row.w?14:0)+w;
  }
  const width=Math.min(W*.9,2*pad+Math.max(measure(heading,size),
    ...hints.map(h=>measure(h.line,14,'',system)),...rows.map(row=>row.w)));
  const rowH=Math.max(25,1.45*action);
  const height=titleH+hints.length*21.7+3+rows.length*rowH+(compact?6:15);
  const x=(W-width)/2,y=compact?Math.min(panelY-3,H<=480?H*.76:H*.97-128)-height:H*.72;
  rect(x,y,width,height,gradient(x,0,x+width,0,'transparent',[.19,'#061014d4'],[.81,'#061014d4'],'transparent'));
  let cy=y+(compact?3:5);
  g.save();g.shadowColor='black';g.shadowBlur=4;g.shadowOffsetY=1;
  label(heading,W/2,cy+titleH/2,size,gold,max,'center');
  cy+=titleH;
  for(const {line,color} of hints){
    label(line,W/2,cy+10.85,14,color,max,'center','',system);
    cy+=21.7;
  }
  cy+=3+rowH/2;
  for(const {parts,w} of rows){
    let dx=(W-w)/2;
    for(const {name,caption} of parts){
      dx+=key(name,dx,cy)+6;
      label(caption,dx,cy,action,ivory,max);
      dx+=measure(caption,action)+14;
    }
    cy+=rowH;
  }
  g.restore();
}

// Quest witnesses use an SVG anchored at its bottom edge. In the middle of
// the viewport the game keeps this marker below the location and direction.
function paintContact({g,W,H},contact){
  const {top,left}=contact.style;
  const x=W*parseFloat(left)/100;
  let y=H*parseFloat(top.match(/[\d.]+(?=%)/)?.[0])/100;
  if(!Number.isFinite(x+y))return;
  if(top.includes('max'))y=Math.max(H*.04+118,y);
  if(!faces.has(contact))faces.set(contact,svgImage(contact.innerHTML,'-16 -16 32 36',144));
  g.save();
  g.shadowColor='#140903';g.shadowOffsetY=1;g.shadowBlur=2;
  g.drawImage(faces.get(contact),x-13,y-30,26,30);
  g.restore();
}

export function paintNavigation(ui){
  const {g,W,H}=ui;
  const cave=get('caveDial'),orb=get('orbCompass'),contact=get('questContact');
  const showContact=!contact.hasAttribute('hidden')&&!get('hud').matches('.crystal-vision,.wizard-eye,.cinematic');
  if(cave.hidden&&orb.hidden&&!showContact)return;
  g.save();
  g.textBaseline='middle';
  if(!cave.hidden)paintCave(ui,cave);
  if(showContact)paintContact(ui,contact);
  if(!orb.hidden&&orb.querySelector('svg')){
    const compact=W<=1000||H<=590;
    const top=paintOrb(ui,orb,compact);
    paintAim(ui,compact,top);
  }
  g.restore();
}
