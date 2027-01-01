import * as T from 'three';
import {impactSlopes,poolScale,poolCutoff} from './puddles.js';

// A repeating network of thin films. Distance to the two nearest centres
// agrees across wrap seams. Pack it into the wave texture so foam and
// refracted sunlight can both use the existing sampler and its mip chain.
function cellularFilm(data,size,random){
  const n=16,mask=n-1,cell=size/n;
  const offset=Float32Array.from({length:n*n*2},()=>.11+.78*random());
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=(x+.5)/cell,v=(y+.5)/cell,i=Math.floor(u),j=Math.floor(v);
    let first=9,second=9;
    for(let b=j-1;b<=j+1;b++)for(let a=i-1;a<=i+1;a++){
      const k=2*((a&mask)+n*(b&mask));
      const dx=a+offset[k]-u,dy=b+offset[k+1]-v,d=dx*dx+dy*dy;
      if(d<first){second=first;first=d;}
      else if(d<second)second=d;
    }
    const gap=Math.sqrt(second)-Math.sqrt(first);
    data[4*(x+y*size)+3]=255*(1-T.MathUtils.smoothstep(gap,0,.166));
  }
}

// A periodic sum of travelling wave modes. Derivatives are taken before
// filtering so the fine glints can settle into a broad highlight at a distance.
function spectrum(){
  const size=256,mask=size-1,field=new Float32Array(size*size*3);
  const data=new Uint8Array(size*size*4);
  const sin=Float32Array.from({length:size},(_,i)=>Math.sin(2*Math.PI*i/size));
  let seed=4938;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  for(let i=0;i<48;i++){
    const angle=(random()-.5)*(i<32?1.65:3.14);
    const k=3+random()**2*27;
    const dx=Math.round(Math.sin(angle)*k),dy=Math.round(Math.cos(angle)*k);
    const phase=mask*random()|0,amp=1/Math.hypot(dx,dy);
    for(let y=0;y<size;y++){
      let a=phase+dy*y;
      for(let j=3*size*y,end=j+size*3;j<end;j+=3,a+=dx){
        const slope=sin[(a+64)&mask]*amp;
        field[j]+=dx*slope;
        field[j+1]+=dy*slope;
        field[j+2]+=sin[a&mask]*amp;
      }
    }
  }
  for(let i=0,j=0;i<data.length;i+=4,j+=3){
    data[i]=T.MathUtils.clamp(128+19*field[j],0,255);
    data[i+1]=T.MathUtils.clamp(128+11*field[j+1],0,255);
    data[i+2]=T.MathUtils.clamp(128+55*field[j+2],0,255);
  }
  cellularFilm(data,size,random);
  const tex=new T.DataTexture(data,size,size);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.magFilter=T.LinearFilter;
  tex.generateMipmaps=tex.needsUpdate=true;
  return tex;
}
// Water already in a hollow reflects the clearing sky after the drops stop.
export const waterUniforms={spectrum:{value:spectrum()},clock:{value:0},rainfall:{value:0},wetness:{value:0},
  fordSteps:{value:[0,1,2].map(()=>new T.Vector3(0,0,-10))}};
export const reflectionEnabled={value:0};

// The depth atlas increases by 31/255 per tile offshore. Increasing
// phase with both depth and time sends crests towards any orientation of
// coast. Two oblique swells keep them from breaking in lockstep.
export const coastalWaves=`
  float shorelinePhase(vec2 p){
    return 2.08*clock+.61*sin(dot(p,vec2(.57,.31))+.27*clock)
                     +.74*sin(dot(p,vec2(.24,-.38))-.46*clock);
  }
  float shoalPhase(float shore,float depth){return shore+(depth-.057)*12.6;}
  float breakerHeight(float depth){
    return smoothstep(.08,.32,depth)*(1.-smoothstep(.46,.82,depth));
  }
`;

// Only the open-water mesh has a swell. Fade out before the tile edge
// against the beach, including a dry landing or the stones in a river.
export const coastalLift=`
  float waveBand=breakerHeight(wet.a)*smoothstep(.95,.999,wet.b);
  if(waveBand>0.){
    float openSea=texture2D(routeMap,waterGrid).r;
    // Reeds can border deep water directly. At that shared vertex the
    // marsh occupies half the footprint and remains at its original lift.
    waveBand*=1.-smoothstep(.0,.45,texture2D(zoneMap,waterGrid).b);
    float crest=.5+.5*cos(shoalPhase(shorelinePhase(p),wet.a));
    transformed.y+=.158*waveBand*crest*crest*(1.+.54*rainfall)*smoothstep(.35,.92,openSea);
  }
`;

// Runup, aerated foam, and reflected flecks share a moving wave face.
// Refract the cellular pattern twice, at separate scales, for the
// light on the bottom and the much finer bubbles in the receding sheet.
export const coastalSurf=`
  if(coast>.001){
    vec2 east=vec2(1.38,0.)*gridUnit;
    vec2 north=vec2(0.,1.38)*gridUnit;
    vec2 slope=vec2(texture2D(atlas,grid+east).a-texture2D(atlas,grid-east).a,
                    texture2D(atlas,grid-north).a-texture2D(atlas,grid+north).a);
    vec2 offshore=slope/max(.13,length(slope));
    float front=shoalPhase(shore,mask4.a);
    float band=breakerHeight(mask4.a);
    float wave=.5+.5*cos(front);
    float energy=coast*(1.+.49*rainfall);
    float pulse=sin(shore-.72);
    float face=.24*band*wave*sin(front)-.053*pulse*(1.-band);
    ripple+=energy*offshore*face;

    vec2 drift=p+offshore*(.23*sin(front-1.)+.09*sin(shore));
    vec2 rays=.145*drift+.044*(first.rg+second.gr-1.)+.09*ripple+.012*(third.rg-.5);
    vec4 cell=texture2D(spectrum,rays+clock*vec2(.007,-.012));
    float sunken=coast*smoothstep(.07,.23,depth)*(1.-smoothstep(.26,.58,depth));
    float caustics=cell.a*smoothstep(.07,.66,third.b);
    water*=1.+sunken*(.62*caustics-.09);
    water+=vec3(.002,.032,.026)*sunken*(.35+wave);
    water+=vec3(.002,.029,.024)*coast*band*wave*wave;

    vec2 foamPoint=drift+.115*(third.gr-.5)+.13*(cell.rg-.5);
    float film=texture2D(spectrum,.45*foamPoint+clock*vec2(.018,-.009)).a;
    float churning=smoothstep(.18,.79,.56*third.b+.44*grit+.27*(lace-.5));
    float strands=smoothstep(.32,.87,.56*churning+.49*film+.55*speckle);
    float broken=front+1.03*(third.b-.5)+.72*(detail-.5)+.39*(grit-.5);
    float advancing=smoothstep(.79,.987,cos(broken));
    float trail=smoothstep(-.03,.86,sin(broken))*(.23+.77*churning);
    // A longer cross sea bunches the rollers into irregular sets. Leave
    // intervals of unbroken water instead of outlining every bay in white.
    float crossSea=.13*sin(dot(p,vec2(.41,.62))-.74*clock);
    float sets=.11+.89*smoothstep(.34,.72,.44*detail+.28*first.b+.16*third.b+.12*second.b
                                   +crossSea+.057*rainfall);
    float rollers=band*sets*(advancing*(.17+.8*strands)+.41*trail*(film+.36*speckle));
    float line=1.-smoothstep(.013,.098+.039*churning,abs(edge));
    float laceEdge=(1.-smoothstep(.02,.48,edge))*smoothstep(-.055,.04,edge);
    float swash=line*(.17+.83*strands)+laceEdge*churning*(.18+.73*film);
    froth=mix(froth,max(.28*froth,swash),coast)+energy*rollers;
    sheen=coast*smoothstep(.07,.32,mask4.b)*(1.-smoothstep(.29,.55,tide));
    gloss*=1.-.21*coast*advancing*band;
  }
`;

// Scatter the binary water coverage over a three-by-three footprint.
// This rounds the tile corners without changing any native coordinates.
let coverage;
// Land uses the route texture for road markings. On water texels use its
// spare channels to estimate the open-water fetch and axis of the current.
// The road coverage channel stays zero, including along walkable fords.
export function mapCurrents(wet,data,routes,row){
  if(!wet.length)return;
  if(coverage?.length===data.length/4)coverage.fill(0);
  else coverage=new Uint16Array(data.length/4);
  for(const i of wet){
    const p=i>>2,stride=row>>2;
    coverage[p]+=100;
    coverage[p+1]+=30;coverage[p-1]+=30;
    coverage[p+stride]+=30;coverage[p-stride]+=30;
    coverage[p+stride+1]+=9;coverage[p+stride-1]+=9;
    coverage[p-stride+1]+=9;coverage[p-stride-1]+=9;
    const k=i+3;
    let depth=data[k],north=0,east=0;
    for(let d=2;d<=8;d+=2){
      const dz=row*d,dx=4*d;
      depth=Math.max(depth,data[k+dz],data[k-dz],data[k+dx],data[k-dx]);
      north+=data[i+2+dz]+data[i+2-dz];
      east+=data[i+2+dx]+data[i+2-dx];
    }
    routes[i]=255*T.MathUtils.smoothstep(depth,133,227);
    routes[i+1]=T.MathUtils.clamp(128+(north-east)*.085,0,255);
    routes[i+2]=0;
  }
  for(let i=0;i<coverage.length;i++)if(coverage[i])data[4*i+2]=Math.min(255,coverage[i]);
}

// The ford's gravel is solid instanced geometry. Rasterise its contact
// footprint once per ground rebuild, with a short downstream wake per stone.
const size=512,scale=size/16;
const stones=new T.DataTexture(new Uint8Array(size*size*4),size,size);
stones.magFilter=stones.minFilter=T.LinearFilter;
stones.needsUpdate=true;
export const fordRocks={value:stones};
let lastStones;
export function rippleStones(group){
  // Advancing the terrain window normally leaves the entire ford intact.
  // Retain one mask, including its GPU texture, until its pebbles change.
  if(lastStones?.length===group.length&&group.every(({x,z,size,yaw},i)=>{
    const prev=lastStones[i];
    return x===prev.x&&z===prev.z&&size===prev.size&&yaw===prev.yaw;
  }))return;
  lastStones=group;
  const data=stones.image.data;
  data.fill(0);
  for(const stone of group){
    const x=((stone.x+.5)%16)*scale,y=((stone.z+.5)%16)*scale;
    const r=stone.size*scale*.5;
    const c=Math.cos(stone.yaw),s=Math.sin(stone.yaw);
    const extent=Math.ceil(2*r+3);
    for(let dz=-extent;dz<=extent*2;dz++)for(let dx=-extent;dx<=extent;dx++){
      const ix=Math.floor(x)+dx,iy=Math.floor(y)+dz;
      if(ix<0||ix>=size||iy<0||iy>=size)continue;
      const u=ix+.5-x,v=iy+.5-y;
      const a=u*c-v*s,b=(u*s+v*c)/.72;
      const distance=Math.sqrt(a*a+b*b)-r;
      const i=(iy*size+ix)*4;
      const rim=1-T.MathUtils.smoothstep(Math.abs(distance-.34),0,1.04+r*.13);
      const wake=1-T.MathUtils.smoothstep(Math.abs(Math.abs(u)-r-.25*v),0,1.1+r*.36);
      data[i]=Math.max(data[i],255*(1-T.MathUtils.smoothstep(distance,0,2.4+r*.71)));
      data[i+1]=Math.max(data[i+1],255*rim);
      if(v>0)data[i+2]=Math.max(data[i+2],255*wake*(1-T.MathUtils.smoothstep(v,0,r*3.7)));
    }
  }
  stones.needsUpdate=true;
}

// Share the same capillary fields between the forward material and the
// screen reflection. Different wavelengths propagate at different speeds.
export const waterSlopes=`
  uniform sampler2D spectrum;
  uniform float clock,rainfall;
  vec2 capillaries(vec2 p){
    vec2 q=mat2(.86,.51,-.51,.86)*p;
    vec2 a=texture2D(spectrum,q*.137+clock*vec2(.034,-.114)).rg-.5;
    vec2 b=texture2D(spectrum,p.yx*.317+clock*vec2(-.06,.218)).gr-.5;
    vec2 c=texture2D(spectrum,(p+.14*a)*1.31+clock*vec2(.071,-.37)).rg-.5;
    return (.185*mat2(.86,-.51,.51,.86)*a+.098*b+.13*c)*(1.+.67*rainfall);
  }
`;

// Negative HDR alpha marks open water. High positive values mark puddles.
// Resolve only those fragments, without rendering a second world or
// keeping a history that could ghost behind a moving ship.
export const waterReflections=waterSlopes+impactSlopes+`
  uniform float wetness;
  float poolAmount(float alpha){
    float amount=clamp((alpha-1.)/${poolScale}.,0.,.75);
    return amount*smoothstep(${poolCutoff},.085,amount);
  }
  vec2 screenPoint(vec3 p){return .5+.5*p.xy/(lens*(orthoView?1.:-p.z));}
  vec3 traceReflection(vec3 color,vec3 p,float amount,vec3 N,bool puddle){
    vec3 ray=reflect(normalize(p-rayStart(p)),transpose(mat3(world))*N);
    float up=(mat3(world)*ray).y;
    // A steep overhead reflection can travel towards the lens. Parallel
    // rays have no vanishing point, so keep the water colour on a miss.
    if((!orthoView&&ray.z>-.05)||up<.002)return color;
    vec2 sky=orthoView?coord:screenPoint(ray);
    vec3 reflected=orthoView?color:textureLod(backdrop,sky,0.).rgb*vec3(.63,.75,.8);
    float blend=0.;
    float path=.26;
    for(int i=0;i<9;i++){
      vec3 q=p+ray*path;
      vec2 uv=screenPoint(q);
      if(-q.z<near||any(greaterThan(abs(uv-.5),vec2(.5))))break;
      float depth=distanceAt(uv);
      float gap=-q.z-depth;
      if(gap>0.&&gap<.48+.47*path&&(orthoView||depth>-.99*p.z)){
        // Refine the intersection and reject disocclusions. A point
        // below the waterline cannot be the reflected river bank.
        float best=path;
        float stepLength=path*.24;
        for(int j=0;j<3;j++){
          best-=sign(gap)*stepLength;
          q=p+ray*best;
          uv=screenPoint(q);
          depth=distanceAt(uv);
          gap=-q.z-depth;
          stepLength*=.5;
        }
        vec3 hit=orthoView?vec3(q.xy,-depth):q*depth/(-q.z);
        float h=(world*vec4(hit,1.)).y;
        blend=(1.-smoothstep(.15,.64+best*.12,abs(gap)))*smoothstep(.0,.088,h);
        vec4 obstacle=textureLod(beauty,uv,0.);
        if(blend>.02&&obstacle.a>.0&&(!puddle||poolAmount(obstacle.a)==0.)){
          // Wet stones broaden reflections, including distant emissive
          // windows. Cap the peak to avoid mirrored fireflies in the rain.
          if(puddle){
            vec2 offset=vec2(.74,1.14)/res;
            vec3 blur=textureLod(beauty,uv+offset,0.).rgb+textureLod(beauty,uv-offset,0.).rgb;
            obstacle.rgb=min(.46*obstacle.rgb+.27*blur,vec3(2.7));
          }
          reflected=mix(reflected,obstacle.rgb,blend);
          sky=uv;
          break;
        }
      }
      path=path*1.72+.1;
    }
    float border=max(abs(sky.x-.5),abs(sky.y-.5));
    float visibility=1.-smoothstep(.395,.5,border);
    return mix(color,reflected,amount*visibility*smoothstep(.002,.056,up));
  }
  vec3 reflectWater(vec3 color,vec3 p,float amount){
    vec2 at=(world*vec4(p,1.)).xz*vec2(1.,-1.);
    vec2 slope=capillaries(at);
    return traceReflection(color,p,amount,normalize(vec3(slope.x,1.,-slope.y)),false);
  }
  vec3 reflectPool(vec3 color,vec3 p,float amount){
    vec2 at=(world*vec4(p,1.)).xz*vec2(1.,-1.);
    // A millimetre of undulation breaks the sharp outline of a tower.
    // Once the rain stops only the still surface and footsteps remain.
    vec2 slope=impactSlopes(at,length(p))+.014*(textureLod(spectrum,at*.19,0.).rg-.5);
    return traceReflection(color,p,amount,normalize(vec3(slope.x,1.,-slope.y)),true);
  }
`;
