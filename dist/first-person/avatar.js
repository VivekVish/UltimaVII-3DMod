// The player's root follows the same interpolated feet as the camera. Moving
// a second actor towards the engine tile would make the two drift each step.
import * as T from 'three';
import {makeHuman} from './people-humans.js';
import {companionGear,companionHands,isShield,readiedGems} from './people-gear.js';
import {readiedQuiver} from './people-quiver.js';
import {createPerson} from './people.js';
import {createGesture,createStrikePose,heldItem} from './arms.js';
import {materials} from './arch-materials.js';
import {travelGear,tailor} from './avatar-outfit.js';
import {avatarHair} from './avatar-hair.js';
import {wovenMantle} from './avatar-weave.js';
import {wearAtelier} from './atelier.js';
import {guardMotion,braceTorso} from './guard-motion.js';

const {PI,sin,cos,hypot,atan2,exp}=Math;
const {clamp,smoothstep}=T.MathUtils;

function mantleMap(){
  const canvas=document.createElement('canvas');
  canvas.width=384;canvas.height=576;
  const c=canvas.getContext('2d');
  const dye=c.createLinearGradient(0,0,0,576);
  // Shapes 721 and 989 wear a red travelling cloak. Preserve the
  // embroidered border when a pack covers the top of the cloth.
  dye.addColorStop(0,'#682025');dye.addColorStop(.42,'#98242a');dye.addColorStop(1,'#56191f');
  c.fillStyle=dye;c.fillRect(0,0,384,576);
  c.fillStyle='#523526';
  c.fillRect(0,0,12,576);c.fillRect(372,0,12,576);c.fillRect(0,550,384,26);
  c.strokeStyle='#bf9552';
  for(const i of [7,17,21]) {
    c.lineWidth=i===17?4:2;
    c.strokeRect(i,-40,384-2*i,616-i*1.6);
  }
  c.setLineDash([5,4]);c.strokeRect(27,-40,330,570);c.setLineDash([]);
  for(const x of [36,348])for(let y=92;y<523;y+=24){
    c.fillStyle=y%48===20?'#957144':'#8c713e';
    c.beginPath();c.moveTo(x,y-9);c.lineTo(x-4,y);c.lineTo(x,y+9);c.lineTo(x+4,y);c.fill();
  }
  // The lower border is a second, interwoven row of gold knots.
  for(const offset of [0,PI]){
    c.beginPath();
    for(let x=44;x<=340;x++)c.lineTo(x,503+7*sin(x*PI/18+offset));
    c.strokeStyle=offset?'#ba9254':'#876736';c.lineWidth=3;c.stroke();
  }
  // A leather yoke carries the weight at both shoulders.
  c.fillStyle='#553b2e';
  c.beginPath();c.moveTo(0,0);c.lineTo(384,0);
  c.lineTo(384,48);c.quadraticCurveTo(192,106,0,48);c.fill();
  for(const y of [35,42,50]){
    c.beginPath();c.moveTo(0,y);c.quadraticCurveTo(192,y+58,384,y);
    c.lineWidth=y===50?5:2;c.stroke();
  }
  c.setLineDash([]);
  for(const x of [49,110,192,274,335]){
    const y=22-13*((x-192)/150)**2;
    c.fillStyle='#27160e';c.beginPath();c.arc(x,y+4,7,0,2*PI);c.fill();
    c.fillStyle='#c49a5a';c.beginPath();c.arc(x,y,6,0,2*PI);c.fill();
    c.fillStyle='#ffeab5';c.beginPath();c.arc(x-1,y-2,2,0,2*PI);c.fill();
  }
  c.translate(192,226);
  c.lineCap='round';c.lineJoin='round';
  // Embroidered ankh with a shadow in the weave.
  for(const [colour,width] of [['#252421',19],['#b58c4e',13],['#dfc37e',5]]) {
    c.strokeStyle=colour;c.lineWidth=width;
    c.beginPath();c.moveTo(0,106);c.lineTo(0,-21);
    c.bezierCurveTo(-100,-120,100,-120,0,-21);
    c.moveTo(-47,-18);c.lineTo(47,-18);c.stroke();
  }
  c.strokeStyle='#b99358';c.lineWidth=2.4;
  c.beginPath();c.moveTo(0,-138);c.lineTo(86,-18);
  c.lineTo(0,146);c.lineTo(-86,-18);c.closePath();c.stroke();
  c.setLineDash([4,5]);c.scale(1.09,1.08);c.stroke();
  const image=c.getImageData(0,0,384,576);
  let seed=347;
  for(let i=0;i<image.data.length;i+=4) {
    seed=Math.imul(seed,1664525)+1013904223|0;
    const d=seed/2147483648*15+5*sin(.7854*(i+4*Math.floor(i/1536)));
    for(let j=0;j<3;j++)image.data[i+j]+=d;
  }
  c.putImageData(image,0,0);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  return map;
}

function mantle(trunk){
  const width=40,height=26;
  const g=new T.PlaneGeometry(1,1,width,height);
  const map=mantleMap();
  const cloth=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.002,side:T.DoubleSide,roughness:.87});
  wovenMantle(cloth);
  const mesh=new T.Mesh(g,cloth);
  mesh.receiveShadow=mesh.castShadow=true;mesh.frustumCulled=false;
  trunk.add(mesh);
  const {position:p,uv}=g.attributes;
  let lift=0,swing=0,lag=0,carry=null,length=1;
  return {
    pose(time,dt,speed,air,seat,pack,turn,stride,long){
      if(pack!==carry){
        carry=pack;
        // Move the embroidery below the pack without hiding the border.
        for(let i=0;i<=height;i++){
          const v=i/height;
          const at=pack?v<.48?v*.31:.1488+(v-.48)*.8512/.52:v;
          for(let j=0;j<=width;j++)uv.setY(i*(width+1)+j,1-at);
        }
        uv.needsUpdate=true;
      }
      const active=clamp(speed*.19,0,1);
      lift+=((air?.96:active)-lift)*(1-exp(-dt*6));
      length+=((seat?.63:long?1.195:1.069)-length)*(1-exp(-dt*11));
      swing+=(clamp(turn,-1,1)-swing)*(1-exp(-dt*7));
      lag+=(swing-lag)*(1-exp(-dt*4));
      for(let i=0;i<=height;i++) {
        const v=i/height,tail=v*v,free=smoothstep(v,pack?.32:.07,1);
        const collar=1-smoothstep(v,0,.103);
        const trailing=(.52*swing+.48*lag)*tail;
        const sweep=sin(time*2.37-5*v);
        for(let j=0;j<=width;j++) {
          const u=2*j/width-1;
          const fold=.014*cos(19*u+2*v)+.023*cos(11*u-v)+.007*sin(30*u-4*v);
          const flutter=sin(3.7*time-7*v+2*u)*(.012+.056*lift);
          const x=u*(.27+.039*sin(PI*v)-.09*collar+.04*free*lift)
            +free*(.016*sweep+.04*stride+flutter*.46)+.21*trailing;
          const y=.543-v*length-.059*u*u*(1-v)+.125*free*lift
            +tail*(.025*cos(3.1*u)+.013*sin(15*u)+.019*lift*stride*u+.078*u*u+.056*trailing*u);
          const z=-.257+.111*collar+.081*u*u-.062*sin(PI*v*.7)
            +fold*(.54+.44*free)*(1-collar)+free*(flutter-.306*lift+.064*u*stride)
            -.115*trailing*u;
          p.setXYZ(i*(width+1)+j,x,y,z);
        }
      }
      p.needsUpdate=true;g.computeVertexNormals();
    },
    dispose(){g.dispose();cloth.map.dispose();cloth.dispose();}
  };
}

function scout(o,frame){
  const style={type:'scout',face:o.female?'waves':'cropped',variant:3,avatar:true,
    dye:0x986339,accent:0x992328,skin:0xf8e5d8,hair:0x99704a,
    stature:o.female?.98:1,width:o.female?.96:1,jaw:1};
  return makeHuman('scout',0,frame,o,style);
}

// The mirrored scout's palm centres in the garment bind pose. Use the
// same contacts for visible gear and the lights attached to a casting hand.
function palm(point,k,fore){
  return point.set(k*.412,-.104,.031).sub(fore.pivot);
}

// Fit the scabbard to the blade rather than showing the same longsword
// over a dagger. Keep its fittings on the item's own draw/put-away cycle.
function sheath(item){
  if(!['relic','short'].includes(item.userData.style))return;
  const p=item.geometry.attributes.position;
  let tip=0,w=0,d=0;
  for(let i=0;i<p.count;i++){
    const y=p.getY(i);
    if(y<.17)continue;
    tip=Math.max(tip,y);
    w=Math.max(w,Math.abs(p.getX(i)));
    d=Math.max(d,Math.abs(p.getZ(i)));
  }
  if(tip<.31||w>.055||d>.026)return;
  w+=.01;d+=.009;
  const g=tailor(),gold=0xd4a65e,leather=0x47271b;
  const row=(h,r,l=1)=>[h,w*r,d*r,l];
  const last=tip-.052;
  g.rings(leather,0,0,[row(.097,1),row(.14,1),row(last,.84),row(tip,.48)],.68,16);
  for(const [h,r] of [[.096,1.12],[.154,1.05],[last,.92]]){
    g.rings(gold,0,0,[row(h,r,.78),row(h+.01,r,1.16),row(h+.014,r-.02)],.68,16);
  }
  g.rings(gold,0,0,[row(last+.013,.89),row(tip,.64),row(tip+.018,.11,.67)],.68,16);
  g.rings(0x75452d,0,0,[row(.162,1.08),row(.203,1.08)],.7,16);
  g.stud(gold,0,.183,d*1.09,.006);
  return g.attach(item,'Scabbard');
}

// Exult only fills the combat handles while drawn. Keep a readied weapon
// on the opposite hip and carry long weapons and shields against the pack.
function stow(item,trunk,off,pack,pairedShields) {
  const kind=item.userData.style;
  const rear=pack===801?-.428:pack===802?-.35:-.23;
  let onBack=true;
  if(kind==='crest'){
    item.position.set(pairedShields?(off?.24:-.24):0,.273,rear);
    item.rotation.set(0,0,0);
  }else if(kind==='arc'||kind==='magic'){
    const crossbow=[598,647].includes(item.userData.shape);
    item.position.set(-.121,.274,rear-(pack?.037:.09));
    item.rotation.set(crossbow?1.57:0,0,-.71,'ZXY');
  }else{
    onBack=false;
    const side=off?-1:1;
    item.position.set(.173*side,.165,.211);
    item.rotation.set(-.16,0,Math.PI+.35*side,'XYZ');
  }
  item.position.sub(trunk.pivot);
  return onBack;
}

// Keep the menu's bones and cloth separate from the travelling Avatar.
// Refit them in place so trying on a new item keeps the camera angle and
// doesn't rebuild the skinned figure or repaint the embroidered cloak.
export function createAvatarPreview(actor){
  const model=scout(actor,0);
  if(!model)return;
  const {rig,animate,dispose}=model.userData;
  const {trunk,sides}=rig;
  const fitted=wearAtelier(model,actor.female,actor.portrait);
  const cloak=fitted?.cloak??mantle(trunk),gear=fitted?.gear??travelGear(rig);
  const hair=!fitted&&avatarHair(rig,actor.female);
  const hands=companionGear(trunk,sides,false,'farmer');
  function fitPreview(o){
    const context={preview:true,actor:{...o,party:true,hp:1}};
    // Return both arms to rest before solving the grips. A two-handed
    // pose can otherwise leave a wrist turned after removing the item.
    for(const {upper,fore} of sides)upper.rotation.y=fore.rotation.y=0;
    animate(0,false,0,0,false,context);
    if(fitted)for(const {k,upper} of sides)upper.rotation.z+=k*.075;
    gear.fit(o.outfit,o.outfitFrames);
    const pack=gear.pose(0,0);
    if(hair)hair.pose(0,4,o.outfit?.[0]||0,pack);
    // Settle the cloth fully in this one frame, even after changing packs.
    cloak.pose(0,4,0,false,false,pack,0,0,!!o.outfit?.[15]);
    hands.pose(context,0,0,false);
    fitted?.grasp(o,true);
  }
  model.userData.fitPreview=fitPreview;
  model.userData.dispose=()=>{
    if(hair)hair.dispose();
    hands.dispose();gear.dispose();cloak.dispose();dispose();
  };
  fitPreview(actor);
  return model;
}

export function createAvatar(o,compact=true) {
  const model=scout(o,o.frame)??createPerson(o);
  const rig=model.userData.rig;
  const fitted=rig&&wearAtelier(model,o.female,o.portrait);
  const cloak=fitted?.cloak??(rig&&mantle(rig.trunk));
  const gear=fitted?.gear??(rig&&travelGear(rig));
  const hair=rig&&!fitted?avatarHair(rig,o.female):null;
  const quiver=rig&&readiedQuiver(rig.trunk);
  const gems=rig&&readiedGems(rig.sides);
  const mark=compact||!model.userData.soles?
    new T.Mesh(new T.PlaneGeometry(1.35,1.14).rotateX(-PI/2),materials().shadow):null;
  if(mark){mark.position.y=.021;model.add(mark);}
  const prev=new T.Vector3(),move={position:model.position},balance={};
  let first=true,stance=0,block=0,sway=0,bob=0;
  let takeoff,lead,landed=-Infinity,blocks,blocked=-Infinity;
  const held=[];
  const scabbards=[];
  const strikePose=createStrikePose();
  const defend=guardMotion();
  let gesture=createGesture();
  const hands=[new T.Vector3(),new T.Vector3()];
  function drop(i){
    const item=held[i];
    if(item){
      scabbards[i]?.geometry.dispose();
      scabbards[i]=null;
      item.removeFromParent();item.geometry.dispose();item.material.dispose();
      held[i]=null;
    }
  }
  function pose(state,foot,yaw,time,dt,treads,charge,arrival,casting=null,fall=0) {
    const actor=state.hero;
    const angle=PI-yaw;
    const dx=foot.x-prev.x,dz=foot.z-prev.z;
    const d=hypot(dx,dz);
    move.warp=first||d>3;
    move.travel=move.warp||state.jump?0:d;
    move.rise=foot.y-prev.y;
    model.position.copy(foot);prev.copy(foot);
    const walking=move.travel>.0001;
    const desired=state.combat||casting||first?angle:walking?atan2(dx,dz):arrival?PI-arrival.bearing:model.rotation.y;
    const delta=desired-model.rotation.y;
    const turn=atan2(sin(delta),cos(delta));
    model.rotation.y+=turn*(move.warp?1:1-exp(-dt*17));
    first=false;
    move.yaw=model.rotation.y;
    move.heading=desired;
    move.bearing=walking&&(state.combat||casting)?atan2(dx,dz)-move.yaw:0;
    move.surfaces=state.jump?null:treads(foot);
    // Reuse the fitted kneel and prone shapes. The engine can go straight
    // to the prone frame on a single hit, even mid-stride or mid-swing.
    const down=!!state.recovery;
    const frame=down?(fall<.46&&state.hp<=0?12:13):actor.frame;
    const pose=frame&15;
    if(model.visible&&!down)state=strikePose(state);
    else strikePose(null);
    const ready=state.combat&&!state.jump&&!down;
    if(!ready||!model.visible||move.warp)gesture=null;
    const stroke=ready&&model.visible?(gesture??=createGesture())(state,dt,charge):null;
    const draw=stroke?.wind||0,hit=stroke?.drive||0,wrist=stroke?.wrist||0;
    const settle=stroke?.settle||0,recoil=stroke?.kick||0;
    const lift=casting?.raise||0,send=casting?.extend||0;
    stance+=((ready?1:0)-stance)*(1-exp(-dt*15));
    block+=((ready&&state.guard?1:0)-block)*(1-exp(-dt*20));
    if(move.warp||down||!model.visible){
      takeoff=undefined;
      landed=blocked=-Infinity;
      stance=ready?1:0;
      block=ready&&state.guard?1:0;
    }
    if(ready&&blocks!=null&&state.blocks>blocks)blocked=time;
    blocks=state.blocks;
    const jolt=block*smoothstep(time-blocked,0,.055)*(1-smoothstep(time-blocked,.055,.26));
    // Use the leg that's already coming forward. The native leap lasts
    // 550–750 ms. Extend before touchdown, then absorb the actual landing.
    if(state.jump&&takeoff==null){
      takeoff=time;
      lead=rig&&rig.sides[1].thigh.rotation.x<rig.sides[0].thigh.rotation.x?1:-1;
    }else if(!state.jump&&takeoff!=null){
      takeoff=undefined;
      landed=time;
    }
    const age=state.jump?time-takeoff:0;
    const tuck=smoothstep(age,0,.205)*(1-smoothstep(age,.334,.653));
    const land=smoothstep(time-landed,0,.077)*(1-smoothstep(time-landed,.077,.33));
    // Drive from the rear boot first. The shoulder precedes the wrist,
    // then the hips recover while the blade is still travelling.
    const power=state.heavy?1.2:1;
    const drive=hit+.68*(hit-wrist);
    const push=drive*power-.24*recoil;
    balance.stance=stance;
    balance.twist=-.093*stance-.17*draw+.261*push-.09*send;
    balance.drop=.042*stance+.047*draw+.034*push+.028*block+.035*jolt+.102*land+.044*lift;
    balance.shift=-.054*draw+.051*push+.027*block-.024*jolt+.036*send;
    balance.advance=-.052*draw+.118*push+.037*block-.091*jolt+.061*send-.027*lift;
    const grounded=!down&&!state.jump&&pose!==10&&pose!==12&&pose!==13;
    const guarding=ready&&grounded&&model.visible&&!casting&&state.weapon&&!state.ranged;
    const defense=defend(time,move,guarding?Math.max(0,1-draw-hit-settle-recoil):0,
      isShield(state.shield)?time-blocked:Infinity);
    if(defense)balance.drop+=defense.drop;
    model.userData.animate(time,walking&&!down,0,frame,false,{actor,move,combat:state.combat&&!down,
      airborne:!!state.jump,castingSpell:!!casting,
      balance:grounded&&balance.drop>.0001?balance:null,hour:state.hour,watch:0,distance:15});
    if(mark)mark.visible=!state.jump;
    if(!rig)return;
    const {trunk,sides,head}=rig;
    gear.fit(state.outfit,state.outfitFrames);
    quiver.fit(state.outfit);
    const lean=.049*stance+.156*push-.072*draw+.096*block-.14*jolt+.065*settle
      -.091*lift+.153*send+.118*tuck+.179*land;
    const twist=-.157*stance+.55*drive*power-.394*draw+.285*settle-.19*send+.11*lift;
    trunk.rotation.x+=lean;
    trunk.rotation.y+=twist;
    trunk.rotation.z+=.098*draw-.059*hit-.089*settle-.047*block+.065*send;
    head.rotation.x-=.69*lean;
    head.rotation.y-=.82*twist;
    if(defense)braceTorso(defense,trunk,head);
    const speed=move.travel/Math.max(dt,.001);
    const stride=sides[0].thigh.rotation.x-sides[1].thigh.rotation.x;
    sway+=(stride+.59*hit-.42*draw-sway)*(1-exp(-dt*9));
    bob+=(Math.abs(stride)+.31*hit+(state.jump?.9:0)-bob)*(1-exp(-dt*14));
    const pack=gear.pose(sway,bob);
    hair?.pose(time,dt,state.outfit?.[0]||0,pack,move);
    const worn=fitted&&state.outfit?companionHands(state,true):null;
    const handsReady=ready||!down&&!state.combat&&!!worn;
    const main=ready?state.weapon:worn?.weapon;
    const other=ready?state.shield||worn?.offhand:worn?.shield||worn?.offhand;
    const pairedShields=isShield(main)&&isShield(other);
    let pinned=pack;
    // Close both fists for an unarmed strike.
    fitted?.grasp(ready?{weapon:true,shield:other||!main,ranged:state.ranged}:{});
    const carry=stance*(1-.27*(1-Math.max(draw,hit,block)));
    for(const {k,upper,fore,thigh,shin,foot:boot} of sides) {
      // The travelling rig normally animates only X and Z. Release the
      // wrist turn on a hand swap, a jump or a new casting gesture.
      upper.rotation.y=fore.rotation.y=0;
      const right=k<0,i=right?0:1;
      const shape=handsReady?(right?main:other):0;
      const shield=isShield(shape);
      if(held[i]?.userData.shape!==shape){
        drop(i);
        const item=shape&&heldItem(shape,right&&!!(ready?state.ranged:worn?.ranged),shield);
        if(item){
          held[i]=item;item.userData.shape=shape;
          item.castShadow=true;
        }
      }
      const item=held[i];
      const jab=!item||item.userData.style==='short'||item.userData.style==='magic';
      if(item){
        const parent=ready?fore:trunk;
        if(item.parent!==parent){
          parent.add(item);
          if(!ready&&!scabbards[i])scabbards[i]=sheath(item);
          if(scabbards[i])scabbards[i].visible=!ready;
        }
        if(ready)palm(item.position,k,fore);
        else if(stow(item,trunk,i,pack&&state.outfit[1],pairedShields))pinned=true;
      }
      if(down){
        // Let the forearms fall out to the sides instead of holding a guard.
        upper.rotation.z+=k*.34*fall;
        fore.rotation.x-=.16*fall;
      }else if(state.jump) {
        const front=k===lead;
        thigh.rotation.x-=(front?1.05:.29)*tuck;
        shin.rotation.x+=(front?1.19:1.21)*tuck;
        boot.rotation.x+=(front?.19:-.36)*tuck;
        upper.rotation.z+=k*.62*tuck;
        upper.rotation.x+=(front?.43:-.68)*tuck;
        fore.rotation.x-=.39*tuck;
      } else {
        // Keep a fraction of the arm swing in a moving guard.
        upper.rotation.x=upper.rotation.x*(1-carry)-.31*stance-.25*land;
        upper.rotation.z+=k*((fitted?.075:-.068)+.106*stance+.31*land);
        fore.rotation.x=fore.rotation.x*(1-carry)-.796*stance;
        if(right){
          upper.rotation.x-=1.17*hit+(jab?.26:.97)*draw+.31*block-.12*recoil-.23*settle;
          upper.rotation.z+=(jab?.13:.23)*hit-(jab?.13:.48)*draw+(jab?.04:.32)*settle;
          upper.rotation.y=-.09*hit-.12*draw+.24*settle;
          fore.rotation.x+=.63*wrist-.55*draw-.12*recoil-.14*settle;
          fore.rotation.z+=.37*block+.097*hit;
        }else {
          upper.rotation.x-=.46*block+.24*draw-.18*hit-.22*jolt;
          upper.rotation.z+=.117*hit-.299*block;
          fore.rotation.x-=.18*block+.178*hit+.13*jolt;
        }
        if(defense&&item){
          // Keep the weapon socket fixed to the palm. Counter-rotate the
          // shield as the elbow rises so its face still covers the head.
          const raise=right?defense.sword:shield?defense.shield:0;
          upper.rotation.x-=1.5*raise;
          fore.rotation.x-=.32*raise;
        }
        if(lift>0) {
          // Gather at the chest, turn the shoulders and reach out. The
          // palms remain attached to the animated forearm bones.
          const point=send*(right?.55:1);
          upper.rotation.x+=(-.69-upper.rotation.x)*lift-.82*point;
          upper.rotation.z+=k*(.51*lift-.35*point);
          fore.rotation.x+=(-1.64-fore.rotation.x)*lift+1.32*point;
          fore.rotation.z-=k*.27*lift;
        }
        if(ready&&item){
          const cut=jab?.087:.34;
          const angle=1.42+1.41*wrist+cut*settle-.16*recoil+.106*draw;
          item.rotation.set(right?angle:shield?1.12+.55*block-.164*jolt+1.24*(defense?.shield??0):1.42,
            PI,right?.22-(state.heavy?.842:.734)*hit+cut*settle:0,'XYZ');
        }
      }
    }
    cloak.pose(time,dt,speed,!!state.jump,pose===10||down,pinned,move.warp?0:turn*1.9,sway,!!state.outfit?.[15]);
    gems.pose(state,!state.jump&&!down&&!lift);
  }
  function palms(){
    if(!rig||!model.visible)return null;
    for(const {k,fore} of rig.sides)
      fore.localToWorld(palm(hands[k<0?0:1],k,fore));
    return hands;
  }
  return {model,pose,palms,id:o.id,shape:o.shape,dispose(){
    drop(0);drop(1);hair?.dispose();gear?.dispose();quiver?.dispose();gems?.dispose();cloak?.dispose();mark?.geometry.dispose();model.userData.dispose();
    model.removeFromParent();
  }};
}
