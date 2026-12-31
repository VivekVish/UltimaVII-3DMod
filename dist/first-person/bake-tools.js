import * as T from 'three';
import {construction} from './arch-geometry.js';
import {materials} from './arch-materials.js';
import {addGeometry} from './architecture.js';

const {sin,cos,sqrt,exp,PI,max,min}=Math;
const mix=T.MathUtils.lerp;
function turned(profile){
  return new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),28);
}
function build(draw){
  const group=new T.Group(),b=construction();
  draw(b);
  addGeometry(group,b.finish());
  return group;
}

// Local origin is the centre of the grip. Positive Z runs from the
// baker's wrist to the lip, including when the wrist turns to pour.
export function measure(){
  const bowl=turned([[0,-.055],[.076,-.052],[.109,-.025],[.123,.042],
    [.112,.052],[.097,.04],[.088,-.004],[.062,-.03],[0,-.03]]);
  const scoop=build(b=>{
    b.primitive(bowl)('wood',0xd69d5b,0,0,.177,1,1,1);
    b.cylinder('wood',0x966234,0,0,-.011,.044,.224,.043,0,PI/2);
    b.cylinder('brass',0xd8a559,0,0,.054,.051,.018,.051,0,PI/2);
    b.ball('wood',0xb57a41,0,0,-.112,.055,.052,.058);
  });
  const load=build(b=>b.ball('iron',0xfff4d6,0,.037,0,.214,.093,.214));
  scoop.add(load);
  scoop.userData.load=load;
  return scoop;
}

export function waterCup(){
  const clay=turned([[0,-.091],[.066,-.091],[.079,-.073],[.09,.077],
    [.094,.092],[.088,.099],[.079,.094],[.068,-.064],[0,-.066]]);
  const cup=build(b=>{
    b.primitive(clay)('polished',0xfff0ce,0,0,.139,1,1,1);
    const stripe=b.primitive(turned([[.5,-.5],[.5,.5]]));
    for(const h of [-.058,.052,.064])
      stripe('polished',0x406581,0,h,.139,h>0?.182:.164,.009,h>0?.182:.164);
    b.ring('polished',0xf7ddaf,0,0,.008,.119,.154,.131,0,0,PI/2);
    stripe('brass',0xca944e,0,.09,.139,.19,.007,.19);
  });
  // Clip the level water surface to the inside of the tipped cup. The
  // forward rim sets the maximum height the remaining water can reach.
  const disk=new T.CircleGeometry(.075,32);
  const p=disk.attributes.position,rest=p.array.slice();
  const tint=[];
  for(let i=0;i<p.count;i++)tint.push(.28,.66,.87);
  disk.setAttribute('color',new T.Float32BufferAttribute(tint,3));
  const water=new T.Mesh(disk,materials().polished);
  water.frustumCulled=false;
  cup.add(water);
  cup.userData.fill=(pitch,wet)=>{
    water.visible=wet<.99;
    const slope=Math.tan(pitch),level=min(.058,.094-.077*slope)-.139*wet**5;
    for(let i=0;i<p.count;i++){
      const z=-rest[3*i+1];
      const y=level+z*slope;
      p.setXYZ(i,rest[3*i],max(-.068,y),.139+z);
    }
    p.needsUpdate=true;
    disk.computeVertexNormals();
  };
  return cup;
}

export function peel(){
  const board=build(b=>{
    b.beam('wood',0xc2894c,0,-.014,0,.64,.028,.492);
    for(const sign of [-1,1]){
      b.beam('wood',0xd39a5c,sign*.233,-.014,-.262,.176,.028,.103,0,0,-sign*.07);
      b.beam('wood',0xae723b,sign*.112,-.014,-.28,.22,.028,.11);
      b.cylinder('iron',0x4a3930,sign*.059,0,-.22,.023,.007,.023);
    }
    b.beam('wood',0xe6b274,0,-.012,.261,.634,.016,.061,0,-.119);
  });
  const handle=build(b=>{
    b.cylinder('wood',0x985e30,0,0,-.5,.045,1,.051,0,PI/2);
    b.cylinder('brass',0xdaab63,0,0,-.042,.056,.046,.056,0,PI/2);
  });
  board.add(handle);
  handle.position.set(0,-.005,-.295);
  board.userData.handle=handle;
  return board;
}

// The stream is a continuous mesh rather than a chain of beads. Increasing
// speed under gravity narrows the jet. Keep both ends attached while
// the shoulders move.
export function stream(flour){
  const group=new T.Group(),g=new T.CylinderGeometry(1,1,1,8,15,true);
  const p=g.attributes.position,rest=p.array.slice(),colors=[];
  for(let i=0;i<p.count;i++){
    const c=new T.Color(flour?0xffefd1:i%9<2?0xe5faff:0x73c5e3);
    colors.push(c.r,c.g,c.b);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  p.setUsage(T.DynamicDrawUsage);
  const jet=new T.Mesh(g,materials().polished);
  jet.frustumCulled=false;
  group.add(jet);
  const scatter=build(b=>{
    for(let i=0;i<15;i++){
      const a=i*2.4,r=.018+.061*(i%7)/6;
      b.ball('polished',flour?0xfff3d9:0x9edaf1,r*sin(a),.007+.02*sin(i)**2,r*cos(a),.009,.015,.009);
    }
  });
  group.add(scatter);
  group.userData.flow=(lip,landing,amount,age)=>{
    group.position.copy(lip);
    const fall=landing.clone().sub(lip);
    for(let i=0;i<p.count;i++){
      const f=.5-rest[3*i+1],t=(sqrt(.06+f)-sqrt(.06))/(sqrt(1.06)-sqrt(.06));
      const r=(flour?.036:.013)*amount*(1-.51*t)*(1+.12*sin(23*t-42*age));
      p.setXYZ(i,t*fall.x+r*rest[3*i],f*fall.y,t*fall.z+r*rest[3*i+2]);
    }
    p.needsUpdate=true;
    g.computeVertexNormals();
    scatter.position.copy(fall);
    scatter.scale.set(amount,amount*(1+.75*sin(51*age)),amount);
    scatter.rotation.y=age*13;
  };
  return group;
}

// A flour mound with a well, a wet ball and a folded round share one
// triangulation. Heel pressure widens the skirt and pushes a ridge ahead
// of the palms. The far edge curls back before the next push.
export function doughMesh(loose=false,ground=true){
  const group=new T.Group(),g=new T.SphereGeometry(1,36,24);
  const pos=g.attributes.position,rest=pos.array.slice();
  const color=new T.BufferAttribute(new Float32Array(pos.count*3),3);
  pos.setUsage(T.DynamicDrawUsage);
  g.setAttribute('color',color.setUsage(T.DynamicDrawUsage));
  const body=new T.Mesh(g,materials().iron);
  body.castShadow=body.receiveShadow=true;
  body.frustumCulled=false;
  group.add(body);
  const dust=!loose&&build(b=>{
    for(let i=0;i<48;i++){
      const r=.195+.125*sin(53*i)**2,a=2.4*i,s=.005+.015*cos(i)**4;
      b.rock('iron',0xfff4ce,r*sin(a),.006,r*cos(a),s,s*.6,s);
    }
  });
  if(!loose)group.add(dust);
  const shade=ground&&build(b=>b.shade(0,-.018,0,.81,.73));
  if(shade)group.add(shade);
  group.userData.shape=(heap,wet,round,flat,pressure,fold,bias,sag=0)=>{
    const width=.262-.05*round+.09*flat+.028*pressure;
    const depth=.249-.056*round+.061*flat+.049*pressure-.025*fold;
    const height=.196+.026*round-.151*flat-.064*pressure;
    const lifted=.058*fold;
    const size=max(.004,Math.cbrt(heap));
    body.scale.setScalar(size);
    if(dust)dust.scale.setScalar(size*(1-.35*round));
    if(shade)shade.scale.setScalar(size);
    for(let i=0;i<pos.count;i++){
      const x=rest[3*i],y=rest[3*i+1],z=rest[3*i+2];
      const radius=sqrt(x*x+z*z),top=max(y,0);
      const ridge=exp(-18*(z-.54)**2);
      const lump=.015*sin(9*x+7*z)*cos(5*y-3*x);
      const palm=exp(-31*(Math.abs(x)-.41)**2-8*(z-bias)**2);
      const dry=max(0,1-radius*.94)-.55*exp(-radius*radius*23);
      const ball=(1+y)*.5-.155*pressure*palm+.166*pressure*ridge+fold*.21*z;
      const h=height*mix(y<0?0:dry,ball,round)+lump*top*(1-.77*flat);
      // The centre sags between the baker's fingers once free of the
      // worktop. The ends of the sheet stay supported by the hands.
      const droop=sag*(.052*(x*x-.76)-.037*z*z);
      pos.setXYZ(i,width*x*(1+lump),max(.001,h+lifted*ridge*top)+droop,
        depth*z+.031*pressure*top-.044*fold*ridge*top);
      const moisture=wet*(.26+.74*exp(-7*radius*radius))*(1-round);
      const tint=1-.37*moisture+lump*2;
      color.setXYZ(i,tint*(1-.091*round),tint*(.94-.33*round-.18*moisture),tint*(.82-.5*round-.4*moisture));
    }
    pos.needsUpdate=color.needsUpdate=true;
    g.computeVertexNormals();
    return height*size;
  };
  if(loose)group.userData.shape(1,1,1,1,0,0,0);
  return group;
}
