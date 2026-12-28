import * as T from 'three';
import {hideMesh} from './people-hide.js';
import {lasherHead,finishLasher} from './people-lasher.js';
import {stepFoot,isProne} from './people-stance.js';

const {sin,cos,atan2,PI,min,max,abs}=Math;
const {damp,clamp,smoothstep}=T.MathUtils;
const sides=[-1,1],ivory=0xf3e8d3,ink=0x1e1715;
const chestnut=[0x985030,0x8b462e,0xa96138,0x82422b];
const pied=[0x894531,0x9a583d,0x74382b,0x7f4630];

// All three skeletons face +Z. The bind pose follows the spine from the
// dock to the poll. Articulate the jaw independently of the muzzle.
export function createHooved(obj){
  const {bone,tube,bulb,finish}=hideMesh();
  const {shape,id=shape}=obj;
  const cow=shape===500,deer=shape===502,horse=!cow&&!deer;
  const white=shape===375,draft=shape===796,smith=shape===476;
  const lasher=white&&obj.npc===254;
  const scale=deer?.764:cow?.956:draft?1.065:1;
  const coat=lasher?0xdad5d0:white?0xeee9de:smith?0x885334:cow?pied[id&3]:deer?0xa86337:chestnut[id&3];
  const mane=white?0xe5c17c:smith?0x281f1b:0x50291e;
  const tip=white?0xbb9153:smith?0x1e1919:0x39201c;
  const nose=cow?0xd3907d:deer?ink:white?0xb09b8e:0x574038;
  const fur=cow?3.74+(id%21)*.67:lasher?.34:1;
  const root=bone('ground'),body=bone('barrel',root,0,1150,0);
  const ny=cow?1150:deer?1200:1290,nz=cow?583:470;
  const hy=cow?1450:deer?1930:2010,hz=cow?1130:deer?977:1040;
  const neck=bone('neck',body,0,ny,nz),head=bone('poll',neck,0,hy,hz);
  const jaw=bone('jaw',head,0,hy-92,hz+41);
  const tail=bone('tail',body,0,deer?1365:1435,deer?-740:-900);
  const coatColor=p=>deer&&p.y<877?ivory:coat;
  const profiles=cow?[
    [-1040,1170,14,40],[-997,1150,198,260],[-884,1143,343,398],
    [-679,1110,376,443],[-449,1070,404,462],[-185,1065,462,465],
    [108,1056,479,481],[341,1081,425,468],[565,1120,329,439],
    [706,1111,295,392],[819,1083,216,278],[883,1088,93,148],[897,1100,4,37]
  ]:deer?[
    [-840,1180,28,105],[-789,1158,168,248],[-646,1162,253,326],
    [-442,1158,270,336],[-216,1144,253,331],[19,1111,268,358],
    [231,1090,282,373],[443,1109,257,362],[598,1148,210,296],
    [690,1158,110,178],[730,1160,11,48]
  ]:[
    [-1005,1210,12,29],[-976,1199,145,181],[-896,1207,251,296],
    [-737,1212,336,387],[-545,1200,356,392],[-351,1173,352,389],
    [-149,1141,361,398],[95,1139,378,439],[290,1165,352,461],
    [452,1187,328,454],[611,1191,308,396],[738,1178,258,314],
    [816,1157,173,227],[860,1148,61,121],[872,1150,6,32]
  ];
  tube(coatColor,body,profiles.map(([z,y,w,h])=>[0,y,z,w,h]),24,fur);
  if(cow){
    bulb(0xc48a70,body,0,676,-522,216,181,288,18,.25);
    for(const s of sides)for(const z of [-595,-461])
      tube(0xbb7965,body,[[s*85,584,z,37],[s*102,507,z,31],[s*110,422,z,20],[s*110,416,z,5]],10,.13);
  }
  const neckProfile=cow?[
    [1073,339,281,335,0],[1137,596,309,395,.29],[1173,740,251,368,.62],
    [1220,881,213,314,.89],[1280,973,167,251,1],[1362,1110,144,174,1],[1405,1195,68,83,1]
  ]:deer?[
    [1090,304,218,235,0],[1186,451,241,313,.3],[1333,550,211,293,.67],
    [1490,662,183,247,.96],[1631,753,144,188,1],[1765,853,120,154,1],
    [1881,948,111,124,1],[1956,1027,46,74,1]
  ]:[
    [1126,195,215,279,0],[1203,391,296,399,.24],[1308,517,275,415,.55],
    [1451,630,248,397,.81],[1597,725,213,330,1],[1738,805,178,281,1],
    [1861,889,158,235,1],[1954,967,130,178,1],[2017,1051,113,119,1],[2042,1120,63,62,1]
  ];
  tube((p,u,v)=>deer&&v<-.56?ivory:coat,neck,neckProfile.map(([y,z,w,d,k])=>
    [0,y,z,w,d,1,body,neck,k]),22,fur);

  // The long face is a single tapered surface. Keep the lighter bridge
  // on the midline, with darker skin around the lips and the eyes.
  const face=cow?[
    [110,-69,54,68],[87,-6,152,108],[50,90,177,152],[-20,159,157,171],
    [-92,218,132,158],[-157,277,118,134],[-220,338,117,102],[-249,361,96,81]
  ]:deer?[
    [63,-69,46,60],[55,-5,116,104],[23,80,135,130],[-12,151,126,126],
    [-41,220,92,99],[-75,301,71,74],[-95,360,68,66],[-113,393,24,42]
  ]:[
    [96,-84,43,57],[86,-25,121,114],[47,57,149,159],[-24,119,153,189],
    [-89,177,134,189],[-154,239,120,161],[-222,300,110,129],[-291,359,104,112],
    [-344,402,112,91],[-380,423,75,67]
  ];
  const sections=rows=>rows.map(([y,z,...r])=>[0,hy+y,hz+z,...r]);
  const blaze=(p,u,v,i)=>{
    if(cow)return v>.16&&i>1||i>4?ivory:coat;
    if(deer)return v<-.25||i>=6?ivory:coat;
    if(!white&&!smith&&v>.9&&abs(u)<(i===3?.32:.13)&&i>1)return ivory;
    return i>6?nose:coat;
  };
  if(!lasher)tube(blaze,head,sections(face),24);
  const chin=deer?ivory:cow?0xe8c5ab:white?0xe5d8c9:coat;
  const my=cow?-251:deer?-99:-359,mz=cow?368:deer?378:421;
  const mw=cow?141:deer?68:122,mh=cow?91:deer?46:91;
  if(!lasher)tube(chin,jaw,sections(deer?[[-36,-7,67,45],[-72,86,93,67],[-97,173,71,54],
    [-122,257,54,41],[-136,322,51,33],[-142,376,32,17]]:
    [[-69,-64,55,46],[-111,14,horse?139:103,horse?126:92],
      [-133,109,horse?117:90,horse?133:78],[my*.8-54,mz*.65,mw*.63,mh*.86],
      [my-51,mz-54,mw*.72,mh*.65],[my-75,mz+6,mw*.63,mh*.47],[my-77,mz+44,mw*.28,mh*.23]]),18);
  if(!lasher)bulb(nose,head,0,hy+my,hz+mz,mw,mh,deer?53:93,26,.38);
  const lip=cow?0xa6645c:deer?0xb79779:white?0x927c74:0x463029;
  const eyeX=cow?151:deer?117:139,eyeZ=cow?162:deer?158:166;
  const eyes=[],ears=[];
  if(!lasher)for(const s of sides){
    const x=s*eyeX,z=hz+eyeZ;
    bulb(deer?0xc8834d:coat,head,x*.86,hy+15,z-8,41,57,84,18);
    tube(coat,head,[[x*.77,hy+34,z-89,8],[x,hy+54,z-49,21],
      [x+s*4,hy+49,z,22],[x-s*6,hy+29,z+44,15],[x-s*17,hy-18,z+89,3]],12);
    const eye=bone('eye',head,x,hy,z);
    eyes.push(eye);
    bulb(0x38241d,eye,x,hy,z,21,29,46,16,.05);
    bulb(white?0x52747a:0x5c3520,eye,x+s*8,hy+1,z+6,17,24,33,14,0);
    bulb(0x150f0d,eye,x+s*13,hy+2,z+10,14,20,26,14,0);
    bulb(0xfffae5,eye,x+s*24,hy+10,z+18,5,6,6,8,0);
    tube(ink,eye,[[x-s*6,hy-2,z-56,1],[x+s*13,hy+21,z-26,6],[x+s*15,hy+24,z+9,7],
      [x+s*7,hy+11,z+37,6],[x-s*7,hy-6,z+48,1]],7,0);
    const y=hy+my,a=hz+mz,d=deer?42:83;
    if(!deer){
      bulb(lip,head,s*mw*.69,y+13,a+d*.63,mw*.29,mh*.45,d*.35,16,.18);
      tube(0x301e1a,head,[[s*mw*.57,y+40,a+d*.86,3],[s*mw*.62,y+32,a+d*.87,16],
        [s*mw*.72,y+14,a+d*.8,22],[s*mw*.79,y-6,a+d*.69,14],[s*mw*.82,y-19,a+d*.6,1]],12,0);
    }
    tube(ink,jaw,[[0,y-mh*.73,a+d*.79,2],[s*mw*.49,y-mh*.75,a+d*.59,3],
      [s*mw*.73,y-mh*.71,a,4],[s*mw*.69,y-mh*.55,a-d*.68,1]],8,0);
    const ear=bone('ear',head,s*82,hy+91,hz-31);
    ears.push(ear);
    const leaf=cow?[[105,77,-29,27,32],[175,85,-48,46,25],[261,104,-63,63,32],
      [327,105,-105,41,24],[378,109,-125,4,4]]:
      deer?[[73,65,-25,31,21],[124,118,-54,54,31],[193,203,-107,74,39],
        [247,273,-134,53,22],[301,331,-157,2,3]]:
        [[71,105,-20,31,25],[86,145,-32,42,35],[111,213,-48,50,34],
          [121,273,-31,29,20],[123,313,-3,3,4]];
    tube((p,u,v,i)=>i===4?tip:p.z>hz+leaf[i][2]+9&&i>0?
      (deer?ivory:horse?0x694838:0xba7765):coat,ear,
      leaf.map(([x,y,z,w,h])=>[s*x,hy+y,hz+z,w,h]),14);
    if(cow){
      bulb(0xbbae96,head,s*99,hy+128,hz+8,61,48,52);
      tube((p,u,v,i)=>i<4?0xe3d1ab:0x695446,head,[[s*86,hy+127,hz,52],
        [s*149,hy+156,hz+3,47],[s*215,hy+198,hz+23,33],[s*254,hy+247,hz+64,23],
        [s*267,hy+297,hz+108,12],[s*258,hy+339,hz+149,1]],13,0);
    }
  }

  let toss;
  if(lasher)toss=lasherHead({bone,tube,bulb,body,neck,head,jaw,tail,eyes,ears,sections,hy,hz,coat});
  else if(horse){
    // Locks of varying lengths follow the nape, swept to the left.
    const colors=white?[0xd9b770,0xf2dea8,0xd1a765]:smith?
      [0x352721,0x392f29,0x241b19]:[0x623326,0x703625,0x49231b];
    for(let i=0;i<23;i++){
      const k=i/22;
      const y=1600+k*550+78*sin(k*PI),z=236+722*k;
      const h=137+56*sin(k*PI)+24*sin(i*4.6),w=173-71*k;
      const base=clamp(k*3.7,0,1);
      tube(colors[i%3],neck,[[14,y-43,z,53,62,.87,body,neck,base],
        [-35,y+7,z+6,44,54,1.2,body,neck,base],[-w*.79,y-42,z-27,40,44,1,body,neck,base],
        [-w-21,y-h*.67,z-66,29,37,.86,body,neck,base],
        [-w-67,y-h-64,z-83,11,22,.84,body,neck,base],[-w-77,y-h-100,z-91,1,3,.71,body,neck,base]],8);
    }
    for(let i=-3;i<=3;i++){
      const x=i*14;
      tube(colors[(i+3)%3],head,[[x,hy+138,hz-76,44],
        [x,hy+180,hz+29,37],[x+17,hy+177,hz+116,31],[x+34,hy+124,hz+189,18],
        [x+29,hy+30+42*sin(i*3.7),hz+229,1]],8);
    }
    if(white){
      const rows=[];
      for(let i=0;i<=56;i++){
        const k=i/56,r=2+(1-k)*(48+4*sin(k*PI*17));
        rows.push([0,hy+89+464*k,hz+171+249*k,r,r,1+.16*cos(k*PI*17)]);
      }
      tube((p,u,v,i)=>i<3?0x9e702b:0xeacc82,head,rows,12,0);
    }
    // Separate locks fan from the dock, tapering to narrow wisps.
    for(let i=0;i<15;i++){
      const a=2.4*i,x=sin(a)*Math.sqrt(i/15),z=cos(a)*Math.sqrt(i/15);
      tube(colors[i%3],tail,[[24*x,1453,-874,49,44],[x*51,1450,-984+z*41,62,53],
        [x*81,1330,-1051+z*76,59,48],[x*116,1100,-1096+z*81,45,59],
        [x*90+18,886,-1114+z*80,49,48],[x*115+37,656,-1170+z*75,41,46],
        [x*101+11,488+z*79,-1180+z*75,28,27],[x*164,302+104*sin(1.73*i),-1243+z*70,1,3]],9);
    }
  }else if(cow){
    tube(ivory,tail,[[0,1450,-886,38],[0,1408,-982,41],[0,1210,-1069,32],
      [0,923,-1095,26],[0,718,-1120,21],[0,562,-1133,17]],10);
    for(let i=-3;i<=3;i++)tube(i%2?tip:mane,tail,[[0,688,-1127,12],[i*8,551,-1137,22],
      [i*14,439,-1167,20],[i*13,317+31*sin(3.7*i),-1194,1]],7);
  }else{
    tube((p,u,v)=>v>-.4?ivory:coat,tail,[[0,1311,-676,36],[0,1383,-767,79,69],
      [0,1449,-873,86,64],[0,1493,-957,52,38],[0,1510,-1025,3,4]],14);
  }
  if(draft){
    const hide=0x512e1c,brass=0xbc9047;
    tube(hide,body,[[0,1153,207,387,476],[0,1153,276,379,475]],28,0);
    tube(hide,head,sections([[-221,298,119,141],[-251,327,118,139]]),22,0);
    for(const s of sides){
      tube(hide,head,[[s*85,hy+131,hz-69,21],[s*142,hy+37,hz+2,21],
        [s*166,hy-112,hz+87,21],[s*116,hy-249,hz+312,17],[s*112,hy-377,hz+382,16]],10,0);
      bulb(brass,head,s*122,hy-247,hz+308,10,27,29,12,0);
      tube(hide,body,[[s*361,1249,193,41,37],[s*355,1232,425,45,37],
        [s*309,1205,669,46,37],[s*219,1172,818,43,38],[0,1154,882,41,38]],12,0);
      bulb(brass,body,s*388,1241,232,12,34,33,10,0);
    }
  }

  const legs=[];
  for(const s of sides)for(const front of [false,true]){
    const x=s*(deer?141:cow?209:189),z=front?(deer?419:553):deer?-551:-642;
    const radius=deer?.66:cow?1.07:1;
    const kneeZ=z+(front?13:-114),kneeY=front?594:617;
    const knee=bone(front?'carpus':'hock',root,x,kneeY,kneeZ);
    const pastern=bone('pastern',root,x,211,z-46);
    const foot=bone('hoof',root,x,0,z);
    // Vary the amount of movement from shoulder to fetlock continuously.
    // Each pair of adjacent sections shares a ring of bind-space points.
    const profile=front?[
      [1480,-95,33,93,body],[1373,-8,127,199,body],[1186,4,149,232,body,knee,.09],
      [1019,-64,148,195,body,knee,.27],[916,-101,117,146,body,knee,.37],
      [830,-78,98,126,body,knee,.57],[730,-32,78,96,body,knee,.8],
      [650,2,58,72,body,knee,.92],[kneeY,13,64,76,knee]
    ]:[
      [1524,-13,48,133,body],[1423,-41,116,229,body],[1274,-32,169,297,body,knee,.09],
      [1106,-6,179,289,body,knee,.21],[979,12,164,261,body,knee,.36],
      [900,5,136,216,body,knee,.5],[792,-38,89,146,body,knee,.71],
      [694,-87,67,94,body,knee,.9],[kneeY,-114,59,106,knee]
    ];
    profile.push([527,front?13:-89,47,61,knee,pastern,.23],
      [403,front?-12:-66,38,53,knee,pastern,.57],[274,-36,39,46,knee,pastern,.82],
      [211,-46,54,63,pastern],[165,-21,49,51,pastern,foot,.4],
      [113,6,60,63,pastern,foot,.82],[68,11,57,64,foot]);
    const sock=(s>0)!==front;
    tube(p=>p.y<(deer?367:243)&&!cow&&!white?(deer||smith?tip:sock?ivory:coat):coat,
      body,profile.map(([y,d,w,h,a,b,f])=>{
        const upper=smoothstep(y,1050,1510);
        const taper=1-.4*upper;
        return [x*(1-.47*upper),y-(deer?128:57)*upper,z+d,w*radius*taper,h*radius*taper,1,a,b,f];
      }),16,fur);
    // One broad wall for a horse, two separate toes for cattle and deer.
    const h=deer?.71:1;
    for(const toe of horse?[0]:sides){
      const r=horse?77:36*radius,u=x+toe*40*radius;
      tube(white?0x997043:0x3b302b,foot,[[u,118*h,z+6,r*.69,64*h,1.23],
        [u,97*h,z+10,r*.88,75*h,1.17],[u,24,z+30,r,96*h,.81],
        [u,0,z+30,r*.93,89*h,.66]],12,0);
    }
    const rest=foot.position.clone(),sole=new T.Vector3();
    sole.ground=0;
    legs.push({s,front,rest,knee,pastern,foot,anchor:rest.clone(),swing:0,sole});
  }
  const group=finish(scale),headPoint=new T.Vector3();
  if(lasher)finishLasher(group.children[0]);
  group.userData.soles=legs.map(leg=>leg.sole);
  group.userData.headPoint=headPoint;
  // Keep the crosshair on a lowered muzzle or a turned neck. Fitting one
  // box from nose to tail also selects empty space above the animal.
  const volume=(point,w,h,d=w)=>({point,size:new T.Vector3(w,h,d).multiplyScalar(scale)});
  const middle=new T.Vector3(0,1.11,.43).multiplyScalar(scale);
  const throat=new T.Vector3(),muzzle=new T.Vector3();
  group.userData.pickVolumes=[
    volume(new T.Vector3(0,.82,-.57).multiplyScalar(scale),.79,1.54),
    volume(middle,.74,.8),volume(throat,.54,.52),
    volume(headPoint,.46,.51),volume(muzzle,.35,.31)
  ];
  const stride=deer?1.43:cow?1.38:1.63;
  const seed=id%97*1.372;
  let previous,yaw,phase=.16,start=.17*stride,pace=0,graze=0,watch=0,down=obj.remains||isProne(obj)?1:0;
  group.userData.animate=(time,walking,speaking,frame,framed,context={})=>{
    const dt=clamp(time-(previous??time),0,.14);previous=time;
    const {move,actor,greeting=0,battle={}}=context;
    const {wind=0,thrust=0,flinch=0}=battle;
    const fallen=obj.remains||isProne(actor??obj);
    down=damp(down,fallen?1:0,13,dt);
    const live=1-down,t=time+seed;
    const angle=move?.yaw??0,delta=angle-(yaw??angle);yaw=angle;
    const turn=move?.warp?0:atan2(sin(delta),cos(delta));
    const travel=move?.warp?0:(move?.travel??(walking?dt*2:0))/scale;
    const distance=travel+abs(turn)*.59;
    // The first step starts from a square stance. Bring the trailing
    // hind foot forward before it reaches full extension.
    const opening=min(start,distance);
    phase=(phase+(distance+opening)/stride)%1;
    start-=opening;
    pace=damp(pace,distance>.0001?1:0,16,dt);
    if(move?.warp){pace=0;phase=.16;start=.17*stride;}
    const cycle=2*PI*phase,sway=sin(cycle)*pace*live;
    const breath=sin(t*2.04)*live;
    root.position.set(1.09*down,(deer?.247:.327)*down,0);
    root.rotation.z=PI*.5*down;
    body.position.set(.016*sway,1.15+.006*breath+.018*cos(2*cycle)*pace*live,
      (.119*thrust-.08*wind-.085*flinch)*live);
    body.rotation.set(.009*breath+.013*pace*sin(cycle*2),.023*sway,.032*sway);

    const attentive=framed||speaking||greeting||wind||flinch||thrust||context.distance<2.95;
    const pause=attentive||distance>.0001||fallen||actor?.hostile||draft;
    const forage=smoothstep(sin(t*.447),cow?-.54:.04,cow?.11:.68);
    graze=damp(graze,pause?0:forage,pause?5.3:3.5,dt);
    const attention=attentive?clamp(context.watch??0,-.83,.83):0;
    // An equine eye faces sideways. Leave Lasher in three-quarter
    // profile for the conversation camera instead of hiding both eyes.
    watch=damp(watch,lasher&&framed?-.16*attention:attention,5,dt);
    const bend=(cow?1.67:deer?1.83:1.61)*graze;
    neck.position.z=nz*.001+(cow?.423:.081)*graze;
    const nibble=sin(t*7.74);
    const nod=.048*pace*sin(cycle*2)+.024*breath-.119*greeting;
    const cue=lasher?context.delivery:null,laugh=cue?.laugh||0;
    const glance=watch+.145*sin(t*.87)*(1-graze)*(1-greeting)+.32*(cue?.shake||0);
    neck.rotation.set((bend+nod-.24*wind+.27*thrust-.21*flinch)*live+.69*down,.39*glance*live,0,'YXZ');
    head.rotation.set((-bend+(deer?.95:cow?.77:.53)*graze-.65*nod+.035*nibble*graze+
      .028*breath+.045*sin(t*4)*Number(!!speaking)+.17*(cue?.pitch||0)-.105*laugh)*live-.41*down,
      .61*glance*live-.12*down,.04*sin(t*1.37)*live+.14*down,'YXZ');
    jaw.rotation.x=live*((.018+.021*nibble)*(.3+graze)+(speaking?.066*(1+sin(time*19)):0)+
      max(.2*laugh,.24*(cue?.gasp||0)));
    jaw.position.x=.009*cos(t*7.74)*graze*live;
    toss?.(t,live,pace,sway,graze,speaking);
    for(let i=0;i<2;i++){
      const flick=max(0,sin(t*2.34+i*1.46))**24;
      ears[i].rotation.set(.12*breath+.33*flick*live+.24*greeting,
        -sides[i]*(.25*flick+.14+greeting*.25),sides[i]*(.29*flick+.19*graze-.14*greeting)*live);
      eyes[i].scale.y=.027+.973*smoothstep(abs(t%4.91-2.22),0,.093)*live*(1-(cue?.blink||0));
    }
    tail.rotation.set(.068*pace*live+.027*breath-.11*down,.12*sway,
      (.078*sin(t*2)+.48*sin(t*5.66)*max(0,sin(t*1.1))**4)*live);
    for(const leg of legs){
      const {front,s,foot,knee,pastern,sole,rest}=leg;
      const p=(phase+(s>0?.5:0)+(front?.25:0))%1;
      const arc=stepFoot(leg,p,pace,dt,move,turn,travel,distance,stride);
      const lift=arc*(front?.178:.15)*live;
      const reach=(foot.position.z-rest.z)*live+down*(front?.29:-.13);
      const offset=(foot.position.x-rest.x)*live;
      foot.position.set(rest.x+offset,lift+down*(.27+.08*s),rest.z+reach);
      foot.rotation.x+=down*(front?.61:-.56);
      pastern.position.set(rest.x+offset*.87,.211+.92*lift+.12*down,rest.z-.046+reach*.88-lift*.52);
      const k=knee.userData.bind;
      knee.position.set(k.x+offset*.52,k.y+.58*lift+.33*reach*reach+.061*down,
        k.z+.46*reach+(front?.83:-.42)*lift+body.position.z*.43);
      sole.copy(foot.position).multiplyScalar(scale);
    }
    headPoint.set(0,0,eyeZ*.001);
    muzzle.set(0,my*.001,mz*.001);
    for(const joint of [head,neck,body,root]){
      headPoint.applyQuaternion(joint.quaternion).add(joint.position);
      muzzle.applyQuaternion(joint.quaternion).add(joint.position);
    }
    headPoint.multiplyScalar(scale);
    muzzle.multiplyScalar(scale);
    throat.lerpVectors(middle,headPoint,.52);
    group.userData.eyeHeight=headPoint.y;
  };
  group.userData.animate(0,false,0,obj.frame);
  return group;
}
