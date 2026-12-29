import * as T from 'three';
import {drylands} from './ground-cells.js';

// Blender's polar grid is a backdrop beyond the currently loaded map.
// Reconstruct from 4 bytes per vertex with no external model loader.
const terrain=fetch(new URL('./wilds/highlands.bin',import.meta.url)).then(async response=>{
  if(!response.ok)throw Error('Missing highlands mesh');
  const bytes=new DataView(await response.arrayBuffer());
  const cols=bytes.getUint16(0,true),rows=bytes.getUint16(2,true);
  const start=bytes.getFloat32(4,true),step=bytes.getFloat32(8,true);
  const vertices=new Float32Array(rows*cols*3),normals=new Float32Array(vertices.length);
  const triangles=new Uint32Array((rows-1)*cols*6);
  for(let i=0;i<cols;i++){
    const a=i/cols*Math.PI*2,x=Math.cos(a),z=Math.sin(a);
    for(let j=0;j<rows;j++) {
      const r=start+j*step,k=j*cols+i,b=12+k*4;
      vertices[3*k]=x*r;vertices[3*k+1]=bytes.getInt16(b,true)/512;vertices[3*k+2]=z*r;
      const nx=bytes.getInt8(b+2)/127,nz=bytes.getInt8(b+3)/127;
      normals[3*k]=nx;normals[3*k+1]=Math.sqrt(Math.max(0,1-nx*nx-nz*nz));normals[3*k+2]=nz;
      if(j===rows-1)continue;
      const next=j*cols+(i+1)%cols;
      triangles.set([k,next,k+cols,next,next+cols,k+cols],6*k);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(vertices,3));
  g.setAttribute('normal',new T.BufferAttribute(normals,3));
  g.setIndex(new T.BufferAttribute(triangles,1));return g;
});
// Probe the surface well beyond the loaded 3D scene. Scale the distant
// relief by bearing so that islands have open horizons on their seaward side.
export function horizon(params,read){
  const n=128,data=new Uint8Array(n*4),sample=new Float32Array(data.length);
  const target=new Float32Array(data.length),current=new Float32Array(data.length);
  for(let i=0;i<n;i++)data.set([158,229,228,86],4*i);
  const tex=new T.DataTexture(data,n,1);
  tex.wrapS=T.RepeatWrapping;
  tex.magFilter=tex.minFilter=T.LinearFilter;
  tex.needsUpdate=true;params.skyline={value:tex};
  params.horizonFog={value:0};
  params.landVisibility={value:0};
  params.flight={value:0};
  params.horizonFields={value:1};
  params.arid={value:0};
  let aridTarget=0;
  const sea=new Set([2,8,19,20,26,30,64,65,12,48]);
  const ridge=new Set([5,49,50,51,63,180,182,183,195,196,197,395,396]);
  const trees=new Set([181,306,310,327,328,453,670,674,683,922,932]);
  function survey(x,z){
    let sand=0;
    for(let i=0;i<n;i++){
      const a=i*Math.PI*2/n,dx=Math.cos(a),dz=Math.sin(a);
      let water=0,mountains=0,near=0,far=0,wood=0;
      for(let d=44;d<236;d+=4){
        const shape=read((3072+Math.floor(x+d*dx))%3072,(3072+Math.floor(z+d*dz))%3072);
        if(sea.has(shape)){water++;continue;}
        if(d<128&&(shape===10||shape===111))sand++;
        if(ridge.has(shape))mountains++;
        if(d<96)near++;
        else far++;
        if(d<148&&(trees.has(shape)||shape>=134&&shape<=145))wood++;
      }
      sample[i*4]=Math.max(0,Math.min(1,.43-water*.011+mountains*.082));
      sample[i*4+1]=near/13;
      sample[i*4+2]=far/35;
      sample[i*4+3]=Math.min(1,wood/10);
    }
    for(let i=0;i<data.length;i++){
      const radius=i%4===0?5:3;
      let value=0;
      for(let k=-radius;k<=radius;k++)
        value+=sample[(i+k*4+data.length)%data.length]*(radius+1-Math.abs(k));
      target[i]=255*value/(radius+1)**2;
    }
    // Blend as the basin comes into view from the adjoining hills.
    // Isolated beaches and water on the seaward side contribute nothing.
    aridTarget=drylands(x,z)*T.MathUtils.smoothstep(sand/(n*21),.055,.48);
  }
  // New samples follow the player in small increments. Blend them across
  // render frames, except on arrival in an entirely different landscape.
  let x=-1000,z=-1000,last=0,settled=false;
  return (state,inside=Number(!!state.inside),fog=Number(!!state.fog||state.weather===4))=>{
    params.horizonFog.value=.94*fog;
    params.horizonFields.value=state.ship||state.wizardEye?0:1-inside;
    if(!read||state.dungeon)return;
    const time=params.time.value,delta=Math.max(0,time-last);
    last=time;
    const distance=Math.hypot(x-state.x,z-state.y);
    if(distance>=4){
      x=state.x;z=state.y;
      survey(x,z);
      if(distance>32){
        current.set(target);
        params.arid.value=aridTarget;
      }
      settled=false;
    }
    if(settled)return;
    const blend=1-Math.exp(-delta*4.3);
    let changed=false;
    settled=true;
    const drift=aridTarget-params.arid.value;
    if(Math.abs(drift)>.001){params.arid.value+=drift*blend;settled=false;}
    else params.arid.value=aridTarget;
    for(let i=0;i<data.length;i++){
      const gap=target[i]-current[i];
      if(Math.abs(gap)<.2)current[i]=target[i];
      else {current[i]+=gap*blend;settled=false;}
      const value=Math.round(current[i]);
      if(value!==data[i]){data[i]=value;changed=true;}
    }
    if(changed)tex.needsUpdate=true;
  };
}
export async function addHighlands(group,params) {
  const mountain=new T.Mesh(await terrain,new T.ShaderMaterial({
    uniforms:params,
    vertexShader:`
      varying vec3 n,p;
      varying vec4 profile;
      uniform sampler2D skyline;
      uniform float flight;
      void main(){
        p=position;n=normal;
        float dir=atan(p.z,p.x)*.15915494+.00390625;
        profile=texture2D(skyline,vec2(dir,.5));
        // Preserve the skirt below eye level. Scaling it all the way to
        // zero on coasts exposes a straight strip of the sky underneath.
        if(p.y>0.)p.y*=max(profile.r,profile.g*.16);
        // The backdrop follows the eye on foot. From a flying carpet
        // expose more of the sky and let the far ridge recede below us.
        vec3 ridge=p;
        ridge.xz*=1.+.12*flight;
        ridge.y-=cameraPosition.y*.62*flight;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(ridge,1.);
      }
    `,
    fragmentShader:`
      varying vec3 n,p;
      varying vec4 profile;
      uniform sampler2D noiseTex;
      uniform vec3 sun,haze;
      uniform float day,overcast,horizonFog,arid,flight;
      float field(vec2 at){return texture2D(noiseTex,at/256.).r;}
      void main(){
        vec3 norm=normalize(n);
        float h=p.y;
        float range=length(p.xz);
        float cliff=smoothstep(.3,.95,norm.y);
        float grain=texture2D(noiseTex,p.xy*.011+p.z*.016).r;
        float snow=smoothstep(12.,18.,h+grain*3.)*smoothstep(.22,.64,norm.y);
        vec3 granite=mix(vec3(.13,.142,.164),vec3(.38,.39,.404),cliff)*(.67+grain*.45);
        vec3 rock=mix(granite,vec3(1.36,1.5,1.65),snow);
        vec3 forest=vec3(.046,.109,.08)*(.64+grain*.72);
        vec3 surface=mix(forest,rock,smoothstep(6.,11.,h+grain*2.));
        if(arid>.0){
          float fold=field(p.xz*.122);
          float ledge=smoothstep(.18,.79,.33+.21*sin(h*2.9+grain+fold*12.)+.39*grain);
          vec3 strata=mix(vec3(.335,.157,.096),vec3(.54,.305,.153),ledge);
          surface=mix(surface,strata*(.61+grain*.44+.39*cliff),arid);
        }
        vec3 shading=vec3(.23,.36,.53)+vec3(1.,.81,.6)*max(dot(sun,norm),0.);
        vec3 lit=surface*shading*(.04+.96*day);
        float distanceFog=.27+.23*smoothstep(70.,106.,range);
        vec3 fog=mix(haze,vec3(.38,.53,.72)*(.06+.94*day),smoothstep(.0,14.,h));
        fog=mix(fog,haze,arid*.66);
        float fade=smoothstep(.0,3.5,h);
        vec3 result=mix(fog,lit,(1.-distanceFog)*fade);
        // Two folded foothills, each with its own skyline. Sampling on a
        // circle avoids an azimuth seam and adds a little lateral parallax.
        float nearLand=smoothstep(.12,.85,profile.g);
        float farLand=smoothstep(.12,.84,profile.b);
        float altitude=p.y/range+clamp(cameraPosition.y,0.,3.6)/68.;
        // The angular treeline assumes a ground-level eye. Trade it for
        // the surveyed valley as we climb rather than stretching its tops.
        if(flight<1.&&altitude<.16&&nearLand+farLand>.001){
          vec3 ridge=result;
          vec2 ray=p.xz/range;
          vec2 farAt=ray*125.+cameraPosition.xz*.08;
          vec2 nearAt=ray*114.+cameraPosition.xz*.16;
          float rolling=.68*field(farAt*.056)+.32*field(farAt*.167);
          float copses=.58*field(nearAt*.095)+.42*field(nearAt*.29);
          float bark=field(nearAt*1.76);
          float tips=field(nearAt*3.68);
          float timber=clamp(.22+.78*profile.a+.3*(copses-.5),0.,1.);
          float farEdge=.004+(.008+.011*profile.r+.064*rolling+
            .008*field(farAt*.87)+.006*field(farAt*2.57))*farLand;
          float nearEdge=.001+nearLand*(-.015+.075*copses+
            timber*(.011+.016*bark+.008*tips));
          // Flat-topped outcrops break through the rolling sand. The
          // sampled angular land coverage still clips them at the coast.
          float desert=arid*(1.-.82*profile.a);
          float mesa=smoothstep(.46,.59,rolling+.068*bark);
          farEdge+=farLand*desert*(.042*mesa+.009*rolling);
          nearEdge=mix(nearEdge,nearLand*(.004+.055*copses+.005*bark),desert);
          float trees=1.-smoothstep(nearEdge-.0015,nearEdge+.0015,altitude);
          float hills=1.-smoothstep(farEdge-.002,farEdge+.002,altitude);
          float hazeLayer=smoothstep(-.018,.013,altitude+.017*(copses-.48));
          float sunward=max(0.,dot(sun.xz,ray));
          vec3 glint=vec3(.115,.083,.052)*sunward*sunward;
          vec3 blue=vec3(.089,.161,.17)*(.72+.54*rolling)+glint;
          vec3 grove=mix(vec3(.148,.21,.105),vec3(.042,.11,.082),timber);
          grove*=.42+.32*bark+.32*tips+.84*copses;
          grove+=glint*(.74+.46*tips);
          float light=.048+.952*day;
          float cut=.56*field(nearAt*.84+altitude*ray*96.)
                   +.44*field(nearAt*2.1-altitude*ray*195.);
          float face=.47+.15*bark+.44*cut+.19*rolling;
          blue=mix(blue,vec3(.35,.178,.114)*face+glint,desert);
          grove=mix(grove,mix(vec3(.351,.182,.103),vec3(.72,.451,.224),
            smoothstep(.32,.72,copses*.86+cut*.38))*face+glint,desert);
          float woods=(.68+.17*cut)*(.79+.21*smoothstep(.005,.034,altitude));
          result=mix(result,mix(haze,blue*light,.54+.14*cut),hills*farLand);
          result=mix(result,mix(haze,grove*light,woods),trees*nearLand);
          result=mix(mix(haze,result,hazeLayer),ridge,flight);
        }
        result=mix(result,haze,max(horizonFog,overcast*.86));
        gl_FragColor=vec4(result,1.);
        #include <colorspace_fragment>
      }`
  }));
  mountain.renderOrder=2;group.add(mountain);

  // Distant ground dissolves into solid fog at the edge of the active map.
  // Bridge that join with a second, low bank of brush in the same mist.
  // Depth testing keeps the nearer world and its trees in front.
  const bank=new T.Mesh(new T.CylinderGeometry(38,38,1,128,1,true),new T.ShaderMaterial({
    uniforms:params,side:T.BackSide,transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 p;
      varying float land;
      uniform sampler2D skyline;
      uniform float horizonFields;
      void main(){
        p=position;
        p.y=mix(-clamp(cameraPosition.y,0.,6.)-.1,.8,uv.y);
        float dir=atan(p.z,p.x)*.15915494+.00390625;
        land=horizonFields*smoothstep(.23,.92,texture2D(skyline,vec2(dir,.5)).g);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }
    `,
    fragmentShader:`
      varying vec3 p;
      varying float land;
      uniform sampler2D noiseTex;
      uniform vec3 haze;
      uniform float day,overcast,horizonFog,arid;
      float field(vec2 p){return texture2D(noiseTex,p/256.).r;}
      void main(){
        float eye=clamp(cameraPosition.y,.3,6.);
        float altitude=p.y/length(p.xz)+eye/52.;
        vec2 ray=normalize(p.xz);
        vec2 at=ray*128.+cameraPosition.xz*.38;
        float roll=.69*field(at*.075)+.31*field(at*.32);
        // Change altitude along the radius of the sampling circle, so
        // fine detail never stretches into stripes at particular bearings.
        float shrub=field(at*.89+altitude*ray*134.);
        float tips=field(at*2.97-altitude*ray*343.);
        float edge=-.005+.03*roll+.005*shrub+.005*tips;
        float cover=smoothstep(-eye*.007,-eye*.002,altitude+.002*(shrub-.5))
                   *(1.-smoothstep(edge-.003,edge+.002,altitude));
        float alpha=land*cover*(1.-max(horizonFog,overcast*.88));
        vec3 leaf=mix(vec3(.244,.221,.076),vec3(.032,.083,.037),smoothstep(.2,.74,roll));
        leaf*=.25+.67*shrub+.67*tips;
        leaf=mix(leaf,vec3(.63,.38,.177)*(.72+.36*roll+.21*shrub),arid);
        vec3 tint=mix(haze,leaf*(.048+.952*day),.75);
        gl_FragColor=vec4(tint,alpha*.94);
        #include <colorspace_fragment>
      }`
  }));
  group.add(bank);
}
