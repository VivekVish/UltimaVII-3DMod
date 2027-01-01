// Read the same DOM, SVG paths and Web Animations as combat.css. Combat
// timing, the attack direction and hit confirmation belong to combat.js.
import {createCanvas,Path2D} from '@napi-rs/canvas';
import {reticlePosition} from './ui-navigation.mjs';

const $=id=>document.getElementById(id);
const visible=el=>el&&!el.hidden;
const clamp=(min,n,max)=>Math.max(min,Math.min(max,n));
const percent=value=>clamp(0,parseFloat(value)/100||0,1);
const rotation=el=>parseFloat(el.style.transform.match(/rotate\(([^)]+)rad\)/)?.[1])||0;
const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const ivory='#fff2d4',sans='"Segoe UI", sans-serif';

// These short pulses start at full opacity, hold, then fade. Completed
// animations can remain on Happy DOM nodes, including a stale hit label.
function opacity(el){
  const a=el?.getAnimations().at(-1);
  if(!a||a.playState==='finished')return 0;
  const progress=a.currentTime/a.effect.getTiming().duration;
  const hold=a.effect.getKeyframes()[1].computedOffset;
  return clamp(0,(1-progress)/(1-hold),1);
}

const meters=new WeakMap();
function meterWidth(panel){
  const meter=panel?.querySelector('[role=meter]');
  if(!visible(panel)||!visible(meter)){
    if(panel)meters.delete(panel);
    return 0;
  }
  const goal=percent(meter.firstElementChild.style.width);
  const now=performance.now(),name=panel.querySelector('.foe-name').textContent;
  const previous=meters.get(panel);
  if(!previous||previous.name!==name||reduced()){
    meters.set(panel,{name,goal,from:goal,start:now});
    return goal;
  }
  const t=Math.min(1,(now-previous.start)/180);
  const width=previous.goal+(previous.from-previous.goal)*(1-t)**2;
  if(goal!==previous.goal)meters.set(panel,{name,goal,from:width,start:now});
  return width;
}

// Text alone misses a turned enemy, a fading guard flash, or a second
// identical hit. Include only active art so the normal HUD can stay cached.
export function combatSnapshot(){
  const foe=$('opponent'),sight=$('fightSight'),fire=$('fireSource');
  const fields=[meterWidth(foe),opacity($('wound'))];
  const vitals=$('vitals');
  if(vitals)fields.push(opacity(vitals.querySelector('.hp-loss')),opacity(vitals.querySelector('.hp i')));
  if(visible(foe))fields.push(foe.innerHTML,opacity(foe.querySelector('.hp-loss')));
  if(visible(sight))fields.push(sight.className,sight.innerHTML,opacity(sight.querySelector('span')),
    opacity(sight.querySelector('.confirm')),opacity(sight.querySelector('.combat-status')));
  if(visible(fire))fields.push(fire.className,fire.firstElementChild.style.transform);
  return fields.join('|');
}

function text(g,str,x,y,size,color=ivory,bold=false,max=innerWidth,align='center',family='Georgia, serif'){
  if(!str||max<=0)return;
  g.save();
  g.font=(bold?'bold ':'')+size+'px '+family;
  g.textAlign=align;
  g.fillStyle=color;
  g.shadowColor='#120a08';g.shadowBlur=4;g.shadowOffsetY=1;
  g.fillText(str,x,y,max);
  g.restore();
}

function fade(g,x,y,w,h,color,edge){
  const gradient=g.createLinearGradient(x,y,x+w,y);
  gradient.addColorStop(0,'transparent');gradient.addColorStop(edge,color);
  gradient.addColorStop(1-edge,color);gradient.addColorStop(1,'transparent');
  g.fillStyle=gradient;g.fillRect(x,y,w,h);
}

function loss(g,el,x,y){
  const a=opacity(el);
  if(!a)return;
  g.save();
  g.globalAlpha=a;
  text(g,el.textContent,x,y,17,'#ffd1ab',true,100,'left');
  g.restore();
}

let backdrop;
function opponent(g,W,H,panel){
  const w=Math.min(.82*W,clamp(290,.25*W,410)),x=(W-w)/2,y=.04*H+35;
  const left=x+26,right=left+w-52,size=clamp(18,.014*W,22);
  const meter=panel.querySelector('[role=meter]'),row=Math.max(20,1.2*size);
  const h=row+17+(visible(meter)?14:0),cy=y+6+row/2;
  // Mask just the backdrop. The loss value can extend past its right edge.
  if(!backdrop){
    backdrop=createCanvas(410,64);
    const b=backdrop.getContext('2d');
    const fill=b.createLinearGradient(0,0,410,0);
    for(const [t,color] of [[0,'#0b0a0a00'],[.14,'#0b0a0ac2'],[.5,'#100d0dcc'],[.86,'#0b0a0ac2'],[1,'#0b0a0a00']])
      fill.addColorStop(t,color);
    b.fillStyle=fill;b.fillRect(0,0,410,64);
    b.globalCompositeOperation='destination-in';
    const mask=b.createLinearGradient(0,0,0,64);
    for(const t of [0,.12,.8,1])mask.addColorStop(t,t&&t<1?'black':'transparent');
    b.fillStyle=mask;b.fillRect(0,0,410,64);
  }
  g.drawImage(backdrop,x,y,w,h);
  g.save();
  g.translate(left+10,cy);g.rotate(rotation(panel.querySelector('.foe-heading')));
  g.beginPath();g.arc(0,0,9.5,0,2*Math.PI);
  g.fillStyle='#0b0d10ca';g.fill();g.strokeStyle='#d9b576b0';g.stroke();
  g.fillStyle='#ffdb8e';g.fill(new Path2D('M0 -8 L6 6 L0 2.36 L-6 6 Z'));
  g.restore();
  const score=panel.querySelector('.foe-score');
  let end=right;
  if(visible(score)){
    g.font='14px '+sans;
    end-=g.measureText(score.textContent).width+9;
    text(g,score.textContent,right,cy,14,'#ffe0af',false,w/2,'right',sans);
  }
  let name=panel.querySelector('.foe-name').textContent.replace(/^./,c=>c.toUpperCase());
  const max=end-left-29;
  g.font=size+'px Georgia, serif';
  if(g.measureText(name).width>max){
    while(name&&g.measureText(name+'…').width>max)name=name.slice(0,-1);
    name+='…';
  }
  text(g,name,left+29,cy,size,ivory,false,max,'left');
  if(visible(meter)){
    const top=Math.round(y+6+row+7),span=right-left;
    g.save();
    g.shadowColor='black';g.shadowBlur=5;g.shadowOffsetY=1;
    g.fillStyle='#cbac7b';g.fillRect(left-1,top-1,span+2,9);
    g.restore();
    g.fillStyle='#170f11';g.fillRect(left,top,span,7);
    const red=g.createLinearGradient(0,top+1,0,top+6);
    red.addColorStop(0,'#fb9f71');red.addColorStop(.45,'#bf4532');red.addColorStop(1,'#8a2319');
    g.fillStyle=red;g.fillRect(left+1,top+1,(span-2)*meterWidth(panel),5);
    for(const edge of [left-.5,right+.5]){
      g.save();g.translate(edge,top+3.5);g.rotate(Math.PI/4);
      g.fillStyle='#382f23';g.fillRect(-4.5,-4.5,9,9);
      g.fillStyle='#efcf8e';g.fillRect(-3.5,-3.5,7,7);g.restore();
    }
  }
  loss(g,panel.querySelector('.hp-loss'),x+w-15,y+18);
}

function combatStatus(g,sight,W){
  const impaired=sight.matches('.impaired');
  const opening=sight.querySelector('.opening'),status=sight.querySelector('.combat-status');
  if(visible(opening)){
    g.font='bold italic 15px Georgia, serif';
    const label=opening.textContent.toUpperCase(),w=g.measureText(label).width+56;
    fade(g,-w/2,-97,w,24,'#20160ce3',.23);
    text(g,label,0,-85,15,'#ffe19a',true);
  }
  const a=impaired?1:opacity(status);
  if(!a)return;
  g.save();g.globalAlpha=a;
  const bottom=visible(opening)?-105:impaired?-49:-78;
  if(impaired){
    const [condition,help]=status.firstChild.textContent.split('\n');
    const time=status.querySelector('b')?.textContent;
    const size=clamp(18,W*.015,23);
    g.font='14px '+sans;
    const message=g.measureText(help).width,clock=time?g.measureText(time).width+9:0;
    g.font='bold '+size+'px Georgia, serif';
    const title=condition.toUpperCase(),w=Math.max(message+clock,g.measureText(title).width)+76;
    const h=32+1.3*size;
    fade(g,-w/2,bottom-h,w,h,'#1b1018eb',.15);
    text(g,title,0,bottom-h+5+.65*size,size,'#ffce85',true,W*.96);
    text(g,help,-clock/2,bottom-17,14,'#ffefd9',false,W,'center',sans);
    if(time)text(g,time,(message+clock)/2,bottom-17,14,'#ffce85',true,W,'right',sans);
  }else{
    const size=clamp(15,.012*W,19),h=12+size*1.35;
    g.font='bold '+size+'px Georgia, serif';
    const w=g.measureText(status.textContent).width+76;
    fade(g,-w/2,bottom-h,w,h,'#06171dec',.17);
    text(g,status.textContent,0,bottom-h/2,size,'#b4efee',true);
  }
  g.restore();
}

function fightSight(g,W,H,sight){
  g.save();g.translate(...reticlePosition(W,H));
  if(sight.matches('.danger')&&visible($('reticle'))){
    g.save();g.rotate(Math.PI/4);g.shadowBlur=7;g.shadowColor='#770d09';
    g.fillStyle='#f77b58';g.fillRect(-3,-3,6,6);g.restore();
  }
  g.save();
  g.shadowColor='#170c06';g.shadowBlur=2;g.shadowOffsetY=1;
  if(!sight.matches('.impaired')){
    const circle=sight.querySelector('circle'),fill=clamp(0,1-Number(circle.style.strokeDashoffset),1);
    const draw=sight.matches('.draw'),defending=sight.matches('.defending');
    if(fill>0){
      g.save();g.globalAlpha=draw?1:.52;
      g.lineWidth=draw?3:2;g.strokeStyle=draw?'#ffce76':'#fff3d1';
      if(sight.matches('.primed')){
        g.strokeStyle='#fff9db';g.shadowColor='#ffc65b';g.shadowBlur=4;g.shadowOffsetY=0;
      }
      g.beginPath();g.arc(0,0,+circle.getAttribute('r'),-Math.PI/2,Math.PI*(2*fill-.5));g.stroke();
      g.restore();
    }
    if(defending){
      g.lineWidth=3;g.strokeStyle='#b7e2ff';
      g.stroke(new Path2D(sight.querySelector('.guard').getAttribute('d')));
    }
    const confirm=sight.querySelector('.confirm'),feedback=sight.querySelector('span');
    const flash=opacity(confirm),alpha=opacity(feedback);
    if(flash){
      g.save();g.globalAlpha=flash;g.lineWidth=2;g.strokeStyle=defending?'#80dcff':'#fff3d1';
      g.stroke(new Path2D(confirm.getAttribute('d')));g.restore();
    }
    if(alpha){
      g.save();g.globalAlpha=alpha;
      text(g,feedback.textContent,0,-62,16,ivory,false,W*.94);
      g.restore();
    }
  }
  const attack=sight.querySelector('.incoming');
  if(attack.style.display!=='none'){
    const imminent=attack.classList.contains('imminent');
    const scale=parseFloat(attack.style.transform.match(/scale\(([^)]+)\)/)?.[1])||1;
    g.rotate(rotation(attack));g.scale(scale,scale);
    g.lineWidth=.9;g.fillStyle=imminent?'#ffe288':'#d44d2b';g.strokeStyle=imminent?'#fff8dd':'#ffe0ad';
    for(const path of attack.querySelectorAll('path')){
      if(!imminent&&path.classList.contains('point'))continue;
      const form=new Path2D(path.getAttribute('d'));
      g.fill(form);g.stroke(form);
    }
  }
  g.restore();
  combatStatus(g,sight,W);
  g.restore();
}

function fireSource(g,W,H,fire){
  const bolt=fire.classList.contains('bolt'),label=fire.lastElementChild.textContent;
  g.font='bold 16px Georgia, serif';
  const w=Math.min((bolt?.37:.94)*W,g.measureText(label).width+51),cy=.3*H+16,x=.97*W-w;
  const shade=g.createLinearGradient(x,0,x+w,0);
  shade.addColorStop(0,bolt?'#49245ae8':'#531c0ad9');shade.addColorStop(1,bolt?'#140d21b8':'#180804ca');
  g.fillStyle=shade;g.fillRect(x,cy-16,w,32);
  g.fillStyle=bolt?'#cc9aff':'#ff923d';g.fillRect(x,cy-16,2,32);
  g.save();g.translate(x+21,cy);g.rotate(rotation(fire.firstElementChild));
  g.fillStyle=bolt?'#dfbaff':'#ffb472';g.fill(new Path2D('M-7 -6 L8 0 L-7 6 L-4 0 Z'));
  g.restore();
  text(g,label,x+39,cy,16,bolt?'#fbeaff':'#ffe9c3',true,w-51,'left');
}

let redEdges;
function damage(g,W,H){
  const wound=opacity($('wound'));
  if(wound&&!reduced()){
    if(!redEdges){
      redEdges=createCanvas(512,512);
      const b=redEdges.getContext('2d');
      const gradient=b.createRadialGradient(256,256,0,256,256,256*Math.SQRT2);
      gradient.addColorStop(.51,'#80160000');gradient.addColorStop(.87,'#80160061');gradient.addColorStop(1,'#6b06009c');
      b.fillStyle=gradient;b.fillRect(0,0,512,512);
    }
    g.save();g.globalAlpha=wound;g.drawImage(redEdges,0,0,W,H);g.restore();
  }
  const vitals=$('vitals');
  if(!visible(vitals)||$('hud').matches('.wizard-eye'))return;
  const hp=vitals.querySelector('.hp'),recent=hp.querySelector('i'),a=opacity(recent);
  const x=W*.03,y=H*.96-29;
  loss(g,vitals.querySelector('.hp-loss'),x+4,y-16);
  if(a){
    const span=Math.min(205,W*.21)-4;
    const fraction=percent(hp.style.getPropertyValue('--fraction'));
    const skew=Math.tan(26*Math.PI/180);
    g.save();g.globalAlpha=a;g.translate(x,y);g.transform(1,0,-skew,1,5*skew,0);
    g.fillStyle='#ffcb94';
    g.fillRect(2+fraction*span,2,Math.min(1-fraction,percent(recent.style.width))*span,6);
    g.restore();
  }
}

export function paintCombat({g,W,H}){
  const foe=$('opponent'),sight=$('fightSight'),fire=$('fireSource');
  g.save();g.textBaseline='middle';g.lineWidth=1;
  if(visible(foe)&&!$('hud').matches('.cinematic'))opponent(g,W,H,foe);
  if(visible(sight))fightSight(g,W,H,sight);
  damage(g,W,H);
  if(visible(fire))fireSource(g,W,H,fire);
  g.restore();
}
