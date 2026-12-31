import * as T from 'three';
import {dressShears,ladle,ripples,scythe,skein,yarn} from './trade-tools.js';

const {sin,cos,atan2,min,max,abs,hypot,PI}=Math;
const up=new T.Vector3(0,1,0);
const vec=(x,y,z)=>new T.Vector3(x,y,z);
const ease=(x,a=0,b=1)=>T.MathUtils.smootherstep(x,a,b);

const yawTo=(a,b)=>atan2(b.x-a.x,b.z-a.z);
const offset=(p,yaw,x,y,z)=>vec(p.x+x*cos(yaw)+z*sin(yaw),p.y+y,p.z+z*cos(yaw)-x*sin(yaw));
const local=({model},x,y,z)=>offset(model.position,model.rotation.y,x,y,z);
const grip=(p,amount=1,weight=1)=>({...p,grip:amount,weight});
const press=(p,weight=1)=>({...p,press:1,weight});
const bob=({walking,time})=>walking?.018*sin(time*21):.006*sin(time*3.6);
const at=(o,p)=>hypot(o.x-p.x,o.y-p.z);
const pivot=item=>item.d>item.w?-PI/2:0;
const bobbin=(ctx,wheel)=>offset(ctx.point(wheel),pivot(wheel)-.24,.982,.884,.245);

function thread(ctx,key,a,b){
  const strand=ctx.prop(key,yarn),v=b.clone().sub(a);
  strand.position.lerpVectors(a,b,.5);
  strand.scale.set(1,max(.001,v.length()),1);
  strand.quaternion.setFromUnitVectors(up,v.normalize());
}

// Wool is lifted briefly and set back in the same spot. Grip the near
// end of the bale, not its tile origin, which can be a full arm away.
function fleece(ctx,work){
  const {o,mem,prop,point,time,stand}=ctx;
  const bale=work.bale,action=work.transfer;
  if(!bale)return;
  const held=!!bale.held;
  if(!held)mem.bundle=point(bale);
  if(mem.held!==held){
    mem.lift=mem.held==null&&!held?time-1:time;
    mem.held=held;
  }
  if(action?.step>0)mem.reach??=time;
  const base=mem.bundle??(action?.to&&point(action.to));
  if(!base||at(o,base)>2.1)return;
  const yaw=yawTo(point(o),base),edge=.34+.33*abs(sin(yaw-pivot(bale)));
  const factor=stand(base,edge+.41);
  if(mem.reach==null)return;
  const lift=bale.held?ease(time-mem.lift,0,.34):1-ease(time-mem.lift,0,.31);
  const load=prop('wool',bale);
  load.rotation.set(0,0,0);
  load.scale.setScalar(1);
  load.position.copy(base);
  load.position.y+=.41*lift;
  const touch=offset(load.position,yaw,0,.39,-edge+.12);
  const release=!held&&!action?.pickup?ease(time-mem.lift,.27,.67):0;
  const weight=factor*ease(time-mem.reach,0,.24);
  const left=offset(touch,yaw,.205,0,0).lerp(local(ctx,.17,1.063,.38),release);
  if(release)roving(ctx,left,ease(release,0,.36));
  return {left:grip(left,.5),right:grip(offset(touch,yaw,-.205,0,0),.5,1-release),
    weight,look:touch,lean:.08*(1-release)};
}

function roving(ctx,hand,size=1){
  const tuft=ctx.prop('tuft',skein);
  tuft.position.copy(hand);
  tuft.rotation.set(.24,ctx.model.rotation.y-.64,.19,'YXZ');
  tuft.scale.setScalar(size);
}

// The wheel is some distance from the chair. Draw out a real run of
// roving from the loose tuft through the pinching hand to the bobbin.
function spin(ctx,w){
  const {seat,stand,o,time,mem}=ctx;
  if(!w.wheel||!seat)return;
  const hub=bobbin(ctx,w.wheel);
  if(at(o,hub)>3.2)return;
  stand(hub,0,{seated:true});
  const a=PI*(time-mem.start)/.8,pull=(1-cos(a))*.5,k=ease(time-mem.start,0,.29);
  const left=local(ctx,.175,.896+.025*sin(a+.6),.403-.13*pull);
  const right=local(ctx,-.091,.838+.034*sin(a),.52+.094*pull);
  roving(ctx,left,.91+.07*cos(a));
  thread(ctx,'draw',left,right);
  thread(ctx,'wind',right,hub);
  return {left:grip(left,.48),right:grip(right,.8,k),look:right,seated:true,lean:.1+.06*sin(a)};
}

function spindle(ctx,work,handle,atLoom=0){
  const {prop,mem,time,model,seat}=ctx;
  const item=work.thread??mem.spindle;
  if(!item)return;
  // Wind the last length onto a spindle between the hands. The machine
  // itself can be two metres away on the far side of the chair.
  const lift=work.thread?ease(time-mem.start,.02,.57):1;
  const held=local(ctx,.04,(seat?.865:1.052)+bob(ctx),.556-.111*lift);
  if(handle)held.lerp(handle,ease(atLoom,0,.7));
  if(lift<1&&work.wheel)thread(ctx,'wind',held,bobbin(ctx,work.wheel));
  const reel=prop('spindle',item);
  reel.rotation.set(0,model.rotation.y+.13,.08,'YXZ');
  reel.scale.set(.8,.4+.4*lift,.4+.4*lift).multiplyScalar(1-ease(atLoom,.57,.86));
  reel.position.copy(held);
  reel.position.y-=.104*reel.scale.x;
  return {left:grip(offset(held,model.rotation.y,.188,0,0)),right:grip(offset(held,model.rotation.y,-.19,0,0)),
    look:held,walking:ctx.walking,seated:!!seat};
}

// The Exult loom is rotated when the footprint is longer north-south.
// Follow the travelling beater and the handwheel on the worker's end.
// The loaded model blends each 16-frame native step over 200 ms.
function loom(ctx,w){
  const {o,mem,time,point,stand}=ctx;
  if(!w.loom)return;
  const middle=point(w.loom),angle=pivot(w.loom);
  const side=(o.x-middle.x)*cos(angle)-(o.y-middle.z)*sin(angle)>0?1:-1;
  const pos=(x,y,z)=>offset(middle,angle,x*side,y,z);
  const handle=pos(1.63,1,-.857);
  if(at(o,handle)>1.44)return;
  const facing=angle-side*PI/2;
  const planted=stand(handle,.499,{yaw:facing});
  if(mem.side!==side||mem.loomId!==w.loom.id){
    mem.side=side;
    mem.loomId=w.loom.id;
    mem.arrival=time;
  }
  const k=planted*ease(time-mem.arrival,.02,.58);
  const now=w.loom.frame&15;
  if(now!==mem.frame){
    mem.advance=(now-mem.frame+16)%16===1;
    mem.frame=now;
    mem.step=time;
  }
  const phase=(now-(mem.advance?max(0,1-(time-mem.step)/.2):0))*PI/8;
  const beater=pos(1.531,1.11,.162*sin(phase)-.552);
  // Rock the feed wheel by its top rim, where it is within reach of
  // the hand opposite the moving beater.
  const turn=.718*sin(phase);
  const crank=pos(1.845,.657+.182*cos(turn),-1.219+.182*sin(turn));
  const shuttle=pos(1.043*cos(phase)*side,1.019,-.764);
  return {left:grip(side>0?beater:crank),right:grip(side>0?crank:beater),
    weight:k,look:shuttle,lean:.057-.028*sin(phase),twist:.067*cos(phase),handle};
}

function weave(ctx,w){
  const {mem}=ctx,pose=loom(ctx,w);
  if(!pose)return spindle(ctx,w);
  if(mem.spindle&&pose.weight<1){
    const other=spindle(ctx,w,pose.handle,pose.weight);
    for(const key of ['left','right'])
      pose[key]=grip(vec().lerpVectors(other[key],pose[key],ease(pose.weight,.54,1)));
    pose.weight=1;
  }else mem.spindle=null;
  return pose;
}

function liftCloth(ctx,w){
  const {mem,time,model,prop}=ctx;
  const pose=loom(ctx,w);
  if(!w.cloth||!pose)return;
  const age=time-mem.start,t=ease(age,.23,.74);
  const folded=prop('cloth',w.cloth);
  const p=pose.handle.clone().lerp(local(ctx,0,1.03,.465),t);
  p.y+=.124*sin(t*PI);
  folded.position.copy(p);
  folded.rotation.set(.09*t,model.rotation.y,0,'YXZ');
  folded.scale.set(.86,.94,.48+.25*t);
  const pinch=side=>{
    const hand=side>0?pose.left:pose.right;
    const edge=offset(p,model.rotation.y,side*.25,.062,-.026);
    return grip(vec().lerpVectors(hand,edge,ease(age,0,.225)),.54);
  };
  return {left:pinch(1),right:pinch(-1),look:p};
}

// Varying table footprints and Exult's random display tile can put the
// centre several metres from the actor. Work from the accessible edge.
function worktop(ctx,table){
  const {o,point,stand}=ctx;
  if(!table)return;
  const p=point(table);
  p.y+=table.h*.5;
  const dx=o.x-p.x,dz=o.y-p.z;
  const x=abs(dx)-table.w*.5,z=abs(dz)-table.d*.5;
  if(max(x,z)>1.38||max(x,z)<-.4)return;
  const inset=(v,size)=>Math.sign(v)*min(abs(v),max(0,size*.5-.46));
  const angle=x>=z?(dx>0?-PI/2:PI/2):dz>0?PI:0;
  p.x+=x>=z?Math.sign(dx)*(table.w*.5-.30):inset(dx,table.w);
  p.z+=x>=z?inset(dz,table.d):Math.sign(dz)*(table.d*.5-.30);
  return {p,angle,weight:stand(p,.587,{yaw:angle})};
}

function carry(ctx,item,place=0,desk){
  const {model,prop}=ctx,garment=item.shape!==851;
  const held=local(ctx,0,1.03+bob(ctx),.465);
  const yaw=model.rotation.y;
  const parcel=prop('cloth',item);
  const p=desk?held.lerp(desk.p,place):held;
  p.y+=.109*sin(PI*place);
  parcel.position.copy(p);
  parcel.rotation.set(.09*(1-place),yaw,0,'YXZ');
  parcel.scale.set(item.shape===249?.59:.86,1,garment?.43:.73);
  const near=offset(p,yaw,0,.068,-.044);
  return {left:grip(offset(near,yaw,.24,0,0),.46),right:grip(offset(near,yaw,-.24,0,0),.46),
    walking:ctx.walking,look:near};
}

function toTable(ctx,w,display){
  const {mem,time,prop,point}=ctx;
  const item=w.cloth??w.transfer;
  if(!item||![851,738,249].includes(item.shape))return;
  const table=display?w.counter:w.table;
  const desk=worktop(ctx,table);
  if(!desk)return item.held?carry(ctx,item):null;
  const placing=w.transfer&&!w.transfer.pickup&&w.transfer.step>=1;
  if(placing)mem.deposit??=time;
  const t=mem.deposit==null?(item.held?0:1):ease(time-mem.deposit,0,.43);
  const pose=carry(ctx,item,t,desk);
  if(display&&!item.held&&mem.deposit!=null){
    const age=time-mem.deposit;
    const slide=ease(age,.38,.75);
    const parcel=prop('cloth',item);
    parcel.position.lerp(point(item),slide);
    parcel.scale.lerp(vec(1,1,1),slide);
    parcel.rotation.y*=1-slide;
    pose.weight=1-ease(age,.36,.74);
  }
  return pose;
}

// Pin the fold with the right palm while the left advances the shears
// one bite at a time. The release is a second, independent transfer.
function sew(ctx,w){
  const {mem,time,prop,point,hide}=ctx;
  const desk=worktop(ctx,w.table);
  if(!desk||!w.cloth)return;
  const {p,angle,weight}=desk;
  if(mem.cuts!==w.cuts&&w.phase==='sew'){
    mem.cuts=w.cuts;
    mem.snip=time;
  }
  const age=time-mem.start,taking=w.phase==='takeClothes';
  if(taking&&w.cloth.held&&!w.shears)return carry(ctx,w.cloth);
  const snip=time-(mem.snip??time);
  const edge=max(0,min(1,((mem.cuts||0)-1+ease(snip,0,.24))/5));
  const squeeze=ease(snip,.07,.31)*(1-ease(snip,.35,.66));
  const lift=taking?ease(age,.19,.74):0,release=taking?ease(age,.79,1.23):0;
  const load=taking?1:ease(age,.02,.36);
  // The sewing counter cycles among random dye frames for the same
  // piece. Keep its original fabric until the completed garment appears.
  const garment=w.cloth.shape!==851;
  const parcel=prop('cloth',garment?w.cloth:(mem.fabric??=w.cloth));
  parcel.position.copy(p).lerp(local(ctx,-.113*(1-release),1.03,.465),lift);
  parcel.position.y+=.107*sin(PI*lift);
  parcel.rotation.set(.09*lift,angle,0,'YXZ');
  const pressDepth=garment?0:.011*squeeze;
  parcel.scale.set(w.cloth.shape===249?.69-.1*lift:.86,1-pressDepth/.15,garment?.55-.12*lift:.73);
  const right=offset(parcel.position,angle,-.16-.045*lift,garment?.092:.176-pressDepth,-.046);
  const hand=local(ctx,.206,1.008,.29);
  hand.lerp(offset(p,angle,.164-.097*edge,.215-.021*squeeze,-.301+.192*edge),load);
  const rest=offset(p,angle,.358,.044,-.153);
  hand.lerp(rest,release);
  hand.y+=.107*sin(PI*release);
  const scissors=prop('shears',dressShears);
  hide(w.shears);
  scissors.position.copy(hand);
  scissors.rotation.set(.23*(1-release),angle-.27,release*PI/2,'YXZ');
  scissors.scale.setScalar(taking?1:ease(age,0,.16));
  const opening=(taking?.02:.197*(1-squeeze))*(1-release);
  scissors.children[0].rotation.x=-opening;
  scissors.children[1].rotation.x=opening;
  const free=taking?ease(age,1.20,1.53):0;
  if(w.shears&&!w.shears.held&&free>0)
    scissors.position.lerp(point(w.shears),free);
  hand.lerp(offset(parcel.position,angle,.24,.068,-.044),free);
  return {left:grip(hand,.65+.28*squeeze),right:{...grip(right,.45*lift),press:1-lift},
    look:offset(p,angle,.06,.135,.025).lerp(parcel.position,lift),
    lean:.158*(1-lift)+.037*squeeze,twist:-.064*squeeze,weight};
}

function tailor(ctx,w){
  const {mem}=ctx;
  switch(w.phase){
  case 'wool':return fleece(ctx,w);
  case 'sit':{
    const hand=local(ctx,.17,(ctx.seat?.901:1.063)+bob(ctx),.38);
    roving(ctx,hand);
    return {left:grip(hand,.52),walking:ctx.walking,seated:!!ctx.seat,look:w.chair&&ctx.point(w.chair)};
  }
  case 'spin':return spin(ctx,w);
  case 'takeThread':
    if(w.thread)mem.spindle=w.thread;
    return spindle(ctx,w);
  case 'weave':return weave(ctx,w);
  case 'takeCloth':return liftCloth(ctx,w);
  case 'toTable':return toTable(ctx,w,false);
  case 'sew':case 'takeClothes':return sew(ctx,w);
  case 'display':return toTable(ctx,w,true);
  }
}

// The scythe uses the existing inventory model. Its shaft runs along Y
// and its curved blade extends along -X. Rotate both grips and the blade
// together, winding the shoulders before drawing the edge through a crop.
function harvest(ctx,w){
  if(w.tool?.shape!==618||!w.tool.held)return;
  const {model,mem,time,stand,point,o}=ctx;
  const target=w.crop&&point(w.crop);
  if(target&&at(o,target)<2.8)stand(target,1.135);
  const age=w.phase==='cut'?time-mem.start:0;
  const wind=ease(age,0,.31),sweep=ease(age,.31,.81),recover=ease(age,.81,1.19);
  const swing=.47-.57*wind+1.49*sweep-.92*recover;
  const dip=ease(age,.19,.47)*(1-ease(age,.735,1.08));
  const pitch=.47+.38*dip;
  const yaw=model.rotation.y;
  const shaft=offset(vec(0,0,0),yaw,-cos(swing)*cos(pitch),-sin(pitch),sin(swing)*cos(pitch));
  const edge=vec(-shaft.z,0,shaft.x).normalize();
  const tool=ctx.prop('scythe',scythe);
  tool.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(edge,shaft,edge.clone().cross(shaft)));
  tool.scale.setScalar(1.52);
  const arc=-.123*wind+.217*sweep-.094*recover;
  tool.position.copy(local(ctx,arc,.978-.156*dip+bob(ctx),.393));
  const hold=k=>grip(tool.position.clone().addScaledVector(shaft,k));
  if(target)target.y+=.38;
  return {left:hold(-.25),right:hold(.195),look:target,twist:arc*1.83,
    walking:ctx.walking,lean:.085+.104*dip};
}

function stir(ctx,w){
  if(!w.cauldron)return;
  const {time,mem,stand,point,model}=ctx;
  const centre=point(w.cauldron);
  // A two-tile pot can leave the cook waiting one tile back while
  // Exult advances the last step. Begin the approach at the outer edge.
  if(at(ctx.o,centre)>2.64)return;
  const weight=stand(centre,1.12);
  mem.dip??=time;
  const age=time-mem.dip,k=ease(age,0,.37);
  const phase=age*5.6;
  const hand=local(ctx,-.079+.138*sin(phase),1.492-.203*k+.033*cos(phase),.554+.084*cos(phase));
  const scoop=ctx.prop('ladle',ladle);
  scoop.rotation.set(-.504-.061*cos(phase),model.rotation.y,.198*sin(phase),'YXZ');
  scoop.position.copy(hand);
  scoop.scale.setScalar(ease(age,0,.22));
  // The rendered brew sits .917 above the pot base. Intersect the
  // actual tilted handle with that plane, fading out at the inner lip.
  if(w.cauldron.frame>=1&&w.cauldron.frame<=4){
    const tip=scoop.localToWorld(vec(0,-.514,0)),surface=centre.y+.917;
    if(tip.y<surface){
      const waves=ctx.prop('ripples',ripples);
      waves.position.lerpVectors(hand,tip,(hand.y-surface)/(hand.y-tip.y));
      waves.position.y+=.004;
      const room=.599-hypot(waves.position.x-centre.x,waves.position.z-centre.z);
      for(const [i,wave] of waves.children.entries()){
        const pulse=(age*1.67+.5*i)%1,radius=.026+.157*pulse;
        wave.scale.set(radius,.103,.82*radius);
        wave.rotation.y=phase*.73+i*PI;
        wave.material.opacity=.52*sin(pulse*PI)*ease(surface-tip.y,0,.049)*ease(room-radius,0,.055);
      }
    }
  }
  const rim=offset(centre,model.rotation.y,.245,1,-.674);
  centre.y+=.93;
  return {right:grip(hand),left:press(rim),weight:weight*ease(age,0,.18),
    look:centre,lean:.131,twist:.077*sin(phase)};
}

function read(ctx,w){
  if(!w.book||!ctx.seat)return;
  const book=ctx.point(w.book);
  ctx.stand(book,0,{seated:true});
  const age=ctx.time-ctx.mem.start;
  const gaze=offset(book,ctx.model.rotation.y,.17*cos(age*3),.032,.076*sin(age*2));
  return {left:press(local(ctx,.184,.719,.421)),right:grip(local(ctx,-.093,1.09,.224),.43),
    seated:true,weight:ease(age,0,.39),look:gaze,lean:.117+.015*sin(age*3)};
}

// Exult adds or consumes a bottle in one tick. Preserve the prior item
// for a pickup. A new one moves out from the apron to the actual spot.
function potion(ctx,w){
  if(!w.spot)return;
  const {point,o,mem,time,state,stand,model}=ctx;
  const {x,y,z}=w.spot;
  const bottle=state.objects.find(t=>t.shape===340&&t.x===x&&t.y===y&&t.z===z);
  const spot=point(w.spot);
  if(w.phase==='potion')mem.bottle=bottle;
  if(at(o,spot)>1.63)return;
  const weight=stand(spot,.608,{shift:.173});
  const apron=local(ctx,-.218,.739,.247);
  const age=time-mem.start;
  if(w.phase==='potion'){
    mem.prepare??=time;
    const hand=mem.bottle?spot:apron;
    hand.y+=.311;
    return {right:grip(hand,.63),weight:weight*ease(time-mem.prepare,0,.32),look:spot};
  }
  const item=bottle??mem.bottle;
  if(!item)return;
  const flask=ctx.prop('bottle',bottle??{...item,id:undefined});
  const fraction=ease(age,0,.397);
  const place=bottle?fraction:1-fraction;
  flask.position.lerpVectors(apron,spot,place);
  flask.position.y+=.181*sin(PI*place);
  flask.rotation.set(.119*(1-place),model.rotation.y,-.139*sin(PI*place),'YXZ');
  flask.scale.setScalar(ease(place,-.01,.149));
  const neck=vec(0,.311,0).applyQuaternion(flask.quaternion).add(flask.position);
  return {right:grip(neck,.86),weight:weight*(1-ease(age,.393,.528)),look:neck,lean:.107*place};
}

export function tradeMotion(ctx){
  const {o,mem,time}=ctx,w=o.work;
  if(!w)return;
  if(mem.phase!==w.phase){
    mem.start=time;
    mem.phase=w.phase;
    switch(w.phase){
    case 'wool':mem.bundle=mem.held=mem.reach=null;break;
    case 'weave':mem.loomId=mem.frame=null;break;
    case 'toTable':case 'display':mem.deposit=null;break;
    case 'sew':mem.cuts=mem.fabric=null;break;
    case 'cauldron':mem.dip=null;break;
    case 'potion':mem.prepare=mem.bottle=null;break;
    }
  }
  if(o.schedule===19)return tailor(ctx,w);
  if(o.schedule===6)return harvest(ctx,w);
  if(o.schedule===21){
    if(w.phase==='cauldron'||w.phase==='stir')return stir(ctx,w);
    if(w.phase==='potion'||w.phase==='bottle')return potion(ctx,w);
    if(w.phase==='read')return read(ctx,w);
  }
}
