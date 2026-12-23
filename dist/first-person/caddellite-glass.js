import * as T from './lib/three.module.min.js'

// The ore has two very different faces. The stone crust takes ordinary
// scene light. Fresh cleavages reveal translucent cobalt layers, streaks
// of silver, and a little blue light under the broken edges at night.
// Use the same world units in the item viewer and on the crater floor.
let glass
export function caddelliteGlass(){
  if(glass)return glass
  glass=new T.MeshStandardMaterial({vertexColors:true,metalness:.32,roughness:.27})
  glass.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 cleft;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ncleft=position;')
    shader.fragmentShader=`
      varying vec3 cleft;
      float mottling(vec3 p){
        vec3 q=fract(p*vec3(.1031,.103,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float strata(vec3 p){
        vec3 f=fract(p),a=f*f*(3.-2.*f),o=floor(p);
        return mix(mix(mix(mottling(o),mottling(o+vec3(1,0,0)),a.x),
          mix(mottling(o+vec3(0,1,0)),mottling(o+vec3(1,1,0)),a.x),a.y),
          mix(mix(mottling(o+vec3(0,0,1)),mottling(o+vec3(1,0,1)),a.x),
          mix(mottling(o+vec3(0,1,1)),mottling(o+vec3(1,1,1)),a.x),a.y),a.z);
      }
    `+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        float coarse=strata(cleft*18.);
        float grain=strata(cleft*132.);
        float fine=1.-smoothstep(.0015,.009,length(fwidth(cleft)));
        float seam=dot(cleft,vec3(13.,21.,-7.))+.6*coarse+.085*grain;
        float line=abs(fract(seam)-.5);
        float silver=(1.-smoothstep(.005,.027+fwidth(seam),line))*fine;
        vec3 pigment=diffuseColor.rgb;
        diffuseColor.rgb*=.46+.45*coarse+.41*grain;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.88,1.),.68*silver);
      `)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+.15*(.53-grain)-.15*silver,.12,.53);
      `)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        vec3 eye=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
        vec3 ray=reflect(-eye,normal);
        float fresnel=pow(1.-clamp(dot(eye,normal),0.,1.),3.);
        float glint=pow(max(dot(ray,normalize(vec3(-.38,.81,.45))),0.),61.);
        float rim=pow(max(dot(ray,normalize(vec3(.54,-.27,-.79))),0.),22.);
        float bright=.3+.5*coarse+.75*grain;
        totalEmissiveRadiance+=bright*pigment*vec3(.28,.43,.66);
        totalEmissiveRadiance+=vec3(.10,.36,.85)*(.49*fresnel+.66*rim+.14*silver);
        totalEmissiveRadiance+=vec3(.84,.96,1.)*glint*(.35+grain);
      `)
  }
  return glass
}
