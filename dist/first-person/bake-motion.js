import * as T from 'three';
import {measure,waterCup,peel,doughMesh,stream} from './bake-tools.js';

const {sin,cos,PI,atan2,hypot,abs,min,max}=Math;
const {smootherstep:ease,lerp:mix,clamp}=T.MathUtils;
const offset=(p,yaw,x,y,z)=>new T.Vector3(p.x+x*cos(yaw)+z*sin(yaw),p.y+y,p.z+z*cos(yaw)-x*sin(yaw));
const local=({model},x,y,z)=>offset(model.position,model.rotation.y,x,y,z);
const gap=(o,p)=>hypot(o.x-p.x,o.y-p.z);
const palm=(point,grip=0,press=0,weight=1)=>({...point,grip,press,weight});
const bob=({walking,time})=>walking?.015*sin(time*21):.005*sin(time*3.6);
const aim=(a,b)=>atan2(b.x-a.x,b.z-a.z);
const orient=(a,b,k)=>a+k*atan2(sin(b-a),cos(b-a));

function scoop(ctx,hand,yaw,tilt,fill,size=1){
  const tool=ctx.prop('measure',measure);
  tool.position.copy(hand);
  tool.scale.setScalar(size);
  tool.rotation.set(tilt,yaw,0,'YXZ');
  const load=tool.userData.load;
  load.visible=fill>.01;
  load.position.set(0,0,.177+.045*(1-fill));
  load.scale.setScalar(Math.cbrt(fill));
  return tool;
}

// The right hand skims the open sack while the left holds the cuff.
function collect(ctx,w,age){
  const {model,point,o,stand}=ctx;
  const bag=point(w.bag),near=ease(2.05-gap(o,bag),0,.8);
  if(!near)return;
  const k=stand(bag,.69,{weight:near});
  const a=w.phase==='scoop'?age:0;
  const down=ease(a,0,.28),out=ease(a,.39,.748),fill=ease(a,.22,.45);
  const yaw=model.rotation.y;
  const grip=offset(bag,yaw,-.105,.65-.226*down,-.239+.096*fill);
  const ready=local(ctx,-.226,1.057+bob(ctx),.329);
  const hand=ready.clone().lerp(grip,k*(.44+.56*down)*(1-out));
  scoop(ctx,hand,yaw+.37,.27*down*(1-fill)-.08*fill,fill,k);
  const left=offset(bag,yaw,.18,.45,-.127);
  return {look:bag,weight:k,lean:.11*(1-out),right:{...palm(hand,.94),pitch:.27*down*(1-fill)-.08*fill,yaw:.37},
    left:palm(left,.58,0,(1-out)*ease(a,0,.2))};
}

// Face the nearest *free* side of the worktop. Some schedules stop a tile
// off centre. Pull the ingredients slightly in from the working edge.
function face(ctx,table,p){
  const {o,point}=ctx;
  if(!table)return aim(point(o),p);
  const mid=point(table),dx=mid.x-o.x,dz=mid.z-o.y;
  return abs(dx)-table.w/2>abs(dz)-table.d/2?Math.sign(dx)*PI/2:dz<0?PI:0;
}

function pour(ctx,tool,flour,end,t,start,stop){
  const amount=ease(t,start,start+.076)*(1-ease(t,stop-.102,stop));
  if(amount<.001)return;
  const lip=tool.localToWorld(new T.Vector3(0,flour?.047:.094,flour?.294:.223));
  if(lip.y<=end.y)return;
  const jet=ctx.prop(flour?'flour':'water',()=>stream(flour));
  jet.userData.flow(lip,end,amount,t);
}

function mixDough(ctx,w,dough,age){
  const {model,point,mem,stand,hide,prop,o,time}=ctx;
  const dest=dough.held?w.transfer?.to:dough;
  if(!dest)return;
  const site=point(dest),yaw=face(ctx,w.table,site);
  const finish=mem.batch===dough.id&&mem.laid!=null?ease(time-mem.laid,3.36,3.782):0;
  const base=offset(site,yaw,0,.003,-.138*(1-finish));
  const near=ease(2.09-gap(o,site),0,.83);
  if(!near&&!dough.held)return;
  const k=stand(site,.852,{yaw,weight:near});
  const home=local(ctx,-.226,1.196+bob(ctx),.329);
  hide(dough);
  // Begin on the ownership change, not on arrival at a guessed tile.
  // If entering mid-batch, join the work already in progress.
  if(mem.batch!==dough.id){
    mem.batch=dough.id;
    mem.laid=undefined;
  }
  if(!dough.held)mem.laid??=time-(w.phase==='knead'?[.71,1.96,3.4][dough.frame]||0:0);
  const t=dough.held?-1:time-mem.laid;
  const heap=ease(t,.081,.465),wet=ease(t,1.02,1.445);
  const round=ease(t,1.34,1.99),flat=ease(t,2.86,3.57);
  const beat=2*PI*clamp((t-1.62)/.682,0,3);
  const push=(1-cos(beat))*.5;
  const pressure=push*ease(t,1.59,1.9)*(1-.82*flat);
  const fold=max(0,-sin(beat))**2*(1-flat);
  const shift=-.079+.155*push;
  const landing=base.clone();
  if(!dough.held){
    const mass=prop('mass',doughMesh);
    mass.position.copy(base);
    mass.rotation.y=yaw;
    mass.visible=heap>0;
    const h=mass.userData.shape(heap,wet,round,flat,pressure,fold,shift/.235);
    landing.y+=.43*h;
  }

  const pose={look:landing,brace:1,walking:ctx.walking&&k<.5,lean:k*(.054+.148*pressure),twist:.06*sin(beat)};
  // The apron side of the edge is the safe staging area for both
  // transfers. Bring the hand up before extending over the worktop.
  const pocket=local(ctx,-.247,1.159,.178);
  if(t<=.345)pose.left=palm(local(ctx,.273,1.154,.173),.2,0,ease(3.6-gap(o,site),0,1.53));
  if(t<.807){
    const reach=k*(dough.held?(w.transfer?.step===1?.5+.5*ease(age,0,.245):.5):1);
    const tilt=ease(t,-.024,.237)*(1-ease(t,.401,.673));
    const away=ease(t,.445,.815);
    const grip=offset(base,yaw,-.133,.284+.168*tilt,-.218+.103*tilt);
    const hand=home.lerp(grip,reach).lerp(pocket,away);
    const tool=scoop(ctx,hand,orient(model.rotation.y+.37,yaw+.724,reach),1.204*tilt-.08,
      1-ease(t,.037,.398),1-ease(t,.653,.809));
    pour(ctx,tool,true,landing,t,.062,.457);
    pose.right={...palm(hand,.93),pitch:tool.rotation.x,yaw:tool.rotation.y-model.rotation.y};
  }

  if(t>.345&&t<1.808){
    const tilt=ease(t,.827,1.162)*(1-ease(t,1.36,1.637));
    const lift=ease(t,.366,.883)*(1-ease(t,1.458,1.80));
    const grip=offset(base,yaw,.169,.346+.136*tilt,-.165+.051*tilt);
    const hand=local(ctx,.273,1.154,.173).lerp(grip,lift);
    hand.y+=.076*sin(PI*lift);
    hand.x+=.072*sin(PI*lift)*cos(yaw);
    hand.z-=.072*sin(PI*lift)*sin(yaw);
    const cup=prop('cup',waterCup);
    cup.scale.setScalar(ease(t,.348,.526)*(1-ease(t,1.649,1.801)));
    cup.position.copy(hand);
    cup.rotation.set(tilt*1.244,yaw-.841,0,'YXZ');
    cup.userData.fill(cup.rotation.x,wet);
    pour(ctx,cup,false,landing,t,.971,1.449);
    pose.left={...palm(hand,.95),pitch:cup.rotation.x,yaw:-.841};
  }

  // Gather the wet flour with one hand. Both heels drive forward together,
  // then curled fingers bring the far edge back over the dough.
  for(const sign of [-1,1]){
    const side=sign>0?'left':'right';
    if(pose[side]||t<0)continue;
    const gather=1-ease(t,1.315,1.80);
    const lift=ease(t,3.53,3.79);
    const wide=.085+.043*flat+.073*gather+.075*lift;
    const high=.174-.053*pressure+.047*fold-.082*flat-.058*gather+.087*lift;
    const hand=offset(base,yaw,wide*sign,high+.025,shift+.025*sign*sin(beat)+.067*gather);
    const from=local(ctx,sign*.247,1.155,.17);
    const enter=sign<0?ease(t,.801,1.175):ease(t,1.80,2.07);
    from.lerp(hand,enter);
    from.y+=.145*sin(PI*enter);
    from.lerp(local(ctx,sign*.262,1.19,.288),lift);
    pose[side]=palm(from,.54*fold+.27*gather,enter*(1-.53*lift));
  }
  return pose;
}

function carryDough(ctx,item,place=0,from,sag=1){
  const {model,prop}=ctx,yaw=model.rotation.y;
  const base=local(ctx,0,1.22+bob(ctx),.541);
  if(from){
    base.lerp(from,place);
    base.y+=.103*sin(PI*place);
  }
  const dough=prop('pastry',item);
  dough.position.copy(base);
  const flex=sag*(1-place)*(.948+.05*sin(ctx.time*14));
  if(dough.userData.flex!==flex){
    dough.userData.shape?.(1,1,1,1,0,0,0,flex);
    dough.userData.flex=flex;
  }
  dough.rotation.set(0,yaw,0);
  const hold=sign=>({...palm(offset(base,yaw,sign*.258,.094,-.044),.49,.79),pitch:-.11});
  return {left:hold(1),right:hold(-1),look:base,brace:1,walking:ctx.walking};
}

// Take the soft dough by the edges. Wait for the actual inventory handoff
// before lifting, then carry it level until the oven comes within reach.
function liftDough(ctx,w,item,age){
  const {mem,time,point,prop,stand,o}=ctx;
  if(!item.held)mem.dest=point(item);
  const p=mem.dest??(w.transfer?.to&&point(w.transfer.to));
  if(!p)return item.held?carryDough(ctx,item):undefined;
  const yaw=face(ctx,w.table,p);
  const k=stand(p,.852,{yaw,weight:ease(2.45-gap(o,p),0,.96)});
  const close=item.held?1:w.transfer?.step===1?ease(age,0,.248):0;
  if(!close)return {look:p,brace:1,weight:k,left:palm(local(ctx,.262,1.19,.288),0,.47),
    right:palm(local(ctx,-.262,1.19,.288),0,.47)};
  if(item.held)mem.moved??=time;
  const lift=item.held?ease(time-mem.moved,0,.43):0;
  const pose=carryDough(ctx,item,1-lift,p);
  if(!item.held){
    for(const sign of [-1,1]){
      const hand=sign>0?pose.left:pose.right;
      const approach=local(ctx,sign*.262,1.19,.288).lerp(hand,close);
      approach.y+=.124*sin(PI*close);
      Object.assign(hand,approach);
    }
  }
  pose.weight=k;
  pose.lean=.105*(1-lift);
  // Turn an oblong sheet as it leaves the surface, never on the table.
  prop('pastry',item).rotation.y=orient(0,yaw,lift);
  return pose;
}

// Guide the blade under the load and keep both grips on its shaft. The
// long reach into a deep hearth belongs to the wood, not the actor's arms.
function paddle(ctx,w,item,age){
  const {model,mem,prop,stand,point,time,o}=ctx;
  const oven=w.phase==='unload'||w.phase==='load';
  const fetch=w.phase==='unload';
  const action=w.transfer;
  if(action?.to)mem.dest=point(action.to);
  const dest=mem.dest;
  if(!dest)return;
  const settled=fetch?!!item.held:!item.held;
  if(settled)mem.moved??=time;
  const after=settled?time-mem.moved:-1;
  const start=action?.step===1?ease(age,0,.245):settled?1:0;
  const station=oven?w.oven:w.counter;
  const yaw=oven&&station?.shape===831?PI:face(ctx,station,dest);
  const near=action?.step||settled?1:ease(3.38-gap(o,dest),0,1.82);
  // Keep the blade parallel to its landing surface. The handle has a
  // raised neck, so both gloves clear the counter and the oven sill.
  const k=stand(dest,1.68,{yaw,weight:near});
  if(fetch&&!k&&!settled)return;
  const mounting=w.phase==='load'&&!settled;
  if(mounting&&gap(o,dest)<4.65)mem.mount??=time;
  const mount=mounting?max(start,mem.mount==null?0:ease(time-mem.mount,.03,.633)):1;
  if(!mount)return carryDough(ctx,item);
  const draw=mounting?ease(mount,0,.439):fetch?max(k,start):1-ease(after,.322,.505);
  if(draw<=0)return;
  const approach=aim(model.position,dest);
  const travel=local(ctx,0,1.266+bob(ctx)-.16*(1-mount),.977);
  const dock=dest.clone();
  dock.y+=.034;
  // For insertion and withdrawal, slide the board entirely clear of
  // the food before it changes height. Even a long loaf spans .61 m.
  const edge=offset(dock,approach,0,0,-.676);
  const empty=fetch?!settled:settled;
  if(empty){
    // At a short or diagonal stop the baker may still be stepping back.
    // Keep the unloaded peel on the baker's side of the landing zone.
    const reach=hypot(dest.x-model.position.x,dest.z-model.position.z)-.676;
    travel.x=model.position.x+min(.977,reach)*sin(approach);
    travel.z=model.position.z+min(.977,reach)*cos(approach);
  }
  const slide=fetch?ease(start,.21,1):ease(after,.012,.31);
  const reach=mix(.22*k,1,start);
  let tip;
  if(fetch&&!settled){
    const lower=ease(start,-.19,.193);
    tip=travel.lerp(edge,mix(.36*k,1,lower)).lerp(dock,slide);
  }else if(!fetch&&settled){
    tip=dock.clone().lerp(edge,slide).lerp(travel,ease(after,.316,.493));
  }else{
    const amount=fetch?1-ease(after,.032,.496):reach;
    tip=travel.lerp(dock,amount);
    tip.y+=.048*sin(PI*amount);
  }
  const turn=aim(model.position,tip);
  const distance=hypot(tip.x-model.position.x,tip.z-model.position.z);
  const board=prop('paddle',peel);
  board.position.copy(tip);
  board.rotation.set(0,turn,0);
  board.scale.setScalar(draw);
  if(draw<1)board.position.lerp(local(ctx,0,1.179,.398),1-draw);
  const handle=board.userData.handle;
  const pitch=atan2(model.position.y+1.263-tip.y+.005,max(.24,distance-.295-.42));
  handle.rotation.x=pitch;
  handle.scale.z=max(.448,(distance-.549)/cos(pitch));

  if(item.held||fetch&&start>0||!fetch&&settled&&after<.41){
    const load=prop('pastry',item);
    if(mount===1&&load.userData.flex){
      load.userData.shape(1,1,1,1,0,0,0);
      load.userData.flex=0;
    }
    if(item.held){
      load.position.copy(tip);
      load.position.y+=.004;
      // Match the orientation on the shelf before letting go.
      const amount=fetch?ease(after,0,.485):1-start;
      load.rotation.set(0,orient(0,turn,amount),0);
    }else{
      load.position.copy(dest);
      const lifted=fetch?ease(start,0,.21):1-ease(after,.31,.405);
      load.position.y+=.038*lifted;
      load.rotation.set(0,0,0);
    }
  }
  const grip=(sign,z)=>{
    const hand=offset(tip,turn,.024*sign,-.005+(distance-.295-z)*Math.tan(pitch),z-distance);
    if(draw<1)hand.lerp(local(ctx,.193*sign,1.17,.285),1-draw);
    return {...palm(hand,.96),pitch,yaw:orient(model.rotation.y,turn,1)-model.rotation.y};
  };
  const left=grip(1,.576),right=grip(-1,.385);
  if(mount<1){
    const hand=carryDough(ctx,item,0,null,1-mount),load=prop('pastry',item);
    const forward=ease(mount,.14,.865);
    load.position.lerp(tip,forward);
    load.position.y+=.004*forward+.119*sin(PI*forward);
    load.position.y=max(load.position.y,tip.y+.004+.085*(1-mount));
    const guide=(sign,grip)=>{
      const edge=offset(load.position,turn,sign*.258,.09,-.044);
      return palm(edge.lerp(grip,ease(mount,sign>0?.565:.19,1)),.69,.68*(1-mount));
    };
    hand.left=guide(1,left);
    hand.right=guide(-1,right);
    return hand;
  }
  return {look:tip,brace:1,walking:ctx.walking&&k<.5,lean:.077*reach,left,right};
}

export function bakeMotion(ctx){
  const {mem,o,time}=ctx,w=o.work;
  const phase=w.phase,step=w.transfer?.step;
  if(mem.phase!==phase){
    mem.was=mem.phase;
    mem.phase=phase;
    mem.moved=mem.dest=mem.mount=undefined;
    mem.since=time;
  }
  if(mem.step!==step){mem.since=time;mem.step=step;}
  const age=time-mem.since;
  // The queue pauses briefly between kneading and collecting the
  // dough. Keep both arms ready instead of swinging through the table.
  if(phase==='search'&&w.dough?.frame===2&&!w.dough.held&&mem.batch===w.dough.id&&
    time-mem.laid<5.2&&gap(o,ctx.point(w.dough))<1.6)return liftDough(ctx,w,w.dough,0);
  if(phase==='search'&&mem.was==='display'&&age<.448){
    ctx.stand(ctx.point(o),0,{weight:0});
    return {brace:1,left:palm(local(ctx,.207,1.258,.289),.34),right:palm(local(ctx,-.207,1.258,.289),.36),
      weight:1-ease(age,.21,.448)};
  }
  if((phase==='scoop'||phase==='toFlour')&&w.bag)return collect(ctx,w,age);
  if((phase==='toTable'||phase==='knead')&&w.dough)return mixDough(ctx,w,w.dough,age);
  if(['pickup','load','unload','display'].includes(phase)){
    const item=w.transfer??(phase==='pickup'?w.dough:w.batch);
    if(item)return phase==='pickup'?liftDough(ctx,w,item,age):paddle(ctx,w,item,age);
  }
}
