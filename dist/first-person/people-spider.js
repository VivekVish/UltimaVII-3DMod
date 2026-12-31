import * as T from 'three';
import {isProne} from './people-stance.js';

// Black Gate 865 fills three tiles across, two lifts high. Its pale, bristly
// abdomen, red head shield and green eyes distinguish it from scorpion 706.
const {sin,cos,PI,hypot,abs,min,max,sqrt}=Math;
const {clamp,damp,lerp}=T.MathUtils;
const shell=0x362f32,velvet=0x46383a,black=0x161418,rust=0x65372b,bone=0xb29b75;
const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.6});

// Pattern the bind surface, so the markings remain attached through sharp
// changes of direction. Reuse the skin's part IDs to vary finish in one draw.
material.onBeforeCompile=shader=>{
  const varying='varying vec4 hide;\n';
  shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    hide=vec4(position,skinIndex.x);
  `);
  shader.fragmentShader=varying+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 q=hide.xyz;
    float eye=smoothstep(.026,.073,vColor.g-vColor.r);
    float blur=length(fwidth(q));
    vec3 seed=fract(floor(q*413.)*vec3(.1031,.11369,.13787));
    seed+=dot(seed,seed.yzx+19.19);
    float grain=fract((seed.x+seed.y)*seed.z)-.5;
    float hair=sin(410.*q.x+62.*q.z+11.*sin(31.*q.y)+7.*sin(48.*q.z));
    float nap=grain*.82+.17*hair;
    diffuseColor.rgb*=1.+nap*(1.-smoothstep(.002,.009,blur))*(1.-eye);
    vec3 mottles=sin(q*64.+3.5*sin(q.yzx*43.+2.*sin(88.*q.zxy)));
    float freckles=dot(mottles,vec3(.27,.32,.28));
    float stipple=1.-smoothstep(.008,.03,blur);
    diffuseColor.rgb*=1.+freckles*.56*stipple*(1.-eye);
    if(abs(hide.w-1.)<.1){
      float furrow=cos(11.*atan(q.z-.16,abs(q.x)+.001)+.51*freckles);
      float plate=smoothstep(.457,.59,q.y)*(1.-smoothstep(.317,.386,q.z));
      diffuseColor.rgb*=1.-.61*smoothstep(.56,.93,furrow)*plate;
    }
    if(abs(hide.w-2.)<.1){
      // Broken chevrons along the back of the abdomen.
      float wing=abs(q.x)+.014*sin(38.*q.z+2.*sin(q.y*40.));
      float ridge=sin(43.*q.z+wing*23.+.32*sin(51.*q.y)+.82*freckles);
      float v=smoothstep(.13,.88,ridge)*(1.-smoothstep(.18,.35,wing));
      float stripe=1.-smoothstep(.025,.083,wing);
      float dorsal=smoothstep(.52,.84,q.y);
      diffuseColor.rgb*=mix(vec3(1.),vec3(1.22,1.03,.93)*
        (.79+.88*v-.38*stripe),dorsal);
    }
  `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=mix((hide.w==2.?.83:.48)+.17*freckles,.115,eye);
  `).replace('#include <opaque_fragment>',`
    outgoingLight+=eye*vec3(.002,.023,.007);
    #include <opaque_fragment>
  `);
};

const up=new T.Vector3(0,1,0);
const sides=[-1,1];
// Hip and neutral foot coordinates, from front to back.
const stance=[[.176,.329,.748,1.202],[.227,.218,1.264,.57],
  [.224,.096,1.312,-.411],[.183,-.038,.906,-1.154]];

function bindPose(rig){
  const {bone:joint,bind,profile,path,oval}=rig;
  const root=joint(null,0,0,0),body=joint(root,0,441,132),abdomen=joint(body,0,462,-99);
  const legs=[],mouth=[];
  profile(0x484449,[
    [198,68,90,-485,0,.38],[227,193,245,-488,0,.45],[286,286,354,-502,0,.55],
    [391,363,433,-523,0,.71],[536,395,478,-532],[671,371,461,-547,0,1.16],
    [774,316,385,-563,0,1.4],[843,224,274,-580,0,1.5],
    [886,115,129,-582,0,1.51],[899,23,29,-580,0,1.33]
  ],28);
  // Tapering guard hairs break up the silhouette of the softer rear shell.
  for(let i=0;i<337;i++){
    const a=i*2.39996,b=.88*sin(1.31*i);
    const x=381*sin(a)*cos(b),y=535+349*sin(b),z=-537+462*cos(a)*cos(b);
    const length=35+18*cos(i*3.1);
    path(i%3?0x554741:0x8b7667,[[x,y,z,3.5,.67],
      [x+sin(a)*length,y+sin(b)*length+12,z+cos(a)*length-41,.3,1.22]],3);
  }
  for(const s of sides)path(shell,[[s*73,409,-871,67],[s*79,369,-998,43],[s*54,335,-1067,13]],8);
  bind(body);
  oval(black,0,423,-74,144,118,193,12);
  profile(0x612127,[
    [276,81,114,146,0,.32],[315,178,207,146,0,.5],[395,242,267,155,0,.68],
    [455,259,292,164],[545,235,262,179,0,1.19],[615,186,202,172,0,1.38],
    [643,92,131,160],[649,16,21,148]
  ],20);
  for(const s of sides){
    // Radial muscle impressions on the carapace.
    for(let i=0;i<4;i++){
      const z=320-93*i,w=i===0||i===3?186:219;
      path(i===1?0x521e1e:0x942f22,[[s*29,643,186,6],[s*121,621,z*.71+48,15],
        [s*w,535,z,21],[s*(w+25),454,z,7]],7);
    }
    // Raised sockets, eight convex green eyes and a small corneal glint.
    for(const [x,y,z,r] of [[52,532,424,40],[126,513,388,25],[102,588,357,23],[179,526,329,18]]){
      oval(black,s*x,y,z,r*1.32,r*1.34,r,10);
      oval(0x2b5a3c,s*x,y+3,z+r*.48,r,r,r,14);
      oval(0x0b1412,s*x,y+5,z+1.16*r,r*.74,r*.73,r*.36,12);
      oval(0xe6f2bc,s*x-.23*r,y+.39*r,z+1.46*r,.097*r,.097*r,.081*r,6);
    }
    const jaw=joint(body,s*76,415,406);
    path(0x321f25,[[s*68,439,373,49],[s*79,414,444,73],[s*88,370,502,64],
      [s*92,337,533,49],[s*92,317,539,33]],12);
    for(let i=0;i<16;i++){
      const a=i*2.4;
      path(0x755648,[[s*91+48*sin(a),377+41*cos(a),508-18*cos(a),3.8],
        [s*99+72*sin(a),352+68*cos(a),562-18*cos(a),.3]],3);
    }
    path(bone,[[s*92,335,535,31,.31],[s*95,301,544,24,.68],[s*78,255,529,17],
      [s*49,225,497,9],[s*26,212,466,1]],9);
    const palp=joint(body,s*161,407,322);
    path(velvet,[[s*131,412,297,46],[s*196,394,363,49],[s*243,417,446,38],
      [s*235,388,486,31],[s*208,324,551,41],[s*186,308,592,24],[s*152,291,607,2]],9);
    for(let j=0;j<11;j++)path(0x89634a,[[s*224,359,510+j*4,4],[s*(258+13*sin(j)),325+j*3,563+j*4,.3]],3);
    mouth.push({s,jaw,palp});
  }
  // Independent bones point up at bind time. The solver aligns their long
  // axes through the hip, knee, ankle and toe each frame, avoiding gaps.
  function segment(radius,length,tip){
    const link=joint(root,0,0,0);
    link.userData.length=length*.001;
    path(shell,[[0,-radius*.64,0,radius*.44,.54],[0,0,0,radius,.83],
      [0,.14*length,0,radius*.93,1.4],[0,.52*length,0,radius*.82],
      [0,.83*length,0,radius*.69,.72],[0,.93*length,0,radius*.77,1.28],
      [0,length,0,radius*(tip?.09:.62),.56]],9);
    if(!tip){
      oval(black,0,length,0,radius*.74,radius*.74,radius*.74,8);
      path(rust,[[0,length*.81,0,radius*.73,.66],[0,length*.865,0,radius*.78],
        [0,length*.89,0,radius*.73,.69]],9);
    }
    for(let j=0;j<21;j++){
      const a=j*2.4,h=length*(.1+.036*j),r=radius*(.88-.011*j);
      const l=r+22+13*sin(j*3.91);
      path(j%3?0x54423c:0x896951,[[cos(a)*r,h,sin(a)*r,3.3],
        [cos(a)*l,h+33,sin(a)*l,.3,1.22]],3);
    }
    return link;
  }
  for(const s of sides)for(const [i,[hx,hz,fx,fz]] of stance.entries()){
    bind(body);
    oval(black,s*hx*1000,414,hz*1000,89,84,73,9);
    const foot=new T.Vector3(s*fx,.005,fz);
    legs.push({s,i,hip:new T.Vector3(s*hx,-.027,hz-.132),foot,rest:foot.clone(),
      femur:segment(67,704,false),tibia:segment(51,625,false),tarsus:segment(32,320,true),
      sole:{x:s*fx,y:0,z:fz,ground:0},swing:0});
  }
  return {skin:rig.finish({}),body,abdomen,legs,mouth};
}

// A nest can enter the streaming radius in a single update. Share the bind
// geometry, keeping animation and contact state independent for every spider.
let template,users=0;
export function createSpider(rig,obj){
  const base=template??=bindPose(rig);
  const bones=base.skin.skeleton.bones.map(b=>b.clone(false));
  const copy=b=>bones[b.userData.index];
  for(const b of base.skin.skeleton.bones)if(b.parent.isBone)copy(b.parent).add(copy(b));
  const legs=base.legs.map(l=>({...l,foot:l.foot.clone(),sole:{...l.sole},
    femur:copy(l.femur),tibia:copy(l.tibia),tarsus:copy(l.tarsus)}));
  const mouth=base.mouth.map(({s,jaw,palp})=>({s,jaw:copy(jaw),palp:copy(palp)}));
  const skin=new T.SkinnedMesh(base.skin.geometry,material),group=new T.Group();
  skin.add(bones[0]);
  skin.bind(new T.Skeleton(bones));
  skin.castShadow=skin.receiveShadow=true;
  skin.boundingSphere=new T.Sphere(new T.Vector3(0,.52,0),2.08);
  group.add(skin);
  group.userData.soles=legs.map(l=>l.sole);
  group.userData.eyeHeight=.53;
  group.userData.animate=motion(copy(base.body),copy(base.abdomen),legs,mouth,obj);
  users++;
  let disposed=false;
  group.userData.dispose=()=>{
    if(disposed)return;
    disposed=true;
    skin.skeleton.dispose();
    if(--users===0)skin.geometry.dispose();
  };
  group.userData.animate(0,false,0,obj.frame);
  return group;
}

const direction=new T.Vector3();
function aim(link,a,b){
  link.position.copy(a);
  direction.subVectors(b,a);
  link.scale.y=direction.length()/link.userData.length;
  link.quaternion.setFromUnitVectors(up,direction.normalize());
}
function motion(body,abdomen,legs,mouth,obj){
  const seed=(obj.id??0)%19,hip=new T.Vector3(),knee=new T.Vector3();
  const ankle=new T.Vector3(),toe=new T.Vector3();
  let last,yaw,phase=.265,pace=0,down=isProne(obj)?1:0,look=0;
  return (time,walking,speaking,frame,framed,context)=>{
    const dt=clamp(time-(last??time),0,.1);last=time;
    const move=context?.move,angle=move?.yaw??0;
    const turn=move?.warp?0:angle-(yaw??angle);yaw=angle;
    const travel=move?.warp?0:move?.travel??(walking?dt*2.8:0);
    const distance=travel+.79*abs(Math.atan2(sin(turn),cos(turn)));
    const stride=1.01;
    phase=(phase+distance/stride)%1;
    pace=damp(pace,distance>.0001?1:0,16,dt);
    if(move?.warp){phase=.265;pace=0;}
    const fallen=isProne(context?.actor??obj);
    down=damp(down,fallen?1:0,fallen?9:15,dt);
    // A mace arrests the lunge at the face. Drive the front shell
    // into the floor, then fold the feet in from front to back.
    const impact=context?.battle?.crush;
    const crush=impact==null?0:T.MathUtils.smoothstep(impact,0,.145);
    if(impact!=null)down=T.MathUtils.smoothstep(impact,.086,.58);
    const alive=1-down;
    const {wind=0,thrust=0,flinch=0}=context?.battle??{};
    const brace=wind*alive,bite=thrust*alive,recoil=flinch*alive;
    const breath=sin(time*3.13+seed)*alive,roll=sin(phase*2*PI)*pace*alive;
    const gaze=(context?.distance??30)<7?clamp(context.watch??0,-.38,.38):0;
    look=damp(look,gaze,9,dt);
    body.position.set(.025*roll+.073*recoil,.441+.011*breath+.018*roll*roll+
      .178*brace-.05*bite+.058*recoil-.248*down,.132-.127*brace+.319*bite-.155*recoil);
    body.rotation.set(-.49*brace+.124*bite-.184*recoil+.073*down,
      look*.52*alive+.037*roll+.17*recoil,.047*roll+.31*recoil+.19*down);
    abdomen.rotation.set(.39*brace-.11*bite+.042*breath-.078*recoil+.018*down,
      -.09*roll-.46*look*alive,-body.rotation.z*.68);
    abdomen.scale.set(1,1+.037*breath-.14*down,1);
    if(impact!=null){
      const contact=T.MathUtils.smoothstep(impact,-.23,0);
      body.position.z=lerp(body.position.z,.251,contact);
      body.position.y=lerp(body.position.y,.457-.369*crush,contact);
      body.rotation.set(.07*crush,0,.066*crush);
      body.scale.set(1+.18*crush,1-.79*crush,1+.09*crush);
      // The abdomen is behind the impact. Counter-scale at its socket.
      abdomen.scale.divide(body.scale);
      abdomen.position.y=.021+.235*crush;
      abdomen.rotation.x+=.268*sin(PI*T.MathUtils.smoothstep(impact,0,.55));
    }
    for(const {s,jaw,palp} of mouth){
      jaw.rotation.set(-.12*brace+.37*bite-.69*down,
        s*(.42*brace-.19*bite+.015*breath),s*.052*breath);
      palp.rotation.set((.07*sin(8*time+seed+s)+.054*sin(time*4.6))*alive-.41*brace+.25*bite-.17*down,
        s*(.31*brace-.17*bite+.073*breath),s*(.22*recoil+.34*down));
    }
    const bearing=(move?.heading??angle)-angle;
    const dx=travel*sin(bearing),dz=travel*cos(bearing);
    const c=cos(turn),s=sin(turn);
    for(const leg of legs){
      const {foot,rest,sole,i,s:side,femur,tibia,tarsus}=leg;
      // Alternating groups of four feet. Counter-translate and rotate the
      // old anchor while planted. Only the swinging legs seek a new anchor.
      const t=(phase+((i+(side===1?1:0))%2)*.5+.019*i)%1;
      const step=clamp((t-.545)/.455,0,1),arc=sin(PI*step)**2*pace;
      if(move?.warp){foot.copy(rest);leg.swing=0;}
      else if(distance>.0001){
        const x=c*foot.x-s*foot.z-dx,z=s*foot.x+c*foot.z-dz;
        const swing=step*step*(3-2*step);
        const follow=swing<leg.swing?1:clamp((swing-leg.swing)/max(.001,1-leg.swing),0,1);
        foot.x=lerp(x,rest.x,follow);
        foot.z=lerp(z,rest.z+stride*.26,follow);
        leg.swing=swing;
        // A sudden change of heading may outrun a stance. Do not allow
        // a knee to cross under the thorax even on a full turn in one tick.
        foot.x=rest.x+clamp(foot.x-rest.x,-.31,.31);
        foot.z=rest.z+clamp(foot.z-rest.z,-.41,.41);
      }else if(arc>.02)foot.lerp(rest,1-Math.exp(-dt*10));
      toe.copy(foot);
      toe.y+=arc*(.19+.016*i);
      toe.x+=side*.058*arc;
      if(i===0){
        toe.y+=.69*brace+.183*bite+.13*recoil;
        toe.z+=.21*bite-.16*brace;
        toe.x+=side*(.156*brace-.193*bite);
      }
      toe.x*=1-.71*down;toe.z*=1-.69*down;
      toe.y+=down*(.165+.07*cos(i*3+side));
      if(crush){
        const recoil=sin(PI*T.MathUtils.smoothstep(impact,i*.024,.39+.07*i));
        toe.y+=recoil*(.28+.13*cos(i*4+side));
        toe.x+=side*.21*recoil;
        toe.z-=recoil*.17;
      }
      hip.copy(leg.hip).multiply(body.scale).applyQuaternion(body.quaternion).add(body.position);
      ankle.lerpVectors(toe,hip,.107);
      ankle.x+=side*.16*down;
      ankle.y=toe.y+.283+.086*arc-.052*down;
      // Solve the femur and tibia in their own vertical plane. Place
      // the knee above the span, allowing a little stretch at full reach.
      const ax=ankle.x-hip.x,az=ankle.z-hip.z,ay=ankle.y-hip.y;
      const run=max(.001,hypot(ax,az)),span=hypot(run,ay);
      const a=.705-.046*sin(i*1.47)-.29*down,b=.625-.026*sin(i*1.47)-.28*down;
      const along=(span*span+a*a-b*b)/(2*span);
      const lift=sqrt(max(.013,a*a-along*along));
      const f=(run*along-ay*lift)/(span*run);
      knee.set(hip.x+ax*f,hip.y+(ay*along+run*lift)/span,hip.z+az*f);
      knee.x+=side*down*(.34+.05*sin(i*2.4));
      aim(femur,hip,knee);aim(tibia,knee,ankle);aim(tarsus,ankle,toe);
      sole.x=toe.x;sole.y=toe.y-.005;sole.z=toe.z;
    }
  };
}
