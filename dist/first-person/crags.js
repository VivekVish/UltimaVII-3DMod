import * as T from 'three';
import {backCrags,hasImpact} from './arch-ambrosia-crater.js';
import {seed,texture,terrainNoise} from './terrain.js';
import {tileKey} from './roadbed.js';
import {onSpine,despise,spineRelief,spineMaterial,shadowMouth} from './serpent-spine.js';
import {onIsle,westPortal,isleShore,isleStone} from './isle-shore.js';
import {inDeceit} from './atlas-caves.js';

let granite;
function stone(){
  if(!granite)granite=new T.MeshStandardMaterial({
    map:texture('rock-color',true),normalMap:texture('rock-normal'),normalScale:new T.Vector2(.76,.76),
    vertexColors:true,roughness:.96,side:T.DoubleSide
  });
  return granite;
}

// A single mountain tile can be eight squares across. Its irregular sides
// normally overlap its neighbours, but some of these are occupied rooms.
// Limit an outcrop at the centreline of the nearest wall on each side.
function wallBounds(o,walls){
  const x0=o.x-o.w+1,z0=o.y-o.d+1;
  let west=-Infinity,east=Infinity,north=-Infinity,south=Infinity;
  for(const wall of walls){
    const left=wall.x-wall.w+1,top=wall.y-wall.d+1;
    if(wall.y>=z0-2&&top<=o.y+2){
      if(wall.x<x0)west=Math.max(west,wall.x);
      if(left>o.x)east=Math.min(east,left);
    }
    if(wall.x>=x0-2&&left<=o.x+2){
      if(wall.y<z0)north=Math.max(north,wall.y);
      if(top>o.y)south=Math.min(south,top);
    }
  }
  return {west,east,north,south};
}

// An outdoor cliff may overlap the next rock, but a dry tile alongside
// it can be a walking lane. Keep the foot of a cliff out of roofed
// passages too. Only peaks can overlap neighbouring mountain caps.
function ridgeTiles(rocks,water){
  const tiles=new Map();
  for(const o of rocks){
    if(lintel(o))continue;
    for(let y=o.y-o.d+1;y<=o.y;y++)for(let x=o.x-o.w+1;x<=o.x;x++){
      if(!water?.(x,y))tiles.set(tileKey(x,y),o.z);
    }
  }
  return tiles;
}

// Grow by complete strips. Even the triangles spanning two neighbouring
// rocks must stay out of a walkable notch at their diagonal corner.
function ridgeBounds(o,bounds,tiles){
  let left=o.x-o.w+1,right=o.x,top=o.y-o.d+1,bottom=o.y;
  const covered=(x,y)=>(tiles.get(tileKey(x,y))??Infinity)<=o.z;
  function column(x){
    for(let y=top;y<=bottom;y++)if(!covered(x,y))return false;
    return true;
  }
  function row(y){
    for(let x=left;x<=right;x++)if(!covered(x,y))return false;
    return true;
  }
  // Include the furthest leaning crest or loose boulder and the taper.
  const reach=o.z>=5?8:5;
  for(let i=0;i<reach;i++){
    if(column(left-1))left--;
    if(column(right+1))right++;
    if(row(top-1))top--;
    if(row(bottom+1))bottom++;
  }
  bounds.west=Math.max(bounds.west,left-.5);
  bounds.east=Math.min(bounds.east,right+.5);
  bounds.north=Math.max(bounds.north,top-.5);
  bounds.south=Math.min(bounds.south,bottom+.5);
}

// Compress the last stretch of rock so the face keeps its relief.
function taper(t,lo,hi){
  if(t<lo+1)return lo+1/(2+lo-t);
  if(t>hi-1)return hi-1/(2+t-hi);
  return t;
}

// The small mountain lintels mark four-tile passages through the edge
// of a ridge. The south-facing art extends one tile past its east jamb.
export const lintel=o=>o.z===5&&(o.shape===931||o.shape===959);
export function entrance(o){
  const east=o.shape===959;
  return {east,x:o.x-(east?0:2.5),z:o.y-(east?1.5:0)};
}
function clearance(o,bounds,openings){
  let raised=false;
  for(const {east,x,z} of openings){
    const left=o.x-o.w+1,top=o.y-o.d+1;
    if(o.x<x-14||left>x+14||o.y<z-14||top>z+14)continue;
    if(o.z>=5)raised=true;
    else if(east){
      if(o.y<z)bounds.south=Math.min(bounds.south,z-1.84);
      if(top>z)bounds.north=Math.max(bounds.north,z+1.84);
    }else{
      if(o.x<x)bounds.east=Math.min(bounds.east,x-1.84);
      if(left>x)bounds.west=Math.max(bounds.west,x+1.84);
    }
  }
  return raised;
}

// Stone outcrops follow the original impassable footprints. Their large
// upper shapes share one ridge line. Smaller broken strata hide the seams.
function cragBuffers(rocks,compact,structures,state,water,neighbours=rocks){
  const basin=hasImpact(structures);
  const exterior=!state?.map&&!state?.dungeon;
  const tiles=(exterior||state?.dungeon&&inDeceit(state))&&ridgeTiles(neighbours,water);
  const walls=structures.filter(o=>o.name==='wall'&&o.h>=3);
  const openings=rocks.filter(lintel).map(entrance);
  const isle=state?.map===0&&(openings.some(westPortal)||!state.dungeon&&rocks.some(onIsle));
  const verts=[],uv=[],color=[],triangles=[];
  const {cos,sin,PI}=Math;
  // Follow both jambs and the ceiling in a single continuous strip.
  // Roll the front lip up into the overhanging crags, shading the throat
  // progressively darker where the tunnel meets the dungeon tiles.
  for(const {east,x,z} of openings){
    const random=seed(x*2,z*2);
    const vestibule=isle&&westPortal({east,x,z});
    // The lane in front of the four-tile jambs is open to walkers or
    // ships. Only extend the back of the tunnel under a mountain roof.
    // Both Deceit mouths open directly into wider halls. Their four-tile
    // jambs stop at the threshold, even under a continuous mountain roof.
    const hall=!east&&(x===2711.5&&z===1104||x===2695.5&&z===944);
    const roof=exterior&&!hall&&tiles.get(tileKey(x+(east?-1:.5),z+(east?.5:-1)))===5;
    const profile=[[-2.1,-.4],[-2.22,.6],[-2.09,1.6],[-1.94,2.28],[-1.41,2.7],
      [-.78,2.91],[.12,2.97],[.92,2.78],[1.66,2.59],[2.03,2.04],[2.21,1.22],[2.07,.35],[2.18,-.4]];
    const rings=[[-4.65,1.1,.13],[-4,0,.13],[-2,0,.16],[0,0,.23],[1.1,0,.28],[2.2,0,.34],
      [3.22,0,.44],[3.83,.25,.53],[3.97,1.05,.65],[3.28,2.24,.72],[1.05,3.6,.74],[-2,4,.66]];
    for(let j=0;j<rings.length;j++){
      const [depth,flare,shade]=rings[j];
      let u=0;
      for(let i=0;i<profile.length;i++){
        const [a,b]=profile[i],r=flare+random()*.26;
        const splay=vestibule?Math.min(1,Math.max(0,-depth-.58)):0;
        const across=a*(1+r*.43+splay*1.12),h=b*(1+r*.36),lip=depth+(random()-.5)*(.45+flare*.35);
        const forward=tiles?taper(lip,roof?-Infinity:-.5,3.5):lip;
        const k=verts.length/3;
        verts.push(x+(east?forward:across),h,z+(east?across:forward));
        if(i)u+=Math.hypot(a-profile[i-1][0],b-profile[i-1][1]);
        uv.push(u*.32,j*.39+.05*a);
        const c=shade*(.71+random()*.37);
        color.push(c,c*.95,c*.83);
        if(j&&i){
          const n=profile.length;
          triangles.push(k-n-1,k-n,k,k-n-1,k,k-1);
        }
      }
    }
  }
  function outcrop(x,z,base,rx,rz,height,turn,random,high,bounds){
    const sides=compact?8:13,levels=compact?4:7,start=verts.length/3;
    const ca=cos(turn),sa=sin(turn),strata=random()*17;
    const lean=(random()-.5)*rx*.87,tilt=(random()-.42)*.49;
    const hue=.58+random()*.33;
    for(let j=0;j<=levels;j++){
      const t=j/levels,v=j===levels?0:1-Math.pow(t,high?1.5:3)*.74;
      const shelf=1+sin(strata+t*17)*.093;
      for(let i=0;i<=sides;i++){
        const a=(i%sides)*PI*2/sides;
        const fissure=1+.174*sin(3*a+strata)+.17*cos(5*a-3*t)+.075*cos(11*a+t*9);
        const radius=v*fissure*shelf*(.79+.21*Math.min(1,t*4));
        const dx=rx*radius*cos(a),dz=rz*radius*sin(a);
        const h=base+height*Math.max(0,t+(tilt*cos(a)+.11*sin(4*a+strata))*v*Math.min(1,t*3));
        const xx=taper(x+dx*ca-dz*sa+lean*t,bounds.west,bounds.east);
        const zz=taper(z+dx*sa+dz*ca,bounds.north,bounds.south);
        verts.push(xx,h,zz);
        uv.push((i/sides)*PI*(rx+rz)*.25,(h+.21*xx-.09*zz)*.25);
        const shade=hue*(.64+t*.49)*(.96+.06*sin(a*4+j*.8));
        const moss=Math.max(0,Math.min(1,(sin(x*.8+z*1.4+a)+cos(zz*.7-h*.35)-.7)*.83))*(high?.18:.34);
        color.push(shade*(1-moss),shade*(.96-.42*moss),shade*(.87-moss));
        if(j&&i){
          const k=start+j*(sides+1)+i;
          triangles.push(k-sides-2,k-1,k-sides-1);
          if(j!==levels)triangles.push(k-1,k,k-sides-1);
        }
      }
    }
  }
  // From the Guardian's hall the exterior ridge is still visible over
  // the south doors and the passage behind the tapestries. Keep these
  // roof tiles above the openings until the dungeon view takes over.
  function hallCeiling(o){
    if(o.z!==5||o.h!==1||o.w!==8||o.d!==8)return false;
    // The open doors give a clear view all the way to the back wall.
    if(!state?.map&&(o.x===2615||o.x===2623))return o.y>=2815&&o.y<=2847;
    return (o.y===2775||o.y===2783)&&(o.x===2599&&o.shape===182||
      (o.x===2583||o.x===2591)&&o.shape===969);
  }
  function passageCeiling(o){
    const n=compact?4:8;
    for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
      const x=o.x+.5-o.w*i/n,z=o.y+.5-o.d*j/n;
      const seam=sin(.82*x+.56*z)+.5*cos(2.14*z-.48*x)+.21*cos(5*x+z);
      const k=verts.length/3,c=.365+.078*seam;
      verts.push(x,o.z*.5-.038+.067*seam,z);
      uv.push(x*.317,z*.317);
      color.push(c,c*.94,c*.82);
      if(i&&j)triangles.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
    }
  }
  for(const o of rocks){
    if(lintel(o))continue;
    const volcanic=isle&&!state.dungeon&&onIsle(o);
    if(volcanic&&o.z===0&&o.w===4&&o.d===4)continue;
    const x=o.x-(o.w-1)/2,z=o.y-(o.d-1)/2,random=seed(o.x,o.y+o.z);
    const high=o.z>=5;
    const ridge=sin(x*.17+z*.14)*1.1+cos(z*.24)*.94+sin(x*.61)*.7;
    const h=high?(11+ridge*1.3+random()*7)*(volcanic?.84:1):4.2+ridge*.7+random()*3.8;
    const r=high?.86:.65;
    const bounds=wallBounds(o,walls);
    if(tiles)ridgeBounds(o,bounds,tiles);
    const gallery=hallCeiling(o);
    if(gallery)passageCeiling(o);
    const raised=clearance(o,bounds,openings)||gallery||(high&&onSpine(o));
    if(basin)backCrags(o,bounds);
    // The inner vault forms the underside near a passage. Keep the
    // bottom rings of the outer ridge above it, including from outside.
    const base=raised?o.z*.5+(onSpine(o)?.76:1.66):-.72;
    outcrop(x,z,base,o.w*r,o.d*r,h-base-.72,random()*1.5,random,high,bounds);
    if(high||compact)continue;
    for(let i=0;i<4;i++){
      const a=i*PI/2+random()*.7;
      const scale=.54+random()*.72;
      outcrop(x+cos(a)*o.w*.4,z+sin(a)*o.d*.4,-.36,scale,scale*1.53,
        1.1+random()*h*.51,a-.3,random,false,bounds);
    }
  }
  const spine=rocks.some(onSpine);
  if(isle)isleShore(rocks,compact,seed,{verts,uv,color,triangles},state);
  if(spine)spineRelief(rocks,compact,seed,{verts,uv,color,triangles},exterior?taper:null);
  if(openings.some(p=>p.x===2807.5&&p.z===192&&!p.east))ambrosiaFace(verts,color);
  return {verts,uv,color,triangles,isle,spine};
}

// Both views use the same footprints, seeded summit heights and lean,
// including the split summits on the Isle and the ribs of the Spine.
// Reuse the compact mesh in the sky pass, without close-up shore debris.
export function distantCrags(rocks,water,neighbours){
  const {verts,uv,color,triangles}=cragBuffers(rocks,true,[],{map:0,x:0,y:0},water,neighbours);
  return rockGeometry(verts,uv,color,triangles);
}

export function buildCrags(rocks,compact,structures=[],state,water){
  const {verts,uv,color,triangles,isle,spine}=cragBuffers(rocks,compact,structures,state,water);
  const cliffs=rockMesh('Cliffs',verts,uv,color,triangles);
  if(isle)cliffs.material=isleStone(cliffs.material,terrainNoise);
  if(spine)cliffs.material=spineMaterial(cliffs.material,terrainNoise);
  if(rocks.some(despise))shadowMouth(cliffs);
  return cliffs;
}

// The island gateway is built into a cut in the cliff. Its weathered
// stone courses lie ahead of the rough rock at the same native jambs.
// Compress the projecting strip, including the shared overhang, in one
// pass so neighbouring triangles still meet on both graphics settings.
function ambrosiaFace(verts,color){
  for(let i=0;i<verts.length;i+=3){
    let x=verts[i],h=verts[i+1],z=verts[i+2]
    if(x<2777||x>2820||z<183||z>215)continue
    if(x>2792&&x<2817&&z>193.74&&h<8.5){
      const limit=195.328+.121*Math.cos(x*3.09+h)-.159*Math.sin(h*2.44+x*.64)
      const fade=Math.max(0,Math.min(1,(8.5-h)*.32,x-2792,2817-x))
      verts[i+2]+=(taper(z,-Infinity,limit)-z)*fade
    }
    if(z>198&&z<212&&x<2790&&h<7.5){
      const limit=2787.297+.184*Math.cos(z*1.3+h)
      verts[i]+=(taper(x,-Infinity,limit)-x)*Math.min(1,(7.5-h)*.51)
    }
    if(h<.15||z<188)continue
    const moss=Math.max(0,Math.min(1,.64*Math.sin(x*3.22+h)+.31*Math.cos(z*.3-h)+.4))
    const r=.74+.218*Math.sin(h*5.16+x*.51+z*.4)
    color[i]*=r*(.79-.25*moss)
    color[i+1]*=r*(.92+.07*moss)
    color[i+2]*=r*(1.11-.52*moss)
  }
}

// Cave walls and cliffs are built together on teleport. These positions
// are packed XYZ triples, so accumulate directly into a fresh float buffer.
// Match Three's triangle order, area weighting and rounding at shared seams.
function rockNormals(positions,indices){
  const n=new Float32Array(positions.length);
  for(let i=0;i<indices.length;i+=3){
    const a=3*indices[i],b=3*indices[i+1],c=3*indices[i+2];
    const ux=positions[c]-positions[b],uy=positions[c+1]-positions[b+1],uz=positions[c+2]-positions[b+2];
    const vx=positions[a]-positions[b],vy=positions[a+1]-positions[b+1],vz=positions[a+2]-positions[b+2];
    const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
    n[a]+=x;n[a+1]+=y;n[a+2]+=z;
    n[b]+=x;n[b+1]+=y;n[b+2]+=z;
    n[c]+=x;n[c+1]+=y;n[c+2]+=z;
  }
  for(let i=0;i<n.length;i+=3){
    const x=n[i],y=n[i+1],z=n[i+2],scale=1/(Math.sqrt(x*x+y*y+z*z)||1);
    n[i]=x*scale;n[i+1]=y*scale;n[i+2]=z*scale;
  }
  return new T.BufferAttribute(n,3);
}

function rockGeometry(verts,uv,color,triangles){
  const mesh=new T.BufferGeometry();
  mesh.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  mesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  mesh.setAttribute('color',new T.Float32BufferAttribute(color,3));
  mesh.setIndex(triangles);
  mesh.setAttribute('normal',rockNormals(mesh.attributes.position.array,mesh.index.array));
  return mesh;
}

export function rockMesh(name,verts,uv,color,triangles){
  const cliff=new T.Mesh(rockGeometry(verts,uv,color,triangles),stone());
  cliff.name=name;cliff.castShadow=cliff.receiveShadow=true;
  return cliff;
}
