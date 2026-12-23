import {MeshStandardMaterial} from './lib/three.module.min.js'

let shell,grains,metal

// Very fine wear on the raised work. A broad warm reflection and a
// narrower cold one pick out the turned edges even in a dark shop.
export function hourCase(){
  if(metal)return metal
  metal=new MeshStandardMaterial({vertexColors:true,roughness:.31,metalness:.38})
  metal.onBeforeCompile=shader=>{
    const coords='varying vec3 brassPoint;\n'
    shader.vertexShader=coords+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      brassPoint=position;
    `)
    shader.fragmentShader=coords+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 q=fract(floor(brassPoint*372.)*vec3(.1031,.113,.0973));
      q+=dot(q,q.yzx+33.33);
      float grain=fract((q.x+q.y)*q.z)-.5;
      float wear=grain*(1.-smoothstep(.001,.006,length(fwidth(brassPoint))));
      vec3 eye=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
      vec3 ray=reflect(-eye,normal);
      float stripe=ray.x-.16*ray.y+.045*wear;
      float sky=(1.-smoothstep(.04,.17,abs(stripe+.63)))*smoothstep(-.51,.0,ray.z);
      float warm=1.-smoothstep(.0,.14,abs(ray.y+.08*ray.x+.5));
      float rim=1.-smoothstep(.0,.085,abs(ray.x+.13*ray.y-.82));
      vec3 metal=mix(vec3(.1),diffuseColor.rgb,.74);
      vec3 glint=vec3(1.,.72,.44)*warm*.61+vec3(.73,.88,1.)*(.94*sky+.66*rim);
      float light=isOrthographic?1.:clamp(.26+1.4*length(outgoingLight),.26,1.);
      outgoingLight+=diffuseColor.rgb*.07+light*metal*glint;
      outgoingLight*=1.+.33*wear;
      #include <opaque_fragment>
    `)
  }
  return metal
}

// A blown bulb has two highlights, one from each wall. Their separation
// widens at the shoulder as the glass turns. Leave its centre clear enough
// to read the level of the sand against both bright and dark backgrounds.
export function hourGlass(){
  if(shell)return shell
  shell=new MeshStandardMaterial({vertexColors:true,roughness:.17,transparent:true,
    depthWrite:false})
  shell.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eye=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
      vec3 ray=reflect(-eye,normal);
      float edge=pow(1.-clamp(dot(eye,normal),0.,1.),2.4);
      float soft=1.-smoothstep(.02,.41,abs(ray.x+.54*ray.y+.31));
      float sky=smoothstep(-.14,.61,ray.y);
      float stripe=ray.x-.18*ray.y;
      float key=1.-smoothstep(.04,.14,abs(stripe+.59));
      float echo=1.-smoothstep(.01,.044,abs(stripe+.42));
      float window=(key+.59*echo)*smoothstep(-.55,-.17,ray.y)
         *(1.-smoothstep(.61,.94,ray.y))*smoothstep(.06,.47,ray.z);
      float rim=1.-smoothstep(.035,.22,abs(ray.x+.17*ray.y-.91));
      float sheen=.64*window+.27*rim+.21*soft*sky;
      float glint=pow(max(dot(ray,normalize(vec3(.24,.64,.75))),0.),87.);
      vec3 wall=diffuseColor.rgb*(.16+.65*edge+.19*sky);
      vec3 bounce=vec3(.92,.45,.19)*smoothstep(.61,1.,-ray.y);
      float light=isOrthographic?1.:clamp(.34+length(outgoingLight),.34,1.);
      outgoingLight=.21*outgoingLight+light*(wall+.25*bounce+vec3(.88,.96,1.)*(sheen+glint));
      diffuseColor.a*=clamp(.104+.73*edge+sheen+.36*glint,.0,.94);
      #include <opaque_fragment>
    `)
  }
  return shell
}

// Treat the stream as many tumbling grains. The height coordinate comes
// from the unbatched bulb. Sample in three dimensions to avoid streaks on
// the flat surface. Square-root travel time gives an accelerating fall.
export function hourSand(){
  if(grains)return grains
  grains=new MeshStandardMaterial({vertexColors:true,roughness:.85})
  const phase={value:0}
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  grains.onBeforeRender=()=>{phase.value=reduced?.matches?0:performance.now()*.001%60}
  grains.onBeforeCompile=shader=>{
    shader.uniforms.hourPhase=phase
    const coords='varying vec2 bulb; varying vec3 sandPoint;\n'
    shader.vertexShader=coords+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      bulb=uv;
      sandPoint=position;
    `)
    shader.fragmentShader=coords+`
      uniform float hourPhase;
      float grit(vec3 point){
        vec3 q=fract(point*vec3(.1031,.113,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float h=bulb.y;
      float jet=smoothstep(-.112,-.1,h)*(1.-smoothstep(-.022,-.012,h));
      float flight=sqrt(max(.0,.01-h));
      // The inspection view refreshes at most every 65 ms. A faster
      // pattern appears to flow backwards in that view.
      float fall=hourPhase*3.-flight*7.;
      float stream=sin(fall*6.2831853)+.52*sin((fall+bulb.x)*12.56637);
      float visible=1.-smoothstep(.002,.009,length(fwidth(sandPoint)));
      float grain=grit(floor(sandPoint*523.));
      float strata=sin(h*256.+1.5*cos(bulb.x*18.8496));
      diffuseColor.rgb*=1.+visible*(.73*(grain-.5)+.052*strata);
      diffuseColor.rgb*=1.+jet*(.29+.38*stream);
      totalEmissiveRadiance+=vColor.rgb*(.055+.17*jet*(1.+.62*stream)+.21*visible*step(.95,grain));
    `)
  }
  return grains
}
