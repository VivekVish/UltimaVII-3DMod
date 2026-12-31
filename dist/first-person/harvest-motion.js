import * as T from 'three';
import {cropStage,reapingGrain} from './arch-crops.js';
import {scythe} from './trade-tools.js';

const {sin,cos,max,hypot}=Math;
const {smoothstep,smootherstep}=T.MathUtils;
const vec=(...xyz)=>new T.Vector3(...xyz);
const pitch=.77,scale=1.9;

// The inventory scythe lies flat for display. Cant its crescent at the
// socket so the cutting edge skims the soil when the snath tilts down.
function mowingScythe(){
  const group=scythe(),g=group.children[0].geometry,p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const t=-p.getX(i)/.51;
    if(t>.04)p.setZ(i,p.getZ(i)+(.084*t-.32*t*t)*Math.tan(pitch));
    // Cap the butt just behind the upper hand so it clears the ribs.
    if(p.getY(i)<-.136)p.setY(i,-.136+.16*(p.getY(i)+.136));
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return group;
}

export function harvest(ctx,w){
  if(w.tool?.shape!==618||!w.tool.held)return;
  const {model,mem,time,stand,point,o,field}=ctx;
  // The farmer can repeat a stroke after a quarter-second pause. Keep
  // following through into the pause, even on the last successful cut.
  if(w.phase==='cut'&&w.crop){
    mem.stroke=mem.start;
    mem.plant=w.crop;
  }
  const age=time-(mem.stroke??-Infinity),active=age<1.43;
  const crop=w.crop??(active?mem.plant:null);
  const target=crop&&point(crop);
  if(target&&hypot(o.x-target.x,o.y-target.z)<3)stand(target,1.3);
  if(!w.crop&&w.phase==='search'&&crop)field?.finish(crop.id,time);
  const wind=smootherstep(age,0,.56),sweep=smoothstep(age,.56,1.19);
  const returnToRest=smootherstep(age,1.14,1.43);
  const turn=-wind+2*sweep-returnToRest;
  const dip=smootherstep(age,.34,.74)*(1-smootherstep(age,1,1.35));
  const yaw=model.rotation.y,angle=yaw-.79+1.13*turn-.46*max(0,turn)**2-.32*(1-wind+returnToRest);
  const lean=.43+.34*dip;
  const shaft=vec(sin(angle)*cos(lean),-sin(lean),cos(angle)*cos(lean));
  const edge=vec(-cos(angle),0,sin(angle));
  const tool=ctx.prop('scythe',mowingScythe);
  tool.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(edge,shaft,edge.clone().cross(shaft)));
  tool.scale.setScalar(scale);
  const x=(.31-.012*turn)*turn,z=.399-.121*turn*turn;
  const y=1.019+.062*turn*turn-.158*dip+(ctx.walking?.02*sin(time*21):0);
  tool.position.copy(model.position).add(vec(x*cos(yaw)+z*sin(yaw),y,z*cos(yaw)-x*sin(yaw)));
  const hold=k=>({...tool.position.clone().addScaledVector(shaft,k),grip:1,roll:-.4*turn});
  if(field&&active&&crop?.shape===423&&cropStage(423,crop.frame)!=='stubble'&&age>=.55&&age<=1.2){
    const contact=tool.localToWorld(vec(-.34,.459,-.084));
    const front=(contact.x-target.x)*cos(yaw)-(contact.z-target.z)*sin(yaw);
    field.pass(crop,target,yaw,mem.stroke,time,front);
  }
  if(target)target.y+=.24;
  return {left:hold(-.25),right:hold(.174),twist:.59*turn,look:target,
    walking:ctx.walking,lean:.052+.22*dip};
}

// Locate only the original instanced plant at this precise tile, including
// the lift. A street can be rebuilt asynchronously during the swing.
function instance(layer,p){
  for(const mesh of layer.children){
    if(!mesh.userData.grain)continue;
    const a=mesh.instanceMatrix.array;
    for(let i=0;i<mesh.count;i++){
      const j=i*16+12;
      if(a[j]===p.x&&a[j+1]===p.y&&a[j+2]===p.z){
        const matrix=new T.Matrix4();
        mesh.getMatrixAt(i,matrix);
        return {mesh,i,matrix};
      }
    }
  }
}

function replace({mesh,i},matrix){
  mesh.setMatrixAt(i,matrix);
  mesh.instanceMatrix.needsUpdate=true;
}

function swath(scene,layer,plant,centre){
  const {mesh,i,matrix}=plant;
  const {geometry,stems}=reapingGrain(mesh.userData.grain);
  geometry.applyMatrix4(matrix.clone().setPosition(0,0,0));
  const position=geometry.attributes.position;
  position.setUsage(T.DynamicDrawUsage);
  const rest=position.array.slice(),tint=new T.Color();
  mesh.getColorAt(i,tint);
  const grain=new T.Mesh(geometry,new T.MeshLambertMaterial({color:tint,side:T.DoubleSide,vertexColors:true}));
  grain.position.copy(centre);
  grain.name='Reaping wheat';
  grain.castShadow=grain.receiveShadow=true;
  grain.frustumCulled=false;
  const seeds=new T.InstancedMesh(new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({color:0xeabe6b}),stems.length*2);
  seeds.count=0;
  seeds.frustumCulled=false;
  seeds.name='Loose chaff';
  grain.add(seeds);
  scene.add(grain);
  const kernel=new T.Object3D();
  for(const [i,s] of stems.entries()){
    const j=s.start*3;
    s.x=(rest[j]+rest[j+3])/2;
    s.y=rest[j+1];
    s.z=(rest[j+2]+rest[j+5])/2;
    s.scatter=sin(i*17.4);
  }
  let stroke,pass=0,last=0,done,hidden;
  function mount(next,source){
    layer=next;
    hidden=source;
    if(source)replace(source,source.matrix.clone().setPosition(0,-500,0));
  }
  mount(layer,plant);
  function cross(yaw,start,time,front){
    if(done!=null)return;
    if(stroke!==start){stroke=start;pass++;}
    last=time;
    // Exult chooses whether to take another pass only after the attack.
    // Clear the nearer ranks first. The uncut heads bend under the blade,
    // then spring back unless Exult has confirmed the final cut.
    const depth=.39-.52*Math.exp(-.4*(pass-1));
    for(const s of stems){
      if(s.cut||s.stroke===stroke||s.x*cos(yaw)-s.z*sin(yaw)>front)continue;
      s.stroke=stroke;
      s.at=time;
      s.cut=s.x*sin(yaw)+s.z*cos(yaw)<depth;
      const a=yaw+1.12+.32*s.scatter;
      s.dx=sin(a);
      s.dz=cos(a);
    }
  }
  function finish(time){
    if(done!=null)return;
    done=time;
    for(const s of stems){
      s.cut=true;
      s.at??=time;
      s.dx??=1;
      s.dz??=0;
    }
  }
  function draw(time){
    seeds.count=0;
    const settle=done==null?0:smootherstep(time-done,3.2,4.7);
    for(const s of stems){
      if(s.at==null)continue;
      const age=max(0,time-s.at);
      const fall=smootherstep(age,0,.55+.058*s.scatter);
      const tilt=s.cut?1.50*fall:.78*smoothstep(age,0,.39)*(1-smootherstep(age,.4,.91));
      const c=cos(tilt),h=sin(tilt),dx=s.dx,dz=s.dz;
      const slide=s.cut?.42*fall:0;
      const sink=s.cut?.078*fall:0;
      for(let j=s.start;j<s.end;j++){
        const k=j*3,x=rest[k]-s.x,y=rest[k+1]-s.y,z=rest[k+2]-s.z;
        const r=x*dx+z*dz,shift=r*(c-1)+y*h+slide;
        // Dry leaves flex and settle under the weight of the heads.
        const height=s.y+(y*c-r*h)*(s.cut?1-.62*fall:1)-sink;
        position.setXYZ(j,s.x+x+dx*shift,max(.018,height)-settle*.41,s.z+z+dz*shift);
      }
      if(!s.cut||age>.68)continue;
      for(const f of [-1,1]){
        if(f>0&&s.scatter<.62)continue;
        const speed=1.13+.65*s.scatter+.21*f;
        const y=.73+age*(1.66+.43*f-4.91*age);
        if(y<.03)continue;
        kernel.position.set(s.x+age*(dx*speed+.34*f),y,s.z+age*(dz*speed-.27*f));
        kernel.rotation.set(17*age+s.scatter,8*f*age,5*s.scatter+18*age);
        kernel.scale.set(.011,.032+.009*s.scatter,.008);
        kernel.updateMatrix();
        seeds.setMatrixAt(seeds.count++,kernel.matrix);
      }
    }
    seeds.instanceMatrix.needsUpdate=true;
    position.needsUpdate=true;
    geometry.computeVertexNormals();
  }
  return {cross,finish,get finished(){return done!=null;},step(time){
    if(layer.parent!==scene){
      const next=scene.children.find(g=>g.userData.hasGrain);
      if(!next)return false;
      const source=instance(next,centre);
      if(!source)return false;
      if(source.mesh.userData.grain==='stubble'){
        finish(time);
        mount(next,null);
      }else mount(next,source);
    }
    if(done==null&&time-last>3||done!=null&&!hidden&&time-done>4.7)return false;
    // Settled ears lie still between cuts and during the wait for the
    // refreshed field. Avoid rebuilding their normals every frame.
    if(time-last<1.3||done!=null&&(time-done<1||time-done>3.2&&time-done<4.9))draw(time);
    return true;
  },dispose(){
    if(hidden&&layer.parent===scene)replace(hidden,hidden.matrix);
    grain.removeFromParent();
    seeds.dispose();
    for(const m of [grain,seeds]){m.geometry.dispose();m.material.dispose();}
  }};
}

export function harvestField(scene){
  const crops=new Map();
  let now=0;
  function drop(id){
    crops.get(id).dispose();
    crops.delete(id);
  }
  return {
    pass(crop,centre,yaw,start,time,front){
      if(!crops.has(crop.id)){
        const layer=scene.children.find(g=>g.userData.hasGrain);
        const source=layer&&instance(layer,centre);
        if(!source||source.mesh.userData.grain==='stubble')return;
        crops.set(crop.id,swath(scene,layer,source,centre.clone()));
      }
      crops.get(crop.id).cross(yaw,start,time,front);
    },
    finish(id,time){crops.get(id)?.finish(time);},
    step(time){
      now=time;
      for(const [id,patch] of crops)if(!patch.step(time))drop(id);
    },
    survey(state){
      for(const [id,patch] of crops){
        const crop=state.objects.find(o=>o.id===id&&o.shape===423);
        if(!crop)drop(id);
        else if(cropStage(423,crop.frame)==='stubble')patch.finish(now);
        else if(patch.finished)drop(id); // Exult regrew this same plant.
      }
    },
    reset(){for(const id of crops.keys())drop(id);}
  };
}
