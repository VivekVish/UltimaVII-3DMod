import * as T from 'three';
import {roofs} from './arch-roofs.js';

// Window light is anchored to the room side of actual glazed bays from
// planArchitecture. That survey already excludes closed shutters. Keep
// projections and motes in the same skewed volume, clipped to furniture.
const slots=5,cols=32,rows=16,reach=6;
const smooth=T.MathUtils.smoothstep;

function aperture(p,structures,outside=false) {
  const n=p.windowNormal,wx=p.x-1.16*n.x,wz=p.z-1.16*n.z;
  // The timber design has four lights within a solid wall, while the
  // stone casement sits on a separate sill at lift two.
  const bay=structures.find(o=>Math.abs(o.x-(o.w-1)*.5-wx)<.01&&
    Math.abs(o.y-(o.d-1)*.5-wz)<.01&&o.z*.5<p.y&&p.y<(o.z+o.h)*.5&&o.solid);
  if(!bay)return null;
  const wood=[345,349,355,371,497].includes(bay.shape);
  const width=wood?.98:(Math.max(bay.w,bay.d)-.878)*.5;
  const height=wood?.428:bay.h*.25-.149;
  if(width<=0||height<=0)return null;
  const panes=wood?4:Math.max(2,Math.round((2*width+.198)/.73));
  const facing=outside?n.clone().negate():n;
  const x=wx+facing.x*.451,z=wz+facing.z*.451,y=p.y-(wood?.15:.02);
  const outsideX=Math.floor(wx)-2*n.x,outsideZ=Math.floor(wz)-2*n.z;
  const stops=[];
  for(const o of structures) {
    // A glazed partition can have bounce lights on both sides. Beyond
    // the first tile of eaves, an adjoining roof blocks direct sunlight.
    if(roofs.has(o.shape)&&o.z*.5>y&&o.z*.5-y<3&&
      outsideX<=o.x&&outsideX>o.x-o.w&&outsideZ<=o.y&&outsideZ>o.y-o.d)return null;
    if(o===bay||o.actor||!o.solid||o.h<=0||o.z*.5>=y+height||
      (o.z+o.h)*.5<=y-height-reach||o.movable&&o.w*o.d===1)continue;
    const dx=o.x-(o.w-1)*.5-x,dz=o.y-(o.d-1)*.5-z;
    const v=facing.x*dx+facing.z*dz,u=facing.z*dx-facing.x*dz;
    const pad=(o.name==='table'||o.name==='desk')?.08:0;
    const d=(n.x?o.w:o.d)*.5-pad,w=(n.x?o.d:o.w)*.5-pad;
    if(v+d<.08||v-d>reach||Math.abs(u)-w>width+reach)continue;
    stops.push({near:v-d,far:v+d,left:u-w,right:u+w,top:(o.z+o.h)*.5-y,bottom:o.z*.5-y});
  }
  return {x,y,z,n:facing,width,height,panes,stops};
}

// A small texture in pane coordinates stores the first opaque surface
// reached by each bundle of rays. Rebuild on scenery or solar changes,
// never for camera turns. The floor itself is resolved by scene depth.
function trace(bay,skew,drop) {
  const depths=new Uint8Array(cols*rows);
  const inv=1/(Math.abs(skew)<1e-6?1e-6:skew);
  for(let i=0;i<cols;i++) {
    const u=((i+.5)*2/cols-1)*bay.width;
    for(let j=0;j<rows;j++) {
      const h=((j+.5)*2/rows-1)*bay.height;
      let limit=reach;
      for(const o of bay.stops) {
        if(o.near>limit||h<o.bottom)continue;
        const a=(o.left-u)*inv,b=(o.right-u)*inv;
        const enter=Math.max(0,o.near,Math.min(a,b),(h-o.top)/drop);
        const exit=Math.min(o.far,Math.max(a,b),(h-o.bottom)/drop);
        if(enter<exit&&enter<limit)limit=enter;
      }
      depths[j*cols+i]=Math.round(255*limit/reach);
    }
  }
  return depths;
}

const shared=`
  uniform sampler2D paneDepth;
  uniform vec4 opening[${slots}],slope[${slots}],glazing[${slots}];
  float depthLimit(vec2 uv,int pane){
    vec2 coords=clamp(.5+.5*uv,vec2(.5/${cols}.,.5/${rows}.),vec2(1.-.5/${cols}.,1.-.5/${rows}.));
    coords.y=(float(pane)+coords.y)/${slots}.;
    return textureLod(paneDepth,coords,0.).r*${reach}.;
  }
`;

// Intersect the eye-to-surface segment with each oblique prism. Its
// length inside the opening controls scattering, even while walking
// through the light. Depth reconstruction keeps the mullions projected
// onto real surfaces as objects are picked up and put down.
export const paneShader=shared+`
  uniform int windowCount,porchCount;
  uniform vec3 windowTint;
  // Warm lamplight escapes in a widening fan. The projected bars soften
  // away from the sill. Street furniture intercepts the light just as
  // tables and partitions do in the room during the day.
  vec3 porchLight(vec3 hit,vec3 normal,vec3 albedo){
    vec3 light=vec3(0.);
    for(int i=0;i<porchCount;i++){
      vec3 d=hit-opening[i].xyz;
      vec2 n=slope[i].xy,t=vec2(n.y,-n.x);
      float z=dot(d.xz,n);
      if(z<-.18||z>5.8)continue;
      float x=dot(d.xz,t);
      float w=opening[i].w,h=glazing[i].x;
      // Diffuse light returned from the stone reveal and timber sill.
      float rim=length(max(abs(vec2(x,d.y))-vec2(w,h),vec2(0.)));
      float bounce=(1.-smoothstep(.0,.81,rim))*(1.-smoothstep(.0,.58,abs(z)));
      light+=vec3(.31,.123,.042)*(bounce*glazing[i].w*smoothstep(-.18,0.,z));
      if(z<0.)continue;
      vec2 local=vec2(x,d.y-z*slope[i].w);
      vec2 uv=local/vec2(w+.32*z,h+.31*z);
      float r=max(abs(uv.x),abs(uv.y));
      if(r>=1.)continue;
      float soft=smoothstep(.35,4.9,z);
      float falloff=(1.-smoothstep(.41-.31*soft,1.,r))*(1.-smoothstep(1.,5.8,z));
      float clear=depthLimit(uv,i);
      falloff*=1.-smoothstep(clear-.12,clear+.27,z);
      float bar=abs(fract(.5*(uv.x+1.)*glazing[i].z)-.5);
      falloff*=1.-.62*(1.-soft)*smoothstep(.28,.49,bar);
      vec2 delta=n*(z+.31)+t*(x-clamp(x,-w,w));
      vec3 ray=normalize(vec3(-delta.x,-d.y,-delta.y));
      float lit=.17+.83*max(0.,dot(ray,normal));
      light+=vec3(1.,.435,.132)*(lit*falloff*glazing[i].w);
    }
    return light*sqrt(clamp(albedo,vec3(.003),vec3(.42)));
  }
  vec3 throughGlass(vec3 eye,vec3 ray,vec3 normal,vec3 color){
    vec3 light=vec3(0.);
    for(int i=0;i<windowCount;i++){
      vec3 origin=eye-opening[i].xyz;
      vec2 n=slope[i].xy,t=vec2(n.y,-n.x),dir=slope[i].zw;
      vec2 size=vec2(opening[i].w,glazing[i].x);
      float end=glazing[i].y,power=glazing[i].w;
      vec3 a=vec3(dot(origin.xz,t),origin.y,dot(origin.xz,n));
      vec3 v=vec3(dot(ray.xz,t),ray.y,dot(ray.xz,n));
      a.xy-=a.z*dir;v.xy-=v.z*dir;
      vec3 inverseRay=1./(v+mix(vec3(-1.e-6),vec3(1.e-6),step(vec3(0.),v)));
      vec3 nearSide=(vec3(-size,.025)-a)*inverseRay;
      vec3 farSide=(vec3(size,end)-a)*inverseRay;
      vec3 first=min(nearSide,farSide),last=max(nearSide,farSide);
      float enter=max(0.,max(max(first.x,first.y),first.z));
      float leave=min(1.,min(min(last.x,last.y),last.z));
      if(leave<=enter)continue;
      vec3 spot=a+v;
      vec3 middle=a+.5*(enter+leave)*v;
      vec2 uv=middle.xy/size;
      float limit=depthLimit(uv,i);
      float mist=(leave-enter)*length(ray)*(1.-smoothstep(.2,end,middle.z));
      mist*=1.-smoothstep(limit-.13,limit+.09,middle.z);
      mist*=1.-smoothstep(.65,1.,max(abs(uv.x),abs(uv.y)));
      float strips=abs(fract((uv.x+.975)*.5*glazing[i].z)-.5);
      light+=windowTint*(power*mist*.023*(1.-smoothstep(.25,.5,strips)*.36));
      if(spot.z<=0.||spot.z>end||any(greaterThan(abs(spot.xy),size)))continue;
      uv=spot.xy/size;
      float soft=.027+.024*spot.z;
      vec2 feather=smoothstep(vec2(0.),vec2(soft*1.85),size-abs(spot.xy));
      float beam=feather.x*feather.y*(1.-smoothstep(.65,end,spot.z));
      float bar=abs(fract((uv.x+1.)*.5*glazing[i].z)-.5);
      beam*=1.-.83*(1.-smoothstep(.04,.23,soft))*smoothstep(.37-soft,.462+soft,bar);
      beam*=1.-smoothstep(.021,.17,spot.z-depthLimit(uv,i));
      vec2 az=n+t*dir.x;
      float incidence=max(0.,dot(normal,normalize(vec3(-az.x,-dir.y,-az.y))));
      light+=sqrt(clamp(color,0.,.6))*windowTint*(power*beam*incidence*1.34);
    }
    return light;
  }
`;

// A few faint fibres suspended in each shaft. Phase is tied to the
// physical bay, so sorting the nearby windows cannot rearrange them.
function motes(scene,uniforms) {
  const count=36;
  const shape=new T.BufferGeometry();
  const seeds=new Float32Array(slots*count*3);
  for(let i=0;i<slots*count;i++)seeds.set([Math.floor(i/count),i%count,0],3*i);
  shape.setAttribute('position',new T.BufferAttribute(seeds,3));
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms,
    blending:T.AdditiveBlending,vertexShader:shared+`
      uniform float dustTime;
      varying float alpha;
      void main(){
        int i=int(position.x);
        float phase=position.y*2.417+dot(opening[i].xz,vec2(.24,.32));
        vec2 uv=.81*sin(vec2(phase,phase*3.17))+.11*cos(vec2(.37,.48)*dustTime+phase);
        float amount=fract(phase*.703-dustTime*.022);
        float z=.13+amount*min(depthLimit(uv,i)-.2,glazing[i].y*.79);
        vec2 local=uv*vec2(opening[i].w,glazing[i].x)+z*slope[i].zw;
        vec2 n=slope[i].xy;
        vec3 p=opening[i].xyz+vec3(0.,local.y,0.);
        p.xz+=n*z+vec2(n.y,-n.x)*local.x;
        vec4 eye=modelViewMatrix*vec4(p,1.);
        alpha=.37*glazing[i].w*smoothstep(.12,.44,z)*sin(3.14159*amount);
        alpha*=smoothstep(.45,1.3,-eye.z)*(1.-smoothstep(6.,11.,-eye.z));
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((6.+sin(phase)*3.)/max(.1,-eye.z),1.,2.7);
      }`,
    fragmentShader:`
      varying float alpha;
      uniform vec3 windowTint;
      void main(){
        vec2 st=gl_PointCoord*2.-1.;
        gl_FragColor=vec4(windowTint,alpha*max(0.,1.-dot(st,st)));
      }`});
  const points=new T.Points(shape,material);
  points.name='Window dust';
  points.frustumCulled=false;
  points.visible=false;
  scene.add(points);
  return total=>{points.visible=total>0;shape.setDrawRange(0,count*total);};
}

export function interiorLight(scene) {
  const data=new Uint8Array(slots*cols*rows);
  const texture=new T.DataTexture(data,cols,rows*slots,T.RedFormat);
  texture.magFilter=texture.minFilter=T.LinearFilter;
  texture.needsUpdate=true;
  const list=()=>({value:Array.from({length:slots},()=>new T.Vector4())});
  const uniforms=scene.userData.interiorLight={
    opening:list(),slope:list(),glazing:list(),windowCount:{value:0},porchCount:{value:0},dustTime:{value:0},
    windowTint:{value:new T.Color()},paneDepth:{value:texture}
  };
  const show=motes(scene,uniforms),active=[];
  let structures=[],bays=new WeakMap(),outer=new WeakMap();
  function store(bay,i,skew,drop,power){
    if(skew!==bay.skew||drop!==bay.drop) {
      bay.skew=skew;bay.drop=drop;
      bay.depth=trace(bay,skew,drop);
    }
    if(active[i]!==bay.depth){
      active[i]=bay.depth;
      data.set(bay.depth,i*cols*rows);
      texture.needsUpdate=true;
    }
    uniforms.opening.value[i].set(bay.x,bay.y,bay.z,bay.width);
    uniforms.slope.value[i].set(bay.n.x,bay.n.z,skew,-drop);
    uniforms.glazing.value[i].set(bay.height,Math.min(reach,2.56/drop),bay.panes,power);
  }
  function update(camera,state,sources,sun,high,clouds,t,windows,night=0,
    inside=Number(!!state.inside),clear=Number(!state.weather&&!state.fog)) {
    const room=!state.dungeon&&!state.wizardEye&&!state.ship&&!state.vision;
    const eye=camera.position;
    const side=p=>(eye.x-p.x)*p.windowNormal.x+(eye.z-p.z)*p.windowNormal.z;
    const nearest=(a,b)=>a.distanceToSquared(eye)-b.distanceToSquared(eye);
    let count=0;
    if(room&&inside>0&&clear>0&&high>.035) {
      uniforms.windowTint.value.setRGB(1,.714+.173*high,.432+.246*high);
      // Keep using surveyed windows on the way out. The engine stops
      // supplying room lamps as soon as the Avatar crosses the threshold.
      const nearby=(windows??sources).filter(p=>{
        if(!p.windowNormal||p.distanceToSquared(eye)>=180||Math.abs(eye.y-p.y)>=1.35||
          side(p)<=-.76||-p.windowNormal.dot(sun)<=.125)return false;
        if(!bays.has(p))bays.set(p,aperture(p,structures));
        return bays.get(p);
      }).sort(nearest);
      const end=nearby[slots]?.distanceTo(eye)??13.4;
      for(const p of nearby) {
        const n=p.windowNormal,incidence=-n.dot(sun);
        // Leaded glass diffuses glancing light towards the room normal.
        // Keep its projected tangent below one tile per tile of depth.
        const spread=.51+.86*incidence;
        const skew=T.MathUtils.clamp((sun.z*n.x-sun.x*n.z)/spread,-1,1);
        const drop=(.115+.46*high)/spread;
        const power=inside*clear*(1-clouds)*smooth(incidence,.125,.605)*smooth(high,.035,.37)*
          smooth(side(p),-.76,-.26)*(1-smooth(Math.abs(eye.y-p.y),1,1.35))*
          (1-smooth(p.distanceTo(eye),Math.max(0,end-4.4),end));
        if(power<=0)continue;
        store(bays.get(p),count++,skew,drop,power);
        if(count===slots)break;
      }
    }
    uniforms.windowCount.value=count;
    uniforms.dustTime.value=t;
    show(count);
    let porch=0;
    if(room&&!count&&night>0&&inside<1&&windows){
      const nearby=windows.filter(p=>p.distanceToSquared(eye)<22*22&&side(p)<-.9).sort(nearest);
      // Fade at the next candidate's distance to avoid flashes when
      // the player crosses the midpoint between neighbouring windows.
      const end=nearby[slots]?.distanceTo(eye)??22;
      for(const p of nearby){
        const weight=(1-inside)*smooth(-side(p),.9,1.35)*(1-smooth(p.distanceTo(eye),Math.max(0,end-6),end));
        if(weight<=0)break;
        if(!outer.has(p))outer.set(p,aperture(p,structures,true));
        const bay=outer.get(p);
        if(!bay)continue;
        const flicker=.96+.04*Math.sin(t*2.8+bay.x*7+bay.z*13);
        store(bay,porch++,0,.57,1.24*night*weight*flicker);
        if(porch===slots)break;
      }
    }
    uniforms.porchCount.value=porch;
  }
  update.survey=(state,objects)=>{structures=objects;bays=new WeakMap();outer=new WeakMap();};
  return update;
}
