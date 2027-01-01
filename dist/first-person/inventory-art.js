// Render the world meshes once per appearance. Keep one small shared WebGL
// surface and reuse the thumbnails when sorting, filtering or moving items.
import * as THREE from './lib/three.module.min.js';
import {batchGeometry,construction} from './arch-geometry.js';
import {blankBody} from './arch-remains.js';
import {isBedroll} from './arch-bed.js';
import {furnish,modelItem} from './arch-props.js';
import {cradle,swaddled} from './arch-cradle.js';
import {gearModel} from './portable-gear.js';
import {clothModel} from './portable-cloth.js';
import {curioModel} from './portable-curios.js';
import {furnitureModel,furniturePose} from './portable-furniture.js';
import {armourModel} from './portable-armour.js';
import {gargoyleJewelry} from './arch-terfin.js';
import {alagnerNotebook,amuletStone,bettingMarker,brassCandelabra,foldedNote,goldLocket,honorFlag,rowenaRing,shipPlans,smallVial,stoneChips,wispWhistle} from './relics.js';
import {honorSilk} from './jhelom-items.js';
import {planMaterial} from './ship-plans.js';
import {isEtherGem,etherMaterial} from './ether-gem.js';
import {isleBlank} from './black-sword.js';
import {lensMaterial} from './lens-glass.js';
import {hourCase,hourGlass,hourSand} from './hourglass-materials.js';
import {handLantern} from './portable-lantern.js';
import {caddelliteGlass} from './caddellite-glass.js';
import {caddelliteMetal} from './caddellite-metal.js';
import {oreMaterial} from './mine-ore.js';
import {chipMaterial} from './stone-chips.js';
import {sealedPaper} from './arch-sage.js';

// Only the preview studio needs character assets. Keep shape lookups and
// layout checks independent of the browser's portrait loading lifecycle.
const [bodyArt,stance]=typeof document==='undefined'?[]:
  await Promise.all([import('./arch-body.js'),import('./people-stance.js')]);
const thumbnails=new Map();
const props=new Set([729,300,388,675,682,749,823,824,944,
  201,203,336,338,507,522,681,701,715,756,800,804,819,873,923,984,997,998,1023,
  177,178,249,264,295,296,297,298,307,340,415,542,545,546,555,557,569,574,576,587,594,595,600,604,616,623,627,628,
  638,640,641,642,644,645,646,648,649,650,653,654,658,666,677,717,726,728,747,752,754,759,760,761,769,770,771,772,785,797,798,799,801,
  802,803,810,839,842,851,863,887,914,915,916,937,955,981,668,991,994,995,624]);
const flat=new Set([285,329,738,159,300,388,507,662,691,692,693,701,756,823,877,923,984,998,
  178,249,264,295,296,297,298,415,545,546,555,557,576,594,595,600,604,623,627,640,641,642,644,646,654,675,
  668,717,726,747,759,761,771,772,797,851,937,955,994,624]);
const size=192;
let shared,failed=false;

export function modeled(item) {
  item=modelItem(item);
  if(failed||item.shape===842&&(item.frame&31)>7)return false;
  if(item.body)return !blankBody(item);
  return props.has(item.shape)||clothModel(item)||curioModel(item)||furnitureModel(item)||isBedroll(item)||
    swaddled(item)||cradle(item)||stoneChips(item)||honorFlag(item)||bettingMarker(item)||
    gearModel(item.shape)||armourModel(item)||item.shape===377||
    item.shape===838&&!(item.frame&31)||
    item.shape===999&&item.frame===4||
    item.shape===827&&item.frame>=0&&item.frame<4;
}

// Apply the same initial viewing angle in both places. The turntable
// rotates about the centre of the item, never its original floor pivot.
export function modelPose(group,item) {
  item=modelItem(item);
  if(item.body)return group.rotation.set(1.09,-.18,.29,'ZXY');
  if(furnitureModel(item))return furniturePose(group,item);
  const top=(flat.has(item.shape)&&!alagnerNotebook(item))||wispWhistle(item)||item.shape===842&&[2,3,5,6].includes(item.frame&31)
    ||item.shape===863&&[1,3,4,5,6,7,8,9,10,11].includes(item.frame&31)
    ||item.shape===377&&[5,6,7,12,13,15,17,18,19,22,23,30].includes(item.frame&31);
  const angled=item.shape===640||item.shape===759||item.shape===851;
  const raised=[752,307,653,728,579,580,585,835].includes(item.shape);
  const signet=item.shape>=296&&item.shape<=298;
  const pitch=signet?1.02:angled?.81:top?1.13:item.shape===842?.56:raised?.64:.35;
  group.rotation.set(pitch,top?-.18:-.45,0,'YXZ');
  if(isBedroll(item))group.rotation.set(item.shape===583?.45:1.09,-.52,.34,'ZXY');
  else if(item.shape===822&&(item.frame&31)!==2)group.rotation.set(1.21,-.16,.24,'ZXY');
  else if(item.shape===675&&[1,2,3,8,9,10,15,17,18,19,20].includes(item.frame&31))group.rotation.set(.37,-.36,0,'YXZ');
  else if(item.shape===767)group.rotation.set(.82,-.25,0);
  else if(item.shape===877||item.shape===159)group.rotation.set(1.27,-.12,.09,'YXZ');
  else if(item.shape===662)group.rotation.set(1.26,-.1,.61,'ZXY');
  else if(isEtherGem(item))group.rotation.set(1.09,-.24,.07,'YXZ');
  else if(shipPlans(item))group.rotation.set(1.29,-.1,.15,'ZXY');
  else if(foldedNote(item))group.rotation.set(1.24,-.09,.21,'ZXY');
  else if(item.shape===839)group.rotation.set(.235,-.27,0,'XYZ');
  else if(item.shape===838)group.rotation.set(1.26,-.12,.14,'ZXY');
  else if(item.shape===999&&item.frame===4)group.rotation.set(1.37,.04,.64,'ZXY');
  else if(item.shape===827)group.rotation.set(item.frame===2?.61:1.09,item.frame===1?-.06:-.55,0,'YXZ');
  else if(item.shape===649)group.rotation.set(.19,-.14,-.21,'ZXY');
  else if(smallVial(item))group.rotation.set(.18,-.22,.42,'ZXY');
  else if(stoneChips(item))group.rotation.set(.89,-.16,.11,'ZXY');
  else if(honorFlag(item))group.rotation.set(.12,-.13,.045,'YXZ');
  else if(bettingMarker(item))group.rotation.set(1.02,-.26,.16,'ZXY');
  else if(swaddled(item))group.rotation.set(1.3,-.13,item.frame===1?.68:-.89,'ZXY');
  else if(cradle(item))group.rotation.set(.56,-.45,0,'XYZ');
  else if(handLantern(item))group.rotation.set(.25,-.16,.44,'ZXY');
  else if(brassCandelabra(item))group.rotation.set(.26,-.24,0,'YXZ');
  else if(item.shape===726)group.rotation.set(1.25,-.13,.51,'ZXY');
  else if(item.shape===915||item.shape===916)group.rotation.set((item.frame&3)?.88:.54,-.27,-.15,'ZXY');
  else if(item.shape===798||item.shape===799)group.rotation.set(.49,-.46,0,'YXZ');
  else if(item.shape===955&&item.frame===1)group.rotation.set(1.29,-.09,.14,'ZXY');
  else if(goldLocket(item.shape,item.frame))group.rotation.set(1.28,-.12,.16,'ZXY');
  else if(amuletStone(item))group.rotation.set(1.26,-.06,.43,'ZXY');
  else if(isleBlank(item.shape,item.frame))group.rotation.set(1.28,.78,0,'XYZ');
  else if(item.shape===178)group.rotation.set(1.23,-.11,.1,'YXZ');
  else if(item.shape===650)group.rotation.set(1.02,-.23,.07,'YXZ');
  else if(item.shape===604||item.shape===594||gearModel(item.shape))group.rotation.set(1.28,.02,0);
  else if(top)group.rotateOnWorldAxis(new THREE.Vector3(0,0,1),[545,557,576,600,623].includes(item.shape)?-.08:.42);
}

// Fine variation in object space follows the item as it's turned over.
// Fade the grain below a pixel so it doesn't sparkle on distant surfaces.
function patina(shader) {
  const varying='varying vec3 localPoint;\n';
  shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n localPoint=position;');
  shader.fragmentShader=varying+`
    float fleck(vec3 p){
      p=fract(p*.1031);
      p+=dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z)-.5;
    }
    float grain(vec3 p){
      vec3 a=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(mix(fleck(a),fleck(a+vec3(1,0,0)),f.x),
                     mix(fleck(a+vec3(0,1,0)),fleck(a+vec3(1,1,0)),f.x),f.y),
                 mix(mix(fleck(a+vec3(0,0,1)),fleck(a+vec3(1,0,1)),f.x),
                     mix(fleck(a+vec3(0,1,1)),fleck(a+1.),f.x),f.y),f.z);
    }
  `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float fine=1.-smoothstep(.0015,.007,length(fwidth(localPoint)));
    float wear=.14*grain(localPoint*22.)+fine*(.32*grain(localPoint*182.)+.48*grain(localPoint*506.));
    diffuseColor.rgb*=1.+wear;
  `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor+.43*wear,.18,1.);
  `);
}

function studio() {
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.setSize(size,size,false);
  renderer.shadowMap.type=THREE.PCFShadowMap;
  const scene=new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff5df,0xc2b2af,1.55));
  for(const [color,strength,x,y,z] of [[0xffebc9,2.45,-3,6,4],[0xc6e9ff,2.1,4,2,-5],[0xffc586,1,3,1,3]]) {
    const lamp=new THREE.DirectionalLight(color,strength);
    lamp.position.set(x,y,z);
    if(x<0) {
      lamp.castShadow=true;
      lamp.shadow.mapSize.set(1024,1024);
      Object.assign(lamp.shadow.camera,{left:-1.1,right:1.1,top:1.1,bottom:-1.1,near:5,far:11});
      lamp.shadow.camera.updateProjectionMatrix();
      lamp.shadow.normalBias=.003;
      lamp.shadow.bias=-.00025;
    }
    scene.add(lamp);
  }
  const matte=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.77});
  const polished=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.30});
  const gold=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.26,roughness:.38});
  const glass=new THREE.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.32,depthWrite:false,roughness:.13});
  const camera=new THREE.OrthographicCamera(-1,1,1,-1,.01,12);
  const detailed=new Map();
  function build(item,inspect){
    item=modelItem(item);
    const group=new THREE.Group(),b=construction();
    b.origin(0,0,0);
    // Body containers are posed meshes in the world, independent of the
    // architecture batches. Preserve the same species and pose in the pack.
    if(item.body){
      const figure=bodyArt.fallenBody({...item,z:0},0,0);
      group.add(figure);
      group.userData.ready=figure.userData.monsterReady??figure.userData.castReady;
    }else if(item.shape===937)gargoyleJewelry(b,item.frame);
    else if(item.shape===675&&(item.frame===6||item.frame===13))sealedPaper(b,inspect);
    else {
      // Use the native footprint but keep the pack independent of any world anchor.
      const {w=1,d=1,h=1}=item;
      // Leave a custom shape's decoded icon intact if the world only has
      // an approximate collision volume for it.
      if(furnish(b,item,(item.name||'').toLowerCase(),Math.max(w,d),h*.5,Math.min(w,d),null)===false)return null;
    }
    for(const batch of b.finish()) {
      const f=batch.finish;
      if(f==='shadow'||f==='aura'||f==='mineralWash')continue;
      let surface=f==='brass'?gold:f==='caseGlass'?glass:f==='polished'||f==='flame'?polished:matte;
      if(f==='etherGem'||f==='boundGem')surface=etherMaterial(f==='boundGem');
      else if(f==='museumLens')surface=lensMaterial();
      else if(f==='hourCase')surface=hourCase();
      else if(f==='hourGlass')surface=hourGlass();
      else if(f==='hourSand')surface=hourSand();
      else if(f==='blueOre')surface=caddelliteGlass();
      else if(f==='caddelliteMetal')surface=caddelliteMetal();
      else if(f==='mineOre')surface=oreMaterial();
      else if(f==='stoneChips')surface=chipMaterial();
      else if(f==='shipPlan')surface=planMaterial();
      else if(f==='honorSilk')surface=honorSilk();
      else if(inspect&&surface!==glass&&!smallVial(item)&&!goldLocket(item.shape,item.frame)&&
              !(f==='iron'&&(swaddled(item)||cradle(item)))){
        if(!detailed.has(surface)){
          const finish=surface.clone();
          finish.onBeforeCompile=patina;
          detailed.set(surface,finish);
        }
        surface=detailed.get(surface);
      }
      const mesh=new THREE.Mesh(batchGeometry(batch),surface);
      mesh.castShadow=mesh.receiveShadow=inspect&&!surface.transparent;
      group.add(mesh);
    }
    if(!group.children.length)return null;
    modelPose(group,item);
    return group;
  }
  function dispose(group){
    for(const mesh of group.children){
      if(mesh.userData.dispose)mesh.userData.dispose();
      else mesh.geometry.dispose();
    }
  }
  function render(group,pixels,zoom,x=0,y=0) {
    renderer.shadowMap.enabled=pixels>size;
    if(renderer.domElement.width!==pixels||renderer.domElement.height!==pixels)renderer.setSize(pixels,pixels,false);
    camera.zoom=zoom;
    camera.position.set(x,y,5);
    camera.updateProjectionMatrix();
    scene.add(group);
    try { renderer.render(scene,camera); }
    finally { scene.remove(group); }
    return renderer.domElement;
  }
  function icon(item){
    const group=build(item,false);
    if(!group)return null;
    const image=document.createElement('canvas'),entry={image};
    image.width=image.height=size;
    function paint(){
      const bounds=item.body?stance.fallenBounds(group):new THREE.Box3().setFromObject(group,true);
      const extent=bounds.getSize(new THREE.Vector3());
      const center=bounds.getCenter(new THREE.Vector3());
      const canvas=render(group,size,1.88/Math.max(extent.x,extent.y,.01),center.x,center.y);
      const ctx=image.getContext('2d');
      ctx.clearRect(0,0,size,size);
      ctx.drawImage(canvas,0,0);
    }
    try {
      paint();
      // Keep the rig until all its fitted parts have been drawn.
      // The cached icon and all its copies retain only the pixels.
      entry.ready=group.userData.ready?.then(ok=>{
        if(ok)paint();
        return ok;
      }).catch(error=>console.warn('Unable to refresh inventory preview',error))
        .finally(()=>{entry.ready=undefined;dispose(group);});
      return entry;
    } finally { if(!entry.ready)dispose(group); }
  }
  function inspect(item,canvas){
    const group=build(item,true);
    if(!group)return null;
    const pivot=new THREE.Group(),initial=group.quaternion.clone();
    pivot.quaternion.copy(initial);
    group.quaternion.identity();
    // Refit around the final silhouette without resetting the player's
    // rotation and zoom or moving the rig while its assets load.
    function frame(){
      group.removeFromParent();
      group.position.setScalar(0);
      const bounds=item.body?stance.fallenBounds(group):new THREE.Box3().setFromObject(group,true);
      const center=bounds.getCenter(new THREE.Vector3());
      const p=new THREE.Vector3();
      let radius=item.body?bounds.getSize(p).length()*.5:.01;
      if(!item.body)for(const mesh of group.children) {
        const positions=mesh.geometry.attributes.position;
        for(let i=0;i<positions.count;i++)radius=Math.max(radius,p.fromBufferAttribute(positions,i).distanceTo(center));
      }
      group.position.copy(center).negate();
      pivot.scale.setScalar(1/radius);
      pivot.add(group);
    }
    frame();
    const pixels=canvas.width=canvas.height=896;
    const ctx=canvas.getContext('2d');
    const pulse=(isEtherGem(item)&&item.frame===13||item.shape===707||item.shape===839)&&
      !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    // Leave the glass foot clear of the zoom buttons.
    const fit=smallVial(item) ? .8 : item.shape===839 ? .83 : .91;
    let next=0,scale=1,closed=false;
    function paint(){
      const surface=render(pivot,pixels,scale*fit);
      ctx.clearRect(0,0,pixels,pixels);
      ctx.drawImage(surface,0,0);
    }
    group.userData.ready?.then(ok=>{
      if(ok&&!closed){frame();paint();}
    }).catch(error=>console.warn('Unable to refresh inspection view',error));
    // Animate the pulse and falling sand only in the open viewer.
    // Cached pack icons stay still.
    function animate(){
      if(!canvas.isConnected){next=0;return;}
      if(!document.hidden)paint();
      next=setTimeout(animate,65);
    }
    return {
      draw(dx,dy,zoom,reset=false){
        if(reset)pivot.quaternion.copy(initial);
        else pivot.quaternion.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(dy,dx,0))).normalize();
        scale=zoom;
        paint();
        if(pulse&&!next)next=setTimeout(animate,65);
      },
      dispose(){closed=true;clearTimeout(next);dispose(group);}
    };
  }
  // Share the existing WebGL context. The caller keeps a 2D copy while
  // the same surface is used for thumbnails and item inspection.
  function portrait(stage,lens,canvas){
    const {width,height}=canvas;
    if(renderer.domElement.width!==width||renderer.domElement.height!==height)
      renderer.setSize(width,height,false);
    renderer.shadowMap.enabled=true;
    renderer.render(stage,lens);
    const ctx=canvas.getContext('2d');
    ctx.clearRect(0,0,width,height);
    ctx.drawImage(renderer.domElement,0,0);
  }
  return {icon,inspect,portrait};
}

export function renderPortrait(scene,camera,canvas){
  shared??=studio();
  shared.portrait(scene,camera,canvas);
}

export function inspectModel(item,canvas){
  if(!modeled(item))return null;
  shared??=studio();
  return shared.inspect(item,canvas);
}

export function thumbnail(item) {
  if(!modeled(item))return null;
  try {
    // Spell panel and pack use the same reagent meshes even when a stack
    // is split or a spell consumes one of the ingredients.
    const key=item.body?[item.shape,item.frame,item.liveShape,item.liveNpc,item.fallenActor,item.id].join('/'):
      alagnerNotebook(item)?'alagner-notebook':wispWhistle(item)?'wisp-whistle':rowenaRing(item)?'rowena-ring':
      item.shape===842||item.shape===761?[item.shape,item.frame&31].join('/'):
      [item.shape,item.frame,item.name,item.quantity,item.quality].join('/');
    let entry=thumbnails.get(key);
    if(!entry) {
      shared??=studio();
      entry=shared.icon(item);
      if(!entry)return null;
      if(thumbnails.size>=96)thumbnails.delete(thumbnails.keys().next().value);
      thumbnails.set(key,entry);
    }
    const copy=document.createElement('canvas');
    copy.className='inv-model';
    copy.width=copy.height=size;
    copy.setAttribute('aria-hidden','true');
    const ctx=copy.getContext('2d');
    ctx.drawImage(entry.image,0,0);
    entry.ready?.then(ok=>{
      if(!ok)return;
      ctx.clearRect(0,0,size,size);
      ctx.drawImage(entry.image,0,0);
      if(copy.isConnected)window.invalidateOverlay?.();
    });
    return copy;
  } catch(error) {
    // Resource-constrained browsers still have the original decoded icons.
    failed=true;
    console.warn('Inventory previews unavailable',error);
    return null;
  }
}
