import * as T from 'three';
import {waterReflections,waterUniforms,reflectionEnabled} from './water.js';
import {paneShader} from './interior-light.js';
import {footShadows,sceneDepth} from './footlights.js';
import {shadowView} from './shadow-view.js';
import {coverUniforms,coverShader} from './rain-cover.js';

// The main color buffer stays linear until the display pass. Its resolved
// depth drives both short-range contact shadows and conversation focus.
export function optics(renderer,scene,camera,compact) {
  if(compact)return ()=>renderer.render(scene,camera);
  const pixels=new T.Vector2();
  const sun=scene.getObjectByName('Sun');
  const shadows=shadowView(sun,camera);
  const rt=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:4,
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)});
  const sky=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType});
  const highlights=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false,
    generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  const camera2=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const pass=new T.Scene(),bright=new T.Scene();
  const quad=new T.PlaneGeometry(2,2);
  const vertexShader=`
    varying vec2 coord;
    void main(){ coord=uv;gl_Position=vec4(position.xy,0.,1.); }
  `;
  const uniforms={
    ...waterUniforms,reflectionEnabled,
    ...scene.userData.interiorLight,
    ...scene.userData.cloudLight,...coverUniforms,
    beauty:{value:rt.texture},depthMap:{value:rt.depthTexture},
    highlights:{value:highlights.texture},
    backdrop:{value:sky.texture},edge:{value:0},landVisibility:{value:1},blasting:{value:false},
    flight:{value:new T.Vector3()},world:{value:camera.matrixWorld},
    res:{value:pixels},focus:{value:0},aperture:{value:0},lens:{value:new T.Vector2()},
    sunDepth:{value:null},viewToLight:{value:new T.Matrix4()},
    sunlight:{value:new T.Color()},towardsSun:{value:new T.Vector3()},
    near:{value:camera.near},far:{value:camera.far},orthoView:{value:false}
  };
  // Average sixteen adjacent HDR pixels before creating the glow pyramid.
  // Filtering preserves the hue of a bright flame and avoids the stipple
  // from random samples around a small, intensely luminous source.
  bright.add(new T.Mesh(quad,new T.ShaderMaterial({
    uniforms,depthWrite:false,depthTest:false,vertexShader,
    fragmentShader:`
      varying vec2 coord;
      uniform sampler2D beauty;
      uniform vec2 res;
      vec3 light(vec2 delta) {
        vec3 color=texture2D(beauty,coord+delta/res).rgb;
        float peak=max(max(color.r,color.g),color.b);
        float shine=smoothstep(.58,1.24,peak)*max(peak-.58,0.);
        return color*(min(shine,5.)/max(.001,peak));
      }
      void main(){
        vec3 sum=light(vec2(-1.,-1.))+light(vec2(1.,-1.))+light(vec2(-1.,1.))+light(vec2(1.,1.));
        gl_FragColor=vec4(.25*sum,1.);
      }`
  })));
  const material=new T.ShaderMaterial({uniforms,depthWrite:false,depthTest:false,vertexShader,
    fragmentShader:`
      varying vec2 coord;
      uniform sampler2D beauty,backdrop,highlights;
      uniform sampler2D sunDepth;
      uniform mat4 viewToLight,world;
      uniform vec3 sunlight,towardsSun,flight;
      #include <packing>
      uniform vec2 res;
      uniform float focus,aperture,edge,landVisibility,reflectionEnabled;
      uniform bool blasting;

      ${sceneDepth}
      vec3 rayStart(vec3 p){return orthoView?vec3(p.xy,0.):vec3(0.);}
      ${waterReflections}
      ${paneShader}
      ${coverShader}
      uniform sampler2D cloudBank;
      uniform vec4 cloudBase;
      // Project a mip-filtered penumbra onto the lit side of exposed
      // surfaces. Do this before bloom so a lamp keeps its brightness.
      vec3 sunlightThroughCloud(vec3 p,vec3 n){
        if(cloudBase.w<=.01||-p.z>62.)return vec3(1.);
        vec3 hit=world[3].xyz+mat3(world)*p;
        if(roofHeight(hit.xz)>hit.y+.04)return vec3(1.);
        vec2 uv=(hit.xz-vec2(1079.,2214.))*.001+cloudBase.xy;
        float mass=dot(textureLod(cloudBank,uv,1.8)-.5,vec4(.83,.19,.30,.12))+cloudBase.z;
        float cloud=smoothstep(-.069,.139,mass)*cloudBase.w;
        float lit=smoothstep(-.19,.5,dot(n,towardsSun))*(1.-smoothstep(31.,62.,-p.z));
        return vec3(1.)-vec3(.275,.226,.153)*cloud*lit;
      }
      // March from the eye to the first surface through the sun's shadow
      // volume. Tree canopies and roof beams cut shafts into the mist.
      vec3 scatter(vec3 p,float jitter) {
        if(sunlight.g<=0.)return vec3(0.);
        vec3 origin=rayStart(p);
        vec3 ray=normalize(p-origin);
        float reach=min(length(p-origin),18.);
        vec3 stepLight=(viewToLight*vec4(ray*(reach/16.),0.)).xyz;
        vec3 point=(viewToLight*vec4(origin,1.)).xyz+stepLight*jitter;
        float open=0.;
        for(int i=0;i<16;i++) {
          float depth=unpackRGBAToDepth(textureLod(sunDepth,point.xy,0.));
          open+=step(point.z-.0004,depth);
          point+=stepLight;
        }
        float forward=max(0.,dot(ray,towardsSun));
        float density=.00049+.0052*pow(forward,8.);
        return sunlight*(open/16.)*reach*density;
      }
      // Choose the nearer tangent at a silhouette instead of using the
      // wall behind an actor to reconstruct the normal of their sleeve.
      vec3 tangentAt(vec3 p,vec2 stepUV){
        vec3 a=p-pos(coord-stepUV),b=pos(coord+stepUV)-p;
        return abs(a.z)<abs(b.z)?a:b;
      }
      vec3 normalAt(vec3 p){
        vec3 x=tangentAt(p,vec2(1./res.x,0.));
        vec3 y=tangentAt(p,vec2(0.,1./res.y));
        return normalize(cross(x,y)+vec3(0.,0.,1e-9));
      }
      // Take the highest local horizon in six directions. Quadratic spacing
      // gives floor seams and small objects fine samples while still reaching
      // under a bench. Quantize rays to the sampled depth texel's actual centre.
      float contact(vec3 p,vec3 normal,vec2 seed,float random){
        if(-p.z>(orthoView?far*.999:23.))return 1.;
        float radius=clamp(.36/((orthoView?1.:-p.z)*lens.y),.009,.125)*res.y;
        float occlusion=0.;
        vec2 v=seed;
        for(int k=0;k<6;k++){
          float horizon=0.;
          float shift=.17+.17*fract(random*31.+float(k)*.618);
          for(int j=0;j<4;j++){
            float f=float(j)*.25+shift-.11;
            vec2 uv=coord+round(v*(1.+radius*f*f))/res;
            vec3 ray=pos(uv)-p;
            float r2=dot(ray,ray);
            float above=dot(normal,ray)*inversesqrt(max(.000001,r2))-.095;
            horizon=max(horizon,above*max(0.,1.-r2*1.23));
          }
          occlusion+=horizon;
          v=mat2(.5,.8660254,-.8660254,.5)*v;
        }
        // The cutoff crosses the water in the elevated ship view. Fade
        // out before it so it doesn't draw a line across the sea.
        return mix(max(1.-occlusion*.179,.32),1.,orthoView?0.:smoothstep(17.,23.,-p.z));
      }
      vec3 halo(float level){
        vec2 d=vec2(2.*exp2(level))/res;
        return .25*(textureLod(highlights,coord+d,level).rgb+
                    textureLod(highlights,coord-d,level).rgb+
                    textureLod(highlights,coord+vec2(d.x,-d.y),level).rgb+
                    textureLod(highlights,coord+vec2(-d.x,d.y),level).rgb);
      }
      void main(){
        vec4 surface=texture2D(beauty,coord);
        // The Black Gate writes -2 in the HDR mask, below the water
        // range. Exclude its black face from bloom, haze and dithering.
        // Preserve real foreground objects and the active energy barrier.
        if(surface.a<-1.99 && dot(surface.rgb,surface.rgb)==0.){
          gl_FragColor=vec4(0.,0.,0.,1.);
          return;
        }
        vec3 original=surface.rgb;
        vec3 center=pos(coord);
        if(surface.a<-.04&&-center.z<36.&&reflectionEnabled>0.){
          original=reflectWater(original,center,-surface.a*reflectionEnabled*(1.-smoothstep(17.,36.,-center.z)));
        }
        float pool=poolAmount(surface.a);
        if(wetness>.001&&pool>0.&&-center.z<18.&&abs((world*vec4(center,1.)).y)<.06){
          original=reflectPool(original,center,pool*(1.-smoothstep(10.,18.,-center.z)));
        }
        // A fogged roof still occludes the mountain behind it. Fade the
        // loaded geometry to the matching skyline, leaving clear sky and
        // particles drawn against it alone.
        float fade=0.;
        // A wave covering one of four samples leaves sky depth but
        // still contributes its reflection mask to the resolved colour.
        if(edge>0.&&(-center.z<far*.98||surface.a<.99)){
          vec3 offset=mat3(world)*center;
          // Keep the handoff centred on the rendered feet or flying
          // carpet even as the shoulder camera orbits the player.
          vec2 delta=abs(offset.xz+flight.xy);
          float range=max(delta.x,delta.y);
          // Grass meets the foothills gradually. Keep rooflines legible
          // longer, up to the outer strip of the square terrain cache.
          float height=world[3].y+offset.y;
          float lead=mix(12.,6.,smoothstep(.05,1.2,height));
          fade=landVisibility*smoothstep(edge-mix(lead,11.,flight.z),edge+1.,range);
          // The depth can belong to far terrain behind a foreground
          // explosion. Fade only what is still visible through the plume.
          if(blasting)fade*=1.-smoothstep(1.,1.06,surface.a);
          if(fade>0.)original=mix(original,texture2D(backdrop,coord).rgb,fade);
        }
        vec3 n=normalAt(center);
        float random=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        vec2 v=vec2(cos(random*6.2832),sin(random*6.2832));
        float ao=contact(center,n,v,random);
        float d=-center.z;
        // Keep the whole face sharp, from the tip of the nose to the ears.
        float circle=aperture*min(1.,max(0.,abs(d-focus)-.16)/max(.2,d)*1.55)*res.y*.009;
        vec3 color=original;
        float spread=max(0.,log2(res.y/720.));
        vec3 glow=.047*halo(spread)+.053*halo(spread+1.45)+.038*halo(spread+3.);
        float weight=1.;
        if(circle>.35){
          for(int i=0;i<16;i++) {
            v=mat2(-.73737,.67549,-.67549,-.73737)*v;
            float f=(float(i)+.5)/16.;
            vec2 radial=v/res;
            vec2 uv=coord+radial*circle*sqrt(f);
            float w=smoothstep(.0,.12,distanceAt(uv)/d);
            color+=textureLod(beauty,uv,0.).rgb*w;
            weight+=w;
          }
        }
        // The backdrop has its own lighting. A wave or roof hidden by
        // the handoff should not cast a moving shadow onto the skyline.
        vec3 shade=mix(sunlightThroughCloud(center,n),vec3(1.),fade);
        color=(color/weight)*ao*shade+glow+scatter(center,random);
        if(windowCount>0){
          vec3 origin=rayStart(center);
          color+=ao*throughGlass((world*vec4(origin,1.)).xyz,mat3(world)*(center-origin),mat3(world)*n,original);
        }
        if(porchCount>0&&d<28.)color+=ao*porchLight(world[3].xyz+mat3(world)*center,mat3(world)*n,original);
        // A mild filmic shoulder preserves bright lanterns and sky highlights.
        color=max(vec3(0.),color*1.03);
        color=color*(1.42*color+.24)/(color*(1.46*color+.67)+.142);
        float luma=dot(color,vec3(.2126,.7152,.0722));
        color=mix(vec3(luma),color,.945);
        color=mix(color*vec3(.93,.99,1.08),color*vec3(1.04,1.,.97),smoothstep(.025,.51,luma));
        color=pow(max(color,vec3(.0001)),vec3(1.055));
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb+=(random-.5)*.008;
      }
    `});
  pass.add(new T.Mesh(quad,material));
  const contacts=footShadows(pass,camera,uniforms);
  function draw(focus,dt,people,hero){
    renderer.getDrawingBufferSize(pixels);
    if(rt.width!==pixels.x||rt.height!==pixels.y)rt.setSize(pixels.x,pixels.y);
    // Half extents at unit depth for perspective, or at any depth for parallel rays.
    const projection=camera.projectionMatrix.elements;
    uniforms.lens.value.set(1/projection[0],1/projection[5]);
    uniforms.orthoView.value=!!camera.isOrthographicCamera;
    uniforms.near.value=camera.near;
    uniforms.far.value=camera.far;
    if(focus>0)uniforms.focus.value=focus;
    uniforms.aperture.value=T.MathUtils.damp(uniforms.aperture.value,focus>0?1:0,9,dt);
    const background=scene.userData.backdrop;
    uniforms.edge.value=0;
    uniforms.blasting.value=!!scene.userData.blasting;
    if(background?.visible){
      const scale=Math.min(1,1536/Math.max(pixels.x,pixels.y));
      sky.setSize(Math.ceil(scale*pixels.x),Math.ceil(scale*pixels.y));
      renderer.setRenderTarget(sky);
      renderer.render(background,camera);
      scene.background=sky.texture;
      uniforms.edge.value=background.userData.edge;
      uniforms.landVisibility.value=background.userData.visibility??1;
      if(background.userData.flight)uniforms.flight.value.copy(background.userData.flight);
    }
    renderer.setRenderTarget(rt);
    shadows.update(scene.userData.nearMirror);
    renderer.render(scene,camera);
    highlights.setSize(Math.ceil(pixels.x/4),Math.ceil(pixels.y/4));
    renderer.setRenderTarget(highlights);
    renderer.render(bright,camera2);
    uniforms.sunDepth.value=sun.shadow.map?.texture??null;
    uniforms.sunlight.value.copy(sun.color).multiplyScalar(sun.intensity*.29);
    uniforms.viewToLight.value.multiplyMatrices(sun.shadow.matrix,camera.matrixWorld);
    uniforms.towardsSun.value.subVectors(sun.position,sun.target.position).transformDirection(camera.matrixWorldInverse);
    contacts(people,hero);
    renderer.setRenderTarget(null);
    renderer.render(pass,camera2);
  }
  // A teleport can put a mirror directly in view without passing through
  // its approach zone. In that case refresh once before the reflection.
  draw.prepareMirrors=()=>{
    if(shadows.restore())renderer.shadowMap.needsUpdate=true;
  };
  // Compile for the same lighting and linear color buffer as the world
  // pass. Compiling for the output canvas would build a different shader.
  if(renderer.extensions.has('KHR_parallel_shader_compile')){
    async function prepare(group){
      const previous=renderer.getRenderTarget();
      renderer.setRenderTarget(rt);
      try{
        // Queue the off-camera variants before the first turn. There is
        // no need to hold up the scene that is already on screen.
        if(group===scene){renderer.compile(scene,camera);return;}
        return renderer.compileAsync(group,camera,scene);
      }finally{renderer.setRenderTarget(previous);}
    }
    // A failed precompile must not leave a layer or an actor invisible.
    // The next normal render can still initialize the material.
    draw.prepare=group=>prepare(group).catch(error=>{
      console.warn('Could not prepare scenery',error);
    });
  }
  return draw;
}
