import * as T from 'three';
import {materials} from './arch-materials.js';

// All timing comes from the original Core and the actors its script
// actually creates. No game flags, timers or dialogue are advanced here.
export function ritualStage(state) {
  if(!state.locked||state.map!==0)return;
  const core=state.objects.find(o=>o.shape===990&&o.frame>0&&o.x===2216&&o.y===1514&&o.z===2);
  if(!core)return;
  // 06F8 keeps Erethian in place when he is already within eight
  // tiles. Otherwise he appears across the Core from the Avatar.
  // The brief skeleton occupies the same tile as the mage.
  const side=state.y<=core.y?-1:1;
  let caster,rank=Infinity;
  for(const o of state.objects){
    if(!o.actor||(o.shape!==154&&o.shape!==528)||o.z>0||o.npc>=0)continue;
    const dx=o.x-core.x,dy=o.y-core.y;
    if(Math.max(Math.abs(dx),Math.abs(dy))>=8)continue;
    const score=dx===0&&dy===-4*side?0:1+Math.hypot(dx,dy);
    if(score<rank){caster=o;rank=score;}
  }
  return {core,caster,side};
}

// Look down onto the four sockets under the lift-five ceiling, then
// move beside the plinth to keep the caster clear of its silhouette.
export function ritualCamera({core,caster,side=1},eye,aim,aspect=16/9){
  const x=core.x-.5,z=core.y-.5;
  if(!caster){
    eye.set(x-side*1.77,2.31,z+side*3.12);
    aim.set(x,1.68,z);
    return T.MathUtils.clamp(46/Math.min(1,aspect),46,78);
  }
  const dx=caster.x-x,dz=caster.y-z,range=Math.hypot(dx,dz);
  const ux=dx/range,uz=dz/range;
  const forward=T.MathUtils.clamp(range*.78,.56,4.3);
  const lateral=2.72;
  eye.set(caster.x-ux*forward+uz*lateral,1.66,caster.y-uz*forward-ux*lateral);
  aim.set(caster.x,caster.shape===528?.92:1.22,caster.y);
  const halfHeight=Math.max(1.46,1.04/aspect);
  return Math.min(78,T.MathUtils.radToDeg(2*Math.atan2(halfHeight,Math.hypot(forward,lateral))));
}

function buildLight(scene) {
  const root=new T.Group();
  const glow=new T.Sprite(new T.SpriteMaterial({map:materials().aura.map,
    color:0x3185ff,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
  glow.position.y=.35;
  const light=new T.PointLight(0x527dff,0,5.8);
  light.position.set(0,.53,.88);
  const count=108;
  const geom=new T.BufferGeometry();
  const points=new T.BufferAttribute(new Float32Array(count*3),3);
  geom.setAttribute('position',points);
  const motes=new T.Points(geom,new T.PointsMaterial({size:.073,depthWrite:false,transparent:true,
    color:0x96eaff,map:glow.material.map,blending:T.AdditiveBlending}));
  motes.frustumCulled=false;
  const belt=new T.Mesh(new T.TorusGeometry(.928,.012,6,64),new T.MeshBasicMaterial({
    color:0x62cfff,blending:T.AdditiveBlending,transparent:true,depthWrite:false}));
  belt.rotation.x=Math.PI/2;
  root.add(light,belt,glow,motes);
  scene.add(root);
  return {root,update(stage,t){
    const {core,caster}=stage;
    root.visible=true;
    root.position.set(core.x-.5,core.z*.5+.48,core.y-.5);
    const discharge=caster?.shape===528;
    // The installed frames darken, turn blue, then subside as the spell ends.
    const level=discharge?1:Math.max(.15,Math.sin(Math.PI*core.frame/32)**2);
    const pulse=level*(.91+.09*Math.sin(8.5*t));
    glow.position.z=1.03;
    glow.scale.setScalar(2.4+pulse*1.8);
    glow.material.opacity=.09+pulse*.38;
    light.intensity=2+18*pulse;
    belt.material.opacity=.16+.76*pulse;
    belt.position.y=.128*Math.sin(t*2.3);
    motes.material.opacity=.28+.66*pulse;
    for(let i=0;i<count;i++){
      const u=(i*.618+t*(.33+.055*(i%5)))%1,angle=i*2.4+u*3+t;
      const radius=.57+.63*u+.33*Math.sin(i*12.3);
      points.setXYZ(i,Math.cos(angle)*radius,-.25+1.18*u,Math.sin(angle)*radius);
    }
    points.needsUpdate=true;
  }};
}

export function ritualLighting(scene) {
  let rig;
  return (stage,time)=>{
    if(stage) (rig??=buildLight(scene)).update(stage,time);
    else if(rig)rig.root.visible=false;
  };
}
