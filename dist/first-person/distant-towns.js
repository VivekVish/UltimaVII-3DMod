import * as T from 'three';
import {townMesh} from './town-mesh.js';
import {distantProjection} from './distant-projection.js';

function townMaterial(uniforms){
  return new T.ShaderMaterial({
    uniforms:{landVisibility:{value:1},...uniforms,centre:{value:new T.Vector2()},airborne:{value:0}},
    vertexColors:true,transparent:true,
    vertexShader:`
      attribute float glow;
      varying vec3 point,face,pigment;
      varying float glass;
      ${distantProjection}
      void main(){
        point=position;
        face=normal;
        pigment=color;
        glass=glow;
        gl_Position=projectDistant(point);
      }`,
    fragmentShader:`
      uniform sampler2D noiseTex,cloudTex;
      uniform vec3 sun,haze;
      uniform vec2 centre;
      uniform float day,time,overcast,airborne,flight,landVisibility;
      varying vec3 point,face,pigment;
      varying float glass;
      // Each repeat is 88.5% glass, with half a bar at either end.
      // Integrate across a pixel so a subpixel bar never flashes on/off.
      float glassArea(float x){
        return floor(x)*.885+clamp(fract(x)-.0575,0.,.885);
      }
      void main(){
        vec2 offset=abs(point.xz-centre);
        float reach=max(offset.x,offset.y);
        float range=length(point.xz-cameraPosition.xz);
        // Only the live scene can contribute within the player's street.
        // Keep that boundary on the ground even behind the chase camera.
        if(reach<22.||range>136.)discard;
        vec3 n=normalize(face);
        float roof=smoothstep(.06,.53,n.y);
        vec2 facade=vec2(dot(point.xz,vec2(abs(n.z),abs(n.x))),point.y);
        vec2 uv=mix(facade,point.xz,roof);
        float fine=texture2D(noiseTex,uv*.016).r;
        float grain=texture2D(noiseTex,uv*.0013).r;
        float course=mix(facade.y*3.8,(abs(n.x)>abs(n.z)?point.x:point.z)*3.,roof);
        // A shingle course narrows to less than a pixel near the horizon.
        float joint=cos(course*6.283185)*(1.-smoothstep(.15,.52,fwidth(course)));
        vec4 cloud=textureLod(cloudTex,(point.xz-vec2(1079.,2214.))*.001+
          .141*sun.xz*inversesqrt(sun.y*sun.y+.027)-time*vec2(.00086,.00033),1.8);
        float mass=dot(cloud-.5,vec4(.83,.19,.30,.12))+.355*overcast-.052;
        float direct=(1.-.83*overcast)*(1.-.27*smoothstep(-.069,.139,mass));
        float bright=max(0.,dot(sun,n));
        float high=smoothstep(.3,.81,sun.y);
        vec3 warm=mix(vec3(1.35,.86,.46),vec3(1.22,1.08,.9),high);
        float light=.068+.932*day;
        vec3 bounce=vec3(.31,.36,.45)*(.77+.44*roof);
        vec3 finish=pigment*(.63+fine*.5+grain*.24+.083*joint);
        vec3 colour=finish*(bounce+warm*direct*bright)*light;
        // Windows remain legible at dusk without lighting every wall.
        vec3 panes=mix(vec3(1.25,.50,.12),vec3(.71,.55,.36),day);
        float width=fwidth(glass);
        float lit=min(1.,glass);
        if(width>.0001)lit=(glassArea(glass+.5*width)-glassArea(glass-.5*width))/width;
        colour=mix(colour,panes*(.48+.68*grain+.13*fine),lit);
        // Weather veils the front face, without making a masonry wall
        // transparent to its own windows or the mountains behind it.
        float distanceFog=.136+.51*smoothstep(33.,128.,range-.57*point.y);
        distanceFog=mix(distanceFog,.86,overcast*.39);
        vec3 air=mix(haze,vec3(.23,.33,.42)*light,.38);
        colour=mix(colour,air,distanceFog);
        float fade=smoothstep(22.,33.,reach)*(1.-smoothstep(97.,136.,range));
        fade*=mix(1.,smoothstep(.0,.12,flight),airborne);
        gl_FragColor=vec4(colour,fade*landVisibility);
        #include <colorspace_fragment>
      }`
  });
}

// Transfer one indexed batch per survey. Keep the previous skyline while
// walking, but invalidate it immediately on a jump to a different place.
export function distantTowns(background,uniforms,survey){
  if(!background.isScene||!survey)return ()=>{};
  const material=townMaterial(uniforms);
  let mesh,worker,revision=0,x,y,enabled=false,queued,bridges;
  function install(data){
    if(mesh){
      background.remove(mesh);
      mesh.geometry.dispose();
      mesh=null;
    }
    if(!data)return;
    const g=new T.BufferGeometry();
    for(const name of ['position','color','normal','glow'])
      g.setAttribute(name,new T.BufferAttribute(data[name],name==='glow'?1:3));
    g.setIndex(new T.BufferAttribute(data.index,1));
    mesh=new T.Mesh(g,material);
    mesh.name='Distant buildings';
    mesh.visible=enabled;
    mesh.frustumCulled=false;
    mesh.renderOrder=material.uniforms.airborne.value?.5:-2;
    background.add(mesh);
  }
  if(typeof Worker!=='undefined'){
    try {
      worker=new Worker(new URL('./town-worker.js',import.meta.url),{type:'module'});
      worker.onmessage=({data})=>{
        if(data.revision!==revision)return;
        queued=null;
        install(data.mesh);
      };
      worker.onerror=event=>{
        event.preventDefault();
        worker.terminate();
        worker=null;
        if(queued)install(townMesh(queued));
        queued=null;
      };
    } catch {worker=null;}
  }
  return (state,visible,flight)=>{
    enabled=visible&&!state.map&&!state.dungeon;
    if(mesh)mesh.visible=enabled;
    if(!enabled)return;
    material.uniforms.centre.value.set(state.x,state.y);
    material.uniforms.airborne.value=flight?1:0;
    if(mesh)mesh.renderOrder=flight?.5:-2;
    const distance=x==null?Infinity:Math.max(Math.abs(x-state.x),Math.abs(y-state.y));
    if(distance<16&&bridges===survey.version)return;
    bridges=survey.version;
    if(distance>32)install(null);
    x=state.x;y=state.y;
    const fixtures=survey.landscape(x,y);
    revision++;
    if(!worker)return install(townMesh(fixtures));
    queued=fixtures;
    worker.postMessage({revision,fixtures});
  };
}
