import * as T from 'three';
import {arcArt,gauntlet,heldItem,quiverArt} from './arms-art.js';
export {heldItem} from './arms-art.js';

const {PI,sin,cos,hypot}=Math;
const {clamp,smoothstep,damp}=T.MathUtils;
const arcShape=shape=>shape===597||shape===606||shape===598||shape===647;
const activeStroke=s=>s.attackMs>0&&s.impactMs>0&&s.attackDuration>s.impactMs;
const contacted=result=>result===1||result===-7||result===-8;

// Exult consumes the glass sword and may ready a replacement at contact.
// Finish the visible stroke with the original mesh. The native swing serial
// and recovery clock keep this local to one attack, even at low frame rates.
export function createStrikePose(){
  let glassSwing=null;
  return state=>{
    if(!state?.combat||state.jump||state.guard||state.locked||state.wizardEye||state.hp<=0||
        !(state.swing>0&&activeStroke(state))){
      glassSwing=null;
      return state;
    }
    if(!state.strike){
      glassSwing=state.weapon===604&&!state.ranged?state.swing:null;
      return state;
    }
    const recovery=state.attackDuration-state.impactMs;
    if(glassSwing!==state.swing||!contacted(state.strike)||state.attackMs<=recovery*.35){
      glassSwing=null;
      return state;
    }
    return state.weapon===604?state:{...state,weapon:604,ranged:0};
  };
}

// Only a confirmed native ranged shot spends the visible projectile.
// Empty quivers, interrupted actions and blocked attempts settle gently.
export function arcPose(state,charge=0,stroke){
  const wide=state.weapon===598||state.weapon===647;
  const ammo=state.outfit?.[11];
  const loaded=wide?ammo===723||ammo===417:[554,556,558,560,568,722].includes(ammo);
  const active=activeStroke(state);
  const elapsed=active?(stroke?.elapsed??state.attackDuration-state.attackMs):0;
  const progress=active?elapsed/state.impactMs:0;
  const recovery=active?clamp((elapsed-state.impactMs)/(state.attackDuration-state.impactMs),0,1):0;
  const fired=active&&state.strike===2;
  const ms=elapsed-state.impactMs;
  const snap=fired?1-smoothstep(ms,0,58):0;
  const recoil=fired?sin(PI*smoothstep(recovery,0,.43)):0;
  const reset=fired?smoothstep(recovery,.42,.94):1;
  const held=stroke?.held??(state.heavy?1:0);
  const aim=active?(held+(1-held)*smoothstep(progress,0,state.heavy?.37:.93))*(1-smoothstep(recovery,.05,.79)):0;
  const ready=clamp(charge,0,1),pull=Math.max(aim,ready);
  const next=loaded?reset*(wide?1:ready):0;
  const tension=fired?snap+next:loaded?(wide?1:pull):0;
  return {wide,aim:pull,tension,recoil,fired,reset,
    reach:fired&&loaded?smoothstep(recovery,.13,.47)*(1-smoothstep(recovery,.75,.99)):0,
    missile:loaded&&(!fired||reset>.035)?ammo:0,
    loose:fired?smoothstep(ms,0,52)*(1-smoothstep(recovery,.18,.54)):0};
}

// Game snapshots arrive about every 35–50 ms. Advance the visible hands
// between reads, at most one sample ahead. Stop at the contact pose until
// Exult reports a result. This never advances the input or simulation clock.
export function createGesture() {
  let serial,active=false,chargeUp=0,grace=0;
  const pose={elapsed:0,held:0,wind:0,drive:0,wrist:0,settle:0,kick:0,ready:0};
  return (state,dt,charge=0)=>{
    const previous=active;
    active=activeStroke(state);
    const starting=active&&(!previous||serial!==state.swing);
    if(starting){
      serial=state.swing;
      pose.held=pose.wind;
      chargeUp=grace=0;
    }
    // Releasing the button and seeing the new serial may be a frame apart.
    // A nearly full charge can still be a quick attack. Begin that attack
    // where the hand actually was, without first dropping to idle.
    if(charge>0)grace=.045;
    else grace-=dt;
    if(charge>0||state.guard||grace<=0)chargeUp=damp(chargeUp,clamp(charge,0,1),18,dt);
    if(!active){
      pose.elapsed=pose.drive=pose.wrist=pose.settle=pose.kick=0;
      pose.wind=pose.ready=chargeUp;
      return pose;
    }
    const ms=state.attackDuration-state.attackMs;
    const advance=starting?ms:clamp(pose.elapsed+dt*1000,ms,ms+48);
    pose.elapsed=Math.min(advance,state.strike?state.attackDuration:state.impactMs);
    const t=clamp(pose.elapsed/state.impactMs,0,1);
    const r=clamp((pose.elapsed-state.impactMs)/(state.attackDuration-state.impactMs),0,1);
    const peak=Math.max(pose.held,state.heavy?1:state.counter?.32:.58);
    const pull=pose.held+(peak-pose.held)*smoothstep(t,0,.29);
    // A held follow-up draws back during recovery, even when the player
    // began holding early. The forearm leads the wrist in both directions.
    pose.ready=chargeUp*smoothstep(r,.32,.92);
    pose.wind=pull*(1-smoothstep(t,.29,.93))+pose.ready;
    pose.drive=smoothstep(t,state.counter?.04:.16,1)*(1-smoothstep(r,.045,.85));
    pose.wrist=smoothstep(t,state.counter?.15:.31,1)*(1-smoothstep(r,.11,.93));
    const contact=contacted(state.strike);
    pose.settle=smoothstep(r,0,.21)*(1-smoothstep(r,.21,.78))*(contact?.59:1);
    pose.kick=contact?smoothstep(r,0,.11)*(1-smoothstep(r,.11,.36)):0;
    return pose;
  };
}

export function createArms(renderer,world,camera,compact) {
  const strikePose=createStrikePose();
  const scene=new T.Scene(),lens=new T.PerspectiveCamera(58,1,.018,3);
  const sky=new T.HemisphereLight(0xd8e6ff,0xe1ac8a,1);
  const sun=new T.DirectionalLight(),rim=new T.DirectionalLight(0x9ccaff,1);
  const bounce=new T.DirectionalLight(0xffd3a5,1);
  rim.position.set(-.24,.56,-1);
  bounce.position.set(-.46,.68,1);
  const source=world.getObjectByName('Sun');
  const fill=world.children.find(o=>o.isHemisphereLight);
  const lamp=world.children.find(o=>o.isPointLight);
  function lighting(state) {
    if(source) {
      sun.position.subVectors(source.position,source.target.position).transformDirection(camera.matrixWorldInverse);
      sun.color.copy(source.color);
      sun.intensity=source.intensity*(state.inside?.13:.87);
    }
    if(fill) {
      sky.color.copy(fill.color);
      sky.groundColor.copy(fill.groundColor);
      sky.intensity=.74+fill.intensity;
    }
    if(lamp) {
      bounce.color.copy(lamp.color);
      bounce.intensity=.48+Math.min(1.5,lamp.intensity*.27);
    }
    rim.intensity=.38+sky.intensity*.52;
    scene.environment=world.environment;
    scene.environmentIntensity=world.environmentIntensity;
  }
  const left=new T.Group(),right=new T.Group();
  scene.add(left,right,sky,sun,rim,bounce);
  const mount=new T.Group();
  mount.visible=false;
  scene.add(mount);
  let glove,main,off,shape,shield,ranged,missile,ammo;
  function remove(mesh) {
    if(!mesh)return;
    mesh.removeFromParent();
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
  function equipment(state) {
    if(!glove){
      glove=gauntlet(!compact);
      const other=glove.clone();
      other.scale.x=-1;
      left.add(other);
      right.add(glove);
    }
    if(shape!==state.weapon||ranged!==state.ranged) {
      remove(main);
      remove(missile);missile=null;ammo=0;
      glove.morphTargetInfluences[0]=0;
      shape=state.weapon;ranged=state.ranged;
      mount.visible=!!ranged&&arcShape(shape);
      main=mount.visible?arcArt(shape,!compact):heldItem(shape,ranged,false,!compact);
      if(main)(mount.visible?mount:right).add(main);
    }
    if(shield!==state.shield) {
      remove(off);
      shield=state.shield;
      off=heldItem(shield,false,true,!compact);
      if(off)left.add(off);
    }
    if(off)off.visible=!mount.visible;
  }
  // Exchange a visible item below the frame. The game has already equipped
  // it. A new action brings the live item up immediately, including during
  // a second swap. Keep both gloves attached to a two-handed item.
  const axis=new T.Vector3(1,0,0),lower=new T.Quaternion();
  let swap=0,swapLeft=false,swapRight=false;
  function change(state,dt,charge){
    const rightChanged=shape!==state.weapon||ranged!==state.ranged;
    const leftChanged=shield!==state.shield;
    const busy=state.guard||charge||state.attackMs>0||state.jump;
    if((leftChanged||rightChanged)&&showing&&!busy){
      const pair=mount.visible||state.ranged&&arcShape(state.weapon);
      swapLeft||=leftChanged||pair;
      swapRight||=rightChanged||pair;
      swap=Math.min(1,swap+dt/.09);
      if(swap<1)return {...state,weapon:shape,ranged,shield};
    }else{
      swap=Math.max(0,swap-dt/(busy?.05:.125));
      if(!swap)swapLeft=swapRight=false;
    }
    equipment(state);
    return state;
  }
  function dipHand(hand){
    hand.position.applyQuaternion(lower);
    hand.quaternion.premultiply(lower);
  }
  const previous=new T.Vector3();
  let showing=false,draw=0,guard=0,brace=0,shock=0,blockAge=1,blocks,phase=0,pace=0,lean=0,lift=0;
  let lastPitch=0,lastYaw=0,turn=0,nod=0,gesture;
  function motion(dt,airborne) {
    // Follow the interpolated camera rather than raw tile changes. Reject
    // warps, and keep walking and turn impulses out of the world camera.
    const dx=camera.position.x-previous.x,dz=camera.position.z-previous.z;
    const distance=hypot(dx,dz);
    const yaw=camera.rotation.y,pitch=camera.rotation.x;
    const speed=distance>1||airborne?0:Math.min(1,distance/(5*dt));
    const side=distance>1?0:dx*cos(yaw)-dz*sin(yaw);
    pace=damp(pace,speed,10,dt);
    phase+=pace*dt*12;
    lean=damp(lean,clamp(side/dt,-5,5)*.002,9,dt);
    lift=damp(lift,clamp((camera.position.y-previous.y)/dt,-4,4)*.003,10,dt);
    turn=damp(turn,clamp(sin(yaw-lastYaw)/dt,-4,4)*.005,11,dt);
    nod=damp(nod,clamp((pitch-lastPitch)/dt,-4,4)*.004,11,dt);
    previous.copy(camera.position);lastYaw=yaw;lastPitch=pitch;
  }
  const grip=new T.Vector3(),releaseHand=new T.Vector3();
  function twoHands(state,x,y,narrow,scale,stride,swing,stroke) {
    const {wide,aim,tension,recoil,fired,reset,loose,reach,missile:item}=arcPose(state,stroke.ready,stroke);
    if(item&&ammo!==item){
      remove(missile);
      ammo=item;
      missile=quiverArt(item,!compact);
      mount.add(missile);
    }
    main.morphTargetInfluences[0]=tension;
    // Both gloves and the loose prop are expressed relative to the same
    // moving grip. Camera sway, aspect and recovery never break contact.
    mount.scale.setScalar(scale);
    y+=stride*.45-.062*guard;
    const tuck=fired?1-reset:0;
    const dip=fired?tuck*smoothstep(stroke.elapsed-state.impactMs,0,76):0;
    if(wide){
      mount.position.set(x+narrow*(.143-.087*aim),y-.211+.042*aim-.032*recoil,-.356+.026*recoil);
      mount.rotation.set(.034+.024*aim+.056*recoil,.30-.174*aim,-.097+.067*aim-.16*dip,'YXZ');
      grip.set(-.021-reach*(.012+.116*tuck),.011+reach*(.111-.043*tuck),-.257+.109*reach);
      releaseHand.set(0,0,0);
      left.rotation.set(.12+.48*reach,-.47,-.45+.91*reach);
      right.rotation.set(.07,.14,.045);
    }else{
      mount.position.set(x+narrow*(-.142+.086*aim),y-.18+.064*aim-.018*recoil,-.542-.122*aim+.03*recoil);
      mount.rotation.set(.16-.104*aim+.061*recoil,.77-.51*aim,.57-.292*aim+.17*dip,'YXZ');
      grip.set(0,0,0);
      const follow=tuck*(1-tension);
      releaseHand.set(.057+.033*follow,.048-.101*follow,.137+.269*tension+.206*follow);
      if(!item)releaseHand.y-=.089*reset;
      left.rotation.set(-.16,-.35,.04);
      right.rotation.set(.07,-.08,-.46-.47*loose);
    }
    mount.rotation.z+=.019*swing*(1-aim);
    mount.position.z+=.009*swing*(1-aim);
    glove.morphTargetInfluences[0]=wide?0:loose;
    for(const hand of [left,right]){
      hand.position.copy(hand===left?grip:releaseHand).multiplyScalar(scale)
        .applyQuaternion(mount.quaternion).add(mount.position);
      hand.quaternion.premultiply(mount.quaternion);
    }
    if(missile){
      missile.visible=!!item;
      if(wide)missile.position.set(-.116*tuck,.116-.043*tuck,-.082+.012*tuck);
      else missile.position.set(releaseHand.x-.023,releaseHand.y+.015,releaseHand.z-.002);
      missile.rotation.set(-.21*tuck,wide?-.12*tuck:.16*tuck,0);
    }
  }
  function pose(state,time,dt,charge) {
    guard=damp(guard,state.guard?1:0,20,dt);
    if(state.blocks!==blocks){blockAge=0;blocks=state.blocks;}
    blockAge+=dt;
    const recoil=smoothstep(blockAge,0,.052)*(1-smoothstep(blockAge,.052,.16))
      -.17*smoothstep(blockAge,.12,.19)*(1-smoothstep(blockAge,.19,.32));
    // The shield comes up first. A block rocks the sword arm a beat later.
    brace=damp(brace,guard,24,dt);
    shock=damp(shock,recoil,30,dt);
    const stroke=gesture(state,dt,charge);
    const {wind,drive,wrist,settle,kick}=stroke;
    const style=main?.userData.style??'bare';
    const fist=!main,arc=style==='arc',magic=style==='magic';
    const gestureSize=state.heavy?1.08:1;
    const punch=drive*gestureSize;
    const thrust=fist||magic||style==='short';
    const narrow=clamp(lens.aspect/1.68,.35,1.15);
    const scale=clamp(.75+.25*narrow,.77,1);
    // The shoulders trade reach with each step. Let the wrists trail the
    // change in direction, then steady both hands as the player commits.
    const step=pace*(1-.82*Math.max(guard,wind,drive));
    const swing=step*sin(phase),trail=step*sin(phase-.56);
    const breath=sin(time*1.93);
    const x=turn-lean+swing*.008;
    const y=-lift-nod+breath*.003+.004*step*cos(phase*2)-.55*(1-draw);
    const stride=.009*step*sin(phase+.7);
    left.scale.setScalar(scale);right.scale.setScalar(scale);
    if(mount.visible)return twoHands(state,x,y,narrow,scale,stride,swing,stroke);
    // The forearm leads the wrist into contact and again on the return.
    // This difference changes sign at impact, tracing a higher outgoing
    // arc for a cut and a much straighter line for a jab.
    const lag=state.ranged?0:drive-wrist;
    const arcHeight=lag*(thrust?.05:style==='heavy'?.27:.19);
    // The off hand stays lower without a shield. A confirmed block sends
    // a brief recoil through both wrists, independent of camera movement.
    left.position.set(x+narrow*((off?-.324:-.249)+guard*.093+.012*wind-.018*drive)-(off?.14*(1-narrow):0),
      y+(off?-.239:-.195)+guard*.114-.026*recoil-stride-.025*punch+.026*wind,
      -.475-.102*guard+.061*recoil+.009*cos(time*1.4)+.029*drive-.036*wind+.017*swing);
    left.rotation.set(-.12+.15*guard+.24*recoil-.03*trail,.11+.11*guard-.12*wind,
      -.18-.25*guard-.11*drive+.044*trail,'YXZ');
    if(off)off.rotation.set(-.11+.19*guard,-.38+.24*guard,.07);
    const extension=arc?.069:thrust?.23:.108;
    const center=arc?.112:thrust?.20:.227;
    right.position.set(x+narrow*((fist?.231:.288)+.022*wind-center*punch-.063*brace-.039*settle+.08*lag),
      y+(fist?-.163:-.177)+stride+.066*brace+.078*wind+.083*punch-.068*settle-.009*shock+arcHeight,
      -.484+wind*(thrust?.062:.033)-extension*punch+.018*settle+.014*shock+.032*kick-.021*swing);
    const roll=wrist*gestureSize;
    right.rotation.set(-.073-.20*roll+.24*wind+.075*brace+.11*kick+.028*trail+.009*breath,
      -.15+.08*wind+.22*settle-.018*swing,
      .12+.17*brace-.25*wind+.19*roll-.06*kick-.048*trail-.45*arcHeight,'YXZ');
    if(!main)return;
    // Small wrist rotations are amplified at the far end of a long
    // silhouette. Keep the release clear of the centre aiming reticle.
    if(shape===278||shape===563){
      // Keep the long muzzle below the top of the view, leveling it at release.
      main.rotation.set(-.79-.49*roll-.17*wind,.34,.045,'YXZ');
    } else if(arc) {
      main.rotation.set(-.23-.09*wind+.09*settle,shape===598||shape===647?-.18:.52,.07+.14*wind-.16*roll,'YXZ');
    } else if(thrust) {
      const pitch=shape===592?-.63:-.34;
      main.rotation.set(pitch-.72*roll+.07*wind-.15*settle,.05,.06+.21*roll);
      // Turn the whole wrist inward on narrower screens, keeping the
      // Hawk's far wing in view while the tail stays in the glove.
      if(shape===555){
        right.rotation.y+=.12+1.64*Math.max(0,1-narrow);
        right.position.x-=.17*Math.max(0,.58-lens.aspect);
      }
    } else {
      main.rotation.set(-.58+.11*wind-.50*roll-.17*settle+.16*brace,
        .12+.20*roll,-.193+.09*wind+.58*roll+.39*settle+(.16+.36*narrow)*brace,'YXZ');
    }
  }
  function render(state,time,dt,charge=0,hidden=false) {
    if(hidden||state.wizardEye||state.locked||state.hp<=0||!state.combat){
      strikePose(null);
      showing=false;
      return;
    }
    if(!showing) {
      previous.copy(camera.position);
      lastYaw=camera.rotation.y;lastPitch=camera.rotation.x;
      draw=guard=brace=shock=pace=lean=lift=turn=nod=0;
      gesture=createGesture();
      blockAge=1;
      blocks=state.blocks;
      swap=0;swapLeft=swapRight=false;
    }
    dt=clamp(dt,.001,.08);
    draw=damp(draw,1,17,dt);
    if(lens.aspect!==camera.aspect){
      lens.aspect=camera.aspect;
      lens.updateProjectionMatrix();
    }
    state=change(strikePose(state),dt,charge);
    showing=true;
    motion(dt,state.jump);
    pose(state,time,dt,charge);
    if(swap){
      // The tallest two-handed silhouette reaches above the frustum.
      const high=mount.visible&&(shape===597||shape===606);
      lower.setFromAxisAngle(axis,-(high?1.52:1.2)*smoothstep(swap,0,1));
      if(swapLeft)dipHand(left);
      if(swapRight)dipHand(right);
      if(mount.visible)dipHand(mount);
    }
    lighting(state);
    const clear=renderer.autoClear;
    try {
      renderer.autoClear=false;
      renderer.clearDepth();
      renderer.render(scene,lens);
    } finally {
      renderer.autoClear=clear;
    }
  }
  function reset() {
    strikePose(null);
    remove(main);remove(off);remove(missile);
    main=off=missile=null;
    shape=shield=ranged=undefined;
    phase=0;showing=false;
  }
  return {render,reset};
}
