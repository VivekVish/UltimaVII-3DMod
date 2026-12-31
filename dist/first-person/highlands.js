import * as T from 'three';
import {drylands} from './ground-cells.js';
import {distantCrags} from './crags.js';
import {distantProjection} from './distant-projection.js';
import {texture} from './wild-textures.js';

// Angular land coverage is only for the offshore haze and low brush.
// Peaks come from the same objects as the foreground cliffs.
export function horizon(params,read){
  const n=128,data=new Uint8Array(n*4),sample=new Float32Array(data.length);
  const target=new Float32Array(data.length),current=new Float32Array(data.length);
  for(let i=0;i<n;i++)data.set([0,229,228,0],4*i);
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
  function survey(x,z){
    let sand=0;
    for(let i=0;i<n;i++){
      const a=i*Math.PI*2/n,dx=Math.cos(a),dz=Math.sin(a);
      let near=0,far=0;
      for(let d=44;d<236;d+=4){
        const shape=read((3072+Math.floor(x+d*dx))%3072,(3072+Math.floor(z+d*dz))%3072);
        if(sea.has(shape))continue;
        if(d<128&&(shape===10||shape===111))sand++;
        if(d<96)near++;
        else far++;
      }
      sample[i*4+1]=near/13;
      sample[i*4+2]=far/35;
    }
    for(let i=0;i<data.length;i++){
      const radius=3;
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

function ridgeMaterial(params,compact,reach){
  return new T.ShaderMaterial({
    uniforms:{...params,centre:{value:new T.Vector2()},granite:{value:texture('rock-color',true)}},
    side:T.DoubleSide,vertexColors:true,
    vertexShader:`
      varying vec3 point,slope,tint;
      uniform vec2 centre;
      ${distantProjection}
      void main(){
        point=position;
        slope=normal;
        tint=color;
        // Keep the seeded geometry in its original world copy. Select
        // the nearest image for rendering as the player crosses the seam.
        point.xz+=3072.*floor((centre-point.xz)/3072.+.5);
        gl_Position=${compact?'projectionMatrix*viewMatrix*vec4(point,1.)':'projectDistant(point)'};
      }
    `,
    fragmentShader:`
      varying vec3 point,slope,tint;
      uniform vec2 centre;
      uniform sampler2D granite;
      uniform vec3 sun,haze;
      uniform float day,overcast,horizonFog,arid;
      void main(){
        vec2 delta=abs(point.xz-centre);
        float distanceXZ=length(point.xz-cameraPosition.xz);
        const float horizon=${reach}.;
        vec3 face=normalize(cross(dFdx(point),dFdy(point)));
        vec3 n=normalize(mix(face,gl_FrontFacing?slope:-slope,.72));
        // The foreground pass owns the inner square. Overlap its full
        // fade band, including when the camera trails the carpet.
        if(max(delta.x,delta.y)<${compact?'42.':'22.'}||distanceXZ>=horizon)discard;
        // Project the foreground granite on all three axes to avoid
        // stretching it down steep or overhanging faces.
        vec3 w=n*n;
        w*=w;
        w/=max(.0001,w.x+w.y+w.z);
        vec3 p=point*.25;
        vec3 rock=texture2D(granite,p.zy).rgb*w.x+texture2D(granite,p.xz).rgb*w.y+
          texture2D(granite,p.xy).rgb*w.z;
        vec3 stone=rock*tint;
        stone*=mix(vec3(1.),vec3(1.62,1.02,.71),arid);
        vec2 flank=abs(point.xz-vec2(619.,959.));
        float spine=1.-smoothstep(.78,1.,max(flank.x/84.,flank.y/129.));
        float frost=smoothstep(12.,18.,point.y+rock.g*7.)*smoothstep(.32,.82,n.y+rock.r);
        stone=mix(stone,stone*vec3(1.51,1.73,1.91)+.22,spine*frost);
        float light=.065+.935*day;
        float direct=max(0.,dot(n,sun))*(1.-overcast);
        vec3 lit=stone*(vec3(.31,.36,.45)*(.73+.39*n.y)+vec3(1.23,1.05,.86)*direct)*light;
        float mist=smoothstep(35.,148.,distanceXZ-.6*point.y);
        vec3 air=mix(haze,vec3(.19,.317,.432)*light,.36);
        vec3 colour=mix(lit,air,.16+.58*mist);
        float fade=smoothstep(horizon*.63,horizon,distanceXZ);
        // Beyond the surveyed ground, dissolve the foot into the haze.
        float base=smoothstep(85.,133.,distanceXZ)*(1.-smoothstep(.0,6.,point.y));
        fade=max(max(fade,base),max(horizonFog,overcast*.86));
        gl_FragColor=vec4(mix(colour,haze,fade),1.);
        #include <colorspace_fragment>
      }`
  });
}

export function addHighlands(group,params,survey,water){
  addBrush(group,params);
  if(!survey)return ()=>{};
  const compact=!group.isScene,reach=compact?108:228;
  const material=ridgeMaterial(params,compact,reach);
  // Give every southeast anchor exactly one owner, independent of the
  // camera. Reuse overlapping blocks even when the ground is resurveyed.
  const size=64,blocks=new Map(),mountains=new T.Group();
  mountains.name='Mapped mountains';
  group.add(mountains);
  function build(x,y){
    // A peak can extend eight tiles beyond its eight-tile footprint.
    // Include its neighbours for shaping the ridge across block seams.
    const neighbours=survey(x+size/2,y+size/2,size/2+15);
    const rocks=neighbours.filter(o=>o.x>=x&&o.x<x+size&&o.y>=y&&o.y<y+size);
    if(!rocks.length)return null;
    const mesh=new T.Mesh(distantCrags(rocks,water,neighbours),material);
    mesh.name='Distant crags';
    mesh.frustumCulled=false;
    mesh.renderOrder=2;
    mountains.add(mesh);
    return mesh;
  }
  let lastX=-1000,lastZ=-1000;
  return (state,eye)=>{
    mountains.visible=!state.map&&!state.dungeon&&!state.vision;
    if(!mountains.visible)return;
    material.uniforms.centre.value.set(state.x,state.y);
    if(Math.hypot(eye.x-lastX,eye.z-lastZ)<16)return;
    lastX=eye.x;lastZ=eye.z;
    // Leave space for the next refresh and the full width of a rock
    // that projects into the visible area from the neighbouring block.
    const r=reach+32,keep=new Set();
    for(let j=Math.floor((eye.z-r)/size)*size;j<=eye.z+r;j+=size){
      const dz=Math.max(0,j-eye.z,eye.z-j-size);
      for(let i=Math.floor((eye.x-r)/size)*size;i<=eye.x+r;i+=size){
        const dx=Math.max(0,i-eye.x,eye.x-i-size);
        if(dx*dx+dz*dz>r*r)continue;
        const x=(i+3072)%3072,y=(j+3072)%3072,id=y*3072+x;
        keep.add(id);
        if(!blocks.has(id))blocks.set(id,build(x,y));
      }
    }
    for(const [id,mesh] of blocks)if(!keep.has(id)){
      if(mesh){
        mountains.remove(mesh);
        mesh.geometry.dispose();
      }
      blocks.delete(id);
    }
  };
}

function addBrush(group,params){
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
