import * as T from 'three';

const {abs,exp,sin,cos,PI,sign}=Math;
const {smoothstep}=T.MathUtils;

// Both encounters use the same portrait and costume, independent of
// the random dye and stature chosen for other monks.
export function batlinStyle(style,id,obj){
  if(style.type!=='monk'||(obj.shape!==482&&obj.shape!==403)||(id!==26&&id!==301))return style;
  return {...style,batlin:true,face:'villager',stature:.988,width:1.085,
    dye:0x27232e,accent:0x282330,skin:0xffdeca,hair:0x4a3325,jaw:1};
}

// The villager bust has a deep side part and an overhanging forelock.
// Follow its actual outline from the hairline to the nape, bridging
// that part with locks brushed back across the crown. Units match the
// strand guides in people-hair.js (thousandths of the bust coordinates).
const comb=[
  [[0,590,452],[0,675,496],[0,796,445],[0,921,282],[0,988,69],[0,976,-163],[0,912,-355],[0,798,-517],[0,639,-612],[0,406,-664],[0,165,-630],[0,-92,-490]],
  [[140,626,425],[158,719,461],[170,819,390],[184,898,233],[192,955,53],[204,945,-154],[200,882,-346],[183,768,-493],[165,609,-606],[132,354,-651],[119,124,-606],[86,-145,-457]],
  [[259,683,366],[280,752,387],[308,827,302],[345,877,189],[360,884,26],[361,866,-160],[347,795,-324],[316,693,-468],[284,553,-557],[257,361,-590],[221,115,-543],[196,-128,-423]],
  [[327,623,287],[358,691,333],[395,771,268],[428,807,163],[446,820,23],[450,800,-134],[429,742,-267],[403,654,-406],[368,528,-490],[354,328,-516],[310,112,-487],[264,-99,-374]],
  [[351,545,244],[410,630,273],[455,700,211],[480,730,119],[501,743,12],[499,731,-128],[484,684,-267],[454,601,-361],[425,490,-436],[413,319,-454],[377,127,-425],[305,-64,-351]],
  [[370,442,222],[431,513,239],[476,592,192],[505,636,93],[520,653,7],[522,635,-124],[514,608,-233],[489,532,-336],[466,438,-397],[447,300,-412],[402,130,-384],[354,-84,-295]],
  [[396,334,187],[447,394,184],[481,456,137],[506,493,71],[519,512,-7],[523,505,-118],[519,466,-213],[498,415,-294],[479,361,-341],[460,268,-365],[412,93,-352],[373,-88,-259]],
  [[411,235,131],[453,268,125],[472,311,78],[492,338,19],[503,358,-48],[510,360,-134],[504,356,-196],[491,332,-259],[464,292,-340],[439,219,-352],[423,86,-326],[379,-51,-259]],
  [[417,148,74],[438,175,76],[455,204,44],[466,226,-4],[479,247,-51],[497,259,-94],[505,265,-146],[494,253,-193],[465,218,-253],[453,163,-276],[431,82,-278],[390,11,-241]]
]
// Roll the scanned side part away from the brow. Apply the same falloff
// at the roots so the new locks lie against the forehead in profile.
function sweepBack(y,z){
  return .053*smoothstep(y,.545,.766)*(1-smoothstep(y,.79,.938))*smoothstep(z,.166,.397)
}

export function batlinCut(random,card,fit){
  for(const k of [-1,1])for(const [kind,count] of [[0,54],[1,29],[2,28]]){
    for(let i=0;i<count;i++){
      const u=(comb.length-1)*(i+random())/count,j=Math.floor(u)
      const phase=random()*2*PI
      const lift=kind===0?random()*7:kind===1?5+random()*7:10+random()*11
      const points=comb[j].map(([x,y,z],n)=>{
        const other=comb[j+1][n]
        const t=n/(comb[j].length-1)
        const weight=sin(t*PI)
        const w=phase+t*7
        const drift=weight*(54+10*sin(w))*(1-smoothstep(u,1,4))
        const p=new T.Vector3(x,y,z).lerp(new T.Vector3(...other),u-j)
        p.x=p.x*k+drift+5*sin(w+.6)
        p.y+=5*cos(w)+4*sin(1.7*w)+8*cos(u*3+k)*weight
        p.z+=4*sin(1.2*w)
        p.z-=1000*sweepBack(p.y*.001,p.z*.001)
        // Preserve the raised centre above the original part, then
        // hug the scanned occiput tightly behind the ears.
        if(n>1&&n<10){
          const q=p.clone()
          fit(q,lift+8)
          p.lerp(q,.82*smoothstep(n,1,3))
        }else if(n===1){
          const temple=smoothstep(u,4,5)*(1-smoothstep(u,5,7))
          p.addScaledVector(new T.Vector3(p.x,p.y-390,p.z).normalize(),lift-9-15*temple)
        }
        return p
      })
      const width=kind===0?38+15*random():kind===1?10+12*random():1.2+random()*1.6
      card(new T.CatmullRomCurve3(points),width,kind,kind===2?16:24)
    }
  }
}

// Work before the expression keys are built. Protect the seam of the
// mouth and the centre of each eye as the cheeks and jaw grow around them.
export function batlinFace(geometry,material){
  const p=geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),a=abs(x),y=p.getY(i),z=p.getZ(i);
    const zone=(u,v,w,h)=>exp(-(((a-u)/w)**2+((y-v)/h)**2));
    const front=smoothstep(z,.08,.38);
    const cheek=zone(.296,-.052,.142,.156);
    const jowl=zone(.262,-.251,.178,.191);
    const chin=zone(.062,-.455,.177,.14);
    const neck=1-smoothstep(y,-.597,-.327);
    const seam=1-exp(-((a/.197)**6+((y+.207)/.127)**4));
    const brow=zone(.135,.273,.144,.075)*front;
    const orbit=zone(.175,.19,.134,.058)*front;
    const hairline=smoothstep(y,.297,.502)*(1-smoothstep(y,.502,.976))*smoothstep(z,.036,.43);
    const sweep=smoothstep(y,.32,.75)*smoothstep(z,.016,.47);
    const temple=smoothstep(a,.08,.315);
    const side=smoothstep(a,.106,.247)*smoothstep(z,-.11,.255);
    p.setXYZ(i,
      x*(1+.19*neck+.032*cheek)+sign(x)*side*(.063*cheek+.084*jowl+.035*chin)+.027*sweep,
      y+(.138+.126*temple)*hairline-.052*sweep-.019*brow+(.19-y)*.194*orbit
        -front*seam*(.043*jowl+.02*cheek+.042*chin)-.255*(1-smoothstep(y,-.795,-.629)),
      z+.176*neck*smoothstep(z,-.032,.213)*(1-smoothstep(z,.255,.5))-(.127+.096*temple)*sweep
        +front*(.079*cheek+.062*jowl+.025*chin+.051*zone(0,-.015,.107,.145)
          -.019*orbit+.021*brow-.021*zone(.143,-.138,.05,.103)));
    p.setZ(i,p.getZ(i)-sweepBack(p.getY(i),p.getZ(i)));
  }
  const normals=geometry.attributes.normal,original=normals.array.slice();
  geometry.computeVertexNormals();
  for(let i=0;i<normals.array.length;i++)normals.array[i]=normals.array[i]*.58+original[i]*.42;
  geometry.normalizeNormals();
  material.customProgramCacheKey=()=> 'batlin-face';
  material.onBeforeCompile=shader=>{
    const varying='varying vec3 bust;\n';
    shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n bust=position;');
    shader.fragmentShader=varying+`
      float grain(vec2 p){
        vec3 q=fract(p.xyx*vec3(.113,.109,.147));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float fold(float d,float width,float blur){
        float core=1.-smoothstep(0.,width+blur,abs(d));
        float lip=1.-smoothstep(0.,width+blur,abs(d+width));
        return (core-.42*lip)*width/(width+blur);
      }
    `+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 p=bust;
      float x=abs(p.x),y=p.y,aa=length(fwidth(p.xy));
      float skin=smoothstep(.2,.44,p.z)*(1.-smoothstep(.52,.64,y));
      vec3 tone=diffuseColor.rgb;
      float orbit=length(vec2(x-.174,2.*(y-.19)));
      float eye=1.-smoothstep(.064,.17,orbit);
      float cheek=1.-smoothstep(.048,.21,length(vec2(x-.286,y+.052)));
      float bag=y-.079-1.9*(x-.19)*(x-.19);
      float creases=(fold(bag,.014,aa)+.54*fold(bag+.034,.012,aa))
        *smoothstep(.06,.14,x)*(1.-smoothstep(.26,.363,x))*(1.-smoothstep(.132,.176,y));
      float lines=x-.274;
      creases+=smoothstep(.0,.032,lines)*(1.-smoothstep(.04,.112,lines))*
        (fold(y-.174+.35*lines,.007,aa)+.48*fold(y-.194-.212*lines,.006,aa));
      float brow=y-.407+.008*sin(17.*x)+.005*cos(21.*p.x);
      creases+=(fold(brow,.013,aa)+.72*fold(brow-.051,.009,aa))*(1.-smoothstep(.13,.319,x));
      creases+=fold(x-.042-.22*(y-.31),.011,aa)*smoothstep(.255,.29,y)*(1.-smoothstep(.31,.398,y));
      float smile=x-.142+.47*(y+.095)+1.14*pow(abs(y+.173),2.);
      creases+=1.17*fold(smile,.019,aa)*smoothstep(-.357,-.235,y)*(1.-smoothstep(-.115,-.05,y));
      float crease=y+.459-.9*(x-.05)*(x-.05);
      creases+=.39*fold(crease,.024,aa)*(1.-smoothstep(.11,.284,x));
      tone*=1.-vec3(.29,.34,.36)*eye;
      tone*=1.+cheek*vec3(.085,-.088,-.075);
      tone*=max(.51,1.-.333*creases);
      float fine=1.-smoothstep(.007,.023,aa);
      vec2 mottling=p.xy*44.+.52*sin(p.yx*23.);
      tone*=1.-.281*cheek*fine*smoothstep(.71,.98,grain(floor(mottling)))
        *(1.-smoothstep(.029,.268,length(fract(mottling)-.5)));
      tone*=1.+.108*fine*(grain(floor(p.xy*214.))-.5);
      tone*=1.-.23*smoothstep(.409,.625,y)-.31*smoothstep(.374,.64,-y);
      diffuseColor.rgb=mix(diffuseColor.rgb,tone,skin);
      float hair=smoothstep(.628,.718,y)+smoothstep(.34,.459,x)*smoothstep(.264,.604,y);
      hair=clamp(hair,0.,1.)*(1.-smoothstep(.053,.198,diffuseColor.r));
      float wave=grain(floor(vec2(8.*x,169.*(y+.4*p.z+.11*p.x))));
      float silver=smoothstep(.78,.998,wave)*fine*smoothstep(.48,.76,y);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.68,.69,.76)+.24*silver,hair);
    `);
  };
}

// Maintain the original floor, sleeve joints and placement of the
// pendant. The fullness falls forward below the short shoulder cape.
export function batlinHabit(geometry){
  const p=geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const coat=smoothstep(y,-.82,-.18)*(1-smoothstep(y,.255,.639));
    const belly=exp(-(((y-.07)/.328)**2))*smoothstep(z,-.02,.191)*(1-smoothstep(y,.143,.294));
    const side=smoothstep(abs(x),.042,.23);
    const neck=smoothstep(y,.492,.626)*(1-smoothstep(abs(x),.098,.225));
    p.setX(i,x*(1+coat*(.222-.073*side)));
    p.setY(i,y-.071*neck);
    p.setZ(i,z*(1+.19*coat*side-.29*neck)+.111*belly);
  }
}

export const batlinDye=`
  float sleeves=smoothstep(.275,.339,abs(tailorPos.x));
  float band=abs(tailorPos.y-.296+.027*tailorPos.x*tailorPos.x);
  vec3 habit=lum*mix(vec3(.127,.133,.176),vec3(.093,.083,.107),smoothstep(.245,.335,tailorPos.y));
  habit=mix(habit,lum*vec3(1.96,1.18,.42),1.-smoothstep(.001,.0035,abs(band-.012)));
  float cord=(1.-smoothstep(.006,.011,abs(abs(tailorPos.x)-.49*(tailorPos.y-.463))))
    *smoothstep(.152,.191,tailorPos.z)*smoothstep(.443,.47,tailorPos.y);
  habit=mix(habit,lum*vec3(1.77,1.62,1.28),cord);
  float hem=tailorPos.y-.23*(abs(tailorPos.x)-.455);
  float braid=1.-smoothstep(.002,.005,abs(abs(hem+.036)-.009));
  habit=mix(habit,lum*vec3(1.82,1.05,.461),sleeves*braid);
  base=mix(habit,base,max(sleeves*skinMask,1.-smoothstep(-.88,-.818,tailorPos.y)));
`;

// A turned hood, dark wool outside, warm linen folded back beneath the
// jaw. Keep the collar on the trunk while the head turns independently.
export function batlinCowl(trunk,material){
  const wool=0x27252b,shadow=0x17161e,gilt=0xceaa62,linen=0xe6d2af;
  const rows=[
    [.205,.174,.156,.53,.046,.42,shadow],
    [.248,.217,.192,.546,.052,.63,wool],
    [.256,.225,.21,.555,.057,1,wool],
    [.249,.222,.218,.566,.063,.82,wool],
    [.242,.213,.227,.574,.063,.57,shadow],
    [.23,.207,.241,.602,.077,.97,wool],
    [.216,.194,.235,.638,.097,1.16,wool],
    [.196,.19,.211,.665,.115,.74,wool],
    [.181,.188,.196,.688,.132,1.3,wool],
    [.174,.185,.187,.692,.133,1.04,gilt],
    [.171,.184,.183,.692,.133,.94,gilt],
    [.167,.182,.18,.691,.132,.68,shadow],
    [.159,.174,.17,.684,.12,.71,shadow],
    [.151,.166,.146,.664,.092,.51,wool],
    [.139,.166,.137,.648,.073,.41,shadow],
    [.124,.161,.125,.65,.067,.69,linen],
    [.117,.16,.116,.664,.068,1,linen],
    [.099,.154,.101,.673,.064,1.13,linen],
    [.075,.142,.089,.67,.063,.61,linen],
    [.031,.066,.04,.62,.026,.2,shadow]
  ];
  const pos=[],uv=[],color=[],index=[],steps=96,col=new T.Color();
  for(const [j,[w,f,b,h,drop,light,dye]] of rows.entries()){
    for(let i=0;i<=steps;i++){
      const a=2*PI*(i/steps-.5),x=sin(a),z=cos(a);
      const drape=.5*sin(8*a+h*14)+.33*cos(11*a-h*7)+.17*sin(16*a+1.3);
      const fold=.008*drape+.003*cos(5*a+.3);
      const front=Math.max(0,z);
      const y=h-drop*front**3-.031*Math.min(0,z)+fold+.004*x;
      pos.push((w+fold)*x,y,(z>0?f+fold:b+fold)*z);
      uv.push(a*.91,h*6+fold);
      col.setHex(dye).multiplyScalar(light*(1+.202*drape));
      color.push(...col.toArray());
      const n=pos.length/3-1;
      if(i&&j)index.push(n-steps-2,n-steps-1,n,n-steps-2,n,n-1);
    }
  }
  const g=new T.BufferGeometry();
  for(const [key,data,size] of [['position',pos,3],['uv',uv,2],['color',color,3]])
    g.setAttribute(key,new T.Float32BufferAttribute(data,size));
  g.setIndex(index);
  g.computeVertexNormals();
  const cowl=new T.Mesh(g,material);
  cowl.name='Batlin’s cowl';
  cowl.position.copy(trunk.pivot).negate();
  cowl.castShadow=cowl.receiveShadow=true;
  trunk.add(cowl);
  return cowl;
}
