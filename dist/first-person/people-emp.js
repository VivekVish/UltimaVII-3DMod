import * as T from 'three';
import {maneSurface} from './avatar-mane.js';
import {gait} from './people-gait.js';
import {fallenCreature} from './people-fallen-creatures.js';
import {mouthCurve} from './people-mouth.js';

// The close portraits give the four speakers different coats, face masks
// and irises. The long, light-tipped tail follows the walking sprites.
const coats={
  //       guard hair, underfur, ruff,    mask,     muzzle,   eye,     scale
  6:   [0x321f16,0x754428,0xc39b70,0x985f43,0xb88060,0x57632f,1],
  98:  [0x391f19,0x783523,0xc5945e,0x8c543c,0xb27b59,0x75572b,.97],
  100: [0x402921,0x8d492d,0xbe8655,0xa96c52,0xcd8f71,0x735531,1.015],
  101: [0x504643,0x9f9387,0xe8e0d3,0xb47d6f,0xd6a18c,0x673324,.98]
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

// Use the existing portrait fibre atlas at conversation distances. Keep
// the solid coat on the skinned mesh for distant actors and baked bodies.
let mane;
function empFur(neck,seed,draw){
  if(!mane){
    mane=maneSurface();
    mane.depthWrite=false;
    mane.roughness=.82;
  }
  const position=[],normal=[],fibre=[],uv=[],color=[],index=[];
  function random(){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return seed/4294967296;
  }
  const curve=new T.QuadraticBezierCurve3(),p=new T.Vector3(),rgb=new T.Color();
  const axis=new T.Vector3(),tangent=new T.Vector3(),side=new T.Vector3();
  function tuft(shade,root,mid,tip,width){
    const lane=width>15?1+Math.floor(random()*5):6+Math.floor(random()*2);
    curve.v0.set(...root);
    curve.v1.set(...mid);
    curve.v2.set(...tip);
    rgb.setHex(shade).multiplyScalar(1.48+random()*.83);
    for(let j=0;j<=5;j++){
      const v=j/5;
      curve.getPoint(v,p);
      curve.getTangent(v,tangent);
      axis.set(p.x,p.y-1014,p.z-41).normalize();
      side.crossVectors(tangent,axis).normalize();
      const span=width*(.48+.42*sin(PI*v)-.25*v*v);
      for(const k of sides){
        position.push(.001*(p.x+k*side.x*span),.001*(p.y+k*side.y*span),.001*(p.z+k*side.z*span));
        normal.push(axis.x,axis.y,axis.z);
        fibre.push(tangent.x,tangent.y,tangent.z);
        uv.push((lane+.5+.485*k)/8,v);
        color.push(rgb.r,rgb.g,rgb.b,.64*sin(PI*v));
      }
      if(j){
        const i=position.length/3-4;
        index.push(i,i+1,i+2,i+2,i+1,i+3);
      }
    }
  }
  draw(tuft,random);
  const g=new T.BufferGeometry();
  g.setIndex(index);
  for(const [name,data,n] of [['position',position,3],['normal',normal,3],['fibre',fibre,3],
      ['uv',uv,2],['color',color,4]])g.setAttribute(name,new T.Float32BufferAttribute(data,n));
  const strands=new T.Mesh(g,mane);
  strands.position.copy(neck.userData.pivot).negate();
  strands.receiveShadow=true;
  const lod=new T.LOD();
  lod.addLevel(strands,0);
  lod.addLevel(new T.Group(),9);
  neck.add(lod);
  return g;
}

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
  // Fade the pale throat into the torso beneath the longer shoulder hair.
  const chestStart=rig.count;
  profile(fur,[[405,97,82,-14,0,.63],[473,132,111,-12,0,.72],[557,126,115,-6,0,.83],
    [644,136,125],[711,152,132,4],[775,171,131,11],[816,143,112,15],[881,86,82,34]],32);
  const chestEnd=rig.count;
  for(const k of sides){
    for(let i=0;i<24;i++){
      const a=(i+.5)*.13,x=k*151*sin(a),z=128*cos(a),l=cos(5.69*i+phase+k*.81);
      const color=tint(fur,ruff,(.66+.24*l)*(1-smooth(a,.38,1.06)));
      path(color,[[x*.62,856,z*.67+16,9,.58],[x,782,z+14,16,.83],
        [x*1.04,747+l*15,z*1.05+11,11],[x*1.11+k*7,680+35*l,z+10,1,.78]],6,.58);
    }
  }

  const neck=joint(spine,0,857,44);
  // Denser, darker hair at the crown, with a short part over each eye.
  const cap=tint(dark,fur,elder?.48:.21);
  const hairline=x=>(elder?1098:alert?1086:1092)-13*cos(.048*x)-.0015*x*x;
  const beardLine=y=>80+40*smooth(y,910,1010);
  profile(cap,[[806,65,64,47],[834,113,100,50],[881,142,124,43],
    [941,169,145,40],[994,182,155,40],[1035,185,159,40],[1080,176,148,39],
    [1115,161,136,39],[1144,137,121,41],[1173,102,90,41],[1191,60,54,41],[1200,5,5,41]],36);
  const eyes=[],tail=[];
  const facial=joint(neck,0,963,80,1);
  const jaw=joint(facial,0,889,139,1);
  jaw.name='Emp jaw';
  // Both halves of the face meet on a common lip curve. Sample the
  // bridge, eye sockets and muzzle on that same skin to keep the folds
  // continuous when the brows lift or the jaw swings forward.
  const bump=(x,y)=>Math.exp(-x*x-y*y);
  const mouthWidth=alert?64:elder?72:68;
  const lipY=x=>878+7*smooth(Math.abs(x),16,mouthWidth+10);
  const jawWeight=x=>1-smooth(Math.abs(x),mouthWidth*.54,mouthWidth);
  const snoutDepth=gatherer?250:alert?253:256;
  const ridge=x=>1054+9*sin(Math.abs(x)*.028);
  function facePoint(x,y){
    const u=Math.abs(x),dx=u-61,dy=y-1021;
    const orbit=bump(dx/53,dy/42);
    const brow=bump(dx/56,(y-ridge(x))/17);
    const nostril=bump((u-18)/8,(y-944-.36*(u-18))/5.6);
    const nose=bump(x/36,(y-949+.003*u*u)/17);
    const muzzle=(1-smooth(y,928,996))*(1-smooth(u,mouthWidth-10,mouthWidth+48));
    let z=69+138*Math.sqrt(Math.max(0,1-(x/171)**2-((y-1015)/174)**2));
    z-=13*smooth(y,1101,1133);
    z+=19*orbit-23*bump(dx/30,dy/19)+14*brow+13*bump((u-84)/34,(y-968)/29);
    const crease=dy+32-.006*dx*dx;
    z+=6*bump((u-94)/20,dy/26)-2.8*bump(dx/35,crease/3.5);
    z+=6*bump(dx/31,(crease-9)/6);
    z+=(elder?5:8)*bump(x/22,(y-996)/41);
    z=T.MathUtils.lerp(z,snoutDepth-.0063*x*x-.005*(y-904)**2,muzzle);
    z+=26*nose+14*bump((u-23)/13,(y-949)/11)-9*nostril;
    z-=3.5*bump(x/4,(y-915)/19)+3*bump((u-mouthWidth-6)/9,(y-903)/23);
    if(elder){
      z-=3.1*bump(dx/40,(dy+42-.006*dx*dx)/3.6);
      z-=2.6*bump(dx/41,(dy+52-.006*dx*dx)/3.2);
    }
    return {z,muzzle,nose,nostril,orbit,brow};
  }
  const paints=[],tone=new T.Color(),baseColor=new T.Color(mask),muzzleColor=new T.Color(cheek);
  const lipColor=new T.Color(tint(mask,0x542920,.76)),noseColor=new T.Color(tint(0x27181a,mask,.09));
  const socketColor=new T.Color(socket);
  const capColor=new T.Color(cap),beardColor=new T.Color(shadow);
  const faceStart=rig.count;
  // The upper lip and chin roll inwards at the seam so the moving web
  // inside the mouth stays hidden when the mouth is closed.
  function face(u,height,lower){
    // Concentrate the samples near the nostrils and the center of the lips.
    const side=2*u-1;
    const x=(154-49*smooth(height,196,256)-44*smooth(-height,0,54))*(.66*side+.34*side**3);
    const open=jawWeight(x);
    const y=lipY(x)+height+(lower?-1:1)*open;
    const {z,muzzle,nose,nostril,orbit,brow}=facePoint(x,y);
    const distance=Math.abs(height);
    const lip=open*(1-smooth(distance,3,lower?11:8));
    const fold=open*(3.5*bump((distance-4)/4,0)-2*bump(distance/2,0));
    const fringe=smooth(y-hairline(x),-19,2);
    const beard=smooth(Math.abs(x)-beardLine(y),-18,6);
    tone.copy(baseColor).lerp(muzzleColor,.82*muzzle)
      .lerp(socketColor,smooth(orbit,.15,.79)).lerp(muzzleColor,.46*brow)
      .lerp(noseColor,smooth(nose,.20,.385)).lerp(lipColor,lip)
      .lerp(capColor,.97*bump((Math.abs(x)-66)/53,(y-ridge(x)-3)/10))
      .lerp(beardColor,beard).lerp(capColor,fringe);
    tone.multiplyScalar((1-.96*smooth(1.85*nostril,0,1))*(1-.52*bump(x/28,(y-933)/6)));
    if(lower)tone.multiplyScalar(1-.56*(distance/54)**2);
    paints.push(tone.r,tone.g,tone.b);
    return [x,y,z+fold-(lower?muzzle*92*(distance/54)**5:0)];
  }
  bind(facial);
  sheet(mask,80,64,(u,v)=>face(u,v*256,false));
  const chinStart=rig.count;
  sheet(mask,80,18,(u,v)=>face(u,(v-1)*54,true));
  const faceEnd=rig.count;
  blend(facial,jaw,(x,y,z,i)=>(1-Math.floor(i/35)/3)*jawWeight(x*1000),()=>{
    sheet(0x220d10,34,3,(u,v)=>{
      const x=(2*u-1)*mouthWidth,y=lipY(x)+(v-.5)*9;
      return [x,y,facePoint(x,y).z-1.5-3*sin(PI*v)];
    });
  });
  for(const k of sides){
    bind(facial);
    // Fine whiskers grow from the contours of the muzzle.
    for(let i=0;i<7;i++){
      const x=k*(24+5.5*i),y=912+8*sin(i*4+k),z=facePoint(x,y).z;
      oval(temple,x,y,z,1.08,1.08,1,5);
      if(i%2)path(guard,[[x,y,z-1,.53],[x+k*9,y-1,z+4,.43],
        [x+k*(23+7*sin(i)),y-9+5*cos(i),z+8,.1]],4);
    }
    // The lid margins and the cornea share a pivot. The iris remains
    // round as the lids cover it, including during a full blink.
    const cx=k*61,cy=1021,cz=184;
    const eye=joint(facial,cx,cy,cz,2);
    eye.name='Emp eye';
    round(iris,cx,cy,cz,33,31,31,28);
    function lid(side){
      const upper=side===1;
      const lid=joint(facial,cx,cy,cz,1);
      lid.name=upper?'Emp upper lid':'Emp lower lid';
      const shell=(u,v,r)=>{
        const a=(u-.5)*(PI-.02),ac=cos(a);
        const edge=(upper?.63:-.5)*(.78+.22*ac)+k*(u-.5)*.15;
        const b=edge+side*v*1.5;
        return [cx+sin(a)*35,cy+r*ac*sin(b),cz+r*ac*cos(b)];
      };
      sheet(tint(mask,socket,upper?.74:.67),20,7,(u,v)=>[
        ...shell(u,v,33),.6+.44*sin(PI*v)],!upper);
      path(upper?0x260f0e:socket,Array.from({length:21},(_,i)=>[
        ...shell(i/20,0,33.3),.48+(upper?1.56:.85)*sin(PI*i/20)]),6);
      return lid;
    }
    const upper=lid(1),lower=lid(-1);
    const brow=joint(facial,k*64,1073,190,1);
    const shade=elder?fur:tint(temple,mask,.29);
    for(let i=0;i<45;i++){
      const x=k*(14+2.06*i),y=ridge(x)+2+5*sin(i*3.78+k);
      path(i%3?shade:elder?guard:temple,Array.from({length:4},(_,j)=>{
        const u=x+k*(4.1+1.1*sin(i))*j,v=y+2.3*j-.06*i*j+sin(i*13+j);
        return [u,v,facePoint(u,v).z+(j===0?-1:.76),[.55,1.04,.74,.12][j]];
      }),4);
    }
    const ear=joint(facial,k*161,994,62,1);
    eyes.push({eye,upper,lower,brow,ear,k});
    round(temple,k*179,993,61,40,57,23,24);
    round(tint(temple,0x962f22,.25),k*185,993,70,27,44,17,20);
    const rim=Array.from({length:22},(_,i)=>{
      const a=i*.236-2.29;
      return [k*(182+32*sin(a)+4*cos(a)),994+50*cos(a),79+4*cos(a),6+2*cos(a)];
    });
    path(tint(mask,cheek,.23),rim,8);
    path(mask,[[k*175,966,83,3],[k*187,979,87,5],[k*187,991,87,5],
      [k*183,1002,87,5],[k*186,1014,85,4],[k*194,1023,82,2]],8);
  }
  const strands=obj.remains?null:empFur(neck,123+Math.floor(phase),(tuft,random)=>{
    const crown=(u,b,r)=>{
      const d=Math.sqrt(r*r-u*u);
      return [u,1014+d*sin(b),41+d*.89*cos(b)];
    };
    for(const k of sides){
      // The light sideburns extend farther down on the elder. Saralek's
      // sweep back toward the ears and leave more of the jaw visible.
      for(let i=0;i<148;i++){
        const y=870+random()*219,x=k*(beardLine(y)+random()*40-10);
        const z=facePoint(x,y).z+2*random();
        const fall=(elder?94:alert?53:72)*(.55+.7*random());
        const spread=(alert?50:34)*(.5+random());
        const shade=tint(shadow,ruff,(elder?.79:alert?.46:.3)*random());
        tuft(shade,[x,y,z-2],[x+k*spread*.81,y-fall*.3,z+6],
          [x+k*spread,y-fall,z-16-26*random()],5+random()*15);
      }
      const hair=(a,b,r)=>[k*r*sin(a)*cos(b),1014+r*sin(b),41+.88*r*cos(a)*cos(b)];
      for(let i=0;i<138;i++){
        const a=.78+random()*2.36,b=random()*1.68-.54;
        const r=170+random()*13;
        const shade=tint(shadow,fur,random());
        tuft(shade,hair(a,b,r),hair(a+.08,b-.2,r+20),
          hair(a+.17,b-.28-.31*random(),r+17+random()*10),4+random()*15);
      }
    }
    // A heart-shaped hairline over the brows. Vary the direction and
    // height of each speaker's crest over their temples.
    for(let i=0;i<226;i++){
      const x=(random()-.5)*276;
      const y=hairline(x)-22+66*random();
      const a=Math.asin(Math.min(.99,(y-1014)/Math.sqrt(186**2-x*x)));
      const curl=(alert?-17:gatherer?15:elder?10*Math.sign(x):24)+21*(random()-.5);
      const rise=(gatherer?19:elder?12:alert?7:6)*bump(x/94,0);
      const shade=tint(cap,fur,.03+.78*random());
      const start=crown(x,a,192);
      start[2]=Math.max(start[2],facePoint(x,y).z)-1;
      tuft(shade,start,crown(x+curl*.4,a+.39,213+rise*.64),
        crown(x+curl,a+.68+random()*.73,186+rise+random()*10),5+random()*15);
    }
  });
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
  const chest=new T.Color(),throat=new T.Color(ruff);
  for(let i=chestStart;i<chestEnd;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const bib=smooth(z,.05,.12)*smooth(y,.45,.74)*(1-smooth(Math.abs(x),.05,.14));
    chest.fromBufferAttribute(mesh.geometry.attributes.color,i).lerp(throat,.77*bib);
    mesh.geometry.attributes.color.setXYZ(i,chest.r,chest.g,chest.b);
  }
  mesh.geometry.attributes.color.array.set(paints,faceStart*3);
  for(let i=faceStart;i<faceEnd;i++){
    const x=position.getX(i)*1000,y=position.getY(i)*1000;
    const chin=i>=chinStart;
    const second=chin?jaw:eyes[x<0?0:1].brow;
    const w=chin?jawWeight(x):bump((Math.abs(x)-61)/56,(y-ridge(x))/18);
    idx.setY(i,second.userData.index);
    skinWeight.setXY(i,1-w,w);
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
    expression?.(.63*smile);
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
    const accent=context?.battle?0:cue?.handGesture||0;
    gesture+=(accent*(1-g.weight)-gesture)*blend;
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
      const handTalk=k===(elder?-1:1) ? .44*gesture : 0;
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
  group.userData.dispose=()=>{strands?.dispose();mesh.skeleton.dispose();mesh.geometry.dispose();};
  group.userData.animate(0,false,0);
  return group;
}
