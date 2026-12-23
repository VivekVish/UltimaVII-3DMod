import * as T from './lib/three.module.min.js'

// A small convex or concave piece of coloured crown glass. Both lenses
// share one draw. The frame and radial coordinates survive merging into
// the room and are also available in the orthographic inventory camera.
let surface
export function lensMaterial(){
  return surface??=new T.ShaderMaterial({
    vertexColors:true,transparent:true,depthWrite:false,fog:true,
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),opacity:{value:1}},
    vertexShader:`
      #include <fog_pars_vertex>
      varying vec3 glass,eye,axis;
      void main(){
        vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        glass=color;
        axis=normalMatrix*normal;
        eye=isOrthographic?vec3(0.,0.,1.):-mvPosition.xyz;
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      #include <fog_pars_fragment>
      varying vec3 glass,eye,axis;
      uniform float opacity;
      float square(float s){return s*s;}
      float band(float h,float w){return exp(-square(h/w));}
      void main(){
        vec3 N=normalize(axis),V=normalize(eye);
        vec3 R=reflect(-V,N);
        vec2 q=glass.xy;
        float r=length(q),f=glass.z;
        float facing=clamp(dot(N,V),0.,1.);
        float fresnel=pow(1.-facing,3.);
        float thin=mix(1.-r*r,r*r,f);
        vec3 body=mix(vec3(.005,.019,.63),vec3(.35,.003,.42),f);
        vec3 pale=mix(vec3(.31,.6,1.),vec3(.99,.32,.87),f);
        vec3 deep=mix(vec3(.001,.002,.052),vec3(.054,.001,.07),f);
        // Colour accumulates towards the thick portion of each lens.
        vec3 pigment=mix(deep,body,.14+.68*thin);
        float y=mix(-q.y,q.y,f);
        vec2 focus=vec2(q.x+.18,y-.38)+.32*V.xy;
        float pool=exp(-6.72*dot(focus,focus));
        pigment+=pale*(.49*pool+.1*thin*thin);
        vec3 light=vec3(.86,.92,1.);
        float bevel=band(r-.944,.028);
        pigment=mix(pigment,deep,smoothstep(.78,1.,r)*.76);
        pigment+=pale*(.26*bevel+.26*fresnel);
        // High casement, lower warm bounce and a second image at the
        // rear surface. The two glints slide apart as the glass turns.
        vec3 L=normalize(vec3(-.39,.62,.74));
        vec3 H=normalize(L+V);
        float spec=max(0.,dot(N,H));
        float glint=pow(spec,137.)*.48+pow(spec,1740.)*2.;
        vec2 strip=vec2(R.x*.76+R.y*.65,R.y*.76-R.x*.65);
        float windowLight=band(strip.x+.23,.118)*smoothstep(.16,.63,strip.y);
        float ghost=band(strip.x+.49,.029)*smoothstep(.43,.69,strip.y);
        pigment+=light*(glint+.39*windowLight+.24*ghost);
        vec2 reflected=vec2(q.x,y)+.23*R.xy;
        float streak=reflected.y-.69+.5*square(reflected.x-.2);
        float falloff=band(reflected.x+.34,.39);
        pigment+=light*(.57*band(streak,.041)+.17*band(streak+.082,.017))*falloff;
        pigment+=light*.87*exp(-112.*dot(focus,focus));
        pigment+=vec3(.93,.48,.18)*band(R.y+.43,.13)*smoothstep(.5,.97,r)*.46;
        float arc=band(r-.855,.013)*smoothstep(.04,.73,q.x*.8-y*.6);
        pigment+=pale*(.59*arc);
        float alpha=clamp(.83-.19*thin+.12*glint+.14*bevel+.11*fresnel,0.,1.);
        gl_FragColor=vec4(pigment,alpha*opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  })
}
