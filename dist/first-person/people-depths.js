import * as T from 'three'
import {gait} from './people-gait.js'
import {fitBones} from './people-bones.js'
import {mouthOpening} from './people-speech.js'
import {isProne} from './people-stance.js'
import {fallenCreature} from './people-fallen-creatures.js'

const {PI,cos,sin,abs}=Math
const sides=[-1,1],ivory=0xd8be8e,ink=0x201416,hide=0x543422,cord=0xa67947

// Pigment follows the undeformed mesh. Break up the broad areas of
// hide, skin and ivory without adding a separate pass for close-ups.
const finish=new T.MeshStandardMaterial({vertexColors:true,roughness:.82})
finish.onBeforeCompile=s=>{
  const p='varying vec3 grain;\n'
  s.vertexShader=p+s.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\ngrain=position;')
  s.fragmentShader=p+`
    float freckle(vec3 p) {
      p=fract(p*vec3(.1031,.103,.0973));
      p+=dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z);
    }
    float flecks(vec3 p) {
      vec3 q=floor(p),d=fract(p); d=d*d*(3.-2.*d);
      vec2 k=vec2(0.,1.);
      return mix(mix(mix(freckle(q),freckle(q+k.yxx),d.x),
        mix(freckle(q+k.xyx),freckle(q+k.yyx),d.x),d.y),
        mix(mix(freckle(q+k.xxy),freckle(q+k.yxy),d.x),
        mix(freckle(q+k.xyy),freckle(q+1.),d.x),d.y),d.z)-.5;
    }
  `+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 p=grain*vec3(24.,16.,24.);
    float fade=1.-smoothstep(.14,.56,length(fwidth(p)));
    float grainy=flecks(p*6.2)*fade;
    diffuseColor.rgb*=1.+.37*flecks(p)+.29*flecks(p*.41)+.54*grainy;
    if(vColor.g>.75 && vColor.b<.08)totalEmissiveRadiance+=vec3(.95,.37,.035);
  `)
}

// Shape 533. The south-facing frame shows two pale tusks projecting
// from a wide jaw and a dark crest above a sleeveless ochre hide tunic.
function troll(r,seed) {
  const {bone,profile,oval,path}=r
  const eyes=[]
  const dye=seed%3,flesh=[0xa46343,0x99583d,0x92543a][dye]
  const warm=[0xbc7950,0xad6b48,0xad6544][dye],dark=0x71402f
  const coat=[0x896031,0x74512d,0x805331][dye],hair=0x363030
  const root=bone(null,0,914,0)
  profile(coat,[[715,269,225,0,0,.65],[749,274,226],[884,253,201],[984,234,182]],24,.027)
  for(let i=0;i<20;i++){
    const a=i*PI/10,x=sin(a),z=cos(a)
    const hem=634+31*sin(seed+i*3.4)+29*cos(i*1.7)
    path(i%3?hide:coat,[[x*244,928,z*191,43,.64],[x*255,824,z*213,47],
      [x*269,738,z*228,45],[x*281,hem,z*232,13,.74]],8,.64)
    oval(cord,x*276,801,z*232,7,8,7,6)
  }
  profile(hide,[[893,266,208,0,0,.67],[907,272,214],[977,253,199],[987,242,188]],28)
  for(const h of [908,966])profile(cord,[[h,269-(h-908)*.29,214-(h-908)*.19],
    [h+7,269-(h-908)*.29,214-(h-908)*.19]],28)
  oval(0x3c271d,0,938,213,74,56,16,14)
  path(0xb78b52,[[-49,906,221,9],[-51,971,213,9],[49,971,213,9],[51,906,221,9],[-50,906,221,9]])
  oval(0xd8b173,0,938,229,16,17,7)
  const back=bone(root,0,988,0)
  profile(coat,[[931,218,181,0,0,.58],[993,246,192,-2],[1022,254,201],
    [1041,241,188,0,0,.68],[1126,255,221],[1224,313,239,-16],[1351,372,262,-31],
    [1435,382,242,-47],[1502,341,221,-48],[1564,267,178,-46],[1618,178,134,-40],
    [1622,113,78,-22]],28,.016)
  for(const k of sides){
    path(hide,[[k*251,1516,-168,42],[k*271,1527,0,43],[k*264,1477,119,44],
      [k*214,1382,192,42],[k*151,1229,213,28],[k*30,980,193,22]],10,.71)
    for(let j=0;j<4;j++)oval(cord,k*(267-j*16),1474-j*42,145+j*25,9,10,7,7)
    for(let j=0;j<18;j++){
      const a=PI*j/17
      const x=k*(331-39*cos(a)),z=199*cos(a)-35,y=1441+89*sin(a)
      path(j%3?0x493225:0x664633,[[x*.84,y-8,z,48,.62],[x,y+9,z,32],
        [x+k*29,y,z,27],[x+k*(51+18*sin(3*j)),y-56-26*cos(j*3),z*1.06,3]],8,.82)
    }
  }
  profile(flesh,[[1460,151,109,31],[1580,174,162,29],[1687,119,123,35]],21)
  // Retain the tunic, fur, belt and short neck when fitting the close
  // model. The arm and leg wraps below use the same animated joints.
  const wear=root.userData.trollWear=[[0,r.count]]
  const head=bone(back,0,1591,62)
  profile(flesh,[[1548,92,111,133,0,.73],[1597,146,149,132],[1657,166,159,113],
    [1719,171,157,103],[1774,175,149,94],[1836,151,129,75],[1871,113,94,69],
    [1883,57,51,68]],28)
  profile(hair,[[1794,152,151,78,0,.62],[1834,168,151,66],[1884,124,128,56],[1894,87,99,43]],24)
  for(let j=-10;j<=10;j++){
    const x=j*14,f=1-j*j/105,b=11*sin(j*3.76+seed)
    path(j%3?hair:0x4c433c,[[x,1795+f*12+b,144+f*72,20],[x,1850+f*45+b,120,23],
      [x*.82+b,1854+f*66+b,21,22],[x*.66,1806+f*52,-114,13],[x*.74,1748+f*46,-159,2]],8)
  }
  for(const k of sides){
    path(flesh,[[k*124,1683,105,52],[k*179,1691,83,59],[k*228,1735,39,35],
      [k*263,1774,-1,4]],12,.48)
    path(dark,[[k*153,1703,133,13],[k*196,1719,96,27],[k*228,1743,56,2]],9,.52)
    oval(dark,k*81,1712,245,77,49,35,14)
    oval(ink,k*72,1713,269,43,27,22,12)
    const start=r.count
    oval(0xefa54b,k*72,1715,279,31,19,13,12)
    oval(ink,k*69,1715,291,10,13,5)
    path(dark,[[k*29,1703,283,6],[k*72,1696,281,11],[k*115,1716,254,4]],9)
    oval(0xffe910,k*77,1722,292,4,5,3,6)
    eyes.push([start,r.count])
    path(flesh,[[k*8,1737,266,34],[k*48,1743,269,37],[k*108,1769,238,43],[k*153,1751,183,21]],11)
    path(hair,[[k*16,1755,291,5],[k*67,1771,272,13],[k*112,1790,246,12],[k*139,1776,217,2]],8)
    oval(flesh,k*109,1668,228,54,42,44,14)
    path(dark,[[k*73,1689,275,4],[k*102,1694,266,5],[k*127,1711,244,3]])
    path(warm,[[k*48,1668,310,14],[k*86,1642,292,16],[k*109,1601,262,7]])
  }
  for(let j=0;j<3;j++)path(dark,[[-71,1783+j*11,212,2],[0,1766+j*13,248-j*4,4],[71,1783+j*11,212,2]])
  oval(0x9e543c,0,1619,267,114,48,64,18)
  profile(warm,[[1651,45,24,296],[1669,74,58,304],[1688,62,58,293],
    [1721,37,36,281],[1772,18,26,248]],18)
  for(const k of sides)oval(0x36201d,k*42,1667,352,17,10,7)
  oval(ink,0,1583,249,114,52,78,17)
  const jaw=bone(head,0,1608,176)
  profile(flesh,[[1489,53,56,203,0,.68],[1504,98,101,219],[1540,137,113,222],
    [1573,126,119,221],[1589,96,101,212]],22)
  path(0x743a2c,[[-91,1587,301,13],[-48,1573,329,16],[0,1571,335,15],[53,1576,326,16],[91,1587,301,11]],10)
  for(const k of sides){
    path(ivory,[[k*85,1542,296,27,.37],[k*92,1582,318,28,.83],[k*99,1620,321,21],
      [k*107,1651,312,11],[k*102,1676,305,1]],13)
    for(let j=0;j<3;j++)oval(0xd1ac76,k*(11+j*19),1580+j*3,324-2*j,10,11+j*3,8,7)
  }
  const limbs=[]
  for(const k of sides){
    const hip=bone(root,k*163,914,0)
    profile(flesh,[[469,84,92,0,k*174],[544,95,113,0,k*171],
      [688,131,152,0,k*166],[854,109,133,0,k*162]],16)
    const knee=bone(hip,k*163,500,0)
    oval(warm,k*173,506,57,78,92,71,13)
    profile(flesh,[[83,66,72,0,k*174],[164,74,74,0,k*176],[289,94,102,-18,k*184],
      [368,102,115,-22,k*188],[445,86,89,-9,k*173],[521,78,86,0,k*171]],14)
    const shinWrap=r.count
    for(const y of [156,175,197])profile(hide,[[y,80,85,0,k*177],[y+15,81,86,0,k*177]],16)
    wear.push([shinWrap,r.count])
    const foot=bone(knee,k*163,86,0)
    profile(flesh,[[4,97,151,56,k*183,.53],[31,113,162,59,k*181],[79,103,145,47,k*179],
      [122,68,76,4,k*173]],15)
    for(let i=0;i<5;i++){
      const x=k*(111+i*37),z=208-i*8
      oval(warm,x,35,z,28-i*2,33-i*2,44,8)
      oval(0xb39163,x,49,z+27,17-i,11,18,7)
    }
    const upper=bone(back,k*358,1440,0)
    oval(flesh,k*359,1388,-5,128,148,155,15)
    profile(flesh,[[1043,82,83,0,k*413],[1138,98,107,0,k*414],
      [1236,113,134,0,k*402],[1351,104,114,-4,k*368],[1406,84,77,-11,k*362]],16)
    oval(warm,k*390,1239,61,82,131,88,12)
    const elbow=bone(upper,k*408,1082,0)
    profile(flesh,[[709,61,74,0,k*405],[804,83,94,-3,k*411],[956,121,128,-13,k*416],
      [1031,117,116,0,k*412],[1116,76,79,0,k*407]],15)
    const wristWrap=r.count
    for(let j=0;j<5;j++){
      const y=724+26*j
      profile(j%2?hide:0x735037,[[y,72+6*j,86+5*j,0,k*407],[y+25,75+6*j,89+5*j,0,k*408]],15)
    }
    wear.push([wristWrap,r.count])
    const hand=bone(elbow,k*408,731,0)
    oval(flesh,k*402,677,9,73,98,99,13)
    path(warm,[[k*376,696,76,33],[k*333,653,109,29],[k*312,610,77,23],[k*319,614,53,13]],10)
    for(let j=0;j<4;j++){
      const z=65-j*41,h=541+10*(j-1)**2
      path(flesh,[[k*429,674,z,24],[k*439,600,z,26],[k*417,h,z,24],
        [k*365,h-12,z,21],[k*342,h+25,z,15]],10)
      oval(dark,k*435,607,z,18,22,24,8)
    }
    limbs.push({k,hip,knee,foot,upper,elbow,hand})
  }
  return {root,back,head,jaw,limbs,eyes}
}

// The front panels ride up with either thigh. The belt and buckle stay
// on the pelvis, and the centre flap shares the motion of both legs.
function drapeTrollSkirt(mesh,root,limbs){
  const {position,skinIndex,skinWeight}=mesh.geometry.attributes
  const end=root.userData.trollWear[0][1]
  for(let i=0;i<end;i++){
    const y=position.getY(i)
    if(y>=.892)continue
    const hem=1-T.MathUtils.smoothstep(y,.742,.89)
    const right=T.MathUtils.smoothstep(position.getX(i),-.107,.107)
    skinIndex.setXYZ(i,0,limbs[0].hip.userData.index,limbs[1].hip.userData.index)
    skinWeight.setXYZ(i,1-hem,hem*(1-right),hem*right)
  }
}

// Shape 528 is bare bone in the original frames. Arch each pair of
// ribs independently so the gaps stay open when lit from behind.
function bareTorso({bind,profile,path},root,back,boneWhite,joint){
  bind(root)
  profile(joint,[[839,22,32,-54],[909,86,56,-67],[995,62,37,-59],[1011,23,24,-54]],14)
  for(const k of sides){
    path(boneWhite,[[k*13,928,-62,44],[k*84,951,-72,62],[k*131,972,-48,76],
      [k*172,966,-2,34],[k*154,905,12,35],[k*89,866,68,23],[0,866,92,22]],12,.58)
    path(joint,[[k*124,915,-18,39],[k*89,808,-6,26],[k*41,816,61,17],[k*31,873,92,19]],10)
  }
  bind(back)
  for(let i=0;i<20;i++) {
    const y=990+i*35,z=-47-36*sin(i*.24),w=37-.77*i
    profile(boneWhite,[[y-22,w*.69,w*.78,z,0,.45],[y-12,w,w,z],[y+13,w*.96,w,z],
      [y+18,w*.79,w*.87,z,0,.57]],9)
    path(joint,[[0,y,z,17],[0,y-7,z-47,15],[0,y-19,z-64,5]],6)
  }
  for(const k of sides){
    for(let i=0;i<10;i++){
      const f=sin(i*.321+.19)
      const x=(91+94*f+1.67*i)*k,y=1460-i*31,d=87+61*f
      path(i%3?boneWhite:0xbcb299,[[k*16,y,-67,13,.55],[x*.49,y+9,-d*.87,13],
        [x*.84,y,-d*.62,13],[x,y-16,-d*.18,13],[x*.99,y-41,d*.35,12],
        [x*.84,y-62,d*.67,12],[x*.56,y-69,d*.925,11],
        [k*(i<7?13:34+i*5),y-61+Math.max(0,i-5)*15,d,9,.84]],9,.8)
    }
    path(boneWhite,[[k*5,1467,99,18],[k*67,1477,92,19],[k*141,1466,58,15],
      [k*199,1467,1,22],[k*207,1454,-31,16]],10)
    path(joint,[[k*154,1467,-58,31],[k*112,1424,-111,68],[k*118,1357,-119,43],
      [k*138,1314,-102,13]],10,.39)
  }
  profile(boneWhite,[[1204,7,8,135],[1249,21,12,145],[1341,17,14,137],
    [1423,29,14,103],[1477,35,12,99]],10)
}

// Shape 952 keeps the same joints in the distance. Replace the covered
// bones with cloth so no ribs or shins can tear through it during a stride.
const wool=0x303240,mantle=0x414453,brass=0x977a4d
function ferrymanRobe(r,root){
  const {profile,oval,path,sheet}=r
  profile(wool,[[74,351,287,0,0,.59],[98,348,286],[179,315,263],[382,269,225,-9],
    [522,249,202],[729,225,178],[927,198,157],[983,183,146],[1064,202,154],
    [1283,237,173,-9],[1439,257,168,-19],[1509,192,155,-17],[1556,107,103]],32,.058)
  profile(brass,[[87,353,290],[98,352,289]],32,.058)
  root.userData.robeEnd=r.count
  profile(0x203339,[[954,204,162],[994,201,161],[1024,206,163]],24,.021)
  const rings=[[1300,330,185,1],[1305,363,216,1],[1370,354,208,.8],
    [1460,294,188,.36],[1531,232,176,.12],[1585,172,139,0],[1599,48,52,0]]
  const size=32
  function point(u,j){
    const [h,w,d,lift]=rings[j],a=u*2*PI,x=sin(a),z=cos(a)
    const y=h+lift*(81*abs(x)-42*Math.max(0,z)**6)-35*Math.max(0,z)**3
    return [w*x,y,d*z]
  }
  sheet(mantle,size,rings.length-1,(u,v)=>point(u,Math.round(v*(rings.length-1))))
  path(brass,Array.from({length:size+1},(_,i)=>[...point(i/size,1),6]))
  oval(brass,0,1342,211,46,46,18,12)
  oval(0x39747a,0,1342,226,26,26,9)
}

// Carry the left and right sides of the robe with each shin, sharing
// motion across the middle and fading it out above the knees.
function drapeFerrymanSkirt(mesh,root,limbs){
  const {position,skinIndex,skinWeight}=mesh.geometry.attributes
  for(let i=0;i<root.userData.robeEnd;i++){
    const y=position.getY(i)
    if(y>.944)continue
    const right=T.MathUtils.smoothstep(position.getX(i),-.166,.166)
    const joint=y>.522?'hip':'knee'
    const blend=T.MathUtils.smoothstep(y,.522,.944)
    skinIndex.setXYZ(i,0,limbs[0][joint].userData.index,limbs[1][joint].userData.index)
    skinWeight.setXYZ(i,blend,(1-blend)*(1-right),(1-blend)*right)
  }
}

export function skullHood({sheet,path},cloth=wool){
  // Sweep from the dark lining out over the brass binding, then back
  // around the skull. Give the opening an overhang at the brow.
  const rings=[[-38,2,2,.15],[88,145,198,.24],[172,149,209,.43],
    [194,164,224,1],[92,203,253,1.12],[-75,203,248,1],[-191,139,174,.87],[-247,1,1,.7]]
  const size=28
  function point(u,j){
    const [z,w,h,light]=rings[j],a=u*2*PI,t=cos(a)
    const peak=Math.max(0,t)**20
    return [w*sin(a)*(1-.09*t),1736+h*t+13*peak,z+29*t+14*peak,light]
  }
  sheet(cloth,size,rings.length-1,(u,v)=>point(u,Math.round(v*(rings.length-1))))
  path(brass,Array.from({length:size+1},(_,i)=>[...point(i/size,3).slice(0,3),6]))
}

// The distant skeleton and liche share a cranium and two dental arches.
// The liche's human rig has a separate eye joint before the jaw.
export function skull(r,head,boneWhite,{cool,embers,eye}){
  const {bone,profile,oval,path,bind}=r
  const joint=0xa59375,shade=0x7b6853
  bind(head)
  profile(boneWhite,[[1617,57,56,21,0,.56],[1658,109,104,9],[1702,129,128,7],
    [1796,143,133,2],[1854,133,129,1],[1899,101,99,-9],[1923,56,51,-11],
    [1929,18,19,-13]],25)
  profile(boneWhite,[[1633,54,41,107],[1684,83,56,101],[1715,103,56,73]],17)
  for(const k of sides){
    oval(0x1b1716,k*59,1750,121,51,48,31,16)
    const start=r.count
    if(eye)bind(eye)
    oval(cool?0x3dcad8:0x813411,k*57,1744,154,11,12,4)
    oval(cool?0xbbfeff:0xffed14,k*57,1746,158,4,6,2,7)
    embers?.push([start,r.count])
    bind(head)
    path(boneWhite,[[k*2,1786,146,12],[k*38,1791,148,15],[k*89,1804,121,14],
      [k*114,1783,95,13],[k*121,1733,79,8]],11)
    path(boneWhite,[[k*26,1708,147,12],[k*74,1701,138,14],[k*106,1718,118,24],
      [k*126,1715,54,14],[k*131,1719,14,13]],11)
    path(joint,[[k*55,1656,118,13],[k*73,1694,126,18],[k*116,1707,94,13]],9)
    path(ink,[[k*6,1737,151,4],[k*11,1703,157,9],[k*13,1684,156,11]],9)
  }
  path(joint,[[0,1785,147,15],[0,1751,148,9],[0,1724,158,5]],9)
  path(shade,[[-8,1901,84,1],[-32,1871,114,2],[-24,1851,125,1],[-49,1832,124,2],[-40,1802,133,1]],5)
  oval(ink,0,1615,101,65,33,47)
  for(let j=-5;j<=5;j++)oval(ivory,j*11,1632+abs(j),154-1.3*j*j,6,13,9,7)
  const jaw=eye?bone(head,0,1708.5,59.5):bone(head,0,1677,6)
  for(const k of sides){
    path(boneWhite,[[k*107,1706,24,14],[k*99,1651,38,23],[k*86,1606,59,23],
      [k*42,1581,125,20],[0,1582,143,21]],10)
  }
  for(let j=-5;j<=5;j++)oval(ivory,j*10,1604,148-j*j,6,12,9,7)
  return jaw
}

function skeleton(r,seed,robed){
  const {bone,profile,oval,path}=r
  const eyes=[]
  const boneWhite=[0xd4c8ad,0xc8bda3,0xd8cdb0][seed%3],joint=0xa59375
  function shaft(x,y,z,X,Y,Z,w) {
    path(boneWhite,[[x,y,z,w*1.53,.69],[x*.86+X*.14,y*.86+Y*.14,z*.86+Z*.14,w],
      [x*.46+X*.54,y*.46+Y*.54,z*.46+Z*.54,w*.83],
      [x*.16+X*.84,y*.16+Y*.84,z*.16+Z*.84,w*.99],[X,Y,Z,w*1.49,.75]],8)
  }
  const root=bone(null,0,914,0)
  const back=bone(root,0,988,-45)
  if(robed)ferrymanRobe(r,root)
  else bareTorso(r,root,back,boneWhite,joint)
  const head=bone(back,0,1608,0)
  if(robed)skullHood(r)
  const jaw=skull(r,head,boneWhite,{cool:robed,embers:eyes})
  const limbs=[]
  for(const k of sides) {
    const hip=bone(root,k*119,914,0)
    if(!robed){
      oval(joint,k*131,902,-4,49,51,52,9)
      shaft(k*139,904,0,k*115,500,0,31)
      for(const i of [-1,1])oval(joint,k*115+i*25,502,0,33,45,46,9)
    }
    const knee=bone(hip,k*119,500,0)
    if(!robed){
      oval(boneWhite,k*115,508,39,32,42,26)
      shaft(k*105,482,0,k*115,94,0,24)
      shaft(k*157,475,-7,k*153,87,-3,12)
    }
    const foot=bone(knee,k*119,86,0)
    oval(joint,k*124,49,-19,39,45,58)
    oval(boneWhite,k*124,63,18,44,34,47)
    for(let j=0;j<5;j++){
      const x=k*(96+18*j)
      shaft(k*(107+j*9),66,3,x,22,114,10)
      shaft(x,22,114,x,11,177-7*j,9-j*.48)
    }
    const upper=bone(back,k*216,1440,0)
    if(robed){
      path(wool,[[k*199,1482,0,80],[k*216,1426,0,104],[k*232,1305,0,93],
        [k*248,1116,0,75],[k*248,1080,0,62]],12)
    }else{
      oval(joint,k*217,1436,0,45,42,42)
      shaft(k*217,1433,0,k*248,1116,0,23)
    }
    const elbow=bone(upper,k*248,1116,0)
    if(robed){
      profile(wool,[[861,111,119,0,k*246,.2],[874,114,120,0,k*246],
        [1033,83,91,0,k*248],[1124,79,78,0,k*248],[1165,62,66,0,k*248]],16,.032)
      profile(brass,[[883,117,122,0,k*246],[896,115,120,0,k*246]],16,.032)
      shaft(k*244,876,18,k*237,838,24,16)
      shaft(k*251,876,-19,k*257,836,-17,15)
    }else{
      oval(joint,k*248,1116,0,33,31,37)
      shaft(k*244,1127,18,k*237,838,24,16)
      shaft(k*251,1116,-19,k*257,836,-17,15)
    }
    const hand=bone(elbow,k*246,840,0)
    oval(joint,k*246,839,7,24,27,38)
    shaft(k*244,821,21,k*213,757,66,11)
    shaft(k*213,757,66,k*188,729,49,9)
    for(let i=0;i<4;i++){
      const z=39-i*23,y=697+7*(i-1)**2
      shaft(k*246,834,z*.52,k*262,768,z,9)
      shaft(k*262,768,z,k*249,y,z,8)
      shaft(k*249,y,z,k*213,y-21,z,7)
    }
    limbs.push({k,hip,knee,foot,upper,elbow,hand})
  }
  return {root,back,head,jaw,limbs,eyes}
}

export function createDepthsFoe(r,obj){
  const seed=Math.abs(obj.id??7),phase=seed*3.829
  const heavy=obj.shape===533,ferryman=obj.shape===952
  const {root,back,head,jaw,limbs,eyes}=heavy?troll(r,seed):skeleton(r,seed,ferryman)
  const scale=ferryman?1:(heavy?1.243:.974)+.025*cos(phase),group=new T.Group()
  const mesh=r.finish({padding:.82})
  if(heavy)drapeTrollSkirt(mesh,root,limbs)
  if(ferryman)drapeFerrymanSkirt(mesh,root,limbs)
  mesh.scale.setScalar(scale)
  mesh.material=finish
  group.add(mesh)
  group.name=heavy?'Troll':ferryman?'Ferryman':'Skeleton'
  const steps=gait(seed,scale,.414,.414,{center:.058,length:heavy?.215:.134,narrow:heavy?.067:.021,width:scale})
  let fall=isProne(obj)?1:0,last
  const side=seed%2===0?1:-1
  group.userData.animate=(t,walking,speech=0,frame,framed,ctx)=>{
    const variant=(ctx?.actor??obj).fallVariant
    if(variant!=null){
      fallenCreature(variant,root,back,head,limbs,heavy?.28:.15)
      if(heavy)head.rotation.x=(variant>>1)===1?-.23:-.56
      jaw.rotation.x=heavy?.1:.26
      // Extinguish the pinpricks in the sockets on the final body only.
      const {color}=mesh.geometry.attributes
      for(const [start,end] of eyes)for(let i=start;i<end;i++)color.setXYZ(i,.009,.006,.004)
      if(eyes.length)color.needsUpdate=true
      group.userData.eyeHeight=scale*(heavy?.285:.151)
      return
    }
    const dt=T.MathUtils.clamp(t-(last??t),0,.1)
    last=t
    fall=T.MathUtils.damp(fall,isProne(ctx?.actor??obj)?1:0,8,dt)
    const step=steps(t,walking,ctx?.move)
    const {wind=0,thrust=0,flinch=0}=ctx?.battle??{}
    const breath=ferryman?.25*sin(t*1.6+phase):sin(t*2.4+phase),angle=fall*PI*.5,live=1-fall
    root.position.set(step.shift,(.914-step.dip)*cos(angle)+(heavy?.289:.143)*sin(angle),0)
    root.rotation.set(-angle,.081*step.swing*live,.066*flinch*live)
    back.rotation.set(live*((heavy?.178:ferryman?0:.084)+.036*breath+.177*thrust-.138*wind-.23*flinch),
      live*(.078*step.swing+side*(.46*wind-.56*thrust)),live*(ferryman?.008:.05)*cos(t*1.45+phase))
    head.rotation.set(live*((heavy?-.148:ferryman?0:-.054)-.045*breath-.112*thrust),live*(ferryman?.034:.094)*cos(t*1.8+phase),
      .16*fall+live*(.036*breath+.19*flinch))
    const opening=ferryman?ctx?.delivery?.jaw??ctx?.delivery?.mouth??mouthOpening(t,speech):speech
    jaw.rotation.x=.036+.038*breath+thrust*.39+wind*.16+flinch*.23+fall*.17+opening*.24
    for(const {k,hip,knee,foot,upper,elbow,hand} of limbs){
      const leg=step.legs[k>0?1:0],reach=k===side?1:.25
      hip.rotation.x=leg.thigh*live-.38*fall
      knee.position.x=-step.shift-k*(heavy?.058:.018)*leg.narrow
      knee.rotation.x=leg.shin*live+.95*fall
      foot.rotation.x=leg.foot*live-.58*fall
      upper.rotation.set(live*((ferryman?-.025:-.16)+.46*k*step.swing-.04*breath-reach*(1.74*wind+1.31*thrust)),
        live*k*.14*wind,k*(.55*fall+live*((ferryman?.18:.095)+.037*breath+reach*(.49*wind-.12*thrust))))
      elbow.rotation.x=live*((heavy?-.36:ferryman?-.2:-.51)-.19*step.run-.49*wind+.317*thrust)-.09*fall
      hand.rotation.set(.12*live-.22*thrust,k*(.112*sin(t+phase)-(ferryman?.74:0)),k*(.051+.085*wind))
    }
    group.userData.eyeHeight=scale*((heavy?1.69:ferryman?1.749:1.78)*live+.195*fall)
  }
  group.userData.dispose=()=>{mesh.skeleton.dispose();mesh.geometry.dispose()}
  group.userData.animate(0,false,0)
  if(!heavy&&!ferryman)fitBones(group,mesh,eyes,obj)
  return group
}
