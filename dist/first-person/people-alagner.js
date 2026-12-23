import * as T from 'three';
import {cloth} from './people-cloth.js';
import {mergeGeometries} from './lib/utils/BufferGeometryUtils.js';

const {PI,sin,cos,abs,max}=Math;
const {smoothstep}=T.MathUtils;

// The original portrait of NPC 246 shows a long face under a russet
// hood. Reshape only his private copy of the villager head, before the
// lip seam and expression morphs are built.
export function ageScholar(g,material){
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),a=abs(x),y=p.getY(i),z=p.getZ(i);
    const front=smoothstep(z,.19,.42);
    const zone=(u,v,w,h)=>Math.exp(-(((a-u)/w)**2+((y-v)/h)**2))*front;
    const temple=zone(.382,.26,.103,.184),cheek=zone(.26,.036,.115,.08);
    const orbit=zone(.173,.194,.117,.048),jowl=zone(.25,-.245,.117,.17);
    const hair=smoothstep(y,.45,.85);
    p.setX(i,x*(1-.066*temple+.05*jowl-.11*hair));
    p.setY(i,y+(.19-y)*.29*orbit-.036*jowl-.014*zone(.166,.29,.15,.065)-.17*hair);
    p.setZ(i,z+.029*cheek-.032*zone(.256,-.093,.108,.137)-.016*orbit
      +.028*zone(0,.057,.073,.18)+.019*zone(.118,.083,.085,.036));
  }
  material.customProgramCacheKey=()=> 'alagner-face';
  material.onBeforeCompile=shader=>{
    const vary='varying vec3 sagePoint;\n';
    shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nsagePoint=position;');
    shader.fragmentShader=vary+`
      float pores(vec2 p) {
        vec3 f=fract(p.xyx*vec3(.1031,.1030,.0973));
        f+=dot(f,f.yzx+33.33);
        return fract((f.x+f.y)*f.z);
      }
      float crease(float d,float width,float blur) {
        float core=1.-smoothstep(0.,width+blur,abs(d));
        float rim=1.-smoothstep(0.,width+blur,abs(d+width*1.15));
        return (core-.48*rim)*width/(width+blur);
      }
    `+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 p=sagePoint;
      float x=abs(p.x),y=p.y;
      float aa=length(fwidth(p.xy));
      float skin=smoothstep(.2,.415,p.z)*(1.-smoothstep(.45,.62,y));
      float detail=1.-smoothstep(.008,.024,aa);
      float grain=pores(floor(p.xy*275.));
      float eye=length(vec2(x-.172,2.25*(y-.19)));
      float socket=1.-smoothstep(.08,.169,eye);
      float under=y-.086-2.4*(x-.18)*(x-.18);
      float wrinkles=(crease(under,.014,aa)+.62*crease(under+.032,.009,aa))
        *smoothstep(.065,.135,x)*(1.-smoothstep(.235,.318,x))*(1.-smoothstep(.142,.19,y));
      float crow=x-.274;
      wrinkles+=(crease(y-.185+.17*crow,.006,aa)+.77*crease(y-.176+.53*crow,.006,aa)
        +.76*crease(y-.197-.28*crow,.005,aa))*smoothstep(.0,.034,crow)*(1.-smoothstep(.04,.108,crow));
      float fold=x-.122+.51*(y+.076)+.91*pow(abs(y+.17),2.);
      wrinkles+=1.24*crease(fold,.017,aa)*smoothstep(-.34,-.225,y)*(1.-smoothstep(-.106,-.053,y));
      float brow=y-.369-.009*sin(16.*p.x+.55)+.005*cos(31.*x);
      wrinkles+=(crease(brow,.011,aa)+.82*crease(brow-.043+.012*sin(x*9.),.009,aa)
        +.45*crease(brow-.083,.009,aa))*(1.-smoothstep(.11,.314,x));
      wrinkles+=crease(x-.038-.26*(y-.32),.009,aa)*smoothstep(.243,.293,y)*(1.-smoothstep(.324,.41,y));
      float cheek=1.-smoothstep(.06,.17,length(vec2(x-.252,y-.024)));
      vec3 dye=diffuseColor.rgb;
      dye*=mix(vec3(1.),vec3(.68,.58,.56),socket);
      dye*=1.+cheek*vec3(.051,-.089,-.076);
      dye*=max(.49,1.-wrinkles*.43);
      vec2 mottling=p.xy*41.+.35*sin(p.yx*43.);
      float freckle=smoothstep(.76,.96,pores(floor(mottling)))*
        (1.-smoothstep(.08,.31,length(fract(mottling)-.5)));
      dye*=1.-.36*freckle*cheek*detail;
      float stubble=(1.-smoothstep(-.26,-.065,y))*smoothstep(.115,.213,length(vec2(x,2.*(y+.20))));
      dye=mix(dye,dot(dye,vec3(.25,.58,.17))*vec3(1.07,.96,.83),stubble*.39);
      dye*=1.+detail*(grain-.5)*(.1+.18*stubble);
      dye*=1.-.43*smoothstep(.32,.57,y)-.39*smoothstep(.263,.45,x)-.39*smoothstep(.32,.52,-y);
      diffuseColor.rgb=mix(diffuseColor.rgb,dye,skin);
    `);
  };
}

const wool=0x99462c,fold=0x612d23,ochre=0xc28245,gold=0xe5b665,lining=0x382324;
const pine=0x24454b,midnight=0x152936;
// From the facing under the brow, over the crown, then down the back.
// The folded inner edge shadows the temples, leaving the jaw uncovered.
function hood(){
  return cloth([
    [.053,.081,.072,.071,.34,lining],[.073,.094,.098,.096,.51,fold],
    [.079,.102,.124,.113,.65,fold],[.084,.104,.146,.122,.84,fold],
    [.093,.107,.168,.128,.79,fold],[.1,.119,.177,.132,.82,ochre],
    [.103,.122,.178,.136,1.14,gold],[.107,.126,.177,.139,.81,fold],
    [.112,.131,.175,.146,.87,wool],[.121,.14,.174,.15,1.18,wool],
    [.131,.145,.17,.166,.86,wool],[.141,.15,.163,.177,.61,fold],
    [.15,.157,.148,.205,.95,wool],[.157,.163,.122,.213,1.13,wool],
    [.165,.168,.082,.224,.95,wool],[.166,.167,.041,.236,.76,wool],
    [.164,.162,.001,.245,.93,wool],[.156,.157,-.045,.251,.89,wool],
    [.14,.15,-.084,.243,.86,wool],[.116,.132,-.123,.218,.8,wool],
    [.08,.1,-.159,.19,.76,wool],[.032,.06,-.177,.159,.75,wool],
    [.001,.001,-.179,.001,.65,fold]
  ],(a,[w,top,z,drop,light])=>{
    const x=sin(a),y=cos(a),front=smoothstep(z,.04,.178);
    const flutes=.43*sin(12*a+z*18)+.39*cos(8*a-z*12)+.15*cos(18*a);
    const rumple=flutes*(.011-.009*front)*(.6+.4*abs(x));
    const edge=.005*sin(3*a+.4)+.002*cos(7*a);
    const tuck=smoothstep(-y,.08,.71)*smoothstep(-z,.072,.15);
    return [x*(w+rumple)+.006*max(0,y),.794+y*((y>0?top:drop)+rumple)+edge,
      z+front*(.026*y-.018*x*x)+.004*flutes+.041*tuck,light*(1+.19*flutes)];
  });
}

// Width, front and back reach, shoulder height and front drop. The
// heavy russet collar overlaps a longer, contrasting lined mantle.
function mantle(){
  return cloth([
    [.083,.095,.091,.649,.018,.48,lining],
    [.156,.154,.154,.592,.086,.62,pine],
    [.229,.187,.198,.538,.113,.97,pine],
    [.315,.247,.217,.493,.133,.76,pine],
    [.357,.275,.239,.47,.124,1.02,pine],
    [.376,.29,.25,.437,.119,1.12,pine],
    [.389,.297,.255,.402,.112,.98,pine],
    [.39,.298,.256,.399,.112,.92,ochre],
    [.39,.298,.256,.396,.112,1.1,gold],
    [.391,.299,.257,.393,.112,.94,midnight,0],
    [.395,.3,.258,.367,.102,.94,midnight,1],
    [.395,.3,.258,.364,.102,.99,gold],
    [.395,.3,.258,.361,.102,.86,ochre],
    [.395,.299,.258,.354,.102,.76,pine],
    [.391,.294,.252,.352,.102,.59,midnight],
    [.348,.244,.208,.379,.102,.32,lining]
  ],drape);
}
function collar(){
  return cloth([
    [.073,.106,.105,.624,.056,.28,lining],
    [.152,.154,.155,.704,.04,.61,fold],
    [.176,.182,.18,.719,.051,.87,wool],
    [.181,.19,.186,.706,.062,1.24,wool],
    [.179,.187,.183,.681,.06,.58,fold],
    [.186,.194,.189,.679,.085,.68,wool],
    [.196,.203,.194,.668,.092,1.19,wool],
    [.199,.211,.196,.651,.1,.91,wool],
    [.192,.205,.193,.634,.101,.58,fold],
    [.21,.235,.205,.637,.12,.81,wool],
    [.248,.26,.221,.614,.131,1.15,wool],
    [.286,.279,.229,.59,.14,1.04,wool],
    [.319,.29,.237,.563,.143,.87,wool],
    [.321,.291,.238,.559,.143,.98,ochre],
    [.323,.292,.239,.555,.143,.77,fold,0],
    [.338,.303,.247,.525,.143,.87,fold,1],
    [.339,.303,.248,.522,.144,.97,gold],
    [.34,.303,.249,.519,.144,.81,ochre],
    [.342,.304,.25,.513,.144,.79,wool],
    [.342,.3,.248,.51,.144,.52,fold],
    [.303,.253,.208,.53,.148,.39,lining]
  ],(a,row)=>{
    const p=drape(a,row);
    const gather=smoothstep(row[3],.52,.647);
    p[1]+=.023*gather*sin(a*2+row[3]*19-1.54);
    p[2]+=.016*gather*cos(a*3+row[3]*13);
    return p;
  });
}
function drape(a,[w,f,b,h,drop,light]){
  const x=sin(a),z=cos(a),front=max(0,z);
  const pleat=.53*cos(13*a+1.8*sin(3*a)+h*4)+.37*sin(19*a-4*h)+.13*sin(25*a);
  const r=(.009+.008*h)*pleat*(1-.84*front**9);
  const center=.019*sin(a*3-h*7)*front;
  return [x*(w+r),h-front*front*drop+.36*r+center,z*((z>0?f:b)+r),
    light*(.95+.17*pleat-.22*front**113)];
}

// A couched double vine and alternating stitches follow the curved band.
// Mipmap the underlying wool normally and fade the threads at distance.
let swatch;
function embroidery(base){
  if(swatch)return swatch;
  swatch=base.clone();
  swatch.onBeforeCompile=shader=>{
    const vary='varying vec2 braid;\n';
    shader.vertexShader=vary+'attribute vec2 seam;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nbraid=seam;');
    shader.fragmentShader=vary+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float u=braid.x*32.,v=abs(braid.y-.5);
      float width=length(fwidth(vec2(u*.28,v)));
      float vine=abs(v-.256*abs(sin(u)));
      float silk=(1.-smoothstep(.034,.061+width,vine))*(.77+.23*cos(u*12.+v*7.));
      float stitch=smoothstep(.12,.32,cos(u*4.))*(1.-smoothstep(.021,.038+width,abs(v-.391)));
      float thread=max(stitch,silk)*(1.-smoothstep(.13,.45,width))*(1.-smoothstep(.447,.478,v));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.704,.382,.124),.82*thread);
    `);
  };
  return swatch;
}

// The woven cuffs and skirt border follow the sleeve vertices through
// every gesture. Their coordinates are local to the monk's original robe.
export const scholarPanel=`
  float x=abs(tailorPos.x),y=tailorPos.y;
  float cuff=y+.098-.48*(x-.325);
  float edge=y<-.4?y+.80:cuff;
  float zone=y<-.4?1.:smoothstep(.262,.287,x);
  float blur=length(fwidth(tailorPos.xy));
  float piping=1.-smoothstep(.0018,.003+blur,abs(abs(edge-.047)-.019));
  float strip=1.-smoothstep(.019,.021+blur,abs(edge-.047));
  base=mix(base,vec3(.039,.081,.083)*(.56+lum*3.2),zone*strip);
  base=mix(base,vec3(.49,.255,.097),piping*zone*.83);
`;

// The chased brass pin is a miniature star wheel with an enamel face,
// narrow engraved divisions and an offset silver disc under the pointer.
const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.39,metalness:.34});
function brooch(){
  const parts=[];
  function add(g,color){
    const c=new T.Color(color),rgb=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<rgb.length;i+=3)c.toArray(rgb,i);
    g.setAttribute('color',new T.BufferAttribute(rgb,3));
    parts.push(g);
  }
  const brass=0xc08844,silver=0xe5d8b7;
  const ring=(radius,gauge,z,color)=>add(new T.TorusGeometry(radius,gauge,6,36).translate(0,0,z),color);
  const disk=(x,y,z,r,h,color)=>add(new T.CylinderGeometry(r,r,h,36).rotateX(PI/2).translate(x,y,z),color);
  disk(0,0,0,.047,.014,0x654024);
  disk(0,0,.008,.043,.006,brass);
  disk(0,0,.012,.034,.003,0x18434d);
  ring(.046,.0026,.007,gold);
  ring(.034,.0015,.013,gold);
  ring(.041,.0009,.012,fold);
  for(let i=0;i<24;i++){
    const a=PI*i/12;
    add(new T.BoxGeometry(.0017,i%3?.003:.006,.0013).translate(0,.038,.012).rotateZ(a),i%3?fold:silver);
  }
  disk(.003,.01,.014,.013,.0018,silver);
  ring(.025,.0011,.016,brass);
  for(let i=0;i<8;i++){
    const r=i%2?.009:.016;
    add(new T.ConeGeometry(.004,r,4).translate(0,r*.5+.01,.017).rotateZ(i*PI/4),gold);
  }
  add(new T.BoxGeometry(.004,.071,.003).rotateZ(-.68).translate(0,0,.02),brass);
  add(new T.SphereGeometry(.006,10,6).translate(0,0,.022),gold);
  return mergeGeometries(parts).rotateX(-.36).translate(0,.427,.302);
}

export function scholarLayers(head,trunk,clothMaterial,geometry){
  // Take the monk's high yoke in underneath both fabrics. The hands,
  // hem and forearms retain the original rig and seated morphs.
  const p=geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);
    const fit=smoothstep(p.getY(i),.24+.082*smoothstep(abs(x),.15,.31),.474);
    p.setXYZ(i,x*(1-.24*fit),p.getY(i)-.067*fit,z*(1-.33*fit));
  }
  function piece(name,parent,g,m=clothMaterial){
    const item=new T.Mesh(g,m);
    item.name=name;
    item.position.copy(parent.pivot).negate();
    item.castShadow=item.receiveShadow=true;
    parent.add(item);
    return item;
  }
  const braid=embroidery(clothMaterial);
  return [piece('Scholar hood',head,hood()),piece('Shoulder cloth',trunk,mantle(),braid),
    piece('Folded collar',trunk,collar(),braid),piece('Fastening',trunk,brooch(),metal)];
}
