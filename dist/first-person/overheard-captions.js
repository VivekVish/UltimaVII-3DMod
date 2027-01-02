import {hearingDistance,speechLifetime} from './nearby-speech.js';

// Use one small surface per speaker. Browser and native HUD share the same
// font metrics and line breaks. Walking only moves the already painted words.
function layout(canvas,text,width,height){
  const px=Math.max(15,Math.min(44,Math.round(Math.min(width*.018,height*.029))));
  const font=px+'px Georgia, serif',g=canvas.getContext('2d');
  g.font=font;
  const measure=s=>g.measureText(s).width;
  const limit=Math.min(width-2*px-20,Math.max(width*.37,235),px*18);
  const lines=[];
  let row='';
  for(const word of text.split(' ')){
    const next=row?row+' '+word:word;
    if(measure(next)<=limit){row=next;continue;}
    if(row)lines.push(row);
    row='';
    for(const ch of word){
      if(row&&measure(row+ch)>limit){lines.push(row);row='';}
      row+=ch;
    }
  }
  if(row)lines.push(row);
  // Page long speeches rather than concealing the people underneath them.
  const perPage=height<510?2:3,pages=[];
  for(let i=0;i<lines.length;i+=perPage){
    const words=lines.slice(i,i+perPage);
    const w=Math.ceil(Math.max(px*1.5,...words.map(measure))+px*1.65);
    const h=Math.ceil(px*(words.length*1.23+1.22));
    pages.push({words,w,h,font,px});
  }
  return pages;
}

function paint(canvas,page,reply,tip,density){
  const {w,h,font,px,words}=page;
  canvas.width=Math.ceil(w*density);
  canvas.height=Math.ceil(h*density);
  const g=canvas.getContext('2d');
  g.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
  const edge=h-.48*px,point=.33*px;
  g.beginPath();
  g.moveTo(2,2);
  g.lineTo(w-2,2);
  g.lineTo(w-2,edge);
  g.lineTo(tip+point,edge);
  g.lineTo(tip,h-2);
  g.lineTo(tip-point,edge);
  g.lineTo(2,edge);
  g.closePath();
  g.lineJoin='round';
  g.lineWidth=Math.max(1.2,px*.06);
  g.fillStyle='#071419ef';
  g.strokeStyle=reply?'#8fddd3':'#e9be74';
  g.fill();g.stroke();
  g.font=font;
  g.textBaseline='middle';
  g.textAlign='center';
  g.fillStyle=reply?'#ccfff5':'#fff3d9';
  words.forEach((line,i)=>g.fillText(line,w/2,edge/2+px*1.23*(i-(words.length-1)/2)));
  canvas.textContent=words.join(' ');
}

// Player tags use a fixed 14px font in both renderers. A passerby can
// project two different speakers very close to one another.
function nameplates(names,W,H,measure){
  const boxes=[];
  for(const tag of names.children)if(!tag.hidden){
    const x=parseFloat(tag.style.left)*W/100,y=parseFloat(tag.style.top)*H/100;
    const radius=Math.min(185,W*.24,measure.measureText(tag.textContent).width+20)/2;
    boxes.push({x:x-radius-4,r:x+radius+4,y:y-26,b:y+3});
  }
  return boxes;
}

export function createOverheardCaptions({document,view}){
  const win=document.defaultView,hud=document.getElementById('hud');
  const layer=document.createElement('div'),names=document.getElementById('multiplayerNames');
  const measure=document.createElement('canvas').getContext('2d');
  measure.font='14px Georgia, serif';
  layer.id='overheardCaptions';
  hud.prepend(layer);
  const cards=new Map();
  let starts=new Map();
  function clear(){
    starts.clear();
    if(!cards.size)return;
    cards.clear();layer.replaceChildren();
    win.invalidateOverlay?.();
  }
  function update(state,conversations,now,hidden=false){
    if(hidden||!conversations?.length||view.waitingForCast||hud.hidden||
        hud.matches('.cinematic,.skipping,.finishing,.wizard-eye,.crystal-vision'))return clear();
    const {innerWidth:W,innerHeight:H,devicePixelRatio}=win;
    const density=Math.min(2,devicePixelRatio||1),visible=[],active=new Map();
    for(const record of conversations){
      // A guest can keep rendering between network samples. Do not show
      // an expired reply again during a stall, even when it went offscreen.
      const key=record.serial;
      const start=Math.min(starts.get(key)??Infinity,now*1000-(record.age||0));
      active.set(key,start);
      const age=now*1000-start,lifetime=speechLifetime(record);
      if(age>=lifetime)continue;
      const actor=state.objects.find(o=>o.id===record.id&&o.actor);
      if(!actor||!Number.isFinite(hearingDistance(state,record)))continue;
      const distance=hearingDistance(state,actor);
      if(!Number.isFinite(distance))continue;
      const point=view.actorPosition(actor,state);
      if(!point)continue; // Out of frame, behind a wall, or on a hidden floor.
      const text=(record.text??record.line??'').replace(/\s+/g,' ').trim();
      if(text)visible.push({record,point,text,distance,age,lifetime});
    }
    starts=active;
    // A quick answer can arrive in the same update as the next NPC page.
    // Give the answer a moment on screen, without stacking two full pages.
    visible.sort((a,b)=>Number(!!b.record.reply)-Number(!!a.record.reply)||a.distance-b.distance);
    const shown=new Set(),bounds=[],plates=nameplates(names,W,H,measure);
    let changed=false;
    for(const {record,point,text,age,lifetime} of visible){
      const {id,slot,serial,reply}=record;
      if(shown.has(slot))continue;
      let card=cards.get(slot);
      if(!card||card.serial!==serial||card.id!==id){
        const canvas=card?.canvas??document.createElement('canvas');
        card={canvas,serial,id};
      }
      const {canvas}=card;
      if(card.text!==text||card.W!==W||card.H!==H){
        Object.assign(card,{text,W,H,pages:layout(canvas,text,W,H)});
      }
      const page=card.pages[Math.floor(card.pages.length*age/lifetime)];
      const {w,h,px}=page,x=Math.round(W*point.x/100),y=Math.round(H*point.y/100);
      let left=Math.round(Math.max(6,Math.min(W-w-6,x-w/2))),top=y-h-2;
      const overlaps=b=>b.x<left+w&&left<b.r&&b.y<top+h&&top<b.b;
      // Move the text away from a neighbouring tag, keeping the point
      // over the speaker. A reply fits above its own player's name.
      for(const b of plates)if(overlaps(b)){
        const side=Math.round(x>b.r?b.r:b.x-w);
        if(side>=6&&side+w<=W-6&&Math.abs(side+w/2-x)<w*.3)left=side;
        else top=Math.floor(b.y-h);
      }
      if(top<2||bounds.some(overlaps))continue;
      const tip=Math.round(Math.max(px*.55,Math.min(w-px*.55,x-left)));
      bounds.push({x:left,y:top,r:left+w,b:top+h});
      shown.add(slot);
      if(card.page!==page||card.tip!==tip||card.density!==density){
        paint(canvas,page,reply,tip,density);
        canvas.dataset.actor=String(id);
        canvas.style.width=w+'px';canvas.style.height=h+'px';
        Object.assign(card,{page,tip,density});
        changed=true;
      }
      if(card.left!==left||card.top!==top){
        canvas.style.left=left+'px';canvas.style.top=top+'px';
        Object.assign(card,{left,top});
        changed=true;
      }
      if(!canvas.parentNode)layer.append(canvas);
      cards.set(slot,card);
    }
    for(const [slot,card] of cards)if(!shown.has(slot)){
      card.canvas.remove();cards.delete(slot);changed=true;
    }
    if(changed)win.invalidateOverlay?.();
  }
  return {update,clear,dispose(){clear();layer.remove();}};
}
