import * as T from 'three';
import {mergeGeometries} from './lib/utils/BufferGeometryUtils.js';
import {wardrobe,outfitFor} from './people-wardrobe.js';
import {freeSleeves} from './people-sleeves.js';
import {physique,fitPhysique} from './people-physique.js';
import {childPanel,fitChildTunic} from './people-child-clothes.js';
import {fittedMantle,panelDetail,mageHeaddress,sultanHeaddress} from './people-tailoring.js';
import {linenVeil} from './people-veil.js';
import {ageScholar,scholarLayers,scholarPanel} from './people-alagner.js';
import {rangerHood,rangerBand,rangerMoustache,rangerFace} from './people-ranger.js';
import {batlinStyle,batlinFace,batlinHabit,batlinCowl,batlinDye} from './people-batlin.js';
import {erethianFace,erethianCap} from './people-erethian.js';
import {chucklesFace,motleyDye,jesterCap} from './people-chuckles.js';
import {britishFace,royalCrown,royalCollar} from './people-british.js';
import {motion} from './people-motion.js';
import {dressCast} from './cast-player.js';
import {poseHuman,settleHuman,droppedSpear} from './people-fallen.js';
import {smithRig,fallenSmith} from './people-smith.js';
import {smithNeck,zornFace,smithLayers} from './people-zorn.js';
import {denFace,denOutfit,denGesture,danagBand,danagDye} from './people-den.js';
import {watchHeadwear} from './people-watch.js';
import {pirateHook} from './people-hook.js';
import {gait,balanceLeap} from './people-gait.js';
import {humanCapture} from './people-mocap.js';
import {guardMotion,braceTorso} from './guard-motion.js';
import {gestures} from './people-gesture-data.js';
import {companionGear} from './people-gear.js';
import {batlinMedallion,travelGear,supportsWear} from './avatar-outfit.js';
import {costumeDetails} from './people-costume.js';
import {portraitJewelry} from './people-jewelry.js';
import {portraitHelm} from './people-helms.js';
import {portraitHeadwear} from './people-headwear.js';
import {faerieFlight,isKissme} from './people-faerie.js';
import {articulateJaw,mouthOpening,mouthLining,speechCorners} from './people-speech.js';
import {identity,sculptFace} from './people-identity.js';
import {fitFooting} from './people-footing.js';
import {skinDetail} from './people-skin.js';
import {beardFringe,handlebar} from './people-beard.js';
import {portraitHair} from './people-hair.js';
import {wovenMantle,scoutSurcoat} from './avatar-weave.js';
import {travellerHead} from './avatar-head.js';

// Each local character uses a single indexed GLB primitive and three maps.
// The traveller uses a specular mask in the slot normally used for ORM.
async function loadFigure(name) {
  const response = await fetch(new URL('./people/' + name + '.glb', import.meta.url));
  if (!response.ok) throw Error('Cannot load actor ' + name);
  const data = await response.arrayBuffer(), header = new DataView(data);
  const size = header.getUint32(12,true), bin = 28+size;
  const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(data,20,size)));
  const primitive = gltf.meshes[0].primitives[0];
  function attribute(id, width) {
    const a = gltf.accessors[id], view = gltf.bufferViews[a.bufferView];
    const ArrayType = a.componentType===5126 ? Float32Array : Uint32Array;
    const offset = bin + (view.byteOffset||0) + (a.byteOffset||0);
    return new T.BufferAttribute(new ArrayType(data,offset,a.count*width),width);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',attribute(primitive.attributes.POSITION,3));
  geometry.setAttribute('normal',attribute(primitive.attributes.NORMAL,3));
  geometry.setAttribute('uv',attribute(primitive.attributes.TEXCOORD_0,2));
  geometry.setIndex(attribute(primitive.indices,1));
  async function decode(id) {
    const image = gltf.images[gltf.textures[id].source], view = gltf.bufferViews[image.bufferView];
    const bytes = new Uint8Array(data,bin+(view.byteOffset||0),view.byteLength);
    // The originals all carry three 2048² maps. Keep fine detail on faces
    // and outfits, but a much smaller roughness map is enough for cloth.
    const size=name==='traveller' ? (id===0 ? 2048 : 1024)
      : id===1 ? 512 : id===2 ? 768 : faces[name] ? 1024 : 1536;
    const bitmap = await createImageBitmap(new Blob([bytes],{type:image.mimeType}),{
      colorSpaceConversion:'none',resizeWidth:size,resizeHeight:size,resizeQuality:'high'
    });
    const tex = new T.Texture(bitmap);
    tex.flipY = false;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }
  const [map, orm, normalMap] = await Promise.all([0,1,2].map(decode));
  map.colorSpace = T.SRGBColorSpace;
  const material = new T.MeshStandardMaterial({
    map, normalMap, metalnessMap:orm, roughnessMap:orm, roughness:1, metalness:1
  });
  return {geometry,material};
}

const figures = new Map();
const garments = {
  archer: {floor:-.95, neck:.63, hips:-.087, arm:.24, shoulder:.515, eye:.81,cuff:.187},
  monk: {floor:-.95, neck:.638, hips:-.074, arm:.24, shoulder:.516, eye:.83, robe:true,hem:-.81,cuff:.257},
  king: {floor:-.946, neck:.64, hips:-.09, arm:.29, shoulder:.55, eye:.81,hem:-.52},
  guard: {floor:-.865, neck:.524, hips:-.095, arm:.245, shoulder:.45, eye:.654,hem:-.36,cuff:.25,narrow:.104},
  warrior: {floor:-.87, neck:.647, hips:-.052, arm:.32, shoulder:.53, eye:.81,narrow:.159},
  merchant:{floor:-.782,neck:.628,hips:-.05,arm:.285,shoulder:.493,eye:.807,rigid:true,hem:-.58},
  innkeeper:{floor:-.95,neck:.634,hips:-.06,arm:.33,shoulder:.538,eye:.81,hem:-.524,cuff:.346,narrow:.087},
  farmer:{floor:-.95,neck:.604,hips:-.08,arm:.222,shoulder:.502,eye:.756,hem:-.37,cuff:.335,narrow:.137},
  smith:{floor:-.938,neck:.626,hips:-.06,arm:.325,shoulder:.48,eye:.803,rigid:true,hem:-.67,narrow:.111},
  woman: {floor:-.946, neck:.577, hips:-.116, arm:.235, shoulder:.492, eye:.79, robe:true,hem:-.858,cuff:.335}
};
// Anchor each high-resolution portrait to the neck of its fitted outfit.
const faces = {
  traveller:{scale:.19,y:.782,z:.079,eye:.154,lips:-.224,width:.163,corner:-.006},
  elder:    {scale:.26, y:.693, z:.028, eye:.49, lips:.236,width:.106,corner:-.008},
  beard:    {scale:.185,y:.768, z:.112, eye:.217, lips:-.189,width:.154,corner:-.009},
  villager: {scale:.19, y:.787, z:.054, eye:.19, lips:-.207,width:.165,corner:-.012},
  young:{scale:.196,y:.782,z:.069,eye:.096,lips:-.275,width:.151,corner:.006},
  cropped:{scale:.19,y:.782,z:.079,eye:.154,lips:-.255,width:.164,corner:.005},
  curls:{scale:.196,y:.779,z:.073,eye:.215,lips:-.219,width:.192,corner:.005},
  waves:{scale:.181,y:.79,z:.034,eye:.208,lips:-.21,width:.172,corner:-.004},
  pinned:{scale:.178,y:.789,z:.046,eye:.254,lips:-.126,width:.143,corner:-.002},
  coils:{scale:.181,y:.79,z:.04,eye:.159,lips:-.226,width:.163,corner:-.005},
  boxed:   {scale:.194,y:.77, z:.079,eye:.226,lips:-.169,width:.147,corner:-.002,rim:true},
  bristle: {scale:.185,y:.78, z:.056,eye:.193,lips:-.214,width:.182,corner:.002,rim:true},
  stubble: {scale:.19, y:.784,z:.059,eye:.162,lips:-.238,width:.19, corner:-.001},
  temples: {scale:.184,y:.787,z:.05, eye:.151,lips:-.267,width:.165,corner:.006,rim:true},
  quiff:   {scale:.19, y:.79, z:.056,eye:.126,lips:-.274,width:.17, corner:-.006},
  swept:   {scale:.185,y:.788,z:.062,eye:.142,lips:-.252,width:.178,corner:-.006,rim:true},
  bald:    {scale:.208,y:.756,z:.074,eye:.281,lips:-.079,width:.154,corner:.001},
  straight:{scale:.19, y:.775,z:.038,eye:.264,lips:-.105,width:.15, corner:-.008},
  bob:     {scale:.188,y:.778,z:.035,eye:.252,lips:-.122,width:.16, corner:.005},
  silver:  {scale:.19, y:.789,z:.039,eye:.19, lips:-.181,width:.158,corner:.009},
  parted:  {scale:.198,y:.767,z:.037,eye:.295,lips:-.051,width:.155,corner:-.011}
};
const outfits = {
  bard:'archer',peasant:'monk',mayor:'king',guard:'guard',warrior:'warrior',
  monk:'monk',woman:'woman',king:'king',ranger:'archer',trade:'innkeeper',smith:'smith',
  publican:'innkeeper',farmer:'farmer',noble:'merchant',town:'farmer',child:'farmer',
  sailor:'farmer',penitent:'monk',sage:'monk',lady:'woman',scout:'farmer',jester:'farmer'
};
const smooth = (a,b,x) => {
  const t = T.MathUtils.clamp((x-a)/(b-a),0,1);
  return t*t*(3-2*t);
};
const {sin,cos,abs,PI} = Math;

// Retarget the two elbow arcs to the wider sleeves of the town outfits.
// The voiced gesture envelope handles both the lift and the return.
function speakingArm(clip,phase,weight,k,upper,fore){
  const t=phase*(clip.length/8-1),frame=Math.floor(t);
  const i=8*frame+(k>0?4:0),b=.001*weight*(t-frame),a=.001*weight-b;
  upper.rotation.x+=.25*(clip[i]*a+clip[i+8]*b)-.09*weight;
  upper.rotation.z+=.51*(clip[i+1]*a+clip[i+9]*b);
  fore.rotation.x+=.56*(clip[i+2]*a+clip[i+10]*b);
  fore.rotation.z+=.41*(clip[i+3]*a+clip[i+11]*b);
}

// Each garment was scanned on a different figure. Measure the sternum
// against the pelvis in profile and the distance between sleeves from
// the front. Depth and breadth include the outer clothing. The last two
// numbers place the head above the shoulders in the unscaled bind pose.
//                      width  depth   neck Z   rise
const builds={
  farmer:              [.785, .836,  -.036,  .014],
  woman:               [.836, .878,   .001,  .006],
  innkeeper:           [.795, .797,  -.042,  .014],
  archer:              [.803, .854,   .002,  .009],
  warrior:             [.812, .795,   .018,  .027],
  merchant:            [.85,  .798,  -.017,  .001],
  monk:                [.814, .87,    .019,  .011],
  king:                [.824, .867,   .067,  .001],
  guard:               [.805, .858,   .002,  .008],
  // The bellows grip is fixed in world space. Keep the smith's reach.
  smith:               [.882, 1,     -.207,  .001]
};

function proportions(body,style,player){
  let [breadth,depth,center,rise]=builds[body];
  // The original heads on these garments share vertices with their
  // clothes. Preserve the connection when they turn.
  if(!style.face){breadth+=.04;depth+=.045;}
  const width=breadth*style.width*(body==='innkeeper'?.84:body==='merchant'?.86:1);
  const height=body==='guard'||body==='merchant'?1.122:body==='warrior'?1.064:
    body==='woman'?.973:player?.995:body==='smith'||style.type==='child'?1.047:1.006;
  const fixed=style.veil||style.sintag||style.danag||style.alagner||style.hood||
    style.batlin||style.erethian||body==='smith'&&style.face||style.chuckles;
  return {width,depth:depth*(style.depth??1),scale:height*style.stature,center:fixed?null:center,rise:fixed?0:rise};
}

// Frayed warp and weft, stretched creases, and a softer underlying yarn.
// Use mipmapped data to keep the weave from crawling in the distance.
let fibres;
function weave() {
  if (fibres) return fibres;
  const size=256, data=new Uint8Array(size*size*4);
  let seed=827;
  function random() {
    seed=Math.imul(1664525,seed)+1013904223|0;
    return (seed>>>0)/4294967296;
  }
  for(let j=0;j<size;j++) for(let i=0;i<size;i++) {
    const u=2*PI*i/size,v=2*PI*j/size;
    const warp=sin(u*54+sin(3*v)+.27*cos(17*v)), fill=cos(v*53+.42*sin(6*u));
    const wide=sin(4*u+cos(3*v))*cos(7*v+sin(6*u))+sin(13*u+9*v)*.3;
    const fibre=(warp*fill*.65+warp*.18+fill*.17)+.8*(random()-.5);
    const index=(j*size+i)*4;
    data[index]=Math.max(0,Math.min(255,167+fibre*46+wide*11));
    data[index+1]=Math.max(0,Math.min(255,181+fibre*45+wide*15));
    data[index+2]=Math.max(0,Math.min(255,172+fibre*43+wide*9));
    data[index+3]=255;
  }
  fibres=new T.DataTexture(data,size,size);
  fibres.wrapS=fibres.wrapT=T.RepeatWrapping;
  fibres.magFilter=T.LinearFilter;
  fibres.minFilter=T.LinearMipMapLinearFilter;
  fibres.generateMipmaps=true;
  fibres.anisotropy=4;
  fibres.needsUpdate=true;
  return fibres;
}

const clothCache=new Map();
const claspMetal=new T.MeshStandardMaterial({color:0xc39558,roughness:.34,metalness:.42});
const cabochon=new T.MeshStandardMaterial({color:0x24787e,roughness:.23,metalness:.27});
const strap=new T.MeshStandardMaterial({color:0x592c1b,roughness:.85});
function fabric(color) {
  if (!clothCache.has(color)) {
    const map=weave();
    clothCache.set(color,new T.MeshStandardMaterial({
      map,color,vertexColors:true,bumpMap:map,bumpScale:.002,roughness:.92,side:T.DoubleSide
    }));
  }
  return clothCache.get(color);
}

function tailor(material,style,body) {
  const {type,dye,skin,fixed}=style;
  const panel=style.avatar?'avatar':style.chuckles?'chuckles':style.batlin?'batlin':style.penumbra?'penumbra':style.sultan?'martingo':type;
  const m=material.clone();
  if(style.physique)m.defines={...m.defines,FITTED_BODY:1};
  if(style.green)m.defines={...m.defines,FOREST_GREEN:1};
  if(style.mouse)m.defines={...m.defines,MOUSE_COSTUME:1};
  if(style.dirtyHands)m.defines={...m.defines,DIRTY_HANDS:1};
  if(body==='smith'&&style.face==='curls')m.defines.SMITH_SLEEVES=1;
  const colors={
    bard:`float moss = smoothstep(.004,.024,base.g-base.r);
      base=mix(base,vec3(3.2,1.4,.65)*base.g, moss*(1.-smoothstep(.24,.315,tailorPos.y)));
      base*=vec3(1.04,.93,.78);`,
    mayor:`float crimson=smoothstep(.01,.16,base.r-base.b*3.);
      base=mix(base,vec3(.055,.185,.41)*base.r,crimson);
      base*=mix(vec3(1.),vec3(.81,.73,.55),smoothstep(.51,.81,base.g));`,
    peasant:`base*=vec3(1.19,.90,.64);`,
    guard:`base*=vec3(.87,.89,.92);`
  };
  const child=type==='child';
  const dress=new T.Color(dye).multiplyScalar(child?1:3.4);
  const trim=new T.Color(style.accent).multiplyScalar(child?1:2.3);
  m.onBeforeCompile=shader=>{
    shader.uniforms.threads={value:weave()};
    shader.uniforms.dye={value:dress};
    shader.uniforms.trim={value:trim};
    shader.uniforms.skinTone={value:new T.Color(skin)};
    if(child){
      shader.uniforms.design={value:style.design};
      shader.uniforms.hem={value:style.hem};
      shader.uniforms.sleeveDye={value:new T.Color(style.sleeve)};
      shader.fragmentShader='uniform int design; uniform float hem; uniform vec3 sleeveDye;\n'+shader.fragmentShader;
    }
    // Keep embroidery, belt, glove and skin masks on their original
    // vertices when the garment is let out or taken in.
    shader.vertexShader=`
      varying vec3 tailorPos;
      #ifdef FITTED_BODY
        attribute vec3 garmentPosition;
      #endif
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      #ifdef FITTED_BODY
        tailorPos=garmentPosition;
      #else
        tailorPos=position;
      #endif
    `);
    shader.fragmentShader='varying vec3 tailorPos; uniform sampler2D threads; uniform vec3 dye,trim,skinTone;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 base=diffuseColor.rgb;
      ${colors[type]||''}
      ${fixed?'':`
      float faceRegion=smoothstep(.52,.66,tailorPos.y)*(1.-smoothstep(.135,.21,abs(tailorPos.x)));
      float hands=smoothstep(.225,.283,abs(tailorPos.x))*(1.-smoothstep(.04,.13,tailorPos.y))*smoothstep(-.31,-.207,tailorPos.y);
      ${body==='innkeeper'?'hands=smoothstep(.345,.377,abs(tailorPos.x))*(1.-smoothstep(.025,.085,tailorPos.y))*smoothstep(-.35,-.264,tailorPos.y);':''}
      ${body==='farmer'&&type==='farmer'?'hands=max(hands,smoothstep(.32,.38,tailorPos.x));':''}
      float skinMask=max(faceRegion,hands)*smoothstep(.018,.12,base.r-base.b);
      #ifdef SMITH_SLEEVES
        float forearm=smoothstep(.27,.37,abs(tailorPos.x-.102))*(1.-smoothstep(.31,.45,tailorPos.y));
        skinMask=max(skinMask,forearm*smoothstep(.08,.34,base.r));
      #endif
      float lum=dot(base,vec3(.41,.47,.12));
      ${child?childPanel:`
      vec3 shadeColor=mix(dye,trim,smoothstep(.19,.4,tailorPos.y)*.15);
      float useDye=${body==='guard'?'smoothstep(.012,.071,base.r-base.g*2.)*.32':
        body==='warrior'||body==='smith'?'smoothstep(.005,.061,base.r-base.b)*.52':
        garments[body].robe?'smoothstep(-.92,-.83,tailorPos.y)*.74':
        'smoothstep(-.76,-.58,tailorPos.y)*.72'};
      float accessories=${body==='merchant'?'smoothstep(.235,.31,abs(tailorPos.x))':'0.'};
      vec3 garment=mix(base,lum*(.19+shadeColor*1.48),useDye*(1.-faceRegion)*(1.-accessories)*(1.-hands));
      base=mix(garment,base*skinTone,skinMask);
      `}
      `}
      ${style.danag?danagDye:style.chuckles?motleyDye:style.batlin?batlinDye:style.alagner?scholarPanel:panelDetail(panel)}
      ${style.avatar?scoutSurcoat:''}
      #ifdef FOREST_GREEN
        float greenCloth=smoothstep(-.94,-.75,tailorPos.y)*(1.-hands);
        base=mix(base,vec3(.38,1.24,.49)*dot(base,vec3(.4,.46,.14)),greenCloth);
      #endif
      #ifdef MOUSE_COSTUME
        float plush=dot(base,vec3(.4,.46,.14));
        base=mix(base,vec3(.99,.96,1.06)*plush,.96*(1.-hands));
      #endif
      #ifdef DIRTY_HANDS
        float soil=texture2D(threads,tailorPos.xy*1.87+tailorPos.z*3.53).g;
        base*=1.-vec3(.49,.62,.73)*hands*smoothstep(.54,.76,soil);
      #endif
      float textureDetail=texture2D(threads,tailorPos.xy*4.9+tailorPos.z*vec2(2.4,.7)).g-.71;
      float shade=1.-.32*exp(-20.*length(tailorPos-vec3(0.,.635,.12)));
      diffuseColor.rgb=max(vec3(0.),base*(1.+textureDetail)*shade);`);
  };
  m.customProgramCacheKey=()=>style.danag?'den-branch-robe':style.alagner?'alagner-robe':style.penumbra?'penumbra-gown':panel;
  return m;
}

// Elliptical draped rings, one continuous strip per trim or cloth panel.
function clothRings(parent,material,rings,slump=0,offsetX=0,offsetZ=0,centered=false) {
  const p=[], c=[], uv=[], tri=[], steps=80;
  let distance=0;
  rings.forEach(([y,w,d,light],r)=>{
    if(r) distance+=Math.hypot(y-rings[r-1][0],w-rings[r-1][1]);
    // Bring the top fold level and back to the neck joint, leaving
    // the shoulder drape and the matching gold trim in place.
    const rim=centered?T.MathUtils.smoothstep(y,.519,.624):0;
    for(let i=0;i<=steps;i++) {
      const u=i/steps,a=u*2*PI, ripple=.014*sin(a*9+.26*r)+.014*cos(a*5-.13*r);
      const drop=slump*cos(a+.34)-slump*.13*cos(3*a+.4*r);
      const fold=rim?T.MathUtils.lerp(drop,.026*cos(a)-.0016*cos(3*a+.4*r),rim):drop;
      p.push(offsetX+sin(a)*w*(1+ripple),y-fold,
        offsetZ-.016*rim+cos(a)*(d-.012*rim)*(1+ripple));
      const col=light*(1+.09*cos(6*a+.7*r));
      c.push(col,col,col); uv.push(u*5,distance*5.6);
      if(i>0 && r>0) {
        const end=r*(steps+1)+i;
        tri.push(end-steps-2,end-steps-1,end-1,end-1,end-steps-1,end);
      }
    }
  });
  const g=new T.BufferGeometry();
  g.setIndex(tri);
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(c,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  const item=new T.Mesh(g,material);
  item.position.copy(parent.pivot).negate();
  item.castShadow=item.receiveShadow=true;
  parent.add(item);
  return item;
}

function glove({fore,k}) {
  const pieces=[];
  function section(x,y,z,w,h,d,tilt=0) {
    const g=new T.SphereGeometry(1,16,12);
    g.scale(w,h,d);
    g.rotateZ(k*tilt);
    g.translate(x*k-fore.pivot.x,y-fore.pivot.y,z-fore.pivot.z);
    pieces.push(g);
  }
  section(.286,-.063,.121,.05,.079,.062,.085);
  section(.293,-.008,.111,.066,.028,.072);
  section(.257,-.066,.165,.018,.053,.019,-.38);
  for(let i=0;i<4;++i) section(.279,-.128+(i===0?.008:0),.089+.023*i,.016,.046,.014,-.26);
  const mesh=new T.Mesh(mergeGeometries(pieces),strap);
  mesh.castShadow=mesh.receiveShadow=true;
  fore.add(mesh);
  return mesh;
}

function accessories(style,body,trunk,head,sides,player,geometry,freeHands,neckZ) {
  // Keep the original ermine, adding just the turned edge of the tunic
  // where it meets the speaking neck.
  if(style.british)return [clothRings(trunk,fabric(0x1a3054),[
    [.554,.092,.074,.54],[.607,.091,.111,.86],[.625,.087,.104,1.24],
    [.643,.085,.095,.67],[.651,.085,.088,.95],[.642,.058,.052,.52]
  ],.015,0,.068)];
  if(style.danag||style.sintag)return denOutfit(style,trunk,fabric(0xffffff),geometry);
  if(body==='smith'&&style.face)return smithLayers(trunk,fabric(0xffffff),style.zorn?undefined:style.skin);
  if(style.alagner&&!player)return scholarLayers(head,trunk,fabric(0xffffff),geometry);
  const {type}=style;
  const set=[];
  const cloth=(bone,color,rings,...params)=>set.push(clothRings(bone,fabric(color),rings,...params));
  function tunic(color,rings) {
    const item=clothRings(trunk,fabric(color),rings,.012);
    item.userData.tunic=true;
    set.push(item);
  }
  function piece(shape,material,x,y,z,scale) {
    const mesh=new T.Mesh(shape,material);
    mesh.position.set(x,y,z).sub(trunk.pivot);
    if (scale) mesh.scale.fromArray(scale);
    mesh.castShadow=mesh.receiveShadow=true;
    trunk.add(mesh);
    set.push(mesh);
    return mesh;
  }
  function clasp(x,y,z,scale=1) {
    piece(new T.CylinderGeometry(.044*scale,.045*scale,.016,20),claspMetal,x,y,z).rotation.x=PI/2;
    piece(new T.TorusGeometry(.032*scale,.005,8,24),strap,x,y,z+.009);
    piece(new T.SphereGeometry(.023*scale,18,9),cabochon,x,y,z+.009,[1,1,.59]);
  }
  if(style.watch){
    // Tuck the trimmed edge of the mail under a padded standing collar.
    cloth(trunk,0x483732,[[.437,.12,.085,.34],[.47,.168,.144,.58],[.479,.166,.152,.87],
      [.484,.164,.15,1.17],[.489,.158,.141,.52],[.509,.141,.131,.95],
      [.523,.129,.126,.75],[.539,.12,.115,.68],[.546,.123,.12,1.27],
      [.551,.122,.119,1.12],[.554,.115,.111,.88],[.548,.103,.097,.56],
      [.531,.077,.078,.38],[.517,.033,.04,.26]],.031,0,-.01);
    return set;
  }
  if(style.batlin)set.push(batlinCowl(trunk,fabric(0xffffff)));
  else if(style.face&&!player&&!style.veil&&!style.seer)set.push(...fittedMantle(style,body,trunk,geometry,neckZ));
  if(style.seer){
    // Roll the shawl inward over the white edge of the underlying tunic.
    cloth(trunk,0x542338,[[.426,.313,.204,.78],[.439,.318,.21,.95],[.46,.304,.205,.68],
      [.5,.272,.193,.96],[.55,.219,.152,.82],[.574,.173,.139,1],[.598,.139,.136,.73],
      [.614,.142,.131,.84],[.624,.117,.132,.93],[.631,.086,.09,.75],
      [.637,.056,.061,.55],[.616,.013,.015,.31]],.044);
    cloth(trunk,0xc48d49,[[.437,.319,.215,.87],[.447,.317,.214,1.17]],.044);
    clasp(0,.457,.211,.76);
  }
  if(type==='ranger'&&style.face){
    // The folded cowl stays on the shoulders with the hood up or down.
    if(style.hood)cloth(head,0x463628,[[.598,.106,.088,.5],[.666,.094,.102,.68],
      [.699,.079,.096,.62],[.724,.068,.073,.42]],.007,0,.02);
    cloth(trunk,style.shamino?0x394c34:style.accent,[[.582,.157,.137,.57],[.616,.178,.164,.9],
      [.64,.162,.154,.63],[.658,.153,.153,1.1],[.671,.144,.136,.87],
      [.699,.123,.109,.86],[.693,.089,.085,.54],[.626,.065,.064,.38]],.044);
  }
  if(freeHands){
    // The ranger's original prop was joined to both palms and to the
    // tunic. Close the seam under a matching folded sash and new gloves.
    set.push(...sides.map(glove));
    tunic(0x34433f,[[-.261,.226,.18,.62],[-.244,.28,.223,.94],[-.234,.279,.22,1.1],
      [-.226,.272,.218,.84],[-.056,.246,.215,.95],[.096,.229,.206,.8],[.144,.185,.179,.66],
      [.156,.167,.105,.57]]);
  } else if (type==='bard') {
    set.push(...sides.map(glove));
    tunic(0x62472c,[[-.245,.253,.199,.48],[-.221,.27,.23,.88],[-.186,.267,.224,1],
      [-.116,.248,.21,.88],[.041,.224,.205,.92],[.138,.213,.202,.61]]);
    tunic(0xb28147,[[-.215,.272,.234,.72],[-.205,.271,.235,1.2]]);
    cloth(trunk,0x63391f,[[.111,.215,.18,.5],[.118,.233,.216,.98],
      [.19,.22,.207,.94],[.20,.189,.162,.6]],.003,0,.012);
    clasp(.011,.162,.223,.92);
  } else if (type==='peasant') {
    if(style.headwear)return set;
    cloth(head,0xa47238,[[.876,.092,.121,.6],[.893,.105,.131,.85],[.907,.108,.128,1.08],[.912,.107,.133,.68],
      [.923,.125,.144,.84],[.962,.129,.14,1],[.994,.109,.119,1.02],[1.009,.07,.07,.75],[1.019,.001,.001,.6]],.006,.004,.055);
    cloth(head,0x714426,[[.89,.107,.135,.61],[.9,.11,.135,.97]],.006,.004,.055);
  } else if(body==='warrior' && style.face) {
    // Nest the lining under the raised mantle and turn its edge back at
    // the throat. A wide scarf would emerge through the fur at the sides.
    cloth(trunk,0x362e2a,[[.582,.166,.169,.54],[.624,.164,.164,.7],
      [.653,.161,.15,.91],[.676,.156,.133,.98],[.677,.132,.102,.89],
      [.663,.106,.086,.75],[.613,.069,.067,.43]],.017,0,-.015);
  } else if(style.face){
    const y=garments[body].neck;
    const z=body==='woman'?-.026:body==='innkeeper'?.05:0;
    if(style.veil){
      cloth(trunk,style.accent,[[.362,.337,.22,.48],[.382,.366,.228,.77],
        [.415,.362,.224,.98],[.47,.332,.211,.78],[.5,.316,.195,1.02],[.541,.263,.181,.9],
        [.561,.203,.159,.83],[.574,.185,.158,.69],[.583,.187,.161,1.06],
        [.608,.137,.127,.92],[.618,.099,.107,.71],[.604,.078,.09,.38],[.593,.024,.042,.16]],.025,0,-.011);
      cloth(trunk,0xcfa571,[[.381,.373,.232,.86],[.388,.373,.232,1.12]],.025,0,-.011);
      const chain=new T.CatmullRomCurve3([[-.139,.576,.065],[-.13,.533,.138],[-.108,.518,.16],
        [-.077,.5,.176],[0,.476,.191],[.077,.5,.176],[.108,.518,.16],[.13,.533,.138],[.139,.576,.065]]
        .map(p=>new T.Vector3(...p)));
      piece(new T.TubeGeometry(chain,36,.0031,7),claspMetal,0,0,0);
      clasp(0,.454,.202,.57);
    } else if(player){
      // A folded edge rests on the shoulders and dips to the clasp at
      // the throat. Leave space outside the neck for a cuirass or pack.
      const centered=style.avatar&&head.children.some(m=>m.userData.hero);
      cloth(trunk,style.accent,[[.462,.178,.127,.47],[.508,.235,.181,.73],
        [.516,.24,.187,1.07],[.527,.222,.181,.77],[.542,.197,.168,.65],
        [.547,.199,.174,.96],[.57,.177,.164,1.06],[.583,.158,.146,.7],
        [.602,.161,.152,1.05],[.618,.153,.146,1.1],[.638,.125,.122,.7],
        [.649,.095,centered?.101:.095,.49],[.623,.043,centered?.039:.061,.22]],.042,0,-.02,centered);
      set.at(-1).name='Mantle collar';
      wovenMantle(set.at(-1).material);
      cloth(trunk,0xc49352,[[.514,.241,.188,.86],[.52,.239,.187,1.04]],.042,0,-.02);
      clasp(.004,.504,.16,.675);
    }
    if(!style.headwear&&(style.hat||type==='jester'&&!style.chuckles)){
      const top=type==='jester'?.115:0;
      cloth(head,style.dye,[[y+.229,.093,.109,.66],[y+.246,.118,.137,1],
        [y+.26,.12,.139,.8],[y+.281,.144,.148,.95],[y+.31,.142,.146,1.1],
        [y+.353+top,.092,.117,.89],[y+.38+top,.004,.003,.69]],.008,0,z+.047);
    }
  }
  return set;
}

// Tailor a two-sleeved tunic from the free arm of the source figure.
// Clip at the centre seam, interpolating UVs and normals on cut edges.
const patterns=new Map();
function symmetric(body) {
  if(patterns.has(body))return patterns.get(body);
  const original=figures.get(body).geometry;
  const {position:p,normal:n,uv}=original.attributes,indices=original.index.array;
  const P=[],N=[],U=[],I=[],map=new Map();
  function vertex(a,b=a){
    const key=a*p.count+b;
    if(map.has(key))return map.get(key);
    const t=a===b?0:p.getX(a)/(p.getX(a)-p.getX(b));
    const mix=(attr,i)=>attr.array[attr.itemSize*a+i]*(1-t)+attr.array[attr.itemSize*b+i]*t;
    const id=P.length/3;
    for(const k of [1,-1]){
      P.push(k*mix(p,0),mix(p,1),mix(p,2));
      N.push(k*mix(n,0),mix(n,1),mix(n,2));
      U.push(mix(uv,0),mix(uv,1));
    }
    map.set(key,id);
    return id;
  }
  for(let i=0;i<indices.length;i+=3){
    const row=[];
    for(let j=0;j<3;j++){
      const a=indices[i+j],b=indices[i+(j+1)%3],x=p.getX(a),y=p.getX(b);
      if(body==='guard'?x>=0:x<=0)row.push(vertex(a));
      if(x*y<0)row.push(vertex(a,b));
    }
    for(let j=2;j<row.length;j++){
      const a=row[0],b=row[j-1],c=row[j];
      I.push(a,b,c,a+1,c+1,b+1);
    }
  }
  const g=new T.BufferGeometry();
  g.setIndex(I);
  for(const [name,values,size] of [['position',P,3],['normal',N,3],['uv',U,2]])
    g.setAttribute(name,new T.Float32BufferAttribute(values,size));
  patterns.set(body,g);
  return g;
}

function fittedGeometry(source, keep) {
  const g = source.clone();
  const {array:p} = g.attributes.position, tris = g.index.array;
  const Index=g.attributes.position.count>65535?Uint32Array:Uint16Array;
  const indices=new Index(tris.length);
  let count=0;
  for(let i=0; i<tris.length; i+=3) {
    const a=tris[i]*3, b=tris[i+1]*3, c=tris[i+2]*3;
    if (keep((p[a]+p[b]+p[c])/3,(p[a+1]+p[b+1]+p[c+1])/3,(p[a+2]+p[b+2]+p[c+2])/3)) {
      indices[count++]=tris[i];
      indices[count++]=tris[i+1];
      indices[count++]=tris[i+2];
    }
  }
  g.setIndex(new T.BufferAttribute(indices.subarray(0,count),1));
  return g;
}

function heldProp(body,x,y,z) {
  return body==='guard' && x<-.29 && z>.22 || body==='warrior' && y<.25 && z>.31 ||
    body==='farmer' && x>.329 && z>.189 || body==='smith' && z>.255;
}

// On this figure the high back of the cloak extends above the chin and
// all the way across the centre line. Limit the neck cut and its taper to
// the opening in front. Blend to zero before reaching the shoulders.
function warriorNeck(x,z) {
  return smooth(.115,.073,abs(x))*smooth(-.119,-.085,z);
}

// Lateral distance to the diagonal centre seam of the archer's quiver
// in the original garment. This accessory is welded to the tunic.
const quiverOffset=(x,y)=>abs(x+.38*y-.124);

// A garment's cut, weights and folds are shared by many townsfolk. Cache
// the unmodified pattern before adding individual mantles and accessories.
// The pattern count depends on the finite outfits, never on NPC identity.
const bodyPatterns=new Map();
function fitBody(type, body, neck, floor, swap, freeHands, hook, companion, oneArm, fallen) {
  const cut=oneArm?'one-arm':type==='bard'||type==='king'||type==='peasant'?type:'';
  const key=[body,cut,!!swap,freeHands,!!hook,companion,fallen].join('/');
  if(bodyPatterns.has(key))return bodyPatterns.get(key);
  const both=!oneArm&&(swap&&['woman','farmer','innkeeper'].includes(body)||
    fallen&&['guard','farmer','innkeeper'].includes(body));
  const source=both?symmetric(body):figures.get(body).geometry;
  const g=fittedGeometry(source,(x,y,z) => {
    if (y<floor-.002) return false; // Trim display plinths.
    if(fallen){
      // Leave the clasped gauntlets, removing the blade and pommel.
      if(body==='warrior'&&z>.25&&(y<.158||y>.34))return false;
    }
    if (hook&&x<-.343&&y<.029)return false; // Right hand ends inside the leather cuff.
    // Keep the publican's tankard on the left and end the other sleeve
    // at the shoulder. The folded linen cap closes the cut.
    if (oneArm&&x<(y<.036?-.355:-.30)&&y<.465&&y>-.3)return false;
    // The farmer stands off-centre. Do not mirror the sliver of the far
    // boot that crosses the tunic's centre line below the hem.
    if (both&&body==='farmer'&&y<-.345&&abs(x)<.095)return false;
    if (swap && y>neck && !(body==='archer' && z<-.11 && x<-.07)) {
      if(type==='king'&&body==='king'&&y<.716)return true;
      if(body==='guard'&&heldProp(body,x,y,z))return true;
      if(body==='warrior'&&y<.802&&warriorNeck(x,z)<.5)return true;
      if(body==='merchant'&&abs(x)>.148&&y<.802)return true;
      return false;
    }
    if (type==='bard'||freeHands) {
      if (abs(x)>.386 && y<.235 || abs(x)>.348 && y<.047 || y<-.007 && y>-.201) return false;
      if (abs(x)>.145 && y<.189 && y>.17 && z>.137 && z<.15) return false;
      if (abs(x)<.225 && y>=-.007 && y<.097) return false;
    }
    return true;
  });
  if(swap&&type==='king'&&body==='king')royalCollar(g);
  else if(swap&&body==='smith')smithNeck(g);
  else if(swap&&body!=='king'&&body!=='archer'&&type!=='peasant'){
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const y=p.getY(i),x=p.getX(i);
      if(y<neck-.074)continue;
      if(body==='guard'&&heldProp(body,x,y,p.getZ(i)))continue;
      if(body==='merchant'&&abs(x)>.162)continue;
      let fold=smooth(neck-.074,neck-.001,y);
      if(body==='warrior')fold*=warriorNeck(x,p.getZ(i))*smooth(0,.08,p.getZ(i));
      if(body==='farmer')p.setY(i,y-.057*fold);
      p.setX(i,x*(1-.5*fold));
      p.setZ(i,p.getZ(i)*(1-.57*fold));
    }
  }
  if (type==='bard'||freeHands) {
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++) {
      const y=p.getY(i);
      // The bard adds a thick red mantle over the original tunic. Leave
      // clearance over its rolled hem and blend back into the belt below.
      if(type==='bard'&&y>.15&&p.getZ(i)<-.11){
        const z=p.getZ(i),width=quiverOffset(p.getX(i),y);
        const lift=.05*smooth(.15,.28,y)*smooth(.081,.057,width)*
          Math.max(smooth(-.123,-.164,z),smooth(.59,.67,y));
        p.setZ(i,z-lift);
      }
      if (y<-.155 && y>-.29) {
        const narrow=smooth(-.29,-.205,y);
        p.setZ(i,p.getZ(i)*(1-.42*narrow));
        p.setX(i,p.getX(i)*(1-.17*narrow));
      }
    }
  }
  fitFooting(g,body,swap);
  if(swap&&body==='merchant'){
    // The original stiff white ruff protrudes past the replacement
    // shoulder cloth in profile. Fold its rear edge under the lining.
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const y=p.getY(i),z=p.getZ(i);
      if(y<.32||z>-.09)continue;
      const tuck=smooth(.32,.48,y)*smooth(-.09,-.22,z);
      p.setZ(i,z*(1-.35*tuck));
      p.setY(i,y-.069*tuck);
    }
  }
  if(body==='warrior'){
    // The donor's fur rises above the ear at the back. Settle it onto
    // the shoulder blades while leaving the jaw and breastplate alone.
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const y=p.getY(i),z=p.getZ(i);
      if(y<.356)continue;
      const back=smooth(.061,-.139,z);
      const fur=back+(1-back)*smooth(.089,.175,abs(p.getX(i)));
      p.setY(i,y-.083*smooth(.356,.769,y)*fur);
    }
  }
  // As the wearer kneels, cloth bunches forward over the knees. Pin shoe
  // soles and cape hems to the ground while lowering the hips and hands.
  const p=g.attributes.position, kneel=new Float32Array(p.count*3);
  // Keep the four seat terms in double precision. Only the seat height
  // and depth vary with stature. Round once when fitting the wearer.
  const seat=new Float64Array(p.count*4);
  const {hem,robe,hips,cuff}=garments[body];
  const foldUp=robe&&new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    // Triangles left by the plinth trim can still have corners a few
    // millimetres below the sole used by the leg solver.
    if(y<floor||body==='merchant'&&y<floor+.024)p.setY(i,floor);
    const t=T.MathUtils.clamp((-.05-y)/(-floor-.155),0,1);
    const fold=smooth(type==='bard' ? -.277 : -.03,-.46,y)*smooth(floor,-.52,y)*
      (garments[body].robe ? 1 : .49);
    const front=smooth(-.17,.065,z);
    const leading=smooth(-.09,.09,x);
    if(robe&&y<-.17) {
      // Gather a long skirt above the shoes and flare its hem to make
      // room for the raised knee on either side of the step.
      const bell=smooth(-.18,hem,y)*smooth(hem-.076,hem,y);
      foldUp[3*i+1]=.097*bell;
      foldUp[3*i+2]=(z+.04)*.56*bell;
    }
    const foot=t*(leading*.26-.12)*(type==='bard' ? smooth(-.3,-.45,y) : 1);
    const cloak=body==='king'||body==='warrior' ? smooth(-.06,-.17,z) : 0;
    // A sitting figure rests both thighs on the seat, with the shins
    // reaching the floor just beyond the seat's front edge.
    const sleeve=cuff&&abs(x)>cuff&&y>(body==='innkeeper'||body==='farmer'?-.32:-.17);
    if (!sleeve&&y<hips) {
      const thigh=T.MathUtils.clamp((hips-y)/((hips-floor-.104)*.55),0,1);
      const bend=.7*thigh+.3*smooth(0,1,thigh);
      const round=sin(thigh*PI)*(1-cloak);
      seat[i*4]=bend;
      seat[i*4+1]=(.041+.53*z)*round;
      seat[i*4+2]=.435*bend*(1-cloak);
      seat[i*4+3]=round;
    }
    kneel[3*i]=x*.095*t;
    kneel[3*i+1]=.385*t;
    kneel[3*i+2]=fold*front*(.155+.098*sin(12*x)) + foot*(1-cloak) - .12*cloak*t;
    if (heldProp(body,x,y,z)) {
      seat[4*i]=T.MathUtils.clamp((.16-y)/(.16-floor),0,1);
      seat[4*i+1]=seat[4*i+2]=seat[4*i+3]=0;
      kneel[3*i]=0;
      kneel[3*i+1]=.41*T.MathUtils.clamp((.16-y)/(.16-floor),0,1);
      kneel[3*i+2]=0;
    }
  }
  g.morphTargetsRelative=true;
  g.morphAttributes.position=[new T.BufferAttribute(kneel,3)];
  if(foldUp)g.morphAttributes.position.push(new T.BufferAttribute(foldUp,3));
  const pattern={geometry:g,seat};
  bodyPatterns.set(key,pattern);
  return pattern;
}

function dress({geometry,seat},seatDip,depthScale){
  const g=geometry.clone(),sit=new Float32Array(g.attributes.position.count*3);
  for(let i=0,j=0;i<seat.length;i+=4,j+=3){
    sit[j+1]=seatDip*seat[i]+seat[i+1];
    sit[j+2]=seat[i+2]/depthScale-.57*geometry.attributes.position.getZ(j/3)*seat[i+3];
  }
  g.morphAttributes.position.splice(1,0,new T.BufferAttribute(sit,3));
  return g;
}

// Bind vertices in model space. Blend at the shoulders, knees and elbows.
// A skirt follows the hips with a much smaller step than a trouser leg.
function skeleton(geometry, garment, body, swap, companion,hinge,hook,fallen) {
  const {hips,neck,arm,shoulder,floor,robe,hem,cuff} = garment;
  const knee=(floor+.104+hips)/2, elbow=(shoulder+.01)/2;
  const hand=fallen&&body==='woman'?-.126:fallen&&body!=='innkeeper'?-.195:
    body==='archer'?-.15:body==='innkeeper'||body==='farmer'?-.32:-.245;
  const bones=[];
  function joint(parent, x, y, z) {
    const bone=new T.Bone();
    bone.position.set(x,y,z);
    bone.pivot=bone.position.clone();
    bone.index=bones.length;
    if(parent) {
      parent.add(bone);
      bone.position.sub(parent.pivot);
    }
    bones.push(bone);
    return bone;
  }
  const root=joint(null,0,hips,0);
  const trunk=joint(root,0,.08,0);
  const head=body==='smith'&&swap?joint(trunk,.102,neck,-.183):joint(trunk,0,neck,hinge??(body==='king' ? .1 : .02));
  const cape=joint(trunk,0,.47,-.13);
  // The child's mirrored sleeves sit well behind the tunic's centre
  // line. Centre their pivots in the cloth before solving the hand pose.
  const shortSleeve=companion&&body==='farmer';
  const sides=[-1,1].map(k=>{
    const right=hook&&k<0;
    const upper=joint(trunk,k*(right?.254:arm),shoulder,right?-.075:shortSleeve?-.053:0);
    const fore=joint(upper,k*(right?.368:shortSleeve?.335:.306),elbow,right?-.11:shortSleeve?-.103:.023);
    const thigh=joint(root,k*.115,hips,0);
    const shin=joint(thigh,k*.127,knee,0);
    const foot=joint(shin,k*.15,floor+.104,0);
    return {k,upper,fore,thigh,shin,foot};
  });
  // Bone transforms are per actor. The vertex-to-bone mapping is fixed
  // for the cut and can be copied with the rest of the garment.
  if(geometry.attributes.skinWeight)return {bones,root,trunk,head,cape,sides};
  const p=geometry.attributes.position;
  const indices=new Uint16Array(p.count*4), weights=new Float32Array(p.count*4);
  // The replacement head has its own mesh. Leave the high mantle and
  // lining on the chest when the wearer turns to speak.
  const highMantle=(body==='warrior'||body==='smith')&&swap;
  for (let i=0;i<p.count;++i) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),w=abs(x);
    const {upper,fore,thigh,shin,foot}=sides[x<0 ? 0 : 1];
    let edge=cuff?cuff+(arm-cuff-.054)*smooth(-.1,.39,y):Infinity;
    // Keep the belt on the torso when a hand crosses the body.
    if(companion)edge=Math.max(edge,shortSleeve?.346-.39*Math.max(0,y):.205-.025*smooth(.14,.34,y));
    // A long swing needs the whole cuff, including the inside of the palm.
    // Place the seam in the air gap below the armpit, then blend through
    // the shoulder. The original small gestures use tighter sleeve weights.
    if(fallen&&cuff){
      const seam=body==='guard'?.221:body==='farmer'?.316:body==='monk'?.237:
        body==='archer'?.204:body==='innkeeper'?.35:.284;
      edge=seam+(arm-.091-seam)*smooth(.03,shoulder,y);
      if(body==='guard')edge+=.043*smooth(.02,-.128,y);
      if(body==='monk')edge+=.057*smooth(.02,-.142,y);
    }
    let a,b,t;
    // The archer outfit includes a diagonal quiver in the same primitive
    // as the tunic. Its upper half straddles the neck weight boundary.
    // Follow the chest along the full projection, including both edges,
    // so a glance cannot fan the triangles apart.
    if (body==='archer'&&y>neck-.056&&z<-.11&&quiverOffset(x,y)<.061) {
      a=b=trunk; t=0;
    } else if (!fallen&&heldProp(body,x,y,z)) {
      a=b=fore; t=1;
    } else if (!highMantle && y>neck-.056 && (w<.19||fallen&&!swap)) {
      a=trunk; b=head; t=smooth(neck-.056,neck+.078,y);
    } else if ((body==='king'&&(z<-.078||w>.252&&y<-.26&&y>-.878)||body==='warrior'&&z<-.228) && y<.46) {
      a=trunk; b=cape; t=smooth(.45,-.26,y);
    } else if (y>hand && y<shoulder+.1 && w>edge) {
      const width=fallen?(body==='innkeeper'?.118:body==='monk'?.095:.014)+.168*smooth(.085,shoulder,y):companion?.025:.049;
      const sleeve=smooth(edge,edge+width,w)*smooth(shoulder+.1,shoulder-.12,y);
      const bend = smooth(elbow+.113,elbow-.088,y);
      indices[4*i]=trunk.index;indices[4*i+1]=upper.index;indices[4*i+2]=fore.index;
      weights[4*i]=1-sleeve;weights[4*i+1]=sleeve*(1-bend);weights[4*i+2]=sleeve*bend;
      continue;
    } else if (body==='warrior' && z>.23 && y<.195) {
      a=b=trunk; t=1;
    } else if (y>hips) {
      a=root; b=trunk; t=smooth(hips,.24,y);
    } else if (y>knee+.119) {
      a=root; b=thigh; t=smooth(hips,knee+.11,y);
    } else if (y>floor+.202) {
      a=thigh; b=shin; t=smooth(knee+.119,knee-.081,y);
    } else {
      a=shin; b=foot; t=smooth(floor+.202,floor+.079,y);
    }
    const cloth=hem?smooth(hem-(robe?.065:.11),hem+.012,y):0;
    const follows=(robe?.23:.48)*smooth(0,.152,w);
    const waist=y<hips&&(a===root||a===thigh||a===shin)?cloth*(1-follows):0;
    indices[4*i]=a.index;indices[4*i+1]=b.index;indices[4*i+2]=root.index;
    weights[4*i]=(1-t)*(1-waist);weights[4*i+1]=t*(1-waist);weights[4*i+2]=waist;
  }
  geometry.setAttribute('skinIndex',new T.BufferAttribute(indices,4));
  geometry.setAttribute('skinWeight',new T.BufferAttribute(weights,4));
  return {bones,root,trunk,head,cape,sides};
}

// Both portraits have a nearly white, unpainted area from temple to
// collar. Multiplying the white texels by a tint left a bright line on
// the partly painted edge. Blend towards the adjacent cheek albedo
// instead, with a mask in the bind pose so it follows the jaw and neck.
function repairPortrait(material,name) {
  const cheek=new T.Color(name==='coils'?0x995e49:0x784538);
  material.onBeforeCompile=shader=>{
    shader.uniforms.cheek={value:cheek};
    shader.vertexShader='varying vec3 portraitPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      portraitPos=position;`);
    shader.fragmentShader='varying vec3 portraitPos; uniform vec3 cheek;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 p=portraitPos;
      vec3 albedo=diffuseColor.rgb;
      // Keep the eyes and lips outside the repair, including their whites.
      float lower=1.-smoothstep(-.32,.05,p.y);
      float side=smoothstep(.25,.34,abs(p.x)+.26*lower);
      side=max(side,1.-smoothstep(.19,.34,p.z))*(1.-smoothstep(.405,.495,p.z));
      float ear=smoothstep(.39,.43,abs(p.x))*(1.-smoothstep(-.08,.004,p.z))
        *(1.-smoothstep(.095,.19,abs(p.y-.044)));
      float scalp=smoothstep(-.18,-.016,p.y+1.22*max(0.,-.16-p.z));
      float hair=scalp*(1.-smoothstep(.122,.21,albedo.r))
        *(1.-smoothstep(.014,.069,albedo.r-albedo.b));
      float underJaw=exp(-63.*(p.y+.46)*(p.y+.46))*(1.-smoothstep(.09,.38,p.z));
      float cheekbone=exp(-15.*(p.y+.003)*(p.y+.003));
      float shade=.82+.17*smoothstep(-.02,.33,p.z)-.35*underJaw
        +.08*cheekbone-.18*smoothstep(.07,.5,p.y);
      float blend=side*(1.-hair)*(1.-ear*(1.-smoothstep(.035,.128,albedo.b)));
      // Cap the gray fringe on the cut edge of the hair. Retain its grain.
      albedo=mix(albedo,min(albedo,vec3(.095)),hair*side);
      // A smaller strip of the same pale base is visible below the nose.
      float lip=smoothstep(.45,.53,p.z)*(1.-smoothstep(.015,.088,abs(p.x)))
        *(1.-smoothstep(.016,.054,abs(p.y+.111)));
      albedo=mix(albedo,cheek*1.13,lip*smoothstep(cheek.b,cheek.b*3.,albedo.b)*.84);
      diffuseColor.rgb=mix(albedo,cheek*shade,blend);`);
  };
  material.customProgramCacheKey=()=> 'portrait-repair';
}

function portraitDepth(name,style,body){
  if(style.fixed)return faces[name].z;
  const neck=body==='woman'?-.026:body==='innkeeper'?.05:body==='warrior'?.045:0;
  return neck+(name==='beard'?.046:faces[name].z);
}

// The bust scans flare into a plinth. Sink the cut surface into the
// neckline without shortening hair or pulling the chin down with it.
// Restore the lateral flare of the exposed neck above the cut. The
// scans have different tapers, and some include hair down to the base.
const neckFlare={
  villager:.52,young:.39,cropped:.62,beard:.34,curls:.28,coils:.74,pinned:.54,waves:.32,
  boxed:.36,bristle:.33,stubble:.51,temples:.37,quiff:.56,swept:.56,
  straight:.44,bob:.36,silver:.54,parted:.49
};
// Some busts include sloping white rims, a display stand, or shoulders.
// Cut in source coordinates and extend the remaining neck into the collar.
const rimHeight=(y,z)=>y+.5*Math.min(0,z);
function portraitSurface(name,erethian,x,y,z){
  if(name==='elder')return y>(erethian?-.17:-.021)||z>.137&&y>-.354||abs(x)<.257&&y>-.37;
  if(faces[name].rim)return rimHeight(y,z)>-.745;
  if(name==='bald')return y>-.34;
  if(name==='silver')return y>-.76&&(y>-.18||z>-.56)&&(y>-.6||abs(x)<.38);
  // A detached sliver of hair on the parted bust is bright on its reverse.
  if(name==='parted'&&abs(x)>.581&&z>.1&&z<.14&&y>-.3&&y<.05)return false;
  if(name==='straight'||name==='parted')return y>-.5||y>-.78&&abs(x)<.31&&z>-.34;
  return y>-.8;
}
function fitNape(g,name,body,scale,height,fit,trim){
  const {position:p,normal:n}=g.attributes;
  // The neck has to fit the same opening even on a scaled-up head.
  const flare=fit&&neckFlare[name]?(1+neckFlare[name])*faces[name].scale/scale-1:0;
  const loose=name==='straight'||name==='bob'||name==='parted'||name==='waves';
  const locks=name==='pinned'||loose;
  const tall=locks||name==='coils'||name==='silver';
  const span=tall?.098:.082,top=tall?.112:.09;
  const stretch=name==='beard'?0:.2;
  const reach=name==='beard'?0:(body==='warrior'?.021:.012)/scale;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);
    let y=p.getY(i);
    if(faces[name].rim)y+=.45*Math.min(0,z)*smooth(-.56,-.74,rimHeight(y,z));
    if(name==='bald')y-=.47*smooth(-.22,-.34,y)*smooth(.39,.16,z);
    if(name==='silver')y-=.39*smooth(-.24,-.426,y)*smooth(-.16,-.43,z);
    // Shorten the entire beard below the lower lip, including its sides.
    // Start the neck behind the trimmed guard hairs so it can't pull them down.
    const jawDepth=z+.23*abs(x);
    if(trim)y+=trim*Math.max(0,-.3-y)*smooth(.066,.194,jawDepth);
    const back=trim?smooth(.18,.04,jawDepth):smooth(.32,.12,z);
    const t=name==='elder'?smooth(.284,-.04,y)*back:
      smooth(-.23,-.757,y)*back+smooth(-.46,-.79,y)*.57*(1-back);
    if(!t){p.setY(i,y);continue;}
    const tuck=name==='elder'?.19:loose?.17:.52;
    const shift=body==='innkeeper'?.215:body==='farmer'?.122:.026;
    const w=x*(1-tuck*t),h=y-t*(name==='elder'?.254:.361);
    const d=z*(1-t*(loose?.19:.54))+t*shift;
    const u=T.MathUtils.clamp((top-height-h*scale)/span,0,1);
    if(!flare||!u){p.setXYZ(i,w,h,d);continue;}
    // Fade out before the jaw and the locks that hang over the collar.
    let neck=smooth(0,.24,t)*smooth(.31,.12,z);
    if(locks)neck*=smooth(.47,.26,abs(x))*smooth(-.45,-.22,z);
    const f=u*u*(3-2*u)*neck,width=1+flare*f;
    const advance=reach+stretch*d;
    p.setXYZ(i,w*width,h,d+advance*f);
    // Transform the original smooth normals with the profile slope.
    // Rebuilding them from triangles would split the texture seams.
    const slope=-6*u*(1-u)*scale/span*neck;
    const nx=n.getX(i)/width,nz=n.getZ(i)/(1+stretch*f);
    const ny=n.getY(i)-slope*(w*flare*nx+advance*nz);
    const length=Math.hypot(nx,ny,nz);
    if(length)n.setXYZ(i,nx/length,ny/length,nz/length);
  }
}

// Local reference is the male portrait in the first frame of face 0.
// Keep the hairline and the lip and eyelid anchors on the scanned head.
const avatarFeatures=[
  [.72,-1.12,.64,.75,.144,0,.012,0],
  [0,-1.52,.86,.53,.201,-.037,.084,0],
  [.72,-.34,.519,.52,.064,0,.047,0],
  [.66,-.8,.44,.36,-.022,0,-.028,0],
  [.485,.239,.506,.258,0,-.054,.111,0],
  [.478,0,.406,.251,0,0,-.045,-.037],
  [0,-.22,.263,.58,.154,0,.123,0],
  [0,-.533,.363,.354,.037,-.022,.078,0],
  [0,-1,.689,.31,.021,0,-.012,-.097],
  [.405,-.975,.31,.241,.012,-.039,0,0]
];

// The hair and skin share a texture atlas. Use the scanned pigment to
// refine the boundary between the vertex colours at the fringe and ears.
function hairline(material,tint,fringe,chestnut){
  const mask=fringe?'1.-smoothstep(.20,.48,pigment.r)':
    chestnut?'1.-smoothstep(.055,.13,pigment.r)':
    'smoothstep(.58,.73,pigment.g/max(pigment.r,.01))';
  material.onBeforeCompile=s=>{
    s.uniforms.complexion={value:tint};
    s.fragmentShader='uniform vec3 complexion;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      vec3 pigment=diffuseColor.rgb;
      float region=${mask};
      diffuseColor.rgb*=mix(complexion,vColor.rgb,region);
    `);
  };
  material.customProgramCacheKey=()=>fringe?'portrait-fringe':chestnut?'portrait-chestnut':'portrait-waves';
}

// Blend the square tuft of the receding hairline into the rounded skull.
// Project out from the centre so the near-vertical sides cannot fold over.
function fitCrown(g){
  const {position:p,normal:n}=g.attributes,normal=new T.Vector3(),original=new T.Vector3();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const t=smooth(.55,.74,y)*smooth(.417,.23,abs(x))*smooth(.61,.39,abs(z));
    if(!t)continue;
    const r=Math.hypot(x/.522,(y-.35)/.536,(z-.025)/.687);
    const k=1+t*(1/r-1);
    p.setXYZ(i,x*k,.35+(y-.35)*k,.025+(z-.025)*k);
    normal.set(x/.522**2,(y-.35)/.536**2,(z-.025)/.687**2).normalize();
    normal.multiplyScalar(t).addScaledVector(original.fromBufferAttribute(n,i),1-t).normalize();
    n.setXYZ(i,normal.x,normal.y,normal.z);
  }
}

const portraitPatterns=new Map();
function fitFace(name,head,style,body,id,obj,player,tailored) {
  const spec=faces[name], {geometry,material:original}=figures.get(name);
  if(name==='traveller')return travellerHead(geometry,original,spec,head);
  const material=original.clone();
  const key=style.erethian?'erethian':name;
  if(!portraitPatterns.has(key)){
    const pattern=fittedGeometry(geometry,(x,y,z)=>portraitSurface(name,style.erethian,x,y,z));
    if(name==='temples')fitCrown(pattern);
    portraitPatterns.set(key,pattern);
  }
  const g=portraitPatterns.get(key).clone();
  const {position:vertices}=g.attributes;
  const colors=new Float32Array(vertices.count*3),hair=new T.Color(style.hair),tint=new T.Color(style.skin);
  const repair=name==='coils'||name==='curls';
  const waves=name==='waves'&&!player,child=style.type==='child';
  const chestnut=name==='straight'||name==='quiff'||name==='parted';
  const grey=name==='temples'||name==='silver';
  const fringe=name==='young'&&child;
  const crop=fringe?hair.clone().multiplyScalar(.61):name==='young'&&style.type==='ranger'?hair:null;
  const loose=waves||name==='bob'||name==='straight'||name==='parted';
  if(loose||fringe||chestnut||grey)hairline(material,tint,fringe,chestnut);
  if(repair)tint.setHex(0xffffff);
  const bare=name==='waves'||name==='young'||name==='villager';
  const natural=['elder','bald','bristle','boxed'].includes(name);
  const base=fringe?.094+.58*hair.r:waves?.047:bare?.12:grey?1:chestnut||name==='bob'?.48:.95;
  const pigment=fringe?3.82:waves?1.42:bare?1:grey?0:chestnut?4.2:name==='bob'?2.9:2.8;
  const red=base+hair.r*pigment,green=base+hair.g*pigment,blue=base+hair.b*pigment;
  const jawScale=y=>1+(style.jaw-1)*smooth(.1,-.48,y)*smooth(-.82,-.42,y);
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i),y=vertices.getY(i),z=vertices.getZ(i);
    vertices.setX(i,x*jawScale(y));
    // The long hair on this portrait extends below the ear. Follow it
    // all the way to the tips, leaving the front of the neck untouched.
    const hairWeight=style.fixed||repair||natural?0:loose?
      Math.max(smooth(.225,.042,z),smooth(.384,.474,abs(x)),smooth(.336,.506,y)):
      grey||name==='quiff'?Math.max(smooth(.29,.49,y),smooth(.31,.04,z)*smooth(-.23,.07,y)):
      fringe?Math.max(smooth(.187,.305,y),smooth(.328,.075,z)*smooth(-.424,-.231,y)):
      Math.max(smooth(.54,.74,y),smooth(.29,.12,z)*smooth(-.15,.23,y),
      name==='waves'||name==='pinned'?smooth(.402,.52,abs(x)):0);
    if((style.cowl||style.hood&&!style.shamino)&&y>.48){
      // Leave clearance under the crown without shifting the eyelids.
      vertices.setY(i,y-.09*smooth(.48,.83,y));
    }
    if(crop&&z<-.25){
      // Fit the tied section to a continuous short crop at the nape.
      const back=smooth(-.25,-.381,z)*smooth(-.39,-.225,y)*smooth(.49,.287,y)*smooth(.39,.242,abs(x));
      const limit=-.438-.328*y+.347*y*y+.91*x*x;
      vertices.setZ(i,z+back*(limit-z));
    }
    colors[3*i]=tint.r*(1-hairWeight)+red*hairWeight;
    colors[3*i+1]=tint.g*(1-hairWeight)+green*hairWeight;
    colors[3*i+2]=tint.b*(1-hairWeight)+blue*hairWeight;
  }
  g.setAttribute('color',new T.BufferAttribute(colors,3));
  material.vertexColors=true;
  const fit=player?null:identity(g,name,{...spec,width:spec.width*jawScale(spec.lips+spec.corner)},
    style,style.likeness??id,obj);
  const mouth=fit??spec;
  if(player&&name==='cropped')sculptFace(g,spec,avatarFeatures);
  const broad=body==='merchant'||body==='innkeeper'||body==='warrior';
  // The nursery bodies already scale the whole rig. Keep their heads
  // about 5% larger in proportion than the older children's.
  const scale=spec.scale*(style.batlin?1.135:style.small?1.15:child?1.095:broad?1.107:1);
  const y=spec.y+(style.fixed?0:head.pivot.y-.634)-
    (style.watch?(name==='beard'?.008:.023):0);
  const npc=!player&&id!==0&&id!==236&&obj?.name!=='Ellen';
  if(tailored)fitNape(g,name,body,scale,y-head.pivot.y+builds[body][3],npc,style.trim);
  if(style.alagner)ageScholar(g,material);
  if(style.shamino)rangerFace(g,material);
  if(style.zorn)zornFace(g,material);
  if(style.danag||style.sintag)denFace(style,g,material);
  if(style.batlin)batlinFace(g,material);
  if(style.erethian)erethianFace(g,material);
  if(style.chuckles)chucklesFace(g);
  if(style.british)britishFace(g,material,spec);
  if(repair)repairPortrait(material,name);
  if (name==='elder') {
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++) {
      const t=smooth(.03,-.33,p.getY(i))*smooth(.17,.06,p.getZ(i));
      p.setX(i,p.getX(i)*(1-.43*t));
      p.setZ(i,p.getZ(i)*(1-.43*t));
    }
  }
  // The source busts have no rig. Build soft jaw and brow shape keys in
  // their native coordinates, before scaling and attaching to the neck.
  const p=g.attributes.position;
  const brow=new Float32Array(p.count*3), blink=new Float32Array(p.count*3);
  const wink=new Float32Array(p.count*3), smile=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),front=smooth(.09,.37,z);
    brow[i*3+1]=.024*front*smooth(.34,.17,abs(x))*smooth(.13,.032,abs(y-spec.eye-.11));
    if(player||id===236||id===0||obj?.name==='Ellen'){
      const lid=front*smooth(.42,.275,abs(x))*smooth(.05,.11,abs(x))*smooth(.136,.063,abs(y-spec.eye));
      blink[i*3+1]=(spec.eye-y)*.83*lid;
    }else{
      // Move the lid tissue only. The skin shader covers the cornea
      // along the moving lash line without flattening the exposed iris.
      const unit=spec.eye-spec.lips,dx=abs(x)/unit,dy=(y-spec.eye)/unit;
      const orbit=front*smooth(.13,.31,dx)*smooth(.94,.67,dx);
      const upper=dy>0,sweep=upper?.46:.23;
      const edge=style.zorn&&upper?.125:upper?.187:.16;
      const lid=orbit*smooth(edge,upper?.079:.063,abs(dy));
      blink[i*3+1]=(spec.eye-y)*lid*(style.zorn&&upper?.79:sweep);
    }
    if(x<0)wink[i*3+1]=blink[i*3+1];
    // Pull the lip corners out and up. The cheek follows more gently
    // towards the lower eyelid. All copies of a lip seam move together.
    const u=abs(x)/mouth.width,v=(y-mouth.lips)/mouth.width;
    const corner=front*smooth(1.96,1.23,u)*smooth(1.31,.12,abs(v));
    const cheek=front*smooth(.6,1.27,u)*smooth(.45,.245,abs(x))
      *smooth(.04,.67,v)*smooth(spec.eye+.01,spec.eye-.14,y);
    smile[i*3]=Math.sign(x)*mouth.width*.16*smooth(0,1.31,u)*corner;
    smile[i*3+1]=mouth.width*(.31*corner*u*u/(.65+u*u)+.13*cheek);
    smile[i*3+2]=mouth.width*(.064*cheek-.06*smooth(0,1,u)*corner);
  }
  // Split after computing the poses. The lip cut interpolates each pose
  // along the same edges, avoiding tiny cracks where the seam ends.
  const poses={brow,blink,smile,wink};
  for(const [key,array] of Object.entries(poses))g.setAttribute(key,new T.BufferAttribute(array,3));
  const detailedSpeech=npc;
  const jaw=articulateJaw(g,mouth,detailedSpeech);
  g.morphTargetsRelative=true;
  g.morphAttributes.position=[new T.BufferAttribute(jaw,3)];
  for(const key of Object.keys(poses)){
    g.morphAttributes.position.push(g.attributes[key]);
    g.deleteAttribute(key);
  }
  const inner=detailedSpeech?mouthLining(name==='elder',style.likeness??id,style):
    new T.MeshStandardMaterial({vertexColors:true,roughness:.94});
  const portrait=new T.Mesh(g,[material,inner]);
  portrait.userData.detailedSpeech=detailedSpeech;
  portrait.scale.setScalar(scale);
  const depth=portraitDepth(name,style,body);
  portrait.position.set(0,y,depth).sub(head.pivot);
  if(style.danag)portrait.scale.setScalar(.198);
  if(style.sintag){
    portrait.scale.setScalar(.185);
    portrait.position.set(0,.642,-.008).sub(head.pivot);
  }
  if(body==='smith'){
    portrait.scale.setScalar(style.zorn?.246:.232);
    portrait.position.set(.102,.756,-.168).sub(head.pivot);
  }
  portrait.castShadow=portrait.receiveShadow=true;
  if(!player&&id!==236)skinDetail(portrait,name,spec,style,id,obj,geometry,crop,fit);
  if(detailedSpeech&&(name==='beard'||name==='elder'||name==='boxed'))
    portrait.userData.dispose=beardFringe(portrait,name==='elder',id,style.british||style.trim);
  else if(detailedSpeech&&style.handlebar)
    portrait.userData.dispose=handlebar(portrait,mouth,style,id);
  head.add(portrait);
  return portrait;
}

const assets = [...Object.keys(faces),...Object.keys(garments)];
if (typeof window!=='undefined' && typeof createImageBitmap==='function') {
  // Bound peak decoder memory during startup.
  async function next(){
    while(assets.length){
      const name=assets.shift();
      try { figures.set(name,await loadFigure(name)); }
      catch (error) { console.warn('Using procedural actor in place of '+name,error); }
    }
  }
  await Promise.all(Array.from({length:4},next));
}

// Reuse the loaded portrait maps for a static character without allocating
// an animated actor or fetching the same GLB a second time.
export function staticPortrait(name) {
  const source=figures.get(name);
  return source&&new T.Mesh(source.geometry.clone(),source.material.clone());
}

export function makeHuman(type, id=1, frame=0,obj={},playerStyle) {
  const build=!playerStyle&&type===outfitFor({...obj,npc:id})&&physique(id,obj.shape);
  const style=playerStyle??batlinStyle(wardrobe(type,id,obj),id,obj);
  if(build)style.physique=build;
  type=style.type;
  const body=outfits[type],face=playerStyle?.avatar&&!obj.female&&figures.has('traveller')?'traveller':style.face;
  if (!figures.has(body) || face && !figures.has(face)) return;
  const spec=garments[body];
  const {width,depth:bodyDepth,scale,center,rise}=proportions(body,style,!!playerStyle);
  const seatDip=spec.hips-spec.floor-.595/scale;
  // Tseramed keeps his original prop until he joins. Party changes
  // recreate the model, including its fitted sleeves and hand anchors.
  const fallen=obj.fallVariant!=null;
  const freeHands=!playerStyle&&(fallen||id===3||id===10&&obj.party)&&type==='ranger';
  const hook=!playerStyle&&id===291&&obj.shape===506&&type==='sailor'?pirateHook():null;
  const companion=!playerStyle&&(id===1&&type==='bard'||id===2&&type==='child'||freeHands);
  const pattern=fitBody(type,body,spec.neck,spec.floor,face,freeHands,hook,companion,style.oneArm,fallen);
  // Pivot through the skull base so a sideways glance does not orbit
  // the opening in the mantle.
  const hinge=face&&center!=null?portraitDepth(face,style,body):undefined;
  const {bones,root,trunk,head,cape,sides}=skeleton(pattern.geometry,spec,body,face,companion,hinge,hook,fallen);
  const geometry=dress(pattern,seatDip,scale*bodyDepth);
  if(type==='child')fitChildTunic(geometry,style);
  if(hook){
    const {fore}=sides[0];
    hook.name='Hook’s right hand';
    hook.position.set(-.431,-.005,-.029).sub(fore.pivot);
    // Seat the cuff along the scanned sleeve, then turn the bend
    // outwards so the tip clears the wrist in the head-on shot.
    hook.rotation.set(-.38,-.79,-.17,'XZY');
    hook.scale.set(1.32,1,1.4);
    fore.add(hook);
  }
  const traveller=!playerStyle&&id>=1&&id<=10&&['archer','farmer','woman','warrior'].includes(body);
  const gear=traveller&&companionGear(trunk,sides,type==='child',body);
  const skin=new T.SkinnedMesh(geometry,tailor(figures.get(body).material,style,body));
  skin.castShadow=skin.receiveShadow=true;
  skin.add(root);
  skin.bind(new T.Skeleton(bones));
  skin.boundingSphere=new T.Sphere(new T.Vector3(0,-.18,0),1.57);
  const portrait=face && fitFace(face,head,style,body,id,obj,!!playerStyle,center!=null);
  const extra=accessories(style,body,trunk,head,sides,!!playerStyle,geometry,freeHands,center);
  const details=!playerStyle&&costumeDetails(style,geometry,portrait,faces[face]?.eye,trunk,sides,extra);
  let hats;
  if(!playerStyle&&portrait){
    portraitJewelry(style,portrait,trunk,id,obj,extra);
    const start=extra.length;
    portraitHelm(style,portrait,faces[face].eye,id,obj,extra);
    if(style.headwear)portraitHeadwear(style,portrait,faces[face].eye,fabric(0xffffff),extra);
    if(extra.length>start)hats=extra.slice(start);
  }
  const locks=!playerStyle&&id!==236&&portrait&&!style.watch&&!style.cowl&&
    portraitHair(portrait,face,style,id,obj);
  if(locks&&hats)locks.visible=false;
  if(style.watch)extra.push(watchHeadwear(portrait,faces[face].eye,style.bandaged,
    figures.get(body),fittedGeometry,fabric(0xffffff),id,obj.shape));
  if(style.british)extra.push(...royalCrown(portrait));
  if(style.danag)extra.push(batlinMedallion(trunk,geometry),...danagBand(portrait));
  const den=(style.danag||style.sintag)&&denGesture(style,portrait,trunk,head,sides);
  const hood=(style.hood||style.cowl)&&rangerHood(head,fabric(style.cowl?0xeeac92:0xffffff));
  const band=style.shamino&&rangerBand(head,fabric(0xffffff));
  if(hood)extra.push(hood);
  if(band)extra.push(band,rangerMoustache(head));
  const bells=style.chuckles&&portrait&&jesterCap(portrait,trunk,fabric(0xffffff),extra);
  if(style.batlin){
    extra.push(batlinMedallion(trunk,geometry));
    batlinHabit(geometry);
  }
  if(style.erethian&&portrait){
    extra.push(erethianCap(portrait,fabric(0xffffff)));
    // The standing collar covers the top of the monk's habit, even
    // when the mage turns away from the desk to address the party.
    extra.push(clothRings(trunk,fabric(0x811723),[
      [.616,.103,.089,.46],[.651,.109,.101,.81],[.673,.109,.103,.72],
      [.686,.106,.101,1.17],[.692,.103,.097,.82],[.69,.1,.093,.67],
      [.685,.089,.088,.58],[.678,.044,.052,.32]],.013,0,.007));
  }
  if(style.penumbra&&portrait&&!playerStyle)extra.push(...mageHeaddress(portrait,style.hair));
  if(style.sultan&&portrait&&!playerStyle)extra.push(...sultanHeaddress(portrait));
  if((style.veil||style.seer)&&portrait){
    const veil=new T.Mesh(linenVeil(),fabric(style.seer?0x86394a:0xfff4df));
    if(style.seer){
      veil.scale.set(1.09,1.05,1.09);
      const band=clothRings(head,fabric(0xc6944f),[[.834,.094,.106,.8],[.839,.096,.108,1.14],
        [.852,.095,.103,.82],[.856,.093,.104,1.12]],.009,0,.02);
      extra.push(band);
    }
    veil.castShadow=veil.receiveShadow=true;
    portrait.add(veil);
    extra.push(veil);
  }
  if(build)fitPhysique(body,style,geometry,pattern.seat,trunk,extra,hook);
  const tunic=extra.filter(item=>item.userData.tunic);
  const actor=new T.Group();
  if(portrait&&!playerStyle)actor.userData.talkingPortrait=true;
  skin.position.y=-spec.floor*scale;
  skin.scale.set(scale*width,scale,scale*bodyDepth);
  // The portrait, hair and headgear share one joint. Keep their native
  // proportions when tailoring the torso and rotate them together.
  if(portrait){
    const headWidth=style.depth?Math.sqrt(style.width):style.width;
    head.scale.set(headWidth*(body==='innkeeper'?.84:body==='merchant'?.86:1)/width,1,1/bodyDepth);
    head.position.y+=rise;
    if(center!=null)
      head.position.z+=center-head.pivot.z-portrait.position.z*head.scale.z;
  }
  actor.add(skin);
  const eyes=face ? portrait.position.y+head.pivot.y+portrait.scale.y*faces[face].eye+rise : spec.eye;
  const depth=portrait?portrait.position.z+head.pivot.z:undefined;
  const helmetFit={body,eyes:eyes-rise,depth,child:type==='child'};
  if(playerStyle||obj.finisher)actor.userData.rig={body,trunk,sides,root,head,portrait,helmetFit};
  if(!playerStyle&&!fallen)actor.userData.workBody=body;
  let worn,workwear,workSleeves,neckLift=0,lastPose;
  const phase=(id*5.72)%4.6;
  const seed=id>0?id:obj.id||1;
  const drive=motion(seed);
  const neckHeight=head.position.y;
  const flight=!playerStyle&&isKissme(obj)&&faerieFlight(actor,skin,trunk,sides,head);
  const soles=[new T.Vector3(),new T.Vector3()];
  if(!flight)actor.userData.soles=soles;
  // The source figures stand with boots spread shoulder-width apart.
  // Bring the feet back under the centre of mass when stepping forward.
  const narrow=spec.narrow??.068;
  // Leave room beside the hips of the belted scout tunic at rest.
  const tuck=build&&type==='scout'?.066:body==='farmer'?.124:body==='woman'?.142:body==='archer'?.035:.023;
  const boot={center:body==='smith'?-.2:.025,length:body==='archer'?.16:.2,narrow,width:skin.scale.x,depth:skin.scale.z,
    hip:sides[1].thigh.pivot.x};
  const steps=gait(seed,scale,-sides[0].shin.position.y,-sides[0].foot.position.y,boot);
  const capture=fallen||flight?null:humanCapture(seed,style);
  const civilian=!playerStyle&&!fallen&&!flight&&!hook&&!style.oneArm&&
    (body==='woman'||body==='monk'||type==='trade');
  const defend=gear&&!fallen&&!flight&&!playerStyle?guardMotion():null;
  const brace={};
  actor.userData.animate=(seconds,walking,speaking=0,pose=frame,framed=false,context)=>{
    actor.userData.worker?.reset(context?.work);
    if(context?.work&&body==='warrior'&&!playerStyle&&!gear&&!fallen)
      workSleeves??=freeSleeves(trunk,sides,body);
    workSleeves?.pose(context?.work);
    const m=drive(seconds,walking,speaking,pose,framed,context);
    // The fitted boots start closer together than the scout's. Leave
    // room for the trailing boot to pass the planted ankle.
    if(playerStyle)boot.narrow=actor.userData.atelier?(obj.female?.054:.082):narrow;
    const battle=context?.battle;
    const wind=battle?.wind||0,thrust=battle?.thrust||0;
    const flinch=battle?.flinch||0,follow=battle?.follow||0;
    if(battle){
      brace.drop=.051*wind+.059*thrust+.027*follow+.044*flinch;
      brace.advance=-.047*wind+.102*thrust+.046*follow-.063*flinch;
      brace.shift=-.043*wind+.037*thrust+.021*follow;
      brace.twist=-.135*wind+.18*thrust+.084*follow;
    }
    const {crouch,seated,sleep}=m;
    // Only a party fighter with a drawn weapon uses the stationary
    // pivot. Normal path following and scheduled turns use the walk rig.
    const fighter=context?.actor;
    const guarding=defend&&fighter?.party&&fighter.hp>0&&fighter.weapon&&!fighter.ranged&&
      !walking&&!framed&&!speaking&&!battle&&context.move&&!context.preview&&!context.finisher&&
      !context.casting&&!fighter.hop&&!m.busy&&crouch+seated+sleep<.01;
    const defense=defend?.(seconds,context?.move,guarding?1:0);
    // Only ordinary travel and standing use captured motion. Leave
    // performances, grips, jumps, and equipment previews in their own poses.
    const travelling=context?.move&&!context.preview&&!framed&&!speaking&&
      !battle&&!context.combat&&!context.casting&&!context.castingSpell&&!context.airborne&&
      !context.delivery&&!context.hammer&&!context.reunion&&!context.opening&&!context.quake&&
      !context.station&&!context.actor?.hop&&!m.busy&&crouch+seated+sleep<.01;
    const track=capture?.(seconds,travelling,!context?.move||context.preview||context.move.warp);
    const g=flight?steps(seconds,false):steps(seconds,walking,context?.move,
      playerStyle||context?.preview?null:context?.actor,battle?brace:context?.balance,track);
    const t=seconds+phase,step=g.swing,sample=g.sample;
    const held=body==='king'||body==='warrior'||type==='ranger'&&!freeHands||spec.rigid;
    skin.morphTargetInfluences[0]=crouch;
    skin.morphTargetInfluences[1]=seated;
    if(spec.robe)skin.morphTargetInfluences[2]=g.weight;
    for (const piece of tunic) {
      piece.scale.y=1-.27*crouch-.08*abs(step)-.14*seated;
      piece.position.y=.13*(1-piece.scale.y)-trunk.pivot.y;
      piece.scale.z=1+.11*crouch+.105*abs(step)+.38*seated;
    }
    const rigid=body==='warrior'||body==='guard'||spec.rigid;
    const dip=.655*sleep+.385*crouch+seatDip*seated;
    const height=((eyes-spec.floor-dip-g.dip)*(1-sleep)+.28*sleep)*scale;
    root.position.y=spec.hips-dip-g.dip;
    // Settle a little more weight on one hip while waiting. Cancel the
    // shift below the knee to leave both planted boots on their marks.
    const relaxed=(1-g.weight)*(1-crouch)*(1-seated)*(1-sleep);
    const rest=relaxed*(.018*sin(seed*3.79)+.009*sin(.68*t));
    root.position.x=g.shift+rest;
    if(sample)root.position.x+=.65*sample.mix*(sample.shift-g.shift);
    root.position.z=g.advance;
    root.rotation.set(-PI/2*sleep,g.twist,0);
    // The shoulders turn against the leading hip. Delay the arms a
    // little more, then let the elbows fold as the hands come forward.
    let shoulder=(step+.14*g.pass)*(held?.081:.137);
    let tilt=.048*g.weight+.098*g.run+.032*step*g.pass;
    let roll=-1.08*g.shift+.016*step;
    let counterRoll=.71*g.shift;
    if(sample){
      const blend=(held?.4:.78)*sample.mix;
      tilt+=blend*(sample.pitch-tilt);
      shoulder+=blend*(sample.turn-shoulder);
      roll+=blend*(sample.roll-roll);
      counterRoll+=sample.mix*(-.66*roll-counterRoll);
    }
    trunk.rotation.x=tilt+(rigid ? -.017+.006*m.breath+.28*m.lean :
      .007*m.breath+m.lean+crouch*(m.kneel?(spec.robe?.178:.073):.028));
    trunk.rotation.y=shoulder-g.twist+.16*m.bank+.014*m.rest+m.working+(framed?0:.12*m.turn);
    trunk.rotation.z=roll-.14*m.bank+.012*m.rest+1.34*rest+(style.tilt??0);
    const stoop=(style.stoop??0)*(1-sleep);
    trunk.rotation.x+=stoop;
    // Lift the shoulders towards the ears, including on rigid armour.
    // Keep the feet and the hands carrying props on their normal tracks.
    const free=context?.battle||context?.casting?0:1-sleep;
    const shrug=m.shrug*free;
    const bow=style.danag?0:m.bow*free*(1-.6*seated)*(1-crouch);
    trunk.rotation.x+=.255*bow+free*(.055*m.sigh+.032*m.sob-.024*m.laugh);
    trunk.scale.y=1+.0035*m.breath+.043*shrug+free*(.01*m.laugh+.013*m.sob-.018*m.sigh);
    head.position.y=neckHeight-(style.watch?.016:.035)*shrug;
    head.rotation.set(m.pitch+.78*m.lean-.82*tilt,m.gaze*(portrait?1:.58)-.76*shoulder+.21*m.bank,
      m.tilt+counterRoll);
    if(battle){
      const lean=.197*thrust-.09*wind-.21*flinch+.076*follow;
      const turn=.36*thrust-.42*wind+.19*flinch+.18*follow;
      trunk.rotation.x+=lean;
      trunk.rotation.y+=turn;
      trunk.rotation.z+=.086*wind-.093*follow;
      head.rotation.x-=.6*lean;
      head.rotation.y-=.74*turn;
    }
    head.rotation.x+=.145*bow+free*(.069*m.sigh+.065*m.sob-.064*m.laugh-.04*m.gasp);
    if(defense)braceTorso(defense,trunk,head);
    // Keep the shoulders stooped as the speaker turns to meet our eyes.
    // Account for the torso's depth scale when pitching the neck.
    if(style.stoop){
      const viewer=context?.viewer;
      let lift=framed?stoop:0;
      if(framed&&viewer){
        const dy=viewer.y-actor.position.y-height;
        const range=Math.hypot(viewer.x-actor.position.x,viewer.z-actor.position.z);
        lift+=T.MathUtils.clamp(Math.atan2(dy*bodyDepth,Math.max(.8,range)),-.14,.21);
      }
      const dt=Math.max(0,seconds-(lastPose??seconds));
      lastPose=seconds;
      neckLift=T.MathUtils.damp(neckLift,lift,12,dt);
      head.rotation.x-=neckLift;
    }
    if(framed&&seated){
      const turn=context?.seatTurn??T.MathUtils.clamp(context?.watch||0,-1.2,1.2);
      trunk.rotation.y+=.39*turn*seated;
      head.rotation.y+=.57*turn*seated;
      if(!style.stoop||!context?.viewer)head.rotation.x-=.1*seated;
    }
    if(portrait?.userData.hero){
      head.rotation.x+=.069;
      portrait.userData.pose(t,m,speaking,context);
    }else if (portrait) {
      const delivery=context?.delivery;
      const fitted=portrait.userData.fitted&&delivery?.jaw!=null;
      const opening=fitted?delivery.jaw:delivery?.mouth??mouthOpening(t,speaking);
      // Laughter, gasps and the two narrated displays of teeth can open
      // the jaw in silence. Don't suppress a wider vowel as speech resumes.
      const grin=(style.blackTooth||style.missingTeeth) ? .88*smooth(.03,1,m.smile) : 0;
      const jaw=Math.max(grin,.88*m.laugh,.34*m.sob,.68*m.gasp,.22*m.sigh);
      portrait.morphTargetInfluences[0]=jaw>.005?Math.max(opening,jaw):opening;
      portrait.material[1].visible=portrait.morphTargetInfluences[0]>0;
      const brow=(fitted?opening:speaking)*(.32+.26*cos(t*3.1))+.34*m.smile;
      portrait.morphTargetInfluences[1]=m.brow+(1-abs(m.brow))*brow;
      const blink=style.nervous?Math.max(m.blink,(1-m.wink)*Math.max(0,Math.cos(5.8*t))**24):m.blink;
      if(style.glance)portrait.userData.glance.value=.056*Math.tanh(2.4*sin(t*style.glance));
      portrait.userData.expression?.set(m.glance,m.roll,m.blush,m.eyebrow);
      portrait.morphTargetInfluences[2]=blink+.12*Math.max(0,m.smile)*(1-blink);
      // A recorded vowel already carries its own lip width. Reserve the
      // smile key for the actor's expression while that track is present.
      portrait.morphTargetInfluences[3]=portrait.userData.detailedSpeech&&!fitted?
        speechCorners(t,portrait.morphTargetInfluences[0],m.smile):m.smile;
      portrait.morphTargetInfluences[4]=m.wink*(1-portrait.morphTargetInfluences[2]);
      if(bells){
        const pose=portrait.morphTargetInfluences;
        const awake=1-sleep;
        const grin=awake*(1+Math.min(0,m.smile));
        pose[0]=.35*grin+pose[0]*1.24;
        portrait.material[1].visible=pose[0]>0;
        pose[1]+=.42*awake;
        pose[3]=1.4*grin+(m.smile<0?1:.55)*m.smile;
        bells(t,step,speaking,awake);
      }
    }
    cape.rotation.x=.025*sin(2.1*t)+.028*step;
    const cue=context?.delivery;
    const talk=cue?.gesture&&civilian&&framed&&cue.shot===fighter?.npc&&!walking&&
      !battle&&!context.combat&&!context.casting&&!context.finisher&&!context.preview&&
      !fighter.party&&!fighter.weapon&&!fighter.shield&&!fighter.tool&&!fighter.stock&&
      !fighter.outfit?.[3]&&!fighter.outfit?.[8]&&!fighter.hostile&&!m.busy&&
      crouch+seated+sleep+m.reach<.01&&gestures[cue.gesture];
    for (const {k,upper,fore,thigh,shin,foot} of sides) {
      const swing=(step+.26*g.pass)*k;
      const i=k>0?1:0,leg=g.legs[i];
      // The seat and kneel morphs counteract the root dip at the floor.
      // A kneeling figure also slides one boot forward and the other back.
      soles[i].set((k*(.11+boot.narrow*(1-leg.narrow))*(1+.095*crouch)+leg.side)*skin.scale.x,
        (leg.y+.655*sleep)*scale,(leg.forward+boot.center+(k>0?.14:-.12)*crouch)*boot.depth+.435*seated);
      soles[i].ground=leg.ground*scale;
      // Undo the hip rotation above the knee. The two-link solution and
      // the sole probes then stay in the actor's original facing plane.
      const offset=leg.side-root.position.x-k*boot.narrow*leg.narrow+k*boot.hip*(1-cos(g.twist));
      shin.position.x=shin.pivot.x-thigh.pivot.x+offset*.6;
      foot.position.x=foot.pivot.x-shin.pivot.x+offset*.4;
      thigh.rotation.set(leg.thigh,-g.twist,0,'YXZ');
      shin.rotation.x=leg.shin;
      foot.rotation.x=leg.foot;
      const gesture=k===1 ? m.handGesture*(talk?.53:1) : 0;
      const work=m.reach*(k===1?1:m.offhand);
      const fixed=held || body==='guard'&&k<0 ||type==='farmer'&&k>0||type==='publican'&&(k>0||style.oneArm);
      if(gear)upper.rotation.y=fore.rotation.y=0;
      const elbow=k*(.83*step+.55*g.pass);
      let reach=(.39+.24*g.run)*swing+.066*g.weight+.151*g.run;
      let curl=-.19*g.weight-.57*g.run+(.144+.13*g.run)*elbow;
      const arm=sample?.arms[i];
      if(arm){
        // The scanned outfits have wider sleeves and a more open bind
        // pose. Keep extra swing at speed and clearance around the belt.
        reach+=.54*sample.mix*(arm.swing-reach);
        curl+=.74*sample.mix*(arm.bend-curl);
      }
      upper.rotation.x=fixed ? 0 : reach-.09*gesture-.42*work-.19*crouch-.16*seated;
      upper.rotation.z=fixed ? 0 : k*(-tuck*(1-.83*g.weight)+.009*m.breath+.09*gesture+.075*work+.072*swing);
      const flex=relaxed*(.115+.046*k*sin(seed*4.37)+.021*m.breath);
      if(!fixed)upper.rotation.x+=flex*.29;
      fore.rotation.x=fixed ? 0 : -.064-flex+curl-.43*gesture-.72*work-.24*crouch-.22*seated;
      fore.rotation.z=fixed ? 0 : -k*(.43*work+.063*g.run+.065*Math.max(0,-swing));
      if(!fixed){
        if(arm){
          upper.rotation.z+=.45*sample.mix*arm.spread;
          fore.rotation.z+=.69*sample.mix*arm.cross;
        }
        upper.rotation.z+=k*.153*shrug;
        fore.rotation.x-=.48*shrug;
        if(talk)speakingArm(talk,cue.gesturePhase,m.handGesture,k,upper,fore);
      }
      if(battle){
        const right=k<0;
        upper.rotation.x-=right?.82*wind+1.37*thrust+.48*follow+.16*flinch:
          .48*wind+.09*thrust+.17*flinch;
        upper.rotation.z+=k*((right?.52:.18)*wind+.12*flinch-(right?.19*follow:0));
        fore.rotation.x-=right?1.11*wind+.18*thrust+.34*follow:.58*wind+.43*thrust+.23*follow;
      }
      if(context?.casting) {
        // The ritual raises both arms, then directs a single hand at
        // the assembled talisman. Blend back to idle as the spell fails.
        const {raise,point}=context.casting;
        const weight=raise*(k===1?1-point:1);
        upper.rotation.x-=weight*(1.42+.04*sin(t*3));
        upper.rotation.z+=k*weight*(.53-.42*point);
        fore.rotation.x-=weight*(.85-.62*point);
      }
      if(hook&&k<0&&framed&&context?.delivery?.point){
        const reach=context.delivery.point;
        upper.rotation.x-=1.21*reach;
        upper.rotation.z+=.123*reach;
        fore.rotation.x-=.611*reach;
        fore.rotation.z+=.133*reach;
      }
      if(g.hop)balanceLeap(g,k,upper,fore);
    }
    if(body==='smith'&&!playerStyle&&m.smith)workwear??=smithRig(skin,root,trunk,!!face);
    if(den)den(t,speaking,m,framed,context);
    if(details)details(context,sleep,seated);
    workwear?.pose(m,context,step,framed,soles);
    if(gear)gear.pose(context,step,m.breath,sleep>.2||seated>.2||crouch>.2||framed,g.hop,defense);
    if(!playerStyle){
      const o=context?.actor;
      const helmet=!!((o?.party||context?.opening)&&supportsWear(o?.outfit?.[0]??o?.headgear,0));
      if(locks)locks.visible=!hats&&!helmet&&!(context?.distance>13);
      if(hats)for(const hat of hats)hat.visible=!helmet;
      if(hood)hood.visible=!helmet;
      if(band)band.visible=hood.visible;
      if(o&&(o.party||context.opening)&&(o.outfit||o.headgear)){
        worn??=travelGear({trunk,sides,head,root,helmetFit,seatDip,companion:true});
        worn.fit(o.outfit??[o.headgear],o.outfitFrames);
        worn.pose(step,m.breath);
      }else if(worn){
        worn.dispose();worn=null;
      }
    }
    actor.userData.eyeHeight=flight?
      flight.pose(t,walking,framed,speaking,sleep>.3||context?.actor?.hp<=0,height):height;
  };
  actor.userData.animate(0,false,false);
  if(fallen){
    if(body==='smith')extra.push(...fallenSmith(skin,root,trunk,sides,!!face));
    poseHuman({root,trunk,head,cape,sides,body,robe:spec.robe,rigid:!spec.cuff,winged:!!flight},obj.fallVariant);
    settleHuman(skin,extra,locks);
    if(body==='guard'){
      const spear=droppedSpear(obj.fallVariant);
      actor.add(spear);
      extra.push(spear);
    }
  }
  actor.userData.dispose=()=>{
    hook?.userData.dispose();
    if(gear)gear.dispose();
    workwear?.dispose();
    workSleeves?.dispose();
    actor.userData.worker?.dispose();
    if(flight)flight.dispose();
    worn?.dispose();
    geometry.dispose();
    skin.material.dispose();
    extra.forEach(item=>item.geometry.dispose());
    portrait?.geometry.dispose();
    portrait?.userData.dispose?.();
    portrait?.material.forEach(m=>m.dispose());
    skin.skeleton.dispose();
  };
  return playerStyle||obj.npc==null?actor:dressCast(actor,obj,portrait);
}
