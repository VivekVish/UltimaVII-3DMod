import * as T from 'three';

// Both screen passes use an orthographic quad. Reconstruct the world
// camera's view space from the projection used to draw the depth map.
export const sceneDepth=`
  uniform sampler2D depthMap;
  uniform bool orthoView;
  uniform vec2 lens;
  uniform float near,far;
  float distanceAt(vec2 uv){
    float z=textureLod(depthMap,uv,0.).x;
    return orthoView?mix(near,far,z):(near*far)/(far-z*(far-near));
  }
  vec3 pos(vec2 uv){
    float d=distanceAt(uv);
    return vec3((uv*2.-1.)*lens*(orthoView?1.:d),-d);
  }
`;

// Project soft occlusion into the resolved depth buffer. A painted plane
// can hover over mortar, vanish into a rug, or hang off a stair nosing.
// Back faces of the boxes restrict shading to just the covered pixels.
// All actors share one draw, independent of how many lights are active.
export function footShadows(pass,camera,display){
  const material=new T.ShaderMaterial({
    transparent:true,blending:T.MultiplyBlending,premultipliedAlpha:true,
    side:T.BackSide,depthTest:false,depthWrite:false,
    uniforms:{
      depthMap:display.depthMap,res:display.res,lens:display.lens,world:display.world,
      near:display.near,far:display.far,orthoView:display.orthoView,projection:{value:camera.projectionMatrix},
      view:{value:camera.matrixWorldInverse}
    },
    vertexShader:`
      uniform mat4 projection,view,world;
      attribute vec4 origin;
      attribute vec3 shape;
      attribute vec2 heading;
      varying vec3 toCenter;
      varying vec4 volume;
      varying vec2 facing;
      void main(){
        vec3 offset=position*shape.xyz;
        offset.xz=mat2(heading.x,-heading.y,heading.y,heading.x)*offset.xz;
        toCenter=origin.xyz-world[3].xyz;
        volume=vec4(1./shape.xyz,origin.w);
        facing=heading;
        gl_Position=projection*vec4(mat3(view)*(toCenter+offset),1.);
      }`,
    fragmentShader:`
      uniform mat4 world;
      uniform vec2 res;
      ${sceneDepth}
      varying vec3 toCenter;
      varying vec4 volume;
      varying vec2 facing;
      void main(){
        vec2 uv=gl_FragCoord.xy/res;
        vec3 p=mat3(world)*pos(uv)-toCenter;
        p.xz=mat2(facing.x,facing.y,-facing.y,facing.x)*p.xz;
        p*=volume.xyz;
        float r=dot(p,p);
        float shade=volume.w*max(0.,1.-r)/(1.+3.2*r);
        gl_FragColor=vec4(1.-shade*vec3(1.,.97,.91),1.);
      }`
  });
  const box=new T.BoxGeometry(2,2,2);
  const mesh=new T.Mesh(new T.InstancedBufferGeometry(),material);
  mesh.frustumCulled=false;
  mesh.name='Contact shadows';
  pass.add(mesh);
  let capacity=0,centers,sizes,angles,count;
  function reserve(n){
    if(n<=capacity)return;
    capacity=Math.max(48,n*2);
    mesh.geometry.dispose();
    const g=mesh.geometry=new T.InstancedBufferGeometry();
    g.index=box.index;
    g.setAttribute('position',box.attributes.position);
    const buffer=(name,width)=>{
      const a=new T.InstancedBufferAttribute(new Float32Array(capacity*width),width);
      g.setAttribute(name,a.setUsage(T.DynamicDrawUsage));
      return a;
    };
    centers=buffer('origin',4);sizes=buffer('shape',3);angles=buffer('heading',2);
  }
  function add(model){
    const soles=model.userData.soles;
    if(!soles||!model.visible)return;
    const p=model.position,c=Math.cos(model.rotation.y),s=Math.sin(model.rotation.y);
    const fade=camera.isOrthographicCamera?1:1-T.MathUtils.smoothstep(p.distanceToSquared(camera.position),11**2,20**2);
    if(fade===0)return;
    // The figure softly occludes skylight even with one foot in the air.
    // Each ankle's tighter shadow then follows its own height and stride.
    centers.setXYZW(count,p.x,p.y,p.z,.34*fade);
    sizes.setXYZ(count,1.08,.41,.92);
    angles.setXY(count++,c,s);
    for(const foot of soles){
      const lift=Math.max(0,foot.y-foot.ground);
      const weight=1-T.MathUtils.smoothstep(lift,0,.245);
      if(!weight)continue;
      centers.setXYZW(count,p.x+c*foot.x+s*foot.z,p.y+foot.ground,
        p.z+c*foot.z-s*foot.x,.59*weight*fade);
      sizes.setXYZ(count,.32+lift,.14,.46+lift);
      angles.setXY(count++,c,s);
    }
  }
  return (people,hero)=>{
    count=0;
    // A spider has eight feet and a rat has four. Reserve room for a
    // whole crowd before writing, even when every foot is planted.
    let slots=hero?.userData.soles?1+hero.userData.soles.length:0;
    for(const {model} of people.values())if(model.userData.soles)slots+=1+model.userData.soles.length;
    reserve(slots);
    if(hero)add(hero);
    for(const {model,sleeping} of people.values())if(!sleeping)add(model);
    mesh.visible=!!count;
    mesh.geometry.instanceCount=count;
    if(count)centers.needsUpdate=sizes.needsUpdate=angles.needsUpdate=true;
  };
}
