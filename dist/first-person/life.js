import * as T from 'three';
import {seed} from './terrain.js';

const {sin,cos,PI}=Math;

let droplets;
export function millSpray(group,x,z,width){
  const n=128,g=new T.BufferGeometry(),random=seed(x*2,z);
  const coords=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage);
  const rows=Array.from({length:n},()=>[(random()-.5)*width,random(),1.4+random()*1.94,.7+random()*.88]);
  g.setAttribute('position',coords);
  droplets??=new T.PointsMaterial({color:0xd3f4ff,size:.032,transparent:true,opacity:.64,depthWrite:false});
  const spray=new T.Points(g,droplets);
  spray.frustumCulled=false;
  spray.position.set(x,0,z);
  group.add(spray);
  return t=>{
    // Follow the tangent of the rising paddles on the negative Z side.
    // A new burst leaves the water each time a board breaks the surface.
    const cycle=t*.428*24/(2*PI);
    for(let i=0;i<n;i++){
      const [dx,offset,speed,along]=rows[i];
      const elapsed=((cycle+offset*.4)%1)*.61;
      const lift=elapsed*(speed-4.905*elapsed);
      coords.setXYZ(i,dx*(1+elapsed*.39),lift+.029,-1.16-along*elapsed-offset*.3);
    }
    coords.needsUpdate=true;
  };
}

// Each rook has a tapered body, paired articulated primaries and a tail.
// A whole group shares one dynamic buffer. Flight paths are anchored to
// the world so looking away or walking into another chunk won't reset them.
function rooks(scene){
  const g=new T.BufferGeometry(),count=128;
  const coords=new T.BufferAttribute(new Float32Array(count*16*3),3).setUsage(T.DynamicDrawUsage);
  const index=[];
  for(let i=0;i<count;i++){
    const b=i*16;
    for(const k of [0,1,2,0,2,3,0,3,1,1,3,4,3,4,5,1,4,5,2,4,5])index.push(b+k);
    for(const a of [6,11])for(const k of [0,1,2,1,2,3,1,4,3])index.push(b+a+k);
  }
  g.setAttribute('position',coords);g.setIndex(index);
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide,color:0x252633}));
  mesh.name='Rooks';mesh.frustumCulled=false;scene.add(mesh);
  const groups=new Map();
  function flock(i,j){
    const k=i*16384+j;
    if(!groups.has(k)){
      if(groups.size>80)groups.clear();
      const random=seed(i+97,j-13);
      groups.set(k,{x:(i+.24+random()*.52)*54,z:(j+.24+random()*.52)*54,
        height:11+random()*6,offset:random()*PI*2,rate:(random()<.5?-1:1)*(.18+random()*.09),
        birds:Array.from({length:3+Math.floor(random()*4)},()=>({
          phase:random()*20,radius:14+random()*7,alt:random()*2.3,scale:.36+random()*.15
        }))});
    }
    return groups.get(k);
  }
  return (camera,state,t,day)=>{
    mesh.visible=!state.dungeon&&state.weather!==2&&day>.18;
    if(!mesh.visible)return;
    const cx=Math.floor(state.x/54),cz=Math.floor(state.y/54);
    let vertex=0;
    for(let i=cx-2;i<=cx+2;i++)for(let j=cz-2;j<=cz+2;j++){
      const f=flock(i,j);
      if(Math.hypot(f.x-state.x,f.z-state.y)>75)continue;
      for(const b of f.birds){
        const phase=f.offset+t*f.rate+.045*b.phase+.23*sin(t*.6+b.phase);
        const x=f.x+b.radius*cos(phase),z=f.z+b.radius*sin(phase);
        const y=f.height+b.alt+sin(t*.76+b.phase)*.38+1.32*sin(phase*2);
        if(Math.hypot(x-camera.position.x,z-camera.position.z)>50||vertex>=count*16)continue;
        const ca=cos(phase),sa=sin(phase),k=b.scale,forward=Math.sign(f.rate);
        const tip=sin(t*14+b.phase)*Math.max(0,sin(t*1.6+b.phase))*.76;
        const bank=.24+.16*sin(phase*2+b.phase);
        function point(span,h,along){
          coords.setXYZ(vertex++,x+(span*ca-along*sa*forward)*k,y+(h+span*bank)*k,z+(span*sa+along*ca*forward)*k);
        }
        point(0,.035,.49);point(-.092,0,.04);point(0,-.09,-.18);point(.092,0,.04);
        point(-.13,.045,-.55);point(.13,.045,-.55);
        for(const sign of [-1,1]){
          point(0,0,.17);point(sign*.49,.12+tip*.33,.13);point(0,0,-.21);
          point(sign*.61,.075+tip*.53,-.21);point(sign*(1-.21*tip*tip),tip,-.22);
        }
      }
    }
    g.setDrawRange(0,vertex/16*39);
  };
}

function woodsmoke(scene,renderer,compact){
  const count=compact?7:15,max=count*20;
  const g=new T.BufferGeometry(),buffer=new T.BufferAttribute(new Float32Array(max*3),3).setUsage(T.DynamicDrawUsage);
  const age=new T.BufferAttribute(new Float32Array(max),1).setUsage(T.DynamicDrawUsage);
  g.setAttribute('position',buffer);g.setAttribute('age',age);
  const uniforms={light:{value:1},screen:{value:1},range:{value:0}};
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    vertexShader:`
      attribute float age;
      varying float a,opacity;
      uniform float screen,range;
      void main(){
        a=age;
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=min(224.,screen*projectionMatrix[1][1]*(.36+age*1.76)/max(.1,-p.z));
        opacity=(1.-smoothstep(0.,1.,age))*smoothstep(0.,.12,age)*(1.-smoothstep(range*.5,range,length(p.xyz)));
      }`,
    fragmentShader:`
      uniform float light;
      varying float a,opacity;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        q+=sin(q.yx*7.+a*8.)*.075+sin(q.xy*15.-a*7.)*.037;
        float alpha=opacity*.208*(1.-smoothstep(.0,1.,length(q)));
        gl_FragColor=vec4(mix(vec3(.18,.173,.158),vec3(.56,.531,.495),a)*light,alpha);
        #include <colorspace_fragment>
      }`
  });
  const plumes=new T.Points(g,material);
  plumes.frustumCulled=false;plumes.name='Chimney smoke';scene.add(plumes);
  return (camera,state,t,day,chimneys)=>{
    plumes.visible=!state.dungeon&&!!chimneys?.length;
    if(!plumes.visible)return;
    const wind=state.weather===2?5:2.2;
    let k=0;
    for(const p of chimneys){
      if(k>=max||p.distanceTo(camera.position)>scene.fog.far)continue;
      const phase=p.x*5.5+p.z*2.3;
      for(let i=0;i<count;i++){
        const a=(i/count+t*.201+Math.abs(phase))%1,drift=wind*a*a;
        buffer.setXYZ(k,p.x+drift+.27*a*sin(phase+a*7-t),
          p.y+a*4+.07*sin(phase+i),p.z+.41*a*cos(phase+a*9-t*1.14)+drift*.26);
        age.setX(k++,a);
      }
    }
    uniforms.light.value=.18+day*.86;uniforms.range.value=scene.fog.far;
    uniforms.screen.value=renderer.domElement.height*.5;
    g.setDrawRange(0,k);buffer.needsUpdate=age.needsUpdate=true;
  };
}
export function skyLife(scene,renderer,compact){
  const birds=rooks(scene),smoke=woodsmoke(scene,renderer,compact);
  return (camera,state,time,chimneys)=>{
    const day=T.MathUtils.smoothstep(Math.sin((state.hour+state.minute/60-6)*PI/12),-.35,.1);
    birds(camera,state,time,day);smoke(camera,state,time,day,chimneys);
  };
}
