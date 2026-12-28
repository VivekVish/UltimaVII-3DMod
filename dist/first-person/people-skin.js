import {Color,DataTexture,RepeatWrapping,LinearFilter,LinearMipmapLinearFilter,Vector4,ShaderChunk} from 'three';

// A shared, tileable detail map. The channels contain relief, variation in
// the underlying pigment, isolated melanin deposits and individual fibres.
// Mipmaps let both the small pits and the strands recede with distance.
let atlas;
export function surface(){
  if(atlas)return atlas;
  let seed=30233;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const n=512,mask=n-1,pixels=new Uint8ClampedArray(4*n*n);
  const offset=(x,y)=>4*((x&mask)+n*(y&mask));
  for(let i=0;i<pixels.length;i+=4){
    pixels[i]=144+51*(random()-.5);
    pixels[i+1]=128;
  }
  // Overlapping patches at a few different scales, with soft edges.
  for(let r=64;r>=4;r/=2){
    for(let k=0;k<n*n/(r*r);k++){
      const x=Math.floor(random()*n),y=Math.floor(random()*n),amount=68*(random()-.5);
      for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
        const weight=1-(i*i+j*j)/(r*r);
        if(weight>0)pixels[offset(x+i,y+j)+1]+=amount*weight*weight;
      }
    }
  }
  function spot(channel,count,base,spread){
    for(let k=0;k<count;k++){
      const x=random()*n,y=random()*n,r=base+spread*random()**2;
      const height=.42+.58*random(),rx=.68+.68*random(),bound=Math.ceil(r*1.5);
      for(let j=-bound;j<=bound;j++)for(let i=-bound;i<=bound;i++){
        const a=Math.floor(x)+i,b=Math.floor(y)+j;
        const d=((a-x)**2*rx+(b-y)**2/rx)/(r*r);
        if(d>=1)continue;
        const index=offset(a,b)+channel;
        const weight=(1-d)*(1-d)*height;
        if(channel===0)pixels[index]+=weight*(451*d-172);
        else pixels[index]=Math.max(pixels[index],253*weight);
      }
    }
  }
  spot(0,10800,1.4,2.9);
  spot(2,560,1.7,5.4);
  // Short tapered hairs with a fine point and a gradual bend. The
  // projection below follows the growth direction around each feature.
  for(let k=0;k<6100;k++){
    const x=random()*n,y=Math.floor(random()*n),l=12+random()*58;
    const tilt=.26*(random()-.5),curve=6*(random()-.5),shade=70+185*random();
    for(let j=0;j<l;j++){
      const t=j/l,a=x+j*tilt+curve*t*(1-t),column=Math.floor(a);
      const u=a-column,s=shade*(1-t*t);
      const i=offset(column,y+j)+3,h=offset(column+1,y+j)+3;
      pixels[i]=Math.max(pixels[i],s*(1-u));
      pixels[h]=Math.max(pixels[h],s*u);
    }
  }
  atlas=new DataTexture(new Uint8Array(pixels.buffer),n,n);
  atlas.wrapS=atlas.wrapT=RepeatWrapping;
  atlas.minFilter=LinearMipmapLinearFilter;
  atlas.magFilter=LinearFilter;
  atlas.generateMipmaps=true;
  atlas.needsUpdate=true;
  return atlas;
}

// Measured on each neutral head in eye-to-mouth units. Iris centre,
// upper and lower lid clearance, and diffuse iris colour in linear light.
const eyes={
  elder:   [.493, .064,.039,.05, .048,.102,.073],
  beard:   [.48,  .018,.048,.067,.068,.043,.027],
  waves:   [.514,-.016,.063,.079,.065,.098,.118],
  young:   [.518, .022,.055,.081,.087,.056,.035],
  cropped: [.476, .025,.05, .067,.049,.036,.029],
  villager:[.498, .012,.049,.069,.054,.107,.119],
  curls:   [.5,   .018,.053,.07, .046,.026,.019],
  pinned:  [.489, .013,.058,.075,.064,.032,.015],
  coils:   [.544, .042,.064,.086,.069,.036,.019],
  boxed:   [.462, .016,.052,.067,.065,.040,.028],
  bristle: [.506, .018,.035,.058,.064,.101,.117],
  stubble: [.519, .019,.047,.071,.042,.028,.020],
  temples: [.478, .017,.031,.048,.085,.124,.132],
  quiff:   [.497, .019,.051,.064,.050,.091,.107],
  swept:   [.508, .015,.066,.074,.055,.034,.021],
  bald:    [.506, .018,.041,.059,.046,.092,.091],
  straight:[.539, .016,.063,.085,.073,.052,.031],
  bob:     [.493, .012,.049,.076,.059,.041,.026],
  silver:  [.496, .013,.039,.064,.057,.091,.076],
  parted:  [.501, .018,.062,.084,.047,.027,.016]
};

// Linear iris pigments, mixed with the colour of the original eye. Keep
// some of its value so the limbal ring still reads on darker scans.
const irisTones=[
  [.116,.055,.024],[.054,.027,.015],[.176,.101,.038],[.107,.109,.044],
  [.061,.107,.078],[.051,.116,.153],[.108,.137,.145],[.083,.050,.031]
];

// Span relative to the mouth, turn at the ends, thickness and coverage
// below the lip (0 bare, 1 goatee). Full beards use their own meshes.
const whiskerCuts={
  moustache:[1.18, .057,.111,0],
  chevron:  [1.35, .114,.135,0],
  horseshoe:[1.26, .324,.122,0],
  goatee:   [1.31, .105,.11,1]
};

// The scans split normals as well as UVs across the upper bridge and
// eyelids. Keep the UVs, positions and all the morph targets separate.
// Only the fitted mesh's shading normals need to agree along these cuts.
const browCuts=new WeakMap();
function softenBrow(source,geometry,spec){
  const p=source.attributes.position,n=geometry.attributes.normal;
  const unit=spec.eye-spec.lips;
  let cuts=browCuts.get(p);
  if(!cuts){
    const groups=new Map();
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      if(z<.29||Math.abs(x)>.87*unit||Math.abs(y-spec.eye)>.54*unit)continue;
      const key=x+','+y+','+z;
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(i);
    }
    cuts=[...groups.values()].filter(group=>group.length>1);
    browCuts.set(p,cuts);
  }
  for(const group of cuts){
    let x=0,y=0,z=0;
    for(const i of group){x+=n.getX(i);y+=n.getY(i);z+=n.getZ(i);}
    const length=Math.hypot(x,y,z);
    if(length<group.length*.53)continue;
    for(const i of group)n.setXYZ(i,x/length,y/length,z/length);
  }
}

// Sampling the same few landmarks on the source and the sculpt transfers
// eye centres and aperture without a duplicate mesh or vertex attribute.
const landmarks=new WeakMap();
function eyeFit(source,geometry,spec,scan){
  const unit=spec.eye-spec.lips;
  const rest=source.attributes.position,fit=geometry.attributes.position;
  let anchors=landmarks.get(rest);
  if(!anchors){
    const nearest=(x,y)=>{
      let index=0,min=Infinity;
      for(let i=0;i<rest.count;i++){
        if(rest.getZ(i)<.28)continue;
        const d=(rest.getX(i)-x*unit)**2+(rest.getY(i)-spec.eye-y*unit)**2;
        if(d<min){min=d;index=i;}
      }
      return index;
    };
    anchors=[-1,1].map(sign=>{
      const x=sign*scan[0],y=scan[1];
      return [nearest(x,y),nearest(x-.14,y),nearest(x+.14,y),nearest(x,y-.1),nearest(x,y+.1),
        nearest(sign*.49,-.36)];
    });
    landmarks.set(rest,anchors);
  }
  const dx=i=>(fit.getX(i)-rest.getX(i))/unit,dy=i=>(fit.getY(i)-rest.getY(i))/unit;
  const eyes=anchors.map(([c,l,r,b,t],i)=>new Vector4((i?1:-1)*scan[0]+dx(c),scan[1]+dy(c),
    1+(dx(r)-dx(l))/.28,1+(dy(t)-dy(b))/.2));
  const uv=source.attributes.uv,l=anchors[0][5],r=anchors[1][5];
  return [...eyes,new Vector4(uv.getX(l),uv.getY(l),uv.getX(r),uv.getY(r))];
}

const varying=`
uniform vec4 castExpression;
varying vec3 castPoint;
varying vec3 castRight;
varying vec3 castUp;
varying vec4 castPose;
`;
const helpers=`
uniform sampler2D castSurface;
#ifdef SHORT_CROP
uniform vec3 cropColor;
#endif
#ifdef TINT_LOCKS
uniform vec3 lockColor;
#endif
uniform vec4 castFace,castTraits,castLid,castIris,castLeftEye,castRightEye,castCheekUV;
uniform vec4 castFeatures;
#if defined(TRIMMED_WHISKERS) || defined(TINT_BEARD)
uniform vec3 castWhiskers;
#endif
#ifdef TRIMMED_WHISKERS
uniform vec4 castCut;
#endif
#ifdef PORTRAIT_MARKS
uniform vec4 castMarks;
#endif
#ifdef SHIFTING_GAZE
uniform float castGlance;
#endif
float castPatch(vec2 p,vec2 span) {
  vec2 d=p/span;
  float r=max(0.,1.-dot(d,d));
  return r*r;
}
float castFold(float d,float w,float aa) {
  float cut=1.-smoothstep(0.,w+aa,abs(d));
  float rim=1.-smoothstep(0.,w+aa,abs(d+w*1.25));
  return (cut-.57*rim)*w/(w+aa);
}
`;

const shading=`
  float castThin=0.;
  float castGlint=0.;
  float castWrap=0.;
  {
    vec3 p=(castPoint-vec3(0.,castFace.x,0.))*castFace.y;
    // Follow the moved lips with the pigment and folds below the eyes.
    // Keep the measured eye coordinates in the original scan's units.
    float x=abs(p.x),y=p.y*mix(1.,castFeatures.x,smoothstep(.12,.81,-p.y)),z=p.z;
    float weight=castFeatures.y,flush=castFeatures.z,tone=castFeatures.w;
    float seed=castTraits.x,age=castTraits.y,beard=castTraits.w;
    float aa=length(fwidth(p.xy))*.65;
    float nearDetail=1.-smoothstep(.012,.04,aa);
    float front=smoothstep(.42,.98,z);
    float ear=smoothstep(.93,1.13,x)*castPatch(vec2(y+.23,z-.08),vec2(.71,.52));
    vec3 albedo=diffuseColor.rgb;
    vec3 pigment=texture2D(map,vMapUv).rgb;
    float red=(pigment.r-pigment.g)/max(.05,pigment.r);
    float flesh=smoothstep(.08,.39,red)*smoothstep(.028,.13,pigment.r);
    #ifdef BOXED_BEARD
      // Soften the faint grid baked into this forehead before applying
      // skin detail. Preserve the full resolution of the hair and eyes.
      float forehead=front*smoothstep(.3,.55,y)*flesh;
      albedo=mix(albedo,textureLod(map,vMapUv,2.5).rgb*vColor.rgb,forehead*.86);
    #endif
    #ifdef RECEDING_HAIR
      // Continue the bare forehead under the clipped tuft, retaining
      // the ring of silver hair across the sides and back of the head.
      float scalp=smoothstep(.69,.811,castPoint.y)*(1.-smoothstep(.218,.3,abs(castPoint.x)))
        *smoothstep(-.24,.12,castPoint.z);
      vec3 temple=texture2D(map,castCheekUV.xy).rgb*complexion;
      albedo=mix(albedo,temple*vec3(1.04,1.11,1.1),scalp);
      flesh=mix(flesh,1.,scalp);
    #endif
    float lip=front*castPatch(vec2(x,(y+1.)*2.52),vec2(castFace.z*1.39,.55));
    float cheek=front*castPatch(vec2(x-.615,y+.456),vec2(.56,.42));
    float tip=front*castPatch(vec2(x,y+.53),vec2(.36,.29));
    float bridge=front*castPatch(vec2(x,y+.21),vec2(.205,.67));
    vec4 iris=p.x<0.?castLeftEye:castRightEye;
    vec2 q=(p.xy-iris.xy)/iris.zw;
    float e=sign(p.x)*q.x;
    float socket=front*castPatch(q,vec2(.47,.32));
    float brow=front*castPatch(vec2(e,q.y-.239+.67*e*e),vec2(.46,.186+.032*weight));
    // Move the aperture over the eye, evaluating the cornea in posed
    // coordinates. The upper lid sweeps farther than the lower one.
    vec2 posed=q+castPose.xy*castFace.y/iris.zw;
    float closure=castPose.z;
    float arch=max(0.,1.-pow(abs(e)/.211,1.69));
    float seam=.042*e-.034*arch;
    float wide=smoothstep(.62,1.,castPose.w);
    float lidTop=mix(arch*castLid.x*(1.+.53*wide)+.056*e,seam,closure);
    float lidBottom=mix(-arch*castLid.y+.035*e,seam,closure);
    float opening=min(lidTop-posed.y,posed.y-lidBottom);
    float eye=front*smoothstep(-aa-.005,aa+.01,opening)*(1.-smoothstep(.90,1.,closure))
      *(1.-smoothstep(.145,.208,abs(e)));
    float hide=1.-max(lip,eye);
    float skin=flesh*hide;
    float ash=smoothstep(.6,.86,y)+smoothstep(.77,1.04,x);
    ash=max(ash,smoothstep(.35,.8,-z)*smoothstep(-1.1,-.47,y));
    float whiskers=beard*smoothstep(.41,.88,-y+.19*x);
    float hair=(1.-flesh)*clamp(max(max(ash,brow),whiskers),0.,1.)*hide;
    #ifdef TINT_LOCKS
      // These two portraits have nearly black hair in the colour map.
      // Lift its value with the original grain, protecting brows and eyes.
      float scalp=max(smoothstep(.34,.51,castPoint.y),smoothstep(.41,.49,abs(castPoint.x)));
      scalp=max(scalp,1.-smoothstep(.18,.33,castPoint.z));
      float coverage=scalp*(1.-smoothstep(.022,.124,pigment.r));
      albedo=mix(albedo,lockColor*(.23+24.*pigment.r+.43*sqrt(pigment.r)),coverage);
    #endif
    float moustache=castPatch(vec2(x-.19,y+.815),vec2(.32,.18));
    float jaw=smoothstep(.82,1.17,-y+x*.41)*(1.-smoothstep(1.58,2.1,-y));
    float stubble=castTraits.z*max(moustache,jaw)*flesh*front*(1.-smoothstep(.01,.41,lip));

    // Project in rest space. The side of the face turns into depth so
    // the pores stay attached across UV islands and through expressions.
    vec2 at=vec2(p.x*(1.+.19*x)-.27*z*p.x,y+.096*z)+vec2(seed,seed*.41);
    vec4 tex=texture2D(castSurface,at*.85);
    vec4 deep=texture2D(castSurface,at*.473+vec2(.24,.48));
    float pores=tex.r-.54;
    float blood=tex.g+deep.g-.99;
    float spots=tex.b*.74+deep.b;
    float freckles=spots*castLid.z*(.08+cheek+.53*tip+.38*bridge+.27*age);
    float grain=(pores+.47*deep.r-.254)*(.64+.65*cheek+.65*tip+.45*age);
    albedo*=1.+skin*(grain*.21+blood*vec3(.132,.155,.172)
      +cheek*vec3(.035,-.078,-.059)+tip*vec3(.016,-.046,-.032)
      -socket*vec3(.164,.196,.144)-freckles*vec3(.36,.52,.61));
    albedo*=1.+skin*(tone*vec3(.141,.18,.216)
      +flush*(cheek+.52*tip)*vec3(.074,-.083,-.069));
    albedo*=1.+skin*castExpression.z*(cheek+.19*tip)*vec3(.215,-.253,-.167);
    float whisker=texture2D(castSurface,vec2(1.08*at.x-.47*p.x*p.y,4.1*at.y)).a-.27;
    albedo*=1.-stubble*(vec3(.34,.255,.174)+.21*deep.b+.27*tex.b-.16*grain+.64*whisker);
    albedo*=1.+lip*(vec3(.052,-.082,-.074)+.16*grain-.26*whisker
      +flush*vec3(.027,-.18,-.106));

    // Fine folds are interrupted by the larger patches of tissue and
    // taper out before reaching the hairline and tear ducts.
    float plane=y-.451-.082*seed-.016*sin(7.*p.x+seed*9.)-.009*sin(16.*p.x+seed*5.)-blood*.027;
    float fold=castFold(plane,.015,aa)+.73*castFold(plane-.137+.028*cos(x*6.+seed*8.),.012,aa)
      +.43*castFold(plane-.247-.022*sin(x*12.+seed*6.),.013,aa);
    fold*=smoothstep(.22,.92,age)*(.41+.14*sin(p.x*6.+seed))*(1.-smoothstep(.28,.82,x));
    float trough=q.y+.154-1.06*e*e+.008*sin(14.*e)-.031*blood;
    fold+=(castFold(trough,.016,aa)+.34*castFold(trough+.077,.012,aa))
      *castPatch(vec2(e-.035,q.y+.156),vec2(.33,.19))*.54;
    float corner=q.y-.008+.33*(e-.18)+.027*blood;
    fold+=(castFold(corner,.013,aa)+.81*castFold(corner-.61*(e-.18),.011,aa))
      *castPatch(vec2(e-.304,q.y),vec2(.144,.152));
    float smile=x-.303+.53*(y+.689)+.34*(y+.87)*(y+.87)+.027*blood;
    fold+=castFold(smile,.035,aa)*castPatch(vec2(x-.413,y+.887),vec2(.31,.36))*.53;
    fold*=front*skin*age;
    albedo*=1.-.52*fold;

    // Comb the fine strands outwards over the brow, downwards over the
    // cheeks and chin, and around the crown in the direction of the part.
    float wave=.013*sin(9.*y+4.*p.x)+.037*sin(3.*y+seed);
    float flow=atan(p.x,z+.26)*1.27323954+wave;
    float part=castLid.w*castPatch(vec2(p.x,y-.91),vec2(1.41,.98));
    vec2 line=vec2(flow-.67*part,y*.55)+seed;
    vec2 side=vec2(p.x-.31*p.x*z+wave,y*.45)+seed;
    line=mix(line,side,smoothstep(.63,1.16,x)*(1.-beard)*smoothstep(-.82,-.29,z));
    float filaments=texture2D(castSurface,line).a+
      .45*texture2D(castSurface,line*vec2(1.75,1.39)+blood*.014).a-.37;
    vec2 sweep=vec2(q.y-.185-.31*e+.91*e*e,e*.72)+seed;
    float brows=texture2D(castSurface,sweep*1.29).a-.28;
    float comb=texture2D(castSurface,vec2(y+.7*x*x+.13*sin(5.*x),x*.72)+seed).a-.28;
    filaments=mix(filaments,comb*1.18,beard*front*castPatch(vec2(x,y+.816),vec2(.81,.53)));
    float strand=mix(filaments,brows*1.25,brow);
    #ifdef TINT_BEARD
      // A multiplicative dye is almost invisible on the near-black
      // scanned beard. Lift the fibres first, then add any grey strands.
      #ifdef SALT_PEPPER
        // The ash-blond moustache and cropped hair have bright roots.
        // Keep the short stubble on the cheeks lighter than the moustache.
        float scalp=max(smoothstep(.21,.62,y),(1.-smoothstep(-.84,.18,z))*smoothstep(-.83,.13,y));
        float fibres=max(scalp,front*castPatch(vec2(x,y+.83),vec2(.71,.24)));
        float grey=(1.-smoothstep(.17,.36,red))*hide;
        albedo*=mix(vec3(1.),.28+1.65*castWhiskers,grey*fibres);
      #elif defined(TRIMMED_BEARD)
        // Keep the highlight on the boundary of lighter beards soft.
        albedo+=castWhiskers*hair*max(0.,.145+.088*strand+.049*blood);
      #else
        if(castFace.w>0.){
          // On the silver scan the same pigment darkens the roots. Let
          // light guard hairs show through and keep the upper lip clear.
          float silver=clamp(.765-.25*strand+.145*blood,0.,1.);
          albedo*=mix(vec3(1.),castWhiskers,silver*hair);
        }else{
          float rootLight=smoothstep(.0,.068,pigment.r);
          albedo+=castWhiskers*hair*max(0.,.04+.12*rootLight+.09*strand+.034*blood);
        }
      #endif
      #ifdef SILVER_CHIN
        // A small tuft of grey follows Denby's chin as he speaks.
        float tuft=front*hair*castPatch(vec2(x+.05*blood,y+1.36),vec2(.225,.314));
        albedo=mix(albedo,vec3(.33,.313,.3),tuft*clamp(.5+1.14*strand+.48*blood,0.,1.));
      #endif
    #endif
    #ifdef PORTRAIT_MARKS
      // Silver strands follow the beard. Dust collects in irregular
      // patches on the cheekbones and temples, away from the eyes.
      float silver=castMarks.x*hair*clamp(.74+.57*strand+.36*blood,0.,1.);
      albedo=mix(albedo,vec3(.45,.406,.36)*(.76+strand*.55),silver);
      float dust=castMarks.y*skin*smoothstep(.27,.64,deep.g+.28*grain-.12*tex.b);
      albedo*=1.-vec3(.62,.69,.76)*dust;
      // Kliftin's healed cut runs diagonally under the left eye.
      vec2 mark=vec2(p.x-.626,y+.363);
      float slash=mark.x+.65*mark.y+.012*sin(32.*mark.y)+.024*blood;
      float taper=castMarks.z*front*hide*castPatch(mark,vec2(.456,.479));
      float lineScar=castFold(slash,.049,aa)*taper;
      albedo=mix(albedo,vec3(.194,.031,.024),clamp(1.58*lineScar,0.,1.));
      albedo+=vec3(.33,.17,.1)*taper*max(0.,castFold(slash-.061,.038,aa));
      // Deepen the nasolabial creases and the bags below older eyes.
      float weather=castMarks.w*skin*front;
      float bag=castPatch(vec2(e,q.y+.179),vec2(.308,.126));
      float hollow=castPatch(vec2(x-.628,y+.792),vec2(.295,.426));
      float creases=.71*castFold(smile,.052,aa)*castPatch(vec2(x-.412,y+.787),vec2(.288,.471))
        +(.49*castFold(plane,.032,aa)+.31*castFold(plane-.139,.024,aa))*(1.-smoothstep(.29,.74,x));
      albedo*=1.-weather*(.27*bag+.18*hollow+.93*creases+.28*spots);
      fold+=.76*lineScar+weather*creases;
    #endif
    albedo*=1.+hair*(strand*.67+.25*blood);
    albedo+=hair*vec3(.029,.024,.018)*max(0.,strand);
    float roots=hair*castFace.w*(.41+.57*whiskers);
    albedo*=1.-roots*(vec3(.08,.083,.097)+.24*deep.g-.11-.18*strand);
    albedo*=1.-brow*flesh*(.129+.59*brows);
    albedo*=1.-weight*brow*(.48+.54*brows);
    #ifdef TRIMMED_WHISKERS
      // Comb from the philtrum outwards, curling at the ends. Work in
      // the fitted face's rest coordinates so the roots move with speech.
      float span=x/castFace.z;
      float u=min(1.2,span/castCut.x);
      float path=y+.849+.122*u*u+castCut.y*u*u*u*u;
      float fibres=texture2D(castSurface,vec2(.34*path+.066*x+.008*blood,.21*p.x)+seed).a-.24;
      float fall=texture2D(castSurface,vec2(.32*p.x*(1.-.21*y)+.005*blood,.44*y)+seed).a-.24;
      float cut=castCut.z*(1.-.53*u*u*u)-.046*(1.-smoothstep(.0,.082,x));
      float fuzz=.073*grain+.019*blood;
      float upper=smoothstep(-.034-aa,.032+aa,cut-abs(path)+fuzz+.106*fibres)
        *(1.-smoothstep(.79,1.05,u-.23*fibres));
      float edgeY=-y+fuzz+.15*fall;
      // A central tuft widens into the chin. Vary the height of its
      // roots under the lower lip, breaking up the edge at the corners.
      float chinRoot=1.28-.119*exp(-12.*span*span)-.32*smoothstep(.52,1.15,span);
      float growth=castCut.w*smoothstep(chinRoot-.078,chinRoot+.079,edgeY);
      growth*=1.-smoothstep(.82,1.32,span+.43*abs(edgeY-1.35)-.27*fall);
      growth*=1.-smoothstep(1.54,1.82,edgeY);
      growth*=smoothstep(1.17,1.224,-y+.169*span*span);
      float coverage=front*max(upper,growth)*(1.-smoothstep(.31,.88,lip));
      float tuft=mix(fall,fibres,upper);
      vec3 whiskerColor=castWhiskers*(.46+1.07*tuft+.36*blood+.38*grain)
        +vec3(.069,.054,.042)*max(0.,tuft);
      albedo=mix(albedo,whiskerColor,clamp(coverage*(.933+.28*tuft),0.,1.));
      fold-=coverage*(tuft+.25);
      hair=max(hair,coverage);
    #endif
    #ifdef SHORT_CROP
      // Continue the short crop over the flattened knot in the source.
      // Follow the same curved nape as the fitted surface, across UV cuts.
      float h=castPoint.y;
      float nape=smoothstep(.18,.306,-castPoint.z)*(1.-smoothstep(.244,.358,abs(castPoint.x)))
        *smoothstep(-.38,-.216,h)*(1.-smoothstep(.325,.52,h));
      vec2 brush=vec2(castPoint.x*(1.35+.54*h)+.012*sin(9.*h)+.008*blood,h*.76);
      float bristles=texture2D(castSurface,brush).a-.26;
      vec3 slope=1.82*castPoint.x*castRight+(.694*h-.328)*castUp-cross(castRight,castUp);
      normal=normalize(mix(normal,normalize(slope),nape));
      albedo=mix(albedo,cropColor*(.94+.39*bristles+.128*blood+.49*h),nape);
    #endif

    // The original eye is painted into the diffuse map. Hide it under
    // a lid sampled from the same scan as its adjacent skin. Both the
    // lash shadow and the moist lower rim follow the moving edges.
    float inner=1.-smoothstep(.146,.252,abs(e));
    float cover=front*inner*(1.-smoothstep(.073,.137,abs(q.y)))*smoothstep(.0,.36,closure);
    vec2 cheekUV=p.x<0.?castCheekUV.xy:castCheekUV.zw;
    vec3 lidTone=textureLod(map,cheekUV,3.).rgb*vColor.rgb;
    float foldLine=castFold(posed.y-.073*arch-.048*e,.026,aa);
    lidTone*=vec3(.93,.77,.74)*(.84+.21*grain-.146*foldLine+.12*blood);
    albedo=mix(albedo,lidTone,cover);
    float lid=front*(1.-smoothstep(.158,.236,abs(e)))*(1.-smoothstep(.117,.224,abs(q.y)));
    float lashDistance=posed.y-lidTop;
    float lash=castFold(lashDistance-.005,.014,aa)*lid;
    float tear=castFold(posed.y-lidBottom+.009,.01,aa)*lid*(1.-closure);
    float outward=smoothstep(-.167,.154,e);
    float reach=.019+(.025+.027*outward)*castIris.w;
    float root=1.-smoothstep(.002,.011+.01*castIris.w+aa,abs(lashDistance));
    float lift=1.-2.*smoothstep(.22,.81,closure);
    float tilt=lift*(.34+outward*.47);
    vec2 stroke=vec2(e-tilt*lashDistance,lashDistance*.71)+seed;
    float lashes=texture2D(castSurface,stroke).a;
    float sideFade=.17+.83*smoothstep(-.007,.014,lift*lashDistance);
    float ends=(1.-smoothstep(.0,reach,abs(lashDistance)))*nearDetail*lashes*sideFade;
    float fringe=lid*castIris.w*(.46+.54*outward)*(.58*root+ends);
    albedo*=1.-.75*lash+.27*tear;
    vec3 V=normalize(vViewPosition);
    vec2 ray=vec2(dot(V,castRight),dot(V,castUp));
    #ifdef MILKY_EYES
    // Erethian's opaque eyes catch the light without tracking the viewer.
    vec2 focus=vec2(0.);
    vec3 pearl=mix(vec3(.86,.91,.96),vec3(.55,.60,.64),smoothstep(.012,.125,length(posed)));
    vec3 cornea=pearl*(.56+.44*smoothstep(-.01,.068,lidTop-posed.y));
    #else
    // Restrict the focus response to small angles in front of the face.
    float facing=dot(V,cross(castRight,castUp));
    vec2 focus=ray*vec2(.069,.054)*smoothstep(.68,.954,facing)*(.87+.38*castPose.w);
    focus+=vec2(.009*sin(53.*seed),.003)*smoothstep(.29,.45,castPose.w);
    #ifdef SHIFTING_GAZE
      focus.x+=castGlance;
    #endif
    // Move both irises together. An eye roll follows a short arc up
    // under the lids, carrying the highlights with the corneas.
    float roll=castExpression.y;
    focus+=vec2(.092*castExpression.x+.17*roll*(1.-abs(roll)),.068*roll);
    vec2 gaze=posed-vec2(0.,.012)-focus;
    float r=length(gaze);
    float irisMask=1.-smoothstep(.083-aa*.45,.098+aa*.45,r);
    float pupil=1.-smoothstep(.031,.047+aa*.53,r);
    float rim=smoothstep(.064,.092,r);
    float angle=atan(gaze.y,gaze.x);
    float stria=texture2D(castSurface,vec2(angle*.31831+seed,r*1.26)).a;
    vec3 tint=castIris.rgb*(.94-.62*rim+.91*(stria-.25)-1.95*q.y);
    tint+=vec3(.028,.017,.006)*(1.-smoothstep(.034,.063,r));
    tint=mix(tint,vec3(.004,.003,.002),pupil);
    vec3 whites=mix(albedo,vec3(.343,.305,.29),.72+.21*closure);
    float shade=.24+.76*smoothstep(-.017,.076,lidTop-posed.y);
    vec3 cornea=mix(whites,tint,irisMask)*shade;
    #endif
    albedo=mix(albedo,cornea,eye);
    albedo=mix(albedo,vec3(.012,.007,.006),min(.88,fringe));
    diffuseColor.rgb=max(albedo,vec3(.0001));

    float relief=mix(skin,.63,cover)*grain-.96*fold+.46*hair*strand-.29*lash+(stubble-.71*lip)*whisker;
    vec3 Vx=dFdx(-vViewPosition),Vy=dFdy(-vViewPosition);
    vec3 Tx=cross(Vy,normal),Ty=cross(normal,Vx);
    float det=dot(Vx,Tx);
    vec3 gradient=(Tx*dFdx(relief)+Ty*dFdy(relief))*sign(det);
    float unit=length(Vx)/max(length(dFdx(p)),.0001);
    // The stretched neck can turn perpendicular to its shading normal.
    // Bound the pore slope by the actual surface area to avoid bright
    // specks under the jaw where the projected area approaches zero.
    float area=max(abs(det),.5*length(cross(Vx,Vy)));
    normal=normalize(normal-nearDetail*gradient*unit*.00168/max(1e-10,area));
    vec2 lens=posed-vec2(-.015,.022)-focus*.56;
    vec3 corneaN=normalize(cross(castRight,castUp)+4.3*(castRight*lens.x+castUp*lens.y));
    vec3 lidN=normalize(cross(castRight,castUp)+castRight*posed.x*2.2+castUp*posed.y*3.2);
    normal=normalize(mix(normal,lidN,cover*.97));
    normal=normalize(mix(normal,corneaN,eye));
    castGlint=eye*castPatch(lens-vec2(-.018,.001)-.115*ray,vec2(.015,.011)+aa*.29);
    float oil=clamp(bridge+.8*tip+.32*cheek+.44*lip,0.,1.);
    roughnessFactor=mix(roughnessFactor,.577-.187*oil+.056*age+.17*blood-.208*grain,skin);
    roughnessFactor=mix(roughnessFactor,.435+.16*grain+.24*whisker,lip);
    roughnessFactor=mix(roughnessFactor,.72-.155*strand,hair);
    roughnessFactor=mix(roughnessFactor,.61,cover);
    roughnessFactor=mix(clamp(roughnessFactor,.34,.94),.184,eye);
    metalnessFactor=0.;
    castWrap=mix(skin*(.34+.34*cheek+.16*tip),.31,cover);
    castThin=skin*(.85*ear+.17*tip+.052*cheek);
  }
`;

// Thin skin scatters red light past the terminator. Use the already
// attenuated, shadowed incident light, including moving torch sources.
const lightPass=ShaderChunk.lights_fragment_begin.replace(/RE_Direct\( directLight[^;]+;/g,`
  $&
  {
    float facing=dot(normal,directLight.direction);
    float wrap=max(0.,1.-abs(facing)*2.25);
    float back=smoothstep(.04,.77,-facing);
    reflectedLight.directDiffuse+=directLight.color*RECIPROCAL_PI*material.diffuseColor*
      (castWrap*wrap*vec3(.18,.058,.035)+castThin*back*vec3(.93,.24,.081));
  }`);

export function skinDetail(portrait,name,spec,style,id,obj,source,crop,fit){
  const scan=eyes[name];
  if(!scan||id===236||obj?.name==='Ellen'||id===0)return;
  const material=portrait.material[0],previous=material.onBeforeCompile;
  if(source&&source!==portrait.geometry)softenBrow(source,portrait.geometry,spec);
  const [left,right,cheekUV]=eyeFit(source||portrait.geometry,portrait.geometry,spec,scan);
  const seed=Math.abs(style.likeness||id||obj?.shape||1);
  const child=style.type==='child';
  const beard=name==='elder'||name==='beard'||name==='boxed'||name==='bristle';
  // The bespoke shaders already contribute age lines and facial hair.
  const creased=style.alagner||style.batlin||style.zorn;
  const age=style.age??(child?0:name==='elder'?.94:style.british?.86:id===12?.74:creased?.16:.28+.24*Math.sin(4.17*seed));
  const stubble=child||beard||!['villager','cropped','young','curls'].includes(name)?0:
    style.zorn||style.shamino?.15:.34+.33*Math.cos(seed*1.772);
  const freckles=child?style.freckles??.68:id===5?.97:.46+.42*Math.cos(seed*1.27);
  const lashes=name==='elder'?.23:name==='coils'||name==='waves'?.97:
    ['pinned','straight','bob','parted'].includes(name)?.78:.57;
  const iris=style.british?new Vector4(.044,.115,.143,lashes):new Vector4(scan[4],scan[5],scan[6],lashes);
  // Only ordinary adult sculpts have a refitted mouth. Leave children,
  // custom likenesses and explicit descriptions in control of their eyes.
  const mouth=fit??spec;
  const trait=rate=>fit?Math.cos(seed*rate):0;
  if(fit&&style.iris==null){
    const [r,g,b]=irisTones[(seed*37%97)%irisTones.length];
    iris.lerp(new Vector4(r,g,b,lashes),scan[5]<.04?.48:.72);
  }
  if(style.iris!=null){
    const color=new Color(style.iris);
    iris.set(color.r,color.g,color.b,lashes);
  }
  const aperture=style.wideEyes?1.18:style.narrowEyes?.78:1+.077*trait(1.297);
  const uniforms={
    castExpression:{value:portrait.userData.expression=new Vector4(0,0,0,0)},
    castFace:{value:new Vector4(spec.eye,1/(spec.eye-spec.lips),mouth.width/(spec.eye-spec.lips),+(name==='elder'))},
    castFeatures:{value:new Vector4((spec.eye-spec.lips)/(spec.eye-mouth.lips),style.dupre?.76:trait(2.19),trait(1.86),trait(.989))},
    castTraits:{value:new Vector4(seed*.853%1,age,stubble,+beard)},
    castLid:{value:new Vector4(scan[2]*aperture,scan[3]*aperture,freckles,beard?.76:.29)},
    castIris:{value:iris},
    castLeftEye:{value:left},castRightEye:{value:right},castCheekUV:{value:cheekUV}
  };
  // Keep the per-costume shader key. A separate define distinguishes
  // the additional skin pass from the same base material on a player.
  material.defines={...material.defines,NPC_SKIN:1};
  if(name==='boxed')material.defines.BOXED_BEARD=1;
  if(name==='temples')material.defines.RECEDING_HAIR=1;
  if(style.whiskers){
    material.defines.TRIMMED_WHISKERS=1;
    uniforms.castCut={value:new Vector4(...whiskerCuts[style.whiskers])};
    uniforms.castWhiskers={value:new Color(style.hair)};
  }else if(fit&&beard){
    material.defines.TINT_BEARD=1;
    if(name==='bristle')material.defines.SALT_PEPPER=1;
    if(style.chinSilver)material.defines.SILVER_CHIN=1;
    uniforms.castWhiskers={value:new Color(style.hair)};
    if(style.trim)material.defines.TRIMMED_BEARD=1;
  }
  if(style.glance){
    material.defines.SHIFTING_GAZE=1;
    uniforms.castGlance=portrait.userData.glance={value:0};
  }
  if(style.grizzle||style.grime||style.scar||style.age>.5){
    material.defines.PORTRAIT_MARKS=1;
    const weather=Math.max(0,2*age-1)*(name==='temples'||name==='silver'?.28:1);
    uniforms.castMarks={value:new Vector4(style.grizzle??0,style.grime??0,+!!style.scar,weather)};
  }
  if(style.erethian)material.defines.MILKY_EYES=1;
  if(crop){
    material.defines.SHORT_CROP=1;
    uniforms.cropColor={value:crop};
  }
  if(child&&(name==='cropped'||name==='pinned')){
    material.defines.TINT_LOCKS=1;
    uniforms.lockColor={value:new Color(style.hair)};
  }
  material.onBeforeCompile=function(shader,renderer){
    previous.call(this,shader,renderer);
    Object.assign(shader.uniforms,uniforms,{castSurface:{value:surface()}});
    shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      castPoint=position;
      castRight=normalize(normalMatrix[0]);
      castUp=normalize(normalMatrix[1]);`)
      .replace('#include <morphtarget_vertex>',`
        #include <morphtarget_vertex>
        #if defined(USE_MORPHTARGETS) && MORPHTARGETS_COUNT >= 5
          // Raise just one brow using the same shape as the paired
          // expression. Feather it across the bridge of the nose.
          if(castExpression.w>.001)
            transformed+=getMorph(gl_VertexID,1,0).xyz*castExpression.w*smoothstep(-.04,.08,position.x);
        #endif
        castPose=vec4(transformed.xy-position.xy,0.,0.);
        #if defined(USE_MORPHTARGETS) && MORPHTARGETS_COUNT >= 5
          castPose.z=clamp(morphTargetInfluences[2]+(position.x<0.?morphTargetInfluences[4]:0.),0.,1.);
          castPose.w=clamp(morphTargetInfluences[1],0.,1.);
        #endif`);
    shader.fragmentShader=varying+helpers+shader.fragmentShader
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+shading)
      .replace('#include <lights_fragment_begin>',lightPass)
      .replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        reflectedLight.indirectSpecular+=.31*castGlint*irradiance;`);
  };
}
