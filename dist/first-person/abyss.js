import * as T from 'three';
import {materials} from './arch-materials.js';
import {tileKey as key} from './roadbed.js';
import {chasmMarker} from './arch-chasm.js';

// The same ethereal-void tile occurs under mountains and in other dungeons.
// Only the gallery of suspended causeways has exposed masonry on its sides.
const west=2816,east=2848,north=2560,south=2605;
const directions=[[0,1],[1,0],[0,-1],[-1,0]];

// The drawbridge cavern uses two shapes along the brink. Their 4x4
// sprites include walkable floor, and leave gaps over the dark centre.
// Fill connected void from those markers, confined to the pictured area.
function caveHoles(terrain,tiles,markers){
  if(!markers.length)return [];
  const cells=new Map(),holes=[];
  for(const t of terrain)if(t.shape===48&&t.x>=2080&&t.x<=2127&&t.y>=1524&&t.y<=1563
    &&tiles.get(key(t.x,t.y))==='void')cells.set(key(t.x,t.y),t);
  function open(x,y){
    const k=key(x,y),t=cells.get(k);
    if(t){holes.push(t);cells.delete(k);}
  }
  for(const o of markers)for(let i=0;i<4;i++)for(let j=0;j<4;j++)open(o.x-i,o.y-j);
  for(const {x,y} of holes)for(const [dx,dy] of directions)open(x+dx,y+dy);
  return holes;
}

export function abyssPlan({map,dungeon,x,y,radius:r,terrain,objects},tiles){
  // Dungeon fog ends at 28 tiles. Allow another ground update interval
  // and enough room for the chase camera when leaving the gallery.
  const reach=Math.min(r,42);
  if(map!==0||!dungeon)return;
  const cave=x+reach>=2080&&x-reach<=2127&&y+reach>=1524&&y-reach<=1563;
  if(!cave&&(x+reach<west||y+reach<north||x-reach>east||y-reach>south))return;
  const holes=cave?caveHoles(terrain,tiles,objects?.filter(chasmMarker)??[]):
    terrain.filter(t=>t.shape===48&&t.x>=west&&t.x<=east&&t.y>=north&&t.y<=south
    &&tiles.get(key(t.x,t.y))==='void');
  if(!holes.length)return;
  const open=new Set(holes.map(t=>key(t.x,t.y))),edges=[];
  for(const {x:a,y:b} of holes){
    for(const [dx,dz] of directions){
      const i=a-dx,j=b-dz;
      if(open.has(key(i,j)))continue;
      // The normal points from stone into the opening. Trim the inner
      // edge of each coping at a mitre where two exposed sides meet.
      edges.push({x:i,z:j,dx,dz,paved:tiles.get(key(i,j))==='floor',
        left:open.has(key(i-dz,j+dx)),right:open.has(key(i+dz,j-dx))});
    }
  }
  // Cut the thin bed beneath the ground too. Combine unbroken runs by
  // row so even the 105-square ground patch needs only a few hundred faces.
  const pos=[],indices=[];
  for(let j=-r;j<=r;j++){
    let start=-r;
    for(let i=-r;i<=r+1;i++){
      if(i<=r&&!open.has(key(x+i,y+j)))continue;
      if(i>start){
        const k=pos.length/3,u=start-.5,v=i-.5,h=.5-j;
        pos.push(u,h,0,u,h-1,0,v,h-1,0,v,h,0);
        indices.push(k,k+1,k+2,k,k+2,k+3);
      }
      start=i+1;
    }
  }
  const bed=new T.BufferGeometry();
  bed.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  bed.setIndex(indices);bed.computeVertexNormals();
  return {open,holes,edges,bed,cave};
}

// A shared clock and the existing wall and rock scans. The shaft falls
// away into blue-black air, with a little copper light from below catching
// the broken arris. The lowest courses disappear into moving haze.
let walls,coping,cinders;
function shadowed(finish,clock,foundation=false){
  if(foundation)finish.defines.GALLERY_SHAFT=1;
  finish.customProgramCacheKey=()=> 'gallery-depth-'+foundation;
  finish.onBeforeCompile=shader=>{
    shader.uniforms.chasmTime=clock;
    shader.vertexShader='varying vec3 shaft;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      shaft=position;
    `);
    shader.fragmentShader='varying vec3 shaft;\nuniform float chasmTime;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float depth=max(0.,-shaft.y);
      vec2 p=shaft.xz-vec2(2832.,2582.);
      float glow=.72+.29*sin(dot(p,vec2(1.7,-.83)))+.18*sin(dot(p,vec2(.44,2.1))+chasmTime*.51);
      float leak=exp(-3.1*abs(depth-.08));
      outgoingLight*=exp(-.94*depth);
      outgoingLight+=diffuseColor.rgb*vec3(.49,.17,.039)*leak*glow;
      #ifdef GALLERY_SHAFT
      outgoingLight*=.042+.78*smoothstep(.22,.36,depth);
      vec3 night=vec3(.0014,.0021,.0034);
      float mist=.45;
      #ifdef USE_MAP
        // Two drifting strata projected along the view ray. Moving the eye
        // shifts the vapour against the stone without translucent sorting.
        vec2 ray=(cameraPosition.xz-shaft.xz)/max(.25,cameraPosition.y+depth);
        vec2 upper=p+ray*max(0.,depth-1.25);
        vec2 lower=p+ray*max(0.,depth-2.75);
        float swirl=texture2D(map,upper.yx*.073+vec2(.007,.01)*chasmTime,2.).g;
        mist=smoothstep(.04,.29,swirl+texture2D(map,lower*.041-.006*chasmTime,2.).r);
      #endif
      vec3 air=night+vec3(.004,.009,.014)*mist*(.4+.6*exp(-.65*abs(depth-2.6)));
      outgoingLight=mix(outgoingLight,air,smoothstep(.25,3.4,depth));
      #endif
      #include <opaque_fragment>
    `);
  };
  return finish;
}

function stonework(){
  const pos=[],uv=[],tints=[],indices=[];
  function quad(a,b,c,d,tint){
    const k=pos.length/3;
    for(const [x,y,z,u,v] of [a,b,c,d]){
      pos.push(x,y,z);uv.push(u,v);tints.push(tint,tint,tint);
    }
    indices.push(k,k+1,k+2,k,k+2,k+3);
  }
  function add(group,name,finish){
    if(!pos.length)return;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute('color',new T.Float32BufferAttribute(tints,3));
    g.setIndex(indices);g.computeVertexNormals();
    const m=new T.Mesh(g,finish);
    m.name=name;m.receiveShadow=true;
    group.add(m);
  }
  return {quad,add};
}

function dress(edges,group){
  const wall=stonework(),rim=stonework();
  for(const {x,z,dx,dz,paved,left,right} of edges){
    const a=x+dx*.5,b=z+dz*.5;
    function point(s,y){
      return [a+s*dz,y,b-s*dx,(dz*a-dx*b+s)/3.1,y/3.1];
    }
    wall.quad(point(-.5,0),point(-.5,-10),point(.5,-10),point(.5,0),.92);
    if(!paved)continue;
    const wear=hash(x*13+dx,z*29+dz);
    const h=.021+.012*wear,width=.257+.021*wear;
    // Broken top bevel, projecting nosing, shadow line and a second
    // sloped course. A dark joint below the overhang separates blocks.
    const profile=[[-width,-.002],[-width+.035,h],[-.021,h],[.006,h-.017],
      [.012,-.112],[.003,-.139],[.002,-.171],[.024,-.189],[.024,-.224],[0,-.259]];
    const tint=[.7,.93,1.22,.79,.56,.17,.92,.7,.52];
    function lip(side,[d,y],v){
      const cut=(side<0?left:right)&&d<0?-d:0;
      const u=side*(.496-cut);
      return [a+u*dz+dx*d,y,b-u*dx+dz*d,(a*dz-b*dx+u)*.41,v*.41];
    }
    let v=wear;
    for(let i=1;i<profile.length;i++){
      const p=profile[i-1],q=profile[i];
      const next=v+Math.hypot(q[0]-p[0],q[1]-p[1]);
      rim.quad(lip(-1,p,v),lip(-1,q,next),lip(1,q,next),lip(1,p,v),tint[i-1]*(.77+.35*wear));
      v=next;
    }
    // Carved corbels tie the cap to the foundations at turns and at
    // intervals along a long span. Keep them entirely below foot level.
    if(left||right||(x*dz-z*dx)%4===0){
      const profile=[[.225,.013,-.22],[.225,.101,-.249],[.225,.101,-.313],[.172,.077,-.37],
        [.172,.068,-.535],[.134,.042,-.58],[.134,.042,-.641],[.156,.057,-.657],
        [.156,.057,-.707],[.115,.032,-.748],[.083,0,-.832]];
      function pier([w,d,y],side,front){
        const u=w*side,q=front?d:0;
        return [a+u*dz+dx*q,y,b-u*dx+dz*q,wear+.48*(u+side*(d-q)),y*.48];
      }
      for(let i=1;i<profile.length;i++){
        const p=profile[i-1],q=profile[i];
        const l=pier(p,-1,true),r=pier(p,1,true),ll=pier(q,-1,true),rr=pier(q,1,true);
        rim.quad(l,ll,rr,r,.95);
        rim.quad(pier(p,-1,false),pier(q,-1,false),ll,l,.63);
        rim.quad(r,rr,pier(q,1,false),pier(p,1,false),.63);
      }
    }
  }
  // A distant opaque termination catches only near-vertical sightlines.
  wall.quad([west-1,-10,north-1,0,0],[west-1,-10,south+1,0,1],
    [east+1,-10,south+1,1,1],[east+1,-10,north-1,1,0],0);
  wall.add(group,'Causeway foundations',walls);
  rim.add(group,'Worn coping',coping);
}

function hash(x,y){
  let n=Math.imul(x,0x45d9f3b)^Math.imul(y,0x9e3779b9);
  n=Math.imul(n^n>>>16,0x21f0aaad);
  return ((n^n>>>15)>>>0)/4294967296;
}

let shale,rind;
function rockShaft({edges,holes,open},group,clock,compact){
  if(!shale){
    shale=shadowed(materials().basalt.clone(),clock,true);
    rind=shadowed(materials().basalt.clone(),clock);
    for(const m of [shale,rind])m.color.setRGB(1.51,1.07,.81);
  }
  const wall=stonework(),rim=stonework(),cuts=compact?2:4;
  // Horizontal bands of harder rock project over the softer strata.
  // Keep a continuous profile across tile seams, pinning only the
  // corners to the grid. All displacement is into the opening.
  const layers=[[0,0,1],[.024,.092,1.22],[-.067,.163,1.05],[-.18,.075,.66],
    [-.25,.024,.38],[-.39,.112,.95],[-.78,.178,1.1],[-1.13,.086,.56],
    [-1.26,.162,1.07],[-2.37,.227,.94],[-3.61,.171,.72],[-10,0,.37]];
  for(const {x,z,dx,dz} of edges){
    const a=x+.5*dx,b=z+.5*dz;
    let previous;
    for(let i=0;i<=cuts;i++){
      const f=i/cuts-.5,u=a+dz*f,v=b-dx*f;
      const sx=x+2*f*dz,sz=z-2*f*dx;
      const turn=(i===0||i===cuts)&&(open.has(key(sx,sz))||!open.has(key(sx+dx,sz+dz)));
      const wave=Math.sin(.74*u+.51*v)+.62*Math.cos(1.58*u-2.14*v);
      const rough=turn?0:.61+.51*hash(u*4,v*4)+.16*wave;
      const column=layers.map(([h,reach],j)=>{
        const grain=hash(u*4+j*29,v*4-j*13)-.5;
        const d=rough*reach*(1+.53*grain);
        const y=h*(h<0&&reach?1+.18*wave:1)+d*grain*(j===1?.16:.43);
        return [u+dx*d,y,v+dz*d,(dz*u-dx*v)*.42,y*.42];
      });
      if(previous)for(let j=1;j<column.length;j++){
        const tint=layers[j][2]*(.78+.36*hash(u*4-j,v*4+j));
        const strip=j<=4?rim:wall;
        strip.quad(previous[j-1],previous[j],column[j],column[j-1],tint);
      }
      previous=column;
    }
  }
  for(const {x,y:z} of holes){
    wall.quad([x-.5,-10,z-.5,0,0],[x-.5,-10,z+.5,0,1],
      [x+.5,-10,z+.5,1,1],[x+.5,-10,z-.5,1,0],0);
  }
  wall.add(group,'Drawbridge chasm',shale);
  rim.add(group,'Fractured rock ledges',rind);
}

function sparks(holes,group,clock,compact){
  const pos=[];
  for(const {x,y:z} of holes){
    const phase=hash(x,z);
    if(phase>(compact?.15:.36))continue;
    pos.push(x+.51*(hash(x+79,z)-.5),hash(x,z-37),z+.51*(hash(x-53,z)-.5));
  }
  if(!pos.length)return;
  cinders??=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{time:clock},
    vertexShader:`
      uniform float time;
      varying float ember;
      void main(){
        float seed=position.y;
        float t=fract(seed+time*(.056+.047*fract(seed*221.)));
        vec3 p=vec3(position.x,-3.7+4.37*t,position.z);
        p.xz+=.15*vec2(sin(13.*t+47.*seed),cos(17.*t-seed*35.));
        vec4 eye=modelViewMatrix*vec4(p,1.);
        ember=smoothstep(.08,.64,t)*(1.-smoothstep(.81,1.,t))*(.72+.26*sin(time*5.+seed*63.));
        ember*=1.-smoothstep(9.,22.,-eye.z);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((31.+22.*seed)/max(.5,-eye.z),2.,14.);
      }
    `,
    fragmentShader:`
      varying float ember;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float d=dot(p,p);
        float light=.13*exp(-18.*d)+1.4*exp(-260.*d);
        gl_FragColor=vec4(vec3(.76,.22,.044),light*ember);
        #include <colorspace_fragment>
      }
    `
  });
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.computeBoundingSphere();g.boundingSphere.radius+=4;
  const points=new T.Points(g,cinders);
  points.name='Cinders in the gulf';
  group.add(points);
}

export function buildAbyss(group,state,tiles,clock,compact){
  const plan=abyssPlan(state,tiles);
  if(!plan)return;
  if(plan.cave){
    rockShaft(plan,group,clock,compact);
    return plan;
  }
  walls??=shadowed(materials().stone.clone(),clock,true);
  if(!coping){
    coping=shadowed(materials().plaster.clone(),clock);
    coping.color.set(0xb99d7d);
    coping.roughness=.86;
  }
  dress(plan.edges,group);
  sparks(plan.holes,group,clock,compact);
  return plan;
}
