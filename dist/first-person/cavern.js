import {rockMesh,lintel} from './crags.js';
import {seed,terrainNoise} from './terrain.js';
import {sphereVault} from './arch-sphere.js';
import {buriedWall,caveMargins} from './cave-margins.js';
import {beeGalleries} from './cave-hives.js';
import {denShores} from './cave-den.js';
import {dragonGrotto,dragonVault} from './cave-dragon.js';
import {despiseGalleries,despiseStrata,despiseVault} from './cave-despise.js';
import {materials} from './arch-materials.js';
import {ShaderChunk} from 'three';

// Natural walls are laid out as one-to-four tile runs. Despise mostly
// uses the cavern family, while Bee Cave also uses the older stone walls.
const edges=new Set([279,389,390,391,531,905,924,925,928,393,939,940,943,953,972,980]);
const key=(x,z)=>x+z*4096;
const {sin,cos,PI}=Math;
const normals=[[0,-1],[1,0],[0,1],[-1,0]];
const field=(x,z)=>sin(x*.72+z*.46)+.61*cos(z*1.26-x*.18)+.37*sin(x*2.7-z*2.17);

// Run the layers through bends in world space. Water-darkened fissures
// cut through the limestone. Rare sheltered seams support faintly
// luminous lichen, with no point lights or new shadow passes.
let limestone;
function caveMaterial(stone){
  if(limestone)return limestone;
  limestone=stone.clone();
  limestone.customProgramCacheKey=()=>'cave-stone-soft';
  limestone.onBeforeCompile=shader=>{
    shader.uniforms.strata={value:terrainNoise};
    shader.uniforms.bedrock={value:materials().plaster.map??stone.map};
    shader.uniforms.bedrockRelief={value:materials().plaster.normalMap??stone.normalMap};
    shader.vertexShader='varying vec3 cavernPos;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\ncavernPos=position;');
    shader.fragmentShader='varying vec3 cavernPos; uniform sampler2D strata,bedrock,bedrockRelief;\n'+shader.fragmentShader
      // A shoulder lantern can touch a wall when the party turns at a
      // corner. Give it a finite emitting radius to keep the stone legible.
      .replace('#include <lights_pars_begin>',ShaderChunk.lights_pars_begin.replace(
        'getDistanceAttenuation( lightDistance, pointLight.distance',
        'getDistanceAttenuation( sqrt(lightDistance*lightDistance + 1.44), pointLight.distance'))
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 face=cavernPos.xz+vec2(.64,-.73)*cavernPos.y;
        float layer=texture2D(strata,face*.092).b;
        vec2 vein=mat2(.8,.6,-.6,.8)*vMapUv+.09*face;
        float cut=texture2D(strata,vein*.84).b;
        vec2 seamUV=vMapUv*vec2(.76,1.36)+vec2(.08*layer,.065*cut);
        float slab=smoothstep(.07,.71,cavernPos.y)*(.72+.15*layer);
        diffuseColor.rgb=mix(diffuseColor.rgb,vColor.rgb*texture2D(bedrock,seamUV).rgb*
          vec3(.54,.65,.81),slab);
        vec2 grainUV=vein*2.1+vec2(cut,-layer)*.28;
        float grit=texture2D(strata,grainUV*1.34).b;
        float bedding=cavernPos.y*.84+dot(cavernPos.xz,vec2(.078,.043))+layer*.76+cut*.19;
        float fault=sin(bedding*7.4+1.2*layer)+.44*cos(bedding*16.);
        float calcite=smoothstep(.71,1.29,fault+grit*.54);
        float ribbon=abs(sin(bedding*12.+.7*layer+.55*grit));
        float mineral=(1.-smoothstep(.02,.19,ribbon))*smoothstep(.37,.72,cut);
        float rust=smoothstep(.4,.7,cut)*smoothstep(.2,.76,layer);
        diffuseColor.rgb*=mix(vec3(.77,.86,.98),vec3(1.51,1.12,.75),rust);
        diffuseColor.rgb*=.83+.59*calcite+.28*grit;
        diffuseColor.rgb*=1.+.87*mineral;
        float seep=smoothstep(.54,.79,layer-.14*cut+.18*grit);
        float wick=1.-smoothstep(.09,1.1,cavernPos.y+.21*grit+.58*(cut-.5));
        seep=max(seep,wick*.91);
        diffuseColor.rgb*=1.-.54*seep;
      `)
      .replace('#include <normal_fragment_maps>',ShaderChunk.normal_fragment_maps.replace(
        'mapN.xy *= normalScale;',`
        mapN=mix(mapN,texture2D(bedrockRelief,seamUV).xyz*2.-1.,slab);
        mapN.xy*=normalScale;
      `))
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=mix(.91,.28,seep);
      `)
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        float lichen=smoothstep(.61,.81,layer+.22*(cut-.5))*(1.-smoothstep(1.75,3.,cavernPos.y));
        lichen*=smoothstep(.04,.38,cavernPos.y);
        float dots=smoothstep(.52,.74,grit+.28*(cut-.5));
        float fleck=smoothstep(.58,.85,texture2D(strata,grainUV*.3).a);
        totalEmissiveRadiance+=vec3(.039,.151,.127)*lichen*
          (.064+dots*(.22*calcite+.094+2.7*fleck));
      `);
  };
  return limestone;
}

export function cavern(structures,rocks,compact,state,addGeometry){
  // The dungeon fog is opaque at 28 tiles. Leave room for the chase
  // camera and for movement between scenery refreshes.
  const distant=(x,z,r)=>state?.dungeon&&Math.max(Math.abs(x-state.x),Math.abs(z-state.y))>r;
  const ceiling=rocks.filter(o=>o.z===5&&o.h===1&&!lintel(o));
  const replaced=new Set(ceiling),covered=new Set(),walls=new Set(),occupied=new Set();
  const built=new Map();
  const verts=[],uv=[],color=[],indices=[];
  function point(x,h,z,u,v,light,tint){
    verts.push(x,h,z);
    uv.push(u,v);
    color.push(light*(1+tint),light*.97,light*(1.06-tint));
  }
  function quad(n){
    const k=verts.length/3-1;
    indices.push(k-n-1,k-n,k,k-n-1,k,k-1);
  }
  function footprint(o,set){
    for(let i=0;i<o.w;i++)for(let j=0;j<o.d;j++)set.add(key(o.x-i,o.y-j));
  }
  for(const o of ceiling)footprint(o,covered);
  for(const o of structures){
    if(o.z!==0||!covered.has(key(o.x,o.y)))continue;
    if(o.h===5&&edges.has(o.shape)){
      replaced.add(o);
      footprint(o,walls);
    }else{
      if(state?.dungeon&&(buriedWall(o)||o.shape===404&&o.solid)){
        for(let i=0;i<o.w;i++)for(let j=0;j<o.d;j++)built.set(key(o.x-i,o.y-j),o);
      }
      if(o.door||o.movable||o.container||o.body||!o.actor)footprint(o,occupied);
    }
  }

  // One continuous underside across all the roof pieces. Mineral bands
  // run obliquely through the gallery, independent of the chunk grid.
  function vault(x,z){
    return sphereVault(x,z)||x>=2584&&x<2616&&z>=2580&&z<2624||
      x>=2815&&x<=2849&&z>=2559&&z<=2606;
  }
  function height(x,z){
    const base=3.19+.28*field(x*.76,z*.76)+.13*cos(x*2.95+z*1.15);
    if(!state?.dungeon||vault(x,z))return base+sphereVault(x,z);
    const seam=Math.abs(sin(.52*x+.37*z+.61*sin(.73*z)));
    return base+.81+.53*seam+.22*field(x*.35,z*.35)+(state.map===0?despiseVault(x,z)+dragonVault(x,z):0);
  }
  for(const o of ceiling){
    if(distant(o.x,o.y,44))continue;
    const nx=o.w*(compact?1:2),nz=o.d*(compact?1:2);
    for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
      const x=o.x+.5-o.w*i/nx,z=o.y+.5-o.d*j/nz;
      const grain=seed(x*2,z*2)();
      const y=height(x,z)+.36*(grain-.5);
      const seam=cos(x*1.7-z*.85+sin(z*1.1)+grain);
      point(x,y,z,x*.39,z*.39,.59+.18*seam+.2*grain,.13*sin(z*.53+.24*x));
      if(i&&j)quad(nx+1);
    }
  }

  // A flake on the floor, or a pendant where mineral deposits have
  // formed along a crack. Embed the broad end in the supporting surface.
  function deposit(x,y,z,r,h,rnd){
    const sides=compact?4:6,angle=rnd()*6,light=.55+rnd()*.58;
    const tilt=(rnd()-.5)*r,flatten=h<0?1:.48+rnd()*.43;
    const first=verts.length/3;
    for(let j=0;j<2;j++){
      for(let i=0;i<sides;i++){
        const a=i*PI*2/sides+angle;
        const radius=r*(1+rnd()*.23)*(j?(h<0?.34:.78):1);
        const xx=x+cos(a)*radius+tilt*j*.52,zz=z+sin(a)*radius*flatten;
        const yy=y+h*j*(h<0?.54+rnd()*.18:.63+rnd()*.32);
        point(xx,yy,zz,xx*.56,zz*.56+yy*.35,light*(j?.96:.29),.1*cos(x+z));
        if(j){
          const a=first+i,b=first+(i+1)%sides;
          indices.push(a,b,a+sides,b,b+sides,a+sides,a+sides,b+sides,first+2*sides);
        }
      }
    }
    point(x+tilt,y+h,z,x*.56,z*.56+(y+h)*.35,light,.04);
  }

  // Emit a connected strip on every exposed face of the *union* of
  // solid tiles. At a shared corner both faces use the same displacement
  // vector, including at inside corners and changing object boundaries.
  function corner(x,z){
    const a=Number(walls.has(key(x-.5,z-.5))),b=Number(walls.has(key(x+.5,z-.5)));
    const c=Number(walls.has(key(x-.5,z+.5))),d=Number(walls.has(key(x+.5,z+.5)));
    return [Math.sign(a+c-b-d),Math.sign(a+b-c-d)];
  }
  const levels=compact?6:10;
  const columns=new Map();
  for(const tile of walls){
    const x=tile%4096,z=Math.floor(tile/4096);
    if(distant(x,z,36))continue;
    const across=compact||distant(x,z,21)?1:2;
    for(const [dx,dz] of normals){
      const neighbor=key(x+dx,z+dz);
      if(walls.has(neighbor))continue;
      const mx=x+.5*dx,mz=z+.5*dz;
      const a=corner(mx+.5*dz,mz-.5*dx),b=corner(mx-.5*dz,mz+.5*dx);
      let previous;
      for(let i=0;i<=across;i++){
        const f=i/across,u=mx-dz*(f-.5),v=mz+dx*(f-.5);
        const nx=a[0]*(1-f)+b[0]*f,nz=a[1]*(1-f)+b[1]*f;
        // Reuse the endpoint vertices for smooth normals across seams.
        const end=i===0||i===across,id=key(u+.5,v+.5);
        let first=end?columns.get(id):undefined;
        if(first===undefined){
          first=verts.length/3;
          if(end)columns.set(id,first);
          const top=height(u,v)+1.04,wave=field(u,v),phase=wave*.96+sin(v*.47+u*.67);
          for(let j=0;j<=levels;j++){
            const t=j/levels,seam=sin(22*t+phase);
            const grain=seed(Math.round(u*6),Math.round(v*6)*17+j)();
            const foot=Math.max(0,1-t*4),lip=Math.max(0,t*4-2.35);
            const reach=.076+.075*wave+.078*seam+.12*(grain-.5)+.19*foot+.19*lip;
            const px=u+reach*nx,pz=v+reach*nz;
            const h=-.31+t*top+.1*wave+.15*(grain-.5);
            const tint=.19*sin(u*.23+v*.41)+.09*seam;
            const light=(.99+.25*seam+.36*(grain-.5))*(1-.58*foot-.35*lip);
            point(px,h,pz,(u+v)*.41+.035*seam,h*.46+.09*wave,light,tint);
          }
        }
        if(i)for(let j=0;j<levels;j++){
          const p=previous+j,q=first+j;
          indices.push(p,q,q+1,p,q+1,p+1);
        }
        previous=first;
      }
      if(distant(x,z,27)||!covered.has(neighbor)||occupied.has(neighbor)||sphereVault(mx,mz))continue;
      const rng=seed(x*7+dx,z*7+dz);
      if(rng()<.32){
        const count=compact?1:2+Math.floor(rng()*5);
        for(let n=0;n<count;n++){
          const along=rng()-.5,depth=.15+rng()*.56;
          const r=(n?.08:.19)*(.35+rng());
          deposit(mx+dx*depth-dz*along,-.04*r,mz+dz*depth+dx*along,r,r*(.31+.46*rng()),rng);
        }
      }
      if(rng()<.11){
        const count=compact?1:3+Math.floor(rng()*4);
        for(let n=0;n<count;n++){
          const along=rng()-.5,depth=.29+rng()*.69;
          const xx=mx+dx*depth-dz*along,zz=mz+dz*depth+dx*along;
          const y=height(xx,zz)+.41;
          const length=Math.min(y-2.32,.58+rng()*(n?.69:1.13));
          deposit(xx,y,zz,.08+length*.15,-length,rng);
        }
      }
    }
  }
  const margins=state?.dungeon&&caveMargins({state,compact,built,walls,covered,occupied,
    point,quad,deposit,key,normals,field,seed,height,vault,terrainNoise});
  despiseStrata(state,verts,color);
  const mesh=rockMesh('Cavern',verts,uv,color,indices);
  if(margins)mesh.add(margins);
  mesh.material=caveMaterial(mesh.material);
  const lights=beeGalleries(mesh,{state,compact,walls,built,covered,key,height,seed})??
    denShores(mesh,{state,compact,walls,covered,key,addGeometry})??
    despiseGalleries(mesh,{state,compact,walls,occupied,covered,key,seed,height,noise:terrainNoise})??
    dragonGrotto(mesh,{state,compact,walls,occupied,covered,key,seed,height,noise:terrainNoise});
  return {replaced,mesh,lights};
}
