import * as T from 'three';
import {tileKey} from './roadbed.js';
import {fadeDetail} from './ground-detail.js';

// Measure from the plant, not the tile centre. Traffic grazes the lawn
// unevenly and presses down the high grass at the foot of a building.
const sides=[[1,0],[-1,0],[0,1],[0,-1]];
const hard=surface=>surface==='cobbles'||surface==='floor'||surface==='planks';
export function bordersPaving(x,z,tiles){
  for(const [dx,dz] of sides)if(hard(tiles.get(tileKey(x+dx,z+dz))))return true;
  return false;
}
export function dressVerge(x,z,tiles,lane,blades,litter,rnd,compact,worn){
  const end=blades.length;
  const patch=.48+.25*Math.sin(.78*x+1.16*z)+.26*Math.cos(.67*x-.49*z);
  let changed=false;
  for(const [dx,dz] of sides){
    const surface=tiles.get(tileKey(x+dx,z+dz));
    if(!hard(surface))continue;
    changed=true;
    for(let i=0;i<end;i++){
      const b=blades[i],distance=.5-(b.px-x)*dx-(b.pz-z)*dz;
      const growth=Math.min(1,distance*(1.24+.88*patch)+.17*rnd());
      if(growth<.11+.34*rnd()){b.h=0;continue;}
      b.h*=growth;
      b.w*=.35+.65*growth;
      if(growth<.55)b.light*=.73;
    }
  }
  // Finish every side before sampling the optional gravel. Otherwise
  // removing it at a distance reshuffles the grass on the next side.
  if(litter&&changed)for(const [dx,dz] of sides){
    const key=tileKey(x+dx,z+dz);
    if(tiles.get(key)!=='cobbles'||worn.has(key)||rnd()>.53+.44*patch)continue;
    // Small pockets of loose gravel settle against turf, the largest
    // fragments close to the lip. Keep all fragments within this pair.
    const along=rnd()*.68-.34;
    const n=(compact?4:10)*(.51+rnd());
    for(let j=0;j<n;j++){
      const s=Math.min(.41,Math.max(-.41,along+(rnd()-.5)*.73));
      const d=rnd()**2*.62-.16;
      const size=.021+rnd()**3*(.137-.17*Math.abs(d));
      const px=x+dx*(.5+d)+dz*s,pz=z+dz*(.5+d)-dx*s;
      const tint=shades[Math.floor(rnd()*shades.length)];
      litter.push({px,pz,size,a:rnd()*6.28,tint});
    }
  }
  if(!changed&&!lane)return;
  let next=0;
  for(let i=0;i<end;i++){
    const b=blades[i];
    if(lane&&lane.quality>.25){
      const side=Math.hypot(lane.dx+b.px-x,lane.dz+b.pz-z);
      const margin=side-lane.width;
      if(Math.abs(side-1.04)<.34)continue;
      if(margin<.5)b.h=Math.min(b.h,.083+.28*Math.max(0,margin));
    }
    if(b.h>.028)blades[next++]=b;
  }
  blades.length=next;
}

const shades=[0x786650,0x93836d,0x645347,0x645d50,0xa49881,0x726554,0xb4823a,0x98632e];
const stone=new T.BufferGeometry(),positions=[],colors=[];
// The broken facets have a low shaded rim and a sloping, sunlit face.
const facets=[[-.56,-.14,-.17],[-.25,-.09,.38],[.42,-.11,.21],[.54,-.13,-.29],
              [-.39,.14,-.03],[-.12,.24,.18],[.34,.11,.03],[.19,.18,-.21]];
for(let i=0;i<4;i++){
  const j=(i+1)%4;
  positions.push(...facets[i],...facets[j],...facets[i+4],...facets[j],...facets[j+4],...facets[i+4]);
  colors.push(.15,.14,.12,.16,.15,.14,.81,.76,.68,.16,.15,.14,.92,.88,.8,.81,.76,.68);
}
positions.push(...facets[4],...facets[5],...facets[6],...facets[4],...facets[6],...facets[7]);
for(let i=0;i<6;i++)colors.push(1.14,1.11,1.04);
stone.setAttribute('position',new T.Float32BufferAttribute(positions,3));
stone.setAttribute('color',new T.Float32BufferAttribute(colors,3));
stone.computeVertexNormals();
const finish=new T.MeshLambertMaterial({vertexColors:true});
finish.onBeforeCompile=shader=>fadeDetail(shader,5,8);
export function scatterVerge(out,litter){
  if(!litter.length)return;
  const mesh=new T.InstancedMesh(stone,finish,litter.length);
  mesh.name='Wayside litter';
  const m=new T.Matrix4(),c=new T.Color(),scale=new T.Vector3();
  litter.forEach(({px,pz,size,a,tint},i)=>{
    scale.set(size,size*(.68+.29*Math.sin(a)),size);
    m.makeRotationY(a).scale(scale).setPosition(px,0,pz);
    mesh.setMatrixAt(i,m);mesh.setColorAt(i,c.setHex(tint));
  });
  mesh.receiveShadow=true;
  out.add(mesh);
}
