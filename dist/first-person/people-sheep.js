import * as T from 'three';
import {isProne} from './people-stance.js';

// Black Gate 970. Work in millitiles, facing +Z. Keep the whole animal on
// one skin so that the 762/14 body can also bake it without a live rig.
const {sin,cos,PI,abs,max,hypot}=Math;
const {clamp,damp,lerp,smoothstep}=T.MathUtils;
const sides=[-1,1],charcoal=0x37302d,ink=0x160f10;
const palettes=[
  [0xe4d5bb,0xc6af8b,0x443a36,0x68584c],
  [0xeee5d2,0xd3bd9d,0x54463b,0x917c63],
  [0xceb99c,0xba9874,0x332e30,0x5a4d44]
];
const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.91});
// Crimp and short guard hairs use the resting surface. Filter each scale
// separately so the close-up curls don't glitter as the flock recedes.
material.onBeforeCompile=shader=>{
  const varying='varying vec4 sheepCoat;\n';
  shader.vertexShader=varying+'attribute float nap;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\nsheepCoat=vec4(position,nap);');
  shader.fragmentShader=varying+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 q=sheepCoat.xyz;
    float wool=clamp(sheepCoat.w,0.,1.);
    float gloss=max(0.,-sheepCoat.w);
    float px=length(fwidth(q));
    vec3 wave=sin(q*93.+2.2*sin(q.yzx*38.+1.7*sin(q.zxy*49.+sin(q*65.))));
    vec3 ring=sin(q*392.+2.6*wave.zxy+2.2*sin(q.yzx*168.));
    float curl=dot(ring,vec3(.35,.33,.32))*(1.-smoothstep(.003,.013,px));
    vec3 cell=fract(floor((q+.002*ring)*662.)*vec3(.1031,.11369,.13787));
    cell+=dot(cell,cell.yzx+31.32);
    float hairs=(fract((cell.x+cell.y)*cell.z)-.5)*(1.-smoothstep(.001,.006,px));
    float locks=dot(wave,vec3(.31,.34,.35))*(1.-smoothstep(.013,.04,px));
    float crimp=clamp(1.+wool*(.16*locks+.23*curl)+(.38+.34*wool)*hairs,.38,1.82);
    float fiber=sin(1110.*q.x+153.*q.y+602.*q.z+3.6*ring.x);
    crimp+=(.1-.05*wool)*fiber*(1.-smoothstep(.001,.005,px));
    diffuseColor.rgb*=mix(crimp,1.,gloss);
  `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=mix(.92,.16,gloss);
  `).replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec3 grain=(.046*wave+.095*ring)*(1.-smoothstep(.003,.012,px));
    normal=normalize(normal+wool*grain);
  `);
};

function sculpt(rig,palette){
  const {bone,bind,path,profile,oval,sheet}=rig;
  const [ivory,oat,mask,sable]=palette;
  const root=bone(null,0,0,0),body=bone(root,0,657,0);
  // Flatter withers, a deeper rib cage and a hollow above the loin. Shape
  // both the body and the fine strands with this same rest surface.
  const barrel=h=>{
    const r=(1-h*h)**.34;
    return [651+309*h,295*r,588*r,-39+17*h,0,.47+.58*smoothstep(h,-.9,.5)];
  };
  const rows=[];
  for(let i=0;i<=32;i++)rows.push(barrel(sin((i/32-.5)*3.12)));
  profile(ivory,rows,64);
  const fibers=rig.count;
  // Lift short fibres out of the silhouette, swept down the flanks and
  // towards the rump. Opaque strips avoid sorting a flock of alpha cards.
  for(let i=0;i<630;i++){
    const a=i*2.39996,h=(i+.5)/315-1,x=sin(a),z=cos(a);
    const [y,width,depth,center]=barrel(h);
    const d=24+10*sin(48*i),w=2.5+1.5*cos(i*36);
    sheet(i%4?ivory:oat,1,1,(u,v)=>{
      const breadth=(u*2-1)*(1-.92*v)*w;
      return [x*(width-9+v*d)+z*breadth,y+v*(h*d-17),
        center+z*(depth-9+v*d)-x*breadth-13*v,.66+.49*v+.13*h];
    });
  }
  const tuftsEnd=rig.count;
  const neck=bone(body,0,590,366);
  profile(ivory,[
    [395,109,110,313,0,.48],[436,166,156,328,0,.6],[502,199,192,341,0,.69],
    [575,224,211,359,0,.84],[644,236,225,379,0,.91],[724,223,229,406],
    [784,201,227,431],[846,186,218,459],[897,169,204,477],
    [951,152,181,495],[1008,133,129,542],[1041,104,122,568],[1057,38,61,597]
  ],32);
  const neckEnd=rig.count;
  const tail=bone(body,0,813,-535);
  profile(oat,[[542,17,16,-654],[569,46,41,-657],[640,65,62,-643],
    [727,86,75,-598],[795,82,74,-549],[848,46,40,-515]],16);
  const head=bone(neck,0,962,637);
  profile(ivory,[
    [971,81,67,642,0,.65],[1004,119,107,653,0,.76],[1027,127,129,649,0,.87],
    [1051,130,136,646],[1077,117,120,642],[1101,79,84,646],[1112,20,23,650]
  ],30);
  // Short falling locks on the forelock, casting real shadows on the brow.
  for(let i=-9;i<=9;i++){
    const x=i*12,z=774-.005*x*x+5*cos(4.93*i),y=1010+10*sin(4.93*i)+6*sin(7.6*i);
    path(i%6?ivory:oat,[[x,1060,z-14,14],[x+5,1043,z+2,15+4*sin(i*4.71)],
      [x+6,y+12,z+6,12],[x+7*cos(i*4),y,z-2,3]],6);
  }
  const woolEnd=rig.count;
  // Narrow bridge, broad cheeks and a longer convex nose than the chin.
  const faceStart=rig.count;
  profile(mask,[
    [745,37,30,832,0,.52],[763,58,62,816,0,.63],[781,72,85,800,0,.73],
    [816,74,114,773,0,.94],[848,75,133,739],[874,89,138,717],
    [903,113,143,695],[925,117,146,683],[960,117,140,677],[997,111,131,667],
    [1028,105,110,657],[1068,69,68,644],[1083,44,43,639]
  ],40);
  const faceEnd=rig.count;
  oval(ink,0,761,821,62,12,62,16);
  const jaw=bone(head,0,859,689);
  jaw.name='Sheep jaw';
  profile(mask,[[722,29,27,829,0,.87],[731,49,54,817],[752,60,73,808],
    [759,62,91,789],[769,63,91,767],[823,69,81,722],[877,58,81,685]],20);
  bind(head);
  const ears=[],lids=[],eyes=[];
  for(const s of sides){
    bind(head);
    oval(mask,34*s,785,845,39,25,44,15);
    oval(charcoal,22*s,797,874,32,23,26,16);
    path(ink,[[s*14,791,898,2],[s*23,804,898,5.8],[s*39,807,893,7],[s*49,800,887,3]],9);
    path(0x54413a,[[s*16,788,899,2],[s*28,799,898,3.3],[s*41,802,893,3],[s*50,796,886,1]],7);
    path(ink,[[0,766,887,2.3],[s*32,765,882,2],[s*59,767,858,2],[s*66,776,827,1.5]],6);
    for(let j=0;j<5;j++){
      const x=54+j*3,y=781+j%2*10,z=879-j*7;
      oval(charcoal,s*x,y,z,2,2,2,5);
      path(sable,[[s*x,y,z,.64],[s*(x+10),y-4,z+4,.42],[s*(x+19),y-11,z+5,.14]],4);
    }
    // A cupped pinna with a folded rim, darker inside at the root.
    const ear=bone(head,s*92,1004,626);
    ears.push(ear);
    function pinna(u,v,back){
      const w=sin(.07+u*3.05)**.73,t=2*v-1;
      const y=994+22*sin(2.9*u)-72*u+t*42*w;
      const z=653-57*u+34*w*t*t-21*w+(back?-10:0);
      const tone=back?.8:.17+.65*u+.2*t*t-.08*cos(8*v);
      return [s*(76+216*u),y,z,tone];
    }
    sheet(0xb97e66,14,7,(u,v)=>pinna(u,v,false),s<0);
    sheet(mask,14,7,(u,v)=>pinna(u,v,true),s>0);
    const rim=[];
    for(let j=0;j<=32;j++){
      const u=1-abs(j-16)/16;
      const [x,y,z]=pinna(u,+(j<16),false);
      rim.push([x,y,z-4,5.4+5*(1-u)]);
    }
    path(mask,rim,7);
    for(let i=0;i<14;i++){
      const u=.17+.04*i;
      const [x,y,z]=pinna(u,.98,false);
      path(sable,[[x,y,z+3,1.8],[x+6*s,y-7,z+4,1.12],[x+15*s,y-15+4*sin(i*17),z,.2]],4);
    }
    bind(head);
    // Rotate the lid about the eye's horizontal tangent. A single domed
    // cornea carries the hazel iris and horizontal pupil and never scales.
    const orb=(u,v,d=0)=>[s*(95+.8*d-.6*u),953+v,752+.6*d+.8*u];
    const dome=(u,v)=>10-.016*u*u-.022*v*v;
    const first=rig.count;
    sheet(0xa3753e,22,10,(a,b)=>{
      const u=(2*a-1)*24,v=(2*b-1)*14*(1-.84*(2*a-1)**2);
      return [...orb(u,v,dome(u,v)),.44+.57*(1-b)+.12*cos(a*71)];
    },s>0);
    sheet(0x0d0a09,14,3,(a,b)=>{
      const u=(2*a-1)*17,v=(2*b-1)*3.7*(1-.76*(2*a-1)**4);
      return orb(u,v,dome(u,v)+.64);
    },s>0);
    oval(0xfff1d5,...orb(-5,5,8.86),1.55,1.55,1.55,6);
    eyes.push([first,rig.count]);
    const brow=[],lower=[],lash=[];
    for(let j=-6;j<=6;j++){
      const a=j/6,u=a*25,h=1-a*a;
      brow.push([...orb(u,2+15*h,1+2*h),4+4*h]);
      lower.push([...orb(u,-2-12*h,3+1.5*h),3+3*h]);
      lash.push([...orb(u,-1-10*h,dome(u,10*h)+.6),1.2+h]);
    }
    path(mask,brow,8);
    path(sable,lower,6);
    path(ink,lash,5);
    const lid=bone(head,...orb(0,0,-21));
    lid.name='Sheep lid';
    lids.push(lid);
    sheet(mask,18,6,(a,b)=>{
      const u=(2*a-1)*24,angle=.075+.3*(1-(2*a-1)**2)+b*1.09;
      const radius=32.6-.011*u*u;
      return [...orb(u,sin(angle)*radius,cos(angle)*radius-21),.54+.46*b];
    },s>0);
    const fringe=[];
    for(let j=-6;j<=6;j++){
      const a=j/6,u=a*24,angle=.075+.3*(1-a*a),radius=32.6-.011*u*u;
      fringe.push([...orb(u,sin(angle)*radius,cos(angle)*radius-21),1.78]);
    }
    path(ink,fringe,5);
  }
  bind(head);
  path(ink,[[0,797,897,1.8],[0,782,896,2.3],[0,766,887,2.1]],6);

  const legs=[];
  for(const fore of [false,true])for(const s of sides){
    const x=s*(fore?144:159),z=fore?333:-378,hock=fore?319:-439,knee=fore?284:-272;
    const hoof=bone(root,x,0,z);
    for(const k of sides){
      profile(charcoal,[[0,21,49,z+24,x+k*23,.48],[7,23,53,z+23,x+k*23,.79],
        [24,22,47,z+16,x+k*22],[46,19,34,z+6,x+k*20],[55,16,28,z,x+k*17]],10);
    }
    const lower=bone(root,x,238,hock),upper=bone(root,x,419,knee);
    const start=rig.count;
    profile(mask,[
      [36,33,34,z+5,x,.58],[54,40,39,z-1,x],[78,36,38,z-12,x],[99,37,43,z-16,x],
      [136,27,30,z-19,x],[184,28,32,(z+hock)*.5-9,x],[217,32,39,hock,x],
      [241,37,46,hock,x],[265,36,45,hock+6,x],[296,37,fore?39:53,(knee+2*hock)/3,x],
      [329,35,fore?43:52,(knee+hock)*.5,x],[358,26,35,knee,x]
    ],14);
    const stocking=rig.count;
    profile(oat,[
      [fore?313:293,47,fore?52:66,(knee+2*hock)/3,x,.56],[354,61,fore?70:101,(knee+hock)*.5,x,.73],
      [397,80,fore?92:131,knee-7,x,.83],[452,100,fore?109:163,(knee+z)*.5,x,.88],
      [515,116,fore?136:182,z,x],[592,119,fore?151:185,z,x],[691,112,147,z,x],[774,65,86,z,x]
    ],18);
    legs.push({s,fore,hoof,lower,upper,start,stocking,end:rig.count});
  }
  const skin=rig.finish({}),g=skin.geometry;
  const {position:p,normal,color,skinIndex:index,skinWeight:weight}=g.attributes;
  const nap=new Float32Array(p.count);
  nap.fill(1,0,woolEnd);
  for(const [start,end] of eyes)nap.fill(-1,start,end);
  const warm=new T.Color(sable),tint=new T.Color(),wool=new T.Color(ivory);
  function blend(i,a,b,alpha){
    index.setXY(i,a.userData.index,b.userData.index);
    weight.setXY(i,1-alpha,alpha);
  }
  // Blend the pastern, hock and hip over the changes in diameter to keep
  // a continuous skin even as a rear hoof folds up beneath the belly.
  for(const {start,stocking,end,hoof,lower,upper} of legs)for(let i=start;i<end;i++){
    const y=p.getY(i);
    if(i>=stocking){
      nap[i]=.87;
      tint.fromBufferAttribute(color,i).lerp(wool,smoothstep(y,.32,.58));
      color.setXYZ(i,tint.r,tint.g,tint.b);
    }
    if(y<.184)blend(i,hoof,lower,smoothstep(y,.04,.164));
    else if(y<.354)blend(i,lower,upper,smoothstep(y,.177,.315));
    else blend(i,upper,body,smoothstep(y,.356,.561));
  }
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    if(i<tuftsEnd){
      const haunch=smoothstep(-z,.23,.52),loin=1-smoothstep(abs(z+.19),0,.21);
      p.setXYZ(i,x*(1+.21*haunch-.047*loin+.085*smoothstep(z,.18,.38)),
        y+.042*haunch-.016*loin+.046*loin*smoothstep(-y,-.66,-.38),z);
    }else if(i<neckEnd){
      blend(i,body,neck,smoothstep(y+.44*(z-.372),.445,.841));
    }
    if(i>=faceStart&&i<faceEnd){
      const socket=hypot(abs(x)-.095,(y-.95)*1.4,z-.751);
      const blaze=smoothstep(z,.72,.81)*(1-smoothstep(abs(x),.006,.047));
      const cheek=1-smoothstep(hypot(abs(x)-.103,y-.89,z-.74),.017,.089);
      tint.fromBufferAttribute(color,i).lerp(warm,.64*blaze+.78*cheek+.45*smoothstep(y,.935,1.05))
        .multiplyScalar(.42+.58*smoothstep(socket,.024,.061));
      color.setXYZ(i,tint.r,tint.g,tint.b);
    }
    if(nap[i]<=0||i>=fibers&&i<tuftsEnd)continue;
    // Disturb the silhouette and shade the valleys between the locks.
    const mats=sin(29*x+17*z+sin(25*y))*cos(34*y-15*z);
    const curls=cos(69*y+2*sin(63*z)+sin(32*x))*sin(67*x+38*z+2*cos(47*y));
    const ridge=.57*mats+.43*curls;
    const offset=(y>1.02?.013:.023)*ridge*nap[i];
    p.setXYZ(i,p.getX(i)+normal.getX(i)*offset,p.getY(i)+normal.getY(i)*offset,z+normal.getZ(i)*offset);
    const k=.91+.27*ridge;
    color.setXYZ(i,color.getX(i)*k,color.getY(i)*k,color.getZ(i)*k);
  }
  g.setAttribute('nap',new T.BufferAttribute(nap,1));
  g.computeVertexNormals();
  return {skin,root,body,neck,head,tail,jaw,lids,ears,legs};
}

// Instances of a fleece share geometry but have independent bones, pose
// clocks and foot anchors. The last instance releases the GPU buffers.
const templates=new Map();
export function createSheep(rig,obj){
  const id=abs(obj.id??0),variant=id%palettes.length;
  if(!templates.has(variant))templates.set(variant,{...sculpt(rig,palettes[variant]),users:0});
  const base=templates.get(variant);
  const bones=base.skin.skeleton.bones.map(b=>b.clone(false));
  const copy=b=>bones[b.userData.index];
  for(const b of base.skin.skeleton.bones)if(b.parent.isBone)copy(b.parent).add(copy(b));
  const skin=new T.SkinnedMesh(base.skin.geometry,material),group=new T.Group();
  skin.add(bones[0]);
  skin.bind(new T.Skeleton(bones));
  skin.castShadow=skin.receiveShadow=true;
  skin.boundingSphere=new T.Sphere(new T.Vector3(0,.56,.08),1.4);
  group.add(skin);
  const firstPhase=id%2?.5:0;
  const legs=base.legs.map(({s,fore,hoof,lower,upper})=>{
    const foot=hoof.position.clone();
    const offset=(s>0?.5:0)+(fore?.25:0);
    const firstSwing=smoothstep((firstPhase+offset)%1,.61,1);
    return {s,fore,hoof:copy(hoof),lower:copy(lower),upper:copy(upper),foot,rest:foot.clone(),offset,
      sole:{x:foot.x,y:0,z:foot.z,ground:0},progress:firstSwing,firstSwing,
      shin2:foot.distanceToSquared(lower.position),thigh2:lower.position.distanceToSquared(upper.position),
      shinAngle:Math.atan2(lower.position.z-foot.z,.238),
      thighAngle:Math.atan2(upper.position.z-lower.position.z,.181)};
  });
  const [root,body,neck,head,tail,jaw]=[base.root,base.body,base.neck,base.head,base.tail,base.jaw].map(copy);
  const lids=base.lids.map(copy),ears=base.ears.map(copy);
  group.userData.soles=legs.map(l=>l.sole);
  group.userData.eyeHeight=.953;
  base.users++;
  let disposed=false;
  group.userData.dispose=()=>{
    if(disposed)return;
    disposed=true;
    skin.skeleton.dispose();
    if(!--base.users){skin.geometry.dispose();templates.delete(variant);}
  };

  let last,yaw,phase=firstPhase,start=.24,pace=0,graze=0,look=0,down=obj.remains||isProne(obj)?1:0;
  let stopped=0,adjust=null;
  const seed=(id%73)*1.754;
  group.userData.animate=(time,walking,speaking,frame,framed,context)=>{
    const dt=clamp(time-(last??time),0,.12);last=time;
    const fallen=obj.remains||isProne(context?.actor??obj);
    down=damp(down,fallen?1:0,11,dt);
    const alive=1-down,t=time+seed;
    const move=context?.move,angle=move?.yaw??0;
    const turn=move?.warp?0:angle-(yaw??angle);yaw=angle;
    const travel=move?.warp?0:move?.travel??(walking?dt*1.7:0);
    const distance=travel+.38*abs(Math.atan2(sin(turn),cos(turn)));
    // Short first steps let all four feet start in the square idle stance.
    const stride=.89,extra=Math.min(distance,start);
    phase=(phase+(distance+extra)/stride)%1;
    start-=extra;
    const moving=distance>.0001;
    pace=damp(pace,moving?1:0,17,dt);
    if(pace<.001)pace=0;
    if(move?.warp){phase=firstPhase;start=.24;pace=0;}
    // An NPC can halt on any stride. Finish the swing, then bring an
    // overextended foot back under the body one short step at a time.
    // Ignore brief pauses between consecutive tile moves.
    stopped=moving||move?.warp||fallen?0:stopped+dt;
    if(!stopped)adjust=null;
    else if(adjust)adjust.time=Math.min(.19,adjust.time+dt);
    else if(stopped>.18&&start<.24){
      let extent=.047**2,candidate;
      for(const leg of legs){
        const d=leg.foot.distanceToSquared(leg.rest);
        if(d>extent){
          extent=d;
          candidate=leg;
        }
      }
      if(candidate){
        adjust={leg:candidate,x:candidate.foot.x,z:candidate.foot.z,time:0};
      }else{
        phase=firstPhase;
        pace=0;
        start=.24;
        for(const leg of legs)leg.progress=leg.firstSwing;
      }
    }
    const {wind=0,thrust=0,flinch=0}=context?.battle??{};
    const cycle=phase*PI*2,sway=sin(cycle)*pace*alive;
    const greeting=fallen?0:context?.greeting??0;
    const nearby=(context?.distance??20)<3.6;
    const pause=nearby||greeting||moving||wind||thrust||flinch||fallen;
    const hunger=sin(t*.64+.19*sin(t*1.23));
    graze=damp(graze,pause?0:smoothstep(hunger,-.1,.53),pause?6:4.3,dt);
    const watch=context?.watch??0;
    look=damp(look,lerp(nearby?clamp(watch,-.63,.63):0,clamp(watch,-1,1),greeting),4+5*greeting,dt);
    const breath=sin(2.3*t)*alive,chew=7.8*t+.33*sin(t*1.79),nibble=sin(chew);
    const nod=.018*breath+.032*pace*cos(cycle*2);
    root.rotation.z=down*PI*.5;
    root.position.set(.56*down,.327*down,0);
    body.position.set(.013*sway,.657+.005*breath+.012*pace*alive*cos(2*cycle),
      (.094*thrust-.058*wind-.086*flinch)*alive);
    body.rotation.set(.016*graze+.058*wind*alive,.019*sway,.035*sway);
    const gaze=(.158*sin(t*.83)+.06*cos(t*1.53)+.12*graze*sin(2.71*t))*(1-greeting)+look;
    neck.rotation.set((1.53*graze+nod+.091*pace-.18*flinch+.23*thrust-.28*greeting)*alive+.62*down,
      .42*gaze*alive,0);
    head.rotation.set((-1.15*graze+.029*nibble*graze-.66*nod+.028*breath-.11*flinch+.12*greeting)*alive-.34*down,
      .58*gaze*alive-.16*down,(.043*sin(t*1.47)-.12*greeting)*alive+.18*down);
    const cud=(.22+.78*graze)*(1-.8*pace)*(1-greeting);
    jaw.rotation.x=((.024+.023*nibble)*cud+.136*greeting)*alive;
    jaw.position.x=.01*cos(chew)*cud*alive;
    const blink=alive*smoothstep(abs((t+.32*sin(.89*t))%4.7-2.1),.019,.115);
    for(let i=0;i<2;i++){
      const angle=.79*(1-blink);
      lids[i].quaternion.set(.6*sin(angle*.5),0,-sides[i]*.8*sin(angle*.5),cos(angle*.5));
      const twitch=max(0,cos(t*2.32+i*1.98))**21;
      ears[i].rotation.set(-.18-.25*graze,.27*look*alive-sides[i]*(.07+.34*twitch*alive+.23*greeting+.62*down),
        sides[i]*((.088*sin(t*1.93+i)+.29*twitch-.09*pace+.23*greeting)*alive-.25*down));
    }
    tail.rotation.set(.12*pace*alive+.043*breath,.16*sway,.39*sin(13*t)*max(0,cos(t*1.52))**8*alive);

    const bearing=(move?.heading??angle)-angle,advanceX=travel*sin(bearing),advanceZ=travel*cos(bearing);
    const c=cos(turn),sn=sin(turn);
    // Four-beat lateral walk. During stance, undo the actor's translation
    // and yaw locally. Only a lifting hoof may seek a fresh foothold.
    for(const leg of legs){
      const {s,fore,foot,hoof,rest,lower,upper,sole}=leg;
      const p=(phase+leg.offset)%1;
      const step=clamp((p-.61)/.39,0,1);
      let arc=sin(PI*step)**2*pace;
      if(move?.warp){foot.copy(rest);leg.progress=leg.firstSwing;}
      else if(moving){
        const x=c*foot.x-sn*foot.z-advanceX,z=sn*foot.x+c*foot.z-advanceZ;
        const progress=smoothstep(step,0,1);
        const follow=progress<leg.progress?1:clamp((progress-leg.progress)/max(.001,1-leg.progress),0,1);
        const advance=travel/max(.001,distance);
        foot.x=rest.x+clamp(lerp(x,rest.x,follow)-rest.x,-.11,.16);
        foot.z=rest.z+clamp(lerp(z,rest.z+stride*.3*advance,follow)-rest.z,-.32,.32);
        leg.progress=progress;
      }else if(adjust?.leg===leg){
        const u=adjust.time/.19,a=smoothstep(u,0,1);
        arc=.56*sin(PI*u)**2;
        foot.x=lerp(adjust.x,rest.x,a);
        foot.z=lerp(adjust.z,rest.z,a);
        if(u===1){adjust=null;arc=0;}
      }
      const lift=arc*(fore?.105:.088)*alive;
      const reach=(foot.z-rest.z)*alive+down*(fore?.19:-.14);
      const offset=(foot.x-rest.x)*alive;
      hoof.position.set(rest.x+offset,lift+down*(.16+s*.064),rest.z+reach);
      hoof.rotation.x=lift*(1.8+3.4*cos(PI*step))-down*(fore?.76:-.38);
      upper.position.set(rest.x+.37*offset,.419+lift*.34-reach*reach*.23,
        (fore?.284:-.272)+reach*.49+(fore?-1:1)*lift*.26+body.position.z*.47);
      // Intersect the two limb lengths in the sagittal plane. The carpus
      // folds forward, the hock backward. A fully extended leg reaches
      // with the shoulder instead of pulling the hoof across the ground.
      const dy=upper.position.y-hoof.position.y,dz=upper.position.z-hoof.position.z;
      const span2=max(.0001,dy*dy+dz*dz);
      const along=(leg.shin2-leg.thigh2+span2)/(2*span2);
      const bend=(fore?1:-1)*Math.sqrt(max(0,leg.shin2/span2-along*along));
      const h=along*dy-bend*dz,f=along*dz+bend*dy;
      lower.position.set(rest.x+.81*offset,hoof.position.y+h,hoof.position.z+f);
      lower.rotation.x=(Math.atan2(f,h)-leg.shinAngle)*alive;
      // Keep the shoulder fleece attached to the barrel on the upstroke.
      upper.rotation.x=(Math.atan2(dz-f,dy-h)-leg.thighAngle)*alive*(fore?.64:.78);
      sole.x=hoof.position.x;sole.y=hoof.position.y;sole.z=hoof.position.z;
    }
  };
  group.userData.animate(0,false,0,obj.frame);
  return group;
}
