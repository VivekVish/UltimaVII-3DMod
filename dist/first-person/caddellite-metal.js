import * as T from './lib/three.module.min.js'

// Shared by the party, loose helmets and the item viewer. The smith has
// worked most of the blue mineral into steel, leaving the cleavages and
// silvery veins visible in the horns and a little light under the edges.
let surface
export function caddelliteMetal(){
  if(surface)return surface
  surface=new T.MeshStandardMaterial({vertexColors:true,metalness:.48,roughness:.35,side:T.DoubleSide})
  surface.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 plate; varying vec3 forged;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nplate=uv; forged=position;')
    shader.fragmentShader=`
      varying vec2 plate;
      varying vec3 forged;
      float scaleMark(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float hammer(vec2 p){
        vec2 q=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(scaleMark(q),scaleMark(q+vec2(1,0)),f.x),
          mix(scaleMark(q+vec2(0,1)),scaleMark(q+vec2(1,1)),f.x),f.y);
      }
      float score(float d,float width){
        float aa=max(.00001,fwidth(d)*.56);
        return (1.-smoothstep(width-aa,width+aa,abs(d)))*(1.-smoothstep(width,6.*width,aa));
      }
    `+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 p=forged.xy+forged.z*vec2(.73,-.69);
        float coarse=hammer(38.*p);
        float grain=hammer(243.*p);
        float fine=1.-smoothstep(.0007,.006,length(fwidth(forged)));
        float a=plate.x;
        float h=plate.y;
        float etch=0.,groove=0.,crystal=0.;
        if(a>=2.&&a<=3.){
          // Fine bright lines on both sides of each raised rib.
          float u=fract(a*8.+.5)-.5;
          float fade=1.-smoothstep(.139,.164,h);
          etch=fade*(.47*score(u,.018)+.35*score(abs(u)-.07,.008));
          groove=fade*score(abs(u)-.041,.017);
        }else if(a>=4.&&a<=5.){
          // Braided wire tucked between the rolled rims.
          float k=cos(a*75.398224)*.29;
          float d=abs(h-.5)-abs(k);
          etch=max(score(d,.043),.78*score(abs(h-.5)-.418,.022));
          groove=score(d,.096);
        }else if(a>=6.&&a<=7.){
          etch=.74*score(h-.116,.0011)+.54*score(h-.111,.00065);
          groove=score(h-.115,.003);
        }else if(a>=8.&&a<=9.){
          float u=abs(a-8.5);
          float d=u-.23+.108*cos(16.*h);
          float q=fract(d*12.)-.5;
          float plume=smoothstep(-.11,-.04,d)*(1.-smoothstep(.07,.128,d));
          float stem=abs(u-.207+.11*cos(16.*h));
          etch=.73*score(stem,.009)+.5*plume*score(q,.063);
          groove=.65*plume*score(q,.19);
        }else if(a>=10.&&a<=11.){
          crystal=smoothstep(.098,.128,h);
          float arc=fract(h*87.+.4*coarse+.08*grain)-.5;
          etch=.59*score(h-.068,.0014);
          groove=crystal*score(arc,.054)*.47;
        }else if(a>=12.){
          etch=score(abs(a-12.5)-.491,.015);
        }
        float strata=dot(forged,vec3(13.,21.,-7.))+.67*coarse+.08*grain;
        float ore=score(fract(strata)-.5,.016)*fine;
        float inlay=clamp(etch+ore*(.12+.49*crystal),0.,1.);
        vec3 pigment=diffuseColor.rgb;
        diffuseColor.rgb*=mix(.38+.53*coarse+.55*grain,.93,1.-fine*.92);
        diffuseColor.rgb*=1.-.72*groove;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.85,.95),inlay);
      `)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(.37+.13*groove+.17*(.5-grain)*fine-.15*inlay-.052*crystal,.16,.52);
      `)
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        metalnessFactor+=.14*inlay-.18*crystal;
      `)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        // Recover the local tangent directions from the projected surface.
        vec3 across=cross(normal,dFdy(vViewPosition)),along=cross(dFdx(vViewPosition),normal);
        float det=dot(across,-dFdx(vViewPosition));
        float relief=fine*(.00074*coarse+.00016*grain+.00019*(etch-groove));
        normal=normalize(normal-sign(det)*(dFdx(relief)*across+dFdy(relief)*along)/max(abs(det),1.e-10));
      `)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        vec3 eye=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
        vec3 ray=reflect(-eye,normal);
        float rim=pow(1.-clamp(dot(eye,normal),0.,1.),3.);
        float shine=pow(max(dot(ray,normalize(vec3(-.38,.81,.45))),0.),42.);
        float glint=pow(max(dot(ray,normalize(vec3(.56,-.27,-.79))),0.),19.);
        float sky=smoothstep(.06,.5,ray.y)*(1.-smoothstep(.54,1.,ray.y));
        totalEmissiveRadiance+=pigment*vec3(.08,.13,.27)*(.5+crystal);
        totalEmissiveRadiance+=vec3(.1,.31,.77)*(.2*rim+.26*glint+.064*inlay+.048*sky);
        totalEmissiveRadiance+=vec3(.72,.86,1.)*shine*(.19+grain*.38);
      `)
  }
  return surface
}
