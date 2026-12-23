import {Vector3} from 'three';
import {hide} from './people-hide.js';

// Face 254 has a warm gold horn, a copper forelock and a grey muzzle.
// Bind the highlights to the same skinned surface as the short coat.
const {sin,cos,PI}=Math;
const horn=-1,locks=-2,glass=-3;
const lasherHide=hide.clone();
lasherHide.onBeforeCompile=shader=>{
  hide.onBeforeCompile(shader);
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    if(pelt.w<-.5){
      vec3 q=pelt.xyz;
      if(pelt.w< -2.5){
        roughnessFactor=.18;
      }else if(pelt.w< -1.5){
        // Fine, irregular streaks flow down the longer locks. Resolve
        // individual fibres only at conversation distance.
        float strand=46.*(pelt.w+2.)+.43*sin(q.y*27.+q.x*5.);
        float fade=1.-smoothstep(.54,1.64,fwidth(strand));
        float sheen=tufts(vec2(strand,q.y*3.1))*fade;
        diffuseColor.rgb*=1.+.81*sheen+.34*tufts(vec2(strand*.34,q.y*4.));
        roughnessFactor=.44+.23*sheen;
      }else{
        roughnessFactor=.29;
        diffuseColor.rgb*=1.32;
      }
    }
  `);
};

// Give each six-sided lock a continuous cross-section coordinate in
// the coat channel, then blend the shoulder and haunch into the barrel.
export function finishLasher(mesh){
  mesh.material=lasherHide;
  const {position,normal,hair}=mesh.geometry.attributes;
  const p=new Vector3(),n=new Vector3(),round=new Vector3();
  let strand=0;
  for(let i=0;i<hair.count;i++){
    const coat=hair.getX(i);
    if(coat===locks)hair.setX(i,locks+.26*sin(strand++*PI/3+.65));
    if(coat<=0)continue;
    p.fromBufferAttribute(position,i);
    if(Math.abs(coat-.29)<.001||Math.abs(coat-.36)<.001){
      // Keep the jaw mobile without a hard line across the cheek.
      const plane=p.y+p.z-3.15;
      round.set(p.x,plane*.54,plane*.54).normalize();
      n.fromBufferAttribute(normal,i).lerp(round,.61).normalize();
      normal.setXYZ(i,n.x,n.y,n.z);
    }
    if(Math.abs(coat-.34)>.001)continue;
    const front=p.z>.23;
    const blend=Math.min(1,(p.y-.79)*5,(1.68-p.y)*5,(Math.abs(p.z)-.24)*6);
    if(blend<=0)continue;
    round.set(p.x,.55*(p.y-1.21),.72*(p.z-(front?.55:-.64))).normalize();
    n.fromBufferAttribute(normal,i).lerp(round,blend*.78).normalize();
    normal.setXYZ(i,n.x,n.y,n.z);
  }
}

// A straight axis throughout, including the last turn of the fine
// raised spiral. Both its width and pitch decrease towards the tip.
function alicorn(tube,head,y,z){
  const core=[],rib=[],rise=.8,reach=.6;
  for(let i=0;i<=90;i++){
    const t=i/90,u=t*(1.33-.33*t),a=PI*14*t;
    const r=1.2+46*(1-u)**1.18,h=y+rise*555*u,d=z+reach*555*u;
    if(i%6===0)core.push([0,h,d,r,r,.92+.52*u]);
    const side=r*.82*sin(a);
    rib.push([r*.82*cos(a),h+reach*side,d-rise*side,r*.31,r*.31,1.12]);
  }
  tube((p,u,v,i)=>i>11?0xffe6a2:0xe9ad36,head,core,16,horn);
  tube(0xffdc72,head,rib,6,horn);
  tube((p,u,v,i)=>i===1?0x986123:0xf7c160,head,
    [[0,y-13,z-10,57],[0,y+7,z+5,56],[0,y+16,z+12,52]],18,horn);
}

function hair({tube,bone,neck,body,head,tail,hy,hz}){
  const gold=[0xc5803b,0xdf9d50,0xeab66c,0xb87334,0xd49347];
  const fringe=bone('forelock',head,0,hy+183,hz+42);
  const crest=bone('mane',neck,0,1822,716);
  for(let i=0;i<25;i++){
    const k=i/24,side=i%3===0?1:-1;
    const y=1565+562*k+77*sin(k*PI),z=246+701*k;
    const edge=side*(197-88*k),length=259+81*sin(k*PI)+67*sin(i*2.75);
    const root=Math.min(1,k*4);
    const sw=sin(4.5*i),flow=62+26*sw;
    tube(gold[i%5],neck,[[0,y-54,z,49,53,.61,body,neck,root],
      [side*38,y+15,z,44,52,1.02,body,neck,root],
      [edge*.64,y+13,z-8,35,56,1.17,neck,crest,.07],
      [edge*.94,y-21,z-27,33,56,1.06,neck,crest,.14],
      [edge*1.13,y-length*.29,z-flow,31,52,.91,neck,crest,.32],
      [edge*1.28,y-length*.53,z-flow*1.37,23,43,.96,neck,crest,.51],
      [edge*1.35+14*sw,y-length*.79,z-flow*1.38,14,32,1.1,neck,crest,.8],
      [edge*1.40+20*sw,y-length*.966,z-flow*1.74,9,14,1.04,crest],
      [edge*1.49+36*sw,y-length-53,z-flow*2.48,1,2,1.08,crest]],6,locks);
  }
  // Part the forelock around the horn. The longer ends fall below
  // the hairline, away from the two eyes.
  for(let i=0;i<13;i++){
    const s=i<5?1:-1,x=17+13*(i%5),d=39*sin(2.4*i);
    tube(gold[(i+2)%5],head,[[s*x*.46,hy+116,hz-72,36,39,.52],
      [s*x,hy+172+d*.33,hz+9,31,32,1.04],
      [s*(x+18),hy+187+d*.53,hz+91,26,30,1.18,head,fringe,.13],
      [s*(x+46),hy+161+d*.58,hz+173,20,26,1.04,head,fringe,.38],
      [s*(x+56),hy+88+d,hz+244-d*.33,17,18,.94,head,fringe,.73],
      [s*(x+27),hy+31+d,hz+292-d*.67,10,13,1.1,fringe],
      [s*(x-7),hy-26+d*1.15,hz+345-d*.96,5,9,1.12,fringe],
      [s*(x-14),hy-65+d*1.28,hz+393-d*1.1,1,2,1.17,fringe]],6,locks);
  }
  for(let i=0;i<12;i++){
    const a=2.4*i,x=sin(a)*Math.sqrt(i/12),z=cos(a)*Math.sqrt(i/12);
    tube(gold[(i+3)%5],tail,[[34*x,1454,-879,48,48,.68],[x*56,1448,-987+z*42,60,56,.85],
      [x*88,1328,-1068+z*72,63,56],[x*106,1104,-1107+z*82,50,60],
      [x*112+34,887,-1126+z*88,51,57],[x*116+24,654,-1184+z*91,46,48],
      [x*132-17,471+z*85,-1200+z*89,31,31],[x*135,361+z*106,-1235+z*78,16,16],
      [x*155+62,267+118*sin(1.73*i),-1304+z*69,1,3,1.22]],6,locks);
  }
  return (time,live,pace,sway,graze,speaking)=>{
    const drift=.07*sin(time*2.14)*live;
    crest.rotation.set(.055*sway,.078*sway+.5*drift,.45*drift-.054*graze);
    fringe.rotation.set(.066*pace*sin(time*7.2)+.031*Number(!!speaking)*sin(time*4.1),
      drift+.085*sway,-.12*graze+.038*sway);
  };
}

export function lasherHead(rig){
  const {bone,tube,bulb,head,jaw,eyes,ears,sections,hy,hz,coat}=rig;
  const bridge=0xf5eee2,cheek=0xc9c2bb,grey=0x777273,ink=0x211c22;
  tube((p,u,v,i)=>i>=9?grey:i===8?0x99908d:i===7?0xb1a8a3:
    v>.91?bridge:v<-.24?cheek:coat,head,sections([
      [106,-94,39,57],[90,-17,111,111],[49,55,148,158],[-19,122,154,179],
      [-86,182,141,179],[-151,240,123,155],[-212,299,110,131],
      [-257,348,98,119],[-302,387,101,103],[-339,422,112,87],[-380,443,86,56]
    ]),26,.29);
  tube((p,u,v,i)=>i>5?grey:cheek,jaw,sections([
    [-70,-52,66,63],[-126,21,132,111],[-149,111,128,122],
    [-237,169,97,105],[-322,271,78,79],[-399,365,86,58],
    [-431,422,83,44],[-431,459,64,34],[-429,488,35,16]
  ]),18,.36);
  bulb(0x6b6364,head,0,hy-363,hz+432,119,74,93,22,.18);
  for(const s of [-1,1]){
    const x=s*141,y=hy-7,z=hz+164;
    const eye=bone('eye',head,x,y,z);
    eyes.push(eye);
    bulb((p,u,v,i)=>i===3?0x857675:0xc3b9b0,head,s*120,y,z,42,53,72,16,.27);
    tube(cheek,head,[[s*88,y+16,z-95,8],[s*125,y+45,z-52,21],
      [s*144,y+40,z-4,18],[s*132,y+24,z+47,13],[s*106,y-6,z+80,2]],11,.24);
    bulb(ink,eye,x+s*7,y,z,24,29,47,14,0);
    bulb(0x776450,eye,x+s*16,y+1,z+6,19,26,34,14,glass);
    bulb(0x18182a,eye,x+s*22,y+1,z+8,15,14,26,14,glass);
    bulb(0xfff4d9,eye,x+s*36,y+9,z+18,4,6,7,8,glass);
    tube(ink,eye,[[s*149,y+2,z-62,1],[s*162,y+18,z-29,5],
      [s*168,y+25,z+3,7],[s*157,y+13,z+36,5],[s*134,y-12,z+61,1]],7,0);
    // Shallow, sloped nostrils with a soft rim above each one.
    tube(ink,head,[[s*62,hy-328,hz+495,2],[s*78,hy-337,hz+494,16],
      [s*89,hy-351,hz+490,19],[s*98,hy-371,hz+481,10],[s*101,hy-382,hz+472,1]],10,0);
    tube(0x8e8482,head,[[s*54,hy-323,hz+491,1],[s*75,hy-316,hz+486,8],
      [s*92,hy-326,hz+479,11],[s*106,hy-349,hz+465,9],[s*111,hy-377,hz+457,2]],10,.1);
    tube(0x342a2a,jaw,[[0,hy-422,hz+492,3],[s*56,hy-421,hz+476,4],
      [s*85,hy-416,hz+432,5],[s*88,hy-398,hz+373,4],[s*83,hy-384,hz+350,1]],8,0);
    const ear=bone('ear',head,s*82,hy+92,hz-28);
    ears.push(ear);
    tube((p,u,v,i)=>i===5?grey:i>0&&i<5&&v<-.44?0x805951:coat,ear,[
      [s*71,hy+102,hz-24,31,24],[s*94,hy+159,hz-26,51,35],
      [s*109,hy+206,hz-30,52,30],[s*123,hy+256,hz-12,40,24],
      [s*126,hy+293,hz+15,21,15],[s*123,hy+315,hz+39,3,3]],15,.31);
  }
  alicorn(tube,head,hy+122,hz+186);
  return hair(rig);
}
