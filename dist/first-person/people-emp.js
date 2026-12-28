import * as T from 'three';
import {gait} from './people-gait.js';
import {fallenCreature} from './people-fallen-creatures.js';
import {mouthCurve} from './people-mouth.js';

// The close portraits give the four speakers different coats, face masks
// and irises. The long, light-tipped tail follows the walking sprites.
const coats={
  //       guard hair, underfur, ruff,    mask,     muzzle,   eye,     scale
  6:   [0x4c2713,0x84461d,0xc78b41,0xa06529,0xbb8046,0x8cce45,1],
  98:  [0x451b12,0x77301a,0xe2a440,0x8c5236,0xaf774e,0xb1b54d,.97],
  100: [0x51281d,0x883c20,0xb16138,0xae6b54,0xd79777,0xb8ae60,1.015],
  101: [0x5b514f,0xaca196,0xede5d6,0xbc8776,0xd8a591,0xa84c3d,.98]
};
const {sin,cos,PI}=Math;
const smooth=T.MathUtils.smoothstep;
const beat=(age,start,peak,hold,end)=>smooth(age,start,peak)*(1-smooth(age,hold,end));
const sides=[-1,1];
const skin=new T.MeshStandardMaterial({vertexColors:true,roughness:.91});
// Work in bind space so the fine grain stays on the skin as muscles
// move. Fade strands at subpixel widths. All four use one shader.
skin.onBeforeCompile=s=>{
  const varying='varying vec3 rest; varying float layer;\n';
  s.vertexShader=varying+'attribute float surface;\n'+s.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\nrest=position; layer=surface;');
  s.fragmentShader=varying+`
    float empHash(vec3 p){
      p=fract(p*vec3(.1031,.11369,.13787));
      p+=dot(p,p.yzx+19.19);
      return fract((p.x+p.y)*p.z);
    }
    float grain(vec3 p){
      vec3 u=fract(p),v=floor(p);u=u*u*(3.-2.*u);
      vec4 c=vec4(0.,1.,0.,0.);
      return mix(mix(mix(empHash(v),empHash(v+c.yxx),u.x),
                     mix(empHash(v+c.xyx),empHash(v+c.yyx),u.x),u.y),
                 mix(mix(empHash(v+c.xxy),empHash(v+c.yxy),u.x),
                     mix(empHash(v+c.xyy),empHash(v+1.),u.x),u.y),u.z)-.5;
    }
  `+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    float fp=length(fwidth(rest));
    if(layer<.5){
      vec3 p=rest;
      p.x+=.012*sin(31.*p.y+18.*p.z);
      p.z+=.009*cos(23.*p.y+17.*p.x);
      float nap=grain(p*vec3(469.,69.,469.))*(1.-smoothstep(.0019,.0054,fp));
      float tuft=grain(p*vec3(145.,37.,145.))*(1.-smoothstep(.005,.018,fp));
      diffuseColor.rgb*=1.+.73*tuft+.92*nap+.48*grain(p*17.);
    }else if(layer<1.5){
      roughnessFactor=.69;
      diffuseColor.rgb*=1.+.23*grain(rest*84.)+.32*grain(rest*445.)*(1.-smoothstep(.001,.004,fp));
    }else{
      // A dark limbus and fine radial filaments surround the pupil. The
      // entire cornea turns as one with the eyeball, independent of lids.
      vec2 q=(rest.xy-vec2(sign(rest.x)*.061,1.021))/.024;
      float r=length(q);
      float strands=grain(vec3(q/max(.15,r)*38.,r*7.));
      vec3 iris=diffuseColor.rgb*(.82-.30*q.y+.52*strands);
      vec3 eye=mix(vec3(.009,.006,.004),iris,smoothstep(.52,.62,r));
      eye=mix(eye,vec3(.027,.012,.009),smoothstep(.87,1.02,r));
      eye=mix(eye,vec3(.17,.11,.076),smoothstep(1.,1.15,r));
      eye*=1.-.66*smoothstep(.2,1.33,q.y);
      eye+=vec3(.9,1.,1.)*(1.-smoothstep(.056,.168,length(q-vec2(-.28,.34))));
      eye+=vec3(.23,.26,.28)*(1.-smoothstep(.024,.083,length(q-vec2(.34,-.3))));
      diffuseColor.rgb=eye;
      roughnessFactor=.24;
    }`);
};

export function createEmp(rig,obj){
  const {bone,bind,profile,path,oval,sheet}=rig;
  const [dark,fur,ruff,mask,cheek,iris,size]=coats[obj.npc]||coats[100];
  const phase=(obj.npc>0?obj.npc:obj.id||1)*2.37;
  const tint=(base,to,amount)=>new T.Color(base).lerp(new T.Color(to),amount).getHex();
  const elder=obj.npc===101,alert=obj.npc===98,gatherer=obj.npc===6;
  const shadow=tint(fur,dark,.49),guard=tint(fur,ruff,.12);
  const temple=tint(mask,dark,.63),socket=tint(mask,0x2b1110,.78);
  // The close camera fills much of the frame with the speaker's eyes.
  // Sample the curved surfaces more densely than the small limb joints.
  function round(color,x,y,z,w,h,d,n=20){
    const rows=[],rings=n<20?8:n===20?10:12;
    for(let i=0;i<=rings;i++){
      const a=(i+.04)*PI/(rings+.08);
      rows.push([y-h*cos(a),w*sin(a),d*sin(a),z,x,.94-.16*cos(a)]);
    }
    profile(color,rows,n);
  }
  const zones=[],weights=[];
  // Keep folds at a joint continuous without adding a separate mesh.
  function blend(first,second,amount,draw){
    const start=rig.count;
    draw();
    weights.push({start,end:rig.count,first:first.userData.index,second:second.userData.index,amount});
  }
  function joint(parent,x,y,z,zone=0){
    const b=bone(parent,x,y,z);
    zones[b.userData.index]=zone;
    return b;
  }
  const hip=joint(null,0,448,0);
  profile(shadow,[[360,76,63,-14],[404,122,91,-15],[455,139,102,-13],[525,108,88,-8]],16);
  const spine=joint(hip,0,470,0);
  profile(fur,[[405,97,82,-14,0,.63],[473,132,111,-12],[557,126,111,-6],
    [644,136,115],[711,152,123,4],[775,171,122,11],[816,143,105,15],[881,86,82,34]],22);
  profile(ruff,[[464,34,14,92,0,.41],[540,69,33,80,0,.67],[625,87,34,92,0,.92],
    [715,110,45,98],[789,89,33,116,0,.81],[841,69,36,92,0,.54]],18);
  // Long hair against the bib and swept back over the shoulders.
  for(const k of sides){
    for(let i=0;i<13;i++){
      const a=i*.255,x=131*k*sin(a),z=114*cos(a),l=cos(5.69*i+phase+k*.81);
      const lock=tint(i<6?ruff:fur,shadow,.18+.15*l);
      const length=693+36*l-(i<4?(4-i)*12:0);
      path(lock,[[x*.57,871,z*.62+13,22,.4],[x,798,z*1.16+17,37,.76],
        [x*1.15,729+l*15,z*1.26+10,21],[x*1.21+k*7,length,z*1.25,1,.83]],7,.69);
      for(let j=0;j<2;j++){
        const dx=k*(15*j-7),dz=z*.1;
        path(j===1?lock:i<6?ruff:guard,[[x+dx,788,z*1.18+10,6,.75],
          [x*1.09+dx,751+l*12,z*1.24+dz+14,8],[x*1.21+dx,length-15*sin(j*12.5+i),z*1.25+dz,1]],4,.64);
      }
    }
    for(let i=0;i<11;i++){
      const y=699-18*i,x=k*(95-i*3),w=sin(i*9+phase);
      path(tint(fur,ruff,.33+.22*w),[[x,y+28,102-i*2,9,.72],[x+4*k,y,114-i*2,13],
        [x+k*w*17,y-53+12*w,110-i*2,1]],5,.53);
    }
  }

  const neck=joint(spine,0,857,44);
  profile(shadow,[[814,75,70,58,0,.56],[859,122,108,52],[940,165,138,39],
    [1047,183,155,40],[1104,169,145,45],[1158,132,113,46],[1193,59,60,43],[1200,4,5,43]],26);
  const eyes=[];
  const tail=[];
  const facial=joint(neck,0,963,80,1);
  // A bare heart-shaped area of skin meets the sideburns. The muzzle
  // and lips project forward under a shallow saddle between the eyes.
  const cheekbone=alert?130:elder?141:149;
  profile(mask,[[840,38,42,140,0,.67],[879,86,64,124],[940,cheekbone,80,115],
    [980,cheekbone+5,81,117],[1016,144,81,121],[1062,132,73,133],
    [1097,106,62,139],[1115,87,53,142],[1132,50,37,148]],30);
  const lips=tint(mask,0x783d36,.65),mouthWidth=alert?78:elder?85:82;
  const noseDepth=gatherer?251:alert?255:259;
  profile(cheek,[[870,44,34,193,0,.6],[880,74,56,197,0,.76],[889,89,69,193,0,.91],
    [909,94,74,190],[928,87,68,187],[945,72,57,182],[977,55,34,162]],28);
  // Wrap the lip seam around the snout. The inner mouth connects both
  // lips, narrowing toward the corners even with the jaw fully open.
  const lipLine=(y,r)=>Array.from({length:19},(_,i)=>{
    const a=(i-9)*.111;
    return [mouthWidth*sin(a),y+17*(1-cos(a)),194+63*cos(a),r*(1-.78*a*a)];
  });
  path(lips,lipLine(881,4.5),9);
  const jaw=joint(facial,0,889,139,1);
  jaw.name='Emp jaw';
  blend(facial,jaw,(x,y,z,i)=>(1-Math.floor(i/19)/3)*(1-((i%19-9)/9)**4),()=>{
    sheet(0x280f10,18,3,(u,v)=>{
      const a=(u-.5)*1.975;
      return [mouthWidth*sin(a),878+(16*v-8)*(1-a*a)+17*(1-cos(a)),193+61*cos(a)-sin(PI*v)*4];
    });
  });
  blend(facial,jaw,x=>Math.max(0,1-(x/.071)**4),()=>{
    profile(tint(cheek,mask,.42),[[826,22,23,171],[833,46,38,178],[841,65,53,186],
      [860,mouthWidth,63,188],[872,mouthWidth+1,64,190],[879,mouthWidth,54,192]],24);
    path(lips,lipLine(872,5.8),9);
    path(0x512b21,lipLine(876,2.3),7);
  });
  bind(facial);
  profile(mask,[[930,24,14,noseDepth-22],[967,31,27,noseDepth-38],
    [1006,20,25,192],[1048,16,23,188],[1062,21,20,186]],18);
  const leather=tint(dark,mask,.18);
  profile(leather,[[928,10,12,noseDepth-2,0,.56],[937,28,21,noseDepth-7,0,.73],
    [946,39,22,noseDepth-10],[954,40,23,noseDepth-13],
    [962,29,20,noseDepth-17],[973,14,13,noseDepth-21]],22);
  path(tint(mask,cheek,.57),[[0,906,263,1],[0,917,263,3],[0,934,noseDepth+6,3]],7);
  if(elder)for(let i=0;i<3;i++){
    const z=205-i*2;
    path(tint(mask,dark,.38),[[-62,1080+i*9,z-12,.5],[-27,1076+i*9,z,1.5],
      [0,1074+i*9,z+1,1.5],[35,1077+i*9,z-1,1.6],[64,1081+i*9,z-11,.5]],5);
  }
  for(const k of sides){
    bind(facial);
    oval(0x221010,k*22,944,noseDepth+8,9,5.5,4,11);
    path(tint(mask,leather,.82),[[k*7,943,noseDepth+8,1.5],[k*18,951,noseDepth+10,3],
      [k*29,951,noseDepth+5,3],[k*35,945,noseDepth,1]],8);
    for(let i=0;i<8;i++){
      const x=24+i*7,y=911+6*sin(i*4),z=264-.005*x*x;
      oval(tint(mask,dark,.27),k*x,y,z,1.6,1.7,2.5,5);
      if(i%2===0)path(tint(mask,ruff,.34),[[k*x,y,z,.8],[k*(x+10),y-3,z+5,.52],[k*(x+23),y-8,z+7,.16]],4);
    }
    round(tint(mask,cheek,.11),k*84,959,143,50,57,39,18);
    round(tint(mask,socket,.6),k*61,1022,179,56,48,28);
    path(mask,[[k*12,1015,207,3],[k*30,993,210,7],[k*60,983,205,10],
      [k*90,990,194,8],[k*113,1017,177,5]],10);
    if(elder)for(let i=0;i<3;i++){
      const shade=tint(mask,dark,.23);
      path(shade,[[k*32,977-i*5,207,1],[k*61,969-i*5,197,1.8],
        [k*94,976-i*6,186,1.3],[k*126,1001-i*6,166,.6]],5);
      path(shade,[[k*96,1012,192,1],[k*116,1016-i*6,171,1.8],[k*136,1022-i*10,147,.6]],6);
    }
    // Separate curved lids turn around the same horizontal axis as the
    // eye. Blinking sweeps the lash line across an undistorted iris.
    const cx=k*61,cy=1021,cz=187;
    const eye=joint(facial,cx,cy,cz,2);
    eye.name='Emp eye';
    round(iris,cx,cy,cz,40,36,36,26);
    function lid(side){
      const upper=side===1;
      const lid=joint(facial,cx,cy,cz,1);
      lid.name=upper?'Emp upper lid':'Emp lower lid';
      const shell=(u,v,r)=>{
        const a=(u-.5)*PI,ac=cos(a);
        const edge=(upper?.665:-.5)*(.80+.20*ac)+k*(u-.5)*.07;
        const b=edge+side*v*1.5;
        return [cx+sin(a)*43,cy+r*ac*sin(b),cz+r*ac*cos(b)];
      };
      sheet(upper?tint(mask,temple,.35):mask,18,7,(u,v)=>[
        ...shell(u,v,38.6),.82+.28*sin(PI*v)-.22*v],!upper);
      path(upper?socket:temple,Array.from({length:19},(_,i)=>[
        ...shell(i/18,0,39),.65+(upper?2.45:1.33)*sin(PI*i/18)]),6);
      return lid;
    }
    const upper=lid(1),lower=lid(-1);
    const brow=joint(facial,k*64,1073,190,1);
    path(mask,[[k*5,1057,201,8],[k*27,1063,207,15],[k*63,1068,199,17],
      [k*94,1063,188,15],[k*114,1047,170,15],[k*135,1031,152,5]],12);
    const browHair=elder?guard:temple;
    path(browHair,[[k*9,1069,210,3],[k*27,1071,217,8],[k*52,1074,214,10],
      [k*78,1073,205,9],[k*109,1057,182,7],[k*144,1033,150,1]],8);
    for(let i=0;i<15;i++){
      const x=11+7.1*i,y=1069+6*sin(i*.28)-.022*i*i,z=227-.0035*x*x;
      path(i%3?browHair:elder?ruff:dark,[[k*x,y-7,z-5,1.8],[k*(x+4),y,z,2],
        [k*(x+16),y+6+4*sin(i),z-9,.35]],4);
    }
    const ear=joint(facial,k*161,994,62,1);
    eyes.push({eye,upper,lower,brow,ear,k});
    round(mask,k*178,994,54,43,69,31,18);
    round(tint(temple,0xb24a40,.36),k*187,994,72,25,48,16,15);
    path(tint(mask,cheek,.52),[[k*173,940,74,4],[k*201,964,81,9],[k*213,997,79,10],
      [k*208,1031,76,10],[k*191,1050,75,8],[k*164,1043,76,4]],9);
    path(mask,[[k*177,965,87,3],[k*191,978,89,5],[k*187,1001,88,7],
      [k*196,1029,83,3]],8);
    bind(neck);
    // Brow to cheek: a swept ruff for Saralek, fuller sideburns for
    // Trellek and a longer, silver-tipped mantle for Salamon.
    for(let i=0;i<13;i++){
      const a=i*.22,x=k*162*sin(a),z=40+132*cos(a),l=sin(phase+17*i);
      const outer=alert?1.31:elder?1.13:1.17;
      if(i>2)path(i%3?fur:shadow,[[x*.69,1154,z*.86,23],[x*.91,1116,z*.97,31],
        [x,1081,z,34],[x*1.09,1013+l*16,z-12,25],[x*outer,970+l*36,z-66,1]],8,.77);
      if(i>3)path(i%3?shadow:fur,[[x*.95,1005,z,21,.65],[x*.99,951,z+9,28],
        [x*.95,903,z+4,24],[x*1.05,(elder?802:858)+37*l,z-16,1]],7,.68);
    }
    for(let i=0;i<13;i++){
      const x=126+6*sin(i*7.44+k),y=1054-12*i,j=sin(i*2.9+phase+k);
      const tip=(alert?58:gatherer?26:37)+11*j,drop=(elder?116:78)+14*j;
      const base=tint(i%2?fur:shadow,guard,.33+.26*j);
      path(base,[[k*x,y,144,11],[k*(x+15),y-23,137,16],
        [k*(x+tip*.55),y-drop*.64,126,10],[k*(x+tip),y-drop,99,1]],6,.54);
      const fade=elder?ruff:guard;
      path(i%2?fade:base,[[k*(x-7),y+3,146,3],[k*(x+10),y-14,147,5],
        [k*(x+tip*.58),y-drop*.65,128,3],[k*(x+tip),y-drop-7,105,.4]],4);
    }
    for(let i=0;i<14;i++){
      const x=115-i*4.4,y=948-i*4.8,l=sin(i*4.28+phase+k),z=164+.22*i;
      const length=(elder?95:gatherer?64:45)+19*l;
      const c=tint(fur,elder?ruff:guard,.5+.36*l);
      path(c,[[k*x,y,z,7,.71],[k*(x+13),y-21,z+5,10],
        [k*(x+19+11*l),y-length*.72,z-2,7],[k*(x+26+13*l),y-length,z-6,.5]],6,.58);
    }
  }
  for(let i=-14;i<=14;i++){
    const x=i*9.2,l=sin(phase+4*i),curl=11*sin(phase+1.43*i);
    const rise=elder?12:gatherer?21:alert?9:3;
    const sweep=alert?-35:elder?21*Math.sign(i):gatherer?17:39;
    const z=204-.0034*x*x,base=(elder?1100:alert?1076:1091)+8*l-11*Math.cos(x*.052);
    const top=1181+rise-.003*x*x;
    const root=tint(shadow,fur,.56+.44*l),tip=tint(fur,guard,.67+.32*l);
    path(root,[[x,base,z-4,5],[x*1.05,1119,z-8,14],[x*1.12+curl,top-38,z-44,17],
      [x*1.08+sweep*.53,top,z-103,17],[x+sweep,top+2*l,z-167,12],
      [x+sweep*1.12,top-25+6*l,z-225,.5]],7,.7);
    for(let j=0;j<2;j++){
      const u=x+j*5;
      path(j?root:tip,[[u,base-l*4,z-7,1],[u*1.02,1118,z+1,5],
        [u*1.09+curl,top-36,z-36,7],[u*1.11+sweep*.56,top+13,z-99,7],
        [u+sweep+3*l,top+13+4*l,z-164,4],[u+sweep*1.16+7*l,top-22+19*l,z-211,.4]],4);
    }
  }
  const limbs=[];
  for(const k of sides){
    const x=k*88;
    const thigh=joint(hip,x,448,0);
    const shin=joint(thigh,x,250,0);
    blend(thigh,shin,(x,y)=>1-T.MathUtils.smoothstep(y,.189,.302),()=>{
      profile(fur,[[44,28,32,0,x,.48],[94,34,43,-9,x,.61],[169,50,60,-18,x,.72],
        [216,54,51,-3,x,.76],[245,55,60,2,x,.87],[276,61,67,4,x],
        [357,76,84,-3,x],[420,75,81,-9,x,.8],[467,41,47,-8,x,.57]],14);
    });
    const foot=joint(shin,x,54,0,1);
    foot.name='Emp foot';
    profile(mask,[[4,47,76,34,x,.41],[15,54,87,37,x,.78],
      [42,50,81,27,x],[62,34,48,0,x],[87,24,27,0,x]],13);
    for(let i=-2;i<=2;i++){
      const tip=149-6*i*i;
      oval(cheek,x+19*i,19,tip-30,12,16,34,7);
      oval(dark,x+19*i,26,tip-9,8,7,12,6);
    }
    // Long forearms and opposing thumbs, with dark fingertips.
    const u=k*176,v=k*212;
    const arm=joint(spine,u,764,0);
    const fore=joint(arm,v,545,0);
    blend(arm,fore,(x,y)=>1-T.MathUtils.smoothstep(y,.485,.599),()=>{
      profile(fur,[[305,32,33,0,v,.47],[352,39,46,3,v,.62],[461,56,63,4,v,.68],
        [511,54,55,0,v,.74],[545,49,52,-4,v,.72],[581,53,56,-2,v,.87],
        [661,61,71,0,k*202],[741,72,82,4,u],[788,68,73,6,u],[824,42,44,8,u],
        [832,16,14,9,u]],14);
    });
    for(let j=0;j<4;j++){
      const a=j*1.3;
      path(fur,[[v+k*46*sin(a),522,43*cos(a),12],[v+k*55*sin(a),474,52*cos(a),13],
        [v+k*44*sin(a),390+18*sin(a*3),48*cos(a),1]]);
    }
    const hand=joint(fore,v,313,0,1);
    hand.name='Emp hand';
    oval(mask,v,282,6,36,58,49,12);
    path(cheek,[[v-k*8,300,33,19],[v-k*25,279,59,15],[v-k*38,242,53,11],[v-k*47,235,41,8]],9);
    const fingers=joint(hand,v,253,0,1);
    for(let i=0;i<4;i++){
      const z=-26+i*21,y=170+9*(i-2)**2;
      // Free the index finger to point during the honey request.
      if(i===3)bind(hand);
      path(mask,[[v+k*9,264,z,14],[v+k*12,218,z*1.09,11],[v-k*2,y+12,z*1.14,10],
        [v-k*18,y,z*1.15,8]],8);
      oval(dark,v-k*15,y+1,z*1.15,7,7,7,6);
    }
    limbs.push({k,thigh,shin,foot,arm,fore,hand,fingers});
  }
  // One uninterrupted tail. Share each ring between adjacent joints so
  // rapid lateral movement cannot separate it into individual cylinders.
  for(let i=0;i<9;i++){
    tail.push(joint(tail.at(-1)||hip,0,442,-83-i*74));
  }
  const tailStart=rig.count,segments=10;
  path(shadow,Array.from({length:20},(_,i)=>[0,442,-64-i*36,i===19?4:36-.88*i]),segments);
  const mesh=rig.finish({padding:.88});
  const idx=mesh.geometry.attributes.skinIndex;
  const {position,skinWeight}=mesh.geometry.attributes;
  for(const {start,end,first,second,amount} of weights){
    for(let i=start;i<end;i++){
      const w=amount(position.getX(i),position.getY(i),position.getZ(i),i-start);
      idx.setXY(i,first,second);
      skinWeight.setXY(i,1-w,w);
    }
  }
  const mid=new T.Color(fur),tip=new T.Color(ruff),hair=new T.Color();
  for(let i=tailStart;i<idx.count;i++){
    const ring=Math.floor((i-tailStart)/segments),f=Math.max(0,Math.min(8,(ring-1.5)*.5));
    const a=Math.floor(f),b=Math.min(a+1,8),w=f-a;
    idx.setXY(i,tail[a].userData.index,tail[b].userData.index);
    skinWeight.setXY(i,1-w,w);
    hair.setHex(shadow).lerp(mid,T.MathUtils.smoothstep(ring,7,13))
      .lerp(tip,T.MathUtils.smoothstep(ring,13,16));
    mesh.geometry.attributes.color.setXYZ(i,hair.r,hair.g,hair.b);
  }
  const layer=Uint8Array.from({length:idx.count},(_,i)=>zones[idx.getX(i)]);
  const expression=obj.remains?null:mouthCurve(mesh,.878,.069,.189,facial,jaw);
  mesh.geometry.setAttribute('surface',new T.BufferAttribute(layer,1));
  mesh.material=skin;
  mesh.scale.setScalar(size);
  const group=new T.Group();
  group.add(mesh);
  const steps=gait(obj.npc||1,size,.198,.196,{center:.051,length:.1,narrow:.018,width:size*.68});
  const soles=group.userData.soles=[new T.Vector3(),new T.Vector3()];
  let last,rest=0,sit=0,crouch=0,attention=0,gesture=0,point=0,nerves=0;
  group.userData.animate=(time,walking,speech,frame=obj.frame,framed=false,context)=>{
    const variant=(context?.actor??obj).fallVariant;
    if(variant!=null){
      fallenCreature(variant,hip,spine,neck,limbs,.145);
      const prone=(variant>>1)===1;
      neck.rotation.x=prone?-.69:variant<2?.17:-.05;
      jaw.rotation.x=.05;
      expression?.(0);
      for(const {upper,lower} of eyes){
        upper.rotation.x=.8;
        lower.rotation.x=-.414;
      }
      for(const {fingers,k} of limbs)fingers.rotation.z=-k*.18;
      // Slip the tail out from under the hips, curling off to one side.
      const side=variant%2?1:-1;
      tail.forEach((joint,i)=>{
        if(prone)joint.rotation.set(i===0?2.49:i<6?-.113:.08,side*(i<5?.14:.24),0);
        else joint.rotation.set(i===0?1.5:0,side*(i===0?.56:.24),0);
      });
      group.userData.eyeHeight=.18*size;
      return;
    }
    const dt=last==null?1:Math.min(.12,Math.max(0,time-last));last=time;
    const t=time+phase,f=frame&15;
    const g=steps(time,walking,context?.move);
    const fade=1-Math.exp(-dt*14);
    const cue=!walking&&(f===13||context?.actor?.hp<=0)?null:context?.delivery;
    const smile=cue?.smile||0,shrug=cue?.shrug||0,sigh=cue?.sigh||0,arch=cue?.brow||0;
    expression?.(smile);
    rest+=((!walking&&(f===13||context?.actor?.hp<=0)?1:0)-rest)*fade;
    sit+=((!walking&&f===10?1:0)-sit)*fade;
    crouch+=((!walking&&f===12?1:0)-crouch)*fade;
    const {flinch=0,wind=0,thrust=0}=context?.battle||{};
    const talk=(speech||0)*(1-rest),pulse=sin(t*(elder?2.12:alert?3.1:2.6));
    const age=cue?.empAge||0;
    const sniff=cue?.emp==='honey'?beat(age,.03,.45,1.12,1.72):0;
    const regard=cue?.emp==='elder'?beat(age,0,.65,1.62,2.9):0;
    const raise=cue?.emp==='honey'?beat(age,.81,1.39,2.66,3.28):0;
    const shy=cue?.emp==='nervous'?beat(age,0,.48,1.37,2.82):0;
    const listen=(framed?1:0)*(1-g.weight)*(1-rest);
    const blend=1-Math.exp(-dt*8.5);
    attention+=(listen-attention)*blend;
    point+=(raise-point)*blend;
    nerves+=(shy-nerves)*blend;
    gesture+=(talk*(1-g.weight)-gesture)*blend;
    const glance=(alert?.093:.035)*Math.tanh(5*sin(t*1.51+cos(t)))+.29*(cue?.glance||0);
    hip.position.set(g.shift,.448-g.dip-.286*rest-.168*crouch+.039*sit,0);
    hip.rotation.x=-PI*.5*rest;
    spine.rotation.set((elder?.11:.065)+.145*g.weight+.16*thrust-.11*flinch+.015*pulse+
        .063*sniff-.074*nerves+.044*regard+.041*sigh,
      .105*g.swing+.029*sin(t*1.7)+.21*nerves-.10*point,
      .018*sin(t)+.08*flinch-.025*g.swing);
    const watch=framed?0:T.MathUtils.clamp(context?.watch||0,-1,1)*.22*(1-g.weight);
    neck.rotation.set((elder?-.106:-.052)-.109*g.weight+.028*cos(t*1.81)+.162*(cue?.nod||0)-
      attention*.215+talk*.036*sin(t*7.3)+sniff*(.114+.046*sin(age*21))+.112*point-.076*regard+.2*(cue?.pitch||0),
      watch+.048*sin(t*1.64)+.58*glance*(1-g.weight)-.178*nerves+.062*point+.26*(cue?.shake||0),
      .045*sin(t*.94)+.031*talk+.12*nerves-.092*regard+.23*(cue?.tilt||0));
    jaw.rotation.x=Math.max(.21*talk*(.55+.27*sin(t*24)+.18*sin(t*37+cos(t*6))),.086*smile,.073*sigh);
    const blink=Math.max(rest,cue?.blink||0,smooth(cos(t*1.74+.42*sin(t)),.978,.9988));
    for(const {eye,upper,lower,brow,ear,k} of eyes){
      const close=Math.max(blink,k>0?cue?.wink||0:0);
      const squint=.14*regard+.08*sniff+.069*smile+(elder?.042:0)-.109*arch;
      upper.rotation.x=.8*close+squint*(1-close);
      lower.rotation.x=-.414*close-squint*.47*(1-close);
      eye.rotation.set(-.055*attention+.079*point+.012*sin(t*3.42),-k*.042+glance+.32*watch,0);
      brow.position.y=.11+.004*talk*sin(t*6+k)+.002*sin(t*1.6+k*.8)+.005*nerves-.004*regard+.011*arch;
      brow.rotation.z=k*(.041*sin(t*1.88+k)-.11*nerves+.075*regard-.115*arch-.098*smile);
      const flick=smooth(sin(2.1*t+k),.952,1)*(1-rest);
      ear.rotation.y=k*(.047*pulse+.153*flick+.21*nerves-.105*sniff);
    }
    for(const {k,thigh,shin,foot,arm,fore,hand,fingers} of limbs){
      const index=k>0?1:0,leg=g.legs[index],motion=g.swing*k;
      const lateral=-g.shift-k*.018*leg.narrow;
      soles[index].set(k*(.088-.018*leg.narrow)*size,(leg.y+.61*rest)*size,
        (leg.z+.051+.198*sit+.155*crouch)*size);
      soles[index].ground=leg.ground*size;
      thigh.rotation.x=leg.thigh-1.53*sit-.9*crouch-.48*rest;
      shin.rotation.x=leg.shin+1.52*sit+1.92*crouch+.98*rest;
      shin.position.x=lateral*.64;
      foot.position.x=lateral*.36;
      foot.rotation.x=leg.foot-1.02*crouch;
      const reach=k===1?.75:.25;
      const signal=k===1?point:0;
      const handTalk=gesture*(.54+.35*sin(t*3.3+k*1.4))*(k===(elder?-1:1)?1:.46);
      const cradle=nerves*(k===1?.78:.95);
      arm.rotation.set(.095+.49*motion-.25*sit-.40*handTalk-1.50*signal-.34*cradle-
          reach*(wind+1.35*thrust)+.032*sin(t*1.24+k),
        k*(.046-.37*signal-.58*cradle),k*(.059+.025*pulse+.17*handTalk+.24*rest-.105*cradle+.4*shrug));
      fore.rotation.set(-.48-.17*g.run-.92*handTalk-.59*sit-.47*wind+.24*thrust-
        1.02*cradle-.40*signal-.039*sin(t*1.5+k)-.77*shrug,0,-k*(.16*handTalk+.22*cradle));
      hand.rotation.set(.18-.16*handTalk+.45*signal,k*(.21+.32*handTalk+.48*signal),
        k*(.091*cos(t*2.29+k)+.12*cradle));
      fingers.rotation.z=-k*(.16+.07*pulse+.24*cradle+.87*signal-.09*handTalk);
    }
    for(let i=0;i<tail.length;i++){
      const sway=.081*sin(t*2.1-.41*i)+.071*g.swing+.041*nerves;
      // A sleeping Emp rolls onto its back. Unwind at the rump so the
      // tail curls alongside the body instead of trailing below the floor.
      const bend=i===0?-.67+.19*g.run+.31*crouch:.39-.32*cos(i*.69);
      tail[i].rotation.set((bend+.04*sin(t*3-i*.54))*(1-rest)+(i===0?1.46:0)*rest,
        sway+.064*cos(i*.51+phase)+rest*.24,0);
    }
    group.userData.eyeHeight=(1.02-.82*rest-.17*crouch+.039*sit-g.dip)*size;
  };
  group.userData.dispose=()=>{mesh.skeleton.dispose();mesh.geometry.dispose();};
  group.userData.animate(0,false,0);
  return group;
}
