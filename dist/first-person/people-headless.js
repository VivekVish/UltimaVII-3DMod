import * as T from 'three';
import {gait} from './people-gait.js';
import {isProne} from './people-stance.js';
import {fallenCreature} from './people-fallen-creatures.js';

// Shape 514 has a continuous sloping back between the shoulders. Its
// hunched silhouette and very long arms are visible even in the small
// north and south walking frames. There is no neck joint.
const {sin,cos}=Math;
const hide=new T.MeshStandardMaterial({vertexColors:true,roughness:.78});
hide.onBeforeCompile=program=>{
  const link='varying vec3 grainPoint;\n';
  program.vertexShader=link+program.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\ngrainPoint=position;');
  program.fragmentShader=link+`
    float pore(vec3 p){
      p=fract(p*vec3(.1031,.1071,.0973));
      p+=dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z);
    }
    float freckles(vec3 p){
      vec3 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
      return mix(mix(mix(pore(a),pore(a+vec3(1,0,0)),b.x),
                     mix(pore(a+vec3(0,1,0)),pore(a+vec3(1,1,0)),b.x),b.y),
                 mix(mix(pore(a+vec3(0,0,1)),pore(a+vec3(1,0,1)),b.x),
                     mix(pore(a+vec3(0,1,1)),pore(a+1.),b.x),b.y),b.z)-.5;
    }
  `+program.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 p=grainPoint*vec3(34.,22.,34.);
    float nap=freckles(p*vec3(5.,1.9,5.))*(1.-smoothstep(.10,.46,length(fwidth(p))));
    diffuseColor.rgb*=1.+.43*freckles(p)+.62*nap+.29*freckles(p*.36);
  `);
};

export function createHeadless(rig,obj){
  const {bone,profile,oval,path}=rig;
  const id=Math.abs(obj.id??1),tone=id%4,phase=id*2.31;
  const russet=[0x975c41,0x805039,0x9d6848,0x794a36][tone];
  const warm=[0xab7553,0x936347,0xb77d57,0x926046][tone];
  const umber=0x59362a,claw=0x9e8862,pelt=0x4e392b;
  const scale=.965+.054*cos(phase),width=1+.082*sin(phase);
  const root=bone(null,0,852,0);
  profile(pelt,[[711,159,129,0,0,.59],[754,186,139],[833,190,147],[901,166,132],[928,151,116]],16,.033);
  // Unequal strips of dark, weathered hide hang over the hips.
  for(const k of [-1,1])for(let i=-3;i<=3;i++){
    const x=i*41,z=k*(130-i*i*4),y=670+8*i*i+26*sin(i*7.32+phase);
    profile((i+tone)%2?0x604431:pelt,[[y,6,6,z+k*27,x-11,.61],
      [y+57,28,12,z+k*24,x-4,.89],[809,36,17,z+k*16,x],[896,32,13,z,x,.66]],7);
  }
  profile(umber,[[866,186,147,0,0,.65],[875,190,149],[923,176,143],[932,165,131]],18);
  for(const y of [878,891,909])profile(0x96734f,[[y,188,149,0,0,.53],[y+5,190,151],[y+10,186,147]],22);
  oval(pelt,-91,887,135,29,24,26);
  path(0x826047,[[-90,890,148,12],[-115,826,153,8],[-103,776,155,3]]);

  const back=bone(root,0,917,0);
  profile(russet,[[863,157,118,0,0,.63],[937,156,118,-5,0,.85],
    [1010,175,133,-12],[1102,213,151,-9],[1196,242,173,-6],[1266,260,163,-14],
    [1330,253,132,-27],[1364,221,98,-24],[1383,155,68,-17],
    [1391,86,34,-12],[1393,18,9,-10]],22);
  // A broad ridge of muscle bridges the two high shoulder blades.
  for(const k of [-1,1]){
    path(russet,[[0,1356,-35,37],[k*92,1354,-33,63],[k*213,1351,-19,91],[k*276,1337,3,72]],12,1.26);
    oval(russet,k*116,1244,-135,116,127,58,15);
    oval(russet,k*110,1211,91,133,105,84,15);
    path(russet,[[k*14,1294,118,13],[k*87,1310,110,22],[k*172,1327,86,22],[k*247,1331,53,17]],10);
    for(let j=0;j<3;j++){
      const y=1110-62*j;
      oval(russet,k*48,y,110-j*8,57-j*4,50,36,11);
      path(russet,[[k*(195-j*13),y+33,34,18],[k*(152-j*12),y+6,86,19],[k*101,y-25,100-j*6,8]],8);
    }
  }
  for(let j=0;j<6;j++)oval(umber,0,1113+j*48,-154-22*sin(j*.67),15,22,13,8);
  const limbs=[];
  for(const k of [-1,1]){
    const hip=bone(root,k*116,852,0);
    const x=k*116;
    profile(russet,[[463,62,70,6,x,.59],[490,80,78,19,x,.89],[569,93,105,16,x],
      [670,110,121,4,x],[756,111,124,-4,x],[839,87,96,-13,x,.75]],13);
    oval(warm,x,486,61,68,72,48);
    const knee=bone(hip,x,469,0);
    profile(russet,[[83,43,51,-8,x,.58],[143,51,55,-16,x],[260,67,83,-28,x],
      [351,83,96,-34,x],[405,77,83,-16,x],[483,69,72,0,x,.68]],13);
    path(umber,[[x,105,34,11],[x+k*24,264,48,19],[x+k*29,397,42,13]],8);
    const foot=bone(knee,x,91,0);
    profile(umber,[[4,80,131,46,x,.42],[21,89,147,48,x,.78],[54,83,136,41,x],[98,53,85,8,x],[125,44,45,-12,x]],13);
    for(let j=-2;j<=2;j++){
      const z=196-j*j*7;
      oval(russet,x+31*j,28,z-19,20,23,45,8);
      path(claw,[[x+31*j,32,z+4,11],[x+32*j,24,z+26,8],[x+32*j,13,z+32,1]]);
    }
    const shoulder=bone(back,k*271,1318,0);
    oval(russet,k*278,1312,3,112,126,125,16);
    profile(russet,[[937,60,67,1,k*306,.72],[988,70,78,0,k*311],[1088,88,104,0,k*308],
      [1152,93,111,8,k*301],[1240,81,88,0,k*289],[1315,76,81,0,k*279]],13);
    oval(warm,k*303,1132,63,71,127,62,12);
    const elbow=bone(shoulder,k*306,953,0);
    oval(umber,k*306,956,-20,70,83,79);
    profile(russet,[[577,46,49,0,k*306],[657,60,62,2,k*310],[791,87,92,5,k*320],
      [859,92,99,0,k*317],[923,79,85,0,k*310],[973,58,58,2,k*306]],13);
    for(let j=-1;j<=1;j++)path(umber,[[k*301+j*22,586,39,6],[k*312+j*29,739,67,9],[k*318+j*32,864,76,5]],7);
    const hand=bone(elbow,k*306,598,0);
    oval(russet,k*306,542,15,61,99,77,12);
    for(let j=0;j<4;j++){
      const z=j*36-38,h=383+13*(j-2)**2;
      path(russet,[[k*334,532,z,23],[k*339,463,z*1.2,21],[k*310,h+29,z*1.32,18],[k*284,h,z*1.3,12]],9);
      path(claw,[[k*291,h+7,z*1.3,12],[k*268,h-7,z*1.27,8],[k*248,h-3,z*1.2,1]]);
    }
    path(warm,[[k*288,569,63,34],[k*253,516,89,28],[k*245,476,69,18],[k*248,466,51,9]],9);
    limbs.push({k,hip,knee,foot,shoulder,elbow,hand});
  }
  const mesh=rig.finish({padding:.65}),group=new T.Group();
  mesh.material=hide;
  mesh.scale.set(scale*width,scale,scale);
  group.add(mesh);
  const step=gait(id,scale,.383,.378,{width:scale*width,center:.069,length:.157,narrow:.032});
  const side=id%2?1:-1;
  let collapse=isProne(obj)?1:0,previous;
  group.userData.animate=(t,walking,speech,frame,framed,context)=>{
    const variant=(context?.actor??obj).fallVariant;
    if(variant!=null){
      fallenCreature(variant,root,back,null,limbs,.198);
      back.scale.setScalar(1);
      return;
    }
    const dt=T.MathUtils.clamp(t-(previous??t),0,.12);
    previous=t;
    collapse=T.MathUtils.damp(collapse,isProne(context?.actor??obj)?1:0,8,dt);
    const g=step(t,walking,context?.move),breath=sin(t*2.5+phase);
    const {wind=0,thrust=0,flinch=0}=context?.battle??{};
    const near=T.MathUtils.smoothstep(5-(context?.distance??20),0,2.5);
    const fall=T.MathUtils.smoothstep(collapse,0,1)*Math.PI*.5;
    root.rotation.x=-fall;
    root.position.set(g.shift,(.852-g.dip)*cos(fall)+.204*sin(fall),0);
    back.rotation.set(.146+.062*g.weight+.037*breath+.19*thrust-.15*flinch,
      .12*g.swing+.08*sin(t*1.45+phase)+side*(.26*wind-.38*thrust),.049*cos(phase+t*1.4)+.13*flinch);
    back.scale.set(1+.014*breath,1,.995+.031*breath);
    for(const {k,hip,knee,foot,shoulder,elbow,hand} of limbs){
      const leg=g.legs[k>0?1:0],swing=k*g.swing;
      hip.rotation.x=leg.thigh;
      knee.rotation.x=leg.shin;
      knee.position.x=-g.shift-k*.029*leg.narrow;
      foot.rotation.x=leg.foot;
      const reach=k===side?1:.24;
      shoulder.rotation.set(-.26+swing*.46+.062*breath-.17*near-reach*(.87*wind+1.18*thrust),
        k*(.036+.24*thrust),k*(.16+.05*breath+.24*near+.41*wind-.19*thrust));
      elbow.rotation.x=-.34-.12*near-.17*g.run-.31*wind+.29*thrust;
      hand.rotation.set(.18-.21*thrust,.2*k,.17*k*sin(phase+t*2+k));
      if(collapse>.001){
        // Knees buckle as the torso rolls back. The body stays down
        // until the engine revives this actor or replaces it with loot.
        const settle=(a,b)=>a+(b-a)*collapse;
        hip.rotation.x=settle(hip.rotation.x,-.48);
        knee.rotation.x=settle(knee.rotation.x,1.32);
        foot.rotation.x=settle(foot.rotation.x,-.78);
        shoulder.rotation.x=settle(shoulder.rotation.x,.22);
        shoulder.rotation.z=settle(shoulder.rotation.z,k*.68);
        elbow.rotation.x=settle(elbow.rotation.x,-.16);
      }
    }
  };
  group.userData.eyeHeight=1.24*scale;
  group.userData.dispose=()=>{mesh.skeleton.dispose();mesh.geometry.dispose();};
  group.userData.animate(0,false);
  return group;
}
