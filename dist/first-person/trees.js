import * as T from 'three';
import {seed,texture,windStrength} from './terrain.js';
import {complete} from './scene-work.js';
import {roofClearance} from './arch-roofs.js';
import {woodland,mappedTree,isSilverleaf} from './trees-horizon.js';
import {cactusModel} from './desert-plants.js';
import {skaraIsland} from './mist-landscape.js';

const { sin, cos, PI, hypot } = Math;
const V = T.Vector3;
const up = new V(0, 1, 0);
const cactus = new T.MeshStandardMaterial({ vertexColors:true, side:T.DoubleSide, roughness:.86 });
const radial = (angle, length, rise) => new V(cos(angle)*length, rise, sin(angle)*length);
const arm = texture('bark-arm');
const bark = new T.MeshStandardMaterial({
  map: texture('bark-color', true), normalMap: texture('bark-normal'),
  normalScale: new T.Vector2(1.32, 1.32), roughnessMap: arm, aoMap: arm,
  vertexColors: true, roughness: 1
});

// In clear weather blend a crown into its own low-detail stand-in, well
// before the next 8-tile scene update could unload the full tree. Use the
// eye's distance instead of view depth so panning can't switch detail.
const farTrees={value:0};
function canopyFog(shader){
  shader.uniforms.farTrees=farTrees;
  shader.vertexShader='varying float treeRange;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>',`
    #include <begin_vertex>
    treeRange=distance(cameraPosition.xz,instanceMatrix[3].xz);`);
  shader.fragmentShader='uniform float farTrees;varying float treeRange;\n'+shader.fragmentShader
    .replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      if(farTrees>0. && treeRange>36.){
        vec3 hash=fract(gl_FragCoord.xyx*.1031);
        hash+=dot(hash,hash.yzx+33.33);
        float grain=fract((hash.x+hash.y)*hash.z);
        if(grain<farTrees*smoothstep(36.,44.,treeRange))discard;
      }`)
    .replace('#include <fog_fragment>',T.ShaderChunk.fog_fragment.replace(
      'fogColor, fogFactor','fogColor, fogFactor*(1.-.62*farTrees)'));
}
const forestBark=bark.clone();
forestBark.onBeforeCompile=canopyFog;
// The cool side of the lower trunk and upward-facing root ridges hold
// moisture. Reuse the bark at a finer scale to break up the moss edge.
const pineBark=bark.clone();
pineBark.onBeforeCompile=shader=>{
  canopyFog(shader);
  shader.vertexShader='varying float dampBark;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>',`
    #include <begin_vertex>
    vec3 facing=normalize(mat3(instanceMatrix)*normal);
    dampBark=.77-.58*position.y-.18*facing.z+.12*facing.y;`);
  shader.fragmentShader='varying float dampBark;\n'+shader.fragmentShader.replace(
    '#include <map_fragment>',`
    #include <map_fragment>
    if(dampBark>.08){
      float grain=texture2D(map,vMapUv*4.).g;
      float moss=smoothstep(.55,.93,dampBark+1.82*grain-1.1*diffuseColor.r);
      vec3 cushion=(vec3(.024,.052,.009)+diffuseColor.g*vec3(.49,.76,.24))*(.64+grain*3.4);
      diffuseColor.rgb=mix(diffuseColor.rgb,cushion,moss*.9);
    }`);
};

// Displace the tips in world space, keeping stems attached even as the
// camera crosses a chunk boundary. Use the same gusts in the shadow pass.
const time = { value: 0 };
let center,changed=0;
const growth={value:1};
const clearance={value:new T.Vector4(0,0,0,0)},torso=new V(),inverse=new T.Quaternion();
let fighting=0;
export function animateTrees(seconds,camera,foot,combat=false,group) {
  const elapsed=seconds-time.value;
  fighting=elapsed<0?Number(!!combat):T.MathUtils.clamp(fighting+elapsed*(combat?9:-9),0,1);
  time.value = seconds;
  // Start the transition on the first frame that actually draws this
  // layer. A queued or cancelled build must never rewind the current one.
  const next=group?.userData.treeCenter;
  if(next&&next!==center){
    center=next;
    changed=seconds;
  }
  growth.value=T.MathUtils.smoothstep(seconds-changed,0,.57);
  // Project the Avatar's chest back to the lens, even when a wall
  // shortens the arm or the camera pitches steeply downhill. Store
  // the slopes, chest depth and far limit of the clear sightline.
  if(foot){
    torso.copy(camera.position).sub(foot);
    torso.y-=1.15;
    torso.applyQuaternion(inverse.copy(camera.quaternion).invert());
    const depth=Math.max(.1,torso.z);
    clearance.value.set(torso.x/depth,torso.y/depth,depth,depth+.44+1.51*fighting);
  }else clearance.value.set(0,0,0,1.95*fighting);
}
function wind(shader) {
  shader.uniforms.groveTime = time;
  shader.uniforms.growth=growth;
  shader.uniforms.windStrength = windStrength;
  shader.vertexShader = `
    uniform float groveTime,windStrength,growth;
    #ifdef GROW_SPRAYS
      attribute vec2 sprigScale;
    #endif
  ` + shader.vertexShader.replace(
    '#include <begin_vertex>', `
    #include <begin_vertex>
    float scale=1.;
    #ifdef GROW_SPRAYS
      scale=mix(sprigScale.x,sprigScale.y,growth);
      transformed*=scale;
    #endif
    vec3 pos = (instanceMatrix * vec4(transformed, 1.)).xyz;
    float wave = dot(pos.xz,vec2(.36,.19))+groveTime*1.56;
    float gust = sin(wave) * (.63+.37*cos(dot(pos.xz,vec2(-.22,.32))+groveTime*.76));
    float flutter = sin(dot(pos, vec3(5.3,2.6,4.1)) + groveTime * 4.4+gust*1.6);
    float bend = smoothstep(.0,.64,position.y);
    vec3 sway = vec3(.078*gust+.013*flutter,.016*flutter,.032*gust) * bend;
    transformed += transpose(mat3(instanceMatrix)) * sway*windStrength*scale*scale;
  `);
}
function leafMaterial(name,distant) {
  const alphaMap = texture(name + '-alpha');
  const alphaTest = name === 'needles' ? .23 : .43;
  const material = new T.MeshStandardMaterial({
    map: texture(name, true), alphaMap, alphaTest, side: T.DoubleSide,
    vertexColors: true, roughness: .76, metalness: 0
  });
  material.onBeforeCompile = shader => {
    if(distant)canopyFog(shader);
    wind(shader);
    // At the depth of each nearby spray, test its centre against
    // the segment between the reticle and the Avatar. Draw the
    // entire spray back to its stem. Wood and shadows stay solid.
    shader.uniforms.leafClearance=clearance;
    shader.vertexShader='uniform vec4 leafClearance;\n'+shader.vertexShader.replace(
      '#include <project_vertex>',`
      if(leafClearance.w>0.){
        vec3 back=cameraPosition-instanceMatrix[3].xyz;
        float radius=leafClearance.w+3.;
        if(dot(back,back)<radius*radius){
          vec3 sprig=mat3(viewMatrix)*(back-instanceMatrix[1].xyz*(scale*.35));
          vec2 end=leafClearance.xy*clamp(sprig.z,0.,leafClearance.z);
          float along=clamp(dot(sprig.xy,end)/(dot(end,end)+.0001),0.,1.);
          vec2 delta=sprig.xy-end*along;
          float keep=max(smoothstep(.40,1.42,dot(delta,delta)),
            smoothstep(leafClearance.w-.70,leafClearance.w,sprig.z));
          transformed*=keep;
        }
      }
      #include <project_vertex>`);
    // Sample the direct light after shadowing. A thin leaf also scatters
    // warm sunlight through its underside when viewed against the sky.
    const lights = T.ShaderChunk.lights_fragment_begin.replace(
      /getDirectionalLightInfo\([\s\S]*?RE_Direct\([^;]+;/, match => match + `
      {
        float throughLeaf = max(0., -dot(geometryNormal, directLight.direction));
        float forwardGlow = pow(max(0., -dot(geometryViewDir, directLight.direction)), 4.);
        reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb *
          vec3(1., .92, .48) * (.04 + throughLeaf * (.2 + .26 * forwardGlow));
      }
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', lights);
  };
  material.customProgramCacheKey=()=>distant?'forest':'understory';
  const depth = new T.MeshDepthMaterial({
    depthPacking: T.RGBADepthPacking, alphaMap, alphaTest, side: T.DoubleSide
  });
  depth.onBeforeCompile = wind;
  if(distant){
    material.defines.GROW_SPRAYS=1;
    depth.defines={GROW_SPRAYS:1};
  }
  return { material, depth };
}
const leaves=leafMaterial('leaves',true),needles=leafMaterial('needles',true);
const understory=leafMaterial('leaves',false);

// Keep the bark relief and the leaf atlas, including its cutouts and veins.
// The elevated Emp crowns use the local materials without a horizon fade.
function silverleafMaterial(base,finish){
  const material=base.clone();
  material.defines={...base.defines};
  material.customProgramCacheKey=()=>base.customProgramCacheKey()+'-silverleaf';
  material.onBeforeCompile=shader=>{
    base.onBeforeCompile(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',finish);
  };
  return material;
}
function silverleafMaterials(wood,foliage){
  return {
    wood:silverleafMaterial(wood,`
      float grain=diffuseColor.g;
      float ivory=.24+.91*smoothstep(.009,.068,grain)+1.15*grain;
      diffuseColor.rgb=vec3(1.,.99,1.04)*ivory*(.36+vColor.g);
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(.027,.046,.088);
    `),
    material:silverleafMaterial(foliage.material,`
      float vein=diffuseColor.g;
      float rim=1.-abs(dot(normal,normalize(vViewPosition)));
      float shine=smoothstep(.16,.34,vein);
      diffuseColor.rgb=vec3(.09,.48,1.6)*vein;
      totalEmissiveRadiance+=vec3(.038,.4,3.4)*vein;
      totalEmissiveRadiance+=vec3(.21,.89,2.7)*shine*(.37+rim*rim);
      totalEmissiveRadiance+=vec3(1.1,2.3,3.6)*smoothstep(.29,.44,vein);
    `),
    depth:foliage.depth
  };
}
const silverleaf=silverleafMaterials(forestBark,leaves);
const empTree=silverleafMaterials(bark,understory);

// All wood segments share one indexed mesh per botanical form. An
// individual tree is an instance, as is each spray of leaves.
class Geometry {
  positions = [];
  colors = [];
  uv = [];
  indices = [];
  seams = [];
  vertex(p, u, v, color) {
    this.positions.push(p.x, p.y, p.z);
    this.colors.push(color.r, color.g, color.b);
    this.uv.push(u, v);
  }
  mesh() {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    const normal = geometry.attributes.normal;
    const n = new V(), opposite = new V();
    for (const [left,right] of this.seams) {
      n.fromBufferAttribute(normal,left).add(opposite.fromBufferAttribute(normal,right)).normalize();
      normal.setXYZ(left,n.x,n.y,n.z);
      normal.setXYZ(right,n.x,n.y,n.z);
    }
    geometry.computeBoundingSphere();
    return geometry;
  }
}

// A transported ring follows the growth axis without twisting at bends.
// Irregular fluting runs along the trunk into the exposed roots.
function limb(wood, path, radii, sides, phase) {
  const right = new V(1,0,0), tangent = new V(), forward = new V();
  const width = Math.max(.12, Math.round(radii[0] * 4));
  let distance = phase;
  for (let j = 0; j < path.length; j++) {
    if (j) distance += path[j].distanceTo(path[j-1]);
    tangent.subVectors(path[Math.min(path.length-1,j+1)], path[Math.max(0,j-1)]).normalize();
    if (Math.abs(right.dot(tangent)) > .995) right.set(0,0,1);
    right.addScaledVector(tangent, -right.dot(tangent)).normalize();
    forward.crossVectors(tangent, right);
    const start = wood.positions.length/3;
    wood.seams.push([start,start+sides]);
    const light = .86 - .22*Math.min(1, path[j].y*.4) - .41*Math.max(0, 1-path[j].y*2);
    for (let i = 0; i <= sides; i++) {
      const f = i/sides, a = f*2*PI;
      const ridges = .068*sin(a*5+phase+distance*.37) + .043*cos(a*7-phase) + .04*sin(a*3+distance);
      const r = radii[j] * (1 + ridges);
      const p = path[j].clone().addScaledVector(right, cos(a)*r).addScaledVector(forward, sin(a)*r);
      const moss = Math.max(0,1-p.y*1.25)*(.75+.25*cos(a*7));
      const color = new T.Color(1-.31*moss,.95+.21*moss,.91-.29*moss)
        .multiplyScalar(light*(1+ridges));
      wood.vertex(p, f*width+phase, distance*.64, color);
      if (j && i) {
        const top = start+i, bottom = top-sides-1;
        wood.indices.push(bottom-1,bottom,top-1,top-1,bottom,top);
      }
    }
  }
  const end = wood.positions.length/3-sides-1;
  for (let i = 1; i < sides-1; i++) wood.indices.push(end,end+i,end+i+1);
}

// Stem, tip and blade width measured in the leaf atlas at 800px. Mapping
// each blade separately lets it curl and turn independently on its twig.
const blades = [
  [548,177,443,129,77], [556,230,655,137,76], [555,282,457,238,70],
  [564,334,676,288,72], [551,376,454,369,72], [562,430,662,397,59],
  [554,461,462,447,60]
];
function blade(geo, base, axis, side, atlas, color, curl, profile) {
  const [x,y,tx,ty,w] = atlas, dx = tx-x, dy = ty-y;
  const v = w*.5 / hypot(dx,dy);
  const normal = new V().crossVectors(axis,side).normalize();
  const first = geo.positions.length / 3;
  for (let i = 0; i < profile.length; i++) {
    const t = i/(profile.length-1);
    for (const edge of [-1,1]) {
      const spread = edge * profile[i];
      const p = base.clone().addScaledVector(axis,t).addScaledVector(side,spread);
      p.addScaledVector(normal, sin(t*PI)*curl);
      geo.vertex(p, (x+t*dx-dy*v*spread)/800, 1-(y+t*dy+dx*v*spread)/800, color);
    }
  }
  for (let i=first; i<first+(profile.length-1)*2; i+=2) {
    geo.indices.push(i,i+2,i+1, i+1,i+2,i+3);
  }
}

function twig(kind) {
  const geo = new Geometry(), rnd = seed(72, kind);
  const pine = kind === 2;
  const n = pine ? 4 : 9;
  const profile = pine ? [.16,1,.75] : [.09,.92,.86,.12];
  const stem = new T.Color(.48,.29,.15);
  for (const s of [-1,1]) {
    geo.vertex(new V(s*.007,0,0),.64,.54,stem);
    geo.vertex(new V(0,.65,s*.006),.64,.54,stem);
  }
  geo.indices.push(0,1,2,2,1,3);
  for (let i=0; i<n; i++) {
    const a = 2.39996*i+rnd()*.4;
    const t = (i+rnd()*.7)/n;
    const base = new V(0,.03+t*.56,0);
    const length = (pine ? .43 : .201) * (.8+rnd()*.41);
    const axis = radial(a, 1-t*.48, rnd()*.78+t*.65).setLength(length);
    const side = radial(a+PI/2,1,0).applyAxisAngle(axis.clone().normalize(), (rnd()-.5)*1.55);
    const atlas = pine ? [386,620,405,328,265] : blades[Math.floor(rnd()*blades.length)];
    side.multiplyScalar(length*atlas[4]*.5/hypot(atlas[2]-atlas[0],atlas[3]-atlas[1]));
    const c = new T.Color(1.06+rnd()*.23,1.04,.84).multiplyScalar(.81+t*.42+rnd()*.18);
    blade(geo, base, axis, side, atlas, c, length*(rnd()-.4)*.32, profile);
  }
  return geo.mesh();
}
const sprays = [twig(1),twig(2)];

// The map stores low plants in the same list as trees. Use a ground-level
// rosette for weeds and reeds instead of shrinking a full branching tree.
function rosette(reed) {
  const herb = new Geometry(), rnd = seed(110,Number(reed));
  for (let i=0; i<(reed?65:30); i++) {
    const angle = i*2.39996, s = rnd(), p = radial(angle,.06+rnd()*.14,-.015);
    const axis = radial(angle,s*.39,(1-s*.75)*(.34+rnd()*.3));
    if (reed) axis.y *= 2.1;
    const side = radial(angle+PI*.5,reed?.017:.04+rnd()*.047,0);
    const color = new T.Color(1.38,1.22,.78).multiplyScalar(1.08-s*.61);
    blade(herb,p,axis,side,blades[i%blades.length],color,-.06,[.1,.65,.91,.76,.1]);
  }
  return herb.mesh();
}
const herbs = rosette(false), reeds = rosette(true);

// Fire-killed trees on Skara Brae. A broad pollard, broken spar, leaning
// fork, spreading crown, thin spire and a split double trunk. The first
// two metres stay within the original trunk's footprint.
const snags=[
  // top, lean, girth at break, major arms, reach, upward bias, crown loss
  [4.4, .27, .18, 10, 2.52, .43, .21],
  [3.3,-.25, .25,  5, 1.36, .16, .67],
  [5.2,1.31, .11,  8, 2.01, .53, .30],
  [5.7,-.82, .11, 11, 2.48, .24, .19],
  [6.6, .31, .09,  7, 1.41, .71, .58],
  [4.7, .93, .14,  9, 2.03, .67, .33]
]
function charredWood(wood){
  // Strip the green from root ridges. Leached bark high up breaks into
  // silver strips; the same fissures darken towards the foot.
  for(let i=0;i<wood.positions.length;i+=3){
    const x=wood.positions[i],y=wood.positions[i+1],z=wood.positions[i+2]
    const groove=cos(x*21+z*7+y*.7)*.23+sin(z*28-x*19+y*.5)*.24
    const bleach=T.MathUtils.smoothstep(y*.21+groove,.32,1.46)
    const light=wood.colors[i]*(.43+bleach*.97+.27*groove)
    wood.colors[i]=light*(.85+.19*bleach)
    wood.colors[i+1]=light*(.98+.25*bleach)
    wood.colors[i+2]=light*(1.21+.25*bleach)
  }
  return {geometry:wood.mesh(),tips:[]}
}
function snag(wood,variant,rnd){
  const [top,lean,tip,count,spread,lift,loss]=snags[variant]
  const trunk=[new V(0,-.08,0),new V(.03,.36,.04),new V(-.09,1.26,.12)]
  const widths=[.63,.48,.39]
  for(let i=0;i<=5;i++){
    const f=i/5
    trunk.push(new V(lean*f+.15*sin(variant+f*6),1.98+(top-1.98)*f,
      -.12+.18*sin(f*8+variant*2)))
    widths.push(.353*(1-f)+tip*f)
  }
  limb(wood,trunk,widths,18,rnd()*6)
  // Split fibre at snapped ends. Each sliver angles out of the break,
  // rather than ending a heavy bough in a round, sawn disc.
  function split(end,r,axis,n){
    for(let j=0;j<n;j++){
      const a=j*2.4,offset=radial(a,r*.61,0)
      const base=end.clone().add(offset).addScaledVector(axis,-r)
      const point=end.clone().addScaledVector(offset,1.33).addScaledVector(axis,r*(.34+2.6*rnd()))
      limb(wood,[base,point],[r*.44,.008],4,rnd()*6)
    }
  }
  split(trunk.at(-1),tip,up,8)
  for(let i=0;i<count;i++){
    const t=i/(count-1),j=3+t*4.68,angle=i*2.39996+variant*1.42+.38*rnd()
    const root=trunk[Math.floor(j)].clone().lerp(trunk[Math.ceil(j)],j%1)
    const fork=i===0&&(variant===2||variant===5)
    const broken=!fork&&rnd()<loss&&!(i<2&&variant!==1&&variant!==4)
    const radius=fork?.267:(.18-.088*t)*(.84+.31*rnd())
    const length=spread*(.8+.52*rnd())*(1-.41*t)*(broken?.32:1)
    const rise=fork?3.41:broken?.17+.65*rnd():lift*(1.48+t)+.94*rnd()-.11
    const arm=[root]
    for(let s=1;s<=4;s++){
      const f=s/4,bend=angle+.24*sin(s*1.8+i)
      arm.push(root.clone().add(radial(bend,length*f,rise*f+.24*sin(f*PI)+.17*sin(i+s))))
    }
    limb(wood,arm,[1.24,.97,.81,.59,broken?.48:.25].map(k=>k*radius),9,rnd()*6)
    if(broken){
      split(arm[4],radius*.48,arm[4].clone().sub(arm[3]).normalize(),4)
      continue
    }
    // Unequal secondary forks, some stripped completely bare.
    for(let s=1;s<=4;s++){
      const base=arm[s],a=angle+(s%2?1:-1)*(.5+rnd()*1.07)
      const l=.36+rnd()*.91,dy=(lift-.29)*1.18+1.22*rnd()-.2
      const mid=base.clone().add(radial(a-.2,l*.53,dy*.37+.12))
      const end=base.clone().add(radial(a,l,dy))
      limb(wood,[base,mid,end],[.074,.043,.011],6,rnd()*6)
      for(let k=0;k<4;k++){
        if(rnd()<loss*.7)continue
        const p=mid.clone().lerp(end,k/3),az=a+(rnd()-.5)*3.41
        const q=p.clone().add(radial(az,.18+.5*rnd(),.79*rnd()-.18))
        const joint=p.clone().lerp(q,.51).add(radial(az+1.34,.086,.051))
        limb(wood,[p,joint,q],[.024,.015,.004],4,rnd()*6)
        if(rnd()<.57)limb(wood,[joint,joint.clone().add(radial(az-1.13,.27,.26*rnd()))],
          [.013,.003],3,rnd()*6)
      }
    }
  }
  return charredWood(wood)
}

function model(kind, variant, southWall=false, burnt=false) {
  const wood = new Geometry(), tips = [], rnd = seed(variant+17,810), limbs=[];
  const branch = (path,radii,n) => {
    limb(wood,path,radii,n,rnd()*6);
    if(radii[0]>.087&&path.at(-1).y>1)limbs.push({path,radii});
  };
  function bud(p, angle, lift, length) {
    const direction = radial(angle,1,lift).normalize();
    const q = new T.Quaternion().setFromUnitVectors(up,direction);
    const matrix = new T.Matrix4().compose(p,q,new V(length,length,length));
    const exposure = Math.min(1, .095 + p.y*.113 + hypot(p.x,p.z)*.087);
    tips.push({ matrix, light: exposure*(.62+rnd()*.55) });
  }
  const pine = kind === 'pine', bush = kind === 'bush';
  const base = new V(0,-.08,0);
  if (kind === 'fallen') {
    branch([base,new V(.6,.18,0),new V(1.7,.2,.07),new V(2.9,.16,0)], [.32,.26,.21,.16],14);
    branch([new V(.9,.14,0),new V(1.1,.53,-.2),new V(1.5,.61,-.4)], [.12,.076,.04],7);
    if(burnt)return charredWood(wood);
    return { geometry:wood.mesh(), tips };
  }
  if (bush) {
    for (let i=0; i<16; i++) {
      const a = 2.39996*i;
      const tip = radial(a,.04+.36*rnd(),.2+rnd()*.28);
      branch([base,tip],[.019,.007],4);
      for (let j=0; j<5; j++) {
        bud(base.clone().lerp(tip,.47+j*.13), a+rnd()*2-1, rnd()*.9, .42+rnd()*.29);
      }
    }
    return { geometry:wood.mesh(), tips };
  }
  // Vary buttresses separately from the crown so adding a fork never
  // moves a bough or changes the distant tree. Keep the original reach.
  const roots=seed(variant,319);
  for (let i=0; i<9; i++) {
    const a = i*2.39996, s = .8+rnd()*.46;
    if(pine){
      const bend=roots()*.47-.235,foot=a+.31*bend;
      const fork=radial(a+bend,.64*s,.022+.064*roots());
      branch([radial(a,.12,.39+.31*roots()),radial(foot,.31*s,.21+.1*roots()),fork,
        radial(a+.62*bend,.94*s,-.053+.058*roots()),radial(a+bend,1.32*s,-.12)],
        [.15,.125+.066*roots(),.096,.061,.015],6);
      if(roots()<.6){
        const turn=bend>0?.24:-.24;
        limb(wood,[fork,radial(a+bend+turn,.76*s,.027),radial(a+bend+turn*1.47,1.11*s,-.067)],
          [.057,.042,.008],5,roots()*6);
      }
    }else branch([radial(a,.11,.65),radial(a,.32*s,.27),radial(a+.11,.65*s,.035),
      radial(a-.12,.94*s,-.045),radial(a,1.32*s,-.12)], [.25,.21,.13,.083,.018],9);
  }
  if (kind === 'stump') {
    branch([base,new V(.01,.23,0),new V(-.04,.52,.02)], [.62,.53,.45],24);
    if(burnt)return charredWood(wood);
    return { geometry:wood.mesh(), tips };
  }
  if (burnt&&kind==='dead')return snag(wood,variant,rnd);
  if (pine) {
    const lean = radial(variant*1.6,.09+variant*.087,0);
    const trunk = y=>lean.clone().multiplyScalar(y*y/55).setY(y);
    branch([base,trunk(.43),trunk(2.2),trunk(4.6),trunk(7.46)],[.47,.32,.236,.13,.012],14);
    // New growth turns up at the tips of each whorl. The longer older
    // boughs below it sag under their weight and lose inner shoots.
    const first=1.54+variant*.26, tiers=13-variant;
    for(let whorl=0;whorl<tiers;whorl++){
      const t=whorl/tiers, y=first+(7.29-first)*t;
      const n=6+((whorl+variant)%2), phase=rnd()*6.28;
      const spread=(2.12-1.92*t)*(.84+rnd()*.31);
      for(let i=0;i<n;i++){
        const a=phase+2*PI*i/n+rnd()*.36;
        const start=trunk(y+rnd()*.28);
        const len=spread*(.68+rnd()*.48);
        const sag=.53*t-.34+.52*(rnd()-.5);
        const mid=start.clone().add(radial(a-.09,len*.56,sag*.73-.095));
        const end=start.clone().add(radial(a,len,sag+.11));
        const radius=.068-.048*t;
        branch([start,mid,end],[radius,radius*.55,.006],4);
        for(let j=0;j<9;j++){
          const f=.17+j*.103;
          const p=f<.5?start.clone().lerp(mid,f*2):mid.clone().lerp(end,f*2-1);
          const lift=.41*t+(f-.7)*.75+rnd()*.71-.45;
          bud(p,a+(j%2?-1:1)*(.25+rnd()*1.15),lift,(.78+rnd()*.51)*(1-.54*t));
        }
      }
    }
    for(let i=0;i<12;i++)bud(trunk(6.9+.045*i),i*2.4,1+i*.22,.52);
  } else {
    const trunk = [base, new V(.02,.38,.03), new V(-.1,1.03,.1),
      new V(.04,1.72,.21), new V(.13,2.33,.15), new V(.02,2.91,-.07),
      new V(-.34,3.57,-.21), new V(-.27,4.35,-.04), new V(.04,5.09,.05),
      new V(.16,5.64,-.15)];
    // In an Emp village the first crown branches over the platform. Keep
    // the trunk inside its original two tiles at the walkable deck level.
    if (kind==='nest') {
      for (let i=2;i<trunk.length;i++) trunk[i].y+=i===2?2.1:5.32;
    }
    const lean = radial(variant*2.4,kind==='nest'?0:variant*.19,0);
    trunk.forEach((p,i) => p.addScaledVector(lean,i/9));
    branch(trunk,[.63,.48,.391,.375,.345,.296,.25,.172,.123,.079],24);
    // A tree rooted against a south-facing wall grows its boughs out
    // over the grounds. Keep the same fork heights, trunk and roots.
    const outward=a=>southWall?.52+.63*Math.acos(cos(a)):a;
    const count = 13;
    for (let i=0; i<count; i++) {
      const f = i/(count-1), a = outward(i*2.39996 + rnd()*.39 + variant*.84);
      const j = 3 + f*5.99 + (kind==='nest'?0:(1-f)*(variant-1.5)*.25);
      const start = trunk[Math.floor(j)].clone().lerp(trunk[Math.ceil(j)],j%1);
      const length = (2.43-1.83*f*f)*(.74+rnd()*.44);
      const reach = .92 + rnd()*.85 - f*.89;
      const arm = [start,
        start.clone().add(radial(a-.28,length*.3,reach*.59)),
        start.clone().add(radial(a+.06,length*.54,reach*.66+.22)),
        start.clone().add(radial(a+.16,length*.83,reach*.84)),
        start.clone().add(radial(a,length,reach))];
      const r = .206-.112*f;
      branch(arm,[r*1.28,r*.92,r*.8,r*.53,r*.28],10);
      for (let k=0; k<5; k++) {
        const start = arm[Math.min(4,k+1)];
        const angle = outward(a + (k%2?-1:1) * (.45+rnd()*.94));
        const rise = (rnd()-.23)*1.12 + .28*f;
        const len = .58+rnd()*.72;
        const mid = start.clone().add(radial(angle-.21,len*.48,rise*.58));
        const end = start.clone().add(radial(angle,len,rise));
        branch([start,mid,end],[.083-.006*k,.041,.016],6);
        for (let m=0; m<4; m++) {
          const base = mid.clone().lerp(end,m/3);
          const azimuth = outward(angle+(rnd()-.5)*2.9);
          const tip = base.clone().add(radial(azimuth,.3+rnd()*.46,(rnd()-.38)*.83));
          const joint = base.clone().lerp(tip,.5).add(radial(a+.22,.08,.09));
          branch([base,joint,tip],[.028,.016,.005],4);
          if (kind === 'dead') continue;
          for (let t=0; t<5; t++) {
            const p = t===0 ? base : joint.clone().lerp(tip,(t-1)/3);
            bud(p, outward(azimuth+(rnd()-.5)*3.7), (rnd()-.38)*2.18, .78+rnd()*.61);
          }
        }
      }
    }
  }
  return { geometry:wood.mesh(), tips, limbs };
}

const shapes = new Map();

// Both sides of the streaming boundary use the same seeded crown, scale
// and trunk position. Most map trees are two tiles wide, firs occupy three.
function plant(o,placement,underRoof,burnt=false) {
  const x=o.x-(o.w-1)*.5, z=o.y-(o.d-1)*.5, rnd=seed(o.x,o.y);
  const kind=o.shape===826?'nest':o.shape===306?'pine':/cactus/i.test(o.name)?'cactus'
    : /fallen/i.test(o.name)?'fallen':/stump/i.test(o.name)?'stump'
    : /dead/i.test(o.name)?'dead':!/tree/i.test(o.name)?'bush'
    : [327,310,783].includes(o.shape)?'pine':'oak';
  const bush=kind==='bush',pine=kind==='pine';
  const variant=burnt&&kind==='dead'?
    (Math.floor(rnd()*snags.length)+(o.frame&7))%snags.length:
    Math.floor(rnd()*(kind==='oak'?5:pine?4:1));
  // The royal storeroom window (438) is half a tile north of this oak.
  // Its flat ceiling (1014) is a walkable floor, outside the roof mask.
  const southWall=o.shape===453&&o.x===882&&o.y===1136&&!o.z;
  const key=kind==='cactus'?kind+o.shape+'-'+(o.frame&31):kind+variant+(southWall?'-south':burnt&&!bush?'-burnt':'');
  if(!shapes.has(key)) shapes.set(key,kind==='cactus'
    ?{geometry:cactusModel(o.shape,o.frame),tips:[]}:model(kind,variant,southWall,burnt));
  const scale=bush?.74+rnd()*.43:pine?.79+.35*rnd():.83+.23*rnd();
  placement.position.set(x,o.z*.5,z);
  placement.scale.set(scale*(.92+rnd()*.13),scale,scale*(.9+rnd()*.18));
  // Lift the whole crown beside roofs without moving the root.
  if(kind==='oak'&&underRoof?.beside(x,o.z*.5,z))placement.scale.y=Math.max(placement.scale.y,1.18);
  if(o.shape===328)placement.scale.multiply(new V(1.24,.91,1.24));
  if(kind==='nest')placement.scale.set(1.83,1.06,1.83);
  if(o.shape===306)placement.scale.multiply(new V(1.04,1.33,1.04));
  if(o.shape===320)placement.scale.multiply(new V(1.51,1.49,1.51));
  if(burnt&&bush)placement.scale.multiply(new V(.84+.36*rnd(),.38+.75*rnd(),.72+.33*rnd()));
  if(o.shape===327)placement.scale.multiply(new V(.68,1.15,.68));
  placement.rotation.set(0,rnd()*PI*2,0);
  // The tower's south wall occupies row 1407. Turn its nearest long
  // bough across the forecourt, keeping the foot on the same two tiles.
  if(burnt&&kind==='dead'&&o.x===184&&o.y===1411)placement.rotation.y-=PI/2;
  placement.updateMatrix();
  const silver=isSilverleaf(o.shape,o.frame);
  const tint=silver?new T.Color(1,1,1)
    :o.shape===670?new T.Color(2.72,.35,.20)
    :burnt&&bush?new T.Color(1.27,.5,.39).multiplyScalar(.57+.81*rnd())
    :o.shape===320?new T.Color(1.34,.58,.32)
    :o.shape===683?new T.Color(.83,1.12,2.48)
    :o.shape===453||o.shape===332?new T.Color(1.86,.89,.28)
    :o.shape===328?new T.Color(1.28,1.2,.64)
    :pine?new T.Color(.32+rnd()*.37,.62+rnd()*.38,.68+rnd()*.58)
    :new T.Color(.83+rnd()*.25,.93+rnd()*.2,.61+rnd()*.23);
  return {tree:shapes.get(key),kind,pine,tint,silver};
}

export const treeLine=(background,params,read)=>woodland(background,params,read,plant,farTrees);

export function buildTrees(objects, state, compact) {
  return complete(treeSections(objects,state,compact));
}
export function* treeSections(objects,state,compact,group=new T.Group()) {
  const batches = new Map();
  // A prop change can rebuild the same grove halfway through a fade.
  // Reuse both endpoints and the running clock in that case.
  const {x,y,map}=state;
  const same=center&&map===center.map&&x===center.x&&y===center.y;
  const next=same?center:{x,y,map};
  if(!same&&center&&map===center.map&&hypot(x-center.x,y-center.y)<15)
    next.from={x:center.x,y:center.y};
  const previous=next.from??next;
  group.userData.treeCenter=next;
  const coverage=d=>compact?.25:1/(1+T.MathUtils.smoothstep(d,10,42)*6.4);
  const underRoof=roofClearance(state.objects);
  const placement = new T.Object3D(), matrix = new T.Matrix4();
  function batch(geometry, foliage, material=bark) {
    // Ordinary and Silverleaf trees can share the same branch geometry.
    const key=geometry.id+':'+(foliage?.material||material).id;
    if (!batches.has(key)) batches.set(key, { geometry, material, foliage, entries:[], count:0 });
    return batches.get(key);
  }
  let scanned=0;
  for (const o of objects) {
    if(++scanned%64===0)yield;
    // The upper sprite of a multi-storey tree is not a second floating tree.
    if ((o.shape===826 || o.shape===932) && o.z>0) continue;
    const x = o.x-(o.w-1)*.5, z = o.y-(o.d-1)*.5;
    const dist = hypot(x-state.x,z-state.y);
    const mapped=mappedTree(o.shape);
    if (dist > (mapped&&!compact?57:48)) continue;
    if (/weeds|reeds|cattails|fern|^plant$/i.test(o.name)) {
      const rnd = seed(o.x,o.y);
      const plants = batch(o.shape===321||o.shape===323?reeds:herbs,understory);
      placement.position.set(x,o.z*.5,z);
      placement.scale.setScalar((.7+rnd()*.55)*(o.shape===314?.64:1));
      placement.rotation.set(0,rnd()*PI*2,0);
      placement.updateMatrix();
      plants.entries.push({transform:placement.matrix.clone()});
      plants.count++;
      continue;
    }
    const burnt=!state.map&&!state.dungeon&&!o.z&&skaraIsland(o.x,o.y)&&
      (o.shape===320||/dead tree|fallen tree|stump/i.test(o.name));
    const {tree:{geometry,tips},kind,pine,tint,silver}=plant(o,placement,underRoof,burnt);
    const transform = placement.matrix.clone();
    const finish=silver?(mapped?silverleaf:empTree):null;
    const wood = batch(geometry,null,finish?.wood??(kind==='cactus'?cactus:mapped?(pine?pineBark:forestBark):bark));
    wood.entries.push({transform});
    wood.count++;
    if (!tips.length) continue;
    const sprig = pine?batch(sprays[1],needles):batch(sprays[0],finish??(mapped?leaves:understory));
    // Thin an interleaved subset of each individual branch. Whole rows
    // never blink off when the streaming centre moves to the next tile.
    const density=coverage(dist);
    const from=mapped?coverage(hypot(x-previous.x,z-previous.y)):density;
    sprig.entries.push({transform,tips,density,from,tint});
    sprig.count+=Math.ceil(tips.length/64)*Math.ceil(64*Math.max(density,from));
  }
  for (const {geometry,material,foliage,entries,count} of batches.values()) {
    yield;
    // Keep the union of both samples during a streamed update. The
    // small per-instance attribute also drives the matching depth pass.
    const sizes=foliage?.material.defines.GROW_SPRAYS
      ? new T.InstancedBufferAttribute(new Float32Array(count*2),2) : null;
    const mesh=new T.InstancedMesh(sizes?geometry.clone():geometry,foliage?.material||material,count);
    if(sizes){
      mesh.geometry.setAttribute('sprigScale',sizes);
      mesh.addEventListener('dispose',()=>mesh.geometry.dispose());
    }
    if (foliage) mesh.customDepthMaterial = foliage.depth;
    let k=0,budget=0;
    for (const {transform,tips,density,from,tint} of entries) {
      if (!tips) { mesh.setMatrixAt(k++,transform); continue; }
      if((budget+=tips.length)>8192){budget=0;yield;}
      const before=1+(1-from)*.62,after=1+(1-density)*.62;
      // The outer bound stays fixed, including the wind phase of every
      // surviving twig. Only the shader interpolates the actual length.
      const extent=sizes?1.62:after,limit=64*Math.max(from,density);
      const color=new T.Color(),distantScale=new V().setScalar(extent);
      for (let i=0; i<tips.length; i++) {
        const rank=i*23&63;
        if(rank>=limit)continue;
        matrix.multiplyMatrices(transform,tips[i].matrix);
        if(extent>1)matrix.scale(distantScale);
        if (underRoof?.clips(matrix.elements)) continue;
        if(sizes)sizes.setXY(k,rank<64*from?before/extent:0,rank<64*density?after/extent:0);
        mesh.setMatrixAt(k,matrix);
        mesh.setColorAt(k++,color.copy(tint).multiplyScalar(tips[i].light));
      }
    }
    mesh.count=k;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
