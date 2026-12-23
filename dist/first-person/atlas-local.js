import {roofs} from './arch-roofs.js';
import {isDeck,isStair} from './stairs.js';
import {prepareSigns} from './signs.js';

// A chart of the surface, north up. Only keep architectural footprints
// and public boards. Never cache the scene, actor IDs, loot or scripts.
const size=3072,block=(x,y)=>(y>>4)*192+(x>>4),index=(x,y)=>(y&15)*16+(x&15);
const water=new Set([2,7,8,12,13,19,20,26,30,48,64,65]);
const palette=['','#809368','#286375','#ddc998','#d7b079','#ab8058',
  '#c39869','#777b64','#587452','#618882','#eacb8e','#a58a61','#8c4033'];
const poison=12;
function ground(s,wet) {
  if(s===22||s>=113&&s<=117)return 9;
  if(wet||water.has(s))return 2;
  if(s===24)return 3;
  if([16,23,25,29,67,149].includes(s)||s>=85&&s<=109)return 4;
  if(s===17||s===150)return 5;
  if([0,1,18,21,27,47].includes(s))return 6;
  if(s===5||s>=49&&s<=63)return 7;
  if(s>=134&&s<=145)return 8;
  if(s===10||s===28||s===111||s>=118&&s<=133)return 10;
  if([14,15,84,112].includes(s))return 11;
  return 1;
}
const gates=new Set([271,272,484]);
const forts=new Set([191,192,260,263,352]);
const fences=new Set([420,421,422,378,538]);
const timber=new Set([170,171,172,173,174,175,176,891,956]);
const clay=new Set([156,908,966]);
function feature(o) {
  const {x,y,z,shape,w,d,sign}=o;
  if(o.actor||o.body||o.aboard||o.invisible||o.hidden)return;
  if(sign?.text&&!sign.plaque&&(shape===379||shape===360||shape===361))
    return {x,y,kind:'sign',name:sign.text,street:sign.street,vertical:sign.vertical};
  const box={x,y,w,d};
  if(roofs.has(shape))return {...box,kind:'roof',
    finish:timber.has(shape)?'#aa724a':clay.has(shape)?'#ad6243':'#767974'};
  // A solid upper floor can double as the rendered roof of the room
  // below. Keep its standing lift without painting over the street plan.
  if(isDeck(o)&&o.solid&&!o.movable&&z>=3&&Number.isInteger(o.h)&&o.h>0&&
     Number.isInteger(z)&&z+o.h<=31)return {...box,kind:z>=5?'level':'deck',level:z+o.h};
  if(z>=5)return;
  if(o.door||gates.has(shape))return {...box,kind:'door'};
  if(forts.has(shape))return {...box,kind:'fort'};
  if(fences.has(shape))return {...box,kind:'fence'};
  if(isStair(o))return {...box,kind:'stairs'};
  if(isDeck(o))return {...box,kind:'deck'};
  if(/\bwindow\b/i.test(o.name))return {...box,kind:'window'};
  if(/\b(wall|pillar)\b/i.test(o.name))return {...box,kind:'wall'};
  if(/\btree\b/i.test(o.name)&&o.solid)return {...box,kind:'tree'};
  if(shape===470)return {...box,kind:'well'};
}

// Sparse 16x16 blocks keep both revisits and drawing independent of the
// length of the journey. Replace features in the new scan, including the
// previous positions of doors that have swung open.
export function createSurvey(inscriptions,tfa) {
  const blocks=new Map();
  function at(x,y) {
    const id=block(x,y);
    if(!blocks.has(id))blocks.set(id,{tiles:new Uint8Array(256),items:[]});
    return blocks.get(id);
  }
  function nearby(x,y,r) {
    const result=[];
    for(let j=Math.max(0,y-r)>>4;j<=Math.min(size-1,y+r)>>4;j++)
      for(let i=Math.max(0,x-r)>>4;i<=Math.min(size-1,x+r)>>4;i++){
        const b=blocks.get(j*192+i);
        if(b)result.push(b);
      }
    return result;
  }
  function survey({x,y,map,dungeon,radius:r,objects=[],cells,terrain=[]}) {
    if(map||dungeon||!Number.isInteger(r))return;
    for(const b of nearby(x,y,r))
      b.items=b.items.filter(o=>Math.abs(o.x-x)>r||Math.abs(o.y-y)>r);
    function tile(i,j,s,wet) {
      if(i<0||i>=size||j<0||j>=size)return;
      // Shape_info::is_poisonous applies to flat terrain. On objects
      // the same bit means a field. Only mark tiles already surveyed.
      at(i,j).tiles[index(i,j)]=s<150&&(tfa?.[3*s+1]&16)?poison:ground(s,wet);
    }
    if(cells) {
      const side=2*r+1;
      for(let i=0;i<cells.length;i++)if(cells[i]!==65535)
        tile(x-r+i%side,y-r+Math.floor(i/side),cells[i]&32767,cells[i]>>>15);
    } else for(const t of terrain)tile(t.x,t.y,t.shape,t.water);
    // The renderer may reuse scenery on an unchanged scan. Derive any
    // missing lettering on copies so the atlas never modifies the scene.
    const missing=objects.some(o=>[360,361,379].includes(o.shape)&&!o.sign);
    const list=missing?objects.map(o=>[360,361,379,820].includes(o.shape)?{...o}:o):objects;
    if(missing)prepareSigns(list,inscriptions);
    for(const o of list){
      const item=feature(o);
      if(item&&Math.abs(o.x-x)<=r&&Math.abs(o.y-y)<=r)at(o.x,o.y).items.push(item);
    }
  }
  function levels(x,y) {
    // A deck above water is a crossing. There is no ground floor to
    // choose underneath it. Low steps and paving remain ordinary pins.
    if(blocks.get(block(x,y))?.tiles[index(x,y)]===2)return [];
    const floors=new Set();
    // The south-east anchor can lie up to seven tiles into another block.
    for(const b of nearby(x,y,7))for(const o of b.items)
      if(o.level!=null&&x<=o.x&&x>o.x-o.w&&y<=o.y&&y>o.y-o.d)floors.add(o.level);
    return floors.size?[0,...[...floors].sort((a,b)=>a-b)]:[];
  }
  function waypoint(x,y,z=0){
    const p={name:'Waypoint',x,y},floors=levels(x,y);
    if(floors.length)p.z=floors.reduce((a,b)=>Math.abs(z-a)<=Math.abs(z-b)?a:b);
    return p;
  }
  return {survey,levels,waypoint,reset:()=>blocks.clear(),
    tile:(x,y)=>blocks.get(block(x,y))?.tiles[index(x,y)],
    items:(x,y,r)=>nearby(x,y,r).flatMap(b=>b.items)};
}

// Paint only the visible window. Even at maximum zoom the canvas is
// the size of the dialog, never the size of the magnified world.
export function drawLocal(canvas,read,survey,{cx,cy,span}) {
  const width=canvas.clientWidth;
  const resolution=Math.round(width*Math.min(window.devicePixelRatio,2));
  if(canvas.width!==resolution)canvas.width=canvas.height=resolution;
  const ctx=canvas.getContext('2d'),unit=resolution/span,r=span/2;
  const screenX=x=>(x-cx+r)*unit,screenY=y=>(y-cy+r)*unit;
  const left=Math.max(0,Math.floor(cx-r)),right=Math.min(size-1,Math.ceil(cx+r));
  const top=Math.max(0,Math.floor(cy-r)),bottom=Math.min(size-1,Math.ceil(cy+r));
  const signs=[],items=survey.items(cx,cy,r+10);
  let poisonous=false;
  ctx.save();
  ctx.fillStyle='#192e32';ctx.fillRect(0,0,resolution,resolution);
  for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
    const seen=survey.tile(x,y),type=seen||ground(read(x,y));
    const i=Math.round(screenX(x-.5)),j=Math.round(screenY(y-.5));
    const w=Math.round(screenX(x+.5))-i,h=Math.round(screenY(y+.5))-j;
    const noise=(Math.imul(x,73856093)^Math.imul(y,19349663))&15;
    ctx.globalAlpha=(seen?1:.59)-noise*.006;
    ctx.fillStyle=palette[type];ctx.fillRect(i,j,w,h);
    if(type===poison){
      poisonous=true;
      ctx.strokeStyle='#ffc9a2';
      ctx.lineWidth=Math.max(1,unit*.12);
      ctx.beginPath();
      ctx.moveTo(i,j+h);ctx.lineTo(i+w,j);ctx.stroke();
      continue;
    }
    if(!seen||unit<5)continue;
    if(type===3||type===5||type===2&&noise<3) {
      ctx.fillStyle=type===2?'#afdedc65':'#54371930';
      ctx.fillRect(i,j,w,1);
      if(type===3)ctx.fillRect(i+(y%2?w*.5:0),j,1,h);
    }else if((type===1||type===8)&&noise<6){
      ctx.fillStyle='#425a3b60';ctx.fillRect(i+w*.3,j+h*.4,1.5,h*.23);
      ctx.fillRect(i+w*.58,j+h*.3,1.5,h*.23);
    }
  }
  ctx.globalAlpha=1;
  // World tile centres are integer coordinates. Exult measures each
  // rectangular footprint from its south-east tile back to the north-west.
  ctx.translate(screenX(0),screenY(0));ctx.scale(unit,unit);
  function box(o,color,inset=0,shift=0) {
    ctx.fillStyle=color;
    ctx.fillRect(o.x+.5-o.w+inset+shift,o.y+.5-o.d+inset+shift,o.w-2*inset,o.d-2*inset);
  }
  for(const o of items) {
    if(o.kind==='sign')signs.push(o);
    if(o.kind==='deck')box(o,'#bc8b5e');
    if(o.kind==='roof') {
      box(o,o.finish,-.025);
      for(let j=0;j<o.d;j++){
        ctx.fillStyle='#40221433';
        ctx.fillRect(o.x+.5-o.w,o.y-j-.09,o.w,.09);
        ctx.fillStyle='#fce0b24a';
        ctx.fillRect(o.x+.5-o.w,o.y-j,o.w,.07);
        if(unit>8)for(let i=0;i<o.w;i+=2)
          ctx.fillRect(o.x-i-(j%2),o.y-j,.06,1);
      }
    }
    if(o.kind==='wall'||o.kind==='fort'||o.kind==='window')box(o,'#30231e5e',-.04,.48);
  }
  for(const o of items) {
    const {kind,x,y,w,d}=o;
    if(kind==='sign')continue;
    if(kind==='tree'||kind==='well'){
      const tree=kind==='tree',radius=tree?1.52:.85;
      ctx.save();
      ctx.translate(x-(w-1)/2,y-(d-1)/2);
      ctx.beginPath();ctx.arc(.38,.45,radius,0,Math.PI*2);
      ctx.fillStyle='#27372560';ctx.fill();
      ctx.beginPath();
      if(tree){
        ctx.rotate((x^y)%6);
        for(let n=0;n<7;n++){
          const a=n*2*Math.PI/7;
          ctx.arc(Math.cos(a),Math.sin(a),.62,a-1.23,a+1.23);
        }
        ctx.closePath();
      }else ctx.arc(0,0,radius,0,Math.PI*2);
      ctx.fillStyle=tree?'#416743':'#2a6975';ctx.fill();ctx.lineWidth=.18;
      ctx.strokeStyle=tree?'#334737':'#f8da9a';ctx.stroke();
      if(tree){
        ctx.fillStyle='#61834b';
        ctx.beginPath();ctx.arc(-.32,-.23,.97,0,Math.PI*2);ctx.fill();
        ctx.strokeStyle='#a6b86e';
        ctx.beginPath();ctx.arc(-.32,-.23,.81,3.8,5.53);ctx.stroke();
      }
      ctx.restore();
    }
    if(kind==='wall'||kind==='window'||kind==='fort'){
      box(o,'#392f28',-.09);
      box(o,kind==='fort'?'#85735b':kind==='window'?'#aae0d8':'#e6bd85',.16);
      if(kind==='fort'&&unit>4){
        ctx.strokeStyle='#554537';ctx.lineWidth=.08;
        ctx.strokeRect(x+.87-w,y+.87-d,w-.74,d-.74);
      }
    }
    if(kind==='fence'||kind==='stairs') {
      box(o,'#543922',kind==='fence'?.29:.02);
      box(o,kind==='fence'?'#ebc087':'#ebcc9b',kind==='fence'?.42:.1);
    }
  }
  for(const o of items)if(o.kind==='door') {
    box(o,'#603c1e',-.17);
    box(o,'#ffdd70',.04);
    box(o,'#fff5bf',.29);
  }
  ctx.restore();
  const shade=ctx.createRadialGradient(resolution/2,resolution/2,resolution*.25,
    resolution/2,resolution/2,resolution*.73);
  shade.addColorStop(0,'#331a0800');shade.addColorStop(1,'#25190d62');
  ctx.fillStyle=shade;ctx.fillRect(0,0,resolution,resolution);
  return {signs,poisonous};
}
