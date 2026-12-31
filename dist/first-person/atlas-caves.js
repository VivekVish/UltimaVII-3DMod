import {isStair} from './stairs.js';
import {hinged,doorOpen} from './door-motion.js';
import {inAmbrosia,insideCube} from './cube.js';
import {cubeSpan,spanTiles,grateTile} from './cube-spans.js';

// A page in the adventure's notebook. Only map the party's immediate
// surroundings, never the rest of a loaded chunk or a remote camera.
const FLOOR=1,ROCK=2,WATER=3,DOOR=4,GATE=5,STAIRS=6,EXIT=7,TRAIL=8,FIELD=9,VOID=10;
const index=(x,y)=>y*4096+x;
const valid=v=>Number.isInteger(v)&&v>=0&&v<3072;
const inCube=(x,y,pad=0)=>x>=1836-pad&&x<=1874+pad&&y>=2796-pad&&y<=2847+pad;
const inSphere=(x,y)=>x>=581&&x<=618&&y>=1253&&y<=1290;
const blocked=kind=>kind===ROCK||kind===FIELD||kind===VOID;
export const inDeceit=({x,y,map,dungeon})=>map===0&&!!dungeon&&x>=2608&&x<2816&&y>=832&&
  (y<1108||x<2624&&y<1116);
// The channel still holds water when the movable board is in place.
// Keep the water in the notebook and overlay support only on a known
// square while the actual board spans it, including on older saves.
export const hallPlank=o=>o.shape===984&&o.frame===4&&o.z===0&&o.x===2597&&o.y===2777&&
  o.w===4&&o.d===1&&o.h===1&&o.solid&&!o.hidden&&!o.invisible&&!o.aboard;
const crossing=index(2595,2777);
// Despise's pillar fires twelve tiles from each face (two tiles from
// its centre). Each fireball explodes within two tiles of its endpoint.
// These shots never become floor objects. Keep them out of walking
// routes without revealing a trap or overwriting saved footprints.
function despiseTrap(x,y){
  // Approaching the broken third mirror hurts the entire party.
  if(x>=563&&x<=565&&y>=933&&y<=935)return true;
  if(x<566||x>629||y<965||y>1016)return false;
  const dx=Math.abs(x-582),dy=Math.abs(y-999);
  if(dx===0&&dy<=14||dy===0&&dx<=14)return true;
  if(dx<=2&&Math.abs(dy-14)<=2||dy<=2&&Math.abs(dx-14)<=2)return true;
  // Temporary fire and poison fields materialise only on approach.
  return x>=582&&x<=583&&y>=982&&y<=983||
    x>=628&&x<=629&&y>=1015&&y<=1016||x>=581&&x<=583&&y>=965&&y<=967;
}
export const caveHazard=(map,x,y)=>valid(x)&&valid(y)&&(map.tile(x,y)===FIELD||despiseTrap(x,y));
export const caveWall=(map,x,y)=>valid(x)&&valid(y)&&map.tile(x,y)===ROCK;

// These traps don't leave a field on the ground. Prefer the north wall
// beside the bow slits, and the clear strip past the lightning and
// confusion triggers. A party already in a firing lane can still leave.
export function deceitExposure(x,y){
  return y>=1029&&y<=1035&&x>=2652&&x<=2716&&x%4===0||
    y>=971&&y<=973&&x>=2757&&x<=2759||y>=900&&y<=906&&x>=2724&&x<=2730||
    y>=869&&y<=889&&x>=2733&&x<=2753;
}

// Despise's working mirrors and four one-way crossings look like floor,
// even in saved maps with both sides surveyed. Stop at the first tile
// that would teleport the Avatar, whichever direction we approach from.
function hiddenCrossing(x,y){
  return x>=564&&x<=566&&(y>=929&&y<=931||y>=937&&y<=939)||
    x>=607&&x<=623&&y>=959&&y<=975||   // first crossing
    x>=639&&x<=655&&y>=991&&y<=1007||  // return to the entrance
    x>=687&&x<=703&&y>=1007&&y<=1023|| // second crossing
    x>=707&&x<=715&&y>=1027&&y<=1035;  // return to the west passage
}

export const unsafePassage=(x,y)=>despiseTrap(x,y)||hiddenCrossing(x,y);

// Route planning is limited to what this adventure has charted. Gates
// and cave mouths are useful destinations, never intermediate steps.
export function caveTerrain(map,x,y,origin=false){
  if(!valid(x)||!valid(y))return;
  const kind=map.tile(x,y);
  switch(kind){
    case FLOOR: case TRAIL:
      if(!origin&&despiseTrap(x,y))return;
      return hiddenCrossing(x,y)?'threshold':kind===TRAIL?'trail':'floor';
    case STAIRS:return 'floor';
    case DOOR:return 'door';
    case GATE: case EXIT:return 'threshold';
  }
}
const radius=12;
const rays=[];
for(let y=-radius;y<=radius;y++)for(let x=-radius;x<=radius;x++){
  if(Math.hypot(x,y)>radius)continue;
  const steps=Math.max(Math.abs(x),Math.abs(y));
  if(steps<1)continue;
  const ray=[];
  for(let i=1;i<=steps;i++)ray.push([Math.round(i*x/steps),Math.round(i*y/steps)]);
  rays.push(ray);
}

// Resolve the southeast-anchored footprints once per scenery refresh.
// Don't chart actors, loot, invisible triggers, or the overlying roof.
function features(objects,z){
  const cells=new Map();
  for(const o of objects){
    if(o.actor||o.hidden||o.invisible||o.body||o.aboard)continue;
    let kind;
    if(o.z===5&&(o.shape===931||o.shape===959))kind=EXIT;
    else if(o.z>z+3||o.z+o.h<z)continue;
    // A swung leaf stands perpendicular to the passage. The empty
    // opening becomes floor, and the leaf itself now blocks that side.
    else if(o.door)kind=hinged(o)&&doorOpen(o,objects)?ROCK:DOOR;
    else if(o.shape===776||o.shape===777||o.shape===157||o.shape===779)kind=GATE;
    else if(o.shape===895||o.shape===900||o.shape===902||o.shape===756)kind=FIELD;
    else if(isStair(o))kind=STAIRS;
    else if(z===1&&o.z===0&&o.shape===364&&inSphere(o.x,o.y))kind=FLOOR;
    // The Cube has no ground between the suspended paths. Use the
    // actual floor records, including spans created by the puzzle.
    // A glass wall on top of a floor wins in either enumeration order.
    else if(z===1&&o.z===0&&o.h===1&&o.solid&&inCube(o.x,o.y)&&
      (o.shape===368||o.shape===369||o.shape===370||o.shape===829))kind=FLOOR;
    else if(o.solid&&!o.movable&&o.z+o.h>z+2)kind=ROCK;
    else continue;
    for(let j=0;j<o.d;j++)for(let i=0;i<o.w;i++){
      // The southern lintel overhangs its opening by one tile on the east.
      const key=index(o.x-i-(o.shape===931?1:0),o.y-j);
      if(kind>(cells.get(key)||0))cells.set(key,kind);
    }
  }
  return cells;
}

export function createCaveMap(){
  const seen=new Map();
  const spans=new Map();
  let last=-1,scene,layout,lift,waypoint,trace,revision=0;
  let bridged=false;
  let deceitClosed;
  function tile(x,y){
    const key=index(x,y),kind=seen.get(key)||0;
    return bridged&&key===crossing&&kind===WATER?FLOOR:kind;
  }
  // Opening a door from the hinge side can put the swung leaf over
  // the Avatar. Allow a step out, without charting a path through it.
  function underLeaf({x,y,z}){
    return tile(x,y)===ROCK&&scene?.objects.some(o=>hinged(o)&&o.z===z&&
      x>o.x-o.w&&x<=o.x&&y>o.y-o.d&&y<=o.y&&doorOpen(o,scene.objects));
  }
  function mark(x,y){
    if(x===null){if(trace)trace=undefined;else waypoint=undefined;return;}
    if(!valid(x)||!valid(y)||!tile(x,y)||blocked(tile(x,y)))return false;
    trace=undefined;
    waypoint={x,y,dungeon:true,name:tile(x,y)===EXIT?'Cave mouth':'Cave marker'};
    return true;
  }
  // Search the notebook only. Straight-line distance can point through
  // a rock wall to a different cave. Don't cross gates or hidden terrain.
  function connected(from,match,span=Infinity){
    const {x,y}=from;
    if(!tile(x,y))return;
    const queue=[index(x,y)],visited=new Set(queue);
    for(let i=0;i<queue.length;i++){
      const key=queue[i],kind=tile(key&4095,key>>12);
      if(hiddenCrossing(key&4095,key>>12)||i!==0&&despiseTrap(key&4095,key>>12))continue;
      const result=match(key&4095,key>>12,kind);
      if(result)return result;
      if(kind!==FLOOR&&kind!==TRAIL&&kind!==DOOR&&kind!==STAIRS&&(i!==0||!underLeaf(from)))continue;
      for(const d of [1,-1,4096,-4096]){
        const next=key+d;
        if(Math.abs((next&4095)-x)>span||Math.abs((next>>12)-y)>span)continue;
        if(seen.has(next)&&!visited.has(next)){visited.add(next);queue.push(next);}
      }
    }
  }
  // The compass, journal and route follower can all ask about the same
  // pin several times per frame. Redo the search only after a change.
  let connection;
  function connects(from,to){
    const start=index(from.x,from.y),end=index(to.x,to.y);
    if(connection?.revision!==revision||connection.start!==start||connection.end!==end||connection.z!==from.z){
      const found=!!connected(from,(x,y)=>x===to.x&&y===to.y);
      connection={revision,start,end,z:from.z,found};
    }
    return connection.found;
  }
  function entrance(from,returning=false){
    // The nearest opening on Ambrosia can lead straight back into the
    // crater. A return to the coast needs the charted garden arch. Keep
    // the atlas's ordinary nearest-mouth button useful in both directions.
    const coast=returning&&inAmbrosia(from);
    // The nearer opening in Deceit leads to Iskander's enclosed meadow.
    // Only a quest return needs the south mouth. J still finds either.
    const south=returning&&inDeceit(from);
    return connected(from,(x,y,kind)=>kind===EXIT&&(!coast||x===2807&&y===192)&&
      (!south||y===1104&&x>=2710&&x<=2713)&&
      {x,y,dungeon:true,name:'Cave mouth'});
  }
  function survey(s){
    scene=s.dungeon&&!s.map&&!s.wizardEye&&!s.vision?s:undefined;
    // The southeast bend is out of range of both the switch and its
    // shutter. Remember the last observation until one comes into view
    // again. The handle changes before the shutter finishes moving.
    if(scene&&inDeceit(scene)){
      const handle=scene.objects.find(o=>o.shape===788&&o.x===2707&&o.y===921&&o.z===1);
      if(handle)deceitClosed=handle.frame===3;
      else{
        const wall=scene.objects.find(o=>(o.shape===876||o.shape===935)&&o.y===915&&
          (o.x===2727||o.x===2731)&&o.z===0);
        if(wall)deceitClosed=wall.shape===876;
      }
    }
    const present=!!scene&&scene.x>=2576&&scene.x<2656&&scene.y>=2720&&scene.y<2832&&scene.objects.some(hallPlank);
    if(present!==bridged){bridged=present;revision++;}
    // Overlays are live ink. Never persist a bridge, change the footing
    // seen by the route finder, or chart previously unseen tiles.
    spans.clear();
    if(scene&&insideCube(scene))for(const o of scene.objects){
      if(cubeSpan(o))spanTiles(o,(x,y)=>spans.set(index(x,y),o.d===4?'vertical':'horizontal'));
    }
    if(!scene)trace=undefined;
    last=-1;layout=null;
    if(scene)walk(scene);
  }
  function walk({x,y,z,dungeon,map,wizardEye,vision}){
    if(!scene||!dungeon||map||wizardEye||vision||!valid(x)||!valid(y))return;
    const here=index(x,y);
    if(last===here&&z===lift)return;
    last=here;
    const cube=z===1&&inCube(x,y),sphere=z===1&&inSphere(x,y),fresh=!layout||lift!==z;
    if(fresh){
      layout=features(scene.objects,z);
      lift=z;
    }
    const r=scene.radius,side=2*r+1;
    function remember(i,j,key,kind){
      if(seen.get(key)===kind)return;
      revision++;
      if(blocked(kind)&&waypoint?.x===i&&waypoint.y===j)waypoint=undefined;
      seen.set(key,kind);
    }
    if((cube||sphere)&&fresh){
      // Revoke a remembered crossing when its span has disappeared.
      // Never reveal a new one outside the normal sight radius. Leave
      // room for the southeast anchor of a four-tile span at the edge.
      for(let b=0;b<side-3;b++)for(let a=0;a<side-3;a++){
        if(cube&&scene.cells?.[b*side+a]!==48)continue;
        const i=scene.x+a-r,j=scene.y+b-r,key=index(i,j),old=seen.get(key);
        if(old!==FLOOR&&old!==TRAIL||cube&&!inCube(i,j,radius)||sphere&&!inSphere(i,j))continue;
        const kind=layout.get(key)||VOID;
        if(blocked(kind))remember(i,j,key,kind);
      }
    }
    function visible(i,j){
      if(!valid(i)||!valid(j))return false;
      const a=i-scene.x+r,b=j-scene.y+r;
      if(a<0||a>=side||b<0||b>=side)return false;
      const ground=scene.cells?.[b*side+a];
      if(ground===65535)return false;
      const key=index(i,j);
      // Black Gate tile 48 has its solid TFA bit set even though no
      // wall object occupies the cell. An elevated walkway can cross it.
      // The Sphere's floor texture also fills the void between islands.
      // Only the actual six-by-six platforms can support a walking route.
      let kind=layout.get(key)||(sphere?VOID:ground&32768?WATER:ground===48&&z===0?ROCK:cube?VOID:FLOOR);
      if(kind===FLOOR&&(key===here||seen.get(key)===TRAIL))kind=TRAIL;
      remember(i,j,key,kind);
      return kind!==ROCK&&kind!==DOOR;
    }
    visible(x,y);
    for(const ray of rays){
      let u=0,v=0;
      for(const [i,j] of ray){
        // A diagonal cannot see between two touching wall corners.
        if(i!==u&&j!==v&&!visible(x+i,y+v)&&!visible(x+u,y+j))break;
        if(!visible(x+i,y+j))break;
        u=i;v=j;
      }
    }
  }
  // Each word holds a run of up to 16 identical cells on one row.
  // No live objects or history of NPC positions enter the archive.
  function save(){
    if(!seen.size)return;
    const keys=Array.from(seen.keys()).sort((a,b)=>a-b),runs=[];
    for(let i=0;i<keys.length;){
      const first=keys[i],kind=seen.get(first);
      let n=1;
      while(n<16&&keys[i+n]===first+n&&seen.get(first+n)===kind)n++;
      runs.push(first|((n-1)<<24)|(kind<<28));i+=n;
    }
    return {runs,marker:waypoint&&[waypoint.x,waypoint.y]};
  }
  function load(data){
    revision++;
    bridged=false;
    deceitClosed=undefined;
    seen.clear();spans.clear();trace=waypoint=layout=scene=undefined;last=-1;
    if(!Array.isArray(data?.runs))return;
    let end=-1;
    for(const word of data.runs){
      const first=word&0xffffff,kind=word>>>28,n=1+(word>>>24&15);
      if(!Number.isInteger(word)||(word|0)!==word||first<=end||kind<1||kind>VOID||
        !valid(first>>12)||!valid((first&4095)+n-1)){
        seen.clear();return;
      }
      end=first+n-1;
      for(let k=first;k<=end;k++)seen.set(k,kind);
    }
    if(Array.isArray(data.marker))mark(data.marker[0],data.marker[1]);
  }
  // A quest can request a temporary return route. Keep the player's own
  // saved marker (possibly in a different dungeon) intact.
  function retrace(from){
    trace=from?entrance(from,true):undefined;
    // Quest returns here all use south-facing arches. A marker chosen
    // in J is independent and keeps its normal approach from any side.
    if(trace){
      trace.turn=Math.PI;
      trace.instruction='Cave mouth · Walk south to leave the cave.';
    }
  }
  function detail(x,y){
    if(!scene||!insideCube(scene)||!inCube(x,y))return;
    const kind=tile(x,y);
    if(kind===FLOOR||kind===TRAIL)return grateTile(x,y)?'grate':spans.get(index(x,y));
  }
  return {survey,walk,tile,save,load,mark,entrance,retrace,underLeaf,connected,connects,detail,
    get deceitClosed(){return deceitClosed;},
    followLeg(point){trace=point;},get waypoint(){return trace??waypoint;},
    get revision(){return revision;}};
}

// Keep the arch legible even at the widest zoom. Both charts use the
// same sign, with just the icon on the small round dial.
function exitIcon(ctx,x,y,size,vertical,bearing){
  ctx.save();
  ctx.translate(x,y);ctx.scale(size/24,size/24);
  ctx.lineJoin='round';ctx.strokeStyle='#09291e';ctx.fillStyle='#176444';
  ctx.beginPath();
  if(bearing===undefined){
    ctx.arc(0,-1,9,Math.PI,2*Math.PI);
    ctx.lineTo(9,10);ctx.lineTo(-9,10);
  }else{
    ctx.rotate(bearing);
    ctx.moveTo(0,-10);ctx.lineTo(9,9);ctx.lineTo(0,5);ctx.lineTo(-9,9);
  }
  ctx.closePath();
  ctx.lineWidth=5;ctx.stroke();ctx.fill();
  ctx.lineWidth=2;ctx.strokeStyle='#90ffb7';ctx.stroke();
  if(bearing===undefined&&vertical!==undefined){
    // A single charted tile doesn't yet reveal which way the arch faces.
    if(!vertical)ctx.rotate(Math.PI/2);
    ctx.strokeStyle='#fff6d1';ctx.lineWidth=2.5;
    ctx.beginPath();ctx.moveTo(-6,1);ctx.lineTo(5,1);
    ctx.moveTo(0,-4);ctx.lineTo(5,1);ctx.lineTo(0,6);ctx.stroke();
  }
  ctx.restore();
}

export function drawCave(canvas,map,{cx,cy,span,snap=false,entrance,selected}){
  const size=canvas.clientWidth*Math.min(window.devicePixelRatio,2);
  const w=snap?Math.ceil(size/span)*span:Math.round(size);
  if(canvas.width!==w)canvas.width=canvas.height=w;
  if(!w)return {signs:[]};
  const ctx=canvas.getContext('2d'),unit=w/span;
  const paper=ctx.createRadialGradient(w/2,w/2,0,w/2,w/2,w*.72);
  paper.addColorStop(0,'#263038');paper.addColorStop(1,'#101317');
  ctx.fillStyle=paper;ctx.fillRect(0,0,w,w);
  const left=cx-span/2,top=cy-span/2;
  ctx.save();ctx.scale(unit,unit);ctx.translate(-left,-top);
  // A faint drafting grid provides scale without disclosing the cave extent.
  ctx.beginPath();
  for(let x=Math.ceil(left/8)*8;x<=left+span;x+=8){ctx.moveTo(x,top);ctx.lineTo(x,top+span);}
  for(let y=Math.ceil(top/8)*8;y<=top+span;y+=8){ctx.moveTo(left,y);ctx.lineTo(left+span,y);}
  ctx.strokeStyle='#c9ab7a1c';ctx.lineWidth=1/unit;ctx.stroke();
  const colors=['','#c9b28a','#5b5145','#467a89','#ffd46d','#64efea','#eee2cf','#82efab','#c9b28a','#b5452c','#101524'];
  const symbols=[],exits=[];
  const edges=new Path2D(),hatch=new Path2D();
  const passage=v=>v&&v!==ROCK&&v!==VOID;
  for(let y=Math.floor(top);y<=top+span+1;y++)for(let x=Math.floor(left);x<=left+span+1;x++){
    const kind=map.tile(x,y);
    if(!kind)continue;
    ctx.fillStyle=colors[kind];ctx.fillRect(x-.51,y-.51,1.02,1.02);
    if(kind===ROCK||kind===VOID){
      for(const d of [-1,1]){
        if(passage(map.tile(x+d,y))){
          edges.moveTo(x+d*.5,y-.52);edges.lineTo(x+d*.5,y+.52);
        }
        if(passage(map.tile(x,y+d))){
          edges.moveTo(x-.52,y+d*.5);edges.lineTo(x+.52,y+d*.5);
        }
      }
      if(kind===VOID)continue;
      hatch.moveTo(x-.5,y+.5);hatch.lineTo(x+.5,y-.5);
      hatch.moveTo(x-.5,y);hatch.lineTo(x,y-.5);
      hatch.moveTo(x,y+.5);hatch.lineTo(x+.5,y);
    }else{
      if(kind===FLOOR||kind===TRAIL){
        const detail=map.detail?.(x,y);
        if(detail){
          const grate=detail==='grate';
          ctx.fillStyle=grate?'#ec7147':'#73cfee';
          ctx.fillRect(x-.51,y-.51,1.02,1.02);
          ctx.fillStyle=grate?'#853221':'#d2ffff';
          for(const edge of [-.32,.22]){
            if(detail==='horizontal')ctx.fillRect(x-.5,y+edge,1,.1);
            else ctx.fillRect(x+edge,y-.5,.1,1);
          }
        }else{
          const n=(x*13+y*27+x*y*7)&7;
          ctx.fillStyle='rgba(83,50,23,'+(.009*n)+')';
          ctx.fillRect(x-.5,y-.5,1,1);
        }
      }
      if(kind!==FLOOR&&kind!==WATER)symbols.push([x,y,kind]);
    }
  }
  ctx.strokeStyle='#312417aa';ctx.lineWidth=.09;ctx.stroke(hatch);
  ctx.strokeStyle='#3f2a19';ctx.lineWidth=.38;ctx.stroke(edges);
  ctx.strokeStyle='#e8cf97';ctx.lineWidth=.115;ctx.stroke(edges);
  for(const [x,y,kind] of symbols){
    if(kind===TRAIL){
      ctx.fillStyle='#6a381b';ctx.beginPath();ctx.arc(x,y,.2,0,2*Math.PI);ctx.fill();
    }else if(kind===EXIT){
      // Group the charted part of each four-tile lintel, even when
      // the viewport cuts through it. Never consult live scenery here.
      if(exits.some(e=>e.contains({x,y})))continue;
      let l=x,r=x,t=y,b=y;
      while(l>x-3&&map.tile(l-1,y)===EXIT)l--;
      while(r<x+3&&map.tile(r+1,y)===EXIT)r++;
      while(t>y-3&&map.tile(x,t-1)===EXIT)t--;
      while(b<y+3&&map.tile(x,b+1)===EXIT)b++;
      exits.push({x:(l+r)/2,y:(t+b)/2,vertical:l===r&&t===b?undefined:b>t,
        contains:p=>p&&p.x>=l&&p.x<=r&&p.y>=t&&p.y<=b});
    }else if(kind===FIELD){
      ctx.strokeStyle='#ffd59d';ctx.lineWidth=.135;ctx.beginPath();
      ctx.moveTo(x-.28,y-.28);ctx.lineTo(x+.28,y+.28);
      ctx.moveTo(x-.28,y+.28);ctx.lineTo(x+.28,y-.28);ctx.stroke();
    }else if(kind===STAIRS){
      ctx.fillStyle='#5b5141';
      for(const d of [-.3,0,.3])ctx.fillRect(x-.45,y+d,.9,.08);
    }else {
      ctx.fillStyle=kind===GATE?'#115966':'#7c511c';
      ctx.fillRect(x-.35,y-.35,.7,.7);
      ctx.fillStyle=colors[kind];ctx.fillRect(x-.22,y-.22,.44,.44);
    }
  }
  ctx.restore();
  const signs=[],pixel=w/canvas.clientWidth,margin=snap?0:12*pixel/unit;
  let distant=entrance;
  for(const e of exits){
    // The gold pin takes the arch's place when this exit is selected.
    const pinned=e.contains(selected),nearest=e.contains(entrance);
    const {x,y}=pinned?selected:e;
    if(Math.max(Math.abs(x-cx),Math.abs(y-cy))>span/2-margin)continue;
    if(nearest)distant=undefined;
    if(!pinned)exitIcon(ctx,(x-left)*unit,(y-top)*unit,(snap?15:24)*pixel,e.vertical);
    if(!snap){
      const point=pinned?selected:nearest?entrance:{x:Math.round(x),y:Math.round(y)};
      signs.push({x,y,point,name:'Exit',vertical:e.vertical});
    }
  }
  // A bearing to the nearest connected exit doesn't replace the player's pin.
  if(distant&&map.tile(distant.x,distant.y)===EXIT){
    const dx=distant.x-cx,dy=distant.y-cy,d=Math.max(Math.abs(dx),Math.abs(dy));
    // Leave the compass rose and distance scale clear in the corners.
    const inset=dx>.68*d&&dy<-.68*d?w*.14+12*pixel:
      dx<-.62*d&&dy>.8*d?56*pixel:18*pixel;
    const scale=(w/2-inset)/(d*unit);
    const x=cx+dx*scale,y=cy+dy*scale,vertical=Math.abs(dx)>Math.abs(dy);
    exitIcon(ctx,(x-left)*unit,(y-top)*unit,24*pixel,vertical,Math.atan2(dx,-dy));
    signs.push({x,y,name:'Exit',offscreen:true,vertical});
  }
  return {signs};
}
