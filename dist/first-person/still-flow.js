import * as T from 'three';
import {bottlePort,caineDevice} from './alchemy.js';

// Only the four intermediate fill levels in the original 0133 sequence
// produce a stream. A lighted burner without a receiver still emits steam.
export function stillState(s,objects){
  if(s.map||s.dungeon||s.z>=5||Math.abs(s.x-296)>16||Math.abs(s.y-1480)>16||
      !objects.some(caineDevice))return;
  const lit=objects.some(o=>o.shape===307&&o.frame===1&&o.x===296&&o.y===1480&&o.z===0);
  const frame=objects.find(o=>o.shape===754&&bottlePort(o)===3)?.frame;
  const filling=frame>0&&frame<5;
  if(lit||filling)return {filling,frame};
}

// Two draws during mixing. Everything is local to the coil, including
// the spout two tiles east and two north. No in-game light or item is added.
export function createStillFlow(scene){
  let state,group,drops,vapor;
  function build(){
    group=new T.Group();
    group.position.set(296,0,1480);
    scene.add(group);
    drops=new T.InstancedMesh(new T.SphereGeometry(1,10,7),
      new T.MeshBasicMaterial({color:0x92ddff,toneMapped:false}),12);
    drops.frustumCulled=false;
    const points=new T.BufferGeometry();
    points.setAttribute('position',new T.BufferAttribute(new Float32Array(3*36),3));
    vapor=new T.Points(points,new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:`void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(144.*(position.y-1.2)/max(.5,-p.z),2.,105.);
      }`,
      fragmentShader:`void main(){
        vec2 uv=gl_PointCoord*2.-1.;
        float edge=max(0.,1.-dot(uv,uv));
        gl_FragColor=vec4(.73,.83,.86,edge*edge*.073);
      }`
    }));
    vapor.frustumCulled=false;
    group.add(drops,vapor);
  }
  const transform=new T.Matrix4();
  function update(time,reduced){
    if(!state){
      if(group)group.visible=false;
      return;
    }
    if(!group)build();
    group.visible=true;
    const t=reduced?0:time;
    drops.visible=state.filling;
    if(state.filling){
      for(let i=0;i<12;i++){
        const phase=(t*3.5+i*.359)%1;
        if(i===0){
          const r=.009+.014*Math.min(phase*4,1);
          transform.makeScale(r,.017+phase*.019,r).setPosition(2,.617-.195*phase*phase,-2);
        }else{
          const r=.004+.005*(1-phase);
          transform.makeScale(r,r,r).setPosition(2+.057*Math.cos(i*7),.032+.052*state.frame*phase,-2+.057*Math.sin(i*7));
        }
        drops.setMatrixAt(i,transform);
      }
      drops.instanceMatrix.needsUpdate=true;
    }
    const positions=vapor.geometry.attributes.position;
    for(let i=0;i<positions.count;i++){
      const p=(t*.73+i*.618)%1,a=i*2.4+p*1.7;
      positions.setXYZ(i,.29*Math.cos(a)+.11*p*Math.sin(t*2+p*5),1.41+.67*p,.24*Math.sin(a)+.04*p);
    }
    positions.needsUpdate=true;
  }
  return {survey(s,objects){state=stillState(s,objects);},update};
}
