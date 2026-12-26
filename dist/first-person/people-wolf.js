import * as T from 'three';
import {isProne} from './people-stance.js';

const {sin,cos,PI,abs,max}=Math;
const {clamp,damp,smoothstep}=T.MathUtils;
const sides=[-1,1];
const coal=0x201f20,mask=0x454342,ash=0x87847c,sand=0xb4a590,cream=0xe2d6bd,bone=0xffe8c3;
const coat=new T.MeshStandardMaterial({vertexColors:true,roughness:.89});
// Directional guard hairs on the resting skin. The short undercoat fades
// first as the wolf recedes, leaving broader clumps readable at midrange.
coat.onBeforeCompile=shader=>{
  const vary='varying vec3 fur;\n';
  shader.vertexShader=vary+'attribute vec3 grain;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\nfur=grain;');
  shader.fragmentShader=vary+`
    float fleece(vec2 p) {
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      vec4 h=fract((i.x+vec4(0.,1.,0.,1.))*.1031+(i.y+vec4(0.,0.,1.,1.))*.14369);
      h*=h+33.33;
      h=fract(h*h*3.);
      return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y)-.5;
    }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 p=fur.xy*vec2(1.9,2.5);
    p.x+=1.33*sin(p.y*.54+p.x*.11)+.44*sin(p.y*1.77+p.x*.39);
    float w=length(fwidth(p));
    float longFur=fleece(p*.36)*(1.-smoothstep(1.,3.,w));
    float guard=fleece(p)*(1.-smoothstep(.46,1.42,w));
    float fine=fleece(p*2.4)*(1.-smoothstep(.18,.56,w));
    diffuseColor.rgb*=max(.28,1.+fur.z*(longFur*.49+guard*.73+fine*.72));
  `);
};

// Sections are in millitiles, +Z forward. A row across the spine is
// [z, centre height, half width, depth, joint, second joint, blend].
export function createWolf(obj) {
  const positions=[],indices=[],colors=[],uv=[],weights=[],joints=[],bones=[];
  const seed=(obj.id||0)%43;
  let state=37123+seed;
  const rand=()=>((state=Math.imul(state,1664525)+1013904223)>>>0)/4294967296;
  function joint(parent,x,y,z){
    const b=new T.Bone();
    b.userData.index=bones.length;
    b.userData.rest=new T.Vector3(x*.001,y*.001,z*.001);
    b.position.copy(b.userData.rest);
    if(parent){parent.add(b);b.position.sub(parent.userData.rest);}
    bones.push(b);
    return b;
  }
  const tint=new T.Color(),bright=new T.Color();
  function vertex(x,y,z,u,v,f,b,c=b,m=0,shade=1){
    positions.push(x*.001,y*.001,z*.001);
    colors.push(tint.r*shade,tint.g*shade,tint.b*shade);
    joints.push(b.userData.index,c.userData.index,0,0);weights.push(1-m,m,0,0);
    uv.push(u,v,f);
  }
  // Vertical sections run from paw to shoulder, with their first two
  // coordinates exchanged. Continuous weights bend skin across joints.
  function loft(rows,dye,n=16,vertical=false,strands=0,x0=0){
    const start=positions.length/3;
    for(const [j,row] of rows.entries()){
      const [a,b,w,h,bone,next,m]=row;
      for(let i=0;i<n;i++){
        const angle=2*PI*i/n,s=sin(angle),t=cos(angle);
        const x=x0+w*s,y=vertical?a:b+t*h,z=vertical?b+t*h:a;
        const u=vertical?(x+.58*z)*.157:(x+.72*y)*.142;
        const v=vertical?y*.019:(z-.47*y)*.018;
        if(typeof dye==='number')tint.setHex(dye);
        else dye(t,x,y,z,j);
        vertex(x,y,z,u,v,strands?1:0,bone,next,m,.93+.07*t);
        if(!j)continue;
        const p=start+(j-1)*n+i,q=start+(j-1)*n+(i+1)%n;
        if(vertical)indices.push(p,q,p+n,q,q+n,p+n);
        else indices.push(p,p+n,q,q,p+n,q+n);
      }
    }
    // Broken edges to the winter ruff and tail. Use short tapered locks
    // following the surface instead of transparent layers over the eyes.
    if(strands)for(let k=0;k<strands;k++){
      const j=1+Math.floor(rand()*(rows.length-2));
      const [a,b,w,h,bone,next,m]=rows[j];
      const angle=rand()*PI*2,s=sin(angle),t=cos(angle);
      const x=x0+w*s,y=vertical?a:b+t*h,z=vertical?b+t*h:a;
      if(dye===face&&a>694)continue;
      const l=(.48+rand()*.77)*(vertical?39:68),r=l*(.04+rand()*.08);
      const vx=s*(.21+rand()*.28),vy=.31*t-.46;
      if(typeof dye==='number')tint.setHex(dye);
      else dye(t,x,y,z,j);
      tint.multiplyScalar(.74+rand()*.54);
      const p=positions.length/3;
      for(const side of sides){
        vertex(x+side*r*t-s*6,y-(vertical?0:side*r*s+6*t),z-(vertical?side*r*s+6*t:0),0,0,0,bone,next,m);
      }
      vertex(x+vx*l,y+(vertical?-1:vy)*l,z+(vertical?.32*t:-.87)*l,0,0,0,bone,next,m,1.08);
      if(vertical)indices.push(p,p+2,p+1);
      else indices.push(p,p+1,p+2);
    }
  }
  const oval=(joint,color,x,y,z,w,h,d,n=10)=>
    loft([-.997,-.77,-.37,0,.44,.8,.997].map(t=>{
      const r=Math.sqrt(1-t*t);return [y+t*h,z,r*w,r*d,joint];
    }),color,n,true,0,x);
  const root=joint(null,0,0,0),body=joint(root,0,701,0),neck=joint(body,0,743,308);
  const head=joint(neck,0,931,563),jaw=joint(head,0,885,681);
  const tail=joint(body,0,780,-462),brush=joint(tail,0,515,-751);
  const saddle=(t,x,y,z)=>{
    tint.setHex(0x363638).lerp(bright.setHex(0x868789),smoothstep(.71-t+.14*sin(z*.02+x*.04),0,.86));
    tint.lerp(bright.setHex(z>270?cream:sand),smoothstep(-t-.1,-.13,.7));
  };
  const face=(t,x,y,z)=>{
    const a=abs(x);
    tint.setHex(ash).lerp(bright.setHex(cream),smoothstep(956-y+.6*a+(z-799)*.29,12,77));
    tint.lerp(bright.setHex(mask),smoothstep(y-.78*a,920,1010));
    if(z>755)tint.lerp(bright.setHex(sand),smoothstep(y,907,958));
    const socket=Math.hypot(a-98,(y-978-(a-98)*.28)*2.15,z-748);
    tint.lerp(bright.setHex(sand),1-smoothstep(Math.hypot(a-96,(y-1011)*2,z-748),18,65));
    tint.lerp(bright.setHex(coal),1-smoothstep(socket,42,86));
  };
  loft([[-1135,285,3,3,brush],[-1065,285,45,47,brush],[-970,308,78,86,brush],
    [-852,405,94,132,brush],[-757,507,91,175,tail,brush,.82],[-673,629,85,148,tail,brush,.34],
    [-590,724,72,102,tail],[-512,779,78,79,tail,body,.6],[-439,773,63,60,body]],
    (t,x,y,z)=>{saddle(t,x,y,z);tint.lerp(bright.setHex(coal),smoothstep(-z,941,1122));},20,false,420);
  loft([[-576,708,7,8,body],[-539,704,101,124,body],[-456,698,161,185,body],
    [-359,697,179,207,body],[-232,713,157,173,body],[-98,704,141,178,body],
    [39,684,159,208,body],[177,680,181,239,body],[289,702,191,267,body,neck,.12],
    [370,744,187,265,body,neck,.48],[450,793,175,241,neck],[521,856,157,191,neck],
    [573,886,129,157,neck,head,.54],[625,914,73,107,head],[657,945,15,27,head]],saddle,32,false,1870);
  loft([[498,963,9,30,head],[542,962,123,122,head],[604,958,163,149,head],
    [656,953,172,145,head],[699,954,156,135,head],[728,954,138,118,head],
    [741,952,126,108,head],[758,945,109,93,head],[776,935,93,79,head],
    [824,919,79,63,head],[883,899,75,54,head],
    [934,898,60,48,head],[953,895,40,28,head]],face,48,false,230);
  oval(head,coal,0,910,945,51,34,31,16);
  oval(head,0x372322,0,860,817,73,16,130);
  oval(jaw,cream,0,830,800,67,37,143,16);
  oval(jaw,0x48252a,0,852,811,69,22,126);
  oval(jaw,0xbb6d69,0,865,831,46,13,85);
  const eyes=[],ears=[];
  for(const k of sides){
    oval(head,0x0d0c0d,k*29,912,970,11,8,6);
    oval(head,cream,k*41,886,879,43,33,65,12);
    for(let i=0;i<6;i++)oval(head,mask,k*(81-i%2*5),879+13*(i%2),858+i*9,3,3,3,5);
    for(let j=0;j<5;j++){
      const z=794+j*26,x=k*(65-j*3),len=j===4?32:16;
      loft([[855-len,z-6,1,1,head],[846,z,8,9,head],[869,z,12,12,head]],bone,8,true,0,x);
    }
    loft([[843,915,10,12,jaw],[883,921,1,2,jaw]],bone,8,true,0,k*46);
    const eye=joint(head,k*91,977,751);eyes.push(eye);
    oval(eye,coal,k*96,977,755,22,14,12);
    oval(eye,0xffb232,k*97,978,762,13,10,9);
    oval(eye,0x120f0b,k*98,979,769,6,8,4);
    oval(eye,0xffffff,k*94,982,773,2,2,2,6);
    const ear=joint(head,k*110,1044,617);ears.push(ear);
    loft([[1018,614,73,42,ear],[1090,610,66,38,ear],[1178,589,43,31,ear],[1232,576,20,20,ear],
      [1254,573,3,3,ear]],mask,16,true,80,k*111);
    loft([[1062,644,48,16,ear],[1120,639,38,17,ear],[1171,618,29,11,ear],[1221,604,2,4,ear]],
      t=>tint.setHex(sand).lerp(bright.setHex(0x705c52),smoothstep(t,.32,.96)),12,true,30,k*111);
  }
  const legs=[];
  for(const front of sides)for(const side of sides){
    const fore=front===1,z=fore?313:-372,x=side*(fore?113:119);
    const paw=joint(root,x,52,z),hock=joint(root,x,201,fore?285:-465);
    const knee=joint(root,x,410,fore?246:-264);
    const legTint=(t,x,y)=>tint.setHex(cream).lerp(bright.setHex(sand),smoothstep(y,120,451))
      .lerp(bright.setHex(ash),smoothstep(y,390,650));
    loft([[28,z,38,39,paw],[91,z-7,39,50,paw,hock,.24],
      [169,fore?293:-443,35,40,hock,paw,.19],[216,fore?286:-465,41,52,hock],
      [303,fore?270:-389,50,fore?53:76,hock,knee,.44],[402,fore?246:-268,60,fore?69:88,knee],
      [477,fore?275:-295,70,fore?99:135,knee,body,.31],
      [596,fore?307:-369,84,fore?121:156,knee,body,.8],
      [701,fore?300:-371,76,fore?122:135,body],[802,fore?271:-382,46,83,body],
      [841,fore?272:-386,14,26,body]],legTint,16,true,105,x);
    oval(paw,sand,x,45,z+21,61,43,68);
    for(let i=-1;i<=1;i++){
      const f=z+72-abs(i)*10;
      oval(paw,cream,x+i*37,31,f,23,28,44,8);
      oval(paw,mask,x+i*37,18,f+36,8,9,18,6);
    }
    legs.push({front,side,paw,hock,knee,sole:{x:x*.001,y:0,z:z*.001,ground:0}});
  }
  const g=new T.BufferGeometry();
  g.setIndex(indices);
  for(const [key,data] of [['position',positions],['color',colors],['grain',uv]])
    g.setAttribute(key,new T.Float32BufferAttribute(data,3));
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  g.computeVertexNormals();
  const mesh=new T.SkinnedMesh(g,coat),group=new T.Group();
  mesh.add(root);mesh.bind(new T.Skeleton(bones));mesh.castShadow=mesh.receiveShadow=true;
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.61,0),1.62);
  group.add(mesh);
  group.userData.eyeHeight=.978;
  group.userData.soles=legs.map(l=>l.sole);
  group.userData.dispose=()=>{g.dispose();mesh.skeleton.dispose();};

  let last,phase=0,pace=0,focus=0;
  group.userData.animate=(time,walking,speech,frame,framed,context)=>{
    const dt=clamp(time-(last??time),0,.12);last=time;
    const move=context?.move,travel=move?.warp?0:move?.travel??(walking?dt*2:0);
    const down=obj.remains||isProne(context?.actor??obj);
    const {wind=0,thrust=0,flinch=0}=down?{}:context?.battle??{};
    const alert=max(wind,thrust);
    const stride=1.35;
    phase=(phase+travel/stride)%1;
    pace=down?0:damp(pace,travel>0?1:0,18,dt);
    const cycle=phase*2*PI,t=down?0:time+seed,breath=down?0:sin(2.7*t);
    const sway=sin(cycle)*pace,dip=-.086*wind-.048*thrust;
    root.rotation.z=down?PI/2:0;root.position.set(down?.53:0,down?.187:0,0);
    body.position.y=.701+.009*breath+.024*pace*cos(2*cycle)+dip;
    body.position.z=.156*thrust-.093*wind-.061*flinch;
    body.rotation.set(.058*wind-.033*thrust,.031*sway,.042*sway);
    focus=damp(focus,(context?.distance??10)<6?clamp(context.watch||0,-.47,.47):0,5,dt);
    neck.rotation.x=.018*breath+.131*pace+.26*wind+.13*thrust-.18*flinch;
    neck.rotation.y=.38*focus-.036*sway;
    head.rotation.set(-.05-.026*breath-.25*wind-.23*thrust-.11*pace+.034*sway,
      down?.18:.62*focus+.088*sin(t*.92)*(1-alert),.055*cos(1.18*t)+.14*flinch);
    jaw.rotation.x=.039+.026*breath+.057*pace+.45*wind+.15*thrust;
    const blink=down?.06:.07+.93*smoothstep(abs(t%4.87-2),0,.093);
    for(const e of eyes)e.scale.y=blink;
    for(const [i,e] of ears.entries()){
      e.rotation.z=-sides[i]*(.23+.21*alert+.13*max(0,sin(t*3+i*2))**9);
      e.rotation.x=-.135-.69*alert;
      e.rotation.y=sides[i]*.27+.18*sin(t*1.27+i);
    }
    tail.rotation.set(.09*sin(t*1.1)+.29*pace+.24*wind,.106*sin(t*.97)+.19*sway,0);
    brush.rotation.y=.13*sin(t*.97-.7)+.14*sin(cycle-.82)*pace;
    // The diagonal pairs plant for half a stride. Sliding the stance paw
    // by exactly the distance travelled keeps it fixed on the path.
    for(const {front,side,paw,hock,knee,sole} of legs){
      const p=(phase+(front===side?.5:0))%1,step=clamp((p-.5)*2,0,1);
      const lift=.147*sin(step*PI)**2*pace;
      const reach=(.25-p+smoothstep(step,0,1))*stride*pace;
      const forward=down?front*.249:reach+(front>0?.19*thrust:0);
      paw.position.copy(paw.userData.rest);paw.position.z+=forward;paw.position.y+=lift;
      paw.rotation.x=lift*1.12;
      hock.position.copy(hock.userData.rest);hock.position.z+=forward*.79-lift*.4;
      hock.position.y+=lift*.91+dip*.17;
      knee.position.copy(knee.userData.rest);knee.position.z+=forward*.39-front*lift*.42+body.position.z*.54;
      knee.position.y+=lift*.53+dip*.58+forward*forward*.51;
      sole.x=paw.position.x;sole.z=paw.position.z+.05;sole.y=lift;
    }
  };
  group.userData.animate(0,false,0);
  return group;
}
