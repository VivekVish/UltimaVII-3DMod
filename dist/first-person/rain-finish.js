import {Vector3} from 'three';
import {coverShader,coverUniforms} from './rain-cover.js';

// One uniform for all the static batches. Use the same roof survey as the
// drops and pavement. Sample just off the face so the two sides of a wall
// can be dry inside and wet on the street.
export const surfaceWeather={value:new Vector3()};
export function rainFinish(material,porosity=1){
  const retention={value:porosity};
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,coverUniforms,{surfaceWeather,retention});
    shader.fragmentShader=coverShader+`
      uniform vec3 surfaceWeather;
      uniform float retention;
    `+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      if(surfaceWeather.x>.001){
        vec3 n=nonPerturbedNormal*mat3(viewMatrix);
        vec3 p=cameraPosition-vViewPosition*mat3(viewMatrix);
        float roof=roofHeight(p.xz+.26*n.xz);
        float exposed=roof<.01?1.:smoothstep(roof-.47,roof-.06,p.y);
        float up=smoothstep(-.12,.84,n.y);
        float wind=clamp(dot(n.xz,vec2(-.93,-.36)),0.,1.);
        float soak=surfaceWeather.x*exposed*smoothstep(-.52,-.08,n.y);
        soak*=mix(.52+.32*wind,1.,up);

        // Long uneven paths follow gravity across adjacent mesh batches.
        // Texture relief breaks up the film in the joints between stones.
        float across=dot(p.xz,vec2(.92,1.07));
        float path=across*27.+sin(across*8.2)+.16*sin(p.y*5.3+across);
        float channel=smoothstep(.58,.99,sin(path)+.29*sin(2.87*path));
        float water=surfaceWeather.y*(1.-up)*(1.-smoothstep(4.,13.,length(vViewPosition)));
        float flow=.61+.39*sin(p.y*6.7+surfaceWeather.z*2.4+sin(across*11.)*4.);
        float trail=water*flow*channel;
        float ridge=1.;
        #ifdef USE_ROUGHNESSMAP
          ridge=smoothstep(.43,.95,texelRoughness.r);
        #endif
        float film=clamp(soak*retention*(.73+.27*ridge+.76*trail),0.,1.);
        diffuseColor.rgb*=1.-vec3(.44,.42,.38)*soak*(.92+.42*trail);
        roughnessFactor=mix(roughnessFactor,.19+.12*(1.-ridge),film);
        normal=normalize(mix(normal,nonPerturbedNormal,.23*film*film));
      }
    `);
  };
}
