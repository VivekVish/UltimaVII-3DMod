import * as T from 'three';
import {cloth} from './people-cloth.js';
import {construction,batchGeometry} from './arch-geometry.js';

const {abs,sin,cos,exp}=Math;
const smooth=T.MathUtils.smoothstep;

// The smith stands off-centre in the donor mesh. Fold its welded braids
// under the bib, then taper the collar inwards without cutting the sleeves.
export function smithNeck(g){
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)-.102,y=p.getY(i),z=p.getZ(i)+.208;
    if(y<.115)continue;
    const beard=smooth(y,.115,.215)*(1-smooth(abs(x),.228,.26))*smooth(z,.095,.144);
    const neck=smooth(y,.441,.632);
    p.setXYZ(i,.102+x*(1-.56*neck),y-.039*neck,-.208+(z-.137*beard)*(1-.53*neck));
  }
}

export function zornFace(g,material){
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const top=smooth(y,.47,.86),front=smooth(z,.18,.42);
    const brow=exp(-(((abs(x)-.17)/.16)**2+((y-.287)/.075)**2))*front;
    const nose=exp(-((x/.087)**2+((y-.007)/.132)**2))*front;
    const throat=smooth(-y,.456,.654);
    const jaw=smooth(-y,.271,.509)*(1-throat)*smooth(z,.03,.441);
    const cheeks=exp(-(((abs(x)-.28)/.15)**2+((y+.04)/.15)**2))*front;
    p.setXYZ(i,x*(1.055-.153*top+.254*nose+.076*cheeks-.29*throat),
      y-.103*top-.034*brow-.062*jaw,z*(1-.34*throat)+.037*brow-.168*top+.038*cheeks+.045*jaw);
  }
  material.customProgramCacheKey=()=>'zorn-face';
  material.onBeforeCompile=shader=>{
    // Sample the unmorphed surface so the hair follows the opening jaw
    // and the pigment rides the eyelids as he blinks.
    const attr='varying vec3 smithPoint;\n';
    shader.vertexShader=attr+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nsmithPoint=position;');
    shader.fragmentShader=attr+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 p=smithPoint;
      float x=abs(p.x),y=p.y,z=p.z;
      float front=smoothstep(.09,.29,z);
      float cheek=1.-smoothstep(.045,.188,length(vec2(x-.258,y+.038)));
      float eye=length(vec2(x-.209,(y-.187)*1.4));
      float brow=1.-smoothstep(.008,.036,abs(y-.231-.021*sin(11.*x-.68)));
      vec2 cell=floor((p.xy+vec2(.61,-.37)*z)*225.);
      vec3 hash=fract(cell.xyx*vec3(.1031,.103,.0973));
      hash+=dot(hash,hash.yzx+33.33);
      float pore=fract((hash.x+hash.y)*hash.z)-.5;
      float detail=1.-smoothstep(.53,1.71,225.*length(fwidth(p)));
      float beardLine=-.369+.159*smoothstep(.102,.41,x)+.414*(1.-smoothstep(.087,.343,z));
      float edge=smoothstep(.012-.163*x,.17-.215*x,z)*(1.-smoothstep(.49,.628,-y));
      float t=atan(p.x,z+.05)+.023*sin(y*18.+p.x*3.)+.18*p.x*y;
      t+=.007*sin(t*42.+cos(31.*y+t*9.))+.003*sin(79.*y+t*53.);
      float strand=.48*sin(t*382.)+.32*sin(t*237.+1.8*cos(y*16.+t*7.))+.2*sin(t*664.);
      float hair=edge*(1.-smoothstep(beardLine-.045,beardLine+.043,y+.022*strand+.033*pore*detail));
      float crease=sin(y*137.+.77*sin(p.x*16.)+.36*sin(p.x*47.)+.48*cos(y*61.+p.x*21.));
      float forehead=smoothstep(.289,.363,y)*(1.-smoothstep(.406,.55,y))*(1.-smoothstep(.197,.34,x));
      float stain=.53+.23*sin(43.*p.x+32.*y+sin(51.*y))+.18*cos(67.*y+sin(z*81.));
      vec3 base=diffuseColor.rgb;
      vec3 tan=base*vec3(.895,.866,.825);
      tan*=vec3(1.)+cheek*vec3(.097,-.169,-.158);
      tan*=1.-.36*stain*smoothstep(.174,.387,x)-.26*(1.-smoothstep(.062,.159,eye));
      tan*=1.-.74*brow*smoothstep(.015,.108,x)*(1.-smoothstep(.27,.374,x));
      tan*=1.+.162*pore*detail-.147*forehead*pow(max(crease,0.),5.);
      float iris=1.-smoothstep(.034,.047,eye);
      tan=mix(tan,vec3(.085,.029,.009)*(.35+2.7*base.g)*smoothstep(.008,.017,eye),iris);
      float glint=1.-smoothstep(.001,.006,length(vec2(p.x-sign(p.x)*.209-.009,y-.193)));
      tan+=vec3(.62,.42,.24)*glint;
      vec3 bristles=vec3(.022,.011,.007)*(.63+.8*base.r+.4*strand+.32*pore*detail+.19*sin(t*92.));
      diffuseColor.rgb=mix(mix(base,tan,front),bristles,hair);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float sweat=front*(1.-hair)*(1.-smoothstep(.46,.584,y));
      float temple=smoothstep(.245,.346,x)*smoothstep(-.01,.29,y);
      roughnessFactor=mix(roughnessFactor,.477+.057*stain+.09*detail*pore-.129*temple,sweat);
    `);
  };
}

const skin=new T.MeshStandardMaterial({vertexColors:true,roughness:.67});
const steel=new T.MeshStandardMaterial({vertexColors:true,metalness:.49,roughness:.39});

// Roll the leather over the shoulder and down to the back of the apron.
// The bib has to meet both the belt he wears while working and the
// original pocket when the sleeves are restored off duty.
function harness(wear,fabric){
  const hardware=construction();
  const hide=0x573325,welt=0x87543a;
  const bib=cloth([
    [.065,.207,.021,.54,0,hide],[.135,.25,.058,.77,0,hide],
    [.19,.247,.076,.94,0,hide],[.253,.236,.082,1,0,hide],
    [.34,.224,.072,.93,0,hide],[.403,.214,.061,.89,0,hide],
    [.419,.215,.059,.73,0,hide],[.421,.216,.063,1,0,welt],
    [.431,.215,.061,.96,0,welt],[.434,.21,.056,.69,0,hide],
    [.434,.201,.028,.4,0,hide]
  ],(a,[y,w,z,l])=>{
    const u=a/Math.PI,x=u*w;
    const fold=.004*sin(x*31+10*y)+.0014*sin(x*97-9*y);
    return [.102+x,y+.013*u*u,z-x*x*1.39+fold-.074*smooth(abs(u),.914,1),l+17*fold];
  });
  wear('Leather bib',bib,fabric);
  for(const s of [-1,1]){
    const rows=[
      [.344,.161,.053,.52,0,hide],[.352,.164,.054,1,0,welt],[.358,.164,.055,1,0,hide],
      [.416,.168,.046,.89,0,hide],[.44,.17,.039,1,0,hide],[.468,.175,.021,.85,0,hide],
      [.526,.192,-.024,.97,0,hide],[.582,.203,-.098,1,0,hide],
      [.619,.204,-.188,.84,0,hide],[.637,.201,-.239,1,0,hide],
      [.653,.197,-.288,.88,0,hide],[.65,.19,-.351,.95,0,hide],
      [.623,.184,-.406,.93,0,hide],[.577,.179,-.444,.9,0,hide],
      [.53,.174,-.463,.91,0,hide],[.486,.166,-.485,.79,0,hide],
      [.452,.16,-.51,.82,0,hide],[.398,.156,-.52,.65,0,welt],[.391,.154,-.48,.55,0,hide]];
    const strap=cloth(rows,(a,[y,x,z,l])=>{
      const u=a/Math.PI,offset=u*.036,roll=smooth(abs(u),.8,1);
      const bend=smooth(z,-.423,-.134);
      return [.102+s*(x+offset),y-(.44*offset+.011*roll)*sin(Math.PI*bend),
        z+.23*offset-.688*offset*bend-.014*roll*(2*bend-1),l+.18*cos(u*7)-roll*.43];
    });
    wear('Apron strap',strap,fabric);
    hardware.origin(.102+s*.169,.443,.047,.43*s);
    for(const k of [-1,1]){
      hardware.beam('iron',0xaca091,0,.032*k,-.008*k,.086,.009,.012,0,-.18);
      hardware.beam('iron',0x988f85,.038*k,0,0,.01,.066,.011,0,-.24);
      hardware.ball('iron',0xc09760,0,.031*k-.038,.012-.008*k,.016,.016,.008);
    }
    hardware.beam('iron',0x877665,0,.015,.004,.008,.043,.007,0,-.18);
    hardware.ball('iron',0xc8bda4,0,.028,.004,.012,.012,.009);
  }
  wear('Steel buckles',batchGeometry(hardware.finish()[0]),steel);
}

export function smithLayers(trunk,fabric,tint=0xffffff){
  const layers=[];
  function wear(name,geometry,material){
    const mesh=new T.Mesh(geometry,material);
    mesh.name=name;
    mesh.position.copy(trunk.pivot).negate();
    mesh.castShadow=mesh.receiveShadow=true;
    trunk.add(mesh);
    layers.push(mesh);
  }
  wear('Smith collar',cloth([
    [.228,.274,.211,.47,-.209,0x281c17],[.308,.348,.251,.73,-.209,0x32241f],
    [.351,.36,.263,.81,-.209,0x342621],[.404,.365,.261,.97,-.212,0x312925],
    [.438,.381,.251,.92,-.214,0x2c2420],[.472,.389,.242,.97,-.215,0x332923],
    [.506,.387,.231,.91,-.218,0x342923],[.549,.366,.217,.97,-.223,0x342923],
    [.59,.296,.182,1,-.224,0x2b211d],[.603,.217,.173,1,-.222,0x3e3027],
    [.607,.206,.17,.96,-.222,0x231d1b],[.612,.209,.169,1,-.222,0x5a4739],
    [.622,.2,.163,1,-.222,0x372a23],[.63,.18,.159,.68,-.222,0x362c25],
    [.624,.083,.079,.39,-.215,0x281c17]
  ],(a,[y,w,d,light,z])=>{
    const fold=sin(22*a+y*14)+.55*sin(12*a-y*24)+.41*cos(31*a);
    return [.102+w*sin(a),y-.049*cos(a)+.0015*fold,z+d*cos(a),light+.044*fold];
  }),fabric);
  const neck=cloth([
    [.544,.131,.117,.53,-.218,0xb87c5b],[.585,.136,.117,.95,-.215,0xbc7d5b],
    [.622,.145,.127,.85,-.212,0xb87959],[.645,.123,.114,.85,-.204,0xb87756],
    [.678,.102,.109,.73,-.193,0xac6c49],[.713,.094,.105,.58,-.184,0x925340],
    [.764,.054,.058,.35,-.176,0x623225]
  ].reverse(),(a,[y,w,d,light,z])=>{
    const l=sin(a),r=cos(a),tendon=exp(-(((abs(a)-.65-3*(y-.66))/.22)**2));
    const throat=exp(-((a/.14)**2));
    return [.102+l*w,y-.048*r*(1-smooth(y,.585,.717)),z+r*(d+.011*tendon+.004*throat),
      light+.108*tendon-.109*throat-.223*r*smooth(y,.60,.655)+.019*sin(8*a+280*y)];
  });
  const color=neck.attributes.color,tone=new T.Color(tint);
  for(let i=0;i<color.count;i++)
    color.setXYZ(i,color.getX(i)*tone.r,color.getY(i)*tone.g,color.getZ(i)*tone.b);
  wear('Smith neck',neck,skin);
  harness(wear,fabric);
  return layers;
}
