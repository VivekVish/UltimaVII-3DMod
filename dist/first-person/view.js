import * as T from 'three';
import {buildArchitecture,streamArchitecture,addGeometry} from './architecture.js';
import {lilyPads,intactMirror} from './arch-layout.js';
import {showcasePlacements} from './arch-town.js';
import {memorialKnight} from './arch-statuary.js';
import {buildFerryman} from './ferryman.js';
import {createDoors} from './door-view.js';
import {mechanism,storePanels} from './store-panels.js';
import {drawbridges,bridgePart} from './drawbridge.js';
import {shrineFigure,shrineView,truthShutter,dragonSpeaker,castleMirror,mirrorView,castleMage,isContact,
  forgeStandIn,forgeCaster,exchangeFloor,exchangeRug,exchangeCrystal} from './fire-isle.js';
import {lifeTree,lifeBase,ritualStone,stoneHeart,heartRest} from './castambre.js';
import {workshopHands} from './workshop-hands.js';
import {createWorkshop,workshopPart,waterContact} from './workshop.js';
import {cageStation,hammerStroke} from './trent.js';
import {hearthFire} from './arch-hearth.js';
import {bakeryBoxes} from './arch-bakery.js';
import {shipMotion,hullCenter,onDeck,nearbySail,altitude,mistyFerry,ferryMotion,ferrySeat} from './voyage.js';
import {isShipPart,plankGrade,plankFooting} from './arch-ships.js';
import {gateAspect,gateWidth,gateHeight} from './black-gate-size.js';
import {stablePlacement} from './stable-layout.js';
import {harpiePlinth,shrineHarpieRest,dragonPatches,dragonRemains,blankBody} from './arch-remains.js';
import {bettingMarker,honorFlag} from './relics.js';
import {vaultedRing} from './arch-offerings.js';
import {hoardOffset} from './arch-treasure.js';
import {dragonLoot,hoardFooting} from './dragon-loot.js';
import {lockFeedback} from './lock-feedback.js';
import {meteorBounds} from './arch-caddellite.js';
import {curtainBoxes} from './curtain.js';
import {storedWorkshopProp,workshopVictim} from './arch-workshop.js';
import {prepareSigns,coveredKey} from './signs.js';
import {gateOccluders,paintingBox,touchPanel,preferItem,switchBox,throneSeat,partedDrape,greetingAnimal,greetingWeight,talkMargin,lightPatch,companionHit,atWheel} from './interaction.js';
import {createPlacement} from './placement.js';
import {ritualStage,ritualLighting,ritualCamera} from './core-ritual.js';
import {coreBeams} from './core-beams.js';
import {ritualStandIn} from './infinity.js';
import {materials,updateCloth,uploadArchitecture,architecturePrograms} from './arch-materials.js';
import {cubeCrossings} from './cube-crossings.js';
import {cubeGenerator,cubeQuarter} from './arch-cube.js';
import {cubeSpan} from './cube-spans.js';
import {gamePiece,gameTable,wagerGold} from './den-games.js';
import {tableGoldBounds} from './arch-den-gold.js';
import {denMotion} from './den-motion.js';
import {drapeActor} from './arch-tapestries.js';
import {createPerson} from './people.js';
import {monsterDistance} from './people-monsters.js';
import {modelAppearance} from './cast-player.js';
import {hydraPortrait} from './people-hydra.js';
import {visionFrame,visionActor} from './vision.js';
import {hourglassVision,remoteCounsel} from './hourglass-vision.js';
import {createGemVoice,gemPortrait} from './ether-voice.js';
import {createBondVoice,bondPortrait} from './bond-voice.js';
import {westernStudyBox} from './arch-western-study.js';
import {tableSetting} from './provisions.js';
import {timeBarrier} from './arch-shrine.js';
import {createChase,arrivalBearing,applyCameraCutaway} from './chase.js';
import {WorldCamera,isometricView} from './isometric.js';
import {drawCompanions,fadeScenery,updateSceneryFade} from './scenery-fade.js';
import {shakeLens} from './earthquake.js';
import {nearMirror,visibleMirrors,reflectMirrors} from './mirrors.js';
import {createAvatar} from './avatar.js';
import {matchesAvatar,poseCaptain} from './avatar-travel.js';
import {createArms} from './arms.js';
import {aimHeight,closeOpponent,focusOpponent,pickOpponent,strikeX,strikeY} from './fight.js';
import {isProne,keepFallenPoses} from './people-stance.js';
import {battlePose,meleeStep} from './people-combat.js';
import {findSeat,idleAngle,playerSeat,trackSteps,playerStride,strideRemaining,advanceTravel} from './people-gait.js';
import {isBed,bedSleeper,turnedDown} from './arch-bed.js';
import {isDeck,isStair,stairSurfaces} from './stairs.js';
import {optics} from './optics.js';
import {displayViewport,renderSize} from './display-resolution.js';
import {magicEffects} from './magic-effects.js';
import {explosionSource} from './scene-snapshot.js';
import {createStillFlow} from './still-flow.js';
import {createKeepsakes} from './rowena-keepsakes.js';
import {createFinisher} from './finishers/scene.js';
import {comboClock} from './finishers/combos.js';
import {bodyHistory} from './finishers/body-history.js';
import {stageReunion} from './cinematics/reunion.js';
import {createForging} from './zorn-forge.js';
import {buildFields,animateFields,fieldKind} from './field-effects.js';
import {isMoongate,moongates,gateSeal} from './moongates.js';
import {crossingGuide} from './crossing-guide.js';
import {carpetGround} from './carpet-ground.js';
import {capturePreview} from './save-preview.js';
import {groundSections,animateWater} from './terrain.js';
import {sceneryQueue} from './scene-work.js';
import {atmosphere,vegetation,hallLights} from './outdoors.js';
import {townSurvey} from './town-survey.js';
import {mountainSurvey} from './mountain-survey.js';
import {pennantPost} from './arch-pennant.js';
import {animateTrees,treeSections} from './trees.js';
import {buildCrags,entrance,lintel} from './crags.js';
import {cavern} from './cavern.js';
import {skyLife} from './life.js';
import {conversationActor,conversationMotion,settledPose,screensSpeaker,overheardBearing} from './conversation-motion.js';

const {sin,cos,atan2,hypot,PI}=Math;
const mix=(a,b,k)=>a+(b-a)*k;
const turn=(a,b,k)=>a+atan2(sin(b-a),cos(b-a))*k;
const center=o=>new T.Vector3(o.x-(o.w-1)/2,o.z*.5,o.y-(o.d-1)/2);
// Animated pieces have their own draw calls. A change of pose alone
// should not resubmit every building and tree to the scenery builders.
const staticFrame=o=>intactMirror(o)||workshopPart(o)||bridgePart(o)||gamePiece(o)||o.shape===990||
  o.shape===231||o.shape===179||cubeQuarter(o)||isMoongate(o)||timeBarrier(o)||fieldKind(o)?0:
    o.shape===825?Math.sign(o.frame&31):o.frame; // Only the cold ring changes the static mesh.
function sameScenery(before,after){
  if(before.length!==after.length)return false;
  for(let i=0;i<after.length;i++){
    const a=before[i],b=after[i];
    if(a.id!==b.id||a.x!==b.x||a.y!==b.y||a.z!==b.z||a.shape!==b.shape||
       !!a.fallPose!==!!b.fallPose||a.quality!==b.quality||a.engaged!==b.engaged||a.plankGrade!==b.plankGrade||
       a.frame!==b.frame&&staticFrame(a)!==staticFrame(b))return false;
  }
  return true;
}
const scenery=/wall|fortress|roof|floor|crenellations|stairs|light source|^post$|^pillar$|crossbeam|fence|egg|blood|window|garbage|scorch mark|^dust$|^rock$|^mountain$|^cavern$|^surf$|^barge$/i;
const contactPatch=new T.PlaneGeometry(1.55,1.16).rotateX(-PI/2);

// A few low chevrons follow the ground at the head of a walking route.
// Depth testing keeps them behind doors and below occupied floorboards.
function roadGuide(scene) {
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute([
    -.24,0,.1, 0,0,-.12, .24,0,.1, .14,0,.1, 0,0,.005, -.14,0,.1
  ],3));
  geometry.setIndex([0,1,4,0,4,5,4,1,2,4,2,3]);
  const material=new T.MeshBasicMaterial({color:0xffd78d,side:T.DoubleSide,
    transparent:true,opacity:.75,depthWrite:false,forceSinglePass:true});
  const arrows=new T.InstancedMesh(geometry,material,14);
  arrows.frustumCulled=false;arrows.visible=false;scene.add(arrows);
  const pose=new T.Object3D();
  return (steps,anchor,time,goal)=>{
    arrows.visible=!!steps?.length;
    if(!arrows.visible)return;
    arrows.count=0;
    // Two chevrons make a hollow diamond on the clicked tile. Keep it
    // anchored there even when the player aims elsewhere during the walk.
    if(goal){
      const size=1.5;
      pose.scale.setScalar(size);
      for(const turn of [PI/4,PI*1.25]){
        pose.rotation.y=turn;
        pose.position.set(goal.x-.1*size*sin(turn),goal.z*.5+.07,goal.y-.1*size*cos(turn));
        pose.updateMatrix();arrows.setMatrixAt(arrows.count++,pose.matrix);
      }
    }
    for(let j=0;j<Math.min(12,steps.length-1);j++){
      const p=steps[j],q=steps[j+1];
      if(p.door)break;
      const d=hypot(anchor.x-p.x,anchor.z-p.y);
      const size=T.MathUtils.smoothstep(d,1.8,3.8)*(1-T.MathUtils.smoothstep(d,8,13));
      if(!size)continue;
      pose.scale.setScalar(size*(.84+.14*sin(d*1.35-time*4.6)));
      pose.position.set(p.x,p.z*.5+.07,p.y);
      pose.rotation.y=atan2(p.x-q.x,p.y-q.y);
      pose.updateMatrix();arrows.setMatrixAt(arrows.count++,pose.matrix);
    }
    arrows.instanceMatrix.needsUpdate=true;
  };
}

function discard(scene,group) {
  if(!group)return;
  scene.remove(group);
  function release(o){
    // Complete figures own their skeleton, fitted clothing and portrait.
    if(o.userData.dispose)return o.userData.dispose();
    if(o.isSkinnedMesh)o.skeleton.dispose();
    if(o.isInstancedMesh)o.dispose();
    else o.geometry?.dispose();
    for(const child of o.children)release(child);
  }
  release(group);
}
function targetBox(o,objects,display) {
  if(wagerGold(o)){
    const {width,height,depth}=tableGoldBounds(o);
    return new T.Box3().setFromCenterAndSize(new T.Vector3(o.x,1+height/2,o.y),new T.Vector3(width,height,depth));
  }
  const loot=dragonLoot(o);
  if(loot)return new T.Box3().setFromCenterAndSize(
    new T.Vector3(loot.x,loot.height/2,loot.z),new T.Vector3(loot.width,loot.height+.05,loot.depth));
  const study=westernStudyBox(o,objects);
  if(study)return study;
  const setting=tableSetting(o,objects);
  if(setting){
    const {dx=0,base,width,height,depth=width}=setting;
    return new T.Box3().setFromCenterAndSize(
      new T.Vector3(o.x+dx,base+height/2,o.y),new T.Vector3(width,height,depth));
  }
  if(castleMirror(o))return new T.Box3().setFromCenterAndSize(
    new T.Vector3(2215.5,1.73,1506.13),new T.Vector3(1.96,1.46,.42));
  if(lifeTree(o))return new T.Box3().setFromCenterAndSize(
    new T.Vector3(2424.7,2.9,1560.6),new T.Vector3(1.38,2.1,1.37));
  if(shrineFigure(o))return new T.Box3().setFromCenterAndSize(
    new T.Vector3(o.x,1.75,o.y),new T.Vector3(1,1.5,1));
  const painting=paintingBox(o,objects);
  if(painting)return painting;
  if(o.sign) {
    const {cx,cy,cz,width,height,vertical,stable,pickDepth=.32}=o.sign;
    // The stable's horseshoe hangs immediately above its caption.
    return new T.Box3().setFromCenterAndSize(new T.Vector3(cx,cy+(stable?.55:0),cz),
      new T.Vector3(vertical?pickDepth:width,height+(stable?1.1:0),vertical?width:pickDepth));
  }
  const pos=center(o),small=o.movable && !o.container;
  const pose=display??memorialKnight(o);
  if(pose)pos.set(pose.x,pose.y,pose.z);
  if(honorFlag(o))return new T.Box3().setFromCenterAndSize(
    pos.add(new T.Vector3(0,1.23,0)),new T.Vector3(2.38,2.46,.4));
  if(bettingMarker(o))return new T.Box3().setFromCenterAndSize(
    pos.add(new T.Vector3(0,.06,0)),new T.Vector3(.38,.16,.38));
  const rest=heartRest(o,objects);
  if(rest)pos.set(rest.x,rest.y,rest.z);
  const prop=ritualStone(o)?[.146,.94,.32,.94]:o.shape===624?[.095,1.34,.22,1.18]:
    o.shape===810?[.32,.67,.66,.67]:stoneHeart(o)?[.173,.48,.36,.46]:null;
  if(prop)return new T.Box3().setFromCenterAndSize(
    pos.add(new T.Vector3(0,prop[0],0)),new T.Vector3(prop[1],prop[2],prop[3]));
  // Include the rolled edges of the linen and the instrument's arc.
  if(o.shape===178)return new T.Box3().setFromCenterAndSize(
    pos.add(new T.Vector3(0,.063,0)),new T.Vector3(1.12,.18,.87));
  if(o.shape===650)return new T.Box3().setFromCenterAndSize(
    pos.add(new T.Vector3(.055,.113,0)),new T.Vector3(.74,.26,.68));
  if(o.shape===668)return new T.Box3().setFromCenterAndSize(pos.add(new T.Vector3(0,.05,0)),
    new T.Vector3(o.w>o.d?1.48:.26,.17,o.w>o.d?.26:1.48));
  const stud=switchBox(o);
  if(stud)return stud;
  if(o.shape===788&&o.x===2726&&o.y===931&&o.z===1)return new T.Box3().setFromCenterAndSize(
    pos.add(new T.Vector3(0,.25,.65)),new T.Vector3(.66,.50,.58));
  if(o.shape===756)return new T.Box3().setFromCenterAndSize(
    pos.add(new T.Vector3(0,.14,0)),new T.Vector3(o.w,.32,o.d));
  const shift=hoardOffset(o);
  if(shift)return new T.Box3().setFromCenterAndSize(
    pos.add(new T.Vector3(shift[0],.1,shift[1])),
    o.shape===641?new T.Vector3(.54,.17,.28):new T.Vector3(.4,.23,.4));
  if(harpiePlinth(o))return new T.Box3().setFromCenterAndSize(
    new T.Vector3(1831.5,pos.y+.32,2541.5),new T.Vector3(2.35,.84,2.32));
  const harpie=shrineHarpieRest(o,objects);
  if(harpie)return new T.Box3().setFromCenterAndSize(
    new T.Vector3(harpie.x,.22,harpie.y),new T.Vector3(harpie.w,.44,harpie.d));
  if(vaultedRing(o))return new T.Box3().setFromCenterAndSize(
    new T.Vector3(o.x,pos.y+.235,o.y+.19),new T.Vector3(.49,.46,.37));
  // The fractured stone spans both tiles. Its outer facets extend well
  // beyond the default pickup box for a coin or a vial.
  if(o.shape===914)return new T.Box3().setFromCenterAndSize(
    pos.add(new T.Vector3(0,.22,0)),new T.Vector3(1.38,.51,.72));
  if(workshopVictim(o))return new T.Box3().setFromCenterAndSize(new T.Vector3(pos.x,.21,pos.z),new T.Vector3(2.52,.42,2.48));
  if((o.shape===696||o.shape===1011)&&turnedDown(o.frame)&&
    objects.some(b=>b.shape===o.shape&&b.frame===0&&b.z+1===o.z&&b.x===o.x&&b.y===o.y)){
    // A turned-down spread rests at its base lift. Its nominal full
    // height would otherwise intercept the ray above a sleeping NPC.
    return new T.Box3().setFromCenterAndSize(pos,new T.Vector3(o.w,.1,o.d));
  }
  if(o.actor&&o.shape===534)return new T.Box3().setFromCenterAndSize(
    pos.add(new T.Vector3(0,1.06,0)),new T.Vector3(.66,.68,.66));
  if(o.actor&&o.shape===494)return new T.Box3().setFromCenterAndSize(
    pos.add(new T.Vector3(0,.87,0)),new T.Vector3(1.42,.96,1.42));
  if(o.actor&&(o.shape===493||o.shape===661||o.shape===517)){
    // The bat can be entirely above its native collision height.
    const down=isProne(o),big=o.shape===661;
    const height=down?(big?.57:.32):(big?1:.72),width=big?1.06:.72;
    return new T.Box3().setFromCenterAndSize(pos.add(new T.Vector3(0,down?height/2:1.06,0)),
      new T.Vector3(width,height,width));
  }
  if(o.actor&&o.shape===706){
    const height=isProne(o) ? .48 : 1.28;
    return new T.Box3().setFromCenterAndSize(pos.add(new T.Vector3(0,height/2,0)),new T.Vector3(1.86,height,1.86));
  }
  if(o.actor&&o.shape===505){
    // Keep the drake's folded wings below the reticle. Its head has
    // a separate target that follows the neck as it lunges or falls.
    const height=isProne(o) ? 1.1 : 2;
    return new T.Box3().setFromCenterAndSize(pos.add(new T.Vector3(0,height/2,0)),new T.Vector3(2.1,height,2.1));
  }
  if(o.actor&&o.shape===525){
    const height=isProne(o)?1:2.2;
    return new T.Box3().setFromCenterAndSize(pos.add(new T.Vector3(0,height/2,0)),new T.Vector3(1.34,height,1.34));
  }
  if(o.actor&&o.shape===536){
    const height=isProne(o)?.32:.87;
    return new T.Box3().setFromCenterAndSize(pos.add(new T.Vector3(0,height/2,0)),new T.Vector3(1.36,height,1.36));
  }
  if(o.actor&&o.downed){
    // Keep the direct-hit box on the body instead of intercepting attacks
    // on a standing enemy behind it. Larger beasts keep a broader torso.
    const width=Math.max(.72,Math.min(o.w,o.d)*.52);
    const height=o.shape===504||o.shape===381?1.45:o.h>=5?.84:o.h<=2?.36:.56;
    return new T.Box3().setFromCenterAndSize(pos.add(new T.Vector3(0,height/2,0)),new T.Vector3(width,height,width));
  }
  // The ethereal creature occupies five tiles. Aim through the shoulders
  // and torso, leaving the tiles swept by its claws and tail unobstructed.
  if(o.actor&&o.shape===230)return new T.Box3().setFromCenterAndSize(
    pos.add(new T.Vector3(0,1.27,0)),new T.Vector3(3.24,2.4,3.24));
  if(o.actor&&o.shape===504)return new T.Box3().setFromCenterAndSize(
    pos.add(new T.Vector3(0,1.2,0)),new T.Vector3(2.88,2.39,2.88));
  if(o.actor&&o.shape===381)return new T.Box3().setFromCenterAndSize(
    pos.add(new T.Vector3(0,1.08,0)),new T.Vector3(2.62,2.16,2.62));
  if(o.body&&o.shape===778&&(o.frame&31)===3)return new T.Box3().setFromCenterAndSize(
    pos.add(new T.Vector3(0,.25,0)),new T.Vector3(o.frame&32?3.66:3.04,.5,o.frame&32?3.04:3.66));
  // The Deceit hoard stacks three overlapping sprite footprints.
  // Keep the exposed centers independently reachable from above.
  if(small&&(o.shape===604||o.shape===545||o.shape===576)){
    const size=o.shape===604?.92:.7;
    return new T.Box3().setFromCenterAndSize(pos.add(new T.Vector3(0,.12,0)),new T.Vector3(size,.24,size));
  }
  if(o.actor&&(o.shape===479||o.shape===784))return new T.Box3().setFromCenterAndSize(
    pos.add(new T.Vector3(0,.62,0)),new T.Vector3(.64,1.28,.64));
  if(o.shape===251&&(o.frame&4)) {
    // The open air beneath a raised yard is clear. Aim at the actual
    // roll of canvas, which extends farther out than the sprite footprint.
    const side=o.frame&2?1:-1;
    pos.y+=3.5;
    if(o.d>o.w)pos.z+=side*1.1;else pos.x+=side*1.1;
    return new T.Box3().setFromCenterAndSize(pos,new T.Vector3(o.w===2?4.3:.76,.8,o.d===2?4.3:.76));
  }
  if(o.shape===199)return new T.Box3().setFromCenterAndSize(pos.add(new T.Vector3(0,3.3,0)),new T.Vector3(.6,6.7,.6));
  if(o.shape===305&&o.frame===0){
    // Only the visible opening should intercept a click or wand target.
    pos.y+=gateHeight/2;
    return new T.Box3().setFromCenterAndSize(pos,new T.Vector3(gateWidth,gateHeight,.02));
  }
  if(isMoongate(o)){
    // Keep the walk-through hint off the empty margins of the footpad.
    const height=o.h*.5,width=height*gateAspect;
    pos.y+=height/2;
    const size=o.d>o.w?new T.Vector3(.02,height,width):new T.Vector3(width,height,.02);
    return new T.Box3().setFromCenterAndSize(pos,size);
  }
  const scene=stablePlacement(o);
  if(scene) {
    const {x,z,width,height,depth}=scene;
    return new T.Box3().setFromCenterAndSize(new T.Vector3(x,pos.y+height/2,z),new T.Vector3(width,height,depth));
  }
  const w=o.shape===713?.19:o.actor?.72:small?.6:o.w,d=o.shape===713?.19:o.actor?.72:small?.6:o.d;
  // A single spindle lying flat reaches .236, and a coin or ring barely
  // rises off its support. A full lift here catches a ray aimed at a
  // visible object on the next tile, especially when placing offerings.
  const low=small&&o.quantity===1&&!o.body;
  const h=low&&o.shape===654?.247:low&&[296,297,298,627,640,644,759].includes(o.shape)?.16:
    o.shape===787?.8:o.actor&&o.h>=4?2:Math.max(.37,o.h*.5);
  return new T.Box3(new T.Vector3(pos.x-w/2,pos.y-.07,pos.z-d/2),new T.Vector3(pos.x+w/2,pos.y+h,pos.z+d/2));
}
function targets(objects,fallen) {
  const result=[];
  const displays=showcasePlacements(objects);
  for(const o of objects) {
    if(o.fallPose){
      result.push({o,active:true,box:fallen.get(o.fallenActor).box});
      continue;
    }
    if(blankBody(o)||lilyPads(o)||o.shape===688&&!o.actor)continue;
    if(o.bedPose){
      const {x,y,z,size}=o.bedPose;
      result.push({o,active:true,box:new T.Box3().setFromCenterAndSize(new T.Vector3(x,y+.25,z),size)});
      continue;
    }
    if(exchangeRug(o)||lightPatch(o))continue;
    if(exchangeFloor(o)){
      if(objects.some(exchangeCrystal))result.push({o,active:true,box:new T.Box3().setFromCenterAndSize(
        new T.Vector3(2248,.02,1623),new T.Vector3(1,.04,1))});
      continue;
    }
    if(!o.actor&&(o.shape===232||o.shape===222||o.shape===248)){
      const post=pennantPost(o,objects);
      if(post)result.push({o,active:true,box:new T.Box3().setFromCenterAndSize(
        new T.Vector3(post.x+1.59,(post.z+5)*.5+.1,post.y),new T.Vector3(3.25,1.65,.8))});
      continue;
    }
    if(isMoongate(o)) {
      if(!o.solid)result.push({o,active:false,footpad:true,box:targetBox(o,objects)});
      continue;
    }
    // These pieces have no Use script. Keep solid scenery in the ray
    // test so we cannot select something through the generator shell.
    if(!o.actor&&!o.movable&&(
      (o.shape===364||o.shape===231)&&o.x>=581&&o.x<=622&&o.y>=1253&&o.y<=1290||
      o.shape>=234&&o.shape<=237&&o.x>=528&&o.x<=543&&o.y>=1104&&o.y<=1119)){
      if(o.solid&&o.h>1)result.push({o,active:false,box:targetBox(o,objects)});
      continue;
    }
    if(lifeBase(o)){
      // The roots and trunk share a silhouette. Only the living tree
      // above the rock is accepted by the original pick script.
      const tree=objects.find(lifeTree);
      if(tree){result.push({o:tree,active:true,box:targetBox(o,objects)});continue;}
    }
    if(o.shape===257&&!o.actor)result.push(...gateOccluders(o));
    // Shape 1021 is anchored at the east edge of its cylindrical cell.
    // Aim at the captive as well as the light around him. Only the
    // barrier runs his conversation, and it can disappear permanently.
    if(timeBarrier(o)){
      result.push({o,active:true,box:targetBox({...o,x:o.x-.5,y:o.y-.5,w:2,d:2},objects)});
      continue;
    }
    // The transparent barrier has a solid collision hull well above its
    // beams. Let the original script judge a target visible through it.
    if(o.shape===168||partedDrape(o))continue;
    if(o.shape===831||o.shape===846||o.shape===863){
      const boxes=bakeryBoxes(o,objects);
      if(boxes){
        for(const box of boxes)result.push({o,active:true,box});
        continue;
      }
    }
    const panels=curtainBoxes(o);
    if(panels){
      for(const box of panels)result.push({o,active:true,box});
      continue;
    }
    if(dragonRemains(o)){
      for(const {x,z,w,d,h} of dragonPatches(o)){
        const pos=center(o).add(new T.Vector3(x,h/2,z));
        result.push({o,active:true,box:new T.Box3().setFromCenterAndSize(pos,new T.Vector3(w,h,d))});
      }
      continue;
    }
    const seat=throneSeat(o,objects);
    if(seat){
      // Both arms and the high back are part of the same carved seat.
      const box=new T.Box3().setFromCenterAndSize(
        new T.Vector3(seat.x+.5,seat.z*.5+.79,seat.y),new T.Vector3(2,1.58,1));
      result.push({o:seat,active:true,box});
      continue;
    }
    if(o.name==='rug'&&!o.h&&!o.movable&&!o.solid)continue;
    if(isShipPart(o)) {
      const target=o.shape===199?nearbySail(o,objects):o;
      const active=target&&[150,155,251,405,781,888].includes(target.shape);
      if(active||o.solid&&o.h>1)result.push({o:target??o,active,box:targetBox(o,objects)});
      continue;
    }
    const active=o.shape!==412&&(o.actor||o.door||o.body||o.container||o.movable||o.sign||o.shape===796||o.shape===840||touchPanel(o)||gamePiece(o)||gameTable(o)||
      o.shape===305||o.shape===577||!!shrineFigure(o)||castleMirror(o)||truthShutter(o)||lifeTree(o)||ritualStone(o)||o.name&&!scenery.test(o.name));
    if(o.shape===184&&!o.actor){
      for(const box of meteorBounds(o))result.push({o,active,box});
      continue;
    }
    if(active || o.solid && o.h>1) result.push({o,active,box:targetBox(o,objects,displays?.get(o)),origin:o.actor?center(o):null});
  }
  return result;
}
export function createView(canvas,readTerrain,inscriptions,onSwing,fs,cinematics,resolution='auto') {
  const renderer=globalThis[Symbol.for('u7.dx12')]?.(canvas)??
    new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  const gl=renderer.getContext?.(),gpu=gl?.getExtension('WEBGL_debug_renderer_info');
  const device=gpu&&gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL);
  window.ultimaStartup?.info(renderer.isDirectX12?'DirectX 12 renderer':'WebGL 2 renderer — '+(device||'unavailable'));
  window.ultimaStartup?.step('Building the 3D scene');
  const compact=device&&/swiftshader|software|llvmpipe/i.test(device);
  renderer.shadowMap.enabled=!compact;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(),camera=new WorldCamera(65,1,.045,135);
  const iso=isometricView(camera);
  // Use the chart's water flags even at the edge of the live survey so
  // a headland keeps its shape as the ship approaches.
  const flags=fs?.readFile('/blackgate/static/tfa.dat');
  const waterAt=flags&&((x,y)=>flags[3*readTerrain((x+3072)%3072,(y+3072)%3072)]&16);
  const towns=!compact&&fs&&townSurvey(fs,readTerrain,flags);
  const mountains=compact&&fs?mountainSurvey(fs,readTerrain,flags):towns?.mountains;
  const weather=atmosphere(scene,compact,readTerrain,towns,mountains,waterAt);
  const workshop=createWorkshop(scene,compact);
  const hands=workshopHands(scene);
  const magic=magicEffects(scene,camera,renderer,compact);
  const detonating=new Map();
  let blastChanged=false;
  const still=createStillFlow(scene);
  const keepsakes=createKeepsakes(renderer,scene,addGeometry);
  const forging=createForging(renderer,scene,compact);
  const counsel=hourglassVision(renderer,compact);
  const jewel=createGemVoice(renderer);
  const bonded=createBondVoice(renderer);
  const gates=moongates(scene,compact);
  let gateAhead=false,itemDepth=0;
  const illuminateCore=ritualLighting(scene);
  const beams=coreBeams(scene);
  const animateSky=skyLife(scene,renderer,compact);
  const draw=optics(renderer,scene,camera,compact);
  let buildingMaps=!compact&&uploadArchitecture(renderer).catch(error=>{
    console.warn('Could not preload building textures',error);
  });
  const doors=createDoors(scene,onSwing);
  const chase=createChase(doors),arms=createArms(renderer,scene,camera,compact);
  const lockResult=lockFeedback(renderer);
  const store=storePanels(scene,onSwing);
  const bridges=drawbridges(scene);
  const crossings=cubeCrossings(scene,addGeometry);
  const games=denMotion(scene,addGeometry);
  const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const previewGate=gateSeal(scene,reduceMotion);
  const crossingLight=crossingGuide(scene,reduceMotion);
  const showGround=carpetGround(scene,reduceMotion);
  let fallTime=0;
  const guide=roadGuide(scene);
  let mode='first',fixedCamera=true,hero=null,offset=0,behind=false,arrival=null;
  const cutaway=()=>behind&&(fixedCamera||camera.isOrthographicCamera);
  let lamps=[],chairs=[],beds=[],floors=[],treads,floorHeight;
  const people=new Map(),eye=new T.Vector3(),aim=new T.Vector3(),hit=new T.Vector3(),ray=new T.Ray();
  const fallen=new Map(),finishingDeaths=new Set();
  const shadow=()=>new T.Mesh(contactPatch,materials().shadow);
  const remains=bodyHistory(shadow),combos=comboClock();
  function keepBody(id,pose){
    const old=fallen.get(id);
    if(old)removePerson(old.entry);
    fallen.set(id,pose);
    scene.add(pose.entry.model);
  }
  let ground,trees,architecture,cube,solids=[],bodies=[],previous,fixed=null,groundCenter=null;
  let vessel,motion,vesselHeading=0,cargo='',deckView=false,shipPose=null;
  let ferry;
  let placement=null,rise=0;
  let conversation=conversationMotion(),conversationFaces;
  let yaw=-1.16,pitch=.045,first=true,quality=1,automatic=true,looking=false,fieldOfView=65;
  function resize() {
    if(!innerWidth||!innerHeight)return;
    const viewport=displayViewport();
    camera.aspect=viewport.width/viewport.height;camera.updateProjectionMatrix();
    const size=renderSize(resolution,{...viewport,directX:renderer.isDirectX12,compact,quality});
    automatic=size.automatic;
    // Pass physical pixels at Three's default 1:1 ratio. Changing the ratio
    // first would resize the old window's buffer before applying the new size.
    if(canvas.width!==size.width||canvas.height!==size.height)renderer.setSize(size.width,size.height,false);
  }
  resize();window.addEventListener('resize',resize);
  // Keep the last complete layer in view while new GPU programs compile.
  // Boarding, landing and teleports must replace it immediately. A late
  // completion must never restore an earlier part of the flight.
  const streaming=sceneryQueue();
  let incremental=false,prepareWorld=false;
  function layer(install,fade=fadeScenery){
    let pending;
    return group=>{
      pending=null;
      if(fade)fade(group);
      if(!incremental||!draw.prepare)return install(group);
      pending=group;
      draw.prepare(group).then(()=>{
        if(pending!==group||!fixed)return discard(scene,group);
        pending=null;
        install(group);
      });
    };
  }
  const replaceBuildings=streamArchitecture(layer(group=>{
    if(group.userData.resting)for(const figure of group.userData.resting.values()){
      if(figure.parent!==group)group.add(figure);
    }
    discard(scene,architecture);architecture=group;scene.add(group);
  }),()=>architecture);
  const replaceGround=layer(group=>{
    discard(scene,ground);ground=group;scene.add(group);
  },false);
  const replaceTrees=layer(group=>{
    discard(scene,trees);trees=group;scene.add(group);
  },group=>fadeScenery(group,true));
  const groundedCarpet=state=>state.objects.some(o=>o.shape===840&&o.z===0&&!o.actor);
  const bridgeState=state=>state.objects.filter(o=>o.shape===870&&!o.actor)
    .map(o=>[o.x,o.y,o.z].join(',')).sort().join('|');
  function rebuild(state,shifts,time) {
    // The static batches would otherwise still show the intact object
    // through its own debris until Exult applies damage and removes it.
    blastChanged=false;
    if(detonating.size)state={...state,objects:state.objects.filter(o=>!detonating.get(o.id)?.hidden)};
    const boarding=state.ship?.id!==fixed?.ship?.id;
    const immediate=!fixed||boarding||state.map!==fixed.map||state.dungeon!==fixed.dungeon||state.vision!==fixed.vision||
      Math.max(Math.abs(state.x-fixed.x),Math.abs(state.y-fixed.y))>14;
    incremental=!immediate;
    if(immediate)prepareWorld=true;
    // The Orb's short-lived gates follow the live snapshot. Keep their
    // movement and the fixed gates' frame cycles out of the mesh cache.
    // The Ferryman's original script drives the crossing, even if called
    // from an empty pier. He and his deck never take over the player helm.
    const crossing=mistyFerry(state.objects);
    const ferryChanged=ferry?.id!==crossing?.guide.id||ferry?.count!==crossing?.parts.size;
    if(ferryChanged){
      const prior=ferry;
      discard(scene,ferry?.model);
      ferry=null;
      if(crossing){
        const {guide,parts}=crossing;
        const model=buildArchitecture([...parts].map(o=>o===guide?{...o,animated:true}:o));
        const boatman=buildFerryman(guide,addGeometry);
        model.add(boatman.root);
        const boxes=targets([...parts]);
        for(const entry of boxes)entry.o={...entry.o};
        const animate=prior?.id===guide.id?prior.animate:ferryMotion(guide);
        // The four spectral lamps and a faint pool of light in front of
        // the Ferryman travel with the hull, including an empty crossing.
        const lights=[new T.Vector3(guide.x-.5,2.32,guide.y+.35)];
        for(const o of parts)if(o.shape===420&&(o.x===guide.x-8||o.x===guide.x+7))
          lights.push(new T.Vector3(o.x,1.76,o.y));
        ferry={id:guide.id,count:parts.size,model,boxes,lights,animate,base:guide.x,boatman};
        scene.add(model);
      }
    }
    const raised=crossings.survey(state,shifts,time);
    const stationary=state.objects.filter(o=>!o.actor&&!o.aboard&&!(raised&&cubeSpan(o))&&o.shape!==157&&o.shape!==779&&!storedWorkshopProp(o)&&!coveredKey(o,state.objects)&&
      (!state.vision||o.z<state.skipLift)&&!crossing?.parts.has(o)&&!forgeStandIn(o)&&!ritualStandIn(o));
    // Keep the four solid footprints for picking and collision. Only the
    // south-west quarter drives the mesh, including the sinking frames.
    const anchor=stationary.find(o=>o.shape===240);
    if(anchor ? !cube?.advance(anchor.frame) : cube){
      discard(scene,cube?.group);
      cube=anchor&&cubeGenerator(anchor,addGeometry);
      if(cube)scene.add(fadeScenery(cube.group));
    }
    remains.survey(state,stationary,fallen,keepBody);
    keepFallenPoses(stationary,people,fallen,removePerson);
    // A reload loses the live actor handle. Reuse the sleeper's visible
    // position for both the resting figure and its Search target.
    beds=stationary.filter(isBed);
    // Keep the landing in the scenery cache and worker message without
    // copying the full terrain survey or changing native object records.
    for(let i=0;i<stationary.length;i++){
      const o=stationary[i];
      if(o.shape===150)stationary[i]={...o,plankGrade:plankGrade(o,stationary,state)};
      if(o.body&&o.liveHeight&&!o.fallPose){
        const bedPose=bedSleeper(beds,o);
        if(bedPose)stationary[i]={...o,bedPose};
      }
    }
    // Loose objects can appear or disappear on a moving deck. A change
    // of heading alone rotates the cached mesh and its contents together.
    const aboard=state.ship?state.objects.filter(o=>o.aboard&&!o.actor):[];
    const contents=aboard.filter(o=>o.body||o.movable||o.shape===912)
      .map(o=>o.id+':'+o.shape+(o.body?':'+(o.frame&31):'')).sort().join(',');
    if(boarding||contents!==cargo) {
      cargo=contents;
      discard(scene,vessel);
      vessel=null;
      if(boarding){
        motion=state.ship?shipMotion(state.ship):null;
      }
      if(boarding&&!state.wizardEye&&!fixed?.wizardEye) {
        deckView=false;
        shipPose=null;
        pitch=state.ship?-.48:-.08;
      }
      if(state.ship) {
        const hull=buildArchitecture(aboard,state);
        const pivot=hullCenter(state.ship);
        weather.deck.survey(aboard,pivot);
        hull.position.set(-pivot.x,-altitude(state.ship),-pivot.z);
        vessel=new T.Group();
        vessel.add(hull);
        scene.add(vessel);
        vesselHeading=state.ship.dir;
      }else weather.deck.survey([]);
    }
    // A swinging leaf can move to a different chunk and change its
    // position in the object list. Cache the building by its fixed
    // doorway, keeping animation and the engine's live bounds separate.
    const changedDoors=doors.changed(stationary);
    const leaves=doors.survey(stationary,immediate,state);
    const changedPanels=store.survey(stationary,immediate,state);
    const separatePanels=!state.map&&!state.dungeon&&!state.vision;
    const frames=[...leaves.values()].map(d=>d.key).sort().join('|');
    games.survey(state);
    // The engine supplies fresh objects for every snapshot. Compare them
    // directly instead of formatting thousands of fields into one string.
    const newWork=hands.survey(state);
    const props=stationary.filter(o=>!hands.managed(o)&&o.shape!==668&&(!o.door||!leaves.has(o.id))&&
      (!separatePanels||!mechanism(o)));
    workshop.survey(state,stationary);
    still.survey(state,stationary);
    beams.survey(state);
    bridges.survey(stationary,immediate);
    if(towns&&!state.map&&!state.vision)towns.observeBridges(stationary);
    const carpet=groundedCarpet(state),spans=bridgeState(state);
    if(immediate||!groundCenter||groundCenter.carpet!==carpet||groundCenter.bridges!==spans||
          Math.max(Math.abs(groundCenter.x-state.x),Math.abs(groundCenter.y-state.y))>=8){
      groundCenter={x:state.x,y:state.y,carpet,bridges:spans};
      streaming.build(groundSections(state,compact,readTerrain),replaceGround,immediate);
    }
    const rebuildScene=immediate||newWork||ferryChanged||frames!==previous?.frames||!sameScenery(previous.props,props);
    if(rebuildScene) {
      const structures=stationary.filter(o=>!vegetation(o)).map(o=>o.door&&leaves.get(o.id)?.frame||o);
      gates.survey(structures);
      weather.survey(state,structures);
      chairs=structures.filter(o=>o.shape===292||o.shape===873);
      treads=stairSurfaces(structures);
      floors=structures.filter(o=>o.h&&(isDeck(o)||isStair(o)||/floor|bridge/i.test(o.name)));
      floorHeight=state.dungeon&&!state.map?hoardFooting(structures):plankFooting(structures);
      prepareSigns(structures,inscriptions);
      lamps=structures.filter(o=>(o.light||o.shape===338||o.shape===526)&&!hearthFire(o)&&o.shape!==668).map(o=>{
        const p=center(o);p.y+=o.shape===526?2.85:1.06;return p;
      });
      const trees=new T.Group();
      const fields=buildFields(structures.filter(o=>o.z<state.skipLift));
      if(fields)trees.add(fields);
      const rocks=structures.filter(o=>o.name==='mountain');
      const portals=rocks.filter(lintel);
      const hollow=rocks.length&&(state.dungeon||portals.length)?cavern(structures,rocks,compact,state,addGeometry):null;
      if(hollow)trees.add(hollow.mesh);
      if(hollow?.lights)lamps.push(...hollow.lights);
      if(state.dungeon)for(const portal of portals){
        const {x,z,east}=entrance(portal);
        const light=new T.Vector3(x+(east?3:0),1.85,z+(east?0:3));
        light.entrance=true;
        lamps.push(light);
      }
      const cliffs=state.dungeon?rocks.filter(o=>o.z===0||lintel(o)):rocks;
      if(cliffs.length)trees.add(buildCrags(cliffs,compact,structures,state,waterAt));
      const replaced=new Set(cliffs);
      const buildings=structures.filter(o=>!hands.managed(o)&&!workshopPart(o)&&!bridgePart(o)&&!cubeQuarter(o)&&(state.map||!gamePiece(o)&&!wagerGold(o))&&!isMoongate(o)&&!fieldKind(o)&&!replaced.has(o)&&!hollow?.replaced.has(o)&&
        (!separatePanels||!mechanism(o)));
      replaceBuildings(towns?towns.extendRoofs(buildings,state):buildings,state,immediate);
      streaming.build(treeSections(stationary.filter(vegetation),state,compact,trees),replaceTrees,immediate);
      previous={frames,props};
    }
    if(rebuildScene||changedDoors||changedPanels){
      const structures=stationary.filter(o=>!vegetation(o));
      if(!rebuildScene)prepareSigns(structures,inscriptions);
      solids=targets(structures.filter(o=>o.shape!==668&&!hands.managed(o)),fallen);
      if(ferry)solids.push(...ferry.boxes);
      chase.rebuild(stationary,solids);
      placement?.rebuild(stationary);
    }
    fixed=state;
  }
  function removePerson(entry) {
    hands.drop(entry.model);
    if(entry.captain)return entry.captain.dispose();
    scene.remove(entry.model);
    if(entry.preparing)entry.preparing.then(()=>entry.model.userData.dispose());
    else entry.model.userData.dispose();
  }
  function updatePeople(state) {
    workshop.sample(state);
    hands.sample(state);
    // A workpiece can enter or leave the smith's hands between surveys.
    // Its visible mesh and its interaction box should move together.
    while(solids.at(-1)?.o.shape===668||solids.at(-1)?.workItem)solids.pop();
    hands.targets(solids,targetBox);
    for(const o of state.objects)if(o.shape===668)
      solids.push({o,active:true,box:targetBox(o,state.objects)});
    // Death scripts can leave the old standing actor in the fast poll
    // for several ticks. Some creatures disappear without a container.
    for(const id of finishingDeaths)
      if(!state.objects.some(o=>o.actor&&o.id===id&&o.hp<=0))finishingDeaths.delete(id);
    const actors=state.objects.filter(o=>o.actor&&!fallen.has(o.id)&&!finishingDeaths.has(o.id));
    for(const {entry,body} of fallen.values())entry.model.visible=body.z<state.skipLift;
    if(state.ship)actors.push(state.ship.captain);
    bodies=targets(actors);
    const current=new Map(actors.map(o=>[o.id,o]));
    for(const [id,entry] of people) {
      const live=current.get(id);
      // Travellers can carry different items in their hands. Some town
      // outfits have permanent props, so refit on recruitment or dismissal.
      if(live&&live===state.ship?.captain){
        if(entry.captain&&matchesAvatar(entry.captain,live))continue;
      }else if(live&&!entry.captain&&live.shape===entry.o.shape&&live.liberated===entry.o.liberated&&
               (live.party===entry.o.party||live.npc===1&&live.shape===465))continue;
      removePerson(entry);
      people.delete(id);
    }
    for(const o of actors) {
      const destination=center(o);
      if(floorHeight&&o.party)destination.y=floorHeight(o)??destination.y;
      let entry=people.get(o.id);
      if(!entry) {
        const captain=o===state.ship?.captain?createAvatar(o,compact):null;
        const model=captain?.model??createPerson(state.vision?visionActor(o):o);scene.add(model);
        const contact=!captain&&(compact||!model.userData.soles)?new T.Mesh(contactPatch,materials().shadow):null;
        if(contact){contact.position.y=.025;model.add(contact);}
        const prints=contact&&model.userData.soles?.map(sole=>{
          const patch=new T.Mesh(contactPatch,contact.material);
          model.add(patch);
          return {patch,sole};
        });
        const anchor=destination.clone(),seatOffset=new T.Vector3();
        const seat=findSeat(chairs,o,o.frame);
        if(seat)seatOffset.set((seat.x-o.x)*.86,0,(seat.y-o.y)*.86);
        model.position.copy(destination).add(seatOffset);model.rotation.y=idleAngle(o,seat);
        entry={o,model,captain,destination,prints,contact,anchor,seat,seatOffset,advance:trackSteps(anchor),pose:o.human?settledPose(o.frame):null};
        // Start shader work when an actor enters the survey, even behind
        // the camera. The initial scene is prepared together after drawing.
        if(draw.prepare&&!prepareWorld&&!o.aboard&&!captain){
          entry.preparing=draw.prepare(model).then(()=>{entry.preparing=null;});
        }
        people.set(o.id,entry);
      }
      for(const volume of entry.model.userData.pickVolumes??[]){
        bodies.push({o,volume,active:true,box:new T.Box3().setFromCenterAndSize(
          volume.point.clone().applyQuaternion(entry.model.quaternion).add(entry.model.position),volume.size)});
      }
      if(o.hp<entry.o.hp)entry.flinch=1;
      entry.o=o;entry.destination=destination;
      if(o.npc===142){
        entry.cage=cageStation(o,fixed?.objects??state.objects);
        if(entry.cage)entry.cage.box=bodies.find(b=>b.o===o)?.box;
        else entry.stroke=undefined;
      }
      entry.bed=bedSleeper(beds,o);
    }
  }
  const margin=new T.Box3(),candidate=new T.Vector3(),probe=new T.Ray();
  // Test a proposed standing spot against the interaction geometry.
  // Do this from eye height even if the chase camera can see over a wall.
  function canApproach(from,to,npc){
    const item=to.focus?.id!=null?to.focus:null;
    if(!npc&&!item)return true;
    const person=npc&&bodies.find(({o})=>isContact(o,npc))?.o;
    if(!person&&!item)return true;
    probe.origin.set(from.x,from.z*.5+1.62,from.y);
    if(item)candidate.set(item.x,item.height,item.y);
    else{
      const torso=person.shape===534?1.06:[479,784].includes(person.shape)?.77:(person.frame&15)===10?1:1.37;
      candidate.set(to.x,person.z*.5+torso,to.y);
    }
    const length=probe.origin.distanceTo(candidate);
    if(length>(item?5.7:3.55))return false;
    probe.direction.subVectors(candidate,probe.origin).normalize();
    for(const {o,box} of solids){
      if(!o.solid||item&&o.id===item.id||Math.abs(o.x-from.x)>o.w+3||Math.abs(o.y-from.y)>o.d+3)continue;
      if(probe.intersectBox(box,hit)&&probe.origin.distanceTo(hit)<length-.2)return false;
    }
    return true;
  }
  // The shoulder lens can be on the other side of a wall. Keep the
  // reticle on the camera ray, but test reachability from the Avatar.
  function occluded(state,from,point,slack,target){
    probe.origin.copy(from);
    probe.direction.subVectors(point,from).normalize();
    const length=from.distanceTo(point)-slack;
    return solids.some(({o,box})=>o!==target&&o.solid&&o.z<state.skipLift&&
      (o.door&&cutaway()?doors.intersect(o,probe,hit,box):probe.intersectBox(box,hit))&&
      from.distanceTo(hit)<length);
  }
  // Project a tracked contact from their rendered pose so the marker
  // follows them between tiles. A wall or closed door hides the icon
  // while the compass continues to point in the right direction.
  function contactPosition(npc,state,torso=false){
    const actor=state.objects.find(o=>isContact(o,npc));
    return actorPosition(actor,state,torso);
  }
  function actorPosition(actor,state,torso=false){
    const model=actor&&people.get(actor.id)?.model;
    if(!model?.visible||actor.z>=state.skipLift)return null;
    const pose=actor.frame&15;
    const small=actor.shape===479||actor.shape===784;
    const height=pose===13?.78:small?1.55:pose===10?1.64:actor.npc===2?1.86:2.21;
    candidate.copy(model.position);
    candidate.y+=actor.shape===534?(torso?1.06:1.55):torso?(small?.77:height*.62):
      Math.max(height,(model.userData.eyeHeight??0)+.44);
    const distance=(camera.isOrthographicCamera?eye:camera.position).distanceTo(candidate);
    if(distance<(torso?.4:1.1)||distance>22)return null;
    if(occluded(state,cutaway()?eye:camera.position,candidate,.18))return null;
    candidate.project(camera);
    if(Math.abs(candidate.x)>.95||Math.abs(candidate.y)>.9||Math.abs(candidate.z)>1)return null;
    return {x:50+50*candidate.x,y:50-50*candidate.y};
  }
  function aimRay() {
    camera.getWorldDirection(ray.direction);ray.origin.copy(camera.position);
    if(camera.isOrthographicCamera)iso.ray(ray);
    // Track the visible pose between engine steps, including during a turn.
    for(const {box,o,origin,volume} of bodies){
      const entry=people.get(o.id);
      if(volume){
        candidate.copy(volume.point).applyQuaternion(entry.model.quaternion).add(entry.model.position);
        box.setFromCenterAndSize(candidate,volume.size);
        continue;
      }
      if(reunion&&(o===reunion.trent||o===reunion.rowena)){
        // A normal actor box covers the other face in a close embrace.
        const p=entry.model.position,r=.21;
        box.min.set(p.x-r,p.y-.07,p.z-r);
        box.max.set(p.x+r,p.y+(o.npc===142?2.08:1.72),p.z+r);
      }else if(entry.sleeping) {
        candidate.copy(entry.model.position);candidate.y+=.25;
        box.setFromCenterAndSize(candidate,entry.sleeping.size);
      } else box.translate(candidate.subVectors(entry.model.position,origin));
      origin.copy(entry.model.position);
    }
    return ray;
  }
  let focused=0,screened=false;
  function clearTo(o,state){
    const target=people.get(o.id)?.model;
    if(!target?.visible)return false;
    candidate.copy(target.position);
    candidate.y+=aimHeight(o);
    return !occluded(state,eye,candidate,.05);
  }
  function pick(state,zoom) {
    screened=false;
    aimRay();
    const overhead=camera.isOrthographicCamera;
    if(focused){
      const foe=bodies.find(b=>b.o.id===focused)?.o;
      if(!foe||!clearTo(foe,state))return null;
      // Keep protection and actual collision checks in the simulation.
      // Report the intervening ally so the player knows to step aside.
      const length=eye.distanceTo(candidate);
      if(!overhead&&probe.direction.dot(ray.direction)<.77)return null;
      screened=foe.obstructed!==0&&bodies.some(({o,box})=>o.party&&probe.intersectBox(box,hit)&&eye.distanceTo(hit)<length-.2);
      return foe;
    }
    const reach=state.targeting?state.targetRange??10:state.combat?Math.max(9,state.reach||0):6;
    // Rudyom's longer ray must still stop at intervening scenery.
    // Only the blackrock itself can be selected beyond normal reach.
    const limit=state.targeting&&state.blackrockRange||reach;
    // A parallel picking ray can be anywhere on the screen. Sort hits
    // along that ray, but measure reach and line of sight from the hero.
    const inReach=(o,distance,point)=>(overhead?eye.distanceTo(point):distance-offset)<(o.shape===914?limit:reach);
    const fixedView=cutaway();
    // Ignore foreground hits up to the plane through the Avatar's eyes.
    const start=overhead?0:fixedView?ray.direction.dot(candidate.subVectors(eye,ray.origin))-.04:offset-.85;
    // Exult can clear hostility before it replaces a fallen actor with
    // a body. Neither a strike nor a conversation is valid in that gap.
    const fallen=o=>!state.targeting&&o.actor&&!o.party&&o.hp<=0&&!o.downed&&(state.combat||o.hostile||o.npc<0);
    let near=overhead?Infinity:limit+offset,choice=null,beside=null;
    const itemRange=()=>overhead&&choice?eye.distanceTo(ray.at(near,candidate)):near-offset;
    for(const list of [solids,bodies])for(const {box,o,active,footpad} of list) {
      if(state.ship&&o.id===state.ship.captain.id)continue;
      // A hanging web can enclose the camera even when its visible
      // threads are behind us. Keep spell and combat targeting intact.
      if(!state.combat&&!state.targeting&&o.shape===667&&!o.actor&&!o.movable&&!o.solid)continue;
      if(o.actor&&!overhead&&people.get(o.id)?.cutaway)continue;
      // The cutaway can expose a whole room below a roof or behind
      // a wall. Physical barriers are still tested from eye height.
      if(overhead&&!active&&!footpad)continue;
      if(fallen(o))continue;
      // Rowena's last escort tile can be well beyond the ray even
      // while the player is standing beside her. Test her posed box.
      if(o.z>=state.skipLift)continue;
      if(o!==reunion?.rowena&&(Math.abs(strikeX(o)-state.x)>limit+o.w||Math.abs(strikeY(o)-state.y)>limit+o.d))continue;
      // A follower's coarse box extends under their feet and above
      // their head. Keep the item or raised captive in the crosshairs.
      // Apply the same rule at the exact object a route has aimed
      // at, only on a direct hit until the player looks away or moves.
      if(o.party&&(arrival?.item&&choice?.id===arrival.item&&!state.targeting||
          preferItem(choice,state,ray.direction.y,itemRange())||
          choice&&timeBarrier(choice)&&ray.direction.y>.06&&!state.combat&&!state.targeting))continue;
      if(!(o.door?doors.intersect(o,ray,hit,box):ray.intersectBox(box,hit)))continue;
      const distance=ray.origin.distanceTo(hit);
      if(distance>=near||distance<start)continue;
      const reachable=inReach(o,distance,hit);
      if(overhead&&!reachable)continue;
      // The shoulder camera looks past companions who are standing
      // level with or behind the Avatar. Keep them selectable when
      // there is no door, item or person ahead under the same ray.
      if(o.party&&(offset&&distance<offset+.12||
          o.human&&!state.combat&&!state.targeting&&!companionHit(ray,people.get(o.id)?.model))){
        if(!beside||distance<beside.distance)beside={o,distance};
        continue;
      }
      near=distance;choice=active&&reachable?o:null;
      gateAhead=!!footpad&&!state.combat&&!state.targeting;
    }
    if(choice?.party&&state.combat&&!zoom){
      const foe=closeOpponent(state,yaw,pitch,o=>clearTo(o,state));
      if(foe){screened=foe.obstructed!==0;return foe;}
    }
    if(fixedView&&choice&&occluded(state,eye,ray.at(near,candidate),.01,choice))return null;
    // A follower can stand over loot or in front of a puzzle handle.
    // Apply the shoulder camera's cutaway only for a direct hit.
    if(arrival?.item&&choice?.id===arrival.item&&!state.targeting||
       (choice?.movable||choice?.shape===177||choice?.shape===788)&&!choice.actor&&preferItem(choice,state,ray.direction.y,itemRange())){
      for(const {o,box} of bodies){
        if(o.party&&ray.intersectBox(box,hit)&&ray.origin.distanceTo(hit)<near){
          if(behind){itemDepth=near;break;}
          const entry=people.get(o.id);
          if(entry)entry.model.visible=false;
        }
      }
    }
    if(choice||gateAhead)return choice;
    if(beside&&beside.distance<near&&
       !(fixedView&&occluded(state,eye,ray.at(beside.distance,candidate),.01,beside.o)))return beside.o;
    // For a small miss, aim at the nearest point on the visible object.
    // Re-test that exact ray against scene geometry, including door frames.
    let error=Infinity;
    for(const list of [bodies,solids])for(const {box,o,active} of list){
      if(o.door&&doors.moving(o))continue;
      if(state.ship&&o.id===state.ship.captain.id)continue;
      if(o.actor&&!overhead&&people.get(o.id)?.cutaway)continue;
      if(state.combat&&!o.hostile||fallen(o)||o.downed&&!state.targeting)continue;
      if(!active||!(o.actor||o.movable||o.door||o.container||o.body||o.sign)||o.z>=state.skipLift)continue;
      const range=box.distanceToPoint(overhead?eye:ray.origin);
      if(range>(overhead?limit:near)||range<.1||!fixedView&&range<start)continue;
      const aid=o.actor&&!zoom?talkMargin(state,o,people.get(o.id)?.walking,range):0;
      const extra=state.combat&&!state.ranged?.24:.06+aid;
      if(!ray.intersectBox(margin.copy(box).expandByScalar(extra+(overhead?.1:.042*range)),hit))continue;
      box.clampPoint(hit,candidate);
      const miss=hit.distanceTo(candidate)/(overhead?1:range);
      if(miss>=error)continue;
      const length=ray.origin.distanceTo(candidate);
      if(length>=near||length<start||!inReach(o,length,candidate))continue;
      if(!occluded(state,fixedView?eye:ray.origin,candidate,.01,o)){choice=o;error=miss;}
    }
    if(choice||zoom||!state.combat)return choice;
    return closeOpponent(state,yaw,pitch,o=>clearTo(o,state));
  }
  // Exult confirms each tile after collision and path checks. Interpolate
  // only confirmed steps, adjusting cadence when the Avatar starts running.
  const strideStart=new T.Vector3(),foot=new T.Vector3(),tile=new T.Vector3();
  let stepped=-1,period=.20,cadence=.20,returnView=null,jumpOffset=0,fastStride=false;
  function follow(state,time,dt) {
    const floor=floorHeight?.(state)??state.z*.5;
    if(state.jump) {
      // Interpolate the arc only once. Exult confirms each tile crossing
      // while the continuous position keeps the camera off the stairs.
      jumpOffset=mix(jumpOffset,floor-state.z*.5,Math.min(1,(time-stepped)*9));
      foot.set(state.jumpX,state.jumpZ+jumpOffset,state.jumpY);
      strideStart.copy(foot);
      tile.set(state.x,floor,state.y);
      stepped=time;
      fastStride=false;
      cadence=period=.08;
      eye.copy(foot);eye.y+=1.72;
      return;
    }
    jumpOffset=floor-state.z*.5;
    // Finish this frame's travel toward the last confirmed tile before
    // moving the goal. Reusing the prior frame's foot pauses every step.
    if(!first){
      if(fastStride)advanceTravel(foot,tile,dt);
      else foot.lerpVectors(strideStart,tile,Math.min(1,(time-stepped)/period));
    }
    if(tile.x!==state.x||tile.z!==state.y||tile.y!==floor) {
      tile.set(state.x,floor,state.y);
      const interval=time-stepped;
      if(first||foot.distanceToSquared(tile)>9) foot.copy(tile);
      const remaining=strideRemaining(foot,tile);
      // Finish the current stride at its original pace when T is toggled.
      // Accelerated steps must not change the normal walk/run estimate.
      const walking=!state.ship&&!state.wizardEye&&remaining>0;
      fastStride=walking&&state.passingTime;
      if(!walking){
        if(interval>.05&&interval<.33)period=mix(period,interval,.52);
        else if(interval>=.33)period=.2;
        cadence=period;
      }else if(!fastStride){
        const stride=playerStride(cadence,interval,remaining,state);
        cadence=stride.cadence;
        period=stride.duration;
      }
      strideStart.copy(foot);
      stepped=time;
    }
    // Exult's frame timer can stay active during a conversation. Only a
    // change of map elevation should raise or lower the player's viewpoint.
    eye.copy(foot);eye.y+=1.72;
  }
  // A seated speaker or a working smith cannot turn to face a visitor
  // behind them. Cut to a clear angle, then restore the view.
  let seatShot;
  function portraitCamera(person,entry,state,close,seated,cage){
    const {model}=entry;
    const v=model.position,toward=atan2(state.x-v.x,state.y-v.z);
    const standing=close&&!seated&&!cage;
    const seat=seated&&findSeat(chairs,person,person.frame,entry.seat);
    const face=cage?.yaw??(standing?toward:idleAngle(person,seat)),angle=toward-face;
    if(!cage&&!close&&cos(angle)>.35)return null;
    probe.origin.copy(v);
    if(cage)probe.origin.set(cage.x,v.y,cage.z);
    probe.origin.y+=model.userData.eyeHeight||1.3;
    const side=sin(angle)<0?-1:1;
    // Look for a clear angle on the speaker's side of any obstruction.
    // Only a standing speaker can turn all the way around to face us.
    // Keep clear of the west wall when looking down the cage from its foot.
    const turns=cage ? [cos(face)<-.9 ? .45 : .78,.92,-1.39]
      : standing ? [0,.7,-.7,1.4,-1.4,2.1,-2.1,PI] : [.92*side,-.92*side,.42*side,-.42*side,0];
    for(const turn of turns){
      probe.direction.set(sin(face+turn),standing?.04:.158,cos(face+turn)).normalize();
      let distance=cage?3.3:1.85;
      for(const {box,o} of [...solids,...bodies]){
        if(o.id===person.id||!o.solid||o.z>=state.skipLift)continue;
        if(probe.intersectBox(box,hit))distance=Math.min(distance,probe.origin.distanceTo(hit)-.26);
        if(distance<1.05)break;
      }
      if(distance>=(cage?2.1:1.05))return {id:person.id,eye:probe.at(distance,new T.Vector3()),turn,yaw,pitch,
        facing:standing?face+turn:undefined};
    }
    return null;
  }
  let samples=0,total=0,lastStage=false,freeLook=false,incantation,raise=0,point=0,forgeSpell=0,reunion;
  let streetShot=false,forgeWide=false,waitingForCast;
  function waitForFit(fit){
    if(fit&&fit.fitted==null)(waitingForCast??=[]).push(fit.ready);
  }
  function render(state,time,dt,dialogue,intro,zoom=false,charge=0,routeSteps,leg,context={}) {
    cinematics?.beginFrame();
    conversationFaces=null;
    const heldFrame=!!waitingForCast;
    waitingForCast=null;
    const track=1-Math.exp(-dt*12);
    const delivery=conversation(dialogue,state,time,looking);
    const {shot,speech}=delivery;
    const stage=ritualStage(state);
    const forge=forgeCaster(state),forgeShot=forge&&!dialogue.lookAround;
    const casting=forge&&(forge.frame&15)===15;
    // The spell can finish while the last portrait is still held.
    // Stay wide until the next exchange or the script releases the camera.
    if(!forgeShot||dialogue.active)forgeWide=false;
    else if(casting)forgeWide=true;
    forgeSpell=mix(forgeSpell,casting?1:0,1-Math.exp(-dt*6));
    if(!stage?.caster)incantation=undefined;
    else if(dialogue.active)incantation??=dialogue.lineId;
    const line=incantation==null?-1:dialogue.lineId-incantation;
    raise=mix(raise,line>=0&&line<4?1:0,1-Math.exp(-dt*5));
    point=mix(point,line>=2&&line<4?1:0,1-Math.exp(-dt*6));
    if(!lastStage)freeLook=false;
    if(stage&&looking)freeLook=true;
    lastStage=!!stage;
    illuminateCore(stage,time);
    looking=false;
    // Bark NPC numbers can coincide with the Hydra and golem portraits.
    const face=shot??(dialogue.bark?null:dialogue.face);
    const hydra=hydraPortrait(face)&&state.objects.find(o=>o.actor&&o.shape===381&&o.npc===149);
    const shrine=!stage&&!dialogue.lookAround&&shrineView(shot,dialogue.portraitFrame,state,fixed?.objects);
    const mirror=!stage&&!dialogue.lookAround&&mirrorView(shot,state,fixed?.objects);
    // In the chamber, shot 291 is Hook's actor (portrait 273). Only a
    // portrait number can identify Arcadion in the gem or sword.
    const arcadion=!stage&&!delivery.chamber;
    const bond=arcadion&&bondPortrait(shot,dialogue);
    const stone=arcadion&&!bond&&gemPortrait(shot,dialogue);
    const golem=(face===288||face===289)&&state.objects.find(o=>o.actor&&o.golemFace===face);
    const dragon=face===293&&!state.map&&state.objects.find(o=>dragonSpeaker(o,dialogue.concession));
    const mage=face===286&&!state.map&&state.objects.find(castleMage);
    const conceding=dragon&&dragon.hp<=0;
    const actor=delivery.barker??conversationActor(face,state,delivery,dialogue.targetId);
    const speaker=stage?.caster??(!shrine&&!mirror&&!stone&&!bond&&(hydra||golem||dragon||mage||actor));
    // The original Ambrosia trigger starts the exchange just past the
    // secret door, while the three heads may still be across the hall.
    const wasStreet=streetShot;
    streetShot=!!state.quake?.opening&&!dialogue.lookAround;
    // A script can hand the conversation to someone across the room
    // or behind a wall, well outside the normal interaction radius.
    const exchange=dialogue.multiple&&actor&&actor===speaker&&actor.z<state.skipLift&&
      !delivery.chamber&&!intro&&!state.ship&&!state.vision;
    const focus=!streetShot&&!stage&&!dialogue.lookAround&&shot!==null&&speaker&&
      (delivery.prison||exchange||hypot(state.x-speaker.x,state.y-speaker.y)<(delivery.chamber?42:hydra?27:dragon?20:13));
    const wasPair=reunion?.framed;
    reunion=stageReunion(reunion,state,dialogue,context.statement,speaker,focus,heldFrame?0:dt,reduceMotion.matches);
    const pair=reunion?.framed?reunion:null;
    const partner=pair&&(speaker===pair.trent?pair.rowena:pair.trent);
    const seated=focus&&!pair&&speaker.human&&(speaker.frame&15)===10&&!state.ship;
    // The camera holds its shot across click waits and changes of speaker.
    const conversationShot=dialogue.active||shot!=null||streetShot||intro;
    const boat=ferry?.animate(state.objects.find(o=>o.id===ferry.id),time);
    // Usecode 009B asks for portrait 285. Its speaker has no actor entry.
    const ferryman=boat&&!stage&&!dialogue.lookAround&&shot===285&&hypot(state.x-boat.x,state.y-boat.z)<13;
    const lord=architecture.userData.timeLord;
    // Like the Ferryman, portrait 284 has no live actor. Only cut to
    // the cell at the shrine, never during a remote summons.
    const captive=lord&&!stage&&!dialogue.lookAround&&shot===284&&
      hypot(state.x-lord.position.x,state.y-lord.position.z)<10;
    // Keep the overhead lens through the gaps between pages. The actor
    // still turns, gestures and gets its detailed face in the world.
    // Leave dedicated scenes (rituals, visions, etc.) to their own cameras.
    const overheadTalk=mode==='isometric'&&state.hero&&(dialogue.active||shot!=null)&&
      !(intro||streetShot||stage||forgeShot||pair||delivery.chamber||shrine||mirror||ferryman||
        captive||remoteCounsel(shot,dialogue,captive)||stone||bond||placement||state.ship||
        state.targeting||state.wizardEye||state.boarding);
    let cut=streetShot!==wasStreet||!!pair!==!!wasPair;
    const fixedShot=shrine?shrine.id:mirror?mirror.id:captive?lord.uuid:ferryman?ferry.id:null;
    const closeUp=focus&&!pair&&(delivery.prison||exchange);
    // Use the eye colour change for the cut, even if the patrol is
    // paused on a raised hammer before the quest flag is set.
    const trent=shot===142?speaker:null;
    const listening=trent?.acceptedRing?trent:null;
    const atCage=trent&&!listening&&!pair&&!state.reunited&&people.get(trent.id)?.cage;
    const smith=focus&&atCage;
    const acting=delivery.smith;
    const portrait=!overheadTalk&&(seated||closeUp||smith);
    if(seatShot&&seatShot.id!==(fixedShot??(portrait?speaker.id:null))){
      ({yaw,pitch}=seatShot);seatShot=null;cut=true;
    }
    if(fixedShot!=null&&!seatShot){
      seatShot={id:fixedShot,yaw,pitch};
      cut=true;
    }else if(portrait&&!seatShot&&people.has(speaker.id)){
      seatShot=portraitCamera(speaker,people.get(speaker.id),state,closeUp,seated,smith);
      cut=!!seatShot;
    }
    const hull=state.ship&&motion?.(state.ship,time,state.helmOffset,state.sailingBearing);
    const seatShift=ferrySeat(state.hero,boat);
    const chair=!seatShift&&playerSeat(chairs,state);
    const spiritLights=[];
    workshop.stroke(dt);
    if(boat){
      ferry.boatman.update(time,dt,dialogue,state.x-boat.x,state.y-(boat.z-2),reduceMotion.matches,
        shot===285?delivery:undefined);
      const x=boat.x+.5-ferry.base,shift=x-ferry.model.position.x;
      ferry.model.position.x=x;
      if(shift)for(const {box,o} of ferry.boxes){
        box.min.x+=shift;box.max.x+=shift;o.x+=shift;
      }
      for(const lamp of ferry.lights){
        lamp.x+=shift;
        lamp.wispPower=lamp===ferry.lights[0] ? .29 : 2.62+.19*sin(time*2.4+lamp.z);
        spiritLights.push(lamp);
      }
    }
    // The chase camera is well beyond the reach of a targeting ray.
    const fromDeck=deckView||state.targeting;
    if(hull&&state.targeting&&!deckView&&!shipPose) {
      shipPose={yaw,pitch};
      pitch=-.06;
    } else if(shipPose&&!state.targeting) {
      ({yaw,pitch}=shipPose);
      shipPose=null;
    }
    if(hull) {
      vessel.position.set(hull.x,hull.y,hull.z);
      vessel.rotation.y=hull.offset+(vesselHeading-state.ship.dir)*PI/2;
      weather.deck.move(vessel);
    }
    for(const {entry} of fallen.values())entry.model.userData.falling?.(reduceMotion.matches?1:dt);
    hands.begin(time);
    const overheard=!stage&&!dialogue.active&&!dialogue.bark&&!state.combat&&(context.nearby??state.nearby);
    for(const entry of people.values()) {
      const {model,o,destination,pose,advance,prints,contact,anchor,seatOffset}=entry;
      const aboard=hull&&o.aboard;
      const bench=ferrySeat(o,boat);
      if(aboard||bench)anchor.copy(destination);
      const joining=state.quake?.opening&&o.npc===1;
      const move=advance(destination,model.rotation.y,time,dt,joining,o.party);
      const holding=reunion&&(o===reunion.trent||o===reunion.rowena);
      move.bearing=0;
      const press=meleeStep(entry,people,solids,move,dt);
      if(holding)move.travel=0;
      const walking=move.travel>0;
      entry.walking=walking;
      const frame=holding?0:pose?pose(o.frame,time,!walking&&entry.seat&&o.schedule===16):o.frame;
      // A conversation can catch Trent between patrol stops. Stage him
      // at the nearest rib for the cut, leaving his actual path intact.
      const inShot=atCage&&speaker===o;
      const working=entry.cage?.near&&listening!==o&&!walking&&!pair&&!state.reunited&&[3,4,7,15].includes(frame&15);
      const cage=(inShot||working)&&entry.cage;
      const seat=!walking&&!aboard&&!bench&&findSeat(chairs,o,frame,entry.seat);
      entry.seat=seat;
      const sleeping=!walking&&!aboard&&!bench&&(frame&15)===13&&entry.bed;
      entry.sleeping=sleeping;
      if(bench)seatOffset.set(boat.x+.5-boat.at,0,bench);
      else if(aboard) {
        const sit=(frame&15)===10?.86:0;
        seatOffset.set(-sin(o.facing*PI/4)*sit,0,cos(o.facing*PI/4)*sit);
      } else if(cage)seatOffset.lerp(candidate.set(cage.x-anchor.x,0,cage.z-anchor.z),inShot?1:1-Math.exp(-dt*5));
      else if(entry.cage)seatOffset.multiplyScalar(move.warp||!entry.cage.near||listening===o?0:Math.exp(-dt*6));
      else if(seat)seatOffset.lerp(candidate.set((seat.x-o.x)*.86,0,(seat.y-o.y)*.86),track);
      else seatOffset.multiplyScalar(move.warp?0:1-track);
      model.position.copy(press?.position??anchor).add(seatOffset);
      if(acting?.pace&&speaker===o&&!pair){
        model.position.x+=.38*acting.pace*cos(model.rotation.y);
        model.position.z-=.38*acting.pace*sin(model.rotation.y);
      }
      if(entry.cage?.box&&!holding){
        const box=entry.cage.box;
        box.getCenter(candidate);
        box.translate(candidate.subVectors(model.position,candidate).setY(0));
      }
      if(sleeping)model.position.copy(sleeping);
      if(aboard)onDeck(model.position,state.ship,hull);
      // An actor on the next storey can otherwise show through a cutaway
      // ceiling, even though the floor already blocks picking and speech.
      model.visible=!(o.z>=state.skipLift||aboard&&o===state.ship.captain&&fromDeck);
      if(entry.preparing&&!aboard&&!state.targeting&&!o.party&&!o.hostile&&speaker!==o&&
        (hull&&state.ship.z===10||Math.max(Math.abs(o.x-state.x),Math.abs(o.y-state.y))>26))model.visible=false;
      const framed=focus&&speaker===o||streetShot&&joining;
      const side=o.npc===144?1:-1;
      if(holding){
        const spread=mix(.64,.227,reunion.close);
        model.position.set(reunion.x+side*spread*cos(reunion.yaw),reunion.y,reunion.z-side*spread*sin(reunion.yaw));
      }
      const dx=state.x-model.position.x,dz=state.y-model.position.z;
      const station=o.schedule===13?workshop.station(o,state.objects):undefined;
      const bearing=overheard?.length&&!walking&&!framed&&!seat&&!bench&&!press&&!cage&&!station&&!holding?
        overheardBearing(o,frame,overheard,state.players,people):undefined;
      let desired=idleAngle(o,seat);
      if(o.incomingMs>=0&&!seat)desired=atan2(dx,dz);
      else if(press)desired=press.yaw;
      else if(cage)desired=cage.yaw;
      else if(walking&&listening!==o)desired=move.heading;
      else if(framed&&!seat&&!bench)desired=seatShot?.facing??atan2(dx,dz)+(model.userData.headPoint?(conceding?.15:.61):0);
      else if(bearing!=null)desired=bearing;
      // Turn the model after its last stride. Exult still needs the
      // original facing to decide which way to pace on the next step.
      else if(o.talkPause&&!walking&&!seat&&!bench)desired=atan2(dx,dz);
      else if(station?.shape===719&&o.tool===994&&o.stock){
        const water=waterContact(station,o);
        desired=atan2(water.x-o.x,water.z-o.y);
      }
      model.rotation.y=holding?reunion.yaw-side*mix(1.35,1.06,reunion.close):listening===o&&cut?desired:
        sleeping?sleeping.yaw:aboard?idleAngle(o)+hull.offset:turn(model.rotation.y,desired,walking?1-Math.exp(-dt*19):track);
      if(entry.captain){
        poseCaptain(entry.captain,state,frame,time,dt);
        continue;
      }
      move.yaw=model.rotation.y;
      move.surfaces=treads(press?.position??anchor);
      if(contact)contact.visible=model.visible&&(!prints||!move.surfaces);
      const headTurn=(bearing??atan2(dx,dz))-model.rotation.y;
      const context={actor:o,hour:state.hour,distance:hypot(dx,dz),watch:atan2(sin(headTurn),cos(headTurn)),move,greeting:0};
      if(sleeping)context.inBed=true;
      if(model.userData.collapse&&reduceMotion.matches)context.reduceMotion=true;
      if(state.opening&&o.npc===1&&o.shape===465)context.opening=true;
      if(state.quake&&o.human&&context.distance<14)context.quake=state.quake;
      if(o.shape===337)context.objects=state.objects;
      if(holding)context.reunion=reunion;
      if(station)context.station=station;
      if(entry.greeted!=null){
        const age=time-entry.greeted;
        if(age>=2||state.combat||!greetingAnimal(o))entry.greeted=null;
        else context.greeting=greetingWeight(age);
      }
      context.battle=battlePose(entry,state,dt);
      if(cage){
        const talking=inShot&&(dialogue.active||state.locked);
        entry.stroke??=hammerStroke();
        context.hammer=entry.stroke(frame,dt,talking,inShot?acting:null);
        if(context.hammer.hit)workshop.hammer(cage.point,talking);
      }else if(entry.stroke&&listening!==o)entry.stroke=undefined;
      if(o===stage?.caster)context.casting={raise,point};
      if(o===stage?.caster&&o.shape===528&&(o.frame&15)===12)context.actor={...o,hp:0};
      if(o===forge)context.casting={raise:forgeSpell,point:0};
      if(speaker===o&&!stage)context.delivery=delivery;
      else if(o===stage?.caster&&o.shape===154&&delivery.jaw!=null){
        // The Core ritual directs the arms and head independently of speech.
        const {mouth,jaw,spread,contact}=delivery;
        context.delivery={mouth,jaw,spread,contact};
      }else if(!stage&&delivery.reactions?.[o.npc])context.delivery=delivery.reactions[o.npc];
      const nearby=!stage&&!context.delivery&&dialogue.voice?.nearbyLevel?.(o.id);
      if(nearby)context.delivery=nearby;
      if(o===dragon&&conceding){
        context.conceding=true;
        context.offering=dialogue.active&&dialogue.choosing;
      }
      if(o===hydra&&dialogue.active&&!dialogue.choosing)
        context.hydra={face,line:dialogue.line,id:dialogue.lineId};
      if(framed&&model.userData.talkingPortrait)context.viewer=seatShot?.eye??eye;
      if(framed&&seatShot)context.seatTurn=seatShot.turn;
      hands.perform(entry,context,state,time,dt,framed||listening===o||sleeping||holding||aboard||context.casting);
      model.userData.animate(time+(o.id%11),move.travel>0,speaker===o?speech:nearby?.speech??0,frame,framed,context);
      hands.pose(model,context);
      if(model.userData.castId||model.userData.monsterId){
        // A distant speaker can have a line without a camera close-up.
        // Watch the same fit that the creature requested during animate.
        const fit=modelAppearance(entry,framed,monsterDistance(framed,context));
        // A click on a newly arrived NPC can hold the preceding frame.
        // Keep that frame free of a temporary face within talking reach.
        const arriving=fit&&fit.fitted==null&&context.distance<=5&&!state.combat&&!o.hostile;
        if(model.visible&&!fit?.fitted&&(conversationShot||arriving)){
          model.visible=false;
          // Background figures never delay a cut. Both faces matter in
          // the reunion, even though only one person is speaking.
          if(conversationShot&&(framed||partner===o||speaker===o||intro&&(o.npc===1||o.npc===11)))waitForFit(fit);
        }
      }
      if(model.visible&&model.userData.radiance)spiritLights.push(model.userData.radiance);
      // A tight shadow under each planted boot keeps contact readable in
      // diffuse light and on GPUs where the sun shadow map is disabled.
      if(prints)for(const {patch,sole} of prints) {
        const size=Math.max(0,1-(sole.y-sole.ground)*7);
        patch.visible=model.visible&&!isProne(o)&&context.distance<13&&size>.05;
        if(patch.visible){
          patch.position.set(sole.x,sole.ground+.026,sole.z);
          patch.scale.set(.29*size,1,.52*size);
        }
      }
    }
    hands.end(state);
    const eyeChanged=!!state.wizardEye!==!!returnView;
    if(eyeChanged) {
      if(state.wizardEye) {
        returnView={yaw,pitch};
        if(state.vision){returnView.frame=visionFrame(state);yaw=returnView.frame.yaw??-1.28;pitch=returnView.frame.pitch??-1.04;}
        else pitch=state.dungeon?-.29:-.56;
      } else {
        ({yaw,pitch}=returnView);
        returnView=null;
      }
      // Do not interpolate through walls when returning from a scout.
      tile.set(state.x,state.z*.5,state.y);
      strideStart.copy(tile);foot.copy(tile);
      stepped=time;cadence=period=state.wizardEye?.08:.20;
    }
    if(seatShift||chair){
      // Start the next rendered stride at the chair, without changing
      // the engine tile used for walking, interaction and saves.
      tile.set(chair?chair.x:state.x,state.z*.5,chair?chair.z:state.y);
      strideStart.copy(tile);
      foot.copy(tile);
      if(seatShift){foot.x+=boat.x+.5-boat.at;foot.z+=seatShift;}
      eye.copy(foot);eye.y+=1.36;
    }else follow(state,time,dt);
    const clearance=placement&&!state.locked&&!state.jump?placement.eyeRise(eye):0;
    rise=mix(rise,clearance,1-Math.exp(-dt*12));
    eye.y+=placement?Math.min(clearance,rise):rise;
    let fov=zoom?fieldOfView*.55:fieldOfView,portraitDepth=0;
    if(state.vision) {
      // Orbit the script's focus, keeping its ground level in frame.
      // No navigation, scouting movement or change of Avatar pose.
      pitch=T.MathUtils.clamp(pitch,-1.48,-.56);
      const frame=returnView.frame;
      const radius=frame.span*.5;
      const distance=radius/Math.sin(fieldOfView*PI/360)/Math.min(1,camera.aspect);
      eye.set(frame.x-distance*sin(yaw)*cos(pitch),.9-distance*sin(pitch),frame.z+distance*cos(yaw)*cos(pitch));
    } else if(state.wizardEye) {
      eye.y+=state.dungeon?.45:6.8;
    } else if(hull) {
      if(fromDeck) {
        eye.copy(people.get(state.ship.captain.id).model.position);
        eye.y+=1.39;
      } else {
        pitch=T.MathUtils.clamp(pitch,-1.31,-.17);
        // Reserve space underneath the stern for the helm prompts.
        const range=Math.min(33,(state.ship.carpet?15:24)*Math.max(1,Math.tan(65*PI/360)/Math.tan(fieldOfView*PI/360),1.14/camera.aspect));
        const radius=range*cos(pitch);
        eye.set(hull.x-sin(yaw)*radius,hull.y+1.5-range*sin(pitch),hull.z+cos(yaw)*radius);
      }
    } else if(streetShot) {
      // Recruitment sends Iolo across the road in a few native ticks.
      // Stay on the Avatar's side of the street and let him enter frame.
      yaw=-1.26;
      pitch=-.19;
      fov=54;
    } else if(intro) {
      // The original arrival sequence keeps the Avatar invisible. Follow
      // its live actors from the road until the script gives control back.
      const iolo=state.objects.find(o=>o.npc===1),petre=state.objects.find(o=>o.npc===11);
      if(iolo&&petre) {
        const progress=T.MathUtils.smoothstep(intro,0,19);
        const target=dialogue.face===11?petre:iolo;
        const pullBack=T.MathUtils.smoothstep(intro,23,27);
        aim.set(mix(iolo.x,target.x,progress*.6),1.23,mix((iolo.y+petre.y)/2,target.y,progress*.54));
        eye.set(mix(state.x,iolo.x+3.4,progress*(1-pullBack)),mix(2.75,1.52,progress),state.y-.1);
        if(!dialogue.lookAround) {
          yaw=turn(yaw,atan2(aim.x-eye.x,eye.z-aim.z),first?1:1-Math.exp(-dt*2.6));
          pitch=mix(pitch,Math.atan((aim.y-eye.y)/Math.max(1,eye.distanceTo(aim))),track);
        }
        fov=53;
      }
    } else if(stage&&!freeLook) {
      fov=ritualCamera(stage,eye,aim,camera.aspect);
      if(stage.caster){
        // The Core's point light usually falls short of the far side
        // of the pedestal. Catch its reflection on the caster's hands.
        const light=aim.clone().lerp(eye,.39);
        light.y=1.96;
        light.spellTint=new T.Color(0xaacfff);
        light.spellPower=stage.caster.shape===528?3.2:.94+.38*point+.105*sin(time*7);
        spiritLights.push(light);
      }
      yaw=turn(yaw,atan2(aim.x-eye.x,eye.z-aim.z),track);
      pitch=mix(pitch,Math.atan2(aim.y-eye.y,hypot(aim.x-eye.x,aim.z-eye.z)),track);
    } else if(forgeShot) {
      // Stay beneath the low ceiling. Show the room emerging behind
      // the caster, then cut back to his face for the next exchange.
      const speak=shot===286&&!forgeWide;
      eye.set(forge.x+(speak?.67:-.62),speak?1.63:2.04,forge.y+(speak?1.97:4.57));
      yaw=Math.atan2(forge.x-eye.x,eye.z-forge.y);
      pitch=speak?-.069:-.15;
      fov=speak?36:61;
      portraitDepth=speak?1.96:0;
      const light=new T.Vector3(forge.x+.43,1.99,forge.y+1.05);
      light.spellTint=new T.Color(0xa8dfff);
      light.spellPower=.34+forgeSpell*(1.28+.18*sin(time*7));
      spiritLights.push(light);
    } else if(mirror) {
      eye.set(mirror.x,1.69,mirror.z);
      yaw=mirror.yaw;pitch=mirror.pitch;
      fov=T.MathUtils.clamp(44/Math.min(camera.aspect,1),44,72);
      portraitDepth=1.55;
    } else if(shrine) {
      eye.set(shrine.x,2.01,shrine.z);
      yaw=shrine.yaw;pitch=shrine.pitch;
      fov=T.MathUtils.clamp(37/Math.min(camera.aspect,1),37,63);
      portraitDepth=2;
      const {target:k}=shrine;
      const light=new T.Vector3(k.x+1.18*k.dx-.55*k.dy,2.33,k.y+1.18*k.dy+.55*k.dx);
      light.spellTint=new T.Color(k.frame===16?0xabcfff:k.frame===15?0xffb095:0xffdd92);
      light.spellPower=.56+.26*speech;
      spiritLights.push(light);
    } else if(captive) {
      const v=lord.position;
      yaw=atan2(v.x-state.x,state.y-v.z);
      eye.set(v.x-2.2*sin(yaw),v.y+1.69,v.z+2.2*cos(yaw));
      pitch=.014;fov=41;
      portraitDepth=2.05;
    } else if(ferryman) {
      eye.set(boat.x+.25,2.21,boat.z-.09);
      yaw=-.153;pitch=-.04;fov=49;
      portraitDepth=1.53;
    } else if(pair) {
      // Match the cinematic's last frame for either speaker, including
      // when the Avatar is standing too close for both faces to fit.
      const distance=pair.range;
      eye.set(pair.x+sin(pair.yaw)*distance,pair.y+1.72,pair.z+cos(pair.yaw)*distance);
      yaw=-pair.yaw;pitch=-atan2(.16,distance);
      portraitDepth=distance;
      fov=Math.min(92,360/PI*atan2(Math.max(.68,.8/camera.aspect),distance));
    } else if(focus&&!overheadTalk) {
      if(seatShot)eye.copy(seatShot.eye);
      if(conceding)eye.y=1.05;
      const lead=people.get(speaker.id)?.model;
      let v=lead?.position??center(speaker);
      if(smith)v=aim.set(smith.x,v.y,smith.z).lerp(smith.point,.41).setY(v.y);
      // Frame his eyes and working hand during the directions.
      const close=smith&&acting?.eyes&&!reduceMotion.matches?acting.close:0;
      if(close){
        candidate.copy(acting.eyes).applyQuaternion(lead.quaternion).add(lead.position);
        candidate.y-=lead.userData.eyeHeight;
        v.lerp(candidate,close);
      }
      const facePoint=lead&&(lead.userData.headPoint??(golem?aim.set(0,lead.userData.eyeHeight,.29):null));
      if(facePoint){
        // Frame the speaking animal in three-quarter view. Back up only
        // through clear space when the player's eye is against the muzzle.
        probe.direction.subVectors(eye,v).setY(0);
        let room=(dragon?3.35:2.84)-probe.direction.length();
        if(room>0){
          probe.direction.normalize();probe.origin.copy(eye);
          for(const {o,box} of solids){
            if(o.solid&&o.z<state.skipLift&&probe.intersectBox(box,hit))
              room=Math.min(room,eye.distanceTo(hit)-.22);
          }
          eye.addScaledVector(probe.direction,Math.max(0,room));
        }
        v=aim.copy(facePoint).applyQuaternion(lead.quaternion).add(v);
      }
      const dx=v.x-eye.x,dz=v.z-eye.z;
      let d=Math.max(.2,hypot(dx,dz));
      // Cut between the five speakers instead of sweeping a long lens
      // across the chamber. Move up on the Avatar's own sightline to
      // keep the actors on the far side out of the dungeon haze.
      if(delivery.chamber)cut=true;
      const dolly=delivery.chamber?2.25:speaker===hydra?4.15:dragon?3.4:Infinity;
      if(d>dolly){
        eye.x=v.x-dx*dolly/d;
        eye.z=v.z-dz*dolly/d;
        d=dolly;
      }
      yaw=turn(yaw,atan2(dx,-dz),cut?1:track);
      const height=facePoint?0:lead?.userData.eyeHeight??1.7;
      const dy=v.y+height-eye.y;
      // In a one-on-one exchange put the eyes above centre and keep
      // the mouth clear of the text. Wide shots retain their group framing.
      const human=speaker.human||dialogue.face===258||dialogue.face===259;
      const single=human&&lead?.userData.talkingPortrait&&!facePoint&&!delivery.chamber;
      const margin=seatShot||speaker.headgear ? .465 : .381;
      const halfSpan=single ? T.MathUtils.clamp(.27/camera.aspect,margin,.585) : .585;
      const belowEyes=smith ? mix(.56,.19,close) : golem ? .245 : conceding ? .18 : facePoint ? .035
        : human ? (single ? .30*halfSpan : .176) : .255;
      pitch=mix(pitch,Math.atan2(dy-belowEyes,d),cut?1:track);
      // Maintain headroom for a seated or elevated speaker. Focus on
      // their visible face, which is closer than the foot of the model.
      portraitDepth=Math.max(.2,hypot(d,dy)-.08);
      fov=T.MathUtils.clamp(human?360/PI*Math.atan2(halfSpan,portraitDepth):92/d,8,68);
      if(smith){
        const span=mix(1.24,.6,close);
        fov=T.MathUtils.clamp(360/PI*Math.atan2(Math.max(span,span*1.07/camera.aspect),d),10,82);
      }
      if(facePoint){
        const span=dragon?.89+.28*Math.max(0,1.5-lead.userData.eyeHeight):speaker.shape===375?.96:.83;
        fov=T.MathUtils.clamp(360/PI*Math.atan2(span,portraitDepth),10,74);
      }
      if(speaker===hydra){
        // Keep the listeners in view when the active portrait changes.
        portraitDepth=Math.max(.2,hypot(d-.98,dy));
        fov=T.MathUtils.clamp(360/PI*Math.atan2(Math.max(.89,1.45/camera.aspect),portraitDepth),8,77);
      }
    }
    // A portrait can outlast Exult's click wait between pages. Keep the
    // camera and its lantern at eye level until the shot releases.
    const close=!!(dialogue.active||portraitDepth>0||delivery.chamber||intro||streetShot||placement||
      hull||state.targeting||state.wizardEye||stage||forgeShot||state.boarding);
    const followHero=!!(overheadTalk||mode!=='first'&&state.hero&&!close&&!zoom);
    const overhead=mode==='isometric'&&followHero;
    // The lens can sink during a knockout without changing mouse aim,
    // saved pitch or the height used to resolve terrain and collisions.
    const down=state.recovery&&state.hp<=0;
    fallTime=close?0:T.MathUtils.clamp(fallTime+dt*(down?1.34:-1.9),0,1);
    const fall=T.MathUtils.smoothstep(fallTime,0,1);
    const dip=reduceMotion.matches?0:fall;
    if(focused){
      const foe=!close&&!zoom&&focusOpponent(state,yaw,0,o=>clearTo(o,state),focused);
      if(!foe)focused=0;
      else {
        // Follow interpolated feet instead of snapping a whole tile at once.
        // Aim down the shoulder camera's displaced sight line in third person.
        const dx=candidate.x-eye.x,dz=candidate.z-eye.z,range=Math.max(.5,hypot(dx,dz));
        const right=offset&&followHero&&!overhead?(camera.position.x-eye.x)*cos(yaw)+(camera.position.z-eye.z)*sin(yaw):0;
        const heading=arrivalBearing(atan2(dx,-dz),range,Math.min(range*.48,Math.max(0,right)));
        if(overhead)iso.point(heading,range,candidate.y-foot.y);
        const rate=overhead?1:1-Math.exp(-dt*12);
        yaw=turn(yaw,heading,rate);
        pitch=mix(pitch,atan2(candidate.y-eye.y-(followHero&&!overhead?.16:0),range),rate);
      }
    }
    if(!followHero&&!arrival?.item||state.combat||state.locked||routeSteps||
        arrival&&(arrival.x!==state.x||arrival.y!==state.y))
      arrival=null;
    const changed=behind!==followHero;
    if(changed)chase.reset();
    behind=followHero;
    if(hero&&!matchesAvatar(hero,state.hero)){
      hero.dispose();hero=null;
    }
    if(hero)hero.model.visible=false;
    offset=0;
    let lensPitch=pitch;
    if(!behind)eye.y-=1.23*dip;
    // Fit the hidden Avatar during initial loading. Otherwise a first-person
    // player's first wide shot builds the whole outfit on the cut itself.
    if(first&&!behind&&!hero&&state.hero&&cinematics&&!reduceMotion.matches)poseHero(false);
    if(overhead){
      iso.pose(foot);
      lensPitch=iso.pitch;
      doors.animate(dt,eye,iso.yaw,reduceMotion.matches);
      poseHero(true);
    } else if(behind){
      // Sweep the shoulder against the same leaf angle we draw this frame.
      doors.animate(dt,camera.position,yaw,reduceMotion.matches);
      const followPitch=mix(pitch,-.41,dip);
      const p=chase.pose(eye,yaw,followPitch,dt,fieldOfView,camera.aspect,arrival?.close,
        state.combat&&!state.recovery,focused?eye.distanceTo(candidate):0,fixedCamera);
      camera.position.copy(p);offset=p.distance;
      if(offset)lensPitch=(p.pitch??followPitch)-dip*Math.atan2(1.34,Math.max(1.85,p.distance));
      poseHero(p.visible);
    } else if(first||changed||cut||eyeChanged||hull||seatShift||camera.position.distanceTo(eye)>7)camera.position.copy(eye);
    else camera.position.lerp(eye,1-Math.exp(-dt*(stage?6:intro?13:32)));
    function poseHero(visible){
      if(!hero){hero=createAvatar(state.hero,compact);scene.add(hero.model);}
      hero.model.visible=visible;
      if(seatShift||chair){
        // Animate relative to the moving deck so the Avatar stays seated.
        if(seatShift){candidate.copy(foot);candidate.x-=boat.x;}
        const facing=chair?chair.yaw:idleAngle(state.hero);
        hero.pose(state,seatShift?candidate:foot,PI-facing,time,dt,treads,charge);
        hero.model.position.copy(foot);
        hero.model.rotation.y=facing;
      }else{
        hero.pose(state,foot,yaw,time,dt,treads,charge,arrival,
          !state.recovery&&!charge&&!state.guard&&!state.attackMs&&!state.jump&&magic.gesture(time),fall);
        if(!behind){
          // At eye level turning the camera also turns the player.
          hero.model.rotation.y=PI-yaw;
          const head=hero.model.userData.rig?.head;
          if(head)head.rotation.x-=T.MathUtils.clamp(pitch,-.6,.6);
        }
      }
    }
    // Look underneath the rug without changing the stored seat, aim,
    // course or field-of-view preference. Keep the projected footprint
    // centred while the normal hull interpolation carries us forward.
    const surveying=hull&&state.checkGround&&!state.targeting;
    if(surveying){
      const height=hull.y-2.2,back=height*.31;
      camera.position.set(hull.x-back*sin(yaw),height,hull.z+back*cos(yaw));
      lensPitch=-atan2(height,back);
      fov=Math.max(55,Math.min(90,atan2(9,height*camera.aspect)*360/PI));
    }
    showGround(surveying?state.ship:null,time);
    const halfHeight=overhead?iso.scale:0;
    if(camera.halfHeight!==halfHeight||Math.abs(camera.fov-fov)>.02) {
      camera.fov=streetShot!==wasStreet||pair?fov:mix(camera.fov,fov,track);
      camera.updateProjectionMatrix(halfHeight);
    }
    if(!overhead&&!offset&&dip){
      // A retracted shoulder boom is placed directly at the eye.
      if(behind)camera.position.y-=1.23*dip;
      lensPitch=mix(pitch,-.12,dip);
    }
    const bearing=overhead?iso.yaw:yaw,roll=overhead||offset?0:.19*dip;
    camera.rotation.set(lensPitch,-bearing,roll,'YXZ');
    camera.updateMatrixWorld();
    workshop.update(camera,state,time,dt,spiritLights);
    beams.update(state,time,spiritLights);
    // The shoulder tracks the rendered feet. Clear the rest of the
    // confirmed stride only while the player has an on-foot view.
    const cutawayTarget=behind?foot:close||state.jump?null:tile;
    for(const entry of people.values())applyCameraCutaway(entry,camera.position,cutawayTarget,bearing,behind,
      focus&&speaker===entry.o||partner===entry.o);
    if(shrine||mirror){
      const lead=mirror?aim.set(2215.5,1,1506.22):aim.set(shrine.target.x,1,shrine.target.y);
      for(const {model,o} of people.values())if(model.visible&&screensSpeaker(camera.position,lead,1.24,
        model.position,model.userData.eyeHeight??o.h*.44,o.w))model.visible=false;
    }
    if(focus&&!intro&&!overheadTalk){
      // Clear the foreground for both faces, even when just one speaks.
      // Visibility is recomputed each frame, including on looking away.
      const lead=people.get(speaker.id)?.model,listener=partner&&people.get(partner.id)?.model;
      const screens=(person,model,o)=>person&&screensSpeaker(camera.position,person.position,
        person.userData.eyeHeight??1.65,model.position,model.userData.eyeHeight??o.h*.44,o.w);
      for(const {model,o} of people.values()){
        if(model===lead||model===listener||!model.visible)continue;
        if(screens(lead,model,o)||screens(listener,model,o))model.visible=false;
      }
    }
    first=false;
    const lightOrigin=overhead?eye:camera.position;
    const windows=state.inside&&!state.dungeon?architecture.userData.daylight.filter(p=>{
      const n=p.windowNormal
      return Math.abs(p.y-lightOrigin.y)<1.35&&
        n.x*(lightOrigin.x-p.x)+n.z*(lightOrigin.z-p.z)>-.76
    }):[]
    const nearby=lamps.concat(architecture.userData.lights,cube?.lamps??[],windows,spiritLights).filter(p=>p.distanceToSquared(lightOrigin)<180)
      .sort((a,b)=>a.distanceToSquared(lightOrigin)-b.distanceToSquared(lightOrigin));
    for(const [id,blast] of detonating){
      if(time>=blast.start+1.2||state.map!==blast.map){
        detonating.delete(id);
        blastChanged=true;
      }else if(time>=blast.start&&!blast.hidden){
        blast.hidden=blastChanged=true;
      }
    }
    const spellLight=magic.update(state,time,hero);
    still.update(time,reduceMotion.matches);
    if(spellLight)nearby.push(spellLight);
    if(state.dungeon)hallLights(nearby,architecture.userData.lights,lightOrigin);
    weather(camera,state,time,nearby,hull,fromDeck,architecture.userData.daylight,foot,lightOrigin);
    gates.update(state,camera.position,time,behind&&hero?.model.visible?foot:null,bearing,reduceMotion.matches);
    animateFields(reduceMotion.matches?0:time);
    // Cool daylight through leaded panes gives way to amber firelight.
    const daylight=T.MathUtils.smoothstep(Math.sin((state.hour+state.minute/60-6)*PI/12),-.05,.47);
    materials().glass.color.setRGB(1.48-.19*daylight,.79+.68*daylight,.28+1.66*daylight);
    architecture.userData.tickClocks?.(state.hour,state.minute);
    if(architecture.userData.team)for(const horse of architecture.userData.team)horse.userData.animate(time,false,0);
    lord?.userData.animate?.(time,camera.position,shot===284&&speech>0,shot===284?delivery:undefined);
    if(lord?.userData.castId){
      const fit=lord.userData.castFit;
      lord.visible=!conversationShot||!!fit?.fitted;
      if(captive)waitForFit(fit);
    }
    architecture.userData.arcadion?.(shot===290?delivery:undefined);
    for(const wheel of architecture.userData.wheels){
      wheel.rotation.x=time*.428;
      wheel.userData.spray(time);
    }
    animateSky(camera,state,time,architecture.userData.chimneys);
    animateTrees(time,camera,offset||overhead?foot:null,state.combat&&!close,trees);
    updateCloth(time);
    drapeActor.value.set(foot.x,foot.y,foot.z,(overhead||offset)&&!boat?1:0);
    animateWater(time,state.rain,state,state.ship?.carpet?null:hull||boat,foot);
    ground?.userData.updateGrass?.();
    const canAim=!state.recovery&&!state.locked&&!state.jump&&(!hull||state.targeting);
    if(!behind)doors.animate(dt,camera.position,yaw,reduceMotion.matches);
    crossings.animate(time,reduceMotion.matches);
    store.animate(dt,lightOrigin,bearing,reduceMotion.matches);
    bridges.animate(state.objects,dt,reduceMotion.matches);
    const destination=placement?.update(canAim?aimRay():null,state,bodies);
    guide(canAim?routeSteps:null,foot,time,context.walkGoal);
    crossingLight(canAim&&!state.combat&&state.dungeon&&!state.vision&&!state.wizardEye?leg:null,foot,time);
    gateAhead=false;
    itemDepth=0;
    const aimed=placement?destination:canAim?pick(state,zoom):null;
    if(overhead&&aimed&&!focused){
      // Face the hovered object for attacks, guard and eye-level zoom.
      // A low item and a head can occupy the same screen position.
      const dx=strikeX(aimed)-(aimed.w-1)/2-foot.x,dz=strikeY(aimed)-(aimed.d-1)/2-foot.z;
      const range=hypot(dx,dz);
      if(range>.1){
        yaw=atan2(dx,-dz);
        pitch=atan2(aimed.z*.5+(aimed.actor?aimHeight(aimed):aimed.h*.25)-eye.y,range);
      }
    }
    games.animate(time);
    games.aim(placement?null:aimed,ray,state,fixed.objects);
    if(forging.draw(dialogue,time,camera.aspect,reduceMotion.matches,workshop.sound)){
      cinematics?.cancel();
      return null;
    }
    // A new speaker's model can still be loading. Keep the overhead
    // text layout while it loads and never reuse the last actor's face.
    if(overheadTalk&&dialogue.active){
      const self=dialogue.face===0||dialogue.face===5000;
      const model=self?hero.model:waitingForCast?null:people.get(speaker?.id)?.model;
      conversationFaces={actor:self?state.hero:speaker,model,avatar:hero.model};
    }
    // Leave the previous world frame on screen. Input, dialogue and asset
    // decoding keep running. A failed fit stays out of the shot without
    // blocking the rest of the scene.
    if(waitingForCast)return null;
    const shake=state.quake&&!reduceMotion.matches&&state.quake.age<state.quake.seconds;
    if(shake)shakeLens(camera,state.quake);
    const mirrors=architecture.userData.mirrors;
    scene.userData.nearMirror=nearMirror(mirrors,camera.position);
    if(mirrors){
      const panes=visibleMirrors(mirrors,camera,cutaway()?null:solids);
      if(panes.length){
        draw.prepareMirrors?.();
        // Keep the shoulder cutaway and first-person arms out of the glass.
        updateSceneryFade(camera,null);
        const shown=!!hero?.model.visible;
        const lamp=weather.lantern.position;
        const original=lamp.clone();
        try{
          if(behind)hero.model.visible=true;
          else if(state.hero&&!close){
            poseHero(true);
            // A light at the first-person eye sits inside the reflected
            // head. Give the face light from just above the shoulder.
            if(lamp.distanceToSquared(camera.position)<.5)
              lamp.set(-.61,.54,-.96).applyQuaternion(camera.quaternion).add(original);
          }
          reflectMirrors(renderer,scene,panes,people,compact);
        }finally{
          lamp.copy(original);
          if(hero)hero.model.visible=shown;
        }
      }
    }
    // Use the current survey, live rigs and weather. Only the draw pass
    // borrows the camera. A save or input event still uses the player's pose.
    const lens=cinematics?.plan({...context,state,objects:fixed?.objects??[],fixed,dialogue,
      actor,focus,foot,people,hero,hull,intro,dt,elapsed:time,solids,reunion:pair,aspect:camera.aspect,
      cubeShell:()=>cube?.body,
      blocked:!!(context.blocked||reduceMotion.matches||placement||zoom||stone||bond||stage||forgeShot||streetShot)});
    let shotDrawn=false;
    if(lens){
      const position=camera.position.clone(),rotation=camera.quaternion.clone(),baseFov=camera.fov;
      const skyOrigin=weather.backdrop.position.clone();
      const wasVisible=!!hero?.model.visible;
      const captain=hull&&people.get(state.ship.captain.id)?.model;
      const captainWasVisible=captain?.visible;
      try {
        const restoreScene=lens.pose?.(T,scene,materials);
        try {
          camera.position.fromArray(lens.eye);
          // A wide orbit can put the opposite side of the sky beyond the
          // far plane. Keep the horizon centred on the eye for this draw.
          weather.backdrop.position.copy(camera.position);
          camera.lookAt(...lens.target);
          camera.fov=lens.fov;
          // lookAt replaces the rotation of the player's shaken camera.
          if(shake&&state.quake.generator)shakeLens(camera,state.quake);
          camera.updateProjectionMatrix(0);
          camera.updateMatrixWorld();
          if(captain)captain.visible=true;
          if(state.hero&&!hull){
            if(!behind)poseHero(true);
            hero.model.visible=!lens.close&&camera.position.distanceTo(foot)>.77;
          }
          updateSceneryFade(camera,null);
          if(lens.impact)workshop.finalStrike(lens.impact);
          draw(0,dt,people,hero?.model);
        } finally {restoreScene?.();}
        shotDrawn=true;
      } catch(error){cinematics.failed(error);}
      finally {
        if(hero)hero.model.visible=wasVisible;
        if(captain)captain.visible=captainWasVisible;
        camera.position.copy(position);
        weather.backdrop.position.copy(skyOrigin);
        camera.quaternion.copy(rotation);
        camera.fov=baseFov;
        camera.updateProjectionMatrix(halfHeight);
        camera.updateMatrixWorld();
      }
    }
    if(!shotDrawn){
      updateSceneryFade(camera,cutaway()?foot:null,state);
      const drawWorld=()=>draw((stone||bond) ? .46 : portraitDepth,dt,people,state.jump?null:hero?.model);
      if(behind)drawCompanions(people,camera,hero.model.visible?foot:null,itemDepth,drawWorld);
      else drawWorld();
    }
    if(prepareWorld){
      prepareWorld=false;
      draw.prepare?.(scene);
      if(buildingMaps&&draw.prepare){
        buildingMaps.then(()=>draw.prepare(fadeScenery(architecturePrograms())));
        buildingMaps=null;
      }
    }
    if(shake){
      camera.rotation.set(lensPitch,-bearing,roll,'YXZ');
      camera.updateMatrixWorld();
    }
    arms.render(state,time,dt,charge,shotDrawn||hero?.model.visible||close||!!state.locked||!!state.recovery);
    if(!close&&!state.combat&&!dialogue.active&&!state.vision&&!state.wizardEye)
      lockResult.draw(time,camera.aspect,reduceMotion.matches);
    keepsakes.draw(dialogue,time,camera.aspect,reduceMotion.matches);
    jewel.draw(stone,state,camera.aspect,time,speech,reduceMotion.matches);
    bonded.draw(bond,state,camera.aspect,time,speech,reduceMotion.matches,dialogue);
    counsel.update(remoteCounsel(shot,dialogue,captive),camera.aspect,time,speech>0,delivery);
    // Back off fill rate on integrated graphics without changing UI resolution.
    if(++samples>10)total+=dt;
    if(automatic && samples===50 && total>2.25 && quality>.65) {
      quality-=.2;resize();samples=total=0;
    }
    if(shotDrawn){
      conversationFaces=null;
      cinematics.drawn();
      // WebGL draws directly into the canvas. The native compositor
      // acknowledges the frame separately, after its swap-chain present.
      if(!renderer.isDirectX12){
        if(document.hidden||gl.isContextLost())cinematics.cancel();
        else cinematics.presented();
      }
      return null;
    }
    return aimed;
  }
  return {
    get conversationFaces(){return conversationFaces;},
    get waitingForCast(){return waitingForCast;},
    finisher(state,kill,contact,select){
      if(first||waitingForCast||placement||reduceMotion.matches)return null;
      const world={scene,camera,draw,people,hero,foot,solids,backdrop:weather.backdrop,
        shadow,started:combos.shown,finish(id,pose){
          finishingDeaths.add(id);
          if(pose)keepBody(id,pose);
        }};
      for(const duo of combos.options(state,kill)){
        try{
          const movie=createFinisher(world,state,kill,contact,select,duo);
          if(movie)return movie;
        }catch(error){console.warn('Cannot stage combo',duo.combo,error);}
      }
      return createFinisher(world,state,kill,contact,select);
    },
    hearthSound:workshop.sound,
    lockFeedback:lockResult,
    games,
    get gateAhead(){return gateAhead;},
    get screened(){return screened;},
    get focused(){return focused;},
    unlock(){focused=0;},
    switchFocus(state){
      const next=focused&&focusOpponent(state,yaw,0,o=>clearTo(o,state),0,focused);
      if(next)focused=next.id;
      return !!next;
    },
    challenge(state,hover){
      return pickOpponent(state,yaw,hover?.id,o=>clearTo(o,state))?.id||0;
    },
    focus(state,hover,requested=0){
      focused=focusOpponent(state,yaw,hover?.id,o=>clearTo(o,state),requested)?.id||0;
      return focused;
    },
    greet(o,time){
      // Store the gesture on this particular rig. Its lifetime ends on
      // despawn or restore, even if a subsequent actor reuses the ID.
      const entry=people.get(o.id);
      if(entry&&entry.o.shape===o.shape)entry.greeted??=time;
    },
    rebuild,updatePeople,render,contactPosition,actorPosition,canApproach,clearTo,previewGate,
    mechanismsChanged:(objects,state)=>blastChanged||doors.changed(objects)||bridges.changed(objects)||!!state&&hands.changed(state),
    cast:magic.cast,transmute:magic.transmute,bless:magic.bless,flights:magic.flights,
    spark(id,x,y,z,start){
      if(id!==4)return magic.spark(id,x,y,z,start);
      const o=fixed&&explosionSource(fixed.objects,x,y,z);
      if(!o||detonating.has(o.id))return;
      detonating.set(o.id,{start,map:fixed.map,hidden:false});
      const p=center(o);
      magic.blast(o.shape,p.x,p.z,o.z,start,reduceMotion.matches);
    },
    soulCage(well,time){if(!reduceMotion.matches)magic.soulCage(well,time);},
    freeSouls(time){if(!reduceMotion.matches)magic.freeSouls(time);},
    restoreCombat(pose){
      remains.restore(pose?.remains);
      combos.restore(pose?.combos);
    },
    get pose(){
      const pose={yaw,pitch,deckView,thirdPerson:mode==='third'};
      if(mode==='isometric')Object.assign(pose,{isometric:true,isoScale:iso.scale});
      return pose;
    },
    preview(rendered=false){
      // Repaint on demand. WebGL can discard the buffer between a
      // rendered frame and the player's save keystroke.
      const image=capturePreview(canvas,rendered?null:()=>draw(0,0,people,hero?.model));
      return {image,pose:{...this.pose,remains:remains.capture(),combos:combos.capture()}};
    },
    reset(){
      conversationFaces=null;
      waitingForCast=null;
      // A new world can reuse every old object ID, even on the same tile.
      finishingDeaths.clear();
      remains.restore();
      combos.restore();
      keepFallenPoses([],people,fallen,removePerson);
      hands.reset();
      updatePeople({objects:[]});
      doors.clear();
      store.clear();
      bridges.survey([]);
      crossings.reset();
      discard(scene,cube?.group);cube=null;
      games.reset();
      if(towns)towns.observeBridges(null);
      hero?.dispose();hero=null;chase.reset();arms.reset();
      updateSceneryFade(camera,null);
      keepsakes.reset();
      forging.reset();
      mode='first';streetShot=forgeWide=behind=false;offset=focused=fallTime=0;arrival=null;
      camera.updateProjectionMatrix(0);
      iso.reset(0);
      discard(scene,vessel);
      discard(scene,ferry?.model);ferry=null;
      streaming.clear();
      vessel=motion=shipPose=returnView=groundCenter=fixed=seatShot=null;
      cargo='';
      conversation=conversationMotion();
      reunion=undefined;
      counsel.clear();
      jewel.clear();
      bonded.clear();
      magic.clear();
      detonating.clear();
      blastChanged=false;
      lastStage=freeLook=looking=deckView=false;
      incantation=undefined;raise=point=rise=0;
      stepped=-1;cadence=period=.2;first=true;fastStride=false;
      tile.set(Infinity,Infinity,Infinity);
      yaw=-1.16;pitch=.045;
    },
    restorePose(pose,state) {
      if(!pose||!Number.isFinite(pose.yaw)||!Number.isFinite(pose.pitch))return;
      // A cut back from a companion to a puzzle can arrive inside the
      // grace period between speech pages. Release the last speaker.
      conversation=conversationMotion();
      yaw=pose.yaw;
      pitch=T.MathUtils.clamp(pose.pitch,-1.49,1.42);
      deckView=!!(state.ship&&pose.deckView);
      mode=pose.isometric===true?'isometric':pose.thirdPerson===true?'third':'first';
      iso.reset(yaw,pose.isoScale);
    },
    togglePerson(){
      mode=mode==='first'?'third':mode==='third'?'isometric':'first';
      if(mode==='isometric')iso.reset(yaw,iso.scale);
      if(mode==='third'&&pitch>-.12&&pitch<.25)pitch=-.17;
      return mode;
    },
    get thirdPerson(){return mode==='third';},
    get isometric(){return mode==='isometric';},
    get heading(){return camera.isOrthographicCamera?iso.yaw:yaw;},
    get reticle(){return camera.isOrthographicCamera?iso.reticle:null;},
    get walkBearing(){return camera.isOrthographicCamera?iso.walkBearing():null;},
    zoomIsometric(step){iso.zoom(step);},
    get strideRemaining(){return strideRemaining(foot,tile);},
    setFixedCamera(value){
      if(fixedCamera===value)return;
      fixedCamera=value;
      chase.reset();
    },
    get shoulder(){return !!hero?.model.visible;},
    toggleDeckView(){deckView=!deckView;pitch=deckView?-.06:-.48;},
    get deckView(){return deckView;},
    setPlacement(item,check) {
      placement?.dispose();
      placement=item?createPlacement(scene,item,check):null;
      if(placement&&fixed)placement.rebuild(fixed.objects);
    },
    get support(){return placement?.support;},
    get blocker(){return placement?.blocker;},
    nudgePlacement(step) {
      if(!placement||!step)return;
      const floor=(placement.support?.z+placement.support?.h)*.5||0;
      const height=camera.position.y-floor;
      if(height<=0||pitch>=0)return;
      // At a shallow angle the whole back row of a table can be just
      // a few screen pixels wide. One notch advances by a full tile.
      const distance=height/Math.tan(-pitch);
      const stride=1/Math.max(Math.abs(sin(yaw)),Math.abs(cos(yaw)));
      pitch=Math.max(-1.49,-Math.atan2(height,T.MathUtils.clamp(distance+step*stride,.1,10)));
    },
    // The spell ray has a reach limit and must be clear from eye level.
    // A walking destination can be farther away or around a corner.
    walkTarget(state) {
      if(!camera.isOrthographicCamera||iso.walkBearing()==null)return null;
      aimRay();
      let z=0,distance=-ray.origin.y/ray.direction.y;
      // One-lift decks and stairs are omitted from interaction boxes.
      // Hit the closest visible tread, even when starting on another lift.
      for(const o of floors){
        const top=o.z+o.h;
        if(o.z>=state.skipLift||top<=z||top>state.z+4)continue;
        const t=(top*.5-ray.origin.y)/ray.direction.y;
        ray.at(t,candidate);
        if(candidate.x<o.x-o.w+.5||candidate.x>o.x+.5||candidate.z<o.y-o.d+.5||candidate.z>o.y+.5)continue;
        z=top;distance=t;
      }
      // A failed reach check on an item, actor or door must never send
      // the Avatar to the tile behind it. Use the animated pick boxes.
      for(const list of [bodies,solids])for(const {o,box,active} of list){
        if(o.z>=state.skipLift||!active&&o.z>=state.z+4)continue;
        if(!(o.door?doors.intersect(o,ray,hit,box):ray.intersectBox(box,hit)))continue;
        if(ray.origin.distanceTo(hit)<distance-.001)return null;
      }
      ray.at(distance,candidate);
      return {x:Math.round(candidate.x),y:Math.round(candidate.z),z};
    },
    groundTarget(state) {
      aimRay();
      if(ray.direction.y>=0)return null;
      const t=(state.z*.5-ray.origin.y)/ray.direction.y;
      if(t<0)return null;
      ray.at(t,candidate);
      const dx=Math.round(candidate.x-state.x),dy=Math.round(candidate.z-state.y);
      // Ranged casts count ground tiles. The ray down from eye height
      // is slightly longer and would exclude the last tile.
      const distance=camera.isOrthographicCamera?eye.distanceTo(candidate):t;
      if(state.targetRange?hypot(dx,dy)>state.targetRange:distance>10)return null;
      if(occluded(state,cutaway()?eye:ray.origin,candidate,.01))return null;
      return {dx,dy};
    },
    setFov(degrees){fieldOfView=T.MathUtils.clamp(degrees,50,90);},
    resolution(value) {
      resolution=value;quality=1;
      samples=total=0;resize();
    },
    get renderSize(){return {width:canvas.width,height:canvas.height};},
    get yaw(){return yaw;},
    get pitch(){return pitch;},
    faceStation(o,state,dt){
      const spinning=atWheel(o,state);
      const seat=spinning&&playerSeat(chairs,state);
      const dx=o.x-(o.w-1)*.5-(seat?.x??state.x),dz=o.y-(o.d-1)*.5-(seat?.z??state.y);
      const distance=hypot(dx,dz);
      if(distance<.6)return;
      const ease=reduceMotion.matches?1:1-Math.exp(-dt*7);
      const bearing=atan2(dx,-dz);
      // With no chair the third-person body otherwise keeps its last walking direction.
      if(spinning&&!seat)arrival={x:state.x,y:state.y,bearing};
      const right=spinning&&offset?(camera.position.x-eye.x)*cos(yaw)+(camera.position.z-eye.z)*sin(yaw):0;
      yaw=turn(yaw,arrivalBearing(bearing,distance,right),ease);
      const height=seat?1.36:spinning?1.72:1.64;
      if(camera.isOrthographicCamera)iso.point(bearing,distance,(o.z-state.z)*.5+o.h*.29);
      pitch=mix(pitch,atan2((o.z-state.z)*.5+o.h*.29-height-(spinning&&offset?.18:0),distance+offset),ease);
    },
    faceRoute(delta,dt,instant,range,state,npc,winch=false,keeper,height,item=winch){
      const contact=range&&npc&&bodies.find(({o})=>isContact(o,npc))?.o;
      // The engine points at the foot of a bed. The visible sleeper and
      // their pick box can be several tiles closer to the pillow.
      const bed=contact&&people.get(contact.id)?.sleeping;
      // A seated actor's engine tile is in front of the chair. Aim at
      // their seated torso, otherwise the reticle can land on a seat.
      const seat=contact&&findSeat(chairs,contact,contact.frame,people.get(contact.id)?.seat);
      if(bed||seat){
        const dx=(bed?bed.x:mix(contact.x,seat.x,.86))-state.x;
        const dz=(bed?bed.z:mix(contact.y,seat.y,.86))-state.y;
        range=Math.max(.1,hypot(dx,dz));
        delta=atan2(dx,-dz)-yaw;
      }
      arrival=range&&(offset||item||camera.isOrthographicCamera)?{x:state.x,y:state.y,bearing:yaw+delta,close:range<1.5,item}:null;
      if(arrival&&offset){
        const right=(camera.position.x-eye.x)*cos(yaw)+(camera.position.z-eye.z)*sin(yaw);
        delta=arrivalBearing(delta,range,arrival.close?Math.min(.405,right):right);
      }
      yaw+=delta;
      const short=contact&&[479,784,534].includes(contact.shape);
      const aim=height!=null?atan2(height-state.z*.5-1.72,range+offset):
        keeper?atan2(1.82-state.z*.5-1.72,range+offset):
        winch?atan2(.65-1.72,range+offset):bed?atan2(bed.y+.25-state.z*.5-1.72,range):
        seat?atan2((contact.z-state.z)*.5+1.04-1.72,range+offset):
        short?atan2((contact.z-state.z)*.5+(contact.shape===534?1.06:.85)-1.72,range+offset):-.17;
      if(camera.isOrthographicCamera)iso.point(yaw,range||3,range?1.72+Math.tan(aim)*range:1);
      pitch=mix(pitch,state.ship?.carpet?(deckView?-.3:-.51):instant?aim:mode==='third'?-.23:-.15,instant?1:1-Math.exp(-dt*3));
    },
    look(dx,dy){
      if(!dx&&!dy)return;
      looking=true;arrival=null;
      if(camera.isOrthographicCamera&&!placement){
        iso.move(dx,dy);
        yaw=iso.bearing(yaw);
        pitch=-.17;
      }else{
        yaw+=dx;pitch=T.MathUtils.clamp(pitch-dy,-1.49,1.42);
      }
    }
  };
}
