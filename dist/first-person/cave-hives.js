import * as T from 'three';
import {hiveWorkers} from './cave-workers.js';

const {PI,sin,cos,sqrt,abs}=Math;
const {clamp}=T.MathUtils;

// Sections of the existing limestone that shelter a colony. The two
// deep chambers have loose honey at (228,453), (232,455) and (167–170,
// 466–470). Anchor to the rock above them, never to the portable objects.
// [wall tile x,z, inward normal, width, lowest row, distance from wall].
const banks=[
  [394,553,-1,0,2.5,1.6,0],[394,552,-1,0,2.7,2.84,1.06],
  [390,556,0,-1,2.9,2.39,0],[371,546,1,0,3.2,1.83,0],
  [371,540,1,0,2.2,2.57,.61],[381,531,0,1,2.6,2.12,0],
  [356,515,0,1,3.1,1.77,0],[353,515,0,1,2.4,2.38,1],
  [323,507,1,0,2.6,2.13,0],[299,483,0,1,3.7,1.33,0],
  [257,483,0,1,3.1,1.71,0],[219,472,-1,0,2.9,1.9,0],
  [226,451,0,1,2.77,1.01,0],[229,451,0,1,2.97,.65,0],
  [229,451,0,1,3.2,2.6,1.24],[232,451,0,1,2.88,1.58,0],
  [233,451,0,1,2.5,2.66,2.21],[236,454,-1,0,3.5,1.06,0],
  [236,455,-1,0,3.2,2.49,1.05],[236,457,-1,0,2.7,1.57,0],
  [227,460,0,-1,2.7,2.3,0],[213,450,0,1,2.1,1.37,0],
  [205,451,0,1,3.2,1.93,0],[192,451,0,1,2.9,2.44,.53],
  [163,462,1,0,3.7,1.64,0],[163,466,1,0,4,.87,0],
  [163,468,1,0,3.9,2.58,1.04],[163,469,1,0,2.7,.61,0],
  [163,470,1,0,3.9,2.59,2.81],[163,472,1,0,3.1,1.36,0],
  [166,476,0,-1,3.8,1.33,0],[169,476,0,-1,3.4,.73,0],
  [169,476,0,-1,3.4,2.62,1.66],[172,476,0,-1,2.7,1.44,0]
];

// A wax rim scatters light. The liquid behind it is darker and much
// smoother. Keep both in one draw, with a distinct wetness per vertex.
let finish;
function beeswax(){
  if(finish)return finish;
  finish=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide});
  finish.onBeforeCompile=s=>{
    const varying='varying vec2 comb;\nvarying vec3 propolis;\n';
    s.vertexShader=varying+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ncomb=uv; propolis=position;');
    s.fragmentShader=varying+s.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 cell=fract(floor(propolis*446.)*vec3(.1031,.103,.0973));
        cell+=dot(cell,cell.yzx+33.33);
        float grain=fract((cell.x+cell.y)*cell.z)-.5;
        float pores=1.-smoothstep(.002,.016,length(fwidth(propolis)));
        float vein=sin(39.*propolis.y+5.*sin(dot(propolis.xz,vec2(5.3,9.8))));
        diffuseColor.rgb*=.84+.48*pores*grain*(1.-comb.y)+.057*vein;
      `)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=mix(.62+.2*grain*pores,.18,comb.y);
      `)
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        float grazing=1.-abs(dot(normal,normalize(vViewPosition)));
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.71,.34)*comb.x;
        totalEmissiveRadiance+=vec3(.68,.28,.082)*grazing*grazing*comb.x*(.45+.73*comb.y);
      `);
  };
  return finish;
}

const angles=Array.from({length:6},(_,i)=>[cos(PI*(i+.5)/3),sin(PI*(i+.5)/3)]);
function gallery([x,z,nx,nz,width,low,offset],height,seed,near){
  const pos=[],tints=[],uv=[],indices=[],workers=[];
  function point(x,y,z,r,g,b,scatter,wet=0){
    pos.push(x,y,z);tints.push(r,g,b);uv.push(scatter,wet);
  }
  function connect(first){
    for(let i=0;i<6;i++){
      const a=first+i,b=first+(i+1)%6;
      indices.push(a,b,a+6,a+6,b,b+6);
    }
  }
  function thread(x,y,z,scale,length,glow){
    // Pools thin under their own weight and swell again at the tip.
    const start=pos.length/3;
    for(const [level,r] of [[0,1.6],[.12,.73],[.36,.31],[.78,.29],[.91,.82],[.97,.71],[1,.07]]){
      const a=pos.length/3;
      for(const [u,v] of angles)
        point(x+scale*r*u,y-level*length,z+scale*r*v,.99,.253,.026,glow,1);
      if(a>start)connect(a-6);
    }
  }
  const rng=seed(11*x+offset*77,13*z+low*9);
  const phase=2*PI*rng(),radius=.088+rng()*.032,pitch=radius*sqrt(3);
  const ceiling=height(x+nx*(.7+offset),z+nz*(.7+offset));
  if(offset){
    // Free hanging curtains turn away from the wall under a fissure.
    const turn=x===394?.5*PI:.63*cos(phase);
    x+=nx*(.6+offset);z+=nz*(.6+offset);
    [nx,nz]=[nx*cos(turn)+nz*sin(turn),nz*cos(turn)-nx*sin(turn)];
  }
  const rows=Math.ceil((ceiling+.81-low)/(1.5*radius));
  const edge=Math.ceil(width*.5/pitch);
  for(let j=0;j<rows;j++)for(let i=-edge;i<=edge;i++){
    const h=low+j*1.5*radius;
    const across=pitch*(i+(j%2)*.5);
    const u=across*2/width;
    // A drooping tongue of wax has an irregular lower fringe. Broad
    // ridges taper to join the limestone at the top of each sheet.
    const lip=low+.48*width*u*u+.14*sin(5*across+phase)+.073*cos(9*across-phase);
    const left=h-lip;
    if(abs(u)>.94+.09*sin(3*h+phase)+.06*rng()||left<-.119*rng())continue;
    const s=across+.09*cos(1.8*h+phase)+.018*sin(8*h);
    const y=Math.max(offset?2.45:.44,h+.024*cos(4*s+h+phase));
    const wave=sin(s*2.12+phase)+.53*cos(4.8*s-h*2.17+phase)+.37*sin(3.4*h);
    const local=seed(x*197+17*j+i,z*251+13*i+j);
    const depth=.131+.027*wave+.026*local();
    // Leave enough space for the camera on the adjacent walkable tile.
    // Only the higher galleries can project out into the passage.
    const crest=.716+.033*wave+.078*(1-u*u);
    const base=offset?.11*wave:Math.min(crest,.91-1.14*depth)+.23*clamp(y-2.42,0,1);
    const px=x+nx*base+nz*s,pz=z+nz*base-nx*s;
    if(y>height(px,pz)+.34)continue;
    const age=.5+.24*sin(h*2.2+phase+2*s)+.26*cos(wave+1.54*h);
    const tint=clamp(.59*age+.41*local(),0,1);
    const bright=clamp(1.32-.41*y+.3*wave,.067,1);
    const glow=(.035+.24*bright)*(.48+.82*local());
    const full=local();
    const cap=age>.37&&full>.69||full>.93;
    const wet=!cap&&full>.38;
    const broken=left<.19&&local()<.34;
    const honey=wet?.67+.42*local():.14+.39*local();
    const r=radius*(1.02+.054*local()),g=.078+.38*tint,b=.009+.091*tint*tint;
    const sag=.075*cos(phase+h*3.86);
    if(workers.length<4&&left>.1&&y<3.1&&local()<.047){
      const standoff=depth+.04;
      workers.push({x:px+nx*standoff,y,z:pz+nz*standoff,nx,nz,phase:local()*15});
    }
    for(let side=1;side>=(offset?-1:1);side-=2){
      const front=side*depth;
      const first=pos.length/3;
      function ring(scale,d,light,green,blue,emit,liquid=0){
        const a=pos.length/3;
        for(const [p,q] of angles){
          const t=r*scale*p;
          const v=d*front*(broken&&q<0?.52:1)+t*sag;
          point(px+nz*t+nx*v,y+q*r*scale,pz-nx*t+nz*v,
            light,light*green,light*blue,emit,liquid);
        }
        if(a>first)connect(a-6);
      }
      ring(1.02,offset?0:-.43/depth,.079,g,b,.015);
      if(near)ring(1.01,.28,.19,g,b,.16*glow);
      ring(1,.9,.53,g,b,.46*glow);
      ring(.9,1,.92,g+.1,b+.056,glow);
      if(cap){
        ring(.73,1.047,.82,g+.18,b+.13,.78*glow);
      }else{
        if(near)ring(.797,.892,.76,g,b,.61*glow);
        ring(.742,honey,wet?.66:.094,.192,.008,wet?.91*glow:.016,wet?1:0);
      }
      const center=pos.length/3;
      const d=front*(cap?1.14:honey-.025);
      if(cap)point(px+nx*d,y,pz+nz*d,.91,g+.23,b+.16,glow*.82);
      else point(px+nx*d,y,pz+nz*d,wet?.96:.063,.117,.005,wet?glow*1.39:.014,wet?1:0);
      for(let k=0;k<6;k++)indices.push(center-6+k,center-6+(k+1)%6,center);
      if(near&&side===1&&!cap&&!broken&&wet&&honey>.917&&(!offset||y>2.96)){
        thread(px+nx*depth,y-.58*r,pz+nz*depth,.013+.016*local(),
          Math.min(y-.25,.09+local()*(left<.17?.48:.31)),glow*1.3);
      }
    }
  }
  if(!pos.length)return;
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(tints,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  return {geometry,workers};
}

// Reuse just the visible banks across scenery refreshes. Dividing the
// sheets also lets the camera cull all the wax behind the player.
let previous=new Map();
export function beeGalleries(mesh,{state,compact,walls,built,covered,key,height,seed}){
  const cache=previous;
  previous=new Map();
  if(!state?.dungeon||state.map!==0||state.x<135||state.x>425||state.y<418||state.y>590)return;
  const lights=[],sites=[];
  const attach=banks.slice();
  // The actual 404 walls and both of their faces still use the regular
  // architecture geometry. Continue the broken upper edge into the vault.
  for(const o of built.values())if(o.shape===404){
    const vertical=o.x===195;
    attach.push([o.x,o.y,vertical?1:0,vertical?0:1,1.63,2.24,0]);
  }
  for(const bank of attach){
    const [x,z,nx,nz,width,,offset]=bank;
    const wall=key(x,z),adjacent=key(x+nx,z+nz);
    const range=Math.max(abs(x-state.x),abs(z-state.y));
    if(range>29||!covered.has(adjacent)||!covered.has(wall)||
      !walls.has(wall)&&built.get(wall)?.shape!==404)continue;
    const near=!compact&&range<=14;
    const id=bank.join()+near;
    const group=cache.get(id)||gallery(bank,height,seed,near);
    if(!group)continue;
    previous.set(id,group);
    const wax=new T.Mesh(group.geometry,beeswax());
    wax.name='Wild honeycomb';
    mesh.add(wax);
    if(range<13)sites.push(...group.workers.slice(0,compact?2:4));
    const light=new T.Vector3(x+nx*2.65,2.29,z+nz*2.65);
    if(!offset&&lights.every(p=>p.distanceTo(light)>3.65)){
      light.firePower=width>2.5?3.9:2.65;
      lights.push(light);
    }
  }
  // Keep the crosshair clear. Only the real loose pieces in a gallery
  // attract these foragers. Their paths disappear on the pickup refresh.
  if(lights.length)for(const o of state.objects||[]){
    if(o.shape!==772||o.z||!o.movable||o.hidden||Math.hypot(o.x-state.x,o.y-state.y)>9||
      !lights.some(p=>Math.hypot(o.x-p.x,o.y-p.z)<4.5))continue;
    for(const side of [-1,1])sites.push({x:o.x+.148*side,z:o.y-.057*side,y:.153,
      nx:side,nz:0,phase:o.x*15.7+o.y+side*5.6,foraging:true});
  }
  if(sites.length)mesh.add(hiveWorkers(sites));
  return lights;
}
