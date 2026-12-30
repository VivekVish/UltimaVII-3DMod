import * as T from 'three';
import {construction} from './arch-geometry.js';
import {musicBox,weddingRing} from './arch-skara.js';

// The same objects as the table, inventory and floor. Only a close-up
// during the relevant lines of 08d8. Never award or move an actual item.
export function keepsakeCue(dialogue){
  if(!dialogue.active||dialogue.face!==144)return;
  const line=dialogue.line||'';
  if(line.includes('music of the little box'))return 'play';
  if(line.includes('takes a ring from her slender finger'))
    return line.includes('falls to the floor')?'dropped':'ring';
}

const {sin,cos,PI}=Math;

// Cut to the pair only during 08ef / 08d7 and their later exchanges.
// The actor anchors, schedules, pick boxes and party stay in Exult.
export function reunionShot(state,speaker,line=''){
  if(!speaker||![142,144].includes(speaker.npc)||state.map||state.dungeon||
      speaker.x<207||speaker.x>250||speaker.y<1560||speaker.y>1607)return;
  const embrace=/ghostly embrace|replacing Rowena['’]s ring|holds on tightly|staring into one another|haven['’]t released their embrace/i.test(line);
  if(!embrace&&!line.includes('the two slowly turn')&&!state.reunited)return;
  const other=speaker.npc===142?144:142;
  const partner=state.objects.find(o=>o.npc===other&&o.actor&&o.z===speaker.z&&
    Math.hypot(o.x-speaker.x,o.y-speaker.y)<12);
  if(!partner)return;
  const yaw=Math.atan2(state.x-speaker.x,state.y-speaker.y);
  return {partner,yaw,embrace,x:speaker.x,y:speaker.z*.5,z:speaker.y};
}

const leather=0x4f3022,edge=0x241515,welt=0x9d6a3c;
const oval=new T.SphereGeometry(.5,20,13);
// Continuous tapered fingers with the seams and compression folds worked
// into their surface. The centreline bends at the two finger joints.
function digit(b,path,r,side){
  const curve=new T.CatmullRomCurve3(path.map(([x,y,z])=>new T.Vector3(x*side,y,z)));
  const geometry=new T.BufferGeometry(),xyz=[],uv=[],index=[],color=[];
  const count=32,n=16,p=new T.Vector3(),across=new T.Vector3(),up=new T.Vector3();
  const fold=(u,c,w)=>Math.exp(-((u-c)**2)/(w*w));
  for(let i=0;i<=count;i++){
    const t=i/count,c=curve.getPointAt(t),d=curve.getTangentAt(t);
    across.set(-d.z,0,d.x).normalize();
    up.crossVectors(across,d);
    const crease=fold(t,.46,.031)+fold(t,.739,.024);
    const taper=Math.sqrt(Math.max(.0001,1-Math.max(0,(t-.858)/.142)**2));
    for(let j=0;j<n;j++){
      const a=j*PI*2/n,u=cos(a),v=sin(a);
      const radius=r*taper*(1-.16*t-.065*crease+.025*u**8);
      p.copy(c).addScaledVector(across,u*radius).addScaledVector(up,v*radius*.94);
      xyz.push(p.x,p.y,p.z);uv.push(t,j/n);
      const shade=(.67+.33*v*v)*(1-.29*crease)*(1-.34*fold(t,0,.3));
      color.push(.128*shade,.058*shade,.031*shade);
      const k=i*n+j,h=i*n+(j+1)%n;
      if(i<count)index.push(k,k+n,h,h,k+n,h+n);
    }
  }
  geometry.setIndex(index);
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute('color',new T.Float32BufferAttribute(color,3));
  geometry.userData.bakedPaint=true;
  geometry.computeVertexNormals();
  b.primitive(geometry)('linen',0x6c4b35,0,0,0,1,1,1);
}
function glove(b,side){
  const soft=b.primitive(oval);
  const pad=(x,y,z,w,h,d,pitch=0,yaw=0,c=leather)=>
    soft('linen',c,side*x,y,z,w,h,d,0,pitch,side*yaw);
  // Local +z runs from the finger tips towards the wrist. Thumb on
  // the outside with the palm turned up. The box rests across the palm.
  pad(0,-.082,.022,.385,.167,.438);
  pad(0,-.074,-.054,.373,.136,.275);
  pad(.088,-.058,.049,.213,.129,.248,.12,.24,0x543625);
  for(let i=0;i<14;i++){
    const x=i*.019-.124;
    b.beam('linen',welt,x*side,-.006-x*x*1.4,-.058+.36*x,.012,.003,.003,0,0,-.33*side);
  }
  for(let i=0;i<4;i++){
    const x=.121-.081*i,len=[.303,.335,.307,.25][i],spread=(1.35-i)*.045;
    const w=i===3?.075:.088,curve=side<0?.76:.57;
    const foot=[x,-.076,-.081],path=[[...foot]];
    for(let j=0;j<3;j++){
      const a=curve*[.16,.74,1.42][j],l=len*[.48,.29,.23][j];
      const dx=sin(spread)*l,dy=sin(a)*l,dz=-cos(a)*l;
      foot[0]+=dx;foot[1]+=dy;foot[2]+=dz;
      path.push([...foot]);
    }
    digit(b,path,w*.515,side);
  }
  const stretch=side<0?.31:.225;
  digit(b,[[.101,-.077,.114],[stretch-.035,-.025,.087],[stretch,.03,.019],
    [stretch-.021,.076,-.091]],.062,side);
  // Turned gauntlet cuff, double strap and seam studs.
  pad(0,-.113,.203,.286,.181,.308,.27);
  for(const [z,d,w,h,c] of [[.55,.58,.37,.307,0x26363c],[.32,.204,.36,.253,leather],
    [.227,.027,.368,.268,edge],[.246,.013,.371,.269,welt],[.31,.082,.38,.277,edge],
    [.356,.012,.379,.275,welt],[.404,.026,.382,.282,edge]]){
    b.cylinder('linen',c,0,-.163-(z-.32)*.34,z,w,d,h,0,1.902);
  }
  for(let i=-3;i<=3;i++){
    const a=i*.36;
    b.ball('brass',0xbf8748,.193*sin(a),-.16+.134*cos(a),.318+.049*cos(a),.018,.018,.018);
  }
}

export function buildKeepsakes(add){
  const left=new T.Group(),right=new T.Group();
  const batches=(parent,builder)=>add(parent,builder.finish());
  function pivot(b,x,y,z){
    const joint=new T.Group(),mesh=new T.Group();
    joint.position.set(x,y,z);
    mesh.position.set(-x,-y,-z);
    batches(mesh,b);
    joint.add(mesh);left.add(joint);
    return joint;
  }
  const body=construction(),lid=construction(),key=construction(),drum=construction();
  glove(body,-1);
  musicBox(body,true,{lid,key,drum});
  batches(left,body);
  const hinge=pivot(lid,0,.226,-.173),bow=pivot(key,.322,.133,0),roller=pivot(drum,0,.277,-.065);
  const palm=construction(),band=construction(),ring=new T.Group();
  glove(palm,1);
  batches(right,palm);
  weddingRing(band,true,true);
  batches(ring,band);
  ring.scale.setScalar(.30);
  ring.rotation.y=PI-.38;
  right.add(ring);
  return {left,right,hinge,bow,roller,ring};
}

export function createKeepsakes(renderer,world,add){
  const scene=new T.Scene(),lens=new T.PerspectiveCamera(40,1,.02,5);
  const sun=new T.DirectionalLight(0xffe1a9,1.48),back=new T.DirectionalLight(0x9ccfff,1.35);
  sun.position.set(1,2,1.4);back.position.set(-1,1,-1);
  scene.add(sun,back,new T.HemisphereLight(0xfff1dc,0x72605b,.77));
  scene.environmentIntensity=.45;
  let model,start,receive,serial=-1;
  const ease=(age,d)=>T.MathUtils.smoothstep(age,0,d);
  function draw(dialogue,time,aspect,reduced){
    if(!dialogue.active||dialogue.face!==144){
      if(!dialogue.active||dialogue.face>=0)start=receive=undefined;
      return;
    }
    if(dialogue.lineId!==serial){
      serial=dialogue.lineId;
      const cue=keepsakeCue(dialogue);
      if(cue==='play')start=time;
      if(cue==='ring')receive=time;
    }
    if((start==null&&receive==null)||dialogue.lookAround||aspect<1.12)return;
    if(!model){
      model=buildKeepsakes(add);
      scene.add(model.left,model.right);
      scene.environment=world.environment;
    }
    if(lens.aspect!==aspect){lens.aspect=aspect;lens.updateProjectionMatrix();}
    const {left,right,hinge,bow,roller,ring}=model;
    const age=reduced?8:time-(start??time);
    const transfer=receive==null?0:reduced?1:ease(time-receive,.68);
    const breathe=reduced?0:sin(time*1.77)*.008;
    const spread=Math.min(aspect,1.8);
    const scale=Math.min(.85,aspect/1.72);
    left.visible=start!=null&&transfer<1;
    left.scale.setScalar(scale);
    left.position.set(-.494*spread,-.322+breathe-.91*(1-ease(age,.42)+transfer),-2.31);
    left.rotation.set(.48+transfer*.18,.52,-.088);
    hinge.rotation.x=-1.98*ease(age-.12,.67);
    bow.rotation.x=age*.67;
    roller.rotation.x=-age*3.1;
    right.visible=receive!=null;
    right.scale.setScalar(scale*1.47);
    right.position.set(.481*spread,-.199-breathe-.96*(1-transfer),-2.29);
    right.rotation.set(.69,-.34,.064);
    ring.position.set(-.016,.007+.16*(1-transfer),.0);
    const clear=renderer.autoClear;
    try{
      renderer.autoClear=false;
      renderer.clearDepth();
      renderer.render(scene,lens);
    }finally{renderer.autoClear=clear;}
  }
  return {draw,reset(){serial=-1;start=receive=undefined;}};
}
