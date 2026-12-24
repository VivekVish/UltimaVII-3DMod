import {Vector4} from 'three';

// The architecture worker merges many walls, floors and furnishings
// into each draw. Cut just the foreground pixels in the colour pass.
// Keep depth, shadows and the rest of each building intact.
const torso={value:new Vector4(0,0,0,0)};
const prepared=new WeakMap();

export function updateSceneryFade(camera,foot){
  const p=torso.value;
  if(!foot){p.set(0,0,0,0);return;}
  p.set(foot.x,foot.y+1.05,foot.z,1).applyMatrix4(camera.matrixWorldInverse);
  p.w=-p.z+1.1;
}

const fragment=`
  if(-sceneryPosition.z<sceneryTorso.w){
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

export function fadeMaterial(material){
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
    if(version!==material.version){
      version=material.version;
      finish.copy(material);
      if(material.defines)finish.defines=material.defines;
      finish.needsUpdate=true;
    }
  };
  material.addEventListener('dispose',()=>finish.dispose());
  finish.customProgramCacheKey=()=>material.customProgramCacheKey()+'-scenery-fade';
  finish.onBeforeCompile=function(shader,renderer){
    material.onBeforeCompile(shader,renderer);
    shader.uniforms.sceneryTorso=torso;
    const varying='varying vec3 sceneryPosition;\n';
    shader.vertexShader=varying+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nsceneryPosition=mvPosition.xyz;');
    shader.fragmentShader=varying+'uniform vec4 sceneryTorso;\n'+shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n'+fragment);
  };
  return finish;
}

export function fadeScenery(group){
  group.traverse(o=>{
    if(!o.isMesh)return;
    o.material=Array.isArray(o.material)?o.material.map(fadeMaterial):fadeMaterial(o.material);
  });
  return group;
}
