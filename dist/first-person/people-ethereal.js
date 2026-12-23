// Shape 230. The Ethereal Monster in Deceit is a five-tile, walking
// creature. Its carapace, hook hands and curled spine follow frames 0–25.
import * as T from 'three'
import {stepFoot,legSolver} from './people-stance.js'

const {sin,cos,PI,abs}=Math
const {clamp,damp}=T.MathUtils
const wine=0x671327,crimson=0xaa1223,scarlet=0xc71b2d,edge=0xda3039
const shadow=0x400e1c,ivory=0xf3c18f,talon=0x491427,black=0x200b16

// Sample the shell before skinning so veins and pores move with the plates.
// The eyes are the only cool white on the original sprite.
function carapace(vitals){
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.45})
  material.onBeforeCompile=s=>{
    s.uniforms.vitals=vitals
    const varying='varying vec3 shellPoint;\n'
    s.vertexShader=varying+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nshellPoint=position;')
    s.fragmentShader=varying+`
      uniform vec4 vitals;
      float mottling(vec3 p){
        vec3 q=fract(p),i=floor(p);
        q=q*q*(3.-2.*q);
        vec4 a=dot(i,vec3(1.,71.,113.))+vec4(0.,1.,71.,72.);
        vec4 b=mix(fract(sin(a)*43758.54),fract(sin(a+113.)*43758.54),q.z);
        return mix(mix(b.x,b.y,q.x),mix(b.z,b.w,q.x),q.y);
      }
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=shellPoint;
      float pixel=length(fwidth(p));
      float veins=mottling(4.7*p);
      float grain=mottling(24.*p+veins*1.7);
      float fine=mottling(89.*p+grain*1.6);
      float detail=1.-smoothstep(.005,.02,pixel);
      float dent=(fine-.5)*detail;
      float seam=abs(veins+.17*grain+.036*dent-.59);
      float vein=1.-smoothstep(.002,.039+pixel,seam);
      float crack=veins*.46+grain*.45+dent*.09-vitals.w*1.1;
      if(vitals.w>0. && crack<0.)discard;
      float scorch=(1.-smoothstep(.0,.079,crack))*smoothstep(.0,.18,vitals.w);
      float eyes=step(.63,vColor.b);
      float enamel=step(.072,vColor.b);
      float shell=(1.-enamel)*smoothstep(.062,.31,vColor.r);
      float throat=(1.-smoothstep(.22,.41,abs(p.x)))*(1.-smoothstep(.085,.16,abs(p.y-1.161)))*
        smoothstep(.949,1.11,p.z)*(1.-smoothstep(1.44,1.63,p.z));
      // Heat travels down the shoulders to the cutting edges as the claws spread.
      // These are bind-pose coordinates, unaffected by the arm swing.
      float arm=smoothstep(.48,1.07,abs(p.x))*smoothstep(-.15,.18,p.z);
      float hook=arm*(1.-smoothstep(.6,1.18,p.y))*smoothstep(.95,1.43,p.z);
      float spread=arm*clamp((1.76-p.y)*.36+p.z*.3,0.,1.);
      float charge=smoothstep(.04,.59,vitals.y-.38*spread);
      float flare=charge*(.46+.8*arm+hook);
      diffuseColor.rgb*=mix(.24+.42*grain+.39*veins+.39*dent-.19*vein,.84+.19*grain,enamel);
      totalEmissiveRadiance+=vec3(1.,.079,.026)*(scorch+vitals.z*.13+
        (.011+.014*vitals.x+.24*flare)*shell*(.14+vein)+.43*hook*charge*vein+
        charge*throat*(.011+.062*grain));
      vec3 orbit=vec3(abs(p.x)-.196,p.y-1.393,p.z-1.682);
      float socket=length(orbit*vec3(.64,1.,1.));
      totalEmissiveRadiance+=vec3(.037,.093,.14)*exp(-22.*socket)*(1.+vitals.y);
      float slit=1.-smoothstep(.002,.012+pixel,abs(orbit.x));
      totalEmissiveRadiance+=(vec3(.061,.28,.46)+vec3(1.7,1.3,1.)*slit)*eyes*(1.04+.3*vitals.x+.72*vitals.y);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(.28+.19*grain+.14*dent+.16*vein-.09*enamel,.21,.73);
    `).replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      vec3 tx=dFdx(-vViewPosition),ty=dFdy(-vViewPosition);
      vec3 bitan=cross(ty,normal),tangent=cross(normal,tx);
      float d=dot(tx,bitan);
      float bump=(.00084*dent+.0031*grain-.00093*vein)*(1.-.78*enamel);
      normal=normalize(max(abs(d),1.e-10)*normal-sign(d)*(dFdx(bump)*bitan+dFdy(bump)*tangent));
      // No sky environment reaches the dungeon. Reflect the blue chamber's
      // horizontal bands in the lacquered shell as the plates turn.
      vec3 sight=normalize(vViewPosition);
      vec3 ray=inverseTransformDirection(reflect(-sight,normal),viewMatrix);
      float grazing=pow(1.-clamp(dot(sight,normal),0.,1.),3.);
      float ring=1.-smoothstep(.01,.14,abs(ray.y-.57));
      float shine=pow(max(0.,dot(ray,vec3(-.414,.83,-.374))),11.);
      float shellLight=(.29+.71*shell)*smoothstep(.02,.14,vColor.r)*(1.-throat);
      totalEmissiveRadiance+=shellLight*vec3(.31,.62,1.)*
        (.009*max(0.,ray.y)+.029*ring+.29*shine+.16*grazing)*(.53+.59*grain-.35*vein);
    `)
  }
  return material
}

function trunk(r,torso){
  r.bind(torso)
  r.profile(wine,[[720,312,309,-344],[876,620,569,-394],[1140,662,607,-332],
    [1440,896,743,-135],[1708,1048,817,44],[1920,903,759,58],
    [2134,651,612,38],[2288,404,415,-21],[2340,166,216,-38]],24)
  for(const s of [-1,1]){
    r.path(crimson,[[s*290,1192,91,152],[s*477,1488,329,317],
      [s*662,1709,328,338],[s*990,1804,200,213]],14)
    r.path(scarlet,[[s*106,2062,730,81],[s*308,2184,312,203],
      [s*377,2179,-63,233],[s*295,2024,-467,213],[s*138,1760,-692,105]],14)
    // Segmented ribs wrap from the collar toward the dorsal crest.
    for(let i=0;i<5;i++){
      const x=978-81*i,y=1920-178*i,z=-199-72*i
      r.path(i%2?crimson:scarlet,[[s*(x-125),y+34,z+388,84,.6],[s*x,y,z+192,147],
        [s*(x-51),y-84,z-8,159],[s*(x-215),y-145,z-297,131],
        [s*326,y-143,z-453,114],[s*114,y-129,z-505,83,.68]],9)
    }
  }
  for(const [y,z,w] of [[2252,527,112],[2320,325,128],[2362,104,129],[2360,-114,124],
    [2288,-351,141],[2155,-525,154],[1970,-689,162],[1740,-799,166],
    [1519,-883,157],[1329,-955,150],[1115,-1011,132]]){
    r.oval(edge,0,y,z,w*.82,w*.94,w,10)
  }
}

function skull(r,torso){
  const head=r.bone(torso,0,1648,651)
  // One smooth overhanging casque above a thin, recessed band of eyes.
  r.profile(shadow,[[1216,331,306,1180],[1248,476,420,1240,0,1,.58],
    [1450,533,448,1202],[1746,521,431,1064],[1884,370,387,903]],20)
  r.profile(scarlet,[[1397,92,161,1588],[1437,332,373,1398],[1468,411,443,1320],[1581,536,557,1167],
    [1772,556,574,1062],[1930,492,522,974],[2050,377,405,938],
    [2111,230,286,898],[2127,91,105,897]],28)
  for(const s of [-1,1]){
    r.path(crimson,[[s*319,1492,1416,112],[s*543,1528,1317,169],
      [s*601,1667,1110,181],[s*527,1793,848,159],[s*318,1937,588,117]],14)
    r.path(crimson,[[s*113,1281,1620,31],[s*233,1270,1581,78],
      [s*389,1298,1492,92],[s*506,1373,1342,89],[s*579,1504,1215,37]],12)
    r.path(wine,[[s*333,1191,1480,42],[s*415,1293,1460,72],
      [s*493,1395,1437,67],[s*547,1463,1400,33]],10)
    for(let i=0;i<3;i++){
      const x=477+38*i,z=1368-165*i
      r.path(crimson,[[s*(x-112),1259,z-59,36],[s*x,1398,z,86],
        [s*(x+49),1500,z+62,92],[s*(x+9),1611,z,66]],10)
    }
    r.oval(black,s*194,1390,1626,153,84,51,12)
    r.path(0xfff8ef,[[s*126,1377,1671,4],[s*171,1388,1681,25],
      [s*208,1396,1677,31],[s*241,1404,1666,21],[s*271,1414,1644,2]],12,.87)
    // The rim of the casque extends past the sockets, tapering up to
    // meet the temple plates. Leave a narrow, angled gap above each eye.
    r.path(wine,[[s*54,1393,1721,13],[s*141,1410,1714,21],[s*244,1442,1672,23],
      [s*363,1485,1558,24],[s*463,1556,1415,8]],8)
    r.path(scarlet,[[s*20,1422,1722,19],[s*113,1454,1733,46],
      [s*229,1493,1689,57],[s*366,1554,1571,53],[s*432,1667,1425,42],
      [s*425,1813,1349,19],[s*350,1956,1282,3]],12,.76)
    r.path(crimson,[[s*82,1361,1679,13],[s*179,1341,1666,23],[s*256,1343,1643,21],
      [s*327,1370,1590,32],[s*390,1434,1513,14]],9)
    r.path(edge,[[s*65,1460,1745,9],[s*116,1547,1715,23],[s*146,1692,1657,29],
      [s*137,1857,1567,28],[s*105,2016,1393,20],[s*43,2094,1128,3]],10,.64)
    r.path(crimson,[[s*334,1457,1527,57],[s*473,1578,1378,99],
      [s*516,1733,1273,78],[s*477,1891,1103,23]],12)
    r.path(shadow,[[s*21,1290,1694,9],[s*51,1331,1687,14],[s*66,1352,1675,6]],8)
    // Narrow overlapping scales along the jaw hinge.
    for(let i=0;i<3;i++){
      const x=326+68*i,y=1279+42*i,z=1562-76*i
      r.path(i===1?edge:scarlet,[[s*(x-47),y+56,z-64,32],[s*x,y+20,z,48],
        [s*(x+28),y-49,z+6,31],[s*(x+24),y-113,z+24,4]],10,.66)
    }
  }
  r.profile(crimson,[[1222,238,102,1537],[1258,332,192,1489],[1308,223,187,1524],
    [1346,103,91,1591],[1382,68,65,1593]],16)
  r.path(scarlet,[[-349,1196,1506,36],[-252,1213,1593,48],[-127,1244,1648,42],
    [0,1249,1669,37],[127,1244,1648,42],[252,1213,1593,48],[349,1196,1506,36]],16)
  const jaw=r.bone(head,0,1254,1094)
  r.profile(crimson,[[933,173,143,1452],[996,311,294,1387],[1100,434,363,1326],
    [1121,468,361,1251,0,.87],[1148,395,240,1198,0,.42]],20)
  r.oval(0x811129,0,1117,1395,292,57,206,14)
  r.oval(0xa21e38,0,1138,1439,191,55,181,12)
  r.path(crimson,[[-417,1149,1304,41],[-311,1108,1504,51],[-178,1107,1622,46],
    [0,1118,1651,44],[178,1107,1622,46],[311,1108,1504,51],[417,1149,1304,41]],14)
  for(const s of [-1,1]){
    r.path(scarlet,[[s*157,1029,1544,49],[s*332,1110,1489,92],[s*450,1201,1312,123],
      [s*491,1317,1033,141],[s*443,1433,901,57]],14)
    r.path(scarlet,[[s*42,996,1510,36],[s*127,1036,1635,49],[s*246,1083,1599,46],
      [s*378,1137,1492,19]],10)
    // Stagger the two rows so the dentition interlocks in a closed bite.
    for(const upper of [true,false]){
      r.bind(upper?head:jaw)
      for(let i=0;i<6;i++){
        const x=26+i*56+(upper?0:24),z=1666-x*x*.00118+(upper?14:-29)
        const y=upper?1254-x*x*.00055:1119-x*x*.00021,sign=upper?-1:1
        const fang=upper?i===4:i===5,length=(fang?(upper?218:163):101)+16*cos(i*2.51+s*.74)
        const hook=fang?22:9*sin(2*i+s)
        r.path(fang?ivory:0xe5ab80,[[s*x,y,z,fang?42:27,.45],[s*(x+4),y+sign*35,z+13,fang?37:22,.76],
          [s*(x-hook*.18),y+sign*length*.65,z+14,fang?24:13],
          [s*(x-hook),y+sign*length,z-(fang?33:17),2]],9)
      }
    }
  }
  return {head,jaw,skinMouth:mouthLining(r,head,jaw)}
}

// A continuous folded membrane runs from one hinge, round the throat
// to the other hinge. Stretch it across the bite even at full extension.
function mouthLining(r,head,jaw){
  const first=r.count,columns=28,rows=10
  const fold=(u,v)=>{
    const a=(u-.5)*PI*1.16,b=sin(v*PI*8),side=abs(sin(a))
    const x=sin(a)*(392+17*b),y=1057+220*v,z=1370-cos(a)*(198+15*b)
    return [x,y,z,.16+side**4*(.59+.22*b)]
  }
  r.sheet(0x701224,columns,rows,fold)
  r.sheet(wine,columns,rows,(u,v)=>{
    const [x,y,z,light]=fold(u,v)
    return [1.024*x,y,z-9,light]
  },true)
  const last=r.count
  return ({attributes:{skinIndex,skinWeight}})=>{
    for(let k=first;k<last;k++){
      const v=(Math.floor((k-first)/(columns+1))%(rows+1))/rows
      const weight=T.MathUtils.smoothstep(v,.09,.91)
      skinIndex.setXY(k,head.userData.index,jaw.userData.index)
      skinWeight.setXY(k,weight,1-weight)
    }
  }
}

function hookArm(r,torso,s){
  const arm=r.bone(torso,s*1042,1675,145)
  r.path(wine,[[s*815,1753,130,283],[s*1077,1637,102,397],[s*1338,1389,103,343],
    [s*1511,1161,151,281],[s*1560,913,212,217]],16)
  r.path(crimson,[[s*997,1508,374,121],[s*1242,1393,335,240],[s*1414,1163,344,231],
    [s*1483,947,377,91]],14)
  r.path(scarlet,[[s*1208,1558,-85,159],[s*1406,1350,-43,228],
    [s*1549,1131,38,180],[s*1617,942,186,76]],12)
  r.oval(crimson,s*1097,1618,173,455,424,442,12)
  r.profile(scarlet,[[1456,263,310,248,s*1195,.53],[1566,418,456,205,s*1156],
    [1703,461,460,157,s*1139],[1867,396,389,135,s*1103],
    [1987,273,272,132,s*1052],[2043,93,125,132,s*1008]],20)
  // Raised lamellae shield the joint under the shoulder cap.
  for(let i=0;i<3;i++){
    const x=1162+i*61,y=1561-i*93,z=651-i*43
    r.path(i?crimson:edge,[[s*(x-247),y+68,z-158,9],[s*(x-154),y+13,z-73,34],
      [s*x,y,z,53],[s*(x+148),y+29,z-64,47],[s*(x+236),y+92,z-176,31],
      [s*(x+268),y+149,z-315,8]],9,.84)
  }
  const fore=r.bone(arm,s*1569,956,221)
  r.oval(crimson,s*1563,964,201,252,257,266,10)
  r.path(crimson,[[s*1560,1041,149,139],[s*1651,918,418,257],
    [s*1618,750,655,263],[s*1475,582,931,197],[s*1273,465,1157,145]],16)
  r.path(scarlet,[[s*1699,962,413,176],[s*1665,892,654,207],[s*1521,768,871,160],
    [s*1344,557,1075,106],[s*1110,451,1247,66]],12)
  // Long, recurved blades along the outer forearms.
  for(let i=0;i<3;i++){
    const x=1768-i*114,y=866-i*139,z=487+i*243
    r.path(i?crimson:scarlet,[[s*(x-144),y-64,z+114,144,.55],[s*x,y,z,128],
      [s*(x+163),y+92,z-92,84],[s*(x+286),y+198,z-151,50],
      [s*(x+354),y+309,z-201,25],[s*(x+376),y+402,z-215,2,.32]],12,.61)
  }
  const wrist=r.bone(fore,s*1277,489,1166)
  r.path(crimson,[[s*1365,539,1089,103],[s*1237,484,1211,174],
    [s*1094,407,1291,191],[s*983,374,1358,102]],14)
  // The thumb and the fused fingers form an open pincer.
  const digits=[]
  for(const upper of [1,-1]){
    const y=398+upper*94
    digits.push(r.bone(wrist,s*1123,y,1309))
    r.path(scarlet,[[s*1196,416,1258,81],[s*1081,y,1336,115],[s*955,y+78*upper,1414,101],
      [s*819,y+88*upper,1473,72]],12)
    r.path(talon,[[s*924,y+84*upper,1439,84],[s*810,y+92*upper,1486,79],
      [s*695,y+63*upper,1531,58],[s*611,y+14*upper,1552,39],
      [s*553,y-64*upper,1544,16],[s*524,y-92*upper,1483,2,.3]],12,.78)
    r.path(edge,[[s*876,y+110*upper,1515,7],[s*796,y+113*upper,1547,14],
      [s*694,y+82*upper,1575,14],[s*606,y+20*upper,1581,9],[s*547,y-69*upper,1555,2]],7)
  }
  return {arm,fore,wrist,digits,s}
}

function hindLeg(r,ground,s){
  // Both long bones are authored down the local Y axis. Their endpoints
  // are solved against the planted foot in model space at runtime.
  const thigh=r.bone(ground,0,0,0)
  r.path(wine,[[0,72,0,242],[0,-71,0,346],[0,-334,0,357],[0,-596,0,289],[0,-813,0,218]],12)
  r.path(crimson,[[0,0,58,145],[s*28,-198,108,275],[s*44,-375,118,308],
    [s*32,-638,64,264],[0,-818,54,162]],14)
  r.oval(scarlet,0,-773,57,264,234,268,14)
  const shin=r.bone(ground,0,0,0)
  r.path(wine,[[0,15,0,216],[0,-146,0,229],[0,-365,0,211],[0,-633,0,141],[0,-751,0,164]],12)
  r.path(crimson,[[0,-73,64,145],[0,-274,77,189],[0,-489,85,132],[0,-694,46,119]],12)
  r.path(scarlet,[[s*12,-102,-54,133],[s*43,-269,-79,173],
    [s*61,-376,-116,143],[s*81,-394,-344,19]],10)
  const foot=r.bone(ground,0,0,0)
  r.profile(crimson,[[18,193,214,41],[101,272,284,72],[207,251,251,41],[295,179,211,-12],
    [336,95,132,-41]],14)
  for(let i=-1;i<=1;i++){
    const x=i*189,z=423-abs(i)*78
    r.path(scarlet,[[x*.54,168,70,98],[x*.86,132,z*.6,132],[x,130,z,96],
      [x*1.04,96,z+86,64]],8)
    r.path(talon,[[x,126,z+10,87],[x*1.1,104,z+109,78],[x*1.16,54,z+185,43],
      [x*1.12,22,z+248,18],[x*1.03,17,z+293,3,.41]],8)
  }
  const rest=new T.Vector3(s*.77,0,-.213)
  return {s,rest,thigh,shin,foot,anchor:rest.clone(),swing:0,
    hip:new T.Vector3(s*.485,.012,-.141),sole:{x:0,y:0,z:0,ground:0}}
}

function spine(r,torso){
  const points=[[1030,-884,183],[968,-1193,142],[813,-1482,116],[667,-1739,93],
    [632,-1982,77],[737,-2190,55],[941,-2218,36],[1071,-2085,17],[1013,-1981,2]]
  const tail=[],sides=10,steps=4
  for(const [i,[y,z,w]] of points.entries()){
    tail.push(r.bone(tail.at(-1)??torso,0,y,z))
    if(i<5)r.oval(scarlet,0,y,z,w*1.075,w*1.12,w*1.075,10)
  }
  const first=r.count
  const curve=new T.CatmullRomCurve3(points.map(([y,z,w])=>new T.Vector3(y,z,w)))
  const rows=curve.getPoints((tail.length-1)*steps)
  r.path(crimson,rows.map(({x:y,y:z,z:w},i)=>[0,y,z,w,clamp(7-i/steps,.17,1)]),sides)
  // Blend neighboring joints across the continuous tail so even a tightly
  // curled tip has no open seams as it follows the spine.
  function skinTail({attributes:{skinIndex,skinWeight}}){
    for(let i=0;i<rows.length;i++){
      const j=Math.floor(i/steps),a=tail[j].userData.index,b=tail[j+1]?.userData.index??a
      const weight=i%steps/steps
      for(let k=first+i*sides;k<first+(i+1)*sides;k++){
        skinIndex.setXY(k,a,b)
        skinWeight.setXY(k,1-weight,weight)
      }
    }
  }
  return {tail,skinTail}
}

export function createEtherealMonster(r,obj){
  const group=new T.Group()
  group.name='Ethereal Monster'
  const ground=r.bone(null,0,0,0),torso=r.bone(ground,0,1080,-243)
  trunk(r,torso)
  const {head,jaw,skinMouth}=skull(r,torso),{tail,skinTail}=spine(r,torso)
  const arms=[-1,1].map(s=>hookArm(r,torso,s))
  const legs=[-1,1].map(s=>hindLeg(r,ground,s))
  const mesh=r.finish({padding:1.45}),vitals={value:new T.Vector4()}
  skinTail(mesh.geometry)
  skinMouth(mesh.geometry)
  mesh.material=carapace(vitals)
  group.add(mesh)
  group.userData.soles=legs.map(({sole})=>sole)
  group.userData.dispose=()=>{
    mesh.skeleton.dispose()
    mesh.geometry.dispose()
    mesh.material.dispose()
  }
  const solve=legSolver(),hip=new T.Vector3(),ankle=new T.Vector3()
  const eye=new T.Vector3(),spill=new T.Vector3()
  spill.spellTint=new T.Color(0xff4629)
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  let last,yaw,phase=.23,pace=0,look=0,fall=0,fatigue=0
  group.userData.animate=(time,walking,speaking,frame,framed,context)=>{
    const dt=clamp(time-(last??time),0,.1)
    last=time
    const move=context?.move,angle=move?.yaw??0
    const turn=move?.warp?0:angle-(yaw??angle)
    yaw=angle
    const travel=move?.warp?0:move?.travel??(walking?dt*2.8:0)
    const stride=2.15,distance=travel+.79*abs(Math.atan2(sin(turn),cos(turn)))
    phase=move?.warp ? .23 : (phase+distance/stride)%1
    pace=move?.warp?0:damp(pace,distance>.0001?1:0,17,dt)
    // The bridge includes this sleep-immune monster's combat reserve in
    // both HP values. Keep all its attacks active until that is exhausted.
    const actor=context?.actor??obj,gone=actor.hp<=0
    const weak=actor.maxHp>0?1-T.MathUtils.smoothstep(actor.hp/actor.maxHp,.08,.28):0
    fatigue=damp(fatigue,weak,6,dt)
    fall=clamp(fall+dt*(gone?1.82:-9),0,1)
    const alive=1-fall,breath=sin(time*2.46)*alive,roll=sin(phase*2*PI)*pace*alive
    const {wind=0,thrust=0,flinch=0}=context?.battle??{}
    const load=wind*alive,hit=thrust*alive,pain=flinch*alive
    const strain=fatigue*alive*clamp(1-load-hit-pain,0,1)
    const watch=(context?.distance??40)<10?clamp(context.watch??0,-.51,.51):0
    look=damp(look,watch,8,dt)
    const still=reduced?.matches
    const pulse=still ? .48 : .48+.44*sin(time*3.1)+strain*(.58+.53*sin(time*7.2))
    vitals.value.set(pulse,(load+.57*hit)*(still ? .52 : 1),still?0:pain,fall)
    // This actor leaves no body. Collapse into the floor as its shell burns away.
    ground.scale.set(1-.83*fall,1-.97*fall,1-.83*fall)
    mesh.visible=fall<1
    torso.position.set(.061*roll+.072*pain,1.08+.023*breath+.047*roll*roll+
      .083*load-.023*hit+.062*pain,-.243-.184*load+.284*hit-.187*pain)
    torso.rotation.set(.014*breath-.13*load+.084*hit-.137*pain,
      .044*roll+.056*look+.13*pain,.026*roll+.104*pain)
    head.rotation.set(-.047*breath-.19*load-.064*hit-.24*pain+.22*fall+.109*strain,
      look*.77+.024*sin(time*1.81)-.09*pain,-.032*roll-.055*pain-.072*strain)
    jaw.rotation.x=.047+.036*breath+.54*load+.27*hit+.29*pain+strain*(.14+.065*sin(time*6.4))
    eye.set(0,-.255,1.021).applyQuaternion(head.quaternion).add(head.position)
      .applyQuaternion(torso.quaternion).add(torso.position)
    group.userData.eyeHeight=eye.y*ground.scale.y
    // Borrow a local light under the moving jaw. Keep the floor visible,
    // and release the slot as soon as the shell is gone.
    if(alive>0&&(context?.distance??Infinity)<12){
      spill.set(eye.x*.65,.68*alive,eye.z*.71)
      group.localToWorld(spill)
      spill.spellPower=(.42+.17*pulse+(still?0:1.36*load+.58*hit))*alive
      group.userData.radiance=spill
    }else group.userData.radiance=null
    for(const {arm,fore,wrist,digits,s} of arms){
      const swing=s*roll
      const flex=still?0:sin(time*2.51+1.18*s)*(1-load-hit)
      arm.rotation.set(-.125-.049*swing-.29*load-.69*hit-.14*pain,
        s*(.023*breath+.37*load-.28*hit+.12*pain),s*(.09+.63*load+.11*hit+.16*pain))
      fore.rotation.set(-.044*breath-.061*swing-.47*load+.21*hit,
        s*(.039*breath+.23*load-.064*hit),s*(.11*load-.063*hit))
      // Roll the inner cutting edge toward the prey before snapping
      // shut. The strike still peaks on the native impact frame.
      wrist.rotation.set(.071*flex+.076*load+.16*hit,
        s*(.029*breath+.14*load+.095*hit),s*(.088*flex-.72*load+.07*pain))
      const spread=.15+.118*flex+.41*load
      digits[0].rotation.z=-s*spread*(1-hit)
      digits[1].rotation.z=s*spread*(1-hit)*.49
    }
    for(const [i,bone] of tail.entries()){
      bone.rotation.set(.047*sin(time*2.51-i*.61)-.034*load+.042*hit,
        .134*sin(time*2.06-i*.67)+.043*roll-.072*look,.051*cos(time*2.09-i*.77))
    }
    for(const leg of legs){
      const {s,foot,sole}=leg
      const t=(phase+(s>0 ? .5 : 0))%1
      const arc=stepFoot(leg,t,pace,dt,move,turn,travel,distance,stride)
      foot.position.x+=s*.075*arc
      foot.position.y=.247*arc
      foot.rotation.y=s*.156
      sole.x=foot.position.x
      sole.y=foot.position.y+.29*fall
      sole.z=foot.position.z
      // Solve each bent knee on an outward-facing plane, keeping the
      // joint attached while the upper body follows the attack animation.
      hip.copy(leg.hip).applyQuaternion(torso.quaternion).add(torso.position)
      ankle.copy(foot.position)
      ankle.y+=.218
      solve(leg,hip,ankle,.813,.751,s*.47,1)
    }
  }
  group.userData.animate(0,false,0,obj.frame)
  return group
}
