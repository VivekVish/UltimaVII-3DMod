import {insideCube,cubeFireTraps} from './cube.js';

// Exult anchors each span at the southeast end. The two frames are
// created by 0810. Other frames of the same shapes are permanent floor.
export const cubeSpan=o=>o.z===0&&!o.actor&&!o.hidden&&!o.invisible&&o.h===1&&!!o.solid&&
  o.x>=1836&&o.x<=1874&&o.y>=2796&&o.y<=2847&&(
    o.shape===368&&o.frame===8&&o.w===4&&o.d===1||
    o.shape===369&&o.frame===5&&o.w===1&&o.d===4);

export function spanTiles(span,visit){
  for(let i=0;i<4;i++)visit(span.x-(span.w===4?i:0),span.y-(span.d===4?i:0));
}

export function grateTile(x,y){
  return cubeFireTraps.some(([u,v])=>u>=x&&u<x+2&&v>=y&&v<y+2);
}

const compass=['north','northeast','east','southeast','south','southwest','west','northwest'];
export function bridgeMessage(event,at){
  const dx=event.x-at.x,dy=event.y-at.y;
  if(event.kind==='open'&&(event.vertical?dx===0&&Math.abs(dy)<=1.5:dy===0&&Math.abs(dx)<=1.5))return '';
  const direction=compass[(Math.round(Math.atan2(dx,-dy)*4/Math.PI)+8)%8];
  return (event.kind==='open'?'Bridge opened':'Bridge vanished')+' · '+direction;
}

// Multiple triggers can fire together. Prefer a new crossing off the
// player's trail, then the nearest one. A reload can replace
// every handle at once, so only compare geometry in a continuous walk.
export function watchSpans(walked=()=>false){
  let previous,revision,x,y;
  const reset=()=>{previous=undefined;};
  function update(s){
    if(!insideCube(s)||!s.dungeon||s.wizardEye||s.vision||s.recovery){
      reset();return;
    }
    const now=new Map();
    for(const o of s.objects)if(cubeSpan(o))now.set((o.y*4096+o.x)*2+(o.d===4),o);
    const prior=previous;
    const fresh=!prior||s.revision!==revision||Math.max(Math.abs(x-s.x),Math.abs(y-s.y))>4;
    previous=now;revision=s.revision;x=s.x;y=s.y;
    if(fresh)return;
    const changes=[];
    function add(kind,o){
      const x=o.x-(o.w-1)/2,y=o.y-(o.d-1)/2;
      const vertical=o.d===4;
      const familiar=vertical?walked(x,y-2.5)||walked(x,y+2.5):walked(x-2.5,y)||walked(x+2.5,y);
      changes.push({kind,x,y,vertical,distance:Math.hypot(x-s.x,y-s.y),familiar});
    }
    for(const [k,o] of now)if(!prior.has(k))add('open',o);
    for(const [k,o] of prior)if(!now.has(k))add('close',o);
    if(changes.length)return changes.sort((a,b)=>(b.kind==='open')-(a.kind==='open')||
      b.familiar-a.familiar||a.distance-b.distance);
  }
  return {update,reset};
}
