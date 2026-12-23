import * as T from 'three';
import {launch,advance,position} from './flight.js';
import {insideCube} from './cube.js';
import {heldItem} from './arms-art.js';

const up=new T.Vector3(0,1,0);
const ivory=new T.Color(0xffdfaa),ember=new T.Color(0xff6417),ice=new T.Color(0x78d9ff);
const violet=new T.Color(0xc391ff),rose=new T.Color(0xff6972),gold=new T.Color(0xffb541);
const {min,max,sin,cos,PI}=Math;

function prototype(kind,item){
  const group=new T.Group();
  function part(geometry,color,y=0){
    const m=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:.52}));
    m.position.y=y;group.add(m);
    return m;
  }
  if(kind==='arrow'||kind==='bolt'||kind==='spear'){
    const length=kind==='spear'?1.19:kind==='arrow'?.86:.59;
    const r=kind==='spear'?.023:.015;
    part(new T.CylinderGeometry(r,r,length,6),0xbb8249,-length/2);
    const head=part(new T.ConeGeometry(r*2.2,.13,4),0xd4dedc,.045);
    head.scale.z=.52;
    if(kind!=='spear')for(let j=0;j<3;j++){
      const a=j*2*PI/3;
      const vane=part(new T.BoxGeometry(.008,.14,.044),j?0xf3e3be:0x8b3424,.092-length);
      vane.rotation.set(.17,a,0,'YXZ');
      vane.position.x=.028*sin(a);vane.position.z=.028*cos(a);
    }
  }else if(kind==='thrown'){
    const tool=heldItem(item);
    if(tool)group.add(tool);
  }else if(kind==='returning'){
    for(const sign of [-1,1]){
      const blade=part(new T.BoxGeometry(.055,.33,.042),item===550?0x7db8bd:0xaf743a);
      blade.position.set(sign*.099,-.08,0);
      blade.rotation.z=sign*.95;
    }
  }else{
    const magic=kind==='magic'||kind==='fire';
    const shot=part(new T.IcosahedronGeometry(kind==='ball'?.157:magic?.092:.062,1),magic?0xffe6b4:0x584d42);
    if(magic)shot.material.emissive.set(kind==='fire'?0xff4609:0x509aff).multiplyScalar(2.8);
  }
  return group;
}

function tint({kind,item,weapon}){
  if(kind==='fire'||item===554)return ember;
  if(item===560)return rose;
  if(item===527)return violet;
  if(kind==='magic'||[417,550,552,556].includes(item)||weapon===606)return ice;
  return item===558?gold:ivory;
}

// Keep a small pool of reusable meshes. The sparks and trails use the
// existing depth-tested spell particle batch, including in compact mode.
export function missiles(scene,compact){
  const live=new Map(),assets=new Map(),limit=compact?12:32;
  const axis=new T.Vector3(),tip=new T.Vector3(),dust=new T.Vector3();
  function remove(id){
    const shot=live.get(id);
    if(shot?.mesh)shot.mesh.removeFromParent();
    live.delete(id);
  }
  function meshFor(s){
    const key=s.kind==='thrown'||s.kind==='returning'?s.item:s.kind;
    if(!assets.has(key))assets.set(key,prototype(s.kind,s.item));
    const mesh=assets.get(key).clone();
    mesh.name='In flight · '+s.kind;
    scene.add(mesh);
    return mesh;
  }
  function paint(s,state,time,dot){
    const age=time-s.start,landed=s.done?time-s.arrival:-1;
    if(age>6||state.map!==s.map||landed>.26)return remove(s.id);
    if(state.wizardEye||!s.duration){
      if(s.mesh)s.mesh.visible=false;
      if(s.lane&&s.windup&&!state.wizardEye&&!s.done){
        const p=s.origin,charge=min(1,age/s.windup);
        const dx=Math.sign(s.lane.tx-p.x),dz=Math.sign(s.lane.ty-p.z);
        // Draw a low gathering flame at the actual muzzle. Glowing
        // embers travel toward it along the axis of the pending shot.
        for(let j=0;j<(compact?8:16);j++){
          const a=2.4*j+age*4,t=(j*.618+1-charge)%1;
          const r=.08+.28*t,l=t*t*2.8;
          dot(p.x+dx*l+dz*r*cos(a),p.y+r*(1+sin(a)),p.z+dz*l-dx*r*cos(a),
            j%3?ember:gold,.11+.06*charge,2.5*(1-t));
        }
        dot(p.x,p.y+.12,p.z,ember,.44+.5*charge,2.3);
        dot(p.x,p.y+.12,p.z,ivory,.12+.34*charge,3);
      }else if(s.wardable&&!state.wizardEye&&!s.done){
        const p=s.origin,charge=min(1,age/.45);
        // Converging motes show the launch point even when the caster
        // is hidden by a closer combatant. Dots remain depth tested.
        for(let i=0;i<12;i++){
          const a=i*2.4+age*6,r=(.75-.55*charge)*(.65+.35*cos(i*8));
          dot(p.x+cos(a)*r,p.y+sin(a)*r,p.z+.35*r*sin(a*3),violet,.09+.08*charge,2.4);
        }
        dot(p.x,p.y,p.z,ivory,.18+.25*charge,3);
      }
      return;
    }
    const magical=s.tint!==ivory;
    position(s,time,tip);
    const travelled=tip.distanceTo(s.origin);
    const t=min(1,travelled/s.length);
    // A small rise in the middle of the flight, zero at either end.
    const arc=(s.kind==='stone'?.52:.19)*min(1,s.length/9)*4*t*(1-t);
    tip.y+=arc;
    // Ground-level missile eggs use the foot of the wall as their
    // origin. Align the visible shaft with the slit above that tile.
    if(s.volley!=null)tip.y+=.65;
    if(landed>=0){
      if(s.mesh)s.mesh.visible=false;
      if(!s.hit&&!magical)return;
      const u=landed/.26;
      for(let j=0;j<(compact?7:15);j++){
        const a=j*2.4+s.id;
        const r=(.16+.19*(j%4))*(1-(1-u)**3);
        dot(tip.x+cos(a)*r,tip.y+r*(.46+sin(j*17))-.38*u*u,tip.z+sin(a)*r,
          j%4?s.tint:ivory,.032+.064*(1-u),(magical?4.2:2)*(1-u));
      }
      return;
    }
    axis.subVectors(s.to,s.from).normalize();
    s.mesh??=meshFor(s);
    s.mesh.visible=travelled>.018;
    s.mesh.position.copy(tip);
    s.mesh.quaternion.setFromUnitVectors(up,axis);
    if(s.kind==='returning'||s.kind==='thrown')s.mesh.rotateX(age*24);
    const n=compact?9:18;
    const span=min(travelled,magical?2.2:s.volley!=null?1.72:1.32);
    for(let j=0;j<n;j++){
      const u=j/n,k=1-u;
      dust.copy(tip).addScaledVector(axis,-span*u);
      if(magical){
        dust.y+=.063*u*cos(25*u+time*20);
        dust.x+=.071*u*sin(25*u+time*20);
      }
      dot(dust.x,dust.y,dust.z,s.tint,magical?.07+.2*k:s.volley!=null?.055+.066*k:.036+.043*k,
        (magical?3.6:j?s.volley!=null?1.4:.64:2.7)*k);
    }
  }
  return {
    launch(time,state,...args){
      const shot=launch(time,state,...args);
      shot.wardable=shot.weapon===397&&!!args[12];
      if(state.dungeon&&!shot.player&&!shot.returning&&shot.weapon===6&&shot.item===722){
        const [,,,,x,y,z,tx,ty,tz]=args;
        if(z===0&&tz===0&&(tx===x)!==(ty===y)){
          shot.volley=x===tx?(ty<y?4:0):(tx<x?2:6);
          shot.run=Math.abs(tx-x)+Math.abs(ty-y);
        }
      }
      // The Cube's moving fire can enter from behind while the player
      // is looking down at a bridge. Only mark a real native flight.
      if(shot.kind==='fire'&&!shot.player&&shot.weapon===9&&insideCube(state)){
        const [, , , ,x,y,z,tx,ty]=args;
        if(z===1&&(tx===x)!==(ty===y)){
          shot.lane={x,y,tx,ty};
          shot.windup=(args[13]||0)*.001;
        }
      }
      if(live.has(shot.id))remove(shot.id);
      if(live.size>=limit)remove(live.keys().next().value);
      shot.tint=shot.wardable?violet:tint(shot);
      live.set(shot.id,shot);
    },
    advance(time,id,...args){
      const shot=live.get(id);
      if(shot)advance(shot,time,...args);
    },
    contact(id){
      const shot=live.get(id);
      if(shot)shot.hit=true;
      return !!shot?.player&&!shot.returning;
    },
    boltSource(state){
      if(!live.size||state.locked||state.wizardEye)return;
      for(const s of live.values()){
        if(!s.wardable||s.done||s.map!==state.map)continue;
        const angle=Math.atan2(s.origin.x-state.x,state.y-s.origin.z);
        return (Math.round(angle*4/PI)+8)%8;
      }
    },
    // Warn across the width of the moving party, including while the
    // last shaft of a volley is still being drawn between engine ticks.
    arrowSource(state){
      if(!live.size||!state.dungeon||state.z!==0||state.locked||state.wizardEye)return;
      for(const s of live.values()){
        if(s.volley==null||state.map!==s.map)continue;
        const dx=state.x-s.origin.x,dy=state.y-s.origin.z;
        const side=s.volley%4?dy:dx;
        const along=s.volley===0?dy:s.volley===2?-dx:s.volley===4?-dy:dx;
        if(Math.abs(side)<=6&&along>0&&along<=(s.done?s.length:s.run))return s.volley;
      }
    },
    incomingFire(state){return this.fireThreat(state)?.source;},
    fireThreat(state,time){
      if(!live.size||state.locked||state.wizardEye||!insideCube(state))return;
      let distance=Infinity,threat;
      for(const {lane,to,done,start,windup,duration} of live.values()){
        if(!lane||done)continue;
        const {x,y,tx,ty}=lane;
        if((state.x-to.x)*(state.x-tx)>0||(state.y-to.z)*(state.y-ty)>0)continue;
        const remaining=Math.abs(state.x-to.x)+Math.abs(state.y-to.z);
        if(remaining>=distance)continue;
        distance=remaining;
        const source=x===tx?(ty<y?4:0):(tx<x?2:6);
        // Two cells per tick after leaving the launcher. A standing
        // jump clears a shot for roughly the middle half second.
        const eta=duration?remaining*.05:windup-(time-start)+Math.max(0,remaining-2)*.05;
        threat={source,jump:!!windup&&eta<=.61&&!state.jump};
      }
      return threat;
    },
    clear(){for(const id of live.keys())remove(id);},
    get active(){return live.size>0;},
    draw(state,time,dot){for(const s of live.values())paint(s,state,time,dot);}
  };
}
