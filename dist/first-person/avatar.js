// The player's root follows the same interpolated feet as the camera. Moving
// a second actor towards the engine tile would make the two drift each step.
import * as T from 'three';
import {makeHuman} from './people-humans.js';
import {companionGear,readiedGems} from './people-gear.js';
import {readiedQuiver} from './people-quiver.js';
import {createPerson} from './people.js';
import {createGesture,createStrikePose,heldItem} from './arms.js';
import {materials} from './arch-materials.js';
import {travelGear} from './avatar-outfit.js';
import {avatarHair} from './avatar-hair.js';
import {wovenMantle} from './avatar-weave.js';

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

// Keep the menu's bones and cloth separate from the travelling Avatar.
// Refit them in place so trying on a new item keeps the camera angle and
// doesn't rebuild the skinned figure or repaint the embroidered cloak.
export function createAvatarPreview(actor){
  const model=scout(actor,0);
  if(!model)return;
  const {rig,animate,dispose}=model.userData;
  const {trunk,sides}=rig;
  const cloak=mantle(trunk),gear=travelGear(rig);
  const hair=avatarHair(rig,actor.female);
  const hands=companionGear(trunk,sides,false,'farmer');
  function fitPreview(o){
    const context={preview:true,actor:{...o,party:true,hp:1}};
    // Return both arms to rest before solving the grips. A two-handed
    // pose can otherwise leave a wrist turned after removing the item.
    for(const {upper,fore} of sides)upper.rotation.y=fore.rotation.y=0;
    animate(0,false,0,0,false,context);
    gear.fit(o.outfit,o.outfitFrames);
    const pack=gear.pose(0,0);
    hair.pose(0,4,o.outfit?.[0]||0,pack);
    // Settle the cloth fully in this one frame, even after changing packs.
    cloak.pose(0,4,0,false,false,pack,0,0,!!o.outfit?.[15]);
    hands.pose(context,0,0,false);
  }
  model.userData.fitPreview=fitPreview;
  model.userData.dispose=()=>{
    hair.dispose();hands.dispose();gear.dispose();cloak.dispose();dispose();
  };
  fitPreview(actor);
  return model;
}

export function createAvatar(o,compact=true) {
  const model=scout(o,o.frame)??createPerson(o);
  const rig=model.userData.rig;
  const cloak=rig&&mantle(rig.trunk);
  const gear=rig&&travelGear(rig);
  const hair=rig&&avatarHair(rig,o.female);
  const quiver=rig&&readiedQuiver(rig.trunk);
  const gems=rig&&readiedGems(rig.sides);
  const mark=compact||!model.userData.soles?
    new T.Mesh(new T.PlaneGeometry(1.35,1.14).rotateX(-PI/2),materials().shadow):null;
  if(mark){mark.position.y=.021;model.add(mark);}
  const prev=new T.Vector3(),move={position:model.position};
  let first=true,stance=0,block=0,sway=0,bob=0;
  const held=[];
  const strikePose=createStrikePose();
  let gesture=createGesture();
  const hands=[new T.Vector3(),new T.Vector3()];
  function drop(i){
    const item=held[i];
    if(item){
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
    move.surfaces=state.jump?null:treads(foot);
    // Reuse the fitted kneel and prone shapes. The engine can go straight
    // to the prone frame on a single hit, even mid-stride or mid-swing.
    const down=!!state.recovery;
    const frame=down?(fall<.46&&state.hp<=0?12:13):actor.frame;
    const pose=frame&15;
    model.userData.animate(time,walking&&!down,0,frame,false,{actor,move,combat:state.combat&&!down,hour:state.hour,watch:0,distance:15});
    if(mark)mark.visible=!state.jump;
    if(!rig)return;
    const {trunk,sides}=rig;
    gear.fit(state.outfit,state.outfitFrames);
    quiver.fit(state.outfit);
    if(model.visible&&!down)state=strikePose(state);
    else strikePose(null);
    const ready=state.combat&&!state.jump&&!down;
    if(!ready||!model.visible||move.warp)gesture=null;
    const stroke=ready&&model.visible?(gesture??=createGesture())(state,dt,charge):null;
    const draw=stroke?.wind||0,hit=(stroke?.drive||0)*(state.heavy?1.16:1);
    const settle=stroke?.settle||0,recoil=stroke?.kick||0;
    const lift=casting?.raise||0,send=casting?.extend||0;
    stance+=((ready?1:0)-stance)*(1-exp(-dt*15));
    block+=((state.guard?1:0)-block)*(1-exp(-dt*20));
    trunk.rotation.x+=hit*.23+block*.11+.055*settle-.055*recoil-.085*lift+.115*send;
    trunk.rotation.y+=.39*hit-.35*draw+.13*settle-.16*send;
    const speed=move.travel/Math.max(dt,.001);
    const stride=sides[0].thigh.rotation.x-sides[1].thigh.rotation.x;
    sway+=(stride+.59*hit-.42*draw-sway)*(1-exp(-dt*9));
    bob+=(Math.abs(stride)+.31*hit+(state.jump?.9:0)-bob)*(1-exp(-dt*14));
    const pack=gear.pose(sway,bob);
    hair.pose(time,dt,state.outfit?.[0]||0,pack,move);
    cloak.pose(time,dt,speed,!!state.jump,pose===10||down,pack,move.warp?0:turn*1.9,sway,!!state.outfit?.[15]);
    for(const {k,upper,fore,thigh,shin} of sides) {
      // The travelling rig normally animates only X and Z. Release the
      // wrist turn on a hand swap, a jump or a new casting gesture.
      upper.rotation.y=fore.rotation.y=0;
      const right=k<0,i=right?0:1;
      const shape=ready?(right?state.weapon:state.shield):0;
      if(held[i]?.userData.shape!==shape){
        drop(i);
        const item=shape&&heldItem(shape,!!state.ranged&&!i,!!i);
        if(item){
          held[i]=item;item.userData.shape=shape;
          palm(item.position,k,fore);item.castShadow=true;
          fore.add(item);
        }
      }
      if(down){
        // Let the forearms fall out to the sides instead of holding a guard.
        upper.rotation.z+=k*.34*fall;
        fore.rotation.x-=.16*fall;
      }else if(state.jump) {
        thigh.rotation.x-=right?.78:.24;shin.rotation.x+=right?.62:1.09;
        upper.rotation.z+=k*.77;upper.rotation.x+=k*.41;
      } else {
        upper.rotation.x=upper.rotation.x*(1-stance)-.29*stance;
        upper.rotation.z+=k*(-.068+.15*stance+.18*draw);
        fore.rotation.x=fore.rotation.x*(1-stance)-.79*stance;
        if(right){
          upper.rotation.x-=.91*hit+.97*draw+.31*block-.11*recoil-.17*settle;
          upper.rotation.z+=.6*draw-.46*hit-.13*settle;
          fore.rotation.x+=.58*hit-.57*draw-.15*recoil;
          fore.rotation.z+=.47*block;
        }else {
          upper.rotation.x-=.42*block+.27*hit;
          upper.rotation.z-=.31*block;
          fore.rotation.x-=.14*block;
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
        if(held[i])held[i].rotation.set(right?1.42+(stroke?.wrist||0)*.98:1.12+.55*block,PI,right?.22-.62*hit:0,'XYZ');
      }
    }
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
