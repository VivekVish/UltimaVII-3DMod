import * as T from 'three';
import {gait} from './people-gait.js';
import {fallenCreature} from './people-fallen-creatures.js';
import {mouthCurve} from './people-mouth.js';

const {sin,cos,PI}=Math;
const grey=0xa29e98,light=0xbcb6af,dark=0x75716f,shade=0x514c49,rift=0x2a2929;
const sides=[-1,1];

// Granite in bind space. Flecks of mica and quartz stay fixed to the
// surface as the blocks rotate. Fade the finer grains at a distance.
const stone=new T.MeshStandardMaterial({vertexColors:true,roughness:.84});
stone.onBeforeCompile=s=>{
  const link='varying vec3 granitePoint;\n';
  s.vertexShader=link+s.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\ngranitePoint=position;');
  s.fragmentShader=link+`
    float grain(vec3 p){
      p=fract(floor(p)*vec3(.1031,.1071,.0973));
      p+=dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z)-.5;
    }
  `+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 p=granitePoint;
    float blur=length(fwidth(p));
    float g=grain(p*99.)+.62*grain(p*167.);
    float stratum=p.y*41.+18.*p.x+sin(29.*p.z)+sin(13.*p.y-20.*p.x);
    float seam=smoothstep(.94,1.,cos(stratum+.07*g));
    float fleck=grain(p*372.)*(1.-smoothstep(.002,.008,blur));
    float fissure=sin(9.*p.x+3.*p.y+4.*p.z+.38*sin(31.*p.y+8.*p.z)+.06*sin(139.*p.y));
    float split=(1.-smoothstep(.008,.029+blur*4.,abs(fissure+.03*g)))*
      smoothstep(.15,.8,cos(16.*p.y-13.*p.x+7.*p.z));
    diffuseColor.rgb*=.94+.06*sin(stratum*.52)-.19*seam-.63*split+
      .32*g*(1.-smoothstep(.007,.024,blur))+.43*fleck;
    diffuseColor.rgb+=vec3(.087,.075,.056)*smoothstep(.39,.5,fleck);
  `);
};
export const fallenGolem=()=>stone;

// Shape 1015 has a low, broad head seated between two great shoulder
// stones. The overhanging brows rise toward the centre of the face.
function face({bone,path,profile,oval},spine){
  const head=bone(spine,0,1810,98);
  profile(grey,[[1774,122,127,140,0,.57],[1828,205,179,140],
    [1940,252,212,130],[2023,255,204,116],[2159,231,205,116],
    [2222,175,162,119],[2247,104,99,114]],15);
  for(const k of sides){
    oval(dark,k*208,1977,115,62,108,116,9);
    oval(shade,k*98,1987,313,93,57,38,12);
    oval(0xa9a398,k*93,1981,347,48,19,11,12);
    oval(rift,k*90,1977,357,17,15,6);
    path(dark,[[k*39,1987,342,8],[k*76,2002,348,16],[k*114,1998,344,16],[k*160,1967,315,9]],9);
    path(light,[[k*9,2081,296,30],[k*51,2064,328,55],[k*132,2030,309,45],
      [k*204,2018,259,28],[k*241,2035,181,11]],8,1.27);
    path(grey,[[k*38,1969,337,9],[k*104,1958,340,15],[k*169,1963,302,13]],8);
    path(grey,[[k*78,1904,319,33],[k*148,1930,288,55],[k*217,1956,209,35]],8);
    path(dark,[[k*55,1913,347,5],[k*107,1880,344,10],[k*147,1825,311,3]],6);
  }
  profile(light,[[1899,39,33,352,0,.4],[1921,74,53,359],[1962,52,58,351],[2048,32,31,322]],8);
  path(grey,[[-135,1831,305,18],[-64,1862,336,28],[0,1869,341,37],
    [64,1862,336,28],[135,1831,305,18]],9);
  const jaw=bone(head,0,1851,145);
  profile(grey,[[1697,111,83,202,0,.53],[1723,161,124,208],
    [1791,193,148,202],[1824,143,149,202,0,.79]],11);
  path(rift,[[-133,1812,310,3],[-60,1836,348,10],[0,1843,356,12],
    [60,1836,348,10],[133,1812,310,3]],7);
  path(light,[[-109,1808,317,8],[0,1817,343,20],[109,1808,317,8]],8);
  return {head,jaw};
}

export function createGolem(rig,obj){
  const {bone,profile,path,oval}=rig,id=obj.id??0;
  const root=bone(null,0,987,0);
  profile(dark,[[789,164,124],[857,269,174],[981,289,187],[1074,223,149]],11);
  const spine=bone(root,0,1053,0);
  profile(dark,[[975,204,145],[1102,234,169],[1244,230,184],
    [1385,315,201],[1596,391,237],[1740,372,232,-30],[1867,208,172,-33]],13);
  for(const k of sides){
    path(grey,[[k*12,1792,-13,119],[k*169,1802,-38,153],[k*367,1702,-38,132]],10);
    profile(grey,[[1401,91,47,164,k*142,.47],[1445,143,94,168,k*158],
      [1548,198,124,159,k*181],[1663,187,113,156,k*193],[1741,122,82,128,k*229]],11);
    oval(grey,k*192,1614,-153,193,218,133,11);
    for(let i=0;i<3;i++)
      oval(i===2?dark:grey,k*(108+i*5),1116+i*112,138,114,78,70,9);
    path(dark,[[k*334,1497,67,44],[k*248,1383,124,58],[k*172,1175,127,29]],9);
  }
  const {head,jaw}=face(rig,spine),limbs=[];
  for(const k of sides){
    const x=k*175,hip=bone(root,x,987,0);
    profile(grey,[[521,106,111,0,x,.6],[642,132,164,14,x],
      [825,160,178,12,x],[930,137,143,0,x],[995,109,100,0,x]],11);
    const knee=bone(hip,x,548,0);
    oval(dark,x,542,4,119,131,125);
    oval(grey,x,542,103,103,115,66,8);
    profile(grey,[[109,83,88,0,x,.6],[213,106,114,0,x],
      [362,131,157,-24,x],[478,122,124,-11,x],[519,98,93,0,x]],9);
    const foot=bone(knee,x,120,0);
    profile(dark,[[1,134,181,56,x,.57],[41,154,199,56,x],
      [99,140,177,51,x],[170,87,94,0,x]],10);
    for(let i=-1;i<=1;i++)oval(grey,x+i*83,52,193-i*i*18,52,48,82,8);
    const shoulder=bone(spine,k*435,1703,0);
    oval(grey,k*465,1696,0,209,211,236,11);
    profile(grey,[[1207,102,103,0,k*517,.62],[1301,136,158,0,k*527],
      [1452,165,184,11,k*501],[1575,141,155,0,k*483],[1643,129,123,0,k*457]],10);
    const elbow=bone(shoulder,k*519,1225,0);
    oval(dark,k*519,1221,-14,121,129,139);
    profile(grey,[[796,92,102,0,k*545,.57],[902,118,128,0,k*554],
      [1087,152,169,0,k*551],[1171,144,136,0,k*532],[1214,98,84,0,k*523]],10);
    const hand=bone(elbow,k*545,821,0);
    oval(dark,k*544,788,0,89,105,101);
    oval(grey,k*540,711,0,101,115,127);
    for(let i=0;i<4;i++){
      const z=i*62-85,y=503+11*(i-2)**2;
      path(grey,[[k*578,690,z,38],[k*587,589,z,37],[k*557,y,z,31],[k*508,y-14,z,23]],8);
    }
    path(grey,[[k*509,744,75,52],[k*460,680,111,44],[k*448,620,95,33]],9);
    limbs.push({k,hip,knee,foot,shoulder,elbow,hand});
  }

  const mesh=rig.finish({padding:.72}),group=new T.Group();
  mesh.material=stone;
  group.add(mesh);
  // Break up the regular rings into uneven facets. Use the bind point
  // rather than a random seed so every view of the sculpture agrees.
  const {position:p,color:c}=mesh.geometry.attributes;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const a=sin(x*91+y*58-z*31),b=cos(x*74-y*32+z*49);
    const chip=y>1.79&&z>.22?.003:.009;
    p.setXYZ(i,x+chip*a,y+Math.min(.35*y,chip)*b,z+chip*a*b);
    const v=.97+.105*a+.073*b;
    c.setXYZ(i,c.getX(i)*v,c.getY(i)*v,c.getZ(i)*v);
  }
  mesh.geometry.computeVertexNormals();
  const expression=obj.remains?null:mouthCurve(mesh,1.838,.128,.259,head,jaw);
  const step=gait(id,1,.439,.428,{center:.07,length:.205,narrow:.028,width:1});
  let fallen=obj.remains||obj.hp<=0?1:0,last=0;
  group.userData.eyeHeight=1.94;
  group.userData.animate=(t,walking,speech,frame,framed,context)=>{
    const variant=(context?.actor??obj).fallVariant;
    if(variant!=null){
      expression?.(0);
      fallenCreature(variant,root,spine,head,limbs,.285,{bulky:true});
      head.rotation.x=[-.62,-.38,-.71][variant>>1];
      jaw.rotation.x=.06;
      return;
    }
    const dt=T.MathUtils.clamp(t-last,0,.12);
    last=t;
    fallen=T.MathUtils.damp(fallen,obj.remains||(context?.actor?.hp??obj.hp)<=0?1:0,8,dt);
    const g=step(t,walking,context?.move),sway=sin(t*1.34+id),rise=1-fallen;
    const {wind=0,thrust=0,flinch=0}=context?.battle??{};
    root.rotation.x=-PI*.5*fallen;
    root.position.set(g.shift*rise,(.987-g.dip)*rise+.284*fallen,0);
    spine.rotation.set((.074+.013*sway+.12*thrust-.16*flinch)*rise,.13*g.swing,.046*g.swing);
    const cue=context?.delivery,sigh=cue?.sigh||0;
    expression?.(rise*(cue?.smile||0));
    head.rotation.set((.215+.023*sway-(framed?.08:0)+.24*(cue?.pitch||0)+.066*sigh)*rise,
      (.054*sway+.27*(cue?.shake||0))*rise,.055+.15*(cue?.tilt||0)*rise);
    jaw.rotation.x=((speech||0)*(.13+.035*sin(t*17))+.091*sigh)*rise;
    for(const {k,hip,knee,foot,shoulder,elbow,hand} of limbs){
      const leg=g.legs[k>0?1:0],strike=k>0?.22:1;
      hip.rotation.x=leg.thigh*rise-.25*fallen;
      knee.rotation.x=leg.shin*rise+.42*fallen;
      knee.position.x=-g.shift-k*.028*leg.narrow;
      foot.rotation.x=leg.foot*rise;
      shoulder.rotation.set((-.104+.38*k*g.swing+.022*sway-strike*(1.12*wind+1.29*thrust))*rise,
        -.09*k,k*(.048+.39*fallen+.19*wind));
      elbow.rotation.x=(-.24-.13*g.run-.38*wind+.17*thrust)*rise-.11*fallen;
      hand.rotation.z=.07*k;
    }
  };
  group.userData.dispose=()=>{mesh.skeleton.dispose();mesh.geometry.dispose();};
  group.userData.animate(0,false);
  return group;
}
