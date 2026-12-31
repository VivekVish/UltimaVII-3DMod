import * as T from 'three';
import {mergeGeometries} from './lib/utils/BufferGeometryUtils.js';
import {arcArt,heldItem,quiverArt,sparkPieces} from './arms-art.js';
import {arcPose} from './arms.js';
import {gearModel} from './portable-gear.js';
import {freeSleeves} from './people-sleeves.js';
import {quiverAmmo,readiedQuiver} from './people-quiver.js';
import {offeredGem,etherMaterial,isEtherGem} from './ether-gem.js';
import {isleBlank} from './black-sword.js';
import {heldLens} from './museum-lens.js';
import {heldFellowshipItem} from './fellowship-items.js';
import {heldLocket} from './portable-locket.js';
import {goldLocket} from './relics.js';
import {materials} from './arch-materials.js';

const shields=new Set([543,545,572,578,609,663]);
export const isShield=shape=>shields.has(shape);
const arcs=new Set([597,598,606,647]);
// These have separate floor models. Loose shot and stingers have no hand grip.
const spare=new Set([555,557,594,595,600,604,623,624,701,771,782,994]);
const painted=s=>spare.has(s)||gearModel(s)&&!quiverAmmo(s)&&s!==703&&s!==947&&s!==948;

// Exult reports combat gear only when drawn, and any armour in the
// secondary hand can contribute defence. A carried helmet is not a
// shield. Read the actual slots in the menu, including proposed swaps.
export function companionHands(actor,preview=false){
  if(!preview&&actor.weapon==null&&actor.shield==null)return {};
  const slots=actor.outfit;
  const a=slots?slots[3]:actor.weapon,b=slots?slots[8]:actor.shield;
  const weapon=painted(a)||isShield(a)?a:0;
  const shield=isShield(b)?b:0;
  const offhand=!shield&&painted(b)?b:0;
  return {weapon,shield,offhand,ranged:arcs.has(weapon)||weapon===474};
}

function sparkProp(){
  return new T.Mesh(mergeGeometries(sparkPieces()),new T.MeshStandardMaterial({vertexColors:true,roughness:.73}));
}

export function restHand(k,body){
  return body==='farmer'?new T.Vector3(k*.402,-.104,.031):
    body==='woman'?new T.Vector3(k*.384,-.032,.035):
    body==='warrior'?new T.Vector3(k*.32,-.04,.111):new T.Vector3(k*.273,-.084,.144);
}

// Solve in the same rest space as the skinned outfit. Keep the elbows
// outside the tunic and preserve the actual distances between the bones.
function arm({k,upper,fore},body){
  const hand=restHand(k,body);
  const a=fore.position.clone(),b=hand.sub(fore.pivot);
  const l=a.length(),r=b.length();
  a.normalize();b.normalize();
  const axis=new T.Vector3(),elbow=new T.Vector3(),out=new T.Vector3();
  return target=>{
    axis.subVectors(target,upper.pivot);
    const distance=T.MathUtils.clamp(axis.length(),Math.abs(l-r)+.001,l+r-.0001);
    axis.normalize();
    target.copy(upper.pivot).addScaledVector(axis,distance);
    const along=(l*l-r*r+distance*distance)/(2*distance);
    out.set(k*.73,-1,-.16);
    out.addScaledVector(axis,-axis.dot(out)).normalize();
    elbow.copy(axis).multiplyScalar(along).addScaledVector(out,Math.sqrt(Math.max(0,l*l-along*along)));
    axis.multiplyScalar(distance).sub(elbow).normalize();
    upper.quaternion.setFromUnitVectors(a,elbow.normalize());
    fore.quaternion.setFromUnitVectors(b,axis);
    fore.quaternion.premultiply(inverse.copy(upper.quaternion).invert());
  };
}
const inverse=new T.Quaternion();

// These quest items can occupy either hand without being combat props.
// Follow the physical slots. A jump or spell keeps its own pose.
export function readiedGems(sides,body='farmer'){
  const hands=sides.map(({k,upper,fore})=>({slot:k<0?3:8,k,upper,fore}));
  function pose(actor,present,preview=false){
    for(const hand of hands){
      const {slot,k,upper,fore}=hand;
      const shape=actor?.outfit?.[slot],frame=actor?.outfitFrames?.[slot];
      const locket=goldLocket(shape,frame);
      const necklace=locket||shape===955&&frame===1;
      const parcel=shape===798||shape===799;
      if(hand.prop&&(hand.prop.userData.shape!==shape||necklace&&hand.prop.userData.frame!==frame||!necklace&&!parcel)){
        hand.prop.removeFromParent();
        hand.prop=null;
      }
      if(parcel||necklace){
        if(!hand.prop){
          const model=hand.prop=locket?heldLocket(materials()):heldFellowshipItem(shape,frame,materials());
          model.position.copy(restHand(k,body)).sub(fore.pivot);
          model.position.z+=parcel?.013:.004;
          if(parcel)model.position.x-=k*.043;
          model.rotation.set(1.36+(necklace?Math.PI/2:0),k*(locket?.1:-.16),k*.08);
          fore.add(model);
        }
        if(present){
          upper.rotation.set(-.34+.13*upper.rotation.x,0,k*(preview?-.12:.06));
          fore.rotation.set(-1.03+.11*fore.rotation.x,0,0);
        }
      }
      const lens=shape===726&&(frame===0||frame===1);
      if(hand.lens&&(!lens||hand.lens.userData.frame!==frame)){
        hand.lens.removeFromParent();
        hand.lens=null;
      }
      if(lens){
        if(!hand.lens){
          const model=hand.lens=heldLens(frame,materials());
          model.position.copy(restHand(k,body)).sub(fore.pivot);
          model.rotation.set(1.36,-k*.19,k*.08);
          fore.add(model);
        }
        if(present){
          upper.rotation.set(-.34+.13*upper.rotation.x,0,k*(preview?-.1:.07));
          fore.rotation.set(-1.03+.11*fore.rotation.x,0,0);
        }
      }
      const blank=isleBlank(shape,frame);
      if(hand.blank&&(!blank||hand.blank.userData.frame!==frame)){
        hand.blank.removeFromParent();
        hand.blank.geometry.dispose();
        hand.blank.material.dispose();
        hand.blank=null;
      }
      if(blank){
        if(!hand.blank){
          const model=hand.blank=heldItem(668,false,false,false,frame);
          model.name='Unbound blade';
          Object.assign(model.userData,{shape,frame});
          model.position.copy(restHand(k,body)).sub(fore.pivot);
          model.castShadow=model.receiveShadow=true;
          fore.add(model);
        }
        // The narrow outfit portrait starts in three-quarter view.
        // Keep both outer curls inside that frame when changing hands.
        hand.blank.rotation.set(1.49,.09*k,(preview?.132:-.15)*k);
        if(present){
          upper.rotation.set(-.29+.13*upper.rotation.x,0,k*(preview?-.132:.16));
          fore.rotation.set(-.84+.11*fore.rotation.x,0,0);
        }
      }
      if(shape!==760||!isEtherGem({shape,frame})){
        // The gem's geometry and shader are shared with other scenes.
        hand.gem?.removeFromParent();
        hand.gem=null;
        continue;
      }
      if(!hand.gem){
        const gem=hand.gem=offeredGem();
        gem.userData.shape=shape;
        gem.scale.setScalar(.079);
        gem.position.set(-k*.053,-.02,.026).add(restHand(k,body)).sub(fore.pivot);
        gem.rotation.set(2.36,-1.13*k,0,'YXZ');
        fore.add(gem);
      }
      hand.gem.material=etherMaterial(frame===13);
      if(present){
        // Turn the palm up, retaining a little of the travelling arm
        // swing. In the field hold it farther out to clear the shoulder.
        upper.rotation.set(-.28+.16*upper.rotation.x,preview?0:k*.38,k*(preview?.13:.22));
        fore.rotation.set(-1.21+.12*fore.rotation.x,1.13*k,0);
      }
    }
  }
  return {pose,dispose:()=>pose(null,false)};
}

export function companionGear(trunk,sides,child,body=child?'farmer':'archer'){
  const right=arm(sides[0],body),left=arm(sides[1],body);
  const sleeves=freeSleeves(trunk,sides,body);
  const quiver=readiedQuiver(trunk,body==='farmer'&&!child?'scout':body);
  const gems=readiedGems(sides,body);
  const grip=new T.Vector3(),other=new T.Vector3();
  let main,off,missile;
  function drop(item){
    if(!item)return;
    item.removeFromParent();
    item.geometry.dispose();
    item.material.dispose();
  }
  function fit(old,shape){
    if(!shape){drop(old);return;}
    if(old?.userData.shape===shape)return old;
    drop(old);
    const item=arcs.has(shape)?arcArt(shape,false):shape===474?sparkProp():
      heldItem(shape,false,isShield(shape));
    item.name=isShield(shape)?'Readied shield':'Readied item';
    item.userData.shape=shape;
    item.castShadow=item.receiveShadow=true;
    trunk.add(item);
    return item;
  }
  function pose(context,step,breath,down,hop=0,defense){
    const o=context?.actor,preview=context?.preview;
    const active=o?.party&&!context.finisher&&(preview||o.hp>0&&!down&&!context.casting);
    const {weapon:shape,shield,offhand}=active?companionHands(o,preview):{};
    main=fit(main,shape);
    off=fit(off,shield||offhand);
    const arc=main?.morphTargetInfluences&&!off;
    const loaded=arc&&arcPose({weapon:shape,outfit:o.outfit}).missile;
    if(missile&&(missile.parent!==main||missile.userData.shape!==loaded)){
      drop(missile);missile=null;
    }
    if(loaded&&!missile){
      missile=quiverArt(loaded,false);
      missile.name='Readied shot';
      missile.userData.shape=loaded;
      main.add(missile);
    }
    sleeves?.pose(o?.party&&o.outfit);
    quiver.fit((o?.party||context?.opening)&&o.outfit,o?.npc===1);
    if(body==='warrior'&&o?.party&&o.outfit&&!down&&!context.casting){
      for(const {upper,fore,k} of sides){
        upper.rotation.z+=k*(.13+.012*breath);
        upper.rotation.x+=.18*step*k;
        fore.rotation.x-=.21+.037*breath;
      }
    }
    gems.pose(o?.party&&o,active,preview);
    if(!main&&!off)return;
    const {wind=0,thrust=0,follow=0,flinch=0}=context.battle??{};
    const sway=.016*breath+.027*step-.08*flinch;
    const stride=step*Math.max(0,1-wind-thrust-follow);
    // Bring both grips up together. The hand solvers below still own
    // the wrists so a drawn bow or shield remains attached.
    const lift=.127*hop+sway+(defense?.sword??0),offLift=.127*hop-sway+(defense?.shield??0);
    if(main){
      const wide=shape===598||shape===647;
      if(arc){
        // Both hands share one local transform through the native action.
        const raise=Math.min(1,wind+thrust);
        const tension=loaded?(wide?1:wind):0;
        main.morphTargetInfluences[0]=tension;
        if(missile){
          missile.visible=thrust<.1;
          if(wide)missile.position.set(0,.116,-.082);
          else missile.position.set(.034,.063,.135+.269*tension);
        }
        if(wide){
          grip.set(-.136,.176+lift+.236*raise,.305+.015*raise);
          main.rotation.set(-.31+.3*raise,Math.PI+.63-.34*raise-.46*thrust,.116-.088*raise,'YXZ');
          if(preview)main.rotation.set(-.46,Math.PI+.52,.085,'YXZ');
          right(grip);
          other.set(0,.035,-.205);
        }else{
          grip.set(.115,.232+lift+.307*raise,.478+.104*raise);
          main.rotation.set(-.075,Math.PI+.4+.13*raise-.51*thrust,.58-.47*raise,'YXZ');
          if(preview){
            grip.set(.092,.16,.383);
            main.rotation.set(-.34,Math.PI+.63,.54,'YXZ');
          }
          left(grip);
          other.set(.071,.01,.152+.247*tension);
        }
        other.applyQuaternion(main.quaternion).add(grip);
        if(wide)left(other);
        else right(other);
      }else if(isShield(shape)){
        grip.set(-.324,.203+lift,.39);
        main.rotation.set(.12,Math.PI-.24,-.07,'YXZ');
      }else if(shape===474){
        grip.set(-.39-.12*wind+.182*thrust,.105+lift+.359*wind+.17*thrust,.394-.046*wind+.197*thrust);
        main.rotation.set(-.24-.64*thrust,.17,-.29-1.28*wind);
      }else if(shape===555){
        grip.set(-.323-.12*wind+.131*thrust,.149+lift+.28*wind+.08*thrust,.403-.065*wind+.14*thrust);
        main.rotation.set(.28+.66*thrust,Math.PI+.19,-.09-.55*wind,'YXZ');
      }else if(preview){
        grip.set(-.368,.056,.326);
        // Face the inset jewel towards the viewer in the outfit preview.
        main.rotation.set(.48,shape===707?0:Math.PI,shape===707?-.018:-.192,'XYZ');
      }else{
        // Lead with the hand, roll the edge into line as the torso turns,
        // then carry the cut across and down. Keep the shield clear.
        const lead=4*wind*thrust;
        const sweep=follow*(main.userData.style==='short'?.61:1);
        grip.set(-.308-.146*wind+.152*thrust+.161*sweep,
          .15+lift+.38*wind+.13*thrust+.105*lead-.057*sweep,
          .409-.105*wind+.165*thrust+.072*lead+.096*sweep+.046*stride);
        main.rotation.set(.52-.58*wind+.94*thrust-.25*lead+1.03*sweep+.07*stride,
          Math.PI,-.31+.16*wind+.04*thrust+.53*sweep,'XYZ');
      }
      if(!arc)right(grip);
      main.position.copy(grip).sub(trunk.pivot);
    }
    if(off){
      if(shield){
        other.set(.324-.047*thrust+.039*follow,.203+offLift+.078*wind,
          .39+.101*wind-.058*thrust-.054*follow-.034*stride);
        if(preview)other.set(.374,.097,.326);
        off.rotation.set(.12,Math.PI+.24-.16*wind,.07+.15*thrust,'YXZ');
      }else{
        other.set(.364,.05+offLift,.32);
        const inset=preview&&offhand===707;
        off.rotation.set(.48,inset?0:Math.PI,inset?.018:.192,'XYZ');
      }
      left(other);
      off.position.copy(other).sub(trunk.pivot);
    }
  }
  return {pose,dispose(){
    drop(missile);drop(main);drop(off);sleeves?.dispose();quiver.dispose();gems.dispose();
    main=off=missile=undefined;
  }};
}
