import * as T from 'three';
import {cloth} from './people-cloth.js';

const {sin,cos,abs,max}=Math;
const pine=0x40543a,moss=0x576743,fold=0x2c3c30,hide=0x674129,linen=0xb19861;

// The hood turns with the head. Its opening follows the cheeks then
// flares above the eyebrows. Keep the tail inside the archer's quiver.
export function rangerHood(head,material){
  const g=cloth([
    [.068,.082,.094,.114,.36,fold],[.081,.091,.128,.119,.48,fold],
    [.087,.096,.151,.121,.65,fold],[.091,.098,.166,.124,.75,hide],
    [.094,.101,.172,.128,1.04,hide],[.097,.104,.173,.13,.92,moss],
    [.1,.107,.172,.133,.75,pine],[.102,.109,.171,.135,1.03,linen],
    [.104,.111,.17,.137,.64,hide],[.11,.12,.166,.142,.97,pine],
    [.12,.136,.157,.15,1.12,moss],[.124,.144,.141,.155,.75,pine],
    [.134,.153,.128,.164,1,pine],[.144,.161,.101,.176,1.08,pine],
    [.147,.166,.068,.191,.85,pine],[.15,.166,.018,.197,.91,pine],
    [.14,.155,-.035,.19,1,pine],[.13,.142,-.064,.178,.85,pine],
    [.111,.123,-.097,.165,.96,pine],[.093,.104,-.124,.141,.81,pine],
    [.064,.078,-.151,.113,.78,fold],[.029,.051,-.165,.082,.77,fold],
    [.001,.001,-.173,.001,.48,fold]
  ],(a,[w,h,z,drop,light])=>{
    const x=sin(a),y=cos(a),front=T.MathUtils.smoothstep(z,.036,.168);
    const crease=.49*sin(8*a-z*14)+.32*sin(11*a+z*23)+.18*cos(17*a);
    const ripple=crease*(.014-.011*front);
    const peak=max(0,y)**9;
    return [x*(w+.7*ripple)+.005*peak,.791+y*((y>0?h:drop)+.68*ripple)+.014*peak+.003*sin(3*a),
      z+front*(.03*peak-.026*x*x-.019*max(0,-y)),light*(1+.18*crease)];
  });
  const hood=new T.Mesh(g,material);
  hood.name='Ranger hood';
  hood.position.copy(head.pivot).negate();
  hood.castShadow=hood.receiveShadow=true;
  head.add(hood);
  return hood;
}

// Face 3 wears a red kerchief. Fold it down over the temples and
// gather the excess beneath the hood, clear of the animated brows.
export function rangerBand(head,material){
  const deep=0x691c18,red=0xa42b1f,light=0xc3422e;
  const g=cloth([
    [.845,.083,.085,.46,0,deep],[.848,.099,.102,.71,0,deep],
    [.852,.105,.111,.95,0,red],[.855,.107,.113,1.04,0,light],
    [.86,.108,.113,.72,0,red],[.863,.107,.11,.6,0,deep],
    [.866,.106,.112,.94,0,red],[.875,.106,.115,1.11,0,red],
    [.882,.107,.114,.94,0,red],[.887,.106,.112,.8,0,red],
    [.894,.104,.112,.95,0,red],[.902,.102,.113,.94,0,red],
    [.911,.098,.108,.78,0,deep],[.915,.082,.09,.38,0,deep]
  ],(a,[y,w,d,shade])=>{
    const f=cos(a),x=sin(a),warp=.003*cos(5*a+y*98)+.002*sin(7*a+y*18)
    const tuck=T.MathUtils.smoothstep(y,.869,.917)
    return [w*x*(1-.21*tuck-.044*x*x),y+.012*x-.019*(1-f)+warp-.009*tuck,
      .055+f*(d+.002*sin(4*a+y*71)-.014*tuck),shade]
  });
  const band=new T.Mesh(g,material);
  band.position.copy(head.pivot).negate();
  band.name='Red kerchief';
  band.castShadow=band.receiveShadow=true;
  head.add(band);
  return band;
}

const whiskers=new T.MeshStandardMaterial({vertexColors:true,roughness:.84,side:T.DoubleSide});

// Two curved banks of hair follow the upper lip. Taper small groups of
// strands at the bottom edge and leave the mouth free to speak.
export function rangerMoustache(head){
  const positions=[],colors=[],triangles=[];
  const shade=new T.Color();
  for(const side of [-1,1]){
    for(let i=0;i<=96;i++){
      const u=i/96,base=positions.length/3;
      const ridge=.0005*sin(2.4*i)+.00025*cos(7*i+side);
      for(let j=0;j<=8;j++){
        const v=j/8,arch=sin(Math.PI*v);
        const x=u*(.031+.009*v)+.0007*(1-u)*(1+v);
        const root=.769-.012*u**2-.001*cos(6*u);
        const hem=.751-.01*u**3+.001*cos(11*u)+.0012*sin(i*3+side);
        const z=.16-.018*(x/.041)**2+.004*(1-u)+.005*arch+ridge;
        positions.push(side*x,root*(1-v)+hem*v,z-.0035*(1-arch)**6-.003*u**8);
        shade.setHex(j<3?0x86522b:0xb27a42).multiplyScalar((.64+.43*arch)*(1+ridge*365-.17*u));
        colors.push(shade.r,shade.g,shade.b);
        if(i&&j){
          const k=base+j;
          triangles.push(k-10,k-1,k,k-10,k,k-9);
        }
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setIndex(triangles);
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.computeVertexNormals();
  const item=new T.Mesh(g,whiskers);
  item.name='Moustache';
  item.position.copy(head.pivot).negate();
  item.castShadow=item.receiveShadow=true;
  head.add(item);
  return item;
}

// Work on the individual portrait instance. The colour and wear on his
// cheeks must follow the skin through speech and facial expressions.
export function rangerFace(g,material){
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const hair=T.MathUtils.smoothstep(y,.45,.78);
    const front=T.MathUtils.smoothstep(z,.19,.45);
    const brow=Math.exp(-(((abs(x)-.195)/.142)**2+((y-.288)/.069)**2))*front;
    const jaw=T.MathUtils.smoothstep(-y,.098,.341);
    p.setXYZ(i,x*(1-.11*hair+.055*jaw),y-.072*hair-.022*brow,z+.019*brow-.058*hair);
  }
  material.customProgramCacheKey=()=>'shamino-face';
  material.onBeforeCompile=shader=>{
    const attr='varying vec3 rangerPoint;\n';
    shader.vertexShader=attr+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nrangerPoint=position;');
    shader.fragmentShader=attr+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 p=rangerPoint;
      float x=abs(p.x),y=p.y;
      float front=smoothstep(.11,.32,p.z);
      float beard=smoothstep(.06,.29,-y)*smoothstep(.139,.22,length(vec2(x,(y+.204)*2.6)));
      float cheek=1.-smoothstep(.033,.16,length(vec2(x-.26,y+.001)));
      float shadow=smoothstep(.213,.441,y)+.6*smoothstep(.275,.483,x);
      float brow=1.-smoothstep(.006,.047,abs(y-.257-.024*sin(11.*x-.73)));
      vec2 cell=p.xy*124.+.32*sin(p.yx*80.);
      float aa=1.-smoothstep(.28,1.25,length(fwidth(cell)));
      vec3 grain=fract(floor(cell).xyx*vec3(.129,.103,.174));
      grain+=dot(grain,grain.yzx+33.33);
      float freckles=fract((grain.x+grain.z)*grain.y);
      vec2 offset=.38*(fract(grain.xy*grain.zy)-.5);
      float dotMask=1.-smoothstep(.031,.36,length(fract(cell)-.5+offset));
      float detail=(freckles-.49)*.065-dotMask*step(.63,freckles)*(.18*cheek+.32*beard);
      vec3 colour=diffuseColor.rgb;
      colour*=vec3(.972,1.051,1.128)+cheek*vec3(.023,-.046,-.064);
      colour*=1.-.4*shadow-.36*brow*smoothstep(.024,.103,x)+detail*aa;
      colour=mix(colour,dot(colour,vec3(.3,.52,.18))*vec3(1.17,.94,.75),.53*beard);
      diffuseColor.rgb=mix(diffuseColor.rgb,colour,front);
    `);
  };
}
