import {coverUniforms,coverShader} from './rain-cover.js';

// Additive lights can raise alpha a little above one. Keep a wide gap
// between that and the smallest reflection accepted by the HDR pass.
export const poolScale=128,poolCutoff=.035;

// Keep impacts in world coordinates. Vary the position on each new wave
// and leave enough space around the cell to finish the last ripple. Use
// the same slope for local specular lights and reflected scenery.
export const impactSlopes=`
  uniform vec3 fordSteps[3];
  vec2 dropSlope(vec2 point,float seconds){
    vec2 cell=floor(point);
    float phase=fract(52.982*fract(dot(cell,vec2(.06711,.00584))));
    float cycle=seconds+phase;
    float age=fract(cycle);
    vec3 h=fract(vec3(cell,floor(cycle))*vec3(.11369,.13787,.12813));
    h+=dot(h,h.yzx+19.19);
    vec2 seed=fract((h.xx+h.yz)*h.zy);
    vec2 offset=fract(point)-.5+.34*(seed-.5);
    float r=length(offset);
    float wave=r-.3*age;
    float crest=sin(wave*105.)*(1.-smoothstep(.014,.089,abs(wave)));
    return offset/max(.012,r)*crest*smoothstep(0.,.11,age)*(1.-age);
  }
  vec2 impactSlopes(vec2 p,float range){
    if(range>=11.)return vec2(0.);
    vec2 tilt=vec2(0.);
    if(rainfall>.001){
      tilt+=dropSlope(p*1.64,clock*1.43);
      tilt+=dropSlope(p.yx*2.33+.29,clock*1.91).yx*.61;
      tilt*=.061*rainfall*(1.-smoothstep(4.,11.,range));
    }
    // A step sends out a wider, slower set of rings than a drop.
    for(int i=0;i<3;i++){
      float age=clock-fordSteps[i].z;
      if(age<=0.||age>=.93)continue;
      vec2 offset=p-fordSteps[i].xy;
      float radius=length(offset);
      float wave=radius-.56*sqrt(age);
      float strength=(1.-smoothstep(.018,.139,abs(wave)))*(1.-age/.93);
      tilt+=offset/max(.016,radius)*sin(51.*wave)*strength*.059;
    }
    return tilt;
  }
`;

// The terrain and verge shaders have already sampled the paving relief,
// forest cover and road profile. Let water pool in low spots, leaving
// rough crowns above a much smoother film. Sand and turf drain quickly.
const materials={
  cobbles:{absorption:.39,height:'streetHeight',depth:2.18},
  floor:{absorption:.33,height:'.48+.6*(texelRoughness.r-.87)',depth:2.46},
  planks:{absorption:.36},
  grass:{absorption:.20},
  scrub:{absorption:.24},
  dirt:{absorption:.44,height:'.61-.32*grooveDepth',depth:1.74},
  rock:{absorption:.32,height:'.57+.49*(texelRoughness.r-.82)',depth:1.69},
  sand:{absorption:.31}
};

export function puddles(shader,kind,waves,{clock,rainfall,wetness,fordSteps}){
  const surface=materials[kind];
  if(!surface)return;
  const terrain=['grass','scrub','dirt','rock','sand'].includes(kind);
  const street=kind==='cobbles';
  const standing=!!surface.height;
  Object.assign(shader.uniforms,coverUniforms,{wetness,waves:{value:waves},clock,rainfall,fordSteps});
  // Occlusion and roughness come from R and G of the same ARM texture.
  // Share its sampler to fit the roof mask on 16-unit graphics adapters.
  shader.fragmentShader=coverShader+`
    uniform float wetness;
    ${terrain?'':'uniform float clock,rainfall;'}
    ${terrain||street?'':'uniform sampler2D waves;'}
  `+shader.fragmentShader.replace('#include <aomap_fragment>',`
    #define aoMap roughnessMap
    #include <aomap_fragment>
    #undef aoMap
  `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    vec2 groundPoint=vMapUv*span;
    float soak=0.,pool=0.;
    vec2 groundXZ=groundPoint*vec2(1.,-1.);
    if(wetness>.001&&roofHeight(groundXZ)<.01){
      soak=wetness${terrain?'*(1.-damp)':''};
      // Match the absorption of the adjoining turf on road shoulders.
      ${street?'soak*=1.-.48*smoothstep(.10,.52,mask.g);':''}
      ${kind==='dirt'?'soak*=.50+.50*smoothstep(.48,.86,texture2D(zoneMap,grid).a);':''}
      ${standing?`
        // Large basins cross tile boundaries. Smaller bands in the noise
        // break up the rims and leave islands around individual stones.
        ${!terrain&&!street?`
          float detail=texture2D(waves,groundPoint*.087).b;
          float grit=texture2D(waves,groundPoint*.51).b;`:''}
        // Fade towards a doorway on the exposed side of the eaves.
        vec2 local=fract(groundXZ+.5)-.5;
        vec2 edge=.5-abs(local);
        float rim=.06+.13*detail+.09*grit;
        if(edge.x<rim&&roofHeight(groundXZ+vec2(sign(local.x)*.3,0.))>.01)
          soak*=smoothstep(0.,rim,edge.x);
        if(edge.y<rim&&roofHeight(groundXZ+vec2(0.,sign(local.y)*.3))>.01)
          soak*=smoothstep(0.,rim,edge.y);
        float low=texture2D(waves,groundPoint*.039).b;
        float depression=.58*detail+.14*grit+.28*low;
        float level=.32+${surface.depth}*(depression-.51)-.44*(1.-soak);
        float depthHere=level-(${surface.height});
        pool=soak*smoothstep(-.066,.041,depthHere);
        ${street?'pool*=smoothstep(.54,.89,mask.r);':''}
        ${kind==='dirt'?'pool*=1.-.74*smoothstep(.2,.88,region.r); rutSlope*=1.-pool;':''}
      `:''}
      diffuseColor.rgb*=1.-${surface.absorption}*soak-.20*pool;
      roughnessFactor=mix(roughnessFactor,${standing?'.295':kind==='planks'?'.36':'.49'},soak);
      roughnessFactor=mix(roughnessFactor,.127,pool);
    }
  `);
  if(!standing)return;
  shader.fragmentShader=shader.fragmentShader.replace('void main()',impactSlopes+'\nvoid main()')
    .replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    float glint=0.;
    if(pool>.001){
      vec2 slope=impactSlopes(groundPoint,length(vViewPosition));
      glint=pool*clamp(length(slope)*1.35+dot(slope,vec2(1.66,-1.05)),-.026,.14);
      vec3 filmNormal=mat3(viewMatrix)*vec3(slope.x,1.,-slope.y);
      normal=normalize(mix(normal,filmNormal,.97*pool));
    }
  `).replace('#include <opaque_fragment>',`
    float mirror=0.;
    if(soak>.001){
      float facingWet=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      float grazing=pow(1.-facingWet,3.5);
      float glossWet=${street||kind==='floor'?'.18':'.05'}*soak+.8*pool;
      mirror=(.14+.61*grazing)*glossWet;
      // Light from the overcast sky survives offscreen and in direct
      // rendering mode. Keep highlights from the actual local lamps.
      #ifdef USE_FOG
        outgoingLight=mix(outgoingLight,fogColor*vec3(.61,.71,.84),mirror*.81);
        outgoingLight+=fogColor*glint;
      #endif
    }
    #include <opaque_fragment>
    // Positive HDR surplus keeps this mask separate from the negative
    // ocean mask. Resolving an edge with ordinary opaque alpha 1 simply
    // reduces the reflected amount instead of leaking surf into foliage.
    #ifndef DIRECT_TERRAIN
      if(mirror>.012)gl_FragColor.a=1.+mirror*${poolScale}.;
    #endif
  `);
}
