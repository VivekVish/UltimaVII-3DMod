import {Vector4} from 'three';

// The architecture worker merges many walls, floors and furnishings
// into each draw. Cut just the foreground pixels in the colour pass.
// Keep depth, shadows and the rest of each building intact.
const torso={value:new Vector4(0,0,0,0)};
const prepared=new WeakMap(),landscape=new WeakMap();
// Positive values are the floor-wide cut height, zero keeps outdoor
// roofs, and a negative value opens just the area around the party.
const ceiling={value:0},localOnly={value:-1};

export function updateSceneryFade(camera,foot,state={}){
  ceiling.value=0;
  const p=torso.value;
  if(!foot){p.set(0,0,0,0);return;}
  p.set(foot.x,foot.y+1.05,foot.z,1).applyMatrix4(camera.matrixWorldInverse);
  if(!camera.isOrthographicCamera){p.w=-p.z+1.1;return;}
  p.w=state.inside||state.dungeon?8:3.6;
  // Exult hides the same lifts in every building on screen. Two lifts
  // make one world unit. Allow for the recess under a floor slab and
  // keep the cut fixed while the Avatar jumps or takes a step.
  if(state.dungeon)ceiling.value=localOnly.value;
  else if(state.inside&&state.skipLift<31)
    ceiling.value=state.skipLift*.5-.025;
}

const fragment=`
  if(isOrthographic && sceneryTorso.w>0.){
    vec3 delta=sceneryPosition-sceneryTorso.xyz;
    float height=dot(delta,viewMatrix[1].xyz);
    float radius=length(delta.xy*vec2(.75,1.));
    float cover=0.;
    if(sceneryCeiling>0.){
      float worldY=cameraPosition.y+dot(sceneryPosition,viewMatrix[1].xyz);
      if(worldY>=sceneryCeiling)discard;
    }else if(sceneryCeiling<0.){
      cover=smoothstep(1.12,1.35,height)*
        (1.-smoothstep(sceneryTorso.w-.8,sceneryTorso.w,radius));
    }
    // Only lower foreground walls across the Avatar's sightline.
    float front=delta.z-height*viewMatrix[1].z;
    float wall=smoothstep(.14,.45,front)*smoothstep(-.8,-.48,height)*
      (1.-smoothstep(1.85,2.65,radius));
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    if(grain<max(cover,wall))discard;
  }else if(-sceneryPosition.z<sceneryTorso.w){
    vec3 toSurface=sceneryPosition-sceneryTorso.xyz;
    vec3 up=viewMatrix[1].xyz;
    float height=dot(toSurface,up);
    // Measure from the nearest point on the standing Avatar. A shelf
    // behind the head should clear as readily as a post behind the feet.
    vec3 delta=toSurface-up*clamp(height,-1.0,.94);
    float between=dot(delta,normalize(-sceneryTorso.xyz));
    float fade=smoothstep(-.03,.19,between)*smoothstep(-1.04,-.90,height);
    if(fade>0.){
      // Leave a generous opening around both the body and the reticle.
      // Widen it near the lens so passing through a surface has no flash.
      float t=sceneryPosition.z/min(-.1,sceneryTorso.z);
      vec2 center=sceneryTorso.xy*.64*t;
      float radius=length((sceneryPosition.xy-center)*vec2(.72,1.));
      fade*=1.-smoothstep(1.52,2.48,radius/mix(.54,1.,t));
      // All layers use the same stationary screen pattern. Multiple
      // overlapping walls cannot add back opacity or shimmer over time.
      float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      if(grain<fade)discard;
    }
  }
`;

// Followers cross the sightline every few steps. Open a soft window over
// the Avatar's projected silhouette instead of toggling a whole walker
// when their animated head or shoulder touches the edge of the view.
const companionTorso={value:new Vector4()};
const companionMaterials=new WeakMap();
const companionFragment=`
  {
    float depth=-sceneryPosition.z;
    float fade=1.-smoothstep(.18,.85,depth);
    float distanceToHero=-sceneryTorso.z;
    if(depth<distanceToHero+1.){
      float t=isOrthographic?1.:depth/max(.1,distanceToHero);
      vec2 delta=sceneryPosition.xy-sceneryTorso.xy*t;
      delta.y=max(0.,abs(delta.y)-.78*t);
      float radius=length(delta)/max(.45,t);
      vec3 up=viewMatrix[1].xyz;
      vec3 offset=sceneryPosition-sceneryTorso.xyz;
      float inFront=offset.z-up.z*clamp(dot(offset,up),-.96,.86);
      float cover=smoothstep(.04,.46,inFront)*(1.-smoothstep(.17,.51,radius));
      fade=max(fade,.78*cover);
    }
    // Leave the rest of a companion visible when aiming at loot.
    if(depth<sceneryTorso.w){
      float aim=length(sceneryPosition.xy)/max(.5,depth);
      fade=max(fade,1.-smoothstep(.045,.14,aim));
    }
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    if(grain<fade)discard;
  }
`;

export function fadeMaterial(material){
  return prepare(material,prepared,torso,fragment,'-scenery-fade',ceiling);
}

// Trees, rocks and cave vaults can share finishes with walls. They
// only need local clearance, even while the party is inside a house.
function landscapeMaterial(material){
  return prepare(material,landscape,torso,fragment,'-scenery-fade',localOnly);
}

function prepare(material,prepared,torso,fragment,key,level){
  if(!material||!(material.isMeshStandardMaterial||
      material.isMeshBasicMaterial||material.isMeshLambertMaterial))return material;
  if(prepared.has(material))return prepared.get(material);
  // The Avatar can hold items made from the very same brass and wood.
  // Share textures, but give scenery its own shader and preserve wind,
  // rain and any maps that finish loading after the first scene.
  const finish=material.clone();
  if(material.defines)finish.defines=material.defines;
  prepared.set(material,finish);
  prepared.set(finish,finish);
  let version=material.version;
  finish.onBeforeRender=function(...args){
    material.onBeforeRender(...args);
    // Window tints change with daylight without invalidating the shader.
    finish.color.copy(material.color);
    if(version!==material.version){
      version=material.version;
      finish.copy(material);
      if(material.defines)finish.defines=material.defines;
      finish.needsUpdate=true;
    }
  };
  material.addEventListener('dispose',()=>finish.dispose());
  finish.customProgramCacheKey=()=>material.customProgramCacheKey()+key;
  finish.onBeforeCompile=function(shader,renderer){
    material.onBeforeCompile(shader,renderer);
    shader.uniforms.sceneryTorso=torso;
    const varying='varying vec3 sceneryPosition;\n';
    if(level)shader.uniforms.sceneryCeiling=level;
    shader.vertexShader=varying+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nsceneryPosition=mvPosition.xyz;');
    shader.fragmentShader=varying+'uniform vec4 sceneryTorso;\n'+(level?'uniform float sceneryCeiling;\n':'')+shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n'+fragment);
  };
  return finish;
}

function companionMaterial(material){
  const finish=prepare(material,companionMaterials,companionTorso,companionFragment,'-companion-fade');
  // Mouth lining and worn gear can change without a shader recompile.
  if(finish!==material){
    finish.visible=material.visible;
    finish.opacity=material.opacity;
  }
  return finish;
}

// Gear can be replaced mid-stride and shared with non-party actors.
// Borrow the cutaway finishes only for this draw, so animation, equipment
// changes and disposal always see the original materials.
export function drawCompanions(people,camera,foot,itemDepth,draw){
  const point=companionTorso.value;
  // A fully retracted camera only needs clearance at the lens and reticle.
  if(foot)point.set(foot.x,foot.y+1,foot.z,1).applyMatrix4(camera.matrixWorldInverse);
  else point.set(0,0,1,0);
  point.w=itemDepth;
  const meshes=[],originals=[];
  function apply(mesh){
    if(!mesh.isMesh)return;
    const m=mesh.material;
    meshes.push(mesh);
    originals.push(m);
    mesh.material=Array.isArray(m)?m.map(companionMaterial):companionMaterial(m);
  }
  try{
    // Three selects the current hair and beard detail during render. The
    // levels hidden on the previous frame can already be at the lens now.
    for(const {model,o} of people.values())if(o.party&&model.visible)model.traverse(apply);
    return draw();
  }finally{
    for(let i=0;i<meshes.length;i++)meshes[i].material=originals[i];
  }
}

export function fadeScenery(group,natural=false){
  const finish=natural?landscapeMaterial:fadeMaterial;
  function visit(o){
    // A resting creature keeps its actor materials. Its fitted parts can
    // arrive after this pass, so fading just the initial skin splits the rig.
    if(o.userData.restingCreature)return;
    if(o.isMesh)o.material=Array.isArray(o.material)?o.material.map(finish):finish(o.material);
    for(const child of o.children)visit(child);
  }
  visit(group);
  return group;
}
