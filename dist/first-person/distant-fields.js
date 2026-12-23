import * as T from 'three';
import {terrainKinds} from './cloth-geography.js';
import {waterUniforms} from './water.js';
import {mappedTree} from './trees-horizon.js';

// The same map as the cloth chart, with finer distinctions for the
// foreground of the skyline. RGB holds linear pigment at twice strength.
// A holds the shore, field or ridge height class, interpolated on the GPU.
const span=288,half=span/2;
const palette=[
  [4,19,32,0], [58,85,23,32], [223,156,76,32], [31,51,17,49],
  [70,64,57,72], [25,42,18,16], [98,79,62,32], [135,92,55,32]
];
function pigments(){
  const kind=terrainKinds(),bytes=new Uint8Array(kind.length*4);
  // The animated crests in the open sea occupy the anchor of a large
  // map object. A single dry sample there can look like an island.
  for(const id of [334,335,612,613,632,699,736,737,751,780,808,834,875,907,918,1012,1020,1022])
    kind[id]=0;
  for(let i=0;i<kind.length;i++)bytes.set(palette[kind[i]],4*i);
  const put=(ids,tint)=>{for(const id of ids)bytes.set(tint,4*id);};
  put([24],[104,101,97,32]); // cobblestones
  put([17,150],[77,48,29,32]);
  put([149],[81,66,31,32]);
  put([314,331],palette[1]); // weeds and loose stones
  put([12,48],[68,63,54,255]); // void under mountain roofs
  put([180,182,183,195,196,197,395,396,931,969,983],[79,70,61,191]);
  for(let id=85;id<=109;id++)bytes.set([86,53,27,32],id*4);
  put([423],[153,121,30,75]);
  put([302],[99,78,19,62]);
  for(let id=0;id<kind.length;id++)if(mappedTree(id))bytes.set([11,21,9,55],id*4);
  return new Uint32Array(bytes.buffer);
}
const colours=pigments();

// Shape 4 can be unpainted grass or the centre of two cart ruts.
// Use the same five-tile limit as the near roadbed, including diagonals.
const axes=[1,span,span-1,span+1];
function betweenRuts(shapes,i){
  for(const d of axes){
    let a=1,b=1;
    while(a<=4&&shapes[i-a*d]!==23&&shapes[i-a*d]!==25)a++;
    while(b<=4&&shapes[i+b*d]!==23&&shapes[i+b*d]!==25)b++;
    if(a+b<=5)return true;
  }
  return false;
}

function survey(read,centre,shapes,words){
  let i=0;
  for(let z=centre.y-half;z<centre.y+half;z++){
    const y=(z+3072)%3072;
    for(let x=centre.x-half;x<centre.x+half;x++)
      shapes[i++]=read((x+3072)%3072,y);
  }
  for(let i=0;i<shapes.length;i++){
    let id=shapes[i];
    if(id===4&&betweenRuts(shapes,i))id=23;
    words[i]=colours[id];
  }
}

function landscape(params){
  const surveyMap=new T.DataTexture(new Uint8Array(span*span*4),span,span);
  surveyMap.magFilter=T.LinearFilter;
  surveyMap.minFilter=T.LinearMipmapLinearFilter;
  surveyMap.generateMipmaps=true;
  const {clock,spectrum}=waterUniforms;
  const material=new T.ShaderMaterial({
    uniforms:{...params,spectrum,clock,surveyMap:{value:surveyMap},centre:{value:new T.Vector2()}},
    transparent:true,depthWrite:true,
    vertexShader:`
      uniform vec2 centre;
      uniform sampler2D surveyMap,noiseTex;
      uniform vec3 sun;
      varying vec3 point;
      varying vec2 grid;
      varying float lit;
      const float texel=1./${span}.;
      void main(){
        // Three intervals per four tiles. A shift of the 16-tile survey
        // grid preserves the exact same faces in the overlap.
        grid=vec2(uv.x,1.-uv.y);
        vec2 p=vec2(position.x,-position.y)+centre-.5;
        vec2 delta=p-cameraPosition.xz;
        float range=length(delta);
        float local=textureLod(surveyMap,grid,1.).a;
        float region=textureLod(surveyMap,grid,2.).a;
        float cliff=smoothstep(.28,.91,.63*local+.37*region);
        float land=smoothstep(.02,.11,local);
        vec2 large=vec2(texture2D(noiseTex,p*.00061).r,texture2D(noiseTex,p.yx*.0014).r);
        vec2 fine=vec2(texture2D(noiseTex,p*.0047).r,texture2D(noiseTex,p.yx*.012).r);
        float height=cliff*(4.2+4.4*large.x+3.9*large.y+1.5*fine.y);
        height+=max(0.,local-.13)*land*(.58+1.73*large.y);
        height*=smoothstep(28.,42.,range);
        p+=(fine-.5)*cliff*1.21;
        point=vec3(p.x,height,p.y);
        // Cast a coarse ridge shadow onto the lower slopes and shore.
        vec2 rayUV=sun.xz*texel;
        float a=textureLod(surveyMap,grid+rayUV*4.,1.).a;
        float b=textureLod(surveyMap,grid+rayUV*11.,2.).a;
        float shade=max(13.*a-4.*sun.y,12.*b-11.*sun.y);
        lit=1.-smoothstep(.78,4.,shade-height);
        // Match the woodland and rooftop projection so ridges can occlude
        // a town correctly without touching the live scene's depth buffer.
        vec3 ray=point-cameraPosition;
        float depth=.14+35./max(1.,length(ray.xz));
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+ray*depth,1.);
      }`,
    fragmentShader:`
      uniform sampler2D surveyMap,spectrum,noiseTex,cloudTex;
      uniform vec3 sun,haze;
      uniform float clock,day,overcast,horizonFog,arid;
      varying vec3 point;
      varying vec2 grid;
      varying float lit;
      vec3 water(vec3 ray,float depth,float light,float lod){
        // Follow the live sea's two long swells at the same phase.
        vec2 uv=point.xz*vec2(1.,-1.);
        mat2 turn=mat2(.76,.65,-.65,.76);
        vec3 a=textureLod(spectrum,uv*.042+clock*vec2(.013,-.065),2.1+lod).rgb;
        vec3 b=textureLod(spectrum,turn*uv*.076+clock*vec2(-.018,.081),2.6+lod).rgb;
        vec2 wave=(a.rg-.5)*vec2(.18,.385)+transpose(turn)*(b.rg-.5)*.21;
        vec3 n=normalize(vec3(wave.x,1.,-wave.y));
        float crest=a.b*.61+b.b*.39;
        float glint=pow(max(0.,dot(reflect(ray,n),sun)),110.);
        float shelf=1.-smoothstep(.42,.98,depth);
        vec3 bed=mix(vec3(.005,.023,.048),vec3(.026,.142,.13),shelf);
        vec3 surface=bed*(.53+crest)+vec3(.099,.165,.226)*(.46+.63*light+1.4*wave.y);
        return surface+vec3(1.,.83,.52)*glint*light*1.7+vec3(.46,.51,.56)*shelf*crest;
      }
      void main(){
        vec3 ray=point-cameraPosition;
        float distanceXZ=length(ray.xz);
        if(distanceXZ<23.||distanceXZ>126.)discard;
        vec2 ledge=point.xz+vec2(.61,-.78)*point.y;
        vec3 grains=texture2D(spectrum,ledge*.17).rgb-.5;
        float roll=texture2D(noiseTex,ledge*.00046).r;
        float rough=texture2D(noiseTex,ledge*.0021).r;
        vec2 drift=(vec2(rough,roll)-.5)*.84+grains.rg*.35;
        // Grazing pixels can cover several tiles in depth and still be
        // narrower than a wheel track. Limit isotropic blur across the road.
        float lod=clamp(log2(max(.1,length(fwidth(point.xz))))-.9,0.,1.72);
        vec4 ground=textureLod(surveyMap,grid+drift/${span}.,lod);
        float cliff=smoothstep(.21,1.26,point.y);
        vec3 n=normalize(cross(dFdx(point),dFdy(point)));
        // The sky noise texture also holds independent cellular and
        // fractal channels. Project them from three different directions
        // to avoid stretched streaks on cliffs that drop into the sea.
        vec4 veins=texture2D(cloudTex,(point.xy+point.z*vec2(.24,-.57))*.029);
        vec4 chips=texture2D(cloudTex,(point.zy+point.x*vec2(.38,.21))*.094+.016*veins.ba);
        vec4 grit=texture2D(cloudTex,(point.xz+point.y*vec2(.41,.67))*.23+.01*chips.ab);
        vec3 relief=vec3(veins.b+chips.a,veins.a+grit.b,chips.b+grit.a)-1.;
        float cut=smoothstep(.28,.79,.25*veins.g+.36*chips.a+.16*grit.g+.32*veins.b);
        vec3 granite=mix(vec3(.084,.071,.056),vec3(.25,.23,.19),cut);
        granite*=mix(vec3(1.),vec3(1.56,1.07,.72),arid);
        n=normalize(n+mix(grains*.22,relief*.84,cliff));
        vec3 face=mix(ground.rgb*.5,granite,cliff);
        face*=.57+.37*roll+.36*rough+.23*cut;
        vec4 clouds=textureLod(cloudTex,(point.xz-vec2(1079.,2214.))*.001+
          .141*sun.xz*inversesqrt(sun.y*sun.y+.027)-clock*vec2(.00086,.00033),1.8);
        float bank=dot(clouds-.5,vec4(.83,.19,.30,.12))+.355*overcast-.052;
        float direct=lit*(1.-.77*overcast)*(1.-.31*smoothstep(-.069,.139,bank));
        vec3 light=vec3(.3,.39,.51)*(.72+.4*n.y)+vec3(1.,.86,.65)*direct*max(0.,dot(sun,n));
        float wet=(1.-smoothstep(.033,.093,ground.a+.012*grains.r))*
          (1.-smoothstep(.02,.3,point.y));
        vec3 tint=mix(face*light,water(normalize(ray),wet,direct,lod),wet);
        float ambient=.068+.932*day;
        vec3 air=mix(haze,vec3(.23,.33,.42)*ambient,.38);
        float range=distanceXZ+7.*(roll-.5)-.62*point.y;
        float mist=.19+.56*smoothstep(33.,124.,range);
        float fade=smoothstep(24.,34.,distanceXZ)*(1.-smoothstep(93.,126.,distanceXZ));
        float clear=1.-max(horizonFog,.82*overcast);
        gl_FragColor=vec4(mix(tint*ambient,air,mist),fade*clear);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(new T.PlaneGeometry(span,span,216,216),material);
  mesh.frustumCulled=false;
  mesh.name='Distant fields';
  mesh.renderOrder=-3;
  return mesh;
}

export function distantFields(background,uniforms,readTerrain){
  let mesh,shapes,words;
  return (state,enabled)=>{
    if(!enabled||!readTerrain||!background.isScene||state.map||state.dungeon){
      if(mesh)mesh.visible=false;
      return;
    }
    // Replace the short brush curtain in front of the skyline. Otherwise
    // it cuts across open streets and castle walls at a fixed distance.
    if(uniforms.horizonFields)uniforms.horizonFields.value=0;
    if(!mesh){
      mesh=landscape(uniforms);
      background.add(mesh);
      shapes=new Uint16Array(span*span);
      words=new Uint32Array(mesh.material.uniforms.surveyMap.value.image.data.buffer);
    }
    mesh.visible=true;
    const {centre,surveyMap}=mesh.material.uniforms;
    // Delay recentering by three tiles so pacing across a chunk boundary
    // doesn't upload a new map with every step.
    if(surveyMap.value.version&&Math.abs(centre.value.x-state.x)<11&&Math.abs(centre.value.y-state.y)<11)return;
    centre.value.set(Math.round(state.x/16)*16,Math.round(state.y/16)*16);
    survey(readTerrain,centre.value,shapes,words);
    surveyMap.value.needsUpdate=true;
  };
}
